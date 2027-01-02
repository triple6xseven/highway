#if HIGHWAY_NATIVE_COMPLEX_MOUNTAIN_VISUAL && HIGHWAY_NATIVE_ORBITAL_GROUNDED && HIGHWAY_NATIVE_ECLIPSE_GROUNDED
import Foundation

/// Presentation-only closed capability, preserving the existing typed physical owners.
/// No generalized new route admission, Stage, inputs, score, or flight/roll.
enum ComplexMountainVisualError:Error {case wrongOwner,invalidPacket,invalidView,invalidResource}
enum ComplexMountainVisualRoute {
    case orbital(OrbitalBankedRoute),eclipse(EclipseDividedRoute)
    var index:Int {switch self{case .orbital:return 14;case .eclipse:return 15}}
    var layout:Int {index==14 ? 2:3}
    var id:String {"ridge\(index)"};var name:String {index==14 ? "Orbital Descent":"Eclipse Cathedral"}
    var banked:Bool {index==14};var divided:Bool {index==15}
    var halfWidth:Double {banked ? 8.6:74.5};var columns:Int {banked ? 14:42}
    var far:Double {banked ? 760:720}
    struct Context:Equatable {let heading,curvature,height,grade,vertical,bank:Double}
    struct Surface:Equatable {let y,bank,crossSlope,grade,vertical,twist,nx,ny,nz:Double}
    func context(_ s:Double)throws->Context {switch self{case .orbital(let r):let a=try r.context(at:s);return .init(heading:a.heading,curvature:a.curvature,height:a.height,grade:a.grade,vertical:a.vertical,bank:a.bank);case .eclipse(let r):let a=try r.context(at:s);return .init(heading:a.heading,curvature:a.curvature,height:a.height,grade:a.grade,vertical:a.vertical,bank:a.bank)}}
    func point(_ s:Double,_ x:Double)throws->SIMD3<Double>{switch self{case .orbital(let r):let p=try r.point(at:s,lateral:x);return .init(p.x,p.y,p.z);case .eclipse(let r):let p=try r.point(at:s,lateral:x);return .init(p.x,p.y,p.z)}}
    func surface(_ s:Double,_ x:Double)throws->Surface {switch self{case .orbital(let r):let a=try r.surface(at:s,lateral:x);return .init(y:a.y,bank:a.bank,crossSlope:a.crossSlope,grade:a.grade,vertical:a.vertical,twist:a.twist,nx:a.nx,ny:a.ny,nz:a.nz);case .eclipse(let r):let a=try r.surface(at:s,lateral:x);return .init(y:a.y,bank:a.bank,crossSlope:a.crossSlope,grade:a.grade,vertical:a.vertical,twist:a.twist,nx:a.nx,ny:a.ny,nz:a.nz)}}
    func corridor(_ s:Double,_ x:Double)throws->EclipseCorridor {switch self{case .orbital:return .init(min:-halfWidth,max:halfWidth,lane:0,minSlope:0,maxSlope:0);case .eclipse(let r):return try r.corridor(at:s,lateral:x)}}
    func lap()throws->SIMD3<Double>{try point(2400,0)}
    func origin(_ station:Double)throws->SIMD3<Double>{try point(station,0)}
    func translation(_ station:Double)throws->SIMD3<Double>{guard station.isFinite,(0...9_999_500).contains(station) else{throw ComplexMountainVisualError.invalidPacket};return try lap()*floor(station/2400)}
    func rebase(_ p:SIMD3<Double>,station:Double)throws->SIMD3<Double>{try p-translation(station)}
    static func localToWorld(_ x:SIMD3<Double>,origin:SIMD3<Double>,heading:Double)->SIMD3<Double>{let c=cos(heading),s=sin(heading);return origin+SIMD3(c*x.x-s*x.z,x.y,s*x.x+c*x.z)}
    static func worldToLocal(_ x:SIMD3<Double>,origin:SIMD3<Double>,heading:Double)->SIMD3<Double>{let c=cos(heading),s=sin(heading),p=x-origin;return .init(p.x*c+p.z*s,p.y,p.z*c-p.x*s)}
    static func clamp(_ x:Double,_ lo:Double,_ hi:Double)->Double{max(lo,min(hi,x))}
    static func attitude(_ d:Surface,yaw:Double)->(pitch:Double,bank:Double){let c=cos(yaw),s=sin(yaw),rise=d.grade*c+d.crossSlope*s;return (atan(rise),atan((d.crossSlope*c-d.grade*s)/sqrt(1+rise*rise)))}
}
struct ComplexMountainVisualPacket:Equatable {
    let index,layout,committedTick,vehicleID:Int
    let station,lateral,relativeYaw,worldYaw,heading,centreGrade,bank,contactGrade,crossSlope,bodyPitch,bodyBank,time,speed,slip,brake,roll,pitch,deflection:Double
    let world,centre:SIMD3<Double>
    let currentCorridor:EclipseCorridor
    let hits:Int
    var routeID:String {"ridge\(index)"}
    /// Both factories take the existing actual committed route owner. A
    /// rendering packet is never used to hydrate physics or choose an action.
    static func make(ride:GroundedOrbitalRide,route:OrbitalBankedRoute)throws->Self {let p=try ride.worldPoint();return try build(ride.snapshot.ride,actualWorld:.init(p.x,p.y,p.z),route:.orbital(route),rideID:ride.routeID)}
    static func make(ride:GroundedEclipseRide,route:EclipseDividedRoute)throws->Self {let p=try ride.worldPoint();return try build(ride.snapshot,actualWorld:.init(p.x,p.y,p.z),route:.eclipse(route),rideID:ride.routeID)}
    private static func build(_ s:GroundedRideSnapshot,actualWorld:SIMD3<Double>,route:ComplexMountainVisualRoute,rideID:String)throws->Self {
        let q=s.ground,h=s.history,m=q.motion,b=q.suspension,d=try route.surface(m.s,m.x),c=try route.context(m.s),centre=try route.point(m.s,0)
        guard rideID==route.id,q.vehicleID==31,q.handling=="sport",q.tick==h.ticks,s.crest==nil,b.tumbleRoll==0,b.tumblePitch==0,b.bankRate==0,b.endRate==0,h.reverseSpeed==0 else{throw ComplexMountainVisualError.wrongOwner}
        let attitude=route.banked ? ComplexMountainVisualRoute.attitude(d,yaw:m.yaw):(pitch:atan(c.grade),bank:0.0)
        let f=Self(index:route.index,layout:route.layout,committedTick:q.tick,vehicleID:31,station:m.s,lateral:m.x,relativeYaw:m.yaw,worldYaw:atan2(sin(c.heading+m.yaw),cos(c.heading+m.yaw)),heading:c.heading,centreGrade:c.grade,bank:d.bank,contactGrade:d.grade,crossSlope:d.crossSlope,bodyPitch:attitude.pitch,bodyBank:attitude.bank,time:h.time,speed:m.v,slip:m.slip,brake:q.assists.brake,roll:b.roll,pitch:b.pitch,deflection:b.deflection,world:actualWorld,centre:centre,currentCorridor:try route.corridor(m.s,m.x),hits:h.hits)
        try f.validate(route);return f
    }
    func validate(_ route:ComplexMountainVisualRoute)throws {
        let values=[station,lateral,relativeYaw,worldYaw,heading,centreGrade,bank,contactGrade,crossSlope,bodyPitch,bodyBank,time,speed,slip,brake,roll,pitch,deflection,world.x,world.y,world.z,centre.x,centre.y,centre.z]
        guard values.allSatisfy(\.isFinite),index==route.index,layout==route.layout,vehicleID==31,(0...9_999_500).contains(station),abs(lateral)<=route.halfWidth,committedTick>=0,time>=0,hits>=0,(0...500).contains(speed),(0...1).contains(brake),abs(relativeYaw)<=Double.pi,abs(slip)<=Double.pi else{throw ComplexMountainVisualError.invalidPacket}
        if committedTick==0 {guard station==0,lateral==0,time==0,speed==0,relativeYaw==0,hits==0 else{throw ComplexMountainVisualError.invalidPacket}}
        let p=try route.point(station,lateral),c=try route.context(station),d=try route.surface(station,lateral),f=try route.corridor(station,lateral),a=route.banked ? ComplexMountainVisualRoute.attitude(d,yaw:relativeYaw):(pitch:atan(c.grade),bank:0.0)
        guard p==world,try route.point(station,0)==centre,c.heading==heading,c.grade==centreGrade,d.bank==bank,d.grade==contactGrade,d.crossSlope==crossSlope,a.pitch==bodyPitch,a.bank==bodyBank,f==currentCorridor,lateral>=f.min,lateral<=f.max,worldYaw==atan2(sin(heading+relativeYaw),cos(heading+relativeYaw)) else{throw ComplexMountainVisualError.invalidPacket}
    }
}
struct ComplexMountainRollingRoad {
    struct Vertex:Equatable {let xyz:SIMD3<Float>,uv:SIMD2<Float>,along:Float}
    let vertices:[Vertex],indices:[UInt16],origin:SIMD3<Double>,heading:Double,rear:Bool
    static let rows=241
    // Actual source public/road.wasm 14-column Float32 rail/deck template.
    private static let raw:[SIMD2<Float>]=[.init(-8.949999809265137,0.7900000214576721),.init(-8.539999961853027,0.7900000214576721),.init(-8.539999961853027,0.7099999785423279),.init(-8.579999923706055,0.6100000143051147),.init(-8.579999923706055,0.33000001311302185),.init(-8.460000038146973,0.25999999046325684),.init(-8.399999618530273,0),.init(8.399999618530273,0),.init(8.460000038146973,0.25999999046325684),.init(8.579999923706055,0.33000001311302185),.init(8.579999923706055,0.6100000143051147),.init(8.539999961853027,0.7099999785423279),.init(8.539999961853027,0.7900000214576721),.init(8.949999809265137,0.7900000214576721)]
    private static func sign(_ x:Double)->Double{x<0 ? -1:1}
    private static let stripOffsets:[Float]=raw.map{let x=Double($0.x);return Float(sign(x)*(abs(x)-Double(-raw[6].x)))}
    static func uv(route:ComplexMountainVisualRoute,col:Int)->SIMD2<Float>{let j=col%14,x=Double(raw[j].x);if route.divided{return .init(Float(Double(col/14-1)*19+sign(x)*9.5+Double(stripOffsets[j])),raw[j].y)};return .init(Float(x-sign(x)*2),raw[j].y)}
    static func topology(_ route:ComplexMountainVisualRoute)->[UInt16] {let n=route.columns,l=route.divided ? 3:1;var a:[UInt16]=[];a.reserveCapacity((rows-1)*l*13*6);for r in 0..<rows-1{for lane in 0..<l{for c in 0..<13{let k=UInt16(r*n+lane*14+c),w=UInt16(n);a.append(contentsOf:[k,k+1,k+w,k+w,k+1,k+w+1])}}};return a}
    /// Real source rolling geometry at arbitrary frame station. The 42-col
    /// divided ribbon has three independently indexed strips. Collapsing
    /// the two internal collars in a plaza never connects their triangles.
    static func row(route:ComplexMountainVisualRoute,station:Double,origin:SIMD3<Double>,heading:Double,relative:Double,along:Float)throws->[Vertex]{
        let s=station+relative,p=try route.point(s,0),c=try route.context(s),local=ComplexMountainVisualRoute.worldToLocal(p,origin:origin,heading:heading),h=c.heading-heading,co=cos(h),sn=sin(h)
        var a=[Vertex]();a.reserveCapacity(route.columns)
        if case .eclipse(let r)=route {let shape=try r.shape(at:s),collar=min(1,shape.spread*0.5/0.9)
            for lane in -1...1{let b=try r.branch(at:s,lane:lane);for j in 0..<14{let right=j>=7,edge=right ? b.max:b.min,f=(lane == -1 && !right || lane == 1 && right) ? 1:collar,x=edge+Double(stripOffsets[j])*f,y=local.y+Double(raw[j].y)*f;a.append(.init(xyz:SIMD3(Float(local.x+co*x),Float(y),Float(local.z+sn*x)),uv:uv(route:route,col:(lane+1)*14+j),along:along))}}
        }else{for j in 0..<14{let u=uv(route:route,col:j),x=Double(u.x)*(route.halfWidth/6.4),deck=local.y+Double(u.y);a.append(.init(xyz:SIMD3(Float(local.x+co*x),Float(deck+x*tan(c.bank)),Float(local.z+sn*x)),uv:u,along:along))}}
        return a
    }
    static func build(route:ComplexMountainVisualRoute,station:Double,rear:Bool=false)throws->Self{guard station.isFinite,abs(station)<=9_999_500 else{throw ComplexMountainVisualError.invalidPacket};let o=try route.point(station,0),h=try route.context(station).heading;var a:[Vertex]=[];a.reserveCapacity(route.columns*rows);for r in 0..<rows{let d=Double((r-16)*2);a.append(contentsOf:try row(route:route,station:station,origin:o,heading:h,relative:rear ? -d:d,along:Float(d)))};return .init(vertices:a,indices:topology(route),origin:o,heading:h,rear:rear)}
    static func build(packet:ComplexMountainVisualPacket,route:ComplexMountainVisualRoute,rear:Bool=false)throws->Self {try packet.validate(route);return try build(route:route,station:packet.station,rear:rear)}
}
/// Exact source subproblem, not an independent chase camera/Stage owner.
/// The established presentation camera supplies its pre-correction local eye.
struct ComplexMountainCameraSeam {
    enum Mount:Equatable {case chase,rear,cabin,bonnet,driver}
    static func clampLateral(_ proposed:Double,packet:ComplexMountainVisualPacket,route:ComplexMountainVisualRoute,mount:Mount)throws->Double {
        try packet.validate(route);guard proposed.isFinite else{throw ComplexMountainVisualError.invalidView}
        // world.js source lateral clamp belongs to external Chase/rear,
        // not to body-mounted cabin/bonnet/driver offsets.
        guard mount == .chase || mount == .rear else{return proposed}
        if route.divided{return ComplexMountainVisualRoute.clamp(proposed,packet.currentCorridor.min+1.6,packet.currentCorridor.max-1.6)}
        let limit=mount == .rear ? 15.1:4.18;return ComplexMountainVisualRoute.clamp(proposed,-limit,limit)
    }
    static func correctedEye(_ local:SIMD3<Double>,packet:ComplexMountainVisualPacket,route:ComplexMountainVisualRoute,mount:Mount)throws->SIMD3<Double>{try packet.validate(route);guard [local.x,local.y,local.z].allSatisfy(\.isFinite),abs(local.z)<=40 else{throw ComplexMountainVisualError.invalidView}
        if route.divided {let x=try clampLateral(local.x,packet:packet,route:route,mount:mount);return .init(x,local.y,local.z)}
        // world.js actual banked source: use both current local x and z, not flat grade or a fixed centerline plane.
        let across=ComplexMountainVisualRoute.clamp(local.x,-route.halfWidth,route.halfWidth),d=try route.surface(packet.station-local.z,across)
        let tangent=tan(atan(packet.centreGrade)),flat=mount == .driver ? 0.23*tangent : (mount == .cabin || mount == .bonnet) ? 0.38*tangent : -local.z*tangent*0.89
        return .init(local.x,local.y+d.y-packet.centre.y-flat,local.z)
    }
    struct HorizonLean {
        private(set) var roll=0.0
        mutating func reset(){roll=0}
        /// Exact original OrbitalHorizonLean dissipates view-local lean at
        /// display time; a new view/warp resets rather than retaining it.
        mutating func update(bank:Double,dt:Double,reset changed:Bool,seated:Bool,rear:Bool,reduced:Bool,look:Double=0)throws->Double{
            guard [bank,dt,look].allSatisfy(\.isFinite),abs(bank)<=0.421,dt>=0 else{throw ComplexMountainVisualError.invalidView};if reduced{reset();return 0};let facing=rear ? -1:cos(look),cap=seated ? 0.145:0.105,target=ComplexMountainVisualRoute.clamp(bank*facing*(seated ? 0.39:0.30),-cap,cap);if changed{roll=target}else{roll+=(target-roll) * -expm1(-5.3*ComplexMountainVisualRoute.clamp(dt,0,0.1))};return roll
        }
    }
}

/// Original stock ZXC31 lampAnchor nested chassis/suspension transform, with
/// exact banked body plane from the current committed pose. Road lighting is
/// still only presentation; no alternative brake/vehicle authority.
struct ComplexMountainLamp {
    let origin:SIMD4<Double>,spread:SIMD3<Double>
    static func make(_ f:ComplexMountainVisualPacket)->Self {
        let cp=cos(f.pitch),sp=sin(f.pitch),cr=cos(f.roll),sr=sin(f.roll),cg=cos(f.bodyPitch),sg=sin(f.bodyPitch),cb=cos(f.bodyBank),sb=sin(f.bodyBank),cy=cos(-f.relativeYaw),sy=sin(-f.relativeYaw)
        func inner(_ v:SIMD3<Double>)->SIMD3<Double>{let x=cr*v.x-sr*v.y,y=sr*v.x+cr*v.y;return .init(x,cp*y-sp*v.z,sp*y+cp*v.z)}
        func outer(_ v:SIMD3<Double>)->SIMD3<Double>{let r=SIMD3(cb*v.x-sb*v.y,sb*v.x+cb*v.y,v.z),y=cg*r.y-sg*r.z,z=sg*r.y+cg*r.z;return .init(cy*r.x+sy*z,y,-sy*r.x+cy*z)}
        let meanX=(0.520+0.760)/2,meanY=(0.680+0.690)/2,meanZ=(2.230+2.228)/2
        let p=outer(inner(.init(0,meanY-0.347,meanZ)) + SIMD3<Double>(0,0.347+f.deflection,0))+SIMD3(f.lateral,0,0),right=outer(inner(.init(1,0,0)))
        return .init(origin:.init(p.x,p.z,right.x,right.z),spread:.init(meanX,10.6,0))
    }
}
#endif
