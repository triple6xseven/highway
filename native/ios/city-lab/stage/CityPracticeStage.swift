import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
#if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL
import Metal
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
        try checkResources(a,digest:{SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()})
        let terrain=try CityTerrainPack.decode(manifest:a.terrainManifest,vertices:a.terrainVertices,indices:a.terrainIndices,
                                              vertexShader:a.terrainVertexShader,fragmentShader:a.terrainFragmentShader)
        return try .init(a,terrain:terrain,start:.orbital,trig:.platform,wallPolicy:.refuseBroadPhase){
            try CityVisualReplay.install(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,terrain:terrain)
        }
    }
    #endif
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Only the explicit host gate can request independent developer probe
    // starts and the pinned Linux/V8 trig profile. No app state injection.
    static func openForHost(_ a:CityStageAssets,start:CitySessionStart = .orbital,scope:CityVehicleSupportScope = .stockZxcSportClear,
                            trig:PassReferenceTrig,wallPolicy:CitySessionWallPolicy = .refuseBroadPhase,
                            streamDigest:NativeAssetCatalog.StreamDigest,digest:(Data)throws->String)throws->CityPracticeStage {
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
        return try .init(a,terrain:terrain,start:start,trig:trig,wallPolicy:wallPolicy) {
            try CityVisualReplay.installForHost(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,
                                               terrain:terrain,streamDigest:streamDigest,digest:digest)
        }
    }
    #endif
    private init(_ a:CityStageAssets,terrain:CityTerrainPack,start:CitySessionStart,trig:PassReferenceTrig,wallPolicy:CitySessionWallPolicy,
                 install:(CityFrameBinding)throws->CityVisualReplay)throws {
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
    }
    var readout:CityStageReadout {
        .init(phase:phase,snapshot:session.snapshot,towerContactEnabled:wallPolicy == .qualifiedTowerFaces,
              physicsHeightBytes:session.residentHeightBytes,
              visualHeightBytes:visualWindow?.residentHeightBytes ?? 0)
    }
    private func live(_ request:CityStageRun)->Bool {phase == .running && run==request && !acceptingFrame}
    private func invalidateStageFrame() {
        epoch=UUID()
        // The real pose binding retains axle/bearing history while
        // invalidating its current authorization. Same-tick pause→resume
        // is not visible in pose snapshots, so explicitly invalidate on
        // EVERY stage epoch change. Visual failures never step/pause or
        // restore physics; retire the unavailable visualization instead.
        if let owner=vehiclePose {
            do{try owner.invalidateFrame()}
            catch{try? owner.retire();vehiclePose=nil}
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
