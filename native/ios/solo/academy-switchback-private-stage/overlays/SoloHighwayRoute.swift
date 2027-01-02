import Foundation

enum SoloHighwayFailure: Error, Equatable {case invalidStation, invalidSample, invalidTick, invalidPlayer, rangeExhausted}
enum SoloHighwayRibbonWidth: Int {case causeway4, freeRide8
    #if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    case switchback
    #endif
}
enum SoloHighwayDistrict: Int, CaseIterable {
    case sunsetIsles, neonDeep, moonfall
    var sourceLabel:String {["Sunset Isles","Neon Deep","Moonfall"][rawValue]}
}

struct SoloHighwayAtmosphere: Equatable {
    let district:SoloHighwayDistrict
    let sea,magic:Double
}

/// The actual existing causeway layout and Free Ride height profile. This
/// is visual/route sampling only, not a second vehicle physics implementation.
enum SoloHighwayRoute {
    static let lanes:[Double]=[-13.3,-9.5,-5.7,-1.9,1.9,5.7,9.5,13.3]
    static let railLimit:Double=16
    static let gravity:Double=21
    static let half:[(Float,Float)]=[(8.4,0),(8.46,0.26),(8.58,0.33),(8.58,0.61),(8.54,0.71),(8.54,0.79),(8.95,0.79)]
    static let columns=14,rows=241,stride=5,behind:Double=32,ahead:Double=448
    static let stationBound:Double=1_000_000_000

    static func height(_ s:Double)->Double {
        8.6*sin(s*0.018-0.6)+4.9*sin(s*0.033+0.7)+12*cos(s*0.0087)
    }
    static func roadSlope(_ s:Double)->Double {(height(s+0.125)-height(s-0.125))*4}
    static func belowDeck(station:Double,lane:Int)->Bool{station<28&&(2...5).contains(lane)}
    static func prismStation(_ i:Int)throws->Double {
        guard i>=0&&i<=10_000_000 else{throw SoloHighwayFailure.rangeExhausted}
        return 212+Double(i/3)*415+Double(i%3)*78
    }
    /// JS bitwise sampling including negative keys and seed wrap.
    static func sample(_ seed:UInt32,_ key:Int)->Double {
        var x=seed ^ (UInt32(truncatingIfNeeded:key)&+1)&*0x9e3779b9
        x=(x^(x>>16))&*0x7feb352d
        x=(x^(x>>15))&*0x846ca68b
        return Double(x^(x>>16))/4294967296
    }
    static func prismLane(seed:UInt32,index i:Int)throws->Double{
        _=try prismStation(i)
        let sector=i/3
        if sector==0{return lanes[3+i]}
        let centre=1+Int(floor(sample(seed&+967,sector)*6))
        let direction=sample(seed&+397,sector)>0.5 ? 1:-1
        let offset=i%3==2&&sample(seed&+189,sector)>0.57 ? -1:i%3-1
        return lanes[centre+direction*offset]
    }
    static func atmosphere(station s:Double,start:SoloHighwayDistrict)throws->SoloHighwayAtmosphere {
        guard s.isFinite,abs(s)<=stationBound else{throw SoloHighwayFailure.invalidStation}
        let m=(s.truncatingRemainder(dividingBy:2520)+2520).truncatingRemainder(dividingBy:2520)
        var base=0.0
        for g in [470.0,1260,2100] {
            let t=min(1,max(0,(m-(g-68))/136));base+=t*t*(3-2*t)
        }
        let phase=base+Double(start.rawValue)
        func weight(_ id:Int)->Double{
            let offset=abs((phase+3-Double(id)).truncatingRemainder(dividingBy:3))
            return max(0,1-min(offset,3-offset))
        }
        let stage=(Int(floor(base+0.5))+start.rawValue)%3
        return .init(district:SoloHighwayDistrict(rawValue:stage)!,sea:1-weight(0),magic:weight(2))
    }
    static func knot(_ i:Int64,_ salt:UInt32)->Double{
        var x=(UInt32(truncatingIfNeeded:i)&*0x9e3779b9)^salt
        x=(x^(x>>16))&*0x7feb352d
        x=(x^(x>>15))&*0x846ca68b
        return Double(x^(x>>16))/(Double(UInt32.max)*0.5)-1
    }
    static func spline(_ s:Double,_ salt:UInt32)->Double{
        let i=Int64(floor(s)),t=s-Double(i),u=1-t
        let a=knot(i-1,salt),b=knot(i,salt),c=knot(i+1,salt),d=knot(i+2,salt)
        return (a*u*u*u+b*(4-6*t*t+3*t*t*t)+c*(4-6*u*u+3*u*u*u)+d*t*t*t)/6
    }
    static func path(_ s:Double,_ seed:UInt32)->SIMD2<Double>{
        let t=min(1,max(0,(s-75)/240)),k=t*t*(3-2*t)
        return .init(k*(spline(s/237,seed)*49+spline(s/119,seed^712)*8),
                     k*(spline(s/172,seed^89)*5.7+spline(s/87,seed^456)*0.84))
    }
}

/// One 16870-float CPU allocation per owner, no geometry on unchanged pose.
/// The existing chosen renderer owns GPU buffers and any command references;
/// this type does not create Metal draw states or attach a driving scene.
final class SoloHighwayRibbon {
    struct Frame:Equatable {
        let station:Double,seed:UInt32,width:SoloHighwayRibbonWidth,reverse:Bool
    }
    private var frame:Frame?
    private var storage=[Float](repeating:0,count:SoloHighwayRoute.rows*SoloHighwayRoute.columns*SoloHighwayRoute.stride)
    #if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    private var lateral=[Float](repeating:0,count:SoloHighwayRoute.rows*4)
    #endif
    private(set) var updates=0
    var vertexCount:Int{SoloHighwayRoute.rows*SoloHighwayRoute.columns}
    static let indices:[UInt16] = {
        var out=[UInt16]();out.reserveCapacity(240*13*6)
        for row in 0..<240{for col in 0..<13{
            let k=UInt16(row*14+col)
            out.append(contentsOf:[k,k+1,k+14,k+14,k+1,k+15])
        }};return out
    }()
    static let stations:[Float]=(0..<241*14).map{Float(($0/14)*2-32)}
    var current:Frame?{frame}

    @discardableResult func update(_ next:Frame)throws->Bool{
        let s=next.station,seed=next.seed
        guard s.isFinite,abs(s)<=SoloHighwayRoute.stationBound else{throw SoloHighwayFailure.invalidStation}
        if frame==next{return false}
        #if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if next.width == .switchback {
            let direction=next.reverse ? -1.0:1.0,angle=SoloAcademy.heading(s)
            for sign in [-1,1] {
                var x=0.0,z=0.0,row=16
                while row>=0 && row<SoloHighwayRoute.rows {
                    let d=Double(row-16)*2*direction
                    if d != 0 {
                        let mid=SoloAcademy.heading(s+d-Double(sign)*direction)-angle
                        x+=2*Double(sign)*direction*sin(mid)
                        z-=2*Double(sign)*direction*cos(mid)
                    }
                    let phi=SoloAcademy.heading(s+d)-angle,c=cos(phi),a=sin(phi)
                    let j=4*row
                    lateral[j]=Float(x);lateral[j+1]=Float(z);lateral[j+2]=Float(c);lateral[j+3]=Float(a)
                    for col in 0..<SoloHighwayRoute.columns {
                        let uv=SoloHighwayRoute.half[col<7 ? 6-col:col-7],u=col<7 ? -uv.0:uv.0,v=uv.1
                        let i=(row*14+col)*5
                        storage[i]=Float(x+c*Double(u));storage[i+1]=v;storage[i+2]=Float(z+a*Double(u));storage[i+3]=u;storage[i+4]=v
                    }
                    row+=sign
                }
            }
            frame=next;updates+=1
            return true
        }
        #endif
        let origin=SoloHighwayRoute.path(s,seed),a=SoloHighwayRoute.path(s-1,seed),b=SoloHighwayRoute.path(s+1,seed)
        let direction=next.reverse ? -1.0:1.0,wide=next.width == .freeRide8
        let h0=wide ? SoloHighwayRoute.height(s):0
        storage.withUnsafeMutableBufferPointer{out in
            for row in 0..<SoloHighwayRoute.rows{
                let d=(Double(row)*2-32)*direction,q=SoloHighwayRoute.path(s+d,seed)
                let x=Float(q.x-origin.x-(b.x-a.x)*d*0.5),y=Float(q.y-origin.y-(b.y-a.y)*d*0.5)
                let h=wide ? SoloHighwayRoute.height(s+d)-h0:0
                for col in 0..<SoloHighwayRoute.columns{
                    let uv=SoloHighwayRoute.half[col<7 ? 6-col:col-7]
                    let u=col<7 ? -uv.0:uv.0,v=uv.1,offset=col<7 ? -7.6:7.6
                    let i=(row*14+col)*5
                    // Preserve the operation order of Rust's f32 ribbon,
                    // then wide JavaScript's Float64 arithmetic -> Float32.
                    out[i]=wide ? Float(Double(x+u)+offset):x+u
                    out[i+1]=wide ? Float(h+Double(v)):y+v
                    out[i+2]=Float(-d)
                    out[i+3]=wide ? Float(Double(u)+offset):u
                    out[i+4]=v
                }
            }
        }
        frame=next;updates+=1
        return true
    }

    /// The caller can consume the interleaved original coordinates and UVs
    /// synchronously, without copying or mutating this owner's scratch.
    func withVertices<R>(_ body:(UnsafeBufferPointer<Float>)throws->R) rethrows->R{
        try storage.withUnsafeBufferPointer(body)
    }

    /// Matches surface.at's interpolated center row and its bounded
    /// extrapolation at road ends. No false flat/fallback world.
    func sample(distance d:Double,lateral x:Double,roadside:Bool=false)throws->SIMD3<Double>{
        guard let frame,d.isFinite,abs(d)<=2048,x.isFinite,abs(x)<=2048 else{throw SoloHighwayFailure.invalidSample}
        #if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if frame.width == .switchback {
            let row=16+d*(frame.reverse ? -1:1)*0.5,a=max(0,min(239,Int(floor(row))))
            let i=4*a,t=row-Double(a),p=lateral
            let c=Double(p[i+2])+t*(Double(p[i+6])-Double(p[i+2]))
            let b=Double(p[i+3])+t*(Double(p[i+7])-Double(p[i+3]))
            return .init(Double(p[i])+t*(Double(p[i+4])-Double(p[i]))+x*c,0,
                         Double(p[i+1])+t*(Double(p[i+5])-Double(p[i+1]))+x*b)
        }
        #endif
        let lane=roadside&&frame.width == .freeRide8 ? x+(x==0 ? 0:x<0 ? -7.6:7.6):x
        let row=(d*(frame.reverse ? -1:1)+32)*0.5,a=max(0,min(239,Int(floor(row))))
        let i=5*(a*14+7),j=i+14*5,t=row-Double(a)
        let p=storage
        return .init(lane-Double(p[i+3])+Double(p[i])+(Double(p[j])-Double(p[i]))*t,
                     Double(p[i+1])+(Double(p[j+1])-Double(p[i+1]))*t,-d)
    }
    func yaw(distance d:Double)throws->Double {
        guard let frame,d.isFinite,abs(d)<=2048 else{throw SoloHighwayFailure.invalidSample}
        #if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if frame.width == .switchback{return SoloAcademy.heading(frame.station)-SoloAcademy.heading(frame.station+d)}
        #endif
        return 0
    }
    static func checkedWidth(wide:Bool,circuit:Bool)throws->SoloHighwayRibbonWidth {
        if circuit {
            #if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            guard !wide else{throw SoloHighwayFailure.invalidSample};return .switchback
            #else
            throw SoloHighwayFailure.invalidSample
            #endif
        }
        return wide ? .freeRide8:.causeway4
    }
    /// Ramp render transform from the original lip/foot chord. Matrix is
    /// column-major, UInt16 road geometry has no duplicated "physics ramp".
    func rampMatrix(station:Double,lateral:Double,height:Double,length:Double,truck:Bool=false)throws->[Double]{
        guard let frame,length.isFinite,length>0,length<=20,height.isFinite,height>0,height<=5 else{throw SoloHighwayFailure.invalidSample}
        let d=station-frame.station,lip=try sample(distance:d,lateral:lateral),foot=try sample(distance:d-length,lateral:lateral)
        return [1,0,0,0,0,height/1.15,0,0,(foot.x-lip.x)/length,(foot.y-lip.y)/length,length/(truck ? 12:9),0,lip.x,lip.y,lip.z,1]
    }
}
