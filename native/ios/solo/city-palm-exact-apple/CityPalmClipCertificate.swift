import Foundation

/// Exact authored-geometry post-selection rejection. This does not select
/// trees, change the source Eco budget, mutate collisions or supply a view.
/// Caller owns the current source batch and the very same Float32 Metal clip.
/// Unknown/invalid numeric state returns nil (retain the original geometry).
struct CityPalmClipCertificate {
    enum Plane:Int,CaseIterable { case left,right,bottom,top,near,far }
    let plane:Plane
    /// Outward-rounded conservative upper bound for **all** GPU vertices on
    /// the tested homogeneous interior halfspace. Negative means outside.
    let upper:Double

    struct Bounds {
        let lo,hi:SIMD3<Float>
        init?(lo:SIMD3<Float>,hi:SIMD3<Float>) {
            let a=[lo.x,lo.y,lo.z,hi.x,hi.y,hi.z]
            guard a.allSatisfy({$0.isFinite && abs($0)<=100}),lo.x<=hi.x,lo.y<=hi.y,lo.z<=hi.z else{return nil}
            self.lo=lo;self.hi=hi
        }
    }
    private static let unitRoundoff=Double(Float.ulpOfOne)*0.5
    // Four products + three sums, allowing FMA or reassociation. 16u is
    // strictly wider than gamma(7)=7u/(1-7u), and includes Double bookkeeping
    // and FTZ subnormal allowances. We reject no unbounded/NaN state.
    private static let round=16*unitRoundoff/(1-16*unitRoundoff)
    private static let tiny=16*Double(Float.leastNormalMagnitude)
    private static func finite(_ q:SIMD4<Float>)->Bool {
        q.x.isFinite && q.y.isFinite && q.z.isFinite && q.w.isFinite &&
        max(abs(q.x),abs(q.y),abs(q.z),abs(q.w))<=1e8
    }
    static func reject(bounds b:Bounds,model m: [SIMD4<Float>],clip p:[SIMD4<Float>])->Self? {
        guard m.count==4,p.count==4,m.allSatisfy(finite),p.allSatisfy(finite),m[0].w==0,m[1].w==0,m[2].w==0,m[3].w==1 else{return nil}
        let lo=SIMD4(Double(b.lo.x),Double(b.lo.y),Double(b.lo.z),1)
        let hi=SIMD4(Double(b.hi.x),Double(b.hi.y),Double(b.hi.z),1)
        let a=SIMD4(max(abs(lo.x),abs(hi.x)),max(abs(lo.y),abs(hi.y)),max(abs(lo.z),abs(hi.z)),1)
        func row(_ c:[SIMD4<Float>],_ i:Int)->SIMD4<Double> {SIMD4(Double(c[0][i]),Double(c[1][i]),Double(c[2][i]),Double(c[3][i]))}
        let w0=row(m,0),w1=row(m,1),w2=row(m,2),w3=row(m,3)
        @inline(__always) func dot(_ a:SIMD4<Double>,_ b:SIMD4<Double>)->Double {a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w}
        @inline(__always) func absolute(_ a:SIMD4<Double>)->SIMD4<Double> {SIMD4(abs(a.x),abs(a.y),abs(a.z),abs(a.w))}
        let s=SIMD4(dot(absolute(w0),a),dot(absolute(w1),a),dot(absolute(w2),a),1)
        let e=(s*Self.round)+SIMD4(repeating:Self.tiny)
        let bound=s+e
        let c0=row(p,0),c1=row(p,1),c2=row(p,2),c3=row(p,3)
        let ec=SIMD4(dot(absolute(c0),bound),dot(absolute(c1),bound),dot(absolute(c2),bound),dot(absolute(c3),bound))*Self.round+SIMD4(repeating:Self.tiny)
        // Clip space is Metal z in [0,w]. All other halfspaces retain the
        // original centered perspective, and include behind-camera cases.
        for plane in Plane.allCases {
            let q:SIMD4<Double>,error:Double
            switch plane {
            case .left:q=c3+c0;error=ec.w+ec.x
            case .right:q=c3-c0;error=ec.w+ec.x
            case .bottom:q=c3+c1;error=ec.w+ec.y
            case .top:q=c3-c1;error=ec.w+ec.y
            case .near:q=c2;error=ec.z
            case .far:q=c3-c2;error=ec.w+ec.z
            }
            // Exact-real composition of the two supplied Float32 matrices.
            // Maximum of resulting affine plane over the **entire** AABB.
            let coefficients=w0*q.x+w1*q.y+w2*q.z+w3*q.w
            let support=SIMD4(coefficients.x>=0 ? hi.x:lo.x,coefficients.y>=0 ? hi.y:lo.y,coefficients.z>=0 ? hi.z:lo.z,1)
            let exactUpper=dot(coefficients,support)
            // The first-stage Float32 error moves the world point; the
            // second-stage error moves clip. Use absolute raw clip rows,
            // not normalized Double frustum planes or arbitrary pixel pad.
            let worldError=dot(absolute(q),e)
            // Double expression rounding envelope: upper bound of all
            // absolute terms used in composition/maximum, multiplied by
            // the above *Float32* round budget, vastly larger than the
            // handful of Double ops; includes any halfspace checks.
            let work=dot(absolute(q),bound)
            let doubleAndClipRound=Self.round*work+Self.tiny
            let upper=(exactUpper+worldError+error+doubleAndClipRound).nextUp
            if upper.isFinite && upper<0{return .init(plane:plane,upper:upper)}
        }
        return nil
    }
}
