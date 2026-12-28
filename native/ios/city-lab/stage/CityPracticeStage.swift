import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
#if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL
import Metal
#if HIGHWAY_CITY_STAGE_METAL_TEST && HIGHWAY_CITY_CHASE_VIEW
import simd
#endif
#endif

/// Developer-only stage contract for the currently qualified fixed-sector
/// grounded native City session. This is not application or camera readiness.
enum CityStagePause:Equatable {case initial,user,focusLost,interruptedGap,invalidInput}
enum CityStageRefusal:Equatable {
    case street(Int),wall,ridge,flight,lineLock,unavailableTile,invalidNativeState
    case wallCollider(Int),wallRounded(Int),wallMultiple(Int,Int),wallTip(Int),wallProjection,wallGeometry(Int)
}
enum CityStagePhase:Equatable {
    case paused(CityStagePause),running,refused(CityStageRefusal),retired
}
enum CityStageError:Error,Equatable {
    case unsupportedScope,invalidResource,unavailableOwner,invalidTransition,unsupportedRecovery
    case incompatibleDrawView,gpuBusy,staleSubmission,metalAlreadyInstalled
}
struct CityStageRun:Equatable {fileprivate let token:UUID}
struct CityStageReadout:Equatable {
    let phase:CityStagePhase
    let snapshot:CitySessionSnapshot
    let towerContactEnabled:Bool
    // Actual physics and the separate fixed, read-only presentation cache.
    // These are height payload bytes only, not app RAM or GPU resources.
    let physicsHeightBytes,visualHeightBytes:Int
}
struct CityStageAdvance {
    let due,committed,discarded:Int
    let readout:CityStageReadout
}
struct CityStageFrame {
    fileprivate let epoch:UUID
    fileprivate let plan:CityVisualReplayPlan
    fileprivate let reducedMotion:Bool
    let readout:CityStageReadout
    var pose:CityFramePose {plan.pose}
    var tileIDs:[Int] {plan.tileIDs}
    var physicalPalmIDs:[Int] {plan.physicalPalms.map{$0.id.sourceID}}
}
/// A separate explicit vehicle presentation sample on the same committed
/// stage frame. Immutable values may be retained by a caller, but only
/// the current stage epoch plus current real pose binding can accept them.
struct CityStageVehicleFrame {
    fileprivate let stageFrame:CityStageFrame
    let model:CityVehiclePoseFrame
    var readout:CityStageReadout {stageFrame.readout}
}
#if HIGHWAY_CITY_CHASE_VIEW
/// Immutable public inspection values only. The actual joined capability
/// and encompassing stage epoch remain fileprivate, never renderer owners.
struct CityStageChaseFrame {
    fileprivate let stageFrame:CityStageFrame
    fileprivate let joined:CitySharedChaseView
    var readout:CityStageReadout {stageFrame.readout}
    var camera:CityChaseFrame {joined.cameraFrame}
    var viewID:UUID {joined.id}
    var width:Int {joined.width}
    var height:Int {joined.height}
}
#endif
struct CityStageAssets {
    let world,placement,palmDescriptor:Data
    let palmPackageRoot:URL
    let terrainManifest,terrainVertices,terrainIndices,terrainVertexShader,terrainFragmentShader:Data
}

/// One main-actor native feedback owner; one action/clock epoch per explicit
/// Resume, no hidden callback debt and no source-state imports. The qualified
/// visual binding has its own separate immutable cache admission API. This
/// narrow stage admits the same four immutable tiles from the same verified
/// archive to both owners once, without ever letting visuals step physics.
@MainActor final class CityPracticeStage {
    static let maxTicksPerCallback=8
    static let maxCallbackGap=Double(maxTicksPerCallback)*TickClock.stepSeconds
    private static let neutral=PassAssistCommand(steer:0,throttle:0,brake:0,handbrake:0,nitro:false)
    private let archive:CityTileArchive
    private let trig:PassReferenceTrig
    private let wallPolicy:CitySessionWallPolicy
    private var session:CityVehicleSession
    private var vehiclePose:CityVehiclePoseBinding?
    private let binding:CityFrameBinding
    private let replay:CityVisualReplay
    private let visualLease:CityTileLease
    private let fullVisibility:[CityPlacementID:Double]
    private var visualWindow:CityTileWindow?
    private var phase:CityStagePhase = .paused(.initial)
    private var run:CityStageRun?
    private var epoch=UUID()
    private var clock=TickClock()
    private var raw=CityPracticeStage.neutral
    private var acceptingFrame=false
    #if HIGHWAY_CITY_CHASE_VIEW
    private struct ChaseOwners {
        let camera:CityChaseCamera
        let shared:CitySharedChaseViewOwner
    }
    private var chaseWorld:CityChaseWorld?
    private var chaseOwners:ChaseOwners?
    private let chaseDigest:(Data)throws->String
    #endif
    #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL
    // Exactly one privately installed scene/car pair and one in-flight
    // command. Never expose a mutable renderer or an uncommitted command.
    private struct VehicleMetalOwners {
        let identity:UUID
        let queue:MTLCommandQueue
        let scene:NativeCityCompositeMetal
        let vehicle:NativeCityVehicleDraw
    }
    private var vehicleMetal:VehicleMetalOwners?
    private var pendingMetal:MTLCommandBuffer?
    #if HIGHWAY_CITY_STAGE_METAL_TEST
    private var invalidateAfterSceneForTest=false
    #endif
    #endif

    // Exact bytes of reviewed original source fixtures, not a mutable
    // manifest's self-asserted source. The existing native pack owner then
    // authenticates the Palm mesh; the terrain decoder checks actual bytes.
    private static func checkResources(_ a:CityStageAssets,digest:(Data)throws->String)throws {
        let pinned:[(Data,Int,String)]=[
            (a.world,86421,"4e6bdebc0436fe4bb2bcaf63b53109c8e78dbf9c34b53393fb2e80df21a570b0"),
            (a.placement,12995,"9ad341764d00b652b0683c414a3f780ed967a5faf7f6342a1408cc791a0b924a"),
            (a.palmDescriptor,4376,"f8a99b422ab6b82dcae6b1fc10a8cb0a778652258e83b1d8fcbb89fadac2b8f9"),
            (a.terrainManifest,9461,"7fbf3ea90ba635a4e00fc0503aa1dad2c77ebb733da18b4d76cebd83f7f45871")]
        for pin in pinned {
            let (bytes,count,sha)=pin
            guard bytes.count==count,
                  try digest(bytes)==sha else{throw CityStageError.invalidResource}
        }
    }
    #if canImport(CryptoKit)
    static func open(_ a:CityStageAssets,scope:CityVehicleSupportScope = .stockZxcSportClear)throws->CityPracticeStage {
        guard scope == .stockZxcSportClear else{throw CityStageError.unsupportedScope}
        let digest:(Data)throws->String={SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()}
        try checkResources(a,digest:digest)
        let terrain=try CityTerrainPack.decode(manifest:a.terrainManifest,vertices:a.terrainVertices,indices:a.terrainIndices,
                                              vertexShader:a.terrainVertexShader,fragmentShader:a.terrainFragmentShader)
        return try .init(a,terrain:terrain,start:.orbital,trig:.platform,wallPolicy:.refuseBroadPhase,chaseDigest:digest){
            try CityVisualReplay.install(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,terrain:terrain)
        }
    }
    #endif
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Only the explicit host gate can request independent developer probe
    // starts and the pinned Linux/V8 trig profile. No app state injection.
    static func openForHost(_ a:CityStageAssets,start:CitySessionStart = .orbital,scope:CityVehicleSupportScope = .stockZxcSportClear,
                            trig:PassReferenceTrig,wallPolicy:CitySessionWallPolicy = .refuseBroadPhase,
                            streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping (Data)throws->String)throws->CityPracticeStage {
        guard scope == .stockZxcSportClear else{throw CityStageError.unsupportedScope}
        if wallPolicy == .qualifiedTowerFaces {
            // Exact qualified x15 cohort is canonical Node24/Linux x64.
            // Neither arbitrary platform trig nor another architecture may
            // silently inherit the tower response from the host fixture.
            #if os(Linux) && arch(x86_64)
            guard trig == .node24LinuxX64 else{throw CityStageError.unsupportedScope}
            #else
            throw CityStageError.unsupportedScope
            #endif
        }
        try checkResources(a,digest:digest)
        let terrain=try CityTerrainPack.decodeForHost(manifest:a.terrainManifest,vertices:a.terrainVertices,indices:a.terrainIndices,
                                                     vertexShader:a.terrainVertexShader,fragmentShader:a.terrainFragmentShader,digest:digest)
        return try .init(a,terrain:terrain,start:start,trig:trig,wallPolicy:wallPolicy,chaseDigest:digest) {
            try CityVisualReplay.installForHost(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,
                                               terrain:terrain,streamDigest:streamDigest,digest:digest)
        }
    }
    #endif
    private init(_ a:CityStageAssets,terrain:CityTerrainPack,start:CitySessionStart,trig:PassReferenceTrig,wallPolicy:CitySessionWallPolicy,
                 chaseDigest:@escaping (Data)throws->String,install:(CityFrameBinding)throws->CityVisualReplay)throws {
        let archive=try CityTileArchive(data:a.world)
        let session=try CityVehicleSession(archive:archive,start:start,referenceTrig:trig,wallPolicy:wallPolicy)
        try session.pause(lease:session.lease)
        let binding=try CityFrameBinding(archive:archive,placementWitness:a.placement)
        let lease=binding.worldCache.begin()
        guard let window=try binding.worldCache.admit(CityTileGrid.scopeIDs,lease:lease),
              window.tileIDs==session.tileIDs else{throw CityStageError.invalidResource}
        try terrain.verifySharedHeights(window:window)
        let replay=try install(binding)
        let b=session.snapshot.pose.body,pose=CityFramePose(tick:0,x:b.x,y:b.altitude,z:b.z,heading:b.azimuth)
        guard let physical=try binding.frame(window:window,generation:replay.generation,pose:pose,visibleProjectedPixels:[:]),
              physical.physicalPalms.count==12 else{throw CityStageError.invalidResource}
        fullVisibility=Dictionary(uniqueKeysWithValues:physical.physicalPalms.map{($0.id,100.0)})
        // The vehicle projection source oracle is the original no-wall
        // lane only. No pose binding for the host-only x15 tower policy,
        // even at a seemingly clear pre-contact tick.
        let vehicle=wallPolicy == .refuseBroadPhase ? try CityVehiclePoseBinding(session:session,lease:session.lease):nil
        self.archive=archive;self.trig=trig;self.wallPolicy=wallPolicy;self.session=session;self.vehiclePose=vehicle
        self.binding=binding;self.replay=replay;visualLease=lease;visualWindow=window
        #if HIGHWAY_CITY_CHASE_VIEW
        self.chaseDigest=chaseDigest
        #endif
    }
    var readout:CityStageReadout {
        .init(phase:phase,snapshot:session.snapshot,towerContactEnabled:wallPolicy == .qualifiedTowerFaces,
              physicsHeightBytes:session.residentHeightBytes,
              visualHeightBytes:visualWindow?.residentHeightBytes ?? 0)
    }
    private func live(_ request:CityStageRun)->Bool {phase == .running && run==request && !acceptingFrame}
    private func invalidateStageFrame() {
        epoch=UUID()
        #if HIGHWAY_CITY_CHASE_VIEW
        // A stage epoch is shorter than boom history. Retire only current
        // authorization, not damping history, across actual native ticks or
        // pause/resume at the same tick.
        if let joined=chaseOwners {
            joined.shared.invalidate()
            do{try joined.camera.invalidateFrame()}
            catch{dropChasePresentation()}
        }
        #endif
        // The real pose binding retains axle/bearing history while
        // invalidating its current authorization. Same-tick pause→resume
        // is not visible in pose snapshots, so explicitly invalidate on
        // EVERY stage epoch change. Visual failures never step/pause or
        // restore physics; retire the unavailable visualization instead.
        if let owner=vehiclePose {
            do{try owner.invalidateFrame()}
            catch{try? owner.retire();vehiclePose=nil
                #if HIGHWAY_CITY_CHASE_VIEW
                dropChasePresentation()
                #endif
            }
        }
    }
    private func clearEpoch() {
        raw=Self.neutral;run=nil;clock.reset();invalidateStageFrame()
    }
    private func freeze(_ next:CityStagePhase) {
        clearEpoch()
        do{try session.pause(lease:session.lease);phase=next}
        catch{phase = .refused(.invalidNativeState)}
    }
    /// Explicit resume, never automatic after an interruption. Fresh input
    /// starts neutral; a retired touch or timer token must not actuate it.
    func resume()throws->CityStageRun {
        guard !acceptingFrame,case .paused = phase else{throw CityStageError.invalidTransition}
        try session.resume(lease:session.lease)
        clearEpoch()
        let next=CityStageRun(token:UUID());run=next;phase = .running
        return next
    }
    @discardableResult func pause(run request:CityStageRun,reason:CityStagePause = .user)->Bool {
        guard live(request) else{return false}
        freeze(.paused(reason));return true
    }
    @discardableResult func input(_ command:PassAssistCommand,run request:CityStageRun)->Bool {
        guard live(request) else{return false}
        guard command.steer.isFinite,(-1...1).contains(command.steer),
              [command.throttle,command.brake,command.handbrake].allSatisfy({$0.isFinite && (0...1).contains($0)}) else{
            freeze(.paused(.invalidInput));return false
        }
        raw=command;return true
    }
    private func refusal(_ error:Error)->CityStageRefusal {
        if let e=error as? CitySessionError,case .unsupportedStreetContact(let id)=e{return .street(id)}
        if let e=error as? CityMotionError {
            switch e {case .unsupportedWall:return .wall;case .unsupportedRidge:return .ridge;case .unsupportedFlight:return .flight;default:break}
        }
        if let e=error as? CityWallError {
            switch e {
            case .unsupportedCollider(let serial):return .wallCollider(serial)
            case .unsupportedRounded(let serial):return .wallRounded(serial)
            case .unsupportedMultiple(let first,let second):return .wallMultiple(first,second)
            case .unsupportedTip(let serial):return .wallTip(serial)
            case .unsupportedProjection:return .wallProjection
            case .inconsistentGeometry(let serial):return .wallGeometry(serial)
            default:break
            }
        }
        if (error as? CityControlsError) == .unsupportedLineLock{return .lineLock}
        if (error as? CityTileError) == .unavailableTile{return .unavailableTile}
        return .invalidNativeState
    }
    /// Only actual successfully committed session ticks are reflected in
    /// readout. A failed tick and remaining due work are discarded, not
    /// silently caught up on resume. Valid short slices use the existing
    /// exact TickClock remainder/tolerance, never variable physics dt.
    func advance(seconds:Double,run request:CityStageRun)->CityStageAdvance? {
        guard live(request) else{return nil}
        guard seconds.isFinite,seconds>=0,seconds<=Self.maxCallbackGap else {
            freeze(.paused(.interruptedGap));return .init(due:0,committed:0,discarded:0,readout:readout)
        }
        let due=clock.add(seconds)
        guard (0...Self.maxTicksPerCallback).contains(due) else{
            freeze(.paused(.interruptedGap));return .init(due:0,committed:0,discarded:0,readout:readout)
        }
        var done=0
        for _ in 0..<due {
            do{_=try session.step(raw,lease:session.lease);done+=1}
            catch{freeze(.refused(refusal(error)));return .init(due:due,committed:done,discarded:due-done,readout:readout)}
        }
        if done>0 {invalidateStageFrame()}
        return .init(due:due,committed:done,discarded:0,readout:readout)
    }
    /// The current source lane cannot recover a genuine collision, flight,
    /// ridge or any other unsupported state. Do not invent a rescue pose.
    func recover()throws {throw CityStageError.unsupportedRecovery}
    /// Explicit fresh stock start only; never resume a refused unsupported
    /// state or insert a caller's arbitrary position/checkpoint.
    func restart()throws {
        guard !acceptingFrame else{throw CityStageError.invalidTransition}
        switch phase {case .paused,.refused:break;default:throw CityStageError.invalidTransition}
        let fresh=try CityVehicleSession(archive:archive,referenceTrig:trig,wallPolicy:wallPolicy)
        try fresh.pause(lease:fresh.lease)
        guard fresh.tileIDs==visualWindow?.tileIDs else{throw CityStageError.invalidResource}
        let freshPose=wallPolicy == .refuseBroadPhase ? try CityVehiclePoseBinding(session:fresh,lease:fresh.lease):nil
        // Retirement of a visualization cannot retire the physical owner;
        // the real explicit Restart completes its existing native sequence.
        #if HIGHWAY_CITY_CHASE_VIEW
        dropChasePresentation()
        #endif
        try vehiclePose?.retire()
        _=try session.retire(lease:session.lease)
        session=fresh;vehiclePose=freshPose;clearEpoch();phase = .paused(.initial)
        #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL
        // The new real pose binding cannot reuse an old binding's draw
        // owner. Retain the old pending command until completion; no new
        // owner can allocate while the old GPU submission is in flight.
        vehicleMetal=nil
        #endif
    }
    func retire()throws {
        guard !acceptingFrame,phase != .retired else{throw CityStageError.invalidTransition}
        clearEpoch();phase = .retired;visualWindow=nil
        #if HIGHWAY_CITY_CHASE_VIEW
        // The camera world strongly borrows the immutable accepted window.
        // Retiring it also releases that borrow; do not retain hidden height
        // payloads after the real stage retires its own cache lease.
        dropChasePresentation();chaseWorld=nil
        #endif
        // A stage always invalidates its opaque epoch before retirement.
        // Our private binding cannot be encoding under the stage guard.
        let oldPose=vehiclePose;vehiclePose=nil
        #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL
        // A retired stage can never install again. The committed command
        // and its resource lifetime belong to Metal, not a closed stage.
        vehicleMetal=nil;pendingMetal=nil
        #endif
        try oldPose?.retire()
        let visualRetired=binding.worldCache.retire(visualLease)
        _=try session.retire(lease:session.lease)
        guard visualRetired else{throw CityStageError.unavailableOwner}
    }

    /// The state and time are copied only from the actual committed
    /// simulation. Heading is absolute body azimuth (+Z south). No caller
    /// may supply pose/time/hits or inject source observations. For this
    /// fixed overhead acceptance view, show all 12 authored Palm rows, or
    /// intentionally cull all; no pretend interactive camera projection.
    func frame(showPalms:Bool=true,reducedMotion:Bool=false)throws->CityStageFrame? {
        guard !acceptingFrame,phase != .retired,let window=visualWindow,window.tileIDs==session.tileIDs else{return nil}
        let current=readout,p=current.snapshot.pose,b=p.body
        let pose=CityFramePose(tick:UInt64(current.snapshot.ticks),x:b.x,y:b.altitude,z:b.z,heading:b.azimuth)
        // Single qualified authored LOD, exactly the existing oracle's
        // all-owned witness size. This is not an estimated projection.
        let visible=showPalms ? fullVisibility:[:]
        // An admitted static tower contact is already in this same committed
        // pose and selected floor/patch receipt. It is not a street/Palm
        // hit and never produces a visual-owner collision or fake hit event.
        guard let frame=try binding.frame(window:window,generation:replay.generation,pose:pose,visibleProjectedPixels:visible),
              let plan=try replay.plan(frame:frame,sample:.init(tick:pose.tick,time:p.time,hits:[:],reducedMotion:reducedMotion))else{return nil}
        return .init(epoch:epoch,plan:plan,reducedMotion:reducedMotion,readout:current)
    }
    private func withBound<T>(_ frame:CityStageFrame,_ body:(CityVisualReplay,CityVisualReplayPlan)throws->T)throws->T? {
        // Old readouts are immutable evidence, never authority after a tick,
        // stage restart, pause/resume, refusal, close or different owner.
        guard !acceptingFrame,phase != .retired,frame.epoch==epoch,frame.readout==readout else{return nil}
        acceptingFrame=true;defer{acceptingFrame=false}
        return try replay.withAcceptedDraws(frame.plan){_,_,_ in try body(replay,frame.plan)}
    }
    /// One actual reduced-motion stock City presentation sample. Capturing
    /// scenery, encoding or rereading a frame is not sampling. Even two
    /// deliberate samples on the same physics tick can have different
    /// source Chase damping and therefore different pose generations.
    func sampleVehiclePose(_ frame:CityStageFrame,displaySeconds:Double,resetView:Bool=false)throws->CityStageVehicleFrame? {
        try withBound(frame){_,_ in
            guard frame.reducedMotion,wallPolicy == .refuseBroadPhase else{throw CityVehiclePoseError.unsupportedPose}
            switch phase {case .running,.paused:break;default:throw CityVehiclePoseError.unsupportedPose}
            guard let owner=vehiclePose else{throw CityVehiclePoseError.unavailableOwner}
            let actual=try owner.sample(session.snapshot,lease:session.lease,displaySeconds:displaySeconds,resetView:resetView)
            #if HIGHWAY_CITY_CHASE_VIEW
            // Explicit old overhead presentation is a different camera
            // lane. It cannot silently advance the one Chase pose owner
            // while preserving an unobserved Chase boom interval.
            dropChasePresentation()
            #endif
            return .init(stageFrame:frame,model:actual)
        }
    }
    /// Synchronously admit both the actual scenery plan and the current
    /// vehicle projection. No draw is made and no pose/binding/lease
    /// authority escapes here. The future renderer must use distinct
    /// source rear wheel draw ranges; this is not GPU readiness.
    func withAcceptedVehicleComposite<T>(_ frame:CityStageVehicleFrame,sourceUniform:CityStockTerrainUniforms,width:Int,height:Int,
                                         _ body:(CityCompositePreparedFrame,NativePalmPack,CityTerrainPack,CityVehiclePoseFrame)throws->T)throws->T? {
        let result:T??=try withBound(frame.stageFrame){replay,plan in
            guard frame.stageFrame.reducedMotion,wallPolicy == .refuseBroadPhase,
                  let owner=vehiclePose else{return nil}
            let accepted:T??=try owner.withAccepted(frame.model){actual in
                guard actual.snapshot==frame.readout.snapshot else{return nil}
                try validateClear(sourceUniform)
                return try CityCompositeAdmission.withAccepted(replay:replay,plan:plan,sourceUniform:sourceUniform,width:width,height:height){
                    prepared,palm,ground in try body(prepared,palm,ground,actual)
                }
            }
            return accepted ?? nil
        }
        return result ?? nil
    }
    /// The stage guard stays active across BOTH sequential owner admissions.
    /// A pose binding's synchronous reader may not be nested inside a second
    /// read from that owner. Close its initial read before constructing or
    /// calling the actual Metal draw owner, but keep the private stage epoch
    /// guarded through scene validation, encoding and submission.
    private func withBoundVehicleScene<T>(_ frame:CityStageVehicleFrame,sourceUniform:CityStockTerrainUniforms,width:Int,height:Int,
        _ body:(CityVisualReplay,CityVisualReplayPlan,CityCompositePreparedFrame,CityTerrainPack,CityVehiclePoseBinding)throws->T)throws->T? {
        let result:T??=try withBound(frame.stageFrame){replay,plan in
            guard frame.stageFrame.reducedMotion,wallPolicy == .refuseBroadPhase,let owner=vehiclePose else{return nil}
            switch phase {case .running,.paused:break;default:return nil}
            guard try owner.withAccepted(frame.model,{$0.snapshot==frame.readout.snapshot})==true else{return nil}
            try validateClear(sourceUniform)
            return try CityCompositeAdmission.withAccepted(replay:replay,plan:plan,sourceUniform:sourceUniform,width:width,height:height){prepared,_,ground in
                try body(replay,plan,prepared,ground,owner)
            }
        }
        return result ?? nil
    }
    private static func checkView(_ scene:CityCompositePreparedFrame,_ view:CityVehicleDrawView)throws {
        let eye=scene.terrain.uniform.vectors[0],palmEye=scene.palmMaterial.eyeReach
        guard view.reference == .sectorOverhead,view.width==scene.width,view.height==scene.height,
              view.projection==scene.projection,view.eye==SIMD3(eye.x,eye.y,eye.z),
              view.eye==SIMD3(palmEye.x,palmEye.y,palmEye.z) else{throw CityStageError.incompatibleDrawView}
    }
    /// Actual fixed-sector independent draw receipt before GPU allocation.
    /// This is a read of the owner's real immutable source draw plan, never
    /// an authority that could be reused to encode a later command.
    func withAcceptedVehicleDraw<T>(_ frame:CityStageVehicleFrame,sourceUniform:CityStockTerrainUniforms,width:Int,height:Int,
                                    _ body:(CityCompositePreparedFrame,CityVehicleDrawPlan)throws->T)throws->T? {
        let result:T??=try withBoundVehicleScene(frame,sourceUniform:sourceUniform,width:width,height:height){_,_,scene,_,owner in
            try CityVehicleDrawAdmission.withAccepted(binding:owner,frame:frame.model,reference:.sectorOverhead,width:width,height:height){draw in
                try Self.checkView(scene,draw.view)
                guard draw.snapshot==frame.readout.snapshot else{throw CityStageError.staleSubmission}
                return try body(scene,draw)
            }
        }
        return result ?? nil
    }
    #if HIGHWAY_CITY_CHASE_VIEW
    private func dropChasePresentation() {
        let old=chaseOwners;chaseOwners=nil
        old?.shared.invalidate();try? old?.camera.retire()
    }
    private func openChaseOwners(_ vehicle:CityVehiclePoseBinding)throws->ChaseOwners {
        if let current=chaseOwners{return current}
        guard let window=visualWindow,window.tileIDs==CityTileGrid.scopeIDs,
              window.tileIDs==session.tileIDs,binding.worldCache.accepts(window) else{throw CityChaseError.staleWorld}
        // The existing camera borrows the *same* private stage replay
        // cache, never a second renderer cache or reconstructed collider map.
        let world:CityChaseWorld
        if let current=chaseWorld {guard current.accepted else{throw CityChaseError.staleWorld};world=current}
        else {
            #if canImport(CryptoKit)
            world=try CityChaseWorld.open(archive:archive,cache:binding.worldCache,window:window)
            #else
            world=try CityChaseWorld.openForHost(archive:archive,cache:binding.worldCache,window:window,digest:chaseDigest)
            #endif
            chaseWorld=world
        }
        let camera=try CityChaseCamera(binding:vehicle,world:world)
        // Pair only the physical pose, camera and replay this exact stage
        // privately owns, never a numerically matching caller's owner.
        let joined=ChaseOwners(camera:camera,shared:CitySharedChaseViewOwner(camera:camera,vehicle:vehicle,replay:replay))
        chaseOwners=joined;return joined
    }
    /// A single actual source Chase presentation sample on one committed
    /// stage scene. The camera owns its existing source boom history; it
    /// invokes the SAME stage-owned vehicle pose binding exactly once with
    /// the identical display delta and cut. No extra physics/pose sampling.
    func sampleChase(_ frame:CityStageFrame,displaySeconds:Double,resetView:Bool,width:Int,height:Int,
                     mode:CityChaseMode = .stockReducedNoOptics)throws->CityStageChaseFrame? {
        try withBound(frame){_,plan in
            guard frame.reducedMotion,wallPolicy == .refuseBroadPhase,mode == .stockReducedNoOptics else{throw CityChaseError.unsupportedMode}
            switch phase {case .running,.paused:break;default:throw CityChaseError.unsupportedMode}
            guard let owner=vehiclePose else{throw CityVehiclePoseError.unavailableOwner}
            // The currently source-qualified shared perspective is the
            // intact all-owned authored Palm witness, not a caller's
            // unqualified frustum/cull prediction. Old fixed cull control
            // remains available only through the old fixed-sector gate.
            guard replay.withAcceptedDraws(plan,{draws,_,_ in draws.palms.count==12 && draws.palms.siteIDs.sorted()==frame.physicalPalmIDs.sorted()})==true else{throw CityChaseError.unsupportedMode}
            // Refuse malformed/paused timing before opening a fresh camera.
            // Native physics time is not a substitute for display dt.
            guard displaySeconds.isFinite,(0...0.1).contains(displaySeconds),!session.paused || displaySeconds==0 else{throw CityChaseError.invalidView}
            guard resetView || chaseOwners != nil else{throw CityChaseError.resetRequired}
            let paired=try openChaseOwners(owner)
            let captured=try paired.camera.sample(displaySeconds:displaySeconds,resetView:resetView,width:width,height:height,mode:mode){dt,reset in
                // No nested stage capability read, no alternate pose owner.
                try owner.sample(self.session.snapshot,lease:self.session.lease,displaySeconds:dt,resetView:reset)
            }
            guard let captured else{throw CityStageError.staleSubmission}
            // A late join failure must require a deliberate new source cut;
            // do not preserve boom through an unobserved presentation.
            do {
                guard let shared=try paired.shared.admit(frame:captured,plan:plan,width:width,height:height),
                      captured.pose.snapshot==frame.readout.snapshot,frame.epoch==epoch else{throw CityStageError.staleSubmission}
                return .init(stageFrame:frame,joined:shared)
            }catch{dropChasePresentation();throw error}
        }
    }
    private func withBoundChaseScene<T>(_ frame:CityStageChaseFrame,sourceUniform:[[Float]],width:Int,height:Int,
        _ body:(ChaseOwners,CitySharedChaseView,CityCompositePreparedFrame,CityTerrainPack,CityVehiclePoseBinding,CityStockTerrainUniforms)throws->T)throws->T? {
        let result:T??=try withBound(frame.stageFrame){replay,plan in
            guard frame.stageFrame.reducedMotion,wallPolicy == .refuseBroadPhase,let owner=vehiclePose,let paired=chaseOwners else{return nil}
            switch phase {case .running,.paused:break;default:return nil}
            // Inspect the exact joined capability before raw material rows
            // or drawable dimensions are consumed by any owner. A stale
            // frame cannot fail via malformed source material or allocate.
            guard let joined=try paired.shared.withAccepted(frame.joined,vehicle:owner,replay:replay,width:width,height:height,{$0}),
                  joined.cameraFrame.pose.snapshot==frame.readout.snapshot,joined.plan.pose==plan.pose,
                  joined.plan.tileIDs==plan.tileIDs else{return nil}
            let uniform=try CityStockTerrainUniforms(sourceUniform)
            try validateClear(uniform)
            return try CityCompositeAdmission.withAcceptedChase(shared:paired.shared,view:joined,sourceUniform:uniform,width:width,height:height){scene,_,ground in
                guard scene.palms.count==12,scene.physicalPalmIDs.sorted()==scene.palms.siteIDs.sorted() else{throw CityChaseError.unsupportedMode}
                return try body(paired,joined,scene,ground,owner,uniform)
            }
        }
        return result ?? nil
    }
    private static func checkChaseView(_ scene:CityCompositePreparedFrame,_ draw:CityVehicleDrawPlan,_ view:CitySharedChaseView)throws {
        let eye=scene.terrain.uniform.vectors[0],palmEye=scene.palmMaterial.eyeReach,car=draw.view
        guard scene.chaseViewID==view.id,car.chaseViewID==view.id,car.reference == .qualifiedChase,
              draw.snapshot==view.cameraFrame.pose.snapshot,car.width==scene.width,car.height==scene.height,
              car.projection==scene.projection,car.projection==scene.terrain.clip,car.projection==view.metalClip,
              car.eye==view.eye,car.eye==SIMD3(eye.x,eye.y,eye.z),car.eye==SIMD3(palmEye.x,palmEye.y,palmEye.z) else{throw CityStageError.incompatibleDrawView}
    }
    /// Immutable inspection only. Current source material is the legacy dry
    /// terrain contract (including its real submerged threshold). No clamp,
    /// arbitrary material eye, fallback palette or new atmosphere owner.
    func withAcceptedChaseDraw<T>(_ frame:CityStageChaseFrame,sourceUniform:[[Float]],width:Int,height:Int,
                                  _ body:(CityCompositePreparedFrame,CityVehicleDrawPlan)throws->T)throws->T? {
        let result:T??=try withBoundChaseScene(frame,sourceUniform:sourceUniform,width:width,height:height){paired,view,scene,_,owner,_ in
            try CityVehicleDrawAdmission.withAcceptedChase(binding:owner,shared:paired.shared,view:view,width:width,height:height){draw in
                try Self.checkChaseView(scene,draw,view);return try body(scene,draw)
            }
        }
        return result ?? nil
    }
    #endif
    private func validateClear(_ uniform:CityStockTerrainUniforms)throws {
        // This is the existing fixed reference overhead view, not a live
        // weather/camera owner. Reject wet/storm input on the clear lane.
        guard uniform.vectors[10] == .zero else{throw CityStageError.unsupportedScope}
    }
    /// Real existing composite admission (still no actual GPU completion).
    /// Caller cannot obtain the underlying replay/plan authority.
    func withAcceptedComposite<T>(_ frame:CityStageFrame,sourceUniform:CityStockTerrainUniforms,width:Int,height:Int,
                                  _ body:(CityCompositePreparedFrame,NativePalmPack,CityTerrainPack)throws->T)throws->T? {
        let result:T??=try withBound(frame){replay,plan in
            try validateClear(sourceUniform)
            return try CityCompositeAdmission.withAccepted(replay:replay,plan:plan,sourceUniform:sourceUniform,width:width,height:height,body)
        }
        return result ?? nil
    }
    /// Texture fields are module-visible values in the existing renderer
    /// lane, not proof of actual bytes by themselves. Never accept a raw
    /// caller-built texture struct at the stage boundary. Load the real
    /// verified bytes from the accepted pinned terrain inside the gate,
    /// before an actual Metal buffer/texture owner can be allocated.
    private func withTextureAdmission<T>(_ frame:CityStageFrame,sourceUniform:CityStockTerrainUniforms,width:Int,height:Int,
                                        load:(CityTerrainPack)throws->CityStockTerrainTextures,
                                        _ body:(CityVisualReplay,CityVisualReplayPlan,CityStockTerrainTextures)throws->T)throws->T? {
        let result:T??=try withBound(frame){replay,plan in
            try validateClear(sourceUniform)
            return try CityCompositeAdmission.withAccepted(replay:replay,plan:plan,sourceUniform:sourceUniform,width:width,height:height){_,_,ground in
                let textures=try load(ground)
                // Narrow sealed owner's cheap full descriptor/length
                // admission; no caller manifest or per-frame rehash.
                _=try textures.verifiedFields(for:ground)
                return try body(replay,plan,textures)
            }
        }
        return result ?? nil
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Same exact stage admission and actual texture-byte loader as the SDK
    // adapter, with the original explicit host-only OS digest seam.
    func textureReceiptForHost(_ frame:CityStageFrame,sourceUniform:CityStockTerrainUniforms,width:Int,height:Int,
                               folder:URL,digest:(Data)throws->String)throws->(ids:[String],digests:[String],bytes:Int)? {
        try withTextureAdmission(frame,sourceUniform:sourceUniform,width:width,height:height,
            load:{
                #if canImport(CryptoKit)
                return try CityStockTerrainTextures.load($0,folder:folder)
                #else
                return try CityStockTerrainTextures.loadForHost($0,folder:folder,digest:digest)
                #endif
            }){_,_,textures in
                (ids:textures.fields.map{$0.descriptor.id},digests:textures.fields.map{$0.descriptor.sha256},
                 bytes:textures.fields.reduce(0,{$0+$1.bytes.count}))
            }
    }
    #endif
    #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL
    struct MetalSubmission {
        let id,ownerID:UUID
        let tick:Int
        let scene:NativeCityCompositeMetal.Receipt
        let vehicle:NativeCityVehicleDraw.Receipt
        var geometryBytes:Int {scene.geometryBytes+vehicle.actualBufferBytes}
        var constants:Int {scene.constants+vehicle.uniformBytes}
    }
    struct MetalCompletion:Sendable {let id:UUID;let tick:Int;let completed:Bool}

    private func requireNoPendingMetal()throws {
        if let pending=pendingMetal {
            switch pending.status {
            case .completed,.error:pendingMetal=nil
            default:throw CityStageError.gpuBusy
            }
        }
    }
    /// One actual private pair per pose owner. No Canyon/replay car owner,
    /// free-standing scene owner, or caller-created texture certificate.
    /// Ordinary redraw/pause/tick changes never reallocate GPU resources.
    func installVehicleMetal(_ frame:CityStageVehicleFrame,sourceUniform:CityStockTerrainUniforms,width:Int,height:Int,
        device:MTLDevice,queue:MTLCommandQueue,groundLibrary:MTLLibrary,palmLibrary:MTLLibrary,vehicleLibrary:MTLLibrary,
        textureFolder:URL,baseURL:URL,sidecarURL:URL)throws->UUID? {
        try withBoundVehicleScene(frame,sourceUniform:sourceUniform,width:width,height:height){replay,plan,scene,ground,owner in
            guard vehicleMetal==nil else{throw CityStageError.metalAlreadyInstalled}
            try requireNoPendingMetal()
            guard queue.device === device,groundLibrary.device === device,palmLibrary.device === device,vehicleLibrary.device === device,
                  device.supportsTextureSampleCount(1) else{throw CityVehicleDrawError.invalidPass}
            guard try CityVehicleDrawAdmission.withAccepted(binding:owner,frame:frame.model,reference:.sectorOverhead,width:width,height:height,{draw in
                try Self.checkView(scene,draw.view);return draw.snapshot==frame.readout.snapshot
            })==true else{throw CityStageError.staleSubmission}
            let textures=try CityStockTerrainTextures.load(ground,folder:textureFolder)
            _=try textures.verifiedFields(for:ground)
            guard let car=try NativeCityVehicleDraw(device:device,library:vehicleLibrary,baseURL:baseURL,sidecarURL:sidecarURL,binding:owner,frame:frame.model),
                  let scenery=try NativeCityCompositeMetal(device:device,queue:queue,groundLibrary:groundLibrary,palmLibrary:palmLibrary,
                    textures:textures,replay:replay,plan:plan,sourceUniform:sourceUniform,width:width,height:height) else{throw CityStageError.staleSubmission}
            let installed=VehicleMetalOwners(identity:UUID(),queue:queue,scene:scenery,vehicle:car)
            vehicleMetal=installed;return installed.identity
        }
    }
    /// A single frame transaction. The car owner opens exactly one valid
    /// color/depth pass and invokes only our private approved scene callback
    /// in that same encoder/view. Its optical draw follows all opaque draws.
    /// Commit only after BOTH owner receipts and current epoch are rechecked.
    /// The caller can never enqueue/present any partial or stale command.
    /// Completion is immutable evidence about this submitted frame only.
    func submitVehicleMetal(_ frame:CityStageVehicleFrame,sourceUniform:CityStockTerrainUniforms,width:Int,height:Int,
        descriptor:MTLRenderPassDescriptor,completion:@escaping @Sendable (MetalCompletion)->Void)throws->MetalSubmission? {
        try withBoundVehicleScene(frame,sourceUniform:sourceUniform,width:width,height:height){replay,plan,scene,_,owner in
            guard let installed=vehicleMetal else{throw CityStageError.unavailableOwner}
            try requireNoPendingMetal()
            guard let command=installed.queue.makeCommandBuffer()else{throw CityVehicleDrawError.gpu}
            var scenery:NativeCityCompositeMetal.Receipt?
            guard let car=try installed.vehicle.encode(command:command,descriptor:descriptor,frame:frame.model,reference:.sectorOverhead,width:width,height:height,sceneOpaque:{encoder,view in
                try Self.checkView(scene,view)
                guard scenery==nil else{throw CityStageError.incompatibleDrawView}
                scenery=try installed.scene.encode(encoder,replay:replay,plan:plan,sourceUniform:sourceUniform,width:width,height:height)
                guard scenery != nil else{throw CityStageError.staleSubmission}
                #if HIGHWAY_CITY_STAGE_METAL_TEST
                if self.invalidateAfterSceneForTest {self.invalidateAfterSceneForTest=false;try owner.invalidateFrame()}
                #endif
            }),let scenery else{throw CityStageError.staleSubmission}
            // No callback can obtain the command, and no await/lifecycle
            // change can intervene between this final check and commit.
            // An error above or failed check discards the private uncommitted
            // Metal command, including any previously encoded scenery.
            guard frame.stageFrame.epoch==epoch,frame.readout==readout,
                  try owner.withAccepted(frame.model,{$0.snapshot==frame.readout.snapshot})==true,
                  scenery.identity==scene.resource,scenery.physicalPalmIDs==scene.physicalPalmIDs,
                  car.tick==frame.readout.snapshot.ticks,car.reference == .sectorOverhead,
                  car.resource == .stock,car.actualBufferBytes==CityVehicleDrawResource.stock.bufferBytes,
                  car.opaqueRanges==[CityVehiclePoseAsset.bodyIndices,CityVehiclePoseAsset.frontLeft,CityVehiclePoseAsset.frontRight,
                     CityVehiclePoseAsset.rearLeft,CityVehiclePoseAsset.rearRight],car.opticalRange==CityVehiclePoseAsset.opticalIndices,
                  car.opaqueDraws==5,car.opticalDraws==1,car.uniformBytes==1056,
                  command.status == .notEnqueued else{throw CityStageError.staleSubmission}
            let receipt=MetalSubmission(id:UUID(),ownerID:installed.identity,tick:car.tick,scene:scenery,vehicle:car)
            let id=receipt.id,tick=receipt.tick
            command.addCompletedHandler{buffer in completion(.init(id:id,tick:tick,completed:buffer.status == .completed))}
            pendingMetal=command;command.commit();return receipt
        }
    }
    #if HIGHWAY_CITY_CHASE_VIEW
    /// Copy only immutable source receipts into the returned observation.
    /// NativeCityCompositeMetal.Receipt retains its actual encoder for
    /// identity checking; THAT receipt must never escape the stage's pass.
    struct ChaseMetalSubmission {
        let id,ownerID,viewID:UUID
        let tick:Int
        let sceneIdentity:CityCompositeResourceIdentity
        let terrain:NativeCityStockTerrainMetal.Receipt
        let palms:NativePalmDrawReceipt
        let physicalPalmIDs:[Int]
        let vehicle:NativeCityVehicleDraw.Receipt
        var geometryBytes:Int {terrain.meshBytes+palms.geometryBytes+vehicle.actualBufferBytes}
        var constants:Int {terrain.drawConstantBytes+palms.instanceConstantBytes+vehicle.uniformBytes}
    }
    /// The fixed-sector and Chase paths share this *same* private pair and
    /// same pending command gate. Install once for the current actual pose
    /// binding; an already installed fixed-sector pair can also draw Chase.
    func installChaseMetal(_ frame:CityStageChaseFrame,sourceUniform:[[Float]],width:Int,height:Int,
        device:MTLDevice,queue:MTLCommandQueue,groundLibrary:MTLLibrary,palmLibrary:MTLLibrary,vehicleLibrary:MTLLibrary,
        textureFolder:URL,baseURL:URL,sidecarURL:URL)throws->UUID? {
        try withBoundChaseScene(frame,sourceUniform:sourceUniform,width:width,height:height){paired,view,scene,ground,owner,uniform in
            guard vehicleMetal==nil else{throw CityStageError.metalAlreadyInstalled}
            try requireNoPendingMetal()
            guard queue.device === device,groundLibrary.device === device,palmLibrary.device === device,vehicleLibrary.device === device,
                  device.supportsTextureSampleCount(1) else{throw CityVehicleDrawError.invalidPass}
            guard try CityVehicleDrawAdmission.withAcceptedChase(binding:owner,shared:paired.shared,view:view,width:width,height:height,{draw in
                try Self.checkChaseView(scene,draw,view);return true
            })==true else{throw CityStageError.staleSubmission}
            let textures=try CityStockTerrainTextures.load(ground,folder:textureFolder)
            _=try textures.verifiedFields(for:ground)
            guard let car=try NativeCityVehicleDraw(device:device,library:vehicleLibrary,baseURL:baseURL,sidecarURL:sidecarURL,binding:owner,frame:view.cameraFrame.pose),
                  let scenery=try NativeCityCompositeMetal(device:device,queue:queue,groundLibrary:groundLibrary,palmLibrary:palmLibrary,
                    textures:textures,shared:paired.shared,view:view,sourceUniform:uniform,width:width,height:height) else{throw CityStageError.staleSubmission}
            let installed=VehicleMetalOwners(identity:UUID(),queue:queue,scene:scenery,vehicle:car)
            vehicleMetal=installed;return installed.identity
        }
    }
    /// Real shared perspective pass, no caller encoder or drawable present.
    /// The actual vehicle owner checks its own exact same-encoder receipt
    /// from our private scenery callback before issuing any car command.
    /// Then the real shared generation and enclosing stage epoch are checked
    /// again before private synchronous commit. A partial stale scene never
    /// becomes a submitted command or a synthetic car-only frame.
    func submitChaseMetal(_ frame:CityStageChaseFrame,sourceUniform:[[Float]],width:Int,height:Int,
        descriptor:MTLRenderPassDescriptor,completion:@escaping @Sendable (MetalCompletion)->Void)throws->ChaseMetalSubmission? {
        try withBoundChaseScene(frame,sourceUniform:sourceUniform,width:width,height:height){paired,view,scene,_,owner,uniform in
            guard let installed=vehicleMetal else{throw CityStageError.unavailableOwner}
            try requireNoPendingMetal()
            guard let command=installed.queue.makeCommandBuffer()else{throw CityVehicleDrawError.gpu}
            guard let encoded=try installed.vehicle.encodeChase(command:command,descriptor:descriptor,shared:paired.shared,view:view,width:width,height:height,sceneOpaque:{encoder,accepted in
                guard accepted.id==view.id,accepted.metalClip==scene.projection,let actual=try installed.scene.encodeChase(encoder,shared:paired.shared,view:accepted,sourceUniform:uniform,width:width,height:height),
                      actual.matchesChase(view.id,encoder:encoder),actual.identity==scene.resource,actual.physicalPalmIDs==scene.physicalPalmIDs else{throw CityStageError.staleSubmission}
                #if HIGHWAY_CITY_STAGE_METAL_TEST
                if self.invalidateAfterSceneForTest {
                    self.invalidateAfterSceneForTest=false;paired.shared.invalidate();try paired.camera.invalidateFrame();try owner.invalidateFrame()
                }
                #endif
                return actual
            })else{throw CityStageError.staleSubmission}
            let scenery=encoded.scene,car=encoded.vehicle
            guard frame.stageFrame.epoch==epoch,frame.readout==readout,
                  try paired.shared.withAccepted(view,vehicle:owner,replay:replay,width:width,height:height,{$0.cameraFrame.pose.snapshot==frame.readout.snapshot})==true,
                  scenery.chaseViewID==view.id,car.chaseViewID==view.id,scenery.identity==scene.resource,scenery.physicalPalmIDs==scene.physicalPalmIDs,
                  car.tick==frame.readout.snapshot.ticks,car.reference == .qualifiedChase,car.resource == .stock,
                  car.actualBufferBytes==CityVehicleDrawResource.stock.bufferBytes,
                  car.opaqueRanges==[CityVehiclePoseAsset.bodyIndices,CityVehiclePoseAsset.frontLeft,CityVehiclePoseAsset.frontRight,CityVehiclePoseAsset.rearLeft,CityVehiclePoseAsset.rearRight],
                  car.opticalRange==CityVehiclePoseAsset.opticalIndices,car.opaqueDraws==5,car.opticalDraws==1,car.uniformBytes==1056,
                  command.status == .notEnqueued else{throw CityStageError.staleSubmission}
            let receipt=ChaseMetalSubmission(id:UUID(),ownerID:installed.identity,viewID:view.id,tick:car.tick,sceneIdentity:scenery.identity,
                                            terrain:scenery.terrain,palms:scenery.palms,physicalPalmIDs:scenery.physicalPalmIDs,vehicle:car)
            let id=receipt.id,tick=receipt.tick
            command.addCompletedHandler{buffer in completion(.init(id:id,tick:tick,completed:buffer.status == .completed))}
            pendingMetal=command;command.commit();return receipt
        }
    }
    #endif
    #if HIGHWAY_CITY_STAGE_METAL_TEST && HIGHWAY_CITY_CHASE_VIEW
    /// Genuine separate cold-order experiment: allocate the same actual
    /// authenticated scenery/terrain/Palm owner (including its synchronous
    /// texture mip generation) BEFORE the actual ZXC owner. The normal
    /// install method and normal command/encoder remain unchanged. No
    /// raster pass or ignored warm-up image exists in this path. This
    /// test-only alternate initialization must still pass the original
    /// exact first full render gate; it is not a production fallback.
    func installChaseSceneThenVehicleForMetalTest(_ frame:CityStageChaseFrame,sourceUniform:[[Float]],width:Int,height:Int,
        device:MTLDevice,queue:MTLCommandQueue,groundLibrary:MTLLibrary,palmLibrary:MTLLibrary,vehicleLibrary:MTLLibrary,
        textureFolder:URL,baseURL:URL,sidecarURL:URL)throws->UUID? {
        try withBoundChaseScene(frame,sourceUniform:sourceUniform,width:width,height:height){paired,view,scene,ground,owner,uniform in
            guard vehicleMetal==nil else{throw CityStageError.metalAlreadyInstalled}
            try requireNoPendingMetal()
            guard queue.device === device,groundLibrary.device === device,palmLibrary.device === device,vehicleLibrary.device === device,
                  device.supportsTextureSampleCount(1) else{throw CityVehicleDrawError.invalidPass}
            guard try CityVehicleDrawAdmission.withAcceptedChase(binding:owner,shared:paired.shared,view:view,width:width,height:height,{draw in
                try Self.checkChaseView(scene,draw,view);return true
            })==true else{throw CityStageError.staleSubmission}
            let textures=try CityStockTerrainTextures.load(ground,folder:textureFolder)
            _=try textures.verifiedFields(for:ground)
            // Same actual owner constructors, same verified inputs and
            // resource identities; this is ONLY the opposite order.
            guard let scenery=try NativeCityCompositeMetal(device:device,queue:queue,groundLibrary:groundLibrary,palmLibrary:palmLibrary,
                    textures:textures,shared:paired.shared,view:view,sourceUniform:uniform,width:width,height:height),
                  let car=try NativeCityVehicleDraw(device:device,library:vehicleLibrary,baseURL:baseURL,sidecarURL:sidecarURL,binding:owner,frame:view.cameraFrame.pose) else{throw CityStageError.staleSubmission}
            let installed=VehicleMetalOwners(identity:UUID(),queue:queue,scene:scenery,vehicle:car)
            vehicleMetal=installed;return installed.identity
        }
    }
    /// Dedicated actual offscreen negative control, using the SAME installed
    /// scenery resources and same admitted perspective; absent car only.
    /// No normal application flag or alternate production submission path.
    func sceneryOnlyChaseForMetalTest(_ frame:CityStageChaseFrame,sourceUniform:[[Float]],width:Int,height:Int,
        descriptor:MTLRenderPassDescriptor,matchFullPreViewport:Bool=false,completion:@escaping @Sendable (Bool)->Void)throws->Bool? {
        try withBoundChaseScene(frame,sourceUniform:sourceUniform,width:width,height:height){paired,view,scene,_,_,uniform in
            guard let installed=vehicleMetal else{throw CityStageError.unavailableOwner}
            try requireNoPendingMetal()
            guard let command=installed.queue.makeCommandBuffer(),let encoder=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityVehicleDrawError.gpu}
            // Exact existing car-pass pre-scene encoder state. This
            // test-only switch adds only its redundant real viewport,
            // not car geometry, another draw, or any production behavior.
            if matchFullPreViewport{encoder.setViewport(MTLViewport(originX:0,originY:0,width:Double(width),height:Double(height),znear:0,zfar:1))}
            let receipt:NativeCityCompositeMetal.Receipt?
            do{receipt=try installed.scene.encodeChase(encoder,shared:paired.shared,view:view,sourceUniform:uniform,width:width,height:height)}
            catch{encoder.endEncoding();throw error}
            guard let receipt,receipt.matchesChase(view.id,encoder:encoder),receipt.identity==scene.resource else{encoder.endEncoding();throw CityStageError.staleSubmission}
            encoder.endEncoding()
            command.addCompletedHandler{completion($0.status == .completed)}
            pendingMetal=command;command.commit();return true
        }
    }
    /// Diagnostic-only genuine authored optical coverage. Copy the actual
    /// full frame's opaque depth (optics never write depth), then draw the
    /// exact current authenticated optical model, shader, depth/blend and
    /// source geometry against it on a separate transparent color target.
    /// A positive real output alpha gives actual passing optical pixels;
    /// no guessed bbox, opaque-car substitute, new production pass or
    /// change to the original full target. Separate diagnostic allocation.
    func opticalDepthMaskChaseForMetalTest(_ frame:CityStageChaseFrame,sourceUniform:[[Float]],width:Int,height:Int,
        sourceDepth:MTLTexture,descriptor:MTLRenderPassDescriptor,vehicleLibrary:MTLLibrary,baseURL:URL,sidecarURL:URL,
        capture:(String)throws->Void)throws->Bool? {
        let result:Bool??=try withBoundChaseScene(frame,sourceUniform:sourceUniform,width:width,height:height){paired,view,scene,_,owner,_ in
            guard let installed=vehicleMetal else{throw CityStageError.unavailableOwner}
            try requireNoPendingMetal()
            let queue=installed.queue,device=queue.device
            guard vehicleLibrary.device === device,sourceDepth.device === device,sourceDepth.pixelFormat == .depth32Float,
                  sourceDepth.width==width,sourceDepth.height==height,sourceDepth.sampleCount==1,sourceDepth.textureType == .type2D,
                  let color=descriptor.colorAttachments[0].texture,let depth=descriptor.depthAttachment.texture,depth !== sourceDepth,
                  color.device === device,depth.device === device,color.width==width,color.height==height,depth.width==width,depth.height==height,
                  color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,color.sampleCount==1,depth.sampleCount==1,
                  color.textureType == .type2D,depth.textureType == .type2D,color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget),
                  descriptor.colorAttachments[0].loadAction == .clear,descriptor.colorAttachments[0].storeAction == .store,
                  descriptor.colorAttachments[0].clearColor.alpha==0,descriptor.colorAttachments[0].clearColor.red==0,
                  descriptor.colorAttachments[0].clearColor.green==0,descriptor.colorAttachments[0].clearColor.blue==0,
                  descriptor.depthAttachment.loadAction == .load,descriptor.depthAttachment.storeAction == .store else{throw CityVehicleDrawError.invalidPass}
            guard let plan=try CityVehicleDrawAdmission.withAcceptedChase(binding:owner,shared:paired.shared,view:view,width:width,height:height,{$0})else{throw CityStageError.staleSubmission}
            try Self.checkChaseView(scene,plan,view)
            let resource=CityVehicleDrawResource.stock
            let mesh=try ZxcMaterialResource.load(baseURL:baseURL,sidecarURL:sidecarURL,revision:resource.sourceRevision,vehicleID:resource.vehicleID)
            guard mesh.opticalVertices.count==resource.opticVertices,mesh.opticalIndices.count==resource.opticIndices,
                  plan.optical.indices==0..<resource.opticIndices,mesh.opticalGroups==ZxcMaterialResource.exactOpticalGroups else{throw CityVehicleDrawError.invalidResource}
            let optic=try ZxcMaterialMetal(device:device,library:vehicleLibrary,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:1,mesh:mesh)
            let c=plan.view.projection,projection=simd_float4x4(columns:(c[0],c[1],c[2],c[3]))
            let opticalFrame=ZxcMaterialFrame(viewProjection:projection,model:plan.optical.model.metalMatrix,eye:plan.view.eye,braking:plan.eyeBrake.w)
            let origin=MTLOrigin(x:0,y:0,z:0),extent=MTLSize(width:width,height:height,depth:1)
            for i in 1...2 {
                guard let command=queue.makeCommandBuffer(),let blit=command.makeBlitCommandEncoder()else{throw CityVehicleDrawError.gpu}
                blit.copy(from:sourceDepth,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:extent,to:depth,destinationSlice:0,destinationLevel:0,destinationOrigin:origin)
                blit.endEncoding()
                guard let encoder=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityVehicleDrawError.gpu}
                encoder.setViewport(MTLViewport(originX:0,originY:0,width:Double(width),height:Double(height),znear:0,zfar:1))
                encoder.setScissorRect(MTLScissorRect(x:0,y:0,width:width,height:height));encoder.setDepthBias(0,slopeScale:0,clamp:0);encoder.setTriangleFillMode(.fill)
                let encoded=optic.encodeOptical(encoder,frame:opticalFrame);encoder.endEncoding()
                guard encoded,try paired.shared.withAccepted(view,vehicle:owner,replay:replay,width:width,height:height,{$0.cameraFrame.pose.snapshot==frame.readout.snapshot})==true else{throw CityStageError.staleSubmission}
                command.commit();command.waitUntilCompleted() // isolated real GPU diagnostic only
                guard command.status == .completed,frame.stageFrame.epoch==epoch,frame.readout==readout else{throw CityStageError.staleSubmission}
                try capture("optical-depth-mask-\(i)")
            }
            return true
        }
        return result ?? nil
    }
    /// Only for diagnosing an already-failed real GPU repeat gate. Use the
    /// exact current authenticated Chase plan, original texture seal and
    /// original native draw adapter classes on independent diagnostic
    /// resource instances. Each component pair reuses its one real owner
    /// and one actual target. No replacement shader, geometry or source
    /// poses; never part of production submission or owner admission.
    func splitChaseComponentsForMetalTest(_ frame:CityStageChaseFrame,sourceUniform:[[Float]],width:Int,height:Int,
        descriptor:MTLRenderPassDescriptor,groundLibrary:MTLLibrary,palmLibrary:MTLLibrary,textureFolder:URL,
        capture:(String)throws->Void)throws->Bool? {
        let result:Bool??=try withBoundChaseScene(frame,sourceUniform:sourceUniform,width:width,height:height){paired,view,scene,_,_,uniform in
            guard let installed=vehicleMetal else{throw CityStageError.unavailableOwner}
            try requireNoPendingMetal()
            let queue=installed.queue,device=queue.device
            guard groundLibrary.device === device,palmLibrary.device === device,
                  descriptor.colorAttachments[0].loadAction == .clear,descriptor.colorAttachments[0].storeAction == .store,
                  descriptor.depthAttachment.loadAction == .clear,descriptor.depthAttachment.storeAction == .store,
                  descriptor.depthAttachment.clearDepth==1,
                  let color=descriptor.colorAttachments[0].texture,let depth=descriptor.depthAttachment.texture,
                  color.device === device,depth.device === device,color.width==width,color.height==height,
                  depth.width==width,depth.height==height,color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float else{throw CityVehicleDrawError.invalidPass}
            return try CityCompositeAdmission.withAcceptedChase(shared:paired.shared,view:view,sourceUniform:uniform,width:width,height:height){prepared,palm,ground in
                guard prepared.resource==scene.resource,prepared.projection==scene.projection,prepared.chaseViewID==view.id,
                      prepared.terrain.patchIDs==scene.terrain.patchIDs,prepared.palms.siteIDs==scene.palms.siteIDs,
                      prepared.physicalPalmIDs==scene.physicalPalmIDs else{throw CityStageError.staleSubmission}
                let textures=try CityStockTerrainTextures.load(ground,folder:textureFolder)
                _=try textures.verifiedFields(for:ground)
                let groundOwner=try NativeCityStockTerrainMetal(device:device,queue:queue,library:groundLibrary,pack:ground,textures:textures)
                let palmOwner=try NativePalmMetal(device:device,library:palmLibrary,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:1,pack:palm)
                let c=prepared.projection,projection=simd_float4x4(columns:(c[0],c[1],c[2],c[3]))
                // Separate real draws and reversed actual order. Only repeat
                // each like-for-like pair; differences BETWEEN components
                // or between orderings are not mistakes by definition.
                let lanes:[(String,[Bool])]=[("terrain",[true]),("palm",[false]),("combined",[true,false]),("reverse",[false,true])]
                for (name,draws) in lanes {for repeatIndex in 1...2 {
                    guard let command=queue.makeCommandBuffer(),let encoder=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityVehicleDrawError.gpu}
                    encoder.setViewport(MTLViewport(originX:0,originY:0,width:Double(width),height:Double(height),znear:0,zfar:1))
                    do {
                        for groundPass in draws {
                            if groundPass {
                                let t=try groundOwner.draw(encoder,plan:prepared.terrain)
                                guard t.patchIDs==prepared.terrain.patchIDs,t.indices==prepared.terrain.indexCount,t.meshBytes==68508,
                                      t.textureBaseBytes==CityStockTerrainTextures.payloadBytes,t.drawConstantBytes==prepared.terrain.drawConstantBytes else{throw CityStageError.staleSubmission}
                            }else{
                                let a=try palmOwner.draw(encoder,projection:projection,parameters:prepared.palmMaterial,batch:prepared.palms,mode:.stock)
                                guard a.siteIDs==prepared.palms.siteIDs,a.geometryBytes==77188,a.instanceConstantBytes==prepared.palms.instanceConstantBytes,a.drew else{throw CityStageError.staleSubmission}
                            }
                        }
                    }catch{encoder.endEncoding();throw error}
                    encoder.endEncoding();command.commit();command.waitUntilCompleted() // isolated offscreen diagnostic only
                    guard command.status == .completed,frame.stageFrame.epoch==epoch,frame.readout==readout else{throw CityStageError.staleSubmission}
                    try capture("\(name)-\(repeatIndex)")
                }}
                return true
            }
        }
        return result ?? nil
    }
    #endif
    #if HIGHWAY_CITY_STAGE_METAL_TEST
    // Actual offscreen test-only controls. Never available to an app, not an
    // alternate car/material/scenery owner. Force the real pose generation
    // invalidation after already-encoded scenery to exercise abandonment.
    func invalidateNextMetalSceneForTest(){invalidateAfterSceneForTest=true}
    /// The actual same installed terrain/Palm owners alone, for independent
    /// color/depth difference readback on the same target and same frame.
    func sceneryOnlyForMetalTest(_ frame:CityStageVehicleFrame,sourceUniform:CityStockTerrainUniforms,width:Int,height:Int,
        descriptor:MTLRenderPassDescriptor,completion:@escaping @Sendable (Bool)->Void)throws->Bool? {
        try withBoundVehicleScene(frame,sourceUniform:sourceUniform,width:width,height:height){replay,plan,_,_,_ in
            guard let installed=vehicleMetal else{throw CityStageError.unavailableOwner}
            try requireNoPendingMetal()
            guard let command=installed.queue.makeCommandBuffer(),let encoder=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityVehicleDrawError.gpu}
            let scene:NativeCityCompositeMetal.Receipt?
            do{scene=try installed.scene.encode(encoder,replay:replay,plan:plan,sourceUniform:sourceUniform,width:width,height:height)}
            catch{encoder.endEncoding();throw error}
            encoder.endEncoding()
            guard scene != nil else{throw CityStageError.staleSubmission}
            command.addCompletedHandler{completion($0.status == .completed)}
            pendingMetal=command;command.commit();return true
        }
    }
    #endif
    #endif
}
