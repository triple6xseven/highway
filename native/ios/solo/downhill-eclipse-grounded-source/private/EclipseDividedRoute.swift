#if HIGHWAY_NATIVE_ECLIPSE_GROUNDED
import Foundation

enum EclipseRouteError:Error {case unsupportedScope,invalidSample,invalidCenterline}
struct EclipseRoadContext:Codable,Equatable {let heading,curvature,height,grade,vertical,bank:Double}
struct EclipseRoadPoint:Codable,Equatable {let x,y,z:Double}
struct EclipseRoadSurface:Codable,Equatable {let y,bank,crossSlope,grade,vertical,twist,nx,ny,nz:Double}
struct EclipseCorridor:Codable,Equatable {let min,max:Double,lane:Int,minSlope,maxSlope:Double}
struct EclipseForkShape:Codable,Equatable {let half,halfSlope,spread,spreadSlope:Double}
/// Exact distinct layout3, not another unbanked single-corridor Spec.
struct EclipseDividedRoute {
    static let sourceRevision=EclipseRouteData.sourceRevision
    static let halfWidth=EclipseRouteData.halfWidth
    let index=15,layout=3,direction=1,version=4
    let id="ridge15",name="Eclipse Cathedral",banked=false,divided=true
    private static let length=EclipseRouteData.length,step=EclipseRouteData.step,radians=2 * Double.pi / EclipseRouteData.length
    private struct PlanRow {let x,z:Double}
    private struct Band {let cycles,amplitude,slope,curve:Double
        init(_ k:Double,_ a:Double){let omega=k*EclipseDividedRoute.radians;cycles=k;amplitude=a;slope=a*omega;curve = -a*omega*omega}
    }
    private static let bands=EclipseRouteData.harmonics.map{Band($0.0,$0.1)}
    private static let centerline:[PlanRow]?={
        let b=EclipseRouteData.centerlineBase64.replacingOccurrences(of:"\n",with:"")
        guard let data=Data(base64Encoded:b),data.count==4801*16 else{return nil};let bytes=[UInt8](data)
        func value(_ i:Int)->Double {var bits:UInt64=0;for j in 0..<8 {bits |= UInt64(bytes[i+j]) << (j*8)};return Double(bitPattern:bits)}
        var rows=[PlanRow]();rows.reserveCapacity(4801);for i in 0..<4801 {let x=value(i*16),z=value(i*16+8);guard x.isFinite,z.isFinite else{return nil};rows.append(.init(x:x,z:z))}
        guard rows.first?.x==0,rows.first?.z==0 else{return nil};return rows
    }()
    init(mode:StockPassMode,index:Int=15,layout:Int=3,direction:Int=1,version:Int=4)throws {
        guard mode.handling == .sport,StockPassMode.supportedRuleset==EclipseRouteData.ruleset,index==15,layout==3,direction==1,version==4 else{throw EclipseRouteError.unsupportedScope}
        guard Self.centerline != nil else{throw EclipseRouteError.invalidCenterline}
    }
    private func check(_ s:Double,_ x:Double=0)throws {guard s.isFinite,x.isFinite,abs(s)<=10_000_000,abs(x)<=1_000 else{throw EclipseRouteError.invalidSample}}
    private func phase(_ s:Double)->Double{s-Self.length*floor(s/Self.length)}
    private static func ease(_ t:Double)->Double {t*t*t*(10+t*(-15+6*t))}
    private static func rate(_ t:Double)->Double {30*t*t*(1-t)*(1-t)}
    private func bearing(_ d:Double)->(heading:Double,curvature:Double){let rows=EclipseRouteData.headings;var a=0,b=rows.count-1;while b-a>1{let m=(a+b)/2;if rows[m].0<=d{a=m}else{b=m}};let lo=rows[a],hi=rows[a+1],n=hi.0-lo.0,t=(d-lo.0)/n,turn=hi.1-lo.1;return(lo.1+turn*t*t*(3-2*t),turn*6*t*(1-t)/n)}
    private func elevation(_ s:Double,_ d:Double)->(height:Double,grade:Double,vertical:Double){let q=d*Self.radians,base = -EclipseRouteData.drop/Self.length;var y=base*s,g=base,v=0.0
        for b in Self.bands {let a=b.cycles*q,si=sin(a);y+=b.amplitude*si;g+=b.slope*cos(a);v+=b.curve*si}
        var cy=0.0,cg=0.0,cv=0.0;for (center,width,amplitude) in EclipseRouteData.crests {let d=d-center;if abs(d)<width {let x=d/width,b=1-x*x;cy=amplitude*b*b*b;cg = -6*amplitude*x*b*b/width;cv = -6*amplitude*b*(1-5*x*x)/(width*width);break}}
        return(y+cy,g+cg,v+cv)
    }
    func context(at s:Double)throws->EclipseRoadContext{try check(s);let d=phase(s),h=bearing(d),q=elevation(s,d);return .init(heading:h.heading,curvature:h.curvature,height:q.height,grade:q.grade,vertical:q.vertical,bank:0)}
    func curvature(at s:Double)throws->Double{try check(s);return bearing(phase(s)).curvature}
    func surface(at s:Double,lateral x:Double)throws->EclipseRoadSurface {try check(s,x);let q=elevation(s,phase(s)),n=1/sqrt(1+q.grade*q.grade);return .init(y:q.height,bank:0,crossSlope:0,grade:q.grade,vertical:q.vertical,twist:0,nx:-0.0,ny:n,nz:-q.grade*n)}
    func point(at s:Double,lateral x:Double)throws->EclipseRoadPoint {try check(s,x);guard let rows=Self.centerline,let last=rows.last else{throw EclipseRouteError.invalidCenterline};let lap=floor(s/Self.length),f=(s-lap*Self.length)/Self.step,i=Int(min(4799,max(0,floor(f)))),t=f-Double(i),a=rows[i],b=rows[i+1];let road=try context(at:s)
        var px=lap*last.x+a.x+(b.x-a.x)*t,pz=lap*last.z+a.z+(b.z-a.z)*t;if x != 0 {px += x*cos(road.heading);pz += x*sin(road.heading)};return .init(x:px,y:road.height,z:pz)
    }
    /// Original two discrete fork cycles. Physical offset remains metres, not a lane ID or teleportation target.
    func shape(at s:Double)throws->EclipseForkShape {try check(s);let q=phase(s),start=EclipseRouteData.sharedHalfWidth/3,branch=EclipseRouteData.branchHalfWidth,extra=EclipseRouteData.fullGap;var half=start,halfSlope=0.0,spread=0.0,spreadSlope=0.0
        for (widen,split,full,merge,join,narrow) in EclipseRouteData.forks {
            if q<widen || q>=narrow{continue}
            if q<split{let t=(q-widen)/(split-widen),change=branch-start;half+=change*Self.ease(t);halfSlope=change*Self.rate(t)/(split-widen)}
            else if q>=join{let t=(narrow-q)/(narrow-join),change=branch-start;half+=change*Self.ease(t);halfSlope = -change*Self.rate(t)/(narrow-join)}
            else {half=branch;if q<full{let t=(q-split)/(full-split);spread=extra*Self.ease(t);spreadSlope=extra*Self.rate(t)/(full-split)}else if q<=merge{spread=extra}else{let t=(join-q)/(join-merge);spread=extra*Self.ease(t);spreadSlope = -extra*Self.rate(t)/(join-merge)}}
            break
        }
        return .init(half:half,halfSlope:halfSlope,spread:spread,spreadSlope:spreadSlope)
    }
    private func bounds(_ row:EclipseForkShape,lane:Int)->EclipseCorridor {let c=Double(lane)*(2*row.half+row.spread),slope=Double(lane)*(2*row.halfSlope+row.spreadSlope);return .init(min:c-row.half,max:c+row.half,lane:lane,minSlope:slope-row.halfSlope,maxSlope:slope+row.halfSlope)}
    func branch(at s:Double,lane:Int)throws->EclipseCorridor{guard (-1...1).contains(lane) else{throw EclipseRouteError.invalidSample};return bounds(try shape(at:s),lane:lane)}
    /// The actual *previous* x selects ownership at the *arriving* station. Tie goes centre; shared plaza remains one corridor.
    func corridor(at s:Double,lateral fromX:Double)throws->EclipseCorridor{try check(s,fromX);let row=try shape(at:s);if row.spread==0{return .init(min:-3*row.half,max:3*row.half,lane:0,minSlope:-3*row.halfSlope,maxSlope:3*row.halfSlope)};let divider=row.half+row.spread*0.5;return bounds(row,lane:fromX < -divider ? -1 : fromX > divider ? 1:0)}
    func corridors(at s:Double)throws->[[Double]] {let row=try shape(at:s);if row.spread==0{return [[-3*row.half,3*row.half]]};return [-1,0,1].map{let b=bounds(row,lane:$0);return[b.min,b.max]}}
}
#endif
