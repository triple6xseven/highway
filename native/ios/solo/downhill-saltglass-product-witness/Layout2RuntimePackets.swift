#if HIGHWAY_NATIVE_SALTGLASS_ROUTE
import Foundation

/// Exact per-route render contract, separate from the physical solver. A
/// schema/width/palette is not an implicit admission of any other route.
protocol NativeLayout2RenderSpec: NativeUnbankedCorridorSpec {
    static var sceneStem:String{get};static var sceneMagic:String{get};static var sceneSchema:Int{get}
    static var manifestPin:String{get};static var binaryPin:String{get};static var appearancePin:String{get}
    static var ribbonPlanPin:String{get};static var ribbonRowsPin:String{get};static var sceneBytes:Int{get}
    static var crossSection:[Float]{get};static var skyFragment:String{get};static var ridgeVertex:String{get}
    static var fog:[Float]{get};static var horizon:[Float]{get};static var skyLow:[Float]{get};static var skyHigh:[Float]{get}
    static var ridgeTints:[[Float]]{get};static var ridgeScale:[Float]{get};static var ridgeRotation:Float{get}
    static var farMist:[Float]{get};static var farVertices:Int{get};static var farIndices:Int{get};static var haloCount:Int{get}
}
extension SaltglassRouteData:NativeLayout2RenderSpec {
    static let sceneStem="Saltglass",sceneMagic="HWSALT03",sceneSchema=3,sceneBytes=1062646
    static let manifestPin="98bff023497d0ec3bab2b0c26f4501b6a189e93106704015bf57ae1ee4638d87"
    static let binaryPin="f28ba9f5a96ad0881efba47910bf6c364b16ddf739f1113ebae486a542d3cb93"
    static let appearancePin="7b8924a7fe2dc107ab639085c7ee48733f3aa50332dc46dd3628a8b6f729f8e5"
    static let ribbonPlanPin="e9f5576509750eb0c4b010515d2733517ac463951badf15ef7b4ec8be784f5e4"
    static let ribbonRowsPin="724679a4aa42b39c6e4ccd9b52ad9df4ce55e50687de78e17e22e9e235c8f9cb"
    static let crossSection:[Float]=[-6.949999809265137,0.7900000214576721,-6.539999961853027,0.7900000214576721,-6.539999961853027,0.7099999785423279,-6.579999923706055,0.6100000143051147,-6.579999923706055,0.33000001311302185,-6.460000038146973,0.25999999046325684,-6.399999618530273,0,6.399999618530273,0,6.460000038146973,0.25999999046325684,6.579999923706055,0.33000001311302185,6.579999923706055,0.6100000143051147,6.539999961853027,0.7099999785423279,6.539999961853027,0.7900000214576721,6.949999809265137,0.7900000214576721]
    static let skyFragment="saltglassSkyFragment",ridgeVertex="layout2ScaledRidgeVertex"
    static let fog:[Float]=[0.2704977910022518,0.4286904966038916,0.43415363616478553]
    static let horizon:[Float]=[0.5568627450980392,0.6862745098039216,0.6901960784313725]
    static let skyLow:[Float]=[0.9999999999999999,0.9019622776864271,0.7372585325549368]
    static let skyHigh:[Float]=[0.25098645195783614,0.45882944388062535,0.5529465382130615]
    static let ridgeTints:[[Float]]=[[0.5332764040016892,0.7230551289161951,0.6795424696265424],[0.3712376804636741,0.6038273388475408,0.6375968739867731],[0.13286832154414627,0.3005437944049895,0.3712376804636741]]
    static let ridgeScale:[Float]=[0.13,0.21,0.29],ridgeRotation:Float=6.64
    static let farMist:[Float]=[0.33245153633549385,0.3915724777393922,0.38642943377667954]
    static let farVertices=261,farIndices=1161,haloCount=3
}
extension NativeLayout2RenderSpec {
    static var renderPinned:Bool {
        // First independently admitted resource identity only; other pinned
        // mechanical types do not automatically acquire visible product scenes.
        ObjectIdentifier(Self.self)==ObjectIdentifier(SaltglassRouteData.self) && isPinnedCorridor && index==8 && layout==2 && id=="ridge8" && version==4 && halfWidth==6.4 && sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && ruleset==GroundedPassConfiguration.ruleset
    }
}
enum Layout2RuntimePacketError:Error {case badPacket}
enum Layout2RenderDomain<Spec:NativeLayout2RenderSpec> {
    typealias Route=NativeUnbankedCorridorRoute<Spec>
    static func admitsStation(_ s:Double)->Bool {
        #if HIGHWAY_NATIVE_SALTGLASS_PERIODIC_RENDER
        return Spec.renderPinned && s.isFinite && (0...(Route.maxStation-500)).contains(s)
        #else
        return Spec.renderPinned && s.isFinite && (0...2400).contains(s)
        #endif
    }
    static func offset(station:Double,route:Route)throws->SIMD3<Double> {
        guard admitsStation(station),route.id==Spec.id,route.index==Spec.index,route.layout==2,route.direction==1 else{throw Layout2RuntimePacketError.badPacket}
        #if HIGHWAY_NATIVE_SALTGLASS_PERIODIC_RENDER
        let cycle=floor(station/Route.length),phase=station-cycle*Route.length,lap=try route.point(at:Route.length,lateral:0)
        guard cycle.isFinite,cycle>=0,phase>=0,phase<Route.length else{throw Layout2RuntimePacketError.badPacket}
        return SIMD3(cycle*lap.x,cycle*lap.y,cycle*lap.z)
        #else
        return .zero
        #endif
    }
}
struct Layout2RuntimePacket<Spec:NativeLayout2RenderSpec>:Codable,Equatable {
    typealias Route=NativeUnbankedCorridorRoute<Spec>
    let routeID:String;let routeIndex,layout,direction,vehicleID:Int
    let committedTick:Int
    let station,lateral,relativeYaw,worldYaw,heading,grade,time,brake,roll,pitch,deflection:Double
    let world:EmberRoadPoint
    let hits:Int
    let airY,airPitch,rigidRoll:Double;let airborne,backing:Bool
    // Only the known genuinely grounded layout2 scope is admitted.
    static func make(ride:GroundedUnbankedCorridorRide<Spec>,route:Route)throws->Self {
        guard ride.routeID==route.id else{throw Layout2RuntimePacketError.badPacket}
        return try make(snapshot:ride.snapshot,route:route)
    }
    private static func make(snapshot:GroundedRideSnapshot,route:Route)throws->Self {
        let q=snapshot.ground,h=snapshot.history,s=q.suspension,m=q.motion
        guard q.vehicleID==31,q.handling=="sport",q.tick==h.ticks,snapshot.crest==nil,s.tumbleRoll==0,s.tumblePitch==0,s.bankRate==0,s.endRate==0,s.airPitch==0,h.reverseSpeed==0 else{throw Layout2RuntimePacketError.badPacket}
        let point=try route.point(at:m.s,lateral:m.x),heading=try route.heading(at:m.s),grade=try route.grade(at:m.s)
        let f=Self(routeID:route.id,routeIndex:route.index,layout:route.layout,direction:route.direction,vehicleID:q.vehicleID,committedTick:q.tick,station:m.s,lateral:m.x,relativeYaw:m.yaw,worldYaw:atan2(sin(heading+m.yaw),cos(heading+m.yaw)),heading:heading,grade:grade,time:h.time,brake:q.assists.brake,roll:s.roll,pitch:s.pitch,deflection:s.deflection,world:point,hits:h.hits,airY:0,airPitch:0,rigidRoll:0,airborne:false,backing:false)
        try validate(f,route:route);return f
    }
    static func make(state:GroundedRideFrameState,route:Route)throws->Self {
        let p=state.pose,q=state.ride.ground,h=state.ride.history,s=q.suspension,m=q.motion
        guard p.practiceRoute.index==Spec.index,p.practiceRoute.layout==2,p.practiceRoute.direction==1,state.phase != .inactive,q.tick==h.ticks,p.t==h.time,p.s==m.s,p.lateral==m.x,p.airY==0,!p.airborne,p.airPitch==0,p.rigidRoll==0,p.y==p.groundY,p.relativeRoll==s.roll,p.relativePitch==s.pitch else{throw Layout2RuntimePacketError.badPacket}
        let f=try make(snapshot:state.ride,route:route)
        guard f.world.x==p.x,f.world.y==p.y,f.world.z==p.z,f.heading==p.roadHeading,f.grade==p.roadGrade,f.worldYaw==p.yaw else{throw Layout2RuntimePacketError.badPacket}
        return f
    }
    static func validate(_ f:Self,route:Route)throws {
        let values=[f.station,f.lateral,f.relativeYaw,f.worldYaw,f.heading,f.grade,f.time,f.brake,f.roll,f.pitch,f.deflection,f.world.x,f.world.y,f.world.z,f.airY,f.airPitch,f.rigidRoll]
        guard !f.airborne,!f.backing,f.airY==0,f.airPitch==0,f.rigidRoll==0,Spec.renderPinned,route.id==Spec.id,route.index==Spec.index,route.layout==2,route.direction==1,f.routeID==route.id,f.routeIndex==route.index,f.layout==route.layout,f.direction==route.direction,f.vehicleID==31,values.allSatisfy({$0.isFinite}),Layout2RenderDomain<Spec>.admitsStation(f.station),abs(f.lateral)<=Spec.halfWidth,(0...1).contains(f.brake),f.time>=0,f.hits>=0,f.committedTick>=0,(-0.131...0.081).contains(f.deflection),
              (f.committedTick != 0 || (f.station==0 && f.time==0 && f.hits==0 && f.lateral==0 && f.relativeYaw==0 && f.brake==0)),
              try route.point(at:f.station,lateral:f.lateral).x==f.world.x,try route.point(at:f.station,lateral:f.lateral).y==f.world.y,try route.point(at:f.station,lateral:f.lateral).z==f.world.z,try route.heading(at:f.station)==f.heading,try route.grade(at:f.station)==f.grade,f.worldYaw==atan2(sin(f.heading+f.relativeYaw),cos(f.heading+f.relativeYaw)) else{throw Layout2RuntimePacketError.badPacket}
    }
}
private enum Layout2RibbonTopology {
    static let indices:[UInt16]={var ix:[UInt16]=[];ix.reserveCapacity(18720);for i in 0..<240{for j in 0..<13{let a=UInt16(i*14+j);ix.append(contentsOf:[a,a+1,a+14,a+14,a+1,a+15])}};return ix}()
}
struct Layout2RollingRoad<Spec:NativeLayout2RenderSpec> {
    typealias Packet=Layout2RuntimePacket<Spec>;typealias Route=NativeUnbankedCorridorRoute<Spec>
    struct Vertex{let xyz:SIMD3<Float>;let uv:SIMD2<Float>;let along:Float}
    let vertices:[Vertex],indices:[UInt16];let origin:EmberRoadPoint,heading:Double
    static var columns:Int{14};static var rows:Int{241}
    static var sourceIndices:[UInt16]{Layout2RibbonTopology.indices}
    static func build(packet:Packet,route:Route)throws->Self {
        try Packet.validate(packet,route:route)
        let s=packet.station,o=try route.point(at:s,lateral:0),theta=packet.heading,co=cos(theta),sn=sin(theta),uv=Spec.crossSection
        guard uv.count==28,abs(Double(abs(uv[12])-Float(Spec.halfWidth))) < 1e-6 else{throw Layout2RuntimePacketError.badPacket}
        var v:[Vertex]=[];v.reserveCapacity(columns*rows)
        for i in 0..<rows{let d=Double((i-16)*2),p=try route.point(at:s+d,lateral:0),dx=p.x-o.x,dz=p.z-o.z,h=try route.heading(at:s+d)-theta
            let lx=dx*co+dz*sn,lz=dz*co-dx*sn,ly=p.y-o.y,ct=cos(h),st=sin(h)
            for col in 0..<columns{let x=uv[col*2],y=uv[col*2+1],w=Double(x);v.append(.init(xyz:SIMD3(Float(lx+ct*w),Float(ly+Double(y)),Float(lz+st*w)),uv:SIMD2(x,y),along:Float(d)))}
        }
        guard v.count==3374,sourceIndices.count==18720 else{throw Layout2RuntimePacketError.badPacket};return .init(vertices:v,indices:sourceIndices,origin:o,heading:theta)
    }
}
/// Exact source grounded ZXC lamp anchor (same stock physical profile),
/// not a reused scene or unrelated route. Only grounded zero air/rigid roll.
struct Layout2Lamp {
    let origin:SIMD4<Double>,spread:SIMD3<Double>
    static func make<Spec:NativeLayout2RenderSpec>(_ f:Layout2RuntimePacket<Spec>)->Self {
        let cp=cos(f.pitch),sp=sin(f.pitch),cr=cos(f.roll),sr=sin(f.roll),grade=atan(f.grade),cg=cos(grade),sg=sin(grade),cy=cos(-f.relativeYaw),sy=sin(-f.relativeYaw)
        func inner(_ v:SIMD3<Double>)->SIMD3<Double>{let x=cr*v.x-sr*v.y,y=sr*v.x+cr*v.y;return SIMD3(x,cp*y-sp*v.z,sp*y+cp*v.z)}
        func outer(_ v:SIMD3<Double>)->SIMD3<Double>{let y=cg*v.y-sg*v.z,z=sg*v.y+cg*v.z;return SIMD3(cy*v.x+sy*z,y,-sy*v.x+cy*z)}
        let meanX=(0.520+0.760)/2,meanY=(0.680+0.690)/2,meanZ=(2.230+2.228)/2,p=outer(inner(SIMD3(0,meanY-0.347,meanZ))+SIMD3(0,0.347+f.deflection,0))+SIMD3(f.lateral,0,0),right=outer(inner(SIMD3(1,0,0)))
        return .init(origin:SIMD4(p.x,p.z,right.x,right.z),spread:SIMD3(meanX,10.6,0))
    }
}
typealias SaltglassRuntimePacket=Layout2RuntimePacket<SaltglassRouteData>
typealias SaltglassRenderDomain=Layout2RenderDomain<SaltglassRouteData>
typealias SaltglassRollingRoad=Layout2RollingRoad<SaltglassRouteData>
#endif
