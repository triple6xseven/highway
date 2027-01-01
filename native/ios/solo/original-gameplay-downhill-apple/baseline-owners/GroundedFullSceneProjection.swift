import Foundation
import Metal
import simd

/// One narrow capability for this restricted renderer. Construct BOTH real
/// verified resources from the very same SliceAsset once. There is no v1
/// scene, standalone short ribbon, injected resource or substitute geometry
/// in this capability, and no public access to the private GPU owners.
@MainActor
final class CanyonFullSceneryAsset {
    private let scenery: CanyonFullScenery
    private let ribbon: CanyonFullRibbonMetal
    let vehicleID: Int
    let vehicleName: String
    let sourceRevision: String

    init(device: MTLDevice,library: MTLLibrary,colorPixelFormat: MTLPixelFormat,
         depthPixelFormat: MTLPixelFormat,sampleCount: Int,asset: SliceAsset) throws {
        let id=GroundedZxcSportLab.vehicleID
        guard PassSuspensionData.profiles.indices.contains(id) else { throw GroundedSceneProjectionError.incompatibleOwnerOrAsset }
        let stock=PassSuspensionData.profiles[id]
        guard asset.vehicle.id==id,asset.vehicle.name==stock.name,asset.vehicle.name=="ZXC mobile",
              asset.vehicle.mass==stock.mass,asset.vehicle.wheelbase==stock.wheelbase,asset.vehicle.track==stock.track,
              asset.sourceRevision == CanyonFullSceneryData.sourceRevision,PassSuspensionData.sourceRevision==asset.sourceRevision,
              CanyonPassRoute.sourceRevision == CanyonFullSceneryData.sourceRevision,
              GroundedPassConfiguration.sourceRevision == CanyonFullSceneryData.sourceRevision,
              CanyonFullSceneryData.scopeStations == (0.0...2400.0),
              CanyonFullRibbonData.firstStation == -2400, CanyonFullRibbonData.lastStation == 4800,
              CanyonFullRibbonData.sectionCount == 60 else { throw GroundedSceneProjectionError.incompatibleOwnerOrAsset }
        // The actual v2 pinned loader validates resource, all 20 packed
        // sections/windows and the source route digest. Only after that, use
        // the SAME immutable route to construct the proved three-lap ribbon.
        // If either initialization fails no capability can be issued.
        let source=try CanyonFullScenery(device:device,library:library,colorPixelFormat:colorPixelFormat,
            depthPixelFormat:depthPixelFormat,sampleCount:sampleCount,asset:asset)
        let roadProfile=try NativeRoadProfile(asset.route)
        let fullRoad=try CanyonFullRibbonMetal(device:device,profile:roadProfile)
        scenery=source;ribbon=fullRoad
        vehicleID=asset.vehicle.id;vehicleName=asset.vehicle.name;sourceRevision=asset.sourceRevision
    }

    fileprivate func prepare(camera: NativeRendererMath.Camera,station: Double,drawableHeight: Int) throws -> CanyonFullSceneView {
        try scenery.prepare(camera:camera,station:station,drawableHeight:drawableHeight)
    }
    fileprivate func drawSkyline(_ encoder: MTLRenderCommandEncoder,frame: CanyonFullSceneView) {
        scenery.drawSkyline(encoder,frame:frame)
    }
    fileprivate func drawRibbon(_ encoder: MTLRenderCommandEncoder,frame: CanyonFullSceneView) {
        // Caller supplies the existing native road shader, depth and identity
        // model. Use precisely the same actual camera as the scenery token.
        ribbon.draw(encoder,camera:frame.camera)
    }
    fileprivate func drawBody(_ encoder: MTLRenderCommandEncoder,frame: CanyonFullSceneView) {
        scenery.drawBody(encoder,frame:frame)
    }
}

private enum GroundedFullSceneEnvironment {
    case canyon(CanyonFullSceneView)
    #if HIGHWAY_NATIVE_SAFFRON_ROUTE
    case saffron(SaffronRuntimePacket,width:Int,height:Int)
    #endif
    #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
    case foxfire(FoxfireRuntimePacket,width:Int,height:Int)
    #endif
}
private enum GroundedFullSceneEnvironmentOwner {
    case canyon(CanyonFullSceneryAsset)
    #if HIGHWAY_NATIVE_SAFFRON_ROUTE
    case saffron(SaffronRuntimeSceneRenderer)
    #endif
    #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
    case foxfire(FoxfireRuntimeSceneRenderer)
    #endif
}
/// The exact SAME value supplies car, road, sky, authored scenery, HUD/telemetry
/// and existing contact footprint. It is an ephemeral presentation, not a
/// command, recorder, solver result, replay or shareable score receipt.
struct GroundedFullSceneFrame {
    let pose: GroundedSceneFrame
    fileprivate let environment:GroundedFullSceneEnvironment
    var practiceRoute:NativeDownhillPracticeRoute {
        switch environment {case .canyon:return .canyon
        #if HIGHWAY_NATIVE_SAFFRON_ROUTE
        case .saffron:return .saffron
        #endif
        #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
        case .foxfire:return .foxfire
        #endif
        }
    }
    let wheelRack: ZxcNativeWheelRack?
    fileprivate let projectionID: UUID
    fileprivate let generation: UInt64
    fileprivate init(pose: GroundedSceneFrame,environment: GroundedFullSceneEnvironment,wheelRack: ZxcNativeWheelRack?,projectionID: UUID,generation: UInt64) {
        self.pose=pose;self.environment=environment;self.wheelRack=wheelRack;self.projectionID=projectionID;self.generation=generation
    }
}

enum GroundedFullSceneError: Error, Equatable {
    case nestedFrame, staleFrame, generationExhausted, unqualifiedDrivingView, missingContactSupport, contactSupportAlreadyInstalled, incompatibleWheelMode
}

/// Inactive v2 live path, bound only to the actual @MainActor fixed ZXC
/// Sport touch binding. The raw GroundedRideFrameAdapter and its lease,
/// controls, timing, cancellation/resume/reset APIs remain entirely private
/// to the binding/controller. Render code does not own a duplicate reducer,
/// timer, physics clock or input sample, or receive arbitrary state inputs.
@MainActor
final class GroundedFullSceneProjection {
    private weak var binding: ZxcSportTouchBinding?
    private let environmentOwner:GroundedFullSceneEnvironmentOwner
    private let projectionID=UUID()
    private var generation: UInt64=0
    private var activeGeneration: UInt64?
    // Separate candidate presentation; current app's constructor defaults
    // to the existing upright path. No rolled admission without the exact
    // material owner's once-decoded, immutable equipped support geometry.
    let requiresContactSupport: Bool
    // Separate opt-in: the exact reduced-motion source steering rack
    // from one committed physics snapshot. No renderer-owned wheel phase.
    let requiresSteeredWheels: Bool
    private var contactSupport: ZxcNativeContactSupport?

    init(binding: ZxcSportTouchBinding,asset: CanyonFullSceneryAsset,
         requiresContactSupport: Bool = false,requiresSteeredWheels: Bool = false) throws {
        guard binding.practiceRoute == .canyon,binding.vehicleID == GroundedZxcSportLab.vehicleID,
              binding.vehicleID == asset.vehicleID,binding.vehicleName == asset.vehicleName,
              asset.sourceRevision == GroundedPassConfiguration.sourceRevision else {
            throw GroundedSceneProjectionError.incompatibleOwnerOrAsset
        }
        guard !requiresSteeredWheels || requiresContactSupport else { throw GroundedFullSceneError.incompatibleWheelMode }
        self.binding=binding;self.environmentOwner = .canyon(asset);self.requiresContactSupport=requiresContactSupport
        self.requiresSteeredWheels=requiresSteeredWheels
    }

    #if HIGHWAY_NATIVE_SAFFRON_ROUTE
    init(binding:ZxcSportTouchBinding,saffron:SaffronRuntimeSceneRenderer)throws {
        guard binding.practiceRoute == .saffron,binding.vehicleID==GroundedZxcSportLab.vehicleID,binding.vehicleName=="ZXC mobile",
              saffron.route.id=="ridge1",saffron.route.index==1,saffron.route.layout==1,saffron.route.direction==1 else {
            throw GroundedSceneProjectionError.incompatibleOwnerOrAsset
        }
        self.binding=binding;environmentOwner = .saffron(saffron)
        #if HIGHWAY_NATIVE_SAFFRON_PURE_ROLL
        // Actual stock geometry, independently steered front wheels, and
        // actual native mesh support. Never a fake body or clearance volume.
        requiresContactSupport=true;requiresSteeredWheels=true
        #else
        requiresContactSupport=false;requiresSteeredWheels=false
        #endif
    }
    #endif
    #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
    init(binding:ZxcSportTouchBinding,foxfire:FoxfireRuntimeSceneRenderer)throws {
        guard binding.practiceRoute == .foxfire,binding.vehicleID==GroundedZxcSportLab.vehicleID,binding.vehicleName=="ZXC mobile",
              foxfire.route.id=="ridge2",foxfire.route.index==2,foxfire.route.layout==1,foxfire.route.direction==1 else {
            throw GroundedSceneProjectionError.incompatibleOwnerOrAsset
        }
        self.binding=binding;environmentOwner = .foxfire(foxfire)
        #if HIGHWAY_NATIVE_FOXFIRE_PURE_ROLL
        // Actual stock geometry, independently steered front wheels, and
        // actual native mesh support. Never a fake body or clearance volume.
        requiresContactSupport=true;requiresSteeredWheels=true
        #else
        requiresContactSupport=false;requiresSteeredWheels=false
        #endif
    }
    #endif
    // Called only during the actual ZXC material owner's successful setup,
    // with support built from its already authenticated draw vertices. No
    // replacement after a frame, no runtime fallback or mutable mesh cache.
    func installContactSupport(_ support: ZxcNativeContactSupport) throws {
        guard requiresContactSupport, contactSupport==nil, generation==0, activeGeneration==nil else {
            throw GroundedFullSceneError.contactSupportAlreadyInstalled
        }
        guard support.steeredWheels==requiresSteeredWheels else { throw GroundedFullSceneError.incompatibleWheelMode }
        contactSupport=support
    }

    // Call once for the admitted drawable, AFTER the independent binding
    // frame callback. Physics must continue to be driven by its own actual
    // display/frame owner even when this GPU draw is cancelled/skipped.
    // Synchronous main actor scope prevents queued or retagged render frames:
    // exactly one immutable snapshot; no await, render callbacks, lease read
    // or timestamp. An expired token cannot encode even if copied by caller.
    // Nil means the binding was abandoned/retired, not a paused physics tick.
    func withFrame<T>(drawableWidth: Int,drawableHeight: Int,
                      _ render: (GroundedFullSceneFrame)throws->T) throws -> T? {
        guard activeGeneration==nil else { throw GroundedFullSceneError.nestedFrame }
        guard generation<UInt64.max else { throw GroundedFullSceneError.generationExhausted }
        guard let binding else { generation+=1; return nil }
        guard !requiresContactSupport || contactSupport != nil else { throw GroundedFullSceneError.missingContactSupport }
        generation+=1
        let state=binding.snapshot  // the ONE owner read for this presentation
        guard state.phase != .inactive else { return nil }
        guard drawableWidth>0,drawableHeight>0,drawableWidth<=16_384,drawableHeight<=16_384 else {
            throw GroundedSceneProjectionError.invalidDrawable
        }
        let aspect=Float(drawableWidth)/Float(drawableHeight)
        guard (0.4...2.4).contains(aspect) else { throw GroundedSceneProjectionError.invalidDrawable }
        // Frame lease/cancellation remains binding-owned. A synchronous
        // geometry/lifecycle mismatch must not be presented as continuing
        // live driving. Frozen paused/interrupted/terminal is still drawable.
        if state.phase == .driving && (!state.foreground || !state.focused) { throw GroundedFullSceneError.unqualifiedDrivingView }
        let p=state.pose, q=state.ride.ground, history=state.ride.history
        let roll=q.suspension.roll,pitch=q.suspension.pitch,travel=q.suspension.deflection,brake=q.assists.brake
        // Same exact narrow source projection fields as v1. No v1 coverage
        // predicate or scene is constructed; its old guard remains intact.
        guard q.vehicleID==GroundedZxcSportLab.vehicleID,q.handling==GroundedZxcSportLab.handling,
              q.tick==history.ticks,history.time==p.t,p.s==q.motion.s,p.lateral==q.motion.x,
              roll==p.relativeRoll,pitch==p.relativePitch,
              p.airPitch==q.suspension.airPitch,p.airY==(state.ride.crest?.airY ?? 0),
              p.airborne==(state.ride.crest?.airborne ?? false),p.y==p.groundY+p.airY,
              p.airY.isFinite,p.airY>=0,p.airPitch.isFinite,abs(p.airPitch)<=4,
              (state.ride.crest != nil || (p.airY==0 && p.airPitch==0 && !p.airborne)),
              p.rigidRoll==q.suspension.tumbleRoll,p.rigidRoll.isFinite,abs(p.rigidRoll)<=Double.pi,
              q.suspension.tumblePitch==0,q.suspension.endRate==0,q.suspension.bankRate.isFinite,
              (requiresContactSupport || (p.rigidRoll==0 && q.suspension.bankRate==0)),
              p.x.isFinite,p.y.isFinite,p.z.isFinite,p.yaw.isFinite,p.roadHeading.isFinite,p.roadGrade.isFinite,
              p.speed.isFinite,p.t.isFinite,p.s.isFinite,p.lateral.isFinite,roll.isFinite,pitch.isFinite,travel.isFinite,brake.isFinite,
              (0...1).contains(brake),(-0.131...0.081).contains(travel),p.t>=0,p.speed>=0,
              abs(p.lateral)<=CanyonPassRoute.halfWidth,abs(p.x)<100_000,abs(p.y)<100_000,abs(p.z)<100_000 else {
            throw GroundedSceneProjectionError.invalidCommittedPose
        }
        var renderWorld=SIMD3<Double>(p.x,p.y,p.z)
        #if HIGHWAY_NATIVE_SAFFRON_ROUTE && HIGHWAY_NATIVE_SAFFRON_PERIODIC_RENDER
        if case .saffron(let asset)=environmentOwner {
            renderWorld -= try SaffronRenderDomain.offset(station:p.s,route:asset.route)
        }
        #endif
        #if HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_FOXFIRE_PERIODIC_RENDER
        if case .foxfire(let asset)=environmentOwner {
            renderWorld -= try FoxfireRenderDomain.offset(station:p.s,route:asset.route)
        }
        #endif
        let position=SIMD3<Float>(Float(renderWorld.x),Float(renderWorld.y),Float(renderWorld.z)),yaw=Float(p.yaw)
        let ground=NativeRendererMath.vehicleAxes(yaw:yaw,
            road:.init(heading:Float(p.roadHeading),grade:Float(p.roadGrade),bank:0))
        let camera=NativeRendererMath.chase(position:position,vehicle:ground,aspect:aspect)
        // The actual full loader qualifies the same camera/matrix/route
        // coverage as the actual full ribbon scope (0...2400m). A failure
        // cannot be repaired by an old replay frame, camera clamp or crop.
        let environment:GroundedFullSceneEnvironment
        switch environmentOwner {
        case .canyon(let asset):
            guard p.practiceRoute == .canyon else{throw GroundedSceneProjectionError.incompatibleOwnerOrAsset}
            environment = .canyon(try asset.prepare(camera:camera,station:p.s,drawableHeight:drawableHeight))
        #if HIGHWAY_NATIVE_SAFFRON_ROUTE
        case .saffron(let asset):
            let f=try SaffronRuntimePacket.make(state:state,route:asset.route)
            environment = .saffron(f,width:drawableWidth,height:drawableHeight)
        #endif
        #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
        case .foxfire(let asset):
            let f=try FoxfireRuntimePacket.make(state:state,route:asset.route)
            environment = .foxfire(f,width:drawableWidth,height:drawableHeight)
        #endif
        }
        // The entire chassis (including unsprung wheels) follows the real
        // solvers' vertical coordinate and road-relative air pitch. Rotate
        // about the local right axis once; sprung attitude remains separate.
        // Do not feed air rotation into the chase's road-aligned axes.
        let a=Float(p.airPitch), c=cos(a), s=sin(a)
        let chassisAxes=a==0 ? ground : NativeRendererMath.Axes(right:ground.right,up:ground.up*c-ground.forward*s,
                                               forward:ground.forward*c+ground.up*s)
        let wheelRack=requiresSteeredWheels ? try ZxcNativeWheelRack(angle:q.assists.wheelAngle) : nil
        var visualAxes=chassisAxes,visualPosition=position
        if requiresContactSupport && (p.rigidRoll != 0 || p.airPitch != 0) {
            guard let support=contactSupport else { throw GroundedFullSceneError.missingContactSupport }
            func wide(_ v:SIMD3<Float>)->SIMD3<Double> {SIMD3(Double(v.x),Double(v.y),Double(v.z))}
            func narrow(_ v:SIMD3<Double>)->SIMD3<Float> {SIMD3(Float(v.x),Float(v.y),Float(v.z))}
            let baseAxes=NativeContactAxes(right:wide(chassisAxes.right),up:wide(chassisAxes.up),back:wide(-chassisAxes.forward))
            // Source unbanked pass plane: local gradient (0,-grade) becomes
            // (grade*sin(heading),-grade*cos(heading)) in native world XZ.
            let corrected=try support.project(axes:baseAxes,rigidRoll:p.rigidRoll,springPitch:pitch,
                springRoll:roll,travel:travel,airY:p.airY,gx:p.roadGrade*sin(p.roadHeading),gz:-p.roadGrade*cos(p.roadHeading),rack:wheelRack)
            visualAxes=NativeRendererMath.Axes(right:narrow(corrected.axes.right),up:narrow(corrected.axes.up),forward:-narrow(corrected.axes.back))
            visualPosition=narrow(renderWorld+corrected.correction)
        }
        // Presentation-only correction: physical root, shadow center and
        // road-aligned camera remain at `position`. Apply the lift to the
        // actual wheels/sprung/optical matrices together, never to physics.
        let chassis=NativeRendererMath.model(position:visualPosition,axes:visualAxes)
        let sprung=GroundedSceneProjection.sprung(chassis:chassis,pitch:Float(pitch),roll:Float(roll),travel:Float(travel))
        let pose=GroundedSceneFrame(phase:state.phase,committedTick:q.tick,time:p.t,station:p.s,lateral:p.lateral,
            speed:p.speed,worldYaw:yaw,position:position,camera:camera,chassisModel:chassis,sprungModel:sprung,
            shadowAxes:SIMD4(cos(yaw),sin(yaw),sin(yaw),-cos(yaw)),braking:Float(brake))
        let frame=GroundedFullSceneFrame(pose:pose,environment:environment,wheelRack:wheelRack,projectionID:projectionID,generation:generation)
        activeGeneration=generation
        defer { activeGeneration=nil }
        return try render(frame)
    }

    func validateForEncoding(_ frame: GroundedFullSceneFrame) throws {
        guard frame.projectionID==projectionID,activeGeneration==frame.generation else { throw GroundedFullSceneError.staleFrame }
    }
    func drawSkyline(_ encoder: MTLRenderCommandEncoder,frame: GroundedFullSceneFrame) throws {
        try validateForEncoding(frame)
        guard case .canyon(let asset)=environmentOwner,case .canyon(let view)=frame.environment else{throw GroundedFullSceneError.staleFrame}
        asset.drawSkyline(encoder,frame:view)
    }
    func drawRibbon(_ encoder: MTLRenderCommandEncoder,frame: GroundedFullSceneFrame) throws {
        try validateForEncoding(frame)
        guard case .canyon(let asset)=environmentOwner,case .canyon(let view)=frame.environment else{throw GroundedFullSceneError.staleFrame}
        asset.drawRibbon(encoder,frame:view)
    }
    func drawBody(_ encoder: MTLRenderCommandEncoder,frame: GroundedFullSceneFrame) throws {
        try validateForEncoding(frame)
        guard case .canyon(let asset)=environmentOwner,case .canyon(let view)=frame.environment else{throw GroundedFullSceneError.staleFrame}
        asset.drawBody(encoder,frame:view)
    }

    #if HIGHWAY_NATIVE_SAFFRON_ROUTE
    func drawSaffron(_ encoder:MTLRenderCommandEncoder,frame:GroundedFullSceneFrame,haloOnly:Bool)throws {
        try validateForEncoding(frame)
        guard case .saffron(let asset)=environmentOwner,case .saffron(let packet,let width,let height)=frame.environment else{throw GroundedFullSceneError.staleFrame}
        _=try asset.draw(encoder,packet:packet,camera:frame.pose.camera,width:width,height:height,layers:haloOnly ? [.halo]:[.sky,.ridge,.road,.body])
    }
    #endif
    #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
    func drawFoxfire(_ encoder:MTLRenderCommandEncoder,frame:GroundedFullSceneFrame,haloOnly:Bool)throws {
        try validateForEncoding(frame)
        guard case .foxfire(let asset)=environmentOwner,case .foxfire(let packet,let width,let height)=frame.environment else{throw GroundedFullSceneError.staleFrame}
        _=try asset.draw(encoder,packet:packet,camera:frame.pose.camera,width:width,height:height,layers:haloOnly ? [.halo]:[.sky,.ridge,.road,.body])
    }
    #endif
}
