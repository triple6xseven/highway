import Foundation

/// Offline bounded convex separation query. A returned separating axis is
/// independently verified against both exact support functions; a proposed
/// intersection carries a feasible convex-combination point. Unresolved
/// degeneracy is never called clear. Used only for finite tyre / source
/// upward triangle's downward prism evidence, not a live collision owner.
enum TidalFiniteSupportGJK {
    typealias V=TidalAirborneBoxContact.V
    typealias C=TidalAirborneBoxContact
    typealias Support=(V)->V
    struct Pair {let a,b:V;var p:V{a-b}}
    enum Result {case separated(normal:V,gap:Double),intersection(wheel:V,terrain:V,residual:Double),uncertain}
    private struct Closest {let points:[Pair],weights:[Double],p:V}
    private static func finite(_ v:V)->Bool{v.x.isFinite&&v.y.isFinite&&v.z.isFinite}
    private static func closest(_ pairs:[Pair])->Closest? {
        guard (1...4).contains(pairs.count)else{return nil}
        var best:Closest?,metric=Double.infinity
        for mask in 1..<(1<<pairs.count){let v=pairs.indices.filter{mask&(1<<$0) != 0}.map{pairs[$0]},a=v[0].p
            let weights:[Double]
            switch v.count {
            case 1:weights=[1]
            case 2:
                let e=v[1].p-a,k=C.dot(e,e);if k<=1e-18{continue};let t = -C.dot(a,e)/k;weights=[1-t,t]
            case 3:
                let e=v[1].p-a,f=v[2].p-a,ee=C.dot(e,e),ef=C.dot(e,f),ff=C.dot(f,f),det=ee*ff-ef*ef
                if det<=1e-18{continue};let x = -C.dot(e,a),y = -C.dot(f,a),u=(x*ff-y*ef)/det,w=(y*ee-x*ef)/det;weights=[1-u-w,u,w]
            case 4:
                let e=v[1].p-a,f=v[2].p-a,g=v[3].p-a,det=C.dot(e,C.cross(f,g));if abs(det)<=1e-15{continue}
                let q = -a,u=C.dot(q,C.cross(f,g))/det,w=C.dot(e,C.cross(q,g))/det,z=C.dot(e,C.cross(f,q))/det;weights=[1-u-w-z,u,w,z]
            default:continue
            }
            guard weights.allSatisfy({$0.isFinite&&$0>=(-1e-10)})else{continue}
            let keep=zip(v,weights).filter{$0.1>1e-12},total=keep.reduce(0){$0+$1.1}
            guard total>0 else{continue}
            let p=keep.reduce(V.zero){$0+$1.0.p*($1.1/total)},m=C.dot(p,p)
            if m<metric {metric=m;best = .init(points:keep.map{$0.0},weights:keep.map{$0.1/total},p:p)}
        }
        return best
    }
    /// Both closure support functions return MAXIMUM dot support.
    /// Every returned positive gap is exact directional support separation,
    /// independent of nearest-simplex convergence quality.
    static func probe(wheel:ArenaBoxSupport,terrain:TrianglePrism,seed:V)->Result {
        guard terrain.top.count==3,terrain.top.allSatisfy(finite),terrain.bottom.isFinite,terrain.bottom<=terrain.top.map(\.y).min()!,finite(seed),C.norm(C.cross(terrain.top[1]-terrain.top[0],terrain.top[2]-terrain.top[0]))>1e-10 else{return .uncertain}
        func minkowski(_ d:V)->Pair{.init(a:wheel.maximum(d),b:terrain.maximum(-d))}
        let d=C.norm(seed)>1e-10 ? seed:V(0,1,0)
        var simplex=[minkowski(d)]
        for _ in 0..<48 {
            guard let c=closest(simplex),finite(c.p)else{return .uncertain}
            let m=C.norm(c.p)
            if m<=1e-8 {
                let a=zip(c.points,c.weights).reduce(V.zero){$0+$1.0.a*$1.1},b=zip(c.points,c.weights).reduce(V.zero){$0+$1.0.b*$1.1}
                guard finite(a),finite(b),C.norm(a-b)<=1e-8 else{return .uncertain}
                return .intersection(wheel:a,terrain:b,residual:C.norm(a-b))
            }
            let n=c.p/m,s=minkowski(-n),gap=C.dot(s.p,n)
            if gap>1e-10{return .separated(normal:n,gap:gap)}
            if c.points.count>=4||c.points.contains(where:{C.norm($0.p-s.p)<1e-10}){return .uncertain}
            simplex=c.points+[s]
        }
        return .uncertain
    }
    struct ArenaBoxSupport {
        let maximum:Support
    }
    struct TrianglePrism {
        let top:[V],bottom:Double
        func maximum(_ d:V)->V {
            var p=top[0],value = -Double.infinity
            for a in top {let q=d.y>=0 ? a:V(a.x,bottom,a.z),m=C.dot(q,d);if m>value{p=q;value=m}}
            return p
        }
    }
}
