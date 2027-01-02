#if HIGHWAY_NATIVE_ORBITAL_GROUNDED
import Foundation

/// Exact authored #14 geometry. This is not a NativeUnbankedCorridorSpec,
/// and the ordinary corridor/rail gate does not recognize this metatype.
enum OrbitalRouteError:Error {case unsupportedScope,invalidSample,invalidCenterline}
struct OrbitalRoadContext:Codable,Equatable {let heading,curvature,height,grade,vertical,bank:Double}
struct OrbitalRoadPoint:Codable,Equatable {let x,y,z:Double}
struct OrbitalDeckSurface:Codable,Equatable {let y,bank,crossSlope,grade,vertical,twist,nx,ny,nz:Double}
struct OrbitalBodyAttitude:Codable,Equatable {let pitch,roll:Double}
struct OrbitalDepartureDeck:Codable,Equatable {
    let motionStation,motionLateral,speed,lateralSpeed:Double
    let road:OrbitalRoadContext,surface:OrbitalDeckSurface
    let crossSlope:Double,forces:PassDeckForces
}
struct OrbitalBankedRoute {
    static let sourceRevision=OrbitalRouteData.sourceRevision
    static let halfWidth=OrbitalRouteData.halfWidth
    let index=14,layout=2,direction=1,version=4
    let id="ridge14",name="Orbital Descent",banked=true,divided=false
    private static let length=OrbitalRouteData.length,step=OrbitalRouteData.step,radians=2 * Double.pi / OrbitalRouteData.length
    private struct PlanRow {let x,z:Double}
    private struct Band {let cycles,amplitude,slope,curve:Double
        init(_ k:Double,_ a:Double){let omega=k*OrbitalBankedRoute.radians;cycles=k;amplitude=a;slope=a*omega;curve = -a*omega*omega}
    }
    private static let bands=OrbitalRouteData.harmonics.map{Band($0.0,$0.1)}
    private static let centerline:[PlanRow]?={
        let b=OrbitalRouteData.centerlineBase64.replacingOccurrences(of:"\n",with:"")
        guard let data=Data(base64Encoded:b),data.count==4801*16 else{return nil};let bytes=[UInt8](data)
        func value(_ i:Int)->Double {var bits:UInt64=0;for j in 0..<8 {bits |= UInt64(bytes[i+j]) << (j*8)};return Double(bitPattern:bits)}
        var rows=[PlanRow]();rows.reserveCapacity(4801);for i in 0..<4801 {let x=value(i*16),z=value(i*16+8);guard x.isFinite,z.isFinite else{return nil};rows.append(.init(x:x,z:z))}
        guard rows.first?.x==0,rows.first?.z==0 else{return nil};return rows
    }()
    init(mode:StockPassMode,index:Int=14,layout:Int=2,direction:Int=1,version:Int=4)throws {
        guard mode.handling == .sport,StockPassMode.supportedRuleset==OrbitalRouteData.ruleset,index==14,layout==2,direction==1,version==4 else{throw OrbitalRouteError.unsupportedScope}
        guard Self.centerline != nil else{throw OrbitalRouteError.invalidCenterline}
    }
    private func check(_ s:Double,_ x:Double=0)throws {guard s.isFinite,x.isFinite,abs(s)<=10_000_000,abs(x)<=Self.halfWidth else{throw OrbitalRouteError.invalidSample}}
    private func phase(_ s:Double)->Double{s-Self.length*floor(s/Self.length)}
    private static func ease(_ t:Double)->Double { t*t*t*(10+t*(-15+6*t)) }
    private static func rate(_ t:Double)->Double { 30*t*t*(1-t)*(1-t) }
    private static func accel(_ t:Double)->Double { 60*t*(1-t)*(1-2*t) }
    private func span(_ rows:[(Double,Double)],_ d:Double)->(t:Double,n:Double,base:Double,delta:Double){ var a=0,b=rows.count-1;while b-a>1{let m=(a+b)/2;if rows[m].0<=d{a=m}else{b=m}};let lo=rows[a],hi=rows[a+1],n=hi.0-lo.0;return((d-lo.0)/n,n,lo.1,hi.1-lo.1) }
    /// Original authoredVertical.deck shares the phase and sin/cos with all three outputs.
    private func elevation(_ s:Double,_ d:Double)->(height:Double,grade:Double,vertical:Double){let q=d*Self.radians,base = -OrbitalRouteData.drop/Self.length;var y=base*s,g=base,v=0.0
        for b in Self.bands {let a=b.cycles*q,si=sin(a);y+=b.amplitude*si;g+=b.slope*cos(a);v+=b.curve*si}
        var cy=0.0,cg=0.0,cv=0.0;for (center,width,amplitude) in OrbitalRouteData.crests {let d=d-center;if abs(d)<width {let x=d/width,b=1-x*x;cy=amplitude*b*b*b;cg = -6*amplitude*x*b*b/width;cv = -6*amplitude*b*(1-5*x*x)/(width*width);break}}
        return(y+cy,g+cg,v+cv)
    }
    func context(at s:Double)throws->OrbitalRoadContext{try check(s);let d=phase(s),h=span(OrbitalRouteData.headings,d),b=span(OrbitalRouteData.bankKnots,d),q=elevation(s,d);return .init(heading:h.base+h.delta*Self.ease(h.t),curvature:h.delta*Self.rate(h.t)/h.n,height:q.height,grade:q.grade,vertical:q.vertical,bank:b.base+b.delta*Self.ease(b.t))}
    func curvature(at s:Double)throws->Double{try context(at:s).curvature}
    /// Original source calls Math.hypot(side,1,grade). In the admitted deck domain max=1;
    /// compensated summation preserves the source's bounded three-lane normal calculation.
    private func normal(_ side:Double,_ grade:Double)throws->Double {
        guard abs(side)<=1,abs(grade)<=1 else{throw OrbitalRouteError.invalidSample}
        var sum=0.0,compensation=0.0;for x in [side,1,grade] {let square=x*x-compensation,next=sum+square;compensation=(next-sum)-square;sum=next};return 1/sqrt(sum)
    }
    func surface(at s:Double,lateral x:Double)throws->OrbitalDeckSurface {
        try check(s,x);let d=phase(s),h=span(OrbitalRouteData.headings,d),b=span(OrbitalRouteData.bankKnots,d),q=elevation(s,d)
        let angle=b.base+b.delta*Self.ease(b.t),cross=tan(angle),a=b.delta*Self.rate(b.t)/b.n,sec2=1+cross*cross
        let rate=sec2*a,accel=sec2*(b.delta*Self.accel(b.t)/(b.n*b.n)+2*cross*a*a)
        let scale=1-x*h.delta*Self.rate(h.t)/h.n,scaleRate = -x*h.delta*Self.accel(h.t)/(h.n*h.n)
        guard scale>0.8,scale<1.2 else{throw OrbitalRouteError.invalidSample}
        let dy=q.grade+x*rate,ddy=q.vertical+x*accel,g=dy/scale,normal=try normal(cross,g)
        return .init(y:q.height+x*cross,bank:angle,crossSlope:cross,grade:g,vertical:(ddy*scale-dy*scaleRate)/(scale*scale*scale),twist:rate/scale,nx:-cross*normal,ny:normal,nz:-g*normal)
    }
    func point(at s:Double,lateral x:Double)throws->OrbitalRoadPoint {
        try check(s,x);guard let rows=Self.centerline,let last=rows.last else{throw OrbitalRouteError.invalidCenterline};let lap=floor(s/Self.length),f=(s-lap*Self.length)/Self.step,i=Int(min(4799,max(0,floor(f)))),t=f-Double(i),a=rows[i],b=rows[i+1];let road=try context(at:s)
        var px=lap*last.x+a.x+(b.x-a.x)*t,pz=lap*last.z+a.z+(b.z-a.z)*t,py=road.height;if x != 0 {px += x*cos(road.heading);pz += x*sin(road.heading);py += x*tan(road.bank)};return .init(x:px,y:py,z:pz)
    }
    func attitude(_ d:OrbitalDeckSurface,yaw:Double)throws->OrbitalBodyAttitude {
        guard yaw.isFinite,abs(yaw)<=Double.pi else{throw OrbitalRouteError.invalidSample};let c=cos(yaw),s=sin(yaw),rise=d.grade*c+d.crossSlope*s;return .init(pitch:atan(rise),roll:atan((d.crossSlope*c-d.grade*s)/sqrt(1+rise*rise)))
    }
    /// Departure from *one committed stock motion state*. Caller cannot supply arbitrary deck forces or a second authority.
    func departure(_ p:PassMotionState)throws->OrbitalDepartureDeck {
        let r=try context(at:p.s),d=try surface(at:p.s,lateral:p.x)
        guard p.v.isFinite,p.v>=0,p.v<=500,p.vx.isFinite,abs(p.vx)<=500 else{throw OrbitalRouteError.invalidSample}
        let bank=min(1,max(0,abs(d.bank)/0.42)),rolling=min(1,max(0,hypot(p.v,p.vx)/3.2)),gravity=PassSuspension.gravity
        let lateral = -d.nx*d.ny*rolling*rolling*(3-2*rolling)
        let forces=PassDeckForces(grade:-d.nz*d.ny,gravity:gravity*d.ny,attraction:gravity*(0.13+0.16*bank*bank*(3-2*bank)),normalAccel:(d.vertical*p.v*p.v+2*d.twist*p.v*p.vx)*pow(d.ny,3))
        return .init(motionStation:p.s,motionLateral:p.x,speed:p.v,lateralSpeed:p.vx,road:r,surface:d,crossSlope:lateral,forces:forces)
    }
}
#endif
