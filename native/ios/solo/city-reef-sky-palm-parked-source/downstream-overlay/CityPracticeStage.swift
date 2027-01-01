import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
#if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL
import Metal
import QuartzCore
#endif

/// Developer-only stage contract for the currently qualified fixed-sector
/// grounded native City session. This is not application or camera readiness.
enum CityStagePause:Equatable {case initial,user,focusLost,interruptedGap,invalidInput,materialUnavailable,recovered}
enum CityStageRefusal:Equatable {
    case street(Int),wall,ridge,flight,lineLock,unavailableTile,invalidNativeState
    case wallCollider(Int),wallRounded(Int),wallMultiple(Int,Int),wallTip(Int),wallProjection,wallGeometry(Int)
}
enum CityStagePhase:Equatable {
    case paused(CityStagePause),running,refused(CityStageRefusal),retired
}
enum CityStageError:Error,Equatable {
    case unsupportedScope,invalidResource,unavailableOwner,invalidTransition,unsupportedRecovery
    case incompatibleDrawView,gpuBusy,staleSubmission,metalAlreadyInstalled,drawableUnavailable
}
/// Explicit stage construction scope; fixed-only builds cannot name the
/// canonical live lane at all. In the actual Chase build this is exactly
/// the source material owner's declared qualification (not a second cap).
#if HIGHWAY_CITY_CHASE_VIEW
typealias CityStageLiveQualification=CityLiveClearMaterialQualification
#else
enum CityStageLiveQualification:Equatable {case sampledChase}
#endif
/// Immutable submission identity, not GPU or rendering authority. A
/// resource owner and submitted frame generation remain distinct from the
/// current stage epoch even if physics ticks or view IDs later repeat.
struct CityStageCommandIdentity:Equatable,Sendable {
    let id,stageID,ownerID,frameEpoch:UUID
    let tick:Int
    let viewID:UUID?
    let presentationRequested:Bool
    let materialID:UUID?
    init(id:UUID,stageID:UUID,ownerID:UUID,frameEpoch:UUID,tick:Int,viewID:UUID?,presentationRequested:Bool,materialID:UUID?=nil) {
        self.id=id;self.stageID=stageID;self.ownerID=ownerID;self.frameEpoch=frameEpoch;self.tick=tick
        self.viewID=viewID;self.presentationRequested=presentationRequested;self.materialID=materialID
    }
}
enum CityStageCommandStatus:Equatable,Sendable {case completed,failed}
struct CityStageCommandCompletion:Equatable,Sendable {
    let identity:CityStageCommandIdentity
    let status:CityStageCommandStatus
    /// Actual completed GPU command interval in milliseconds only. This
    /// is not CPU wall time, callback cadence, presented time or isolated
    /// world-layer timing. An upload also has no drawable/frame authority.
    let gpuMilliseconds:Double?
    init(identity:CityStageCommandIdentity,status:CityStageCommandStatus,gpuStartTime:Double?=nil,gpuEndTime:Double?=nil) {
        self.identity=identity;self.status=status
        if status == .completed,let start=gpuStartTime,let end=gpuEndTime,
           start.isFinite,end.isFinite,start>0,end>start {
            let milliseconds=(end-start)*1000
            gpuMilliseconds=milliseconds.isFinite && milliseconds>0 ? milliseconds:nil
        }else{gpuMilliseconds=nil}
    }
    var id:UUID {identity.id}
    var tick:Int {identity.tick}
    var completed:Bool {status == .completed}
}
struct CityStageDrainReceipt:Equatable,Sendable {
    let id,stageID,closingEpoch:UUID
    /// Nil means no actual submitted flight remained to drain. A failed
    /// command still reaches terminal status; never infer GPU success.
    let terminal:CityStageCommandCompletion?
}
struct CityStageDrawablePresentation:Equatable,Sendable {
    /// SDK capability only. Even on supported builds, a presentation is
    /// proven solely by the actual drawable's positive callback time.
    static var observationAvailableOnCurrentBuild:Bool {
        #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL && !targetEnvironment(simulator)
        return true
        #else
        return false
        #endif
    }
    let identity:CityStageCommandIdentity
    /// Actual Metal drawable's monotonic presentedTime, not GPU completion
    /// or an invented display timestamp. No actual drawable escapes.
    let presentedTime:Double
}
/// Small portable terminal latch. Actual Metal callbacks record immutable
/// receipts exactly once, then MainActor releases retained GPU resources.
/// Host tests exercise this state only, never simulate an Apple GPU.
final class CityStageTerminalLatch:@unchecked Sendable {
    private let expected:CityStageCommandIdentity
    private let lock=NSLock()
    private var result:CityStageCommandCompletion?
    init(_ identity:CityStageCommandIdentity){expected=identity}
    @discardableResult func record(_ receipt:CityStageCommandCompletion)->Bool {
        lock.lock();defer{lock.unlock()}
        guard receipt.identity==expected,result==nil else{return false}
        result=receipt;return true
    }
    var terminal:CityStageCommandCompletion? {lock.lock();defer{lock.unlock()};return result}
}
struct CityStageRun:Equatable {fileprivate let token:UUID}
/// Minted exclusively in this actual Stage. No public raw pose pickup.
struct CityRelicRunIdentity:Equatable {
    let stage,run:UUID
    let physical:ObjectIdentifier
    let startTick:Int,startTime:Double
    fileprivate init(stage:UUID,run:UUID,physical:ObjectIdentifier,startTick:Int,startTime:Double){
        self.stage=stage;self.run=run;self.physical=physical;self.startTick=startTick;self.startTime=startTime
    }
}
struct CityRelicCommittedTick {
    let identity:CityRelicRunIdentity,tick:Int,time:Double,pose:NativeRelicPose
    fileprivate init(identity:CityRelicRunIdentity,snapshot:CitySessionSnapshot){
        self.identity=identity;tick=snapshot.ticks;time=snapshot.pose.time
        let b=snapshot.pose.body
        pose = .init(x:b.x,z:b.z,altitude:b.altitude,airborne:b.airborne)
    }
}
/// Explicit developer physics policy, independent of the four-tile material
/// choice and platform OS. The advanced X24 lane is never an auto upgrade.
enum CityStagePhysicsQualification:Equatable {case legacyFourTile,qualifiedLocalRecovery}
enum CityStageVisualAvailability:Equatable {
    case qualifiedFourTile,unavailableAdvancedDynamics,unavailableOutsideQualifiedZone,retired
}
/// A read-only native source selection with stage generation authority.
/// No coordinate/warp API, raw native lease, or mutable owner escapes.
struct CityStageRecoveryReceipt {
    fileprivate let stageID,epoch:UUID
    fileprivate let run:CityStageRun
    fileprivate let source:CityRecoveryReceipt
    var selection:CityRecoverySelection {source.selection}
}
struct CityStageReadout:Equatable {
    let phase:CityStagePhase
    let snapshot:CitySessionSnapshot
    let towerContactEnabled:Bool
    let physicsQualification:CityStagePhysicsQualification
    let physicsTileIDs,visualTileIDs:[Int]
    let visualAvailability:CityStageVisualAvailability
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
/// Small immutable live source material observation; never retains the
/// shared owner, replay plan or tile window. Only the stage can mint this.
struct CityStageLiveMaterialReceipt {
    fileprivate let source:CityLiveClearMaterialFrame
    var id:UUID {source.id}
    var viewID:UUID {source.viewID}
    var tick:Int {source.tick}
    var qualification:CityStageLiveQualification {source.qualification}
    var sourceClock:Double {source.sourceClock}
    var sourceTideTime:Double {source.sourceTideTime}
    var sky:CityLiveClearSky {source.sky}
    var uniform:CityStockTerrainUniforms {source.uniform}
}
/// Current stage-authorized live joined frame. No raw material input, no
/// caller-created camera/pose/replay or mutable owner can enter submission.
struct CityStageLiveChaseFrame {
    fileprivate let chase:CityStageChaseFrame
    let material:CityStageLiveMaterialReceipt
    var readout:CityStageReadout {chase.readout}
    var camera:CityChaseFrame {chase.camera}
    var viewID:UUID {chase.viewID}
    var width:Int {chase.width}
    var height:Int {chase.height}
    fileprivate init(chase:CityStageChaseFrame,material:CityLiveClearMaterialFrame){self.chase=chase;self.material = .init(source:material)}
}
#endif
struct CityStageAssets {
    let world,placement,palmDescriptor:Data
    let palmPackageRoot:URL
    let terrainManifest,terrainVertices,terrainIndices,terrainVertexShader,terrainFragmentShader:Data
}
/// Separate immutable authenticated X24 physical resources. The old
/// CityStageAssets.world remains the original four-tile *visual* witness.
/// Neither bytes nor a profile are selected based on the operating system.
struct CityStageQualifiedRecoveryAssets {
    let world,trafficRegistry:Data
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
    private let stageID=UUID()
    private var pausedGarage:CityPausedGarageScope?
    /// Original fixed visual archive (and legacy physical archive).
    private let archive:CityTileArchive
    /// Separate authenticated physical archive/registry ONLY for the named
    /// X24 route. This value never creates another session or visual cache.
    private struct RecoveryResources {
        let archive:CityTileArchive
        let registry:CityTrafficRegistry
        let npcGround:CityTrafficOnlyTerrain?
        let expandedStart:CitySessionStart?
        let extendedOrbital:Bool
        init(_ assets:CityStageQualifiedRecoveryAssets)throws {
            archive=try CityTileArchive(data:assets.world,scope:.qualifiedWest)
            registry=try CityTrafficRegistry(data:assets.trafficRegistry)
            npcGround=nil;expandedStart=nil;extendedOrbital=false
        }
        init(helios:CityHeliosProductAssets,start:CitySessionStart,damageOrbitalWitness:Bool=false)throws{
            var admitted:[CityPhysicalArchiveScope]=[.qualifiedHeliosX36,.qualifiedHelios132X42,.qualifiedAsterionX44]
            #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST
            if [.damageCenter,.damageFoot,.damageShelter].contains(start){admitted.append(.qualifiedAsterionDamageX45)}
            #endif
            #if (HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS) || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
            if damageOrbitalWitness{
                guard start == .orbital,helios.scope.damageFamily,helios.scope.extraEnabled else{throw CityStageError.unsupportedScope}
                admitted.append(helios.scope)
            }
            #else
            guard !damageOrbitalWitness else{throw CityStageError.unsupportedScope}
            #endif
            guard admitted.contains(helios.scope) else{throw CityStageError.unsupportedScope}
            #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
            if helios.scope == .qualifiedAsterionObserved91X49{
                guard let receipt=helios.matchedCollisionReceipt,damageOrbitalWitness,start == .orbital else{throw CityStageError.unsupportedScope}
                archive=try CityTileArchive(data:helios.terrain,scope:helios.scope,heightRoot:helios.heightRoot,matchedCollision:receipt)
            }else{
                guard helios.matchedCollisionReceipt==nil else{throw CityStageError.unsupportedScope}
                archive=try CityTileArchive(data:helios.terrain,scope:helios.scope,heightRoot:helios.heightRoot)
            }
            #else
            archive=try CityTileArchive(data:helios.terrain,scope:helios.scope,heightRoot:helios.heightRoot)
            #endif
            registry=try CityTrafficRegistry(data:helios.registry)
            npcGround=helios.npcGround;expandedStart=start;extendedOrbital=damageOrbitalWitness
        }
    }
    private let recoveryResources:RecoveryResources?
    private var heliosAdmission:CityHeliosSessionAdmission<CityStageRun>?
    private(set) var routeStopEvidence:CityRouteStopEvidence?
    private func recordRouteStop(stage:CityRouteStopEvidence.Stage,cause:String,next:CityStagePhase,due:Int,committed:Int) {
        let p=session.snapshot.pose.body
        routeStopEvidence = .init(stage:stage,cause:cause,phase:String(describing:next),committedTick:session.snapshot.ticks,due:due,committed:committed,discarded:due-committed,x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth,speed:p.v,footprint:heliosAdmission?.routeStopFootprint())
    }
    private var heliosX43Source:HeliosSourceX43?
    private var asterionFrameSource:AsterionFrameSource?
    private var heliosX43Interval:CityHeliosRenderIntervalX43?
    private var heliosX43Offered=false,heliosX43SeenInterval=false
    private static let westPhysicsTiles=[169,170,187,188]
    private let trig:PassReferenceTrig
    private let wallPolicy:CitySessionWallPolicy
    /// Immutable stage selection, retained across explicit fresh Restart.
    let liveMaterialQualification:CityStageLiveQualification
    private var session:CityVehicleSession
    private var vehiclePose:CityVehiclePoseBinding?
    private let binding:CityFrameBinding
    private let replay:CityVisualReplay
    private let visualLease:CityTileLease
    private let fullVisibility:[CityPlacementID:Double]
    private var visualWindow:CityTileWindow?
    private var phase:CityStagePhase = .paused(.initial)
    var onAudioTick:((CitySessionSnapshot)->Void)?
    private var relicProgress:NativeCityRelicProgress?
    private var relicRun:CityRelicRunIdentity?
    var relicStatus:NativeCityRelicProgress.Status? {relicProgress?.status}
    /// Only actual local City, before the first resume. The expanded
    /// diagnostic, standalone practice and replay lanes never grant pickup.
    func installLocalRelicProgress(_ progress:NativeCityRelicProgress)->Bool{
        guard relicProgress==nil,recoveryResources != nil,recoveryResources?.npcGround==nil,
              phase == .paused(.initial),session.paused,session.snapshot.ticks==0,!acceptingFrame else{return false}
        relicProgress=progress;return true
    }
    #if HIGHWAY_CITY_EXPANDED_RELICS
    fileprivate func installExpandedRelicProgress(_ progress:NativeCityRelicProgress)->Bool {
        let ordinary=recoveryResources?.archive.scope == .qualifiedAsterionX44
        #if HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        let extended=recoveryResources?.archive.scope.damageFamily==true && recoveryResources?.archive.scope.extraEnabled==true && recoveryResources?.extendedOrbital==true
        #else
        let extended=false
        #endif
        guard relicProgress==nil,ordinary || extended,
              phase == .paused(.initial),session.paused,session.snapshot.ticks==0,!acceptingFrame else{return false}
        relicProgress=progress;return true
    }
    #endif
    private var run:CityStageRun?
    private var epoch=UUID()
    private var clock=TickClock()
    private var raw=CityPracticeStage.neutral
    private var acceptingFrame=false
    #if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
    private var x33ViewOwners:AdvancedViewOwners?
    private var x33ViewBlocked=false,x33OpeningBinding=false
        #endif
    // X31 candidate: stage owns the binding via noncyclic callbacks (permit weak Stage).
    private var composedBindingID,composedLatestID:UUID?
    private var composedInvalidate,composedRetire:(()->Void)?
    #if HIGHWAY_CITY_CHASE_VIEW
    private enum ChaseLane {case legacy,live}
    private var chaseLane:ChaseLane?
    private struct ChaseOwners {
        let camera:CityChaseCamera
        let shared:CitySharedChaseViewOwner
        let material:CityLiveClearMaterialOwner?
    }
    private enum ChaseMaterialAuthority {
        case legacy([[Float]])
        case live(CityLiveClearMaterialFrame)
        var materialID:UUID? {if case .live(let receipt)=self{return receipt.id};return nil}
    }
    private var chaseWorld:CityChaseWorld?
    private var chaseOwners:ChaseOwners?
    private let chaseDigest:(Data)throws->String
    #endif
    #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL
    // Exactly one privately installed scene/car pair and one in-flight
    // command. Never expose a mutable renderer or an uncommitted command.
    private struct LegacyVehicleMetalOwners {
        let identity:UUID
        let queue:MTLCommandQueue
        let scene:NativeCityCompositeMetal
        let vehicle:NativeCityVehicleDraw
        let drawableLayer:CAMetalLayer?
    }
    @MainActor private enum VehicleMetalOwners {
        case legacy(LegacyVehicleMetalOwners)
        #if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
        case advanced(AdvancedMetalOwners)
        #endif
        var identity:UUID {switch self {
            case .legacy(let owner):return owner.identity
            #if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
            case .advanced(let owner):return owner.identity
            #endif
        }}
    }
    private enum FlightRetention {
        case none
        #if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
        case advancedUpload(CityStageAdvancedQualificationFrame)
        case advancedDraw(AdvancedFlightPayload)
        #endif
    }
    private var vehicleMetal:VehicleMetalOwners?
    private var pendingMetal:MetalFlight?
    /// A committed flight retains the actual immutable GPU owners and
    /// command until a REAL terminal driver receipt arrives. Never synchron-
    /// ously waits on the main actor or confuses an old generation's callback
    /// with a later owner. The driver callback holds this object through
    /// completion even if the enclosing stage is retired/deallocated.
    @MainActor private final class MetalFlight {
        let identity:CityStageCommandIdentity
        private let custody:CityStageFlightCustody<VehicleMetalOwners,FlightRetention>
        private var latch:CityStageTerminalLatch {custody.latch}
        private var command:MTLCommandBuffer?
        var terminal:CityStageCommandCompletion? {latch.terminal}
        private var drain:(UUID,UUID,@MainActor @Sendable (CityStageDrainReceipt)->Void)?
        init(identity:CityStageCommandIdentity,command:MTLCommandBuffer,owners:VehicleMetalOwners,retention:FlightRetention) {
            self.identity=identity;self.command=command;custody=CityStageFlightCustody(identity:identity,owners:owners,frame:retention)
        }
        func attachCompletion(_ completion:@escaping @Sendable (MetalCompletion)->Void) {
            guard let command else{preconditionFailure("flight without command")}
            let expected=ObjectIdentifier(command),key=identity,latch=self.latch
            command.addCompletedHandler{[self] exact in
                guard ObjectIdentifier(exact)==expected else{return}
                let status:CityStageCommandStatus
                switch exact.status {case .completed:status = .completed;case .error:status = .failed;default:return}
                let receipt:MetalCompletion
                #if targetEnvironment(simulator)
                // Simulator evidence must not become phone GPU timings.
                receipt=MetalCompletion(identity:key,status:status)
                #else
                if status == .completed {
                    // Read only from this exact completed driver command;
                    // zero/unavailable/invalid values remain nil. Never
                    // read GPU endpoints for a failed or nonterminal event.
                    receipt=MetalCompletion(identity:key,status:status,gpuStartTime:exact.gpuStartTime,gpuEndTime:exact.gpuEndTime)
                }else{receipt=MetalCompletion(identity:key,status:status)}
                #endif
                guard latch.record(receipt) else{return}
                // Release on the actual owner actor, independent of any
                // consumer's completion work. The latch also allows an
                // immediate next callback to reconcile a real terminal event.
                Task { @MainActor [self] in _=releaseIfTerminal() }
                completion(receipt)
            }
        }
        /// True only after the actual completion handler recorded a matching
        /// terminal receipt, not .scheduled or a guessed wall-clock delay.
        @discardableResult func releaseIfTerminal()->Bool {
            guard let terminal=custody.releaseIfTerminal() else{return false}
            command=nil
            if let d=drain {
                drain=nil
                let receipt=CityStageDrainReceipt(id:d.0,stageID:identity.stageID,closingEpoch:d.1,terminal:terminal)
                let notify=d.2
                // Always asynchronous (including an already-completed flight)
                // so beginRetire returns its exact request ID before delivery.
                Task { @MainActor in notify(receipt) }
            }
            return true
        }
        func whenDrained(id:UUID,closingEpoch:UUID,onDrained:@escaping @MainActor @Sendable (CityStageDrainReceipt)->Void) {
            precondition(drain==nil);drain=(id,closingEpoch,onDrained);_=releaseIfTerminal()
        }
    }
    #if HIGHWAY_CITY_STAGE_METAL_TEST
    private var invalidateAfterSceneForTest=false
    #if HIGHWAY_CITY_CHASE_VIEW
    private(set) var actualDrawableAcquisitionsForTest=0
    private(set) var actualPresentationRequestsForTest=0
    #endif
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
    static func open(_ a:CityStageAssets,scope:CityVehicleSupportScope = .stockZxcSportClear,
                     liveMaterialQualification:CityStageLiveQualification = .sampledChase)throws->CityPracticeStage {
        guard scope == .stockZxcSportClear else{throw CityStageError.unsupportedScope}
        let digest:(Data)throws->String={SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()}
        try checkResources(a,digest:digest)
        let terrain=try CityTerrainPack.decode(manifest:a.terrainManifest,vertices:a.terrainVertices,indices:a.terrainIndices,
                                              vertexShader:a.terrainVertexShader,fragmentShader:a.terrainFragmentShader)
        return try .init(a,terrain:terrain,start:.orbital,trig:.platform,wallPolicy:.refuseBroadPhase,liveMaterialQualification:liveMaterialQualification,chaseDigest:digest){
            try CityVisualReplay.install(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,terrain:terrain)
        }
    }
    /// Only the private X41 consumer can request this candidate. This
    /// opens a paused real owner, NOT a qualified draw or input lease.
    fileprivate static func openHeliosPhysicalProduct(_ a:CityStageAssets,physical:CityHeliosProductAssets,
            start:CitySessionStart,damageOrbitalWitness:Bool=false)throws->CityPracticeStage{
        let digest:(Data)throws->String={SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()}
        try checkResources(a,digest:digest)
        let recovery=try RecoveryResources(helios:physical,start:start,damageOrbitalWitness:damageOrbitalWitness)
        let terrain=try CityTerrainPack.decode(manifest:a.terrainManifest,vertices:a.terrainVertices,indices:a.terrainIndices,
                    vertexShader:a.terrainVertexShader,fragmentShader:a.terrainFragmentShader)
        return try .init(a,terrain:terrain,start:start,trig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
            liveMaterialQualification:.sampledChase,recoveryResources:recovery,chaseDigest:digest){
            try CityVisualReplay.install(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,terrain:terrain)
        }
    }
    /// Explicit non-shipping named source reference lane. The original
    /// platform open() remains the only existing default app entrypoint.
    /// X25 qualified this implementation on actual Linux/Mac Intel and
    /// Apple SDKs, not an actual ARM iPhone runtime or advanced visuals.
    static func openQualifiedLocalRecovery(_ a:CityStageAssets,recoveryAssets:CityStageQualifiedRecoveryAssets,
                                          scope:CityVehicleSupportScope = .stockZxcSportClear)throws->CityPracticeStage {
        guard scope == .stockZxcSportClear else{throw CityStageError.unsupportedScope}
        let digest:(Data)throws->String={SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()}
        try checkResources(a,digest:digest)
        let physical=try RecoveryResources(recoveryAssets)
        let terrain=try CityTerrainPack.decode(manifest:a.terrainManifest,vertices:a.terrainVertices,indices:a.terrainIndices,
                                              vertexShader:a.terrainVertexShader,fragmentShader:a.terrainFragmentShader)
        return try .init(a,terrain:terrain,start:.orbital,trig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
                         liveMaterialQualification:.sampledChase,recoveryResources:physical,chaseDigest:digest){
            try CityVisualReplay.install(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,terrain:terrain)
        }
    }
    #endif
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Only the explicit host gate can request independent developer probe
    // starts and the pinned Linux/V8 trig profile. No app state injection.
    static func openForHost(_ a:CityStageAssets,start:CitySessionStart = .orbital,scope:CityVehicleSupportScope = .stockZxcSportClear,
                            trig:PassReferenceTrig,wallPolicy:CitySessionWallPolicy = .refuseBroadPhase,
                            liveMaterialQualification:CityStageLiveQualification = .sampledChase,
                            streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping (Data)throws->String)throws->CityPracticeStage {
        guard scope == .stockZxcSportClear else{throw CityStageError.unsupportedScope}
        if wallPolicy == .qualifiedTowerFaces {
            guard liveMaterialQualification == .sampledChase else{throw CityStageError.unsupportedScope}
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
        return try .init(a,terrain:terrain,start:start,trig:trig,wallPolicy:wallPolicy,liveMaterialQualification:liveMaterialQualification,chaseDigest:digest) {
            try CityVisualReplay.installForHost(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,
                                               terrain:terrain,streamDigest:streamDigest,digest:digest)
        }
    }
    // Private to the candidate consumer in this same generated file.
    // No prefetch/coordinate/Stage escape or fabricated visual receipt.
    fileprivate static func openHeliosPhysicalHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,
            start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String,damageOrbitalWitness:Bool=false)throws->CityPracticeStage{
        try checkResources(a,digest:digest)
        let recovery=try RecoveryResources(helios:physical,start:start,damageOrbitalWitness:damageOrbitalWitness)
        let terrain=try CityTerrainPack.decodeForHost(manifest:a.terrainManifest,vertices:a.terrainVertices,indices:a.terrainIndices,
                    vertexShader:a.terrainVertexShader,fragmentShader:a.terrainFragmentShader,digest:digest)
        return try .init(a,terrain:terrain,start:start,trig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
            liveMaterialQualification:.sampledChase,recoveryResources:recovery,chaseDigest:digest){
            try CityVisualReplay.installForHost(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,
                    terrain:terrain,streamDigest:streamDigest,digest:digest)
        }
    }
    /// Explicit source travel starts are available only in the host gate.
    /// The named profile is fixed here, never a caller-selected platform
    /// substitution, including when tests run on actual Darwin.
    static func openQualifiedLocalRecoveryForHost(_ a:CityStageAssets,recoveryAssets:CityStageQualifiedRecoveryAssets,
                            start:CitySessionStart = .orbital,scope:CityVehicleSupportScope = .stockZxcSportClear,
                            streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping (Data)throws->String)throws->CityPracticeStage {
        guard scope == .stockZxcSportClear else{throw CityStageError.unsupportedScope}
        try checkResources(a,digest:digest)
        let physical=try RecoveryResources(recoveryAssets)
        let terrain=try CityTerrainPack.decodeForHost(manifest:a.terrainManifest,vertices:a.terrainVertices,indices:a.terrainIndices,
                                                     vertexShader:a.terrainVertexShader,fragmentShader:a.terrainFragmentShader,digest:digest)
        return try .init(a,terrain:terrain,start:start,trig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
                         liveMaterialQualification:.sampledChase,recoveryResources:physical,chaseDigest:digest){
            try CityVisualReplay.installForHost(binding:$0,palmDescriptor:a.palmDescriptor,packageRoot:a.palmPackageRoot,
                                               terrain:terrain,streamDigest:streamDigest,digest:digest)
        }
    }
    #endif
    private static func makeSession(archive:CityTileArchive,start:CitySessionStart,trig:PassReferenceTrig,
                                    wallPolicy:CitySessionWallPolicy,recovery:RecoveryResources?)throws->CityVehicleSession {
        guard let recovery else{return try CityVehicleSession(archive:archive,start:start,referenceTrig:trig,wallPolicy:wallPolicy)}
        guard trig == .node24LinuxX64,wallPolicy == .qualifiedTowerFaces else{throw CityStageError.unsupportedScope}
        // Same initial source cohort as the exact X24 source tests. Only
        // Orbital is exposed by the Apple developer entrypoint; these two
        // alternate west starts exist for the original source host tape.
        if let ground=recovery.npcGround{
            guard recovery.expandedStart==start else{throw CityStageError.unsupportedScope}
             #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
            #if (HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS) || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
            let damageOrbital=recovery.archive.scope.damageFamily && recovery.archive.scope.extraEnabled && start == .orbital && recovery.extendedOrbital
            #else
            let damageOrbital=false
            #endif
            if start == .orbital && (recovery.archive.scope == .qualifiedAsterionX44 || damageOrbital) {
                guard recovery.archive.spawn.x==0,recovery.archive.spawn.z==127,recovery.archive.spawn.heading==0,
                    CityTileGrid.scopeIDs.allSatisfy(recovery.archive.tileIDs.contains) else{throw CityStageError.unsupportedScope}
                return try CityVehicleSession(archive:recovery.archive,start:start,tiles:CityTileGrid.scopeIDs,capacity:4,
                    referenceTrig:trig,wallPolicy:wallPolicy,streetPolicy:.qualifiedLocalProps,
                    trafficPolicy:.qualifiedLocal(recovery.registry),greenStartPolicy:.qualifiedLocalStock,
                    checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:ground,damageOrbitalWitness:damageOrbital)
            }
            #endif
            let initial:Int
            switch start{
            #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST
            case .damageCenter,.damageFoot:
                guard recovery.archive.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}
                initial=167
            case .damageShelter:
                guard recovery.archive.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}
                initial=148
            #endif
            case .helios134:initial=134
            case .helios135:initial=135
            case .helios133:
                #if !HIGHWAY_CITY_STAGE_HOST_ONLY
                guard [.qualifiedHelios132X42,.qualifiedAsterionX44].contains(recovery.archive.scope) else{throw CityStageError.unsupportedScope}
                #endif
                initial=133
            default:throw CityStageError.unsupportedScope
            }
            return try CityVehicleSession(archive:recovery.archive,start:start,tiles:[initial],capacity:4,
                    referenceTrig:trig,wallPolicy:wallPolicy,streetPolicy:.qualifiedLocalProps,
                    trafficPolicy:.qualifiedLocal(recovery.registry),greenStartPolicy:.qualifiedLocalStock,
                    checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:ground)
        }
        let tiles=start == .trafficOncomingPass || start == .towerGraded ? westPhysicsTiles:CityTileGrid.scopeIDs
        return try CityVehicleSession(archive:recovery.archive,start:start,tiles:tiles,capacity:4,
            referenceTrig:trig,wallPolicy:wallPolicy,streetPolicy:.qualifiedLocalProps,
            trafficPolicy:.qualifiedLocal(recovery.registry),greenStartPolicy:.qualifiedLocalStock,
            checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
    }
    private init(_ a:CityStageAssets,terrain:CityTerrainPack,start:CitySessionStart,trig:PassReferenceTrig,wallPolicy:CitySessionWallPolicy,
                 liveMaterialQualification:CityStageLiveQualification,recoveryResources:RecoveryResources?=nil,
                 chaseDigest:@escaping (Data)throws->String,install:(CityFrameBinding)throws->CityVisualReplay)throws {
        let archive=try CityTileArchive(data:a.world)
        let session=try Self.makeSession(archive:archive,start:start,trig:trig,wallPolicy:wallPolicy,recovery:recoveryResources)
        try session.pause(lease:session.lease)
        let binding=try CityFrameBinding(archive:archive,placementWitness:a.placement)
        let lease=binding.worldCache.begin()
        guard let window=try binding.worldCache.admit(CityTileGrid.scopeIDs,lease:lease),
              window.tileIDs==CityTileGrid.scopeIDs,
              recoveryResources != nil || window.tileIDs==session.tileIDs else{throw CityStageError.invalidResource}
        try terrain.verifySharedHeights(window:window)
        let replay=try install(binding)
        let pose:CityFramePose
        if recoveryResources != nil {
            // Authenticate static four-tile authored geometry using its
            // own exact source orbital spawn, not the unrelated advanced
            // physical pose (which might be in a western-only tile). This
            // is only the private resource witness, never a presented frame.
            let spawn=archive.spawn
            pose = .init(tick:0,x:spawn.x,y:try window.baseHeight(x:spawn.x,z:spawn.z),z:spawn.z,heading:spawn.heading)
        }else{
            let b=session.snapshot.pose.body
            pose = .init(tick:0,x:b.x,y:b.altitude,z:b.z,heading:b.azimuth)
        }
        guard let physical=try binding.frame(window:window,generation:replay.generation,pose:pose,visibleProjectedPixels:[:]),
              physical.physicalPalms.count==12 else{throw CityStageError.invalidResource}
        fullVisibility=Dictionary(uniqueKeysWithValues:physical.physicalPalms.map{($0.id,100.0)})
        // The vehicle projection source oracle is the original no-wall
        // lane only. No pose binding for the host-only x15 tower policy,
        // even at a seemingly clear pre-contact tick.
        let vehicle=wallPolicy == .refuseBroadPhase ? try CityVehiclePoseBinding(session:session,lease:session.lease):nil
        self.archive=archive;self.recoveryResources=recoveryResources;self.trig=trig;self.wallPolicy=wallPolicy;self.liveMaterialQualification=liveMaterialQualification;self.session=session;self.vehiclePose=vehicle
        self.binding=binding;self.replay=replay;visualLease=lease;visualWindow=window
        #if HIGHWAY_CITY_CHASE_VIEW
        self.chaseDigest=chaseDigest
        // The explicitly broader lab stage may only enter the genuine
        // live route from creation. Default and fixed legacy remain old.
        if liveMaterialQualification == .canonicalFourTileChase{chaseLane = .live}
        #endif
    }
    private var visualAvailability:CityStageVisualAvailability {
        guard phase != .retired else{return .retired}
        guard recoveryResources != nil else{return .qualifiedFourTile}
        let b=session.snapshot.pose.body
        guard let center=try? CityTileGrid.owner(b.x,b.z),visualWindow?.tileIDs.contains(center)==true else{return .unavailableOutsideQualifiedZone}
        // Original dynamic traffic/street/tower scene and advanced vehicle
        // pose cut have not been independently source/GPU-qualified. Even
        // an in-zone clear center cannot authenticate such a visual frame.
        return .unavailableAdvancedDynamics
    }
    var readout:CityStageReadout {
        .init(phase:phase,snapshot:session.snapshot,towerContactEnabled:wallPolicy == .qualifiedTowerFaces,
              physicsQualification:recoveryResources == nil ? .legacyFourTile:.qualifiedLocalRecovery,
              physicsTileIDs:session.tileIDs,visualTileIDs:visualWindow?.tileIDs ?? [],visualAvailability:visualAvailability,
              physicsHeightBytes:session.residentHeightBytes,
              visualHeightBytes:visualWindow?.residentHeightBytes ?? 0)
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    /// Test-only identity witness; no mutable session or lease operations
    /// are exposed. A Recover must not replace the actual physical owner.
    var physicalOwnerForHost:ObjectIdentifier {ObjectIdentifier(session)}
    var physicalLeaseForHost:CityTileLease {session.lease}
    #endif
    #if HIGHWAY_CITY_CHASE_VIEW
    /// Read-only current scene visual clock, including the one consumed
    /// interval at a genuine unsupported-material boundary. No new sample.
    var liveMaterialSourceClock:Double? {chaseOwners?.material?.sourceClock}
    #endif
    private func live(_ request:CityStageRun)->Bool {phase == .running && run==request && !acceptingFrame}
    private var garageSourceCurrent:Bool {
        guard let scope=pausedGarage,scope.stageID==stageID,scope.epoch==epoch,
              phase == .paused(.user),run==nil,session.paused,scope.snapshot==session.snapshot
        else{return false}
        return true
    }
    private var parkedGarageScopeID:UUID? {
        guard garageSourceCurrent else{return nil}
        return pausedGarage?.id
    }
    private var composedPhaseCurrent:Bool {
        (phase == .running && run != nil && !session.paused) || garageSourceCurrent
    }
    private func invalidateStageFrame() {
        pausedGarage=nil;epoch=UUID();revokeComposedFrame()
        #if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
        x33InvalidateView()
        #endif
        #if HIGHWAY_CITY_CHASE_VIEW
        // A stage epoch is shorter than boom history. Retire only current
        // authorization, not damping history, across actual native ticks or
        // pause/resume at the same tick.
        if let joined=chaseOwners {
            joined.material?.invalidateFrame();joined.shared.invalidate()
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
        if let scope=relicRun {relicRun=nil;relicProgress?.finish(scope)}
        x43DropSource();heliosX43Offered=false;heliosX43SeenInterval=false
        heliosAdmission=nil;raw=Self.neutral;run=nil;clock.reset();invalidateStageFrame()
    }
    private func freeze(_ next:CityStagePhase) {
        clearEpoch()
        do{try session.pause(lease:session.lease);phase=next}
        catch{phase = .refused(.invalidNativeState)}
    }
    /// Explicit resume, never automatic after an interruption. Fresh input
    /// starts neutral; a retired touch or timer token must not actuate it.
    func resume()throws->CityStageRun {
        guard !acceptingFrame,pausedGarage==nil,case .paused = phase,phase != .paused(.materialUnavailable) else{throw CityStageError.invalidTransition}
        let next=CityStageRun(token:UUID())
        // Admission scope preparation itself may throw. Do not mark the
        // physical owner resumed unless every new-run dependency is valid.
        let prepared:CityHeliosSessionAdmission<CityStageRun>?
        if let physical=recoveryResources,physical.npcGround != nil {
            prepared=try CityHeliosSessionAdmission(session:session,archive:physical.archive,run:next)
        }else{prepared=nil}
        try session.resume(lease:session.lease)
        clearEpoch()
        heliosAdmission=prepared;run=next;phase = .running;routeStopEvidence=nil
        if let progress=relicProgress {
            let scope=CityRelicRunIdentity(stage:stageID,run:next.token,physical:ObjectIdentifier(session),startTick:session.snapshot.ticks,startTime:session.snapshot.pose.time)
            if progress.begin(scope){relicRun=scope}
        }
        return next
    }
    @discardableResult func pause(run request:CityStageRun,reason:CityStagePause = .user)->Bool {
        guard live(request) else{return false}
        freeze(.paused(reason));return true
    }
    private static func validInput(_ command:PassAssistCommand)->Bool {
        command.steer.isFinite && (-1...1).contains(command.steer) &&
        [command.throttle,command.brake,command.handbrake].allSatisfy({$0.isFinite && (0...1).contains($0)})
    }
    @discardableResult func input(_ command:PassAssistCommand,run request:CityStageRun)->Bool {
        guard live(request) else{return false}
        guard Self.validInput(command) else{freeze(.paused(.invalidInput));return false}
        raw=command;return true
    }
    private func refusal(_ error:Error)->CityStageRefusal {
        if let e=error as? CityHeliosAdmissionError,e == .unsupportedFootprint{return .unavailableTile}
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
        if (error as? CityTileError) == .unavailableTile || (error as? CitySessionError) == .missingTrafficTerrain ||
            (error as? CityCheckpointError) == .missingTerrain{return .unavailableTile}
        return .invalidNativeState
    }
    /// Only actual successfully committed session ticks are reflected in
    /// readout. A failed tick and remaining due work are discarded, not
    /// silently caught up on resume. Valid short slices use the existing
    /// exact TickClock remainder/tolerance, never variable physics dt.
    func advance(seconds:Double,run request:CityStageRun)->CityStageAdvance? {
        advanceBatch(seconds:seconds,run:request,sampleInput:nil)
    }
    /// Read the actual caller's controls exactly once *after* this stage's
    /// clock has established a positive due batch. No sample for a stale,
    /// paused, invalid/long or fractional-zero callback. The same immutable
    /// normalized command is used by every committed tick in that batch.
    func advance(seconds:Double,run request:CityStageRun,sampleInput:()throws->PassAssistCommand)->CityStageAdvance? {
        // withoutActuallyEscaping keeps the user callback synchronous even
        // though the private helper shares the optional held-input path.
        withoutActuallyEscaping(sampleInput){read in advanceBatch(seconds:seconds,run:request,sampleInput:read)}
    }
    private func advanceBatch(seconds:Double,run request:CityStageRun,sampleInput:(()throws->PassAssistCommand)?)->CityStageAdvance? {
        guard live(request) else{return nil}
        x43BeginInterval()
        guard seconds.isFinite,seconds>=0,seconds<=Self.maxCallbackGap else {
            recordRouteStop(stage:.clock,cause:"invalidCallbackInterval",next:.paused(.interruptedGap),due:0,committed:0)
            freeze(.paused(.interruptedGap));return .init(due:0,committed:0,discarded:0,readout:readout)
        }
        let due=clock.add(seconds)
        guard (0...Self.maxTicksPerCallback).contains(due) else{
            recordRouteStop(stage:.clock,cause:"invalidDueBatch",next:.paused(.interruptedGap),due:0,committed:0)
            freeze(.paused(.interruptedGap));return .init(due:0,committed:0,discarded:0,readout:readout)
        }
        if due>0,let sampleInput {
            // Same synchronous handoff guard used for frame acceptance:
            // sampling cannot reenter step, input, phase or owner changes.
            acceptingFrame=true
            let sampled:PassAssistCommand
            do{sampled=try sampleInput()}
            catch{acceptingFrame=false;recordRouteStop(stage:.input,cause:"inputSampleRefused",next:.paused(.invalidInput),due:due,committed:0);freeze(.paused(.invalidInput));return .init(due:due,committed:0,discarded:due,readout:readout)}
            acceptingFrame=false
            guard live(request),Self.validInput(sampled) else{recordRouteStop(stage:.input,cause:"invalidOrStaleInput",next:.paused(.invalidInput),due:due,committed:0);freeze(.paused(.invalidInput));return .init(due:due,committed:0,discarded:due,readout:readout)}
            raw=sampled
        }
        let batch=raw // one immutable raw value for every due tick
        var done=0
        for _ in 0..<due {
            var stopStage=CityRouteStopEvidence.Stage.admission
            do {
                // The exact source-qualified hysteresis from X24 applies
                // per real committed physics tick, BEFORE the next step,
                // not to camera position or visual residency. A failed
                // neighbor admission/step never changes committed physics.
                if let admission=heliosAdmission{
                    _=try admission.admit(request:request,liveRun:run,lease:session.lease)
                }else if recoveryResources != nil{
                    guard recoveryResources?.npcGround == nil else{throw CityStageError.invalidTransition}
                    let x=session.snapshot.pose.body.x
                    let wanted=x < -105 ? Self.westPhysicsTiles:x > -95 ? CityTileGrid.scopeIDs:session.tileIDs
                    if wanted != session.tileIDs {_=try session.admit(wanted,lease:session.lease)}
                }
                stopStage = .physics
                let committed=try session.step(batch,lease:session.lease);done+=1
                // The exact committed physical receipt, before the next
                // step. No caller pose, visual frame, Recover or skipped tick.
                if let scope=relicRun,scope.stage==stageID,scope.run==request.token,scope.physical==ObjectIdentifier(session){
                    _=relicProgress?.committed(.init(identity:scope,snapshot:committed))
                }
                if let sink=onAudioTick {acceptingFrame=true;sink(session.snapshot);acceptingFrame=false}
            }catch{
                let next=CityStagePhase.refused(refusal(error))
                recordRouteStop(stage:stopStage,cause:String(describing:type(of:error))+"."+String(describing:error),next:next,due:due,committed:done)
                freeze(next);return .init(due:due,committed:done,discarded:due-done,readout:readout)
            }
        }
        if done>0 {
            if let scope=relicRun{relicProgress?.endBatch(scope)}
            invalidateStageFrame()
        }
        x43RecordInterval(seconds:seconds,run:request)
        return .init(due:due,committed:done,discarded:0,readout:readout)
    }
    /// Historical/default lane remains read-only. No implicit Recover
    /// action, fresh Restart or arbitrary coordinates in either route.
    func recover()throws {throw CityStageError.unsupportedRecovery}
    /// Observe only the actual current native source selection. A missing
    /// competitive physical sample is a real refusal, not an invented
    /// destination or automatic physical/visual cache change.
    func recoveryPoint(run request:CityStageRun)throws->CityStageRecoveryReceipt? {
        guard recoveryResources != nil else{throw CityStageError.unsupportedRecovery}
        guard live(request) else{throw CityStageError.invalidTransition}
        guard let actual=try session.recoveryPoint(lease:session.lease)else{return nil}
        return .init(stageID:stageID,epoch:epoch,run:request,source:actual)
    }
    /// Apply only the current authenticated receipt to the SAME actual
    /// native session owner. A successful Recover is an explicit input,
    /// frame and fixed-clock-remainder cut, not a physical clock rewind,
    /// fresh owner, automatic resume, speculative draw or hidden reset.
    @discardableResult func recover(_ receipt:CityStageRecoveryReceipt,run request:CityStageRun)throws->CityStageReadout {
        guard recoveryResources != nil else{throw CityStageError.unsupportedRecovery}
        guard live(request),receipt.stageID==stageID,receipt.epoch==epoch,receipt.run==request,
              session.acceptsRecovery(receipt.source,lease:session.lease)else{throw CityStageError.invalidTransition}
        _=try session.recover(receipt.source,lease:session.lease)
        // Once the owner has committed, return actual state even if the
        // defensive pause transition reports invalidNativeState. Never
        // throw misleading rollback/success or silently allocate a new owner.
        freeze(.paused(.recovered))
        return readout
    }
    /// Explicit fresh stock start only; never resume a refused unsupported
    /// state or insert a caller's arbitrary position/checkpoint.
    func restart()throws {
        guard !acceptingFrame,pausedGarage==nil else{throw CityStageError.invalidTransition}
        switch phase {case .paused,.refused:break;default:throw CityStageError.invalidTransition}
        let fresh=try Self.makeSession(archive:archive,start:recoveryResources?.expandedStart ?? .orbital,trig:trig,wallPolicy:wallPolicy,recovery:recoveryResources)
        try fresh.pause(lease:fresh.lease)
        guard visualWindow?.tileIDs==CityTileGrid.scopeIDs,
              recoveryResources != nil || fresh.tileIDs==visualWindow?.tileIDs else{throw CityStageError.invalidResource}
        let freshPose=wallPolicy == .refuseBroadPhase ? try CityVehiclePoseBinding(session:fresh,lease:fresh.lease):nil
        // Retirement of a visualization cannot retire the physical owner;
        // the real explicit Restart completes its existing native sequence.
        #if HIGHWAY_CITY_CHASE_VIEW
        dropChasePresentation();chaseLane=liveMaterialQualification == .canonicalFourTileChase ? .live:nil
        #endif
        try vehiclePose?.retire()
        retireComposedBinding()
        #if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
        x33DropView()
        #endif
        _=try session.retire(lease:session.lease)
        session=fresh;vehiclePose=freshPose;clearEpoch();phase = .paused(.initial);routeStopEvidence=nil
        #if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
        x33ViewBlocked=false
        #endif
        #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL
        // The new real pose binding cannot reuse an old binding's draw
        // owner. Retain the old pending command until completion; no new
        // owner can allocate while the old GPU submission is in flight.
        vehicleMetal=nil
        #endif
    }
    func retire()throws {
        guard !acceptingFrame,phase != .retired else{throw CityStageError.invalidTransition}
        clearEpoch();relicProgress=nil;retireComposedBinding()
        #if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
        x33DropView()
        #endif
        phase = .retired;visualWindow=nil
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
        // Revoke the installed pair immediately, but the actual outstanding
        // flight retains its old command/resources until the real driver
        // terminal event. No blocking wait, new owner, or premature callback.
        vehicleMetal=nil
        if pendingMetal?.releaseIfTerminal()==true {pendingMetal=nil}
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
        guard !acceptingFrame,visualAvailability == .qualifiedFourTile,let window=visualWindow,window.tileIDs==session.tileIDs else{return nil}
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
        guard !acceptingFrame,visualAvailability == .qualifiedFourTile,frame.epoch==epoch,frame.readout==readout else{return nil}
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
            #if HIGHWAY_CITY_CHASE_VIEW
            guard chaseLane != .live else{throw CityStageError.unsupportedScope}
            #endif
            let actual=try owner.sample(session.snapshot,lease:session.lease,displaySeconds:displaySeconds,resetView:resetView)
            #if HIGHWAY_CITY_CHASE_VIEW
            chaseLane = .legacy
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
        revokeComposedFrame()
        #if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
        if x33ViewOwners != nil{x33DropView()}
        #endif
        let old=chaseOwners;chaseOwners=nil
        old?.material?.retire();old?.shared.invalidate();try? old?.camera.retire()
    }
    private func openChaseOwners(_ vehicle:CityVehiclePoseBinding,lane:ChaseLane)throws->ChaseOwners {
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
        let shared=CitySharedChaseViewOwner(camera:camera,vehicle:vehicle,replay:replay)
        let joined=ChaseOwners(camera:camera,shared:shared,material:lane == .live ? CityLiveClearMaterialOwner(shared:shared,qualification:liveMaterialQualification):nil)
        chaseOwners=joined;return joined
    }
    /// A single actual source Chase presentation sample on one committed
    /// stage scene. The camera owns its existing source boom history; it
    /// invokes the SAME stage-owned vehicle pose binding exactly once with
    /// the identical display delta and cut. No extra physics/pose sampling.
    func sampleChase(_ frame:CityStageFrame,displaySeconds:Double,resetView:Bool,width:Int,height:Int,
                     mode:CityChaseMode = .stockReducedNoOptics)throws->CityStageChaseFrame? {
        try sampleChasePair(frame,displaySeconds:displaySeconds,resetView:resetView,width:width,height:height,mode:mode,lane:.legacy)?.0
    }
    /// A genuine live sample uses one actual camera/pose interval and the
    /// same private joined owner for source material. No raw uniform input.
    func sampleLiveChase(_ frame:CityStageFrame,displaySeconds:Double,resetView:Bool,width:Int,height:Int)throws->CityStageLiveChaseFrame? {
        guard let (chase,material)=try sampleChasePair(frame,displaySeconds:displaySeconds,resetView:resetView,width:width,height:height,mode:.stockReducedNoOptics,lane:.live)else{return nil}
        guard let material else{throw CityStageError.staleSubmission}
        return .init(chase:chase,material:material)
    }
    private func sampleChasePair(_ frame:CityStageFrame,displaySeconds:Double,resetView:Bool,width:Int,height:Int,
        mode:CityChaseMode,lane:ChaseLane)throws->(CityStageChaseFrame,CityLiveClearMaterialFrame?)? {
        try withBound(frame){_,plan in
            // A new accepted Stage camera attempt supersedes any previous
            // source receipt even at the same committed physics tick.
            revokeComposedFrame()
            guard frame.reducedMotion,wallPolicy == .refuseBroadPhase,mode == .stockReducedNoOptics else{throw CityChaseError.unsupportedMode}
            switch phase {case .paused(.materialUnavailable):throw CityLiveClearMaterialError.unsupportedMaterial;case .running,.paused:break;default:throw CityChaseError.unsupportedMode}
            guard chaseLane == nil || chaseLane==lane else{throw CityStageError.unsupportedScope}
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
            // Live must have a genuine time-zero initial sample. A malformed
            // dimension/time never opens or advances the private live owner.
            if lane == .live {
                guard (128...16_384).contains(width),(128...16_384).contains(height),(0.4...2.6).contains(Double(width)/Double(height)) else{throw CityChaseError.invalidView}
                guard chaseOwners != nil || displaySeconds==0 else{throw CityLiveClearMaterialError.invalidSample}
            }
            let paired=try openChaseOwners(owner,lane:lane)
            chaseLane=lane
            var acceptedDisplay:Double?
            let captured:CityChaseFrame
            do {
                guard let actual=try paired.camera.sample(displaySeconds:displaySeconds,resetView:resetView,width:width,height:height,mode:mode,pose:{dt,reset in
                    // This is the actual camera's one pose sample interval,
                    // not a second app clock or caller's later material dt.
                    acceptedDisplay=dt
                    return try owner.sample(self.session.snapshot,lease:self.session.lease,displaySeconds:dt,resetView:reset)
                })else{throw CityStageError.staleSubmission}
                captured=actual
            }catch {
                if lane == .live && acceptedDisplay != nil{freeze(.paused(.materialUnavailable))}
                throw error
            }
            let joined:CitySharedChaseView
            // A late join failure must require a deliberate new source cut;
            // do not preserve boom through an unobserved presentation.
            do {
                guard let shared=try paired.shared.admit(frame:captured,plan:plan,width:width,height:height),
                      captured.pose.snapshot==frame.readout.snapshot,frame.epoch==epoch else{throw CityStageError.staleSubmission}
                joined=shared
            }catch {
                if lane == .live{freeze(.paused(.materialUnavailable))}else{dropChasePresentation()}
                throw error
            }
            let chase=CityStageChaseFrame(stageFrame:frame,joined:joined)
            if lane == .legacy{return (chase,nil)}
            // Genuine source material owner consumes exactly the camera's
            // successfully joined display interval, including a real
            // above-cap sample. Failed material publishes no uniform or
            // old fallback; retire raw run/visual tokens without rollback.
            do {
                guard let material=paired.material,let dt=acceptedDisplay,dt==displaySeconds,
                      let current=try material.sample(view:joined,displaySeconds:dt),
                      current.qualification==liveMaterialQualification,current.viewID==joined.id,current.tick==frame.readout.snapshot.ticks,current.sky.eye==joined.eye else{throw CityStageError.staleSubmission}
                return (chase,current)
            }catch{freeze(.paused(.materialUnavailable));throw error}
        }
    }
    private func resolveChaseMaterial(_ authority:ChaseMaterialAuthority,paired:ChaseOwners,joined:CitySharedChaseView)throws->CityStockTerrainUniforms? {
        switch authority {
        case .legacy(let rows):
            guard chaseLane == .legacy else{return nil}
            return try CityStockTerrainUniforms(rows)
        case .live(let receipt):
            guard chaseLane == .live,let owner=paired.material,owner.qualification==liveMaterialQualification,
                  receipt.qualification==liveMaterialQualification,receipt.viewID==joined.id,
                  receipt.tick==joined.cameraFrame.pose.snapshot.ticks,receipt.sky.eye==joined.eye else{return nil}
            return try owner.withAccepted(receipt){$0.uniform}
        }
    }
    private func withBoundChaseScene<T>(_ frame:CityStageChaseFrame,authority:ChaseMaterialAuthority,width:Int,height:Int,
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
            guard let uniform=try resolveChaseMaterial(authority,paired:paired,joined:joined)else{return nil}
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
        try withAcceptedChaseDrawTransaction(frame,authority:.legacy(sourceUniform),width:width,height:height,body)
    }
    /// Inspect only the stage-authenticated current live material/scene/car.
    func withAcceptedLiveChaseDraw<T>(_ frame:CityStageLiveChaseFrame,
                              _ body:(CityCompositePreparedFrame,CityVehicleDrawPlan)throws->T)throws->T? {
        try withAcceptedChaseDrawTransaction(frame.chase,authority:.live(frame.material.source),width:frame.width,height:frame.height,body)
    }
    private func withAcceptedChaseDrawTransaction<T>(_ frame:CityStageChaseFrame,authority:ChaseMaterialAuthority,width:Int,height:Int,
                              _ body:(CityCompositePreparedFrame,CityVehicleDrawPlan)throws->T)throws->T? {
        let result:T??=try withBoundChaseScene(frame,authority:authority,width:width,height:height){paired,view,scene,_,owner,_ in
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
        let commandIdentity:CityStageCommandIdentity
        var id:UUID {commandIdentity.id}
        var ownerID:UUID {commandIdentity.ownerID}
        var tick:Int {commandIdentity.tick}
        let scene:NativeCityCompositeMetal.Receipt
        let vehicle:NativeCityVehicleDraw.Receipt
        var geometryBytes:Int {scene.geometryBytes+vehicle.actualBufferBytes}
        var constants:Int {scene.constants+vehicle.uniformBytes}
    }
    typealias MetalCompletion=CityStageCommandCompletion
    typealias MetalDrainReceipt=CityStageDrainReceipt
    typealias MetalPresentation=CityStageDrawablePresentation

    private func requireNoPendingMetal()throws {
        if let pending=pendingMetal {
            guard pending.releaseIfTerminal() else{throw CityStageError.gpuBusy}
            pendingMetal=nil
            #if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
            if let exact=pending.terminal{x33ObserveUploadTerminal(exact)}
            #endif
        }
    }
    private func submissionIdentity(_ owner:VehicleMetalOwners,tick:Int,viewID:UUID?,drawable:Bool,materialID:UUID?=nil)->CityStageCommandIdentity {
        .init(id:UUID(),stageID:stageID,ownerID:owner.identity,frameEpoch:epoch,tick:tick,viewID:viewID,presentationRequested:drawable,materialID:materialID)
    }
    /// Phase one: synchronously retire controls, scene/camera and physics.
    /// Phase two: async MainActor notification only after the exact real
    /// outstanding command reaches terminal and retained GPU owners release.
    /// Even no-flight / already-completed notification is asynchronous.
    /// The caller must wait for this receipt before replacing its layer or
    /// allocating another stage's actual GPU owners. Existing offscreen-only
    /// retire() remains a compatibility path without observer delivery.
    @discardableResult func beginRetire(onDrained:@escaping @MainActor @Sendable (MetalDrainReceipt)->Void)throws->UUID {
        let id=UUID(),closing=epoch,old=pendingMetal,owner=stageID
        try retire()
        if let old{old.whenDrained(id:id,closingEpoch:closing,onDrained:onDrained)}
        else{let receipt=MetalDrainReceipt(id:id,stageID:owner,closingEpoch:closing,terminal:nil);Task { @MainActor in onDrained(receipt) }}
        return id
    }
    /// Already fully admitted command only. This is the single private
    /// terminal tracking/commit point shared by fixed, Chase and drawable.
    private func commitMetal(_ command:MTLCommandBuffer,owner:VehicleMetalOwners,identity:CityStageCommandIdentity,
         retention:FlightRetention = .none,drawable:CAMetalDrawable?=nil,completion:@escaping @Sendable (MetalCompletion)->Void,
         presented:(@Sendable (MetalPresentation)->Void)?=nil) {
        let flight=MetalFlight(identity:identity,command:command,owners:owner,retention:retention)
        flight.attachCompletion(completion)
        pendingMetal=flight
        if let drawable {
            #if !targetEnvironment(simulator)
            if let presented {
                let expected=ObjectIdentifier(drawable)
                drawable.addPresentedHandler{actual in
                    // Actual display time only; command completion does not
                    // prove presentation, and no caller sees this drawable.
                    let time=actual.presentedTime
                    guard ObjectIdentifier(actual)==expected,time.isFinite,time>0 else{return}
                    presented(.init(identity:identity,presentedTime:time))
                }
            }
            #else
            // The Simulator SDK has no drawable presentation observer.
            // Request actual presentation and retain real GPU completion,
            // but never manufacture a shown receipt or timestamp. The
            // strict device-display evidence gate remains unavailable here.
            _ = presented
            #endif
            command.present(drawable)
            #if HIGHWAY_CITY_STAGE_METAL_TEST && HIGHWAY_CITY_CHASE_VIEW
            actualPresentationRequestsForTest+=1
            #endif
        }
        command.commit()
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
            let installed=LegacyVehicleMetalOwners(identity:UUID(),queue:queue,scene:scenery,vehicle:car,drawableLayer:nil)
            vehicleMetal = .legacy(installed);return installed.identity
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
            guard case .legacy(let installed)?=vehicleMetal else{throw CityStageError.unavailableOwner}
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
            let key=submissionIdentity(.legacy(installed),tick:car.tick,viewID:nil,drawable:false)
            let receipt=MetalSubmission(commandIdentity:key,scene:scenery,vehicle:car)
            commitMetal(command,owner:.legacy(installed),identity:key,completion:completion);return receipt
        }
    }
    #if HIGHWAY_CITY_CHASE_VIEW
    /// Copy only immutable source receipts into the returned observation.
    /// NativeCityCompositeMetal.Receipt retains its actual encoder for
    /// identity checking; THAT receipt must never escape the stage's pass.
    struct ChaseMetalSubmission {
        let commandIdentity:CityStageCommandIdentity
        let viewID:UUID
        var id:UUID {commandIdentity.id}
        var ownerID:UUID {commandIdentity.ownerID}
        var tick:Int {commandIdentity.tick}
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
        textureFolder:URL,baseURL:URL,sidecarURL:URL,drawableLayer:CAMetalLayer?=nil)throws->UUID? {
        try installChaseMetalTransaction(frame,authority:.legacy(sourceUniform),width:width,height:height,device:device,queue:queue,groundLibrary:groundLibrary,palmLibrary:palmLibrary,vehicleLibrary:vehicleLibrary,textureFolder:textureFolder,baseURL:baseURL,sidecarURL:sidecarURL,drawableLayer:drawableLayer)
    }
    func installLiveChaseMetal(_ frame:CityStageLiveChaseFrame,device:MTLDevice,queue:MTLCommandQueue,groundLibrary:MTLLibrary,palmLibrary:MTLLibrary,vehicleLibrary:MTLLibrary,
        textureFolder:URL,baseURL:URL,sidecarURL:URL,drawableLayer:CAMetalLayer?=nil)throws->UUID? {
        try installChaseMetalTransaction(frame.chase,authority:.live(frame.material.source),width:frame.width,height:frame.height,device:device,queue:queue,groundLibrary:groundLibrary,palmLibrary:palmLibrary,vehicleLibrary:vehicleLibrary,textureFolder:textureFolder,baseURL:baseURL,sidecarURL:sidecarURL,drawableLayer:drawableLayer)
    }
    private func installChaseMetalTransaction(_ frame:CityStageChaseFrame,authority:ChaseMaterialAuthority,width:Int,height:Int,
        device:MTLDevice,queue:MTLCommandQueue,groundLibrary:MTLLibrary,palmLibrary:MTLLibrary,vehicleLibrary:MTLLibrary,
        textureFolder:URL,baseURL:URL,sidecarURL:URL,drawableLayer:CAMetalLayer?)throws->UUID? {
        try withBoundChaseScene(frame,authority:authority,width:width,height:height){paired,view,scene,ground,owner,uniform in
            guard vehicleMetal==nil else{throw CityStageError.metalAlreadyInstalled}
            try requireNoPendingMetal()
            guard queue.device === device,groundLibrary.device === device,palmLibrary.device === device,vehicleLibrary.device === device,
                  device.supportsTextureSampleCount(1) else{throw CityVehicleDrawError.invalidPass}
            // Install-time ownership of a single actual presentation layer.
            // Same-layer resizing is allowed on a fresh qualified view; a
            // different layer requires owner retirement and real drain.
            if let layer=drawableLayer {
                guard layer.device === device,layer.pixelFormat == .bgra8Unorm_srgb,layer.allowsNextDrawableTimeout,
                      layer.drawableSize.width==CGFloat(width),layer.drawableSize.height==CGFloat(height) else{throw CityVehicleDrawError.invalidPass}
            }
            guard try CityVehicleDrawAdmission.withAcceptedChase(binding:owner,shared:paired.shared,view:view,width:width,height:height,{draw in
                try Self.checkChaseView(scene,draw,view);return true
            })==true else{throw CityStageError.staleSubmission}
            let textures=try CityStockTerrainTextures.load(ground,folder:textureFolder)
            _=try textures.verifiedFields(for:ground)
            guard let car=try NativeCityVehicleDraw(device:device,library:vehicleLibrary,baseURL:baseURL,sidecarURL:sidecarURL,binding:owner,frame:view.cameraFrame.pose),
                  let scenery=try NativeCityCompositeMetal(device:device,queue:queue,groundLibrary:groundLibrary,palmLibrary:palmLibrary,
                    textures:textures,shared:paired.shared,view:view,sourceUniform:uniform,width:width,height:height) else{throw CityStageError.staleSubmission}
            let installed=LegacyVehicleMetalOwners(identity:UUID(),queue:queue,scene:scenery,vehicle:car,drawableLayer:drawableLayer)
            vehicleMetal = .legacy(installed);return installed.identity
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
        try submitChaseTransaction(frame,authority:.legacy(sourceUniform),width:width,height:height,completion:completion,presented:nil){_ in
            .init(descriptor:descriptor,drawable:nil,layer:nil)
        }
    }
    /// Real offscreen live qualification, using the same stage-authenticated
    /// material and exact actual encoder; no caller raw state or extra sample.
    func submitLiveChaseMetal(_ frame:CityStageLiveChaseFrame,descriptor:MTLRenderPassDescriptor,completion:@escaping @Sendable (MetalCompletion)->Void)throws->ChaseMetalSubmission? {
        try submitChaseTransaction(frame.chase,authority:.live(frame.material.source),width:frame.width,height:frame.height,completion:completion,presented:nil){_ in
            .init(descriptor:descriptor,drawable:nil,layer:nil)
        }
    }
    private struct ChaseTarget {
        let descriptor:MTLRenderPassDescriptor
        let drawable:CAMetalDrawable?
        let layer:CAMetalLayer?
    }
    /// Real runnable-stage drawable submission. The stage privately calls
    /// CAMetalLayer.nextDrawable exactly once after current authenticated
    /// frame/material/resource, extent/device and one-flight admission.
    /// This Apple API itself may block until its configured timeout; do not
    /// poll/retry or wait for command completion on the main actor. No paused,
    /// stale, foreign or retired frame can acquire, present or commit.
    func submitChaseDrawable(_ frame:CityStageChaseFrame,sourceUniform:[[Float]],layer:CAMetalLayer,depthTexture:MTLTexture,
        completion:@escaping @Sendable (MetalCompletion)->Void,presented:(@Sendable (MetalPresentation)->Void)?=nil)throws->ChaseMetalSubmission? {
        try submitChaseDrawableTransaction(frame,authority:.legacy(sourceUniform),layer:layer,depthTexture:depthTexture,completion:completion,presented:presented)
    }
    func submitLiveChaseDrawable(_ frame:CityStageLiveChaseFrame,layer:CAMetalLayer,depthTexture:MTLTexture,
        completion:@escaping @Sendable (MetalCompletion)->Void,presented:(@Sendable (MetalPresentation)->Void)?=nil)throws->ChaseMetalSubmission? {
        try submitChaseDrawableTransaction(frame.chase,authority:.live(frame.material.source),layer:layer,depthTexture:depthTexture,completion:completion,presented:presented)
    }
    private func submitChaseDrawableTransaction(_ frame:CityStageChaseFrame,authority:ChaseMaterialAuthority,layer:CAMetalLayer,depthTexture:MTLTexture,
        completion:@escaping @Sendable (MetalCompletion)->Void,presented:(@Sendable (MetalPresentation)->Void)?)throws->ChaseMetalSubmission? {
        guard phase == .running else{return nil}
        let width=frame.width,height=frame.height
        return try submitChaseTransaction(frame,authority:authority,width:width,height:height,completion:completion,presented:presented){installed in
            let device=installed.queue.device
            guard self.phase == .running,installed.drawableLayer === layer,layer.device === device,layer.pixelFormat == .bgra8Unorm_srgb,layer.allowsNextDrawableTimeout,
                  layer.drawableSize.width==CGFloat(width),layer.drawableSize.height==CGFloat(height),
                  depthTexture.device === device,depthTexture.textureType == .type2D,depthTexture.pixelFormat == .depth32Float,
                  depthTexture.sampleCount==1,depthTexture.width==width,depthTexture.height==height,depthTexture.usage.contains(.renderTarget) else{throw CityVehicleDrawError.invalidPass}
            #if HIGHWAY_CITY_STAGE_METAL_TEST
            self.actualDrawableAcquisitionsForTest+=1
            #endif
            guard let drawable=layer.nextDrawable()else{throw CityStageError.drawableUnavailable}
            let texture=drawable.texture
            guard drawable.layer === layer,texture.device === device,texture.textureType == .type2D,
                  texture.pixelFormat == .bgra8Unorm_srgb,texture.sampleCount==1,texture.width==width,texture.height==height,
                  texture.usage.contains(.renderTarget) else{throw CityVehicleDrawError.invalidPass}
            let descriptor=MTLRenderPassDescriptor()
            descriptor.colorAttachments[0].texture=texture;descriptor.colorAttachments[0].loadAction = .clear;descriptor.colorAttachments[0].storeAction = .store
            descriptor.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:1)
            descriptor.depthAttachment.texture=depthTexture;descriptor.depthAttachment.loadAction = .clear;descriptor.depthAttachment.clearDepth=1;descriptor.depthAttachment.storeAction = .dontCare
            guard descriptor.colorAttachments[0].texture === drawable.texture,descriptor.depthAttachment.texture === depthTexture else{throw CityVehicleDrawError.invalidPass}
            return .init(descriptor:descriptor,drawable:drawable,layer:layer)
        }
    }
    private func submitChaseTransaction(_ frame:CityStageChaseFrame,authority:ChaseMaterialAuthority,width:Int,height:Int,
        completion:@escaping @Sendable (MetalCompletion)->Void,presented:(@Sendable (MetalPresentation)->Void)?,
        target:(LegacyVehicleMetalOwners)throws->ChaseTarget)throws->ChaseMetalSubmission? {
        try withBoundChaseScene(frame,authority:authority,width:width,height:height){paired,view,scene,_,owner,uniform in
            guard case .legacy(let installed)?=vehicleMetal else{throw CityStageError.unavailableOwner}
            try requireNoPendingMetal()
            // Authenticate the actual current vehicle draw plan as well as
            // scenery before a potentially blocking Apple drawable request.
            guard try CityVehicleDrawAdmission.withAcceptedChase(binding:owner,shared:paired.shared,view:view,width:width,height:height,{draw in
                try Self.checkChaseView(scene,draw,view);return true
            })==true else{throw CityStageError.staleSubmission}
            // Exactly one target acquisition, after current actual scene,
            // car and material preflight and busy gate, before encoding.
            let destination=try target(installed)
            guard let command=installed.queue.makeCommandBuffer()else{throw CityVehicleDrawError.gpu}
            guard let encoded=try installed.vehicle.encodeChase(command:command,descriptor:destination.descriptor,shared:paired.shared,view:view,width:width,height:height,sceneOpaque:{encoder,accepted in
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
            if let drawable=destination.drawable {
                // Verify the exact privately acquired texture/layer again at
                // the final accepted epoch. No separately presented target.
                guard phase == .running,let layer=destination.layer,installed.drawableLayer === layer,drawable.layer === layer,
                      layer.device === installed.queue.device,layer.pixelFormat == .bgra8Unorm_srgb,
                      layer.drawableSize.width==CGFloat(width),layer.drawableSize.height==CGFloat(height),
                      destination.descriptor.colorAttachments[0].texture === drawable.texture,
                      drawable.texture.width==width,drawable.texture.height==height else{throw CityVehicleDrawError.invalidPass}
            }
            // The exact current stage-owned material is authenticated again
            // after joint scene/car encoding. No external raw uniform, no
            // second sample or clock advancement at submit/present/commit.
            if case .live=authority {
                guard let current=try resolveChaseMaterial(authority,paired:paired,joined:view),current.vectors==uniform.vectors else{throw CityStageError.staleSubmission}
            }
            let key=submissionIdentity(.legacy(installed),tick:car.tick,viewID:view.id,drawable:destination.drawable != nil,materialID:authority.materialID)
            let receipt=ChaseMetalSubmission(commandIdentity:key,viewID:view.id,sceneIdentity:scenery.identity,
                                            terrain:scenery.terrain,palms:scenery.palms,physicalPalmIDs:scenery.physicalPalmIDs,vehicle:car)
            // Presentation and commit are exclusively inside this stage and
            // only after the full actual scene/car/encoder/epoch receipt.
            commitMetal(command,owner:.legacy(installed),identity:key,drawable:destination.drawable,completion:completion,presented:presented);return receipt
        }
    }
    #endif
    #if HIGHWAY_CITY_STAGE_METAL_TEST && HIGHWAY_CITY_CHASE_VIEW
    /// Dedicated actual offscreen negative control, using the SAME installed
    /// scenery resources and same admitted perspective; absent car only.
    /// No normal application flag or alternate production submission path.
    func sceneryOnlyChaseForMetalTest(_ frame:CityStageChaseFrame,sourceUniform:[[Float]],width:Int,height:Int,
        descriptor:MTLRenderPassDescriptor,completion:@escaping @Sendable (Bool)->Void)throws->Bool? {
        try withBoundChaseScene(frame,authority:.legacy(sourceUniform),width:width,height:height){paired,view,scene,_,_,uniform in
            guard case .legacy(let installed)?=vehicleMetal else{throw CityStageError.unavailableOwner}
            try requireNoPendingMetal()
            guard let command=installed.queue.makeCommandBuffer(),let encoder=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityVehicleDrawError.gpu}
            let receipt:NativeCityCompositeMetal.Receipt?
            do{receipt=try installed.scene.encodeChase(encoder,shared:paired.shared,view:view,sourceUniform:uniform,width:width,height:height)}
            catch{encoder.endEncoding();throw error}
            guard let receipt,receipt.matchesChase(view.id,encoder:encoder),receipt.identity==scene.resource else{encoder.endEncoding();throw CityStageError.staleSubmission}
            encoder.endEncoding()
            let key=submissionIdentity(.legacy(installed),tick:frame.readout.snapshot.ticks,viewID:view.id,drawable:false)
            commitMetal(command,owner:.legacy(installed),identity:key,completion:{completion($0.completed)});return true
        }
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
            guard case .legacy(let installed)?=vehicleMetal else{throw CityStageError.unavailableOwner}
            try requireNoPendingMetal()
            guard let command=installed.queue.makeCommandBuffer(),let encoder=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityVehicleDrawError.gpu}
            let scene:NativeCityCompositeMetal.Receipt?
            do{scene=try installed.scene.encode(encoder,replay:replay,plan:plan,sourceUniform:sourceUniform,width:width,height:height)}
            catch{encoder.endEncoding();throw error}
            encoder.endEncoding()
            guard scene != nil else{throw CityStageError.staleSubmission}
            let key=submissionIdentity(.legacy(installed),tick:frame.readout.snapshot.ticks,viewID:nil,drawable:false)
            commitMetal(command,owner:.legacy(installed),identity:key,completion:{completion($0.completed)});return true
        }
    }
    #endif
    #endif
}

// BEGIN PROPOSED X31 SAME-FILE Stage capability extension.
// Deliberately .txt here: existing Stage and app target are untouched.
// make-stage-overlay.py appends this to a verified temporary Stage copy.

/// These constructors remain fileprivate in the Stage's source file, not
/// the consumer. Neither a copied host snapshot nor an arbitrary caller's
/// UUID/GL matrix can manufacture a production camera receipt.
@MainActor final class CityStageComposedReadPermit {
    let stageID,bindingID:UUID
    let physicalOwner:ObjectIdentifier
    let lease:CityTileLease
    private let current:(CityStageComposedStamp)->Bool
    private let pausedRead:()->Bool
    fileprivate init(stageID:UUID,bindingID:UUID,physicalOwner:ObjectIdentifier,lease:CityTileLease,
                     current:@escaping(CityStageComposedStamp)->Bool,pausedRead:@escaping()->Bool){
        self.stageID=stageID;self.bindingID=bindingID;self.physicalOwner=physicalOwner;self.lease=lease;self.current=current;self.pausedRead=pausedRead
    }
    func accepts(_ value:CityStageComposedStamp)->Bool {current(value)}
    func acceptsPausedRead()->Bool {pausedRead()}
}
struct CityStageComposedCameraReceipt<Look> {
    let stamp:CityStageComposedStamp
    let input:CityStageComposedInput
    let look:Look
    fileprivate init(stamp:CityStageComposedStamp,input:CityStageComposedInput,look:Look){
        self.stamp=stamp;self.input=input;self.look=look
    }
}

extension CityPracticeStage {
    /// This is a private-resource factory on the SAME existing Stage. It
    /// does not expose a raw session or a mutable physical lease capability.
    func openComposedSourceBinding<Look>(resource:CityComposedVisualResources,terrainCache:CityTerrainVisualSelectionCache,
                      acceptsLook:@escaping(Look)->Bool)throws->CityStageComposedSourceBinding<Look>? {
        guard !acceptingFrame,phase == .running,let recovery=recoveryResources,recovery.npcGround==nil,
              run != nil,!session.paused else{return nil}
        #if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
        guard x33ViewOwners==nil || x33OpeningBinding else{return nil}
        #endif
        let id=UUID(),owner=ObjectIdentifier(session),lease=session.lease
        let permit=CityStageComposedReadPermit(stageID:stageID,bindingID:id,physicalOwner:owner,lease:lease,
            current:{[weak self] value in
                guard let self else{return false}
                return self.composedBindingID==id && self.composedLatestID==value.receiptID &&
                    self.stageID==value.stageID && id==value.bindingID && self.epoch==value.epoch &&
                    self.composedPhaseCurrent &&
                    ObjectIdentifier(self.session)==owner && owner==value.physicalOwner &&
                    self.session.lease==lease && self.session.snapshot==value.snapshot
            },pausedRead:{[weak self] in
                guard let self else{return false}
                return self.composedBindingID==id && self.garageSourceCurrent
            })
        let catalogue=try CityStreetVisualCatalogue(archive:recovery.archive)
        let candidate=try CityStageComposedSourceBinding(session:session,lease:lease,registry:recovery.registry,
                resource:resource,catalogue:catalogue,terrainCache:terrainCache,authority:permit,acceptsLook:acceptsLook)
        // No replacement until the new candidate is fully validated.
        retireComposedBinding()
        composedBindingID=id
        composedInvalidate={candidate.invalidate()}
        composedRetire={candidate.retire()}
        return candidate
    }
    /// Stage-owned synchronous read guard. This is the intended composition
    /// entry, not a way to present or to acquire mutable scene ownership.
    /// No foreground callback can pause/restart/step the Stage in this
    /// closure; any independent appearance or source invalidation also
    /// revokes the returned value on the postcondition check.
    func resolveComposedSource<Look>(binding:CityStageComposedSourceBinding<Look>,
                receipt:CityStageComposedCameraReceipt<Look>)throws->CityStageComposedSourceBinding<Look>.Frame?{
        guard !acceptingFrame,composedPhaseCurrent,binding.bindingID==composedBindingID else{return nil}
        acceptingFrame=true;defer{acceptingFrame=false}
        return try binding.resolve(receipt)
    }
    func withAcceptedComposedSource<Look,T>(binding:CityStageComposedSourceBinding<Look>,
            frame:CityStageComposedSourceBinding<Look>.Frame,
            _ prepare:(CityStageComposedSourceBinding<Look>.Frame)throws->T)throws->T?{
        guard !acceptingFrame,composedPhaseCurrent,binding.bindingID==composedBindingID else{return nil}
        acceptingFrame=true;defer{acceptingFrame=false}
        guard binding.current(frame)else{return nil}
        let result=try prepare(frame)
        return binding.current(frame) ? result:nil
    }
    private func retireComposedBinding(){
        composedLatestID=nil;composedBindingID=nil;composedInvalidate=nil
        let retire=composedRetire;composedRetire=nil;retire?()
    }
    private func revokeComposedFrame(){
        composedLatestID=nil;composedInvalidate?()
    }
    private func issueComposed<Look>(binding:CityStageComposedSourceBinding<Look>,input:CityStageComposedInput,
                        viewID:UUID,materialID:UUID,look:Look)->CityStageComposedCameraReceipt<Look>?{
        guard composedPhaseCurrent,recoveryResources != nil,recoveryResources?.npcGround==nil,
              binding.bindingID==composedBindingID else{return nil}
        // Even a malformed new current source observation must not resurrect
        // the earlier valid frame. No external acceptance callback here.
        composedLatestID=nil
        let s=session.snapshot,p=s.pose.body,t=input.terrain
        guard t.tick==s.ticks,t.x==p.x,t.z==p.z else{return nil}
        let id=UUID()
        let stamp=CityStageComposedStamp(stageID:stageID,bindingID:binding.bindingID,epoch:epoch,receiptID:id,
            viewID:viewID,materialID:materialID,physicalOwner:ObjectIdentifier(session),snapshot:s)
        composedLatestID=id
        return .init(stamp:stamp,input:input,look:look)
    }

    #if HIGHWAY_CITY_CHASE_VIEW
    /// Only actual already-minted Stage live Chase+material authority. The
    /// current advanced Stage's existing withBoundChaseScene deliberately
    /// refuses all such frames, so this is a future seam, not activation.
    func composedLiveSource<Look>(binding:CityStageComposedSourceBinding<Look>,frame:CityStageLiveChaseFrame,
                                  look:Look)throws->CityStageComposedCameraReceipt<Look>?{
        guard recoveryResources != nil,phase == .running,binding.bindingID==composedBindingID else{return nil}
        let result:CityStageComposedCameraReceipt<Look>??=try withBoundChaseScene(frame.chase,authority:.live(frame.material.source),
                width:frame.width,height:frame.height){_,joined,_,_,_,uniform in
            guard frame.chase.stageFrame.reducedMotion,frame.material.source.viewID==joined.id,
                  frame.material.source.tick==self.session.snapshot.ticks,
                  uniform.vectors[13].x==Float(292.0+172.0*0.08) else{return nil}
            // Existing camera clip is Metal range. Build original GL clip
            // from its exact Double projection and view, no new camera or pose
            // sample. This scope stays stock Eco quiet reduced-motion only.
            let view=joined.cameraFrame.view
            let projection=view.projection.map{SIMD4($0.x,$0.y,2*$0.z-$0.w,$0.w)}
            let clip=view.view.map{projection[0]*$0.x+projection[1]*$0.y+projection[2]*$0.z+projection[3]*$0.w}
            let planes:[[Double]]=[(0,-1.0),(0,1.0),(1,1.0),(1,-1.0),(2,-1.0),(2,1.0)].map{axis,sign in
                let raw=clip.map{$0.w+sign*$0[axis]},r=1/sqrt(raw[0]*raw[0]+raw[1]*raw[1]+raw[2]*raw[2])
                return raw.map{$0*r}
            }
            let s=self.session.snapshot,p=s.pose.body,eye=view.eye
            let terrain=CityTerrainVisualInput(x:p.x,z:p.z,eye:[eye.x,eye.y,eye.z],planes:planes,
                reach:292.0+172.0*0.08,width:joined.width,height:joined.height,tick:s.ticks)
            let input=CityStageComposedInput(terrain:terrain,glClipColumns:clip,material:uniform,eco:true,reduced:true,quiet:true)
            return self.issueComposed(binding:binding,input:input,viewID:joined.id,materialID:frame.material.id,look:look)
        }
        return result ?? nil
    }
    #endif

    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Independent controlled host path: there is no actual renderer in
    // these tests, so supply a fresh standalone immutable source cache.
    // The prospective live entry requires the renderer's real cache above.
    func openComposedSourceBinding<Look>(resource:CityComposedVisualResources,
                      acceptsLook:@escaping(Look)->Bool)throws->CityStageComposedSourceBinding<Look>?{
        try openComposedSourceBinding(resource:resource,
            terrainCache:CityTerrainVisualSelectionCache(resource.terrain.selection),acceptsLook:acceptsLook)
    }
    /// Test-only controlled camera/material witness, not actual Stage Chase.
    /// No arbitrary source state or session can be supplied. The independent
    /// host fixture must prove these exact source values; absent in shipping
    /// compilation and unable to produce a real drawable or render command.
    func controlledComposedSourceForHost<Look>(binding:CityStageComposedSourceBinding<Look>,run request:CityStageRun,
        input:CityStageComposedInput,viewID:UUID,materialID:UUID,look:Look)->CityStageComposedCameraReceipt<Look>?{
        guard live(request) else{return nil}
        return issueComposed(binding:binding,input:input,viewID:viewID,materialID:materialID,look:look)
    }
    #endif
}
// END PROPOSED X31 SAME-FILE Stage capability extension.
// X33 prospective same-file source seam. Deliberately absent from the app.
#if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
struct CityStageAdvancedQualificationFrame {
    fileprivate let owner:UUID,run:CityStageRun?
    fileprivate let garage:CityPausedGarageScope?
    fileprivate let material:CityAdvancedClearMaterialFrame
    fileprivate let candidate:CityAdvancedViewAdmission.Candidate
    var stamp:CityStageComposedStamp {candidate.stamp}
    var camera:CityAdvancedChaseFrame {material.camera}
    var sourceClock:Double {material.sourceClock}
    var look:ZxcAppearanceSelectionOwner.Snapshot {material.look}
    var productionAvailable:Bool {false}
}
extension CityPracticeStage {
    @MainActor private final class AdvancedViewOwners {
        let id=UUID()
        let resources:CityComposedVisualResources
        let appearance:ZxcAppearanceSelectionOwner
        let pose:CityAdvancedVehiclePoseBinding
        let camera:CityAdvancedChaseCamera
        let material:CityAdvancedClearMaterialOwner
        var poseRun:CityAdvancedVehiclePoseBinding.Run?
        var binding:CityAdvancedViewAdmission.Binding?
        var admission:CityAdvancedViewAdmission?
        var sampled=false
        var lastAttemptedReceipt:UUID?
        init(resources:CityComposedVisualResources,appearance:ZxcAppearanceSelectionOwner,
             pose:CityAdvancedVehiclePoseBinding,world:CityAdvancedChaseWorld){
            self.resources=resources;self.appearance=appearance;self.pose=pose
            camera=CityAdvancedChaseCamera(binding:pose,world:world)
            material=CityAdvancedClearMaterialOwner(camera:camera,appearance:appearance)
        }
        func invalidate()throws {
            admission?.invalidate();poseRun=nil
            try material.invalidateFrame();try camera.invalidateFrame();try pose.invalidate()
        }
        func retire(){
            admission?.retire();admission=nil;binding?.retire();binding=nil;poseRun=nil
            try? material.retire();try? camera.retire();try? pose.retire()
            // Deliberately do not retire/reset independent effective appearance.
        }
    }
    private func x33InvalidateView(){
        if let source=x33ViewOwners{do{try source.invalidate()}catch{x33DropView()}}
    }
    private func x33DropView(){
        let old=x33ViewOwners;x33ViewOwners=nil;x33ViewBlocked=true
        old?.retire();retireComposedBinding()
        // Never retire the physically submitted flight here.
    }
    private func x33OpenView(run request:CityStageRun,resources:CityComposedVisualResources,obstacles:Data,
             appearance:ZxcAppearanceSelectionOwner)throws->AdvancedViewOwners? {
        guard live(request),recoveryResources != nil,recoveryResources?.npcGround==nil,vehiclePose==nil,!x33ViewBlocked,x33ViewOwners==nil,
              composedBindingID==nil else{return nil}
        #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL
        guard vehicleMetal==nil else{throw CityStageError.metalAlreadyInstalled}
        try requireNoPendingMetal()
        #endif
        // The Stage's private session and lease are the sole physical owner.
        // The world loader only seals read-only visual/obstacle data.
        let world=try CityAdvancedChaseWorld.load(terrain:resources.terrain,obstacleBytes:obstacles)
        let pose=try CityAdvancedVehiclePoseBinding(session:session,lease:session.lease)
        let source=AdvancedViewOwners(resources:resources,appearance:appearance,pose:pose,world:world)
        x33ViewOwners=source;return source
    }
    private func x33BindView(_ source:AdvancedViewOwners,cache:CityTerrainVisualSelectionCache)throws->Bool {
        guard source===x33ViewOwners,source.binding==nil,source.admission==nil else{return false}
        x33OpeningBinding=true;defer{x33OpeningBinding=false}
        guard let binding=try openComposedSourceBinding(resource:source.resources,terrainCache:cache,
                  acceptsLook:source.material.acceptsLook)else{return false}
        source.binding=binding
        source.admission=CityAdvancedViewAdmission(stage:self,binding:binding,materialOwner:source.material)
        return true
    }
    private func x33VisualScope(_ request:CityStageRun?,garage:CityPausedGarageScope?)->Bool {
        if let request,garage==nil{return live(request)}
        guard request==nil,let garage,pausedGarage==garage,garageSourceCurrent,!acceptingFrame else{return false}
        return true
    }
    private func x33SampleMaterial(_ source:AdvancedViewOwners,run request:CityStageRun?,garage:CityPausedGarageScope?=nil,
             yaw:Double?=nil,dt:Double,
             width:Int,height:Int)throws->CityAdvancedClearMaterialFrame? {
        guard x33VisualScope(request,garage:garage),source===x33ViewOwners,(garage==nil ? yaw==nil : dt==0 && yaw != nil) else{return nil}
        // Even a same-clock new attempt supersedes an unsubmitted prior frame.
        source.admission?.invalidate();revokeComposedFrame()
        acceptingFrame=true;defer{acceptingFrame=false}
        if source.poseRun==nil{source.poseRun=try source.pose.begin()}
        guard let poseRun=source.poseRun else{return nil}
        // First actual source interval starts at zero; don't widen/clamp time.
        let first = !source.sampled
        guard !first || dt==0 else{return nil}
        do {
            guard let camera=try source.camera.sample(displaySeconds:dt,resetView:first,width:width,height:height,
                reach:292.0+172.0*0.08,mode:.stockReducedNoOptics,poseRun:poseRun,garageYaw:yaw,
                pose:{d,r in try source.pose.sample(run:poseRun,displaySeconds:d,resetView:r)}) else{
                x33DropView();return nil
            }
            source.sampled=true
            return try source.material.sample(camera)
        }catch CityAdvancedClearMaterialError.unsupportedLook {return nil}
        catch CityAdvancedClearMaterialError.unsupportedMaterial {return nil}
        catch {
            // Camera failure may break source continuity. The material owner
            // rejects a resumed new stream; neither silently reset its clock
            // nor recreate a pose/camera in this same physics owner.
            x33DropView();throw error
        }
    }
    private func x33JoinMaterial(_ source:AdvancedViewOwners,run request:CityStageRun?,garage:CityPausedGarageScope?=nil,
                       material receipt:CityAdvancedClearMaterialFrame)throws->CityStageAdvancedQualificationFrame? {
        guard x33VisualScope(request,garage:garage),source===x33ViewOwners,let binding=source.binding,let admission=source.admission,
              binding.bindingID==composedBindingID else{return nil}
        // This is the actual Stage mint, not X31's controlled host mint.
        // Check the actual typed material/camera/pose authority while the
        // same Stage's existing mutation guard is held. No caller matrices.
        let stamp:CityStageComposedCameraReceipt<ZxcAppearanceSelectionOwner.Snapshot>?
        do {
            acceptingFrame=true;defer{acceptingFrame=false}
            let read=try source.material.withAccepted(receipt){ accepted in
                guard accepted.camera.pose.physicalOwner==ObjectIdentifier(self.session),
                      accepted.camera.pose.pose.snapshot==self.session.snapshot else{return nil as CityStageComposedCameraReceipt<ZxcAppearanceSelectionOwner.Snapshot>?}
                let input=CityStageComposedInput(terrain:accepted.camera.terrainInput,glClipColumns:accepted.camera.view.glClip,
                    material:accepted.uniform,eco:true,reduced:true,quiet:true)
                return self.issueComposed(binding:binding,input:input,viewID:accepted.camera.id,materialID:accepted.id,look:accepted.look)
            }
            stamp=read ?? nil
        }
        guard let stamp,let frame=try resolveComposedSource(binding:binding,receipt:stamp),
              let candidate=try admission.prepare(frame:frame,material:receipt),x33VisualScope(request,garage:garage),source===x33ViewOwners else{return nil}
        return .init(owner:source.id,run:request,garage:garage,material:receipt,candidate:candidate)
    }
    /// Genuine same-private-session receipt; no mutable owner or command
    /// escapes. Never grants production access to the unqualified lane.
    func advancedQualificationFrame(run request:CityStageRun,dt:Double,width:Int,height:Int)throws->CityStageAdvancedQualificationFrame? {
        guard live(request),let source=x33ViewOwners,source.admission != nil else{return nil}
        guard let material=try x33SampleMaterial(source,run:request,dt:dt,width:width,height:height)else{return nil}
        return try x33JoinMaterial(source,run:request,material:material)
    }
    /// A known busy/no-target interval still consumes the actual source
    /// pose, camera and material display clock, including real Recover
    /// continuity. It explicitly revokes any older unsubmitted candidate.
    /// No Stage camera stamp, composed binder/terrain/traffic/street receipt
    /// or drawable is requested. Bool is source material acceptance only;
    /// unsupported look/material can consume an interval yet return false.
    /// The caller chooses exactly ONE of this or advancedQualificationFrame
    /// per actual display interval. A later ready interval must take a new
    /// real sample, never reuse the dropped material as a render candidate.
    func observeAdvancedInterval(run request:CityStageRun,dt:Double,width:Int,height:Int)throws->Bool {
        guard live(request),let source=x33ViewOwners,source.admission != nil else{return false}
        return try x33SampleMaterial(source,run:request,dt:dt,width:width,height:height) != nil
    }
    private func x33CurrentView(_ frame:CityStageAdvancedQualificationFrame,source:AdvancedViewOwners)->Bool {
        guard x33VisualScope(frame.run,garage:frame.garage),source===x33ViewOwners,frame.owner==source.id,frame.stamp.stageID==stageID,
              frame.stamp.epoch==epoch,frame.stamp.physicalOwner==ObjectIdentifier(session),frame.stamp.snapshot==session.snapshot,
              let binding=source.binding,binding.bindingID==composedBindingID,binding.current(frame.candidate.frame),
              (try? source.material.withAccepted(frame.material,{_ in true}))==true else{return false}
        return true
    }
    // Underlying material remains current after a one-shot admission has
    // been consumed. Keep a Stage-local attempt gate before any target
    // acquisition. A failed private target/encoder still consumes this
    // Stage attempt, never permits a second drawable from the same stamp.
    private func x33CanAttempt(_ frame:CityStageAdvancedQualificationFrame,source:AdvancedViewOwners)->Bool {
        x33CurrentView(frame,source:source) && source.lastAttemptedReceipt != frame.stamp.receiptID
    }
    private func x33ClaimAttempt(_ frame:CityStageAdvancedQualificationFrame,source:AdvancedViewOwners)->Bool {
        guard x33CanAttempt(frame,source:source)else{return false}
        source.lastAttemptedReceipt=frame.stamp.receiptID;return true
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Host uses one explicit cache as no GPU renderer exists. This path
    // can never make a GPU receipt or authorize a drawable.
    func openAdvancedQualificationForHost(run request:CityStageRun,resources:CityComposedVisualResources,obstacles:Data,
               appearance:ZxcAppearanceSelectionOwner,cache:CityTerrainVisualSelectionCache)throws->Bool {
        guard let source=try x33OpenView(run:request,resources:resources,obstacles:obstacles,appearance:appearance)else{return false}
        do{guard try x33BindView(source,cache:cache)else{x33DropView();return false}}
        catch{x33DropView();throw error}
        return true
    }
    func withAdvancedQualificationForHost<T>(_ frame:CityStageAdvancedQualificationFrame,
                  _ read:(CityAdvancedViewAdmission.Binding,CityAdvancedViewAdmission.Candidate)throws->T)throws->T? {
        guard let source=x33ViewOwners,x33ClaimAttempt(frame,source:source),let admission=source.admission else{return nil}
        return try admission.withAccepted(frame.candidate){binding,accepted,current in
            guard current() else{throw CityStageError.staleSubmission}
            let result=try read(binding,accepted)
            guard current() else{throw CityStageError.staleSubmission}
            return result
        }
    }
    func x33CanAttemptForHost(_ frame:CityStageAdvancedQualificationFrame)->Bool{
        guard let source=x33ViewOwners else{return false};return x33CanAttempt(frame,source:source)
    }
    var x33ViewIdentityForHost:UUID?{x33ViewOwners?.id}
    var x33BlockedForHost:Bool{x33ViewBlocked}
    var x33PoseRunActiveForHost:Bool{x33ViewOwners?.poseRun != nil}
    var x33SourceClockForHost:Double?{x33ViewOwners?.material.sourceClock}
    #endif
}
#endif
// Actual value/resource custody used by the same MetalFlight. Portable
// tests exercise only ARC and the real terminal latch; no Metal emulation.
@MainActor final class CityStageFlightCustody<Owners,Frame> {
    let latch:CityStageTerminalLatch
    private var owners:Owners?,frame:Frame?
    init(identity:CityStageCommandIdentity,owners:Owners,frame:Frame){
        latch=CityStageTerminalLatch(identity);self.owners=owners;self.frame=frame
    }
    /// A frame cut, Restart or old appearance commit can invalidate source
    /// admission without ever releasing the already submitted owner/frame.
    /// Only the actual matching terminal latch permits release HERE.
    @discardableResult func releaseIfTerminal()->CityStageCommandCompletion? {
        guard let terminal=latch.terminal else{return nil}
        owners=nil;frame=nil;return terminal
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    var retainedFrameForHost:Frame?{frame}
    var retainsOwnersForHost:Bool{owners != nil}
    #endif
}
// Same existing Stage Metal owner, queue, pending slot, and private commit.
#if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL && HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
extension CityPracticeStage {
    @MainActor private final class AdvancedMetalOwners {
        let identity=UUID(),queue:MTLCommandQueue,resources:CityStageAdvancedMetalResources
        let sky:CityAdvancedSkyMetal,drawableLayer:CAMetalLayer?
        var uploadIdentity:CityStageCommandIdentity?,ready=false
        init(queue:MTLCommandQueue,resources:CityStageAdvancedMetalResources,sky:CityAdvancedSkyMetal,drawableLayer:CAMetalLayer?){
            self.queue=queue;self.resources=resources;self.sky=sky;self.drawableLayer=drawableLayer
        }
    }
    private struct AdvancedFlightPayload {
        // Exact old material/pose/appearance snapshot and render targets
        // remain alive until the same actual driver receipt releases them.
        let source:CityStageAdvancedQualificationFrame
        let color,depth:MTLTexture
        let drawable:CAMetalDrawable?
    }
    struct AdvancedInstallation {
        let identity:UUID
        let upload:CityStageCommandIdentity
        let first:CityStageAdvancedQualificationFrame
    }
    struct AdvancedMetalSubmission {
        let commandIdentity:CityStageCommandIdentity
        let counts:CityX34SharedPassCounts
    }
    private func x33ObserveUploadTerminal(_ exact:CityStageCommandCompletion){
        // Only the old pending flight's actual recorded driver receipt
        // arrives here from requireNoPendingMetal. A same-clock cut does
        // not turn a successfully uploaded immutable resource into a newer
        // source frame. A replaced old owner may never mark a new ready.
        guard case .advanced(let active)?=vehicleMetal,active.uploadIdentity==exact.identity,
              exact.identity.ownerID==active.identity,exact.identity.stageID==stageID else{return}
        active.uploadIdentity=nil
        do{guard exact.completed else{throw CityStageError.unavailableOwner};try active.sky.requireUploadReady();active.ready=true}
        catch{active.ready=false;vehicleMetal=nil;x33DropView()}
    }
    /// Real uploaded resources are initially unready. The exact existing
    /// private commit owns this one initialization command, then matching
    /// terminal latch reconciliation makes the retained owner drawable.
    /// No synchronous completion wait and no second queue/session/binder.
    /// Absent in shipping source; a future same-bundle developer preview
    /// or device qualification target may opt into this method explicitly.
    #if HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW
    func installAdvancedQualificationMetal(run request:CityStageRun,resources:CityComposedVisualResources,obstacles:Data,
             appearance:ZxcAppearanceSelectionOwner,queue:MTLCommandQueue,terrainLibrary:MTLLibrary,trafficLibrary:MTLLibrary,
             streetLibrary:MTLLibrary,playerLibrary:MTLLibrary,skyLibrary:MTLLibrary,skyGeometry:CityAdvancedSkyGeometry,
             baseURL:URL,sidecarURL:URL,width:Int,height:Int,drawableLayer:CAMetalLayer?=nil,
             populationAssets:CityX34PopulationAssets,populationLibraries:CityX34PopulationLibraries,
             buildingGlowAssets:CityBuildingGlowFrameMetal.Assets?=nil,landmarkAssets:CityLandmarksMetal.Assets?=nil,
             streetPlacements:CityX44StreetPlacements?=nil,
             completion:@escaping @Sendable (MetalCompletion)->Void)throws->AdvancedInstallation? {
        guard recoveryResources?.npcGround==nil else{return nil}
        guard live(request),vehicleMetal==nil else{return nil}
        try requireNoPendingMetal()
        let device=queue.device
        guard (1...4096).contains(width),(1...4096).contains(height),device.supportsTextureSampleCount(1),
              [terrainLibrary,trafficLibrary,streetLibrary,playerLibrary,skyLibrary].allSatisfy({$0.device === device}) else{throw CityStageError.incompatibleDrawView}
        if let layer=drawableLayer {
            guard layer.device === device,layer.pixelFormat == .bgra8Unorm_srgb,layer.allowsNextDrawableTimeout,
                  layer.drawableSize.width==CGFloat(width),layer.drawableSize.height==CGFloat(height)else{throw CityStageError.incompatibleDrawView}
        }
        guard let source=try x33OpenView(run:request,resources:resources,obstacles:obstacles,appearance:appearance)else{return nil}
        do {
            // Exactly once actual source initial material before player and
            // order creation. Prime original transparent sort history from
            // this actual first interval, never by claiming a rendered frame.
            guard let initial=try x33SampleMaterial(source,run:request,dt:0,width:width,height:height)else{throw CityStageError.staleSubmission}
            let upload:MTLCommandBuffer,sky:CityAdvancedSkyMetal,gpu:CityStageAdvancedMetalResources
            do {
                // The exact initial resource preparation may invoke source
                // owner reads. Hold the existing Stage mutation guard until
                // the entire still-uncommitted input is ready to bind.
                acceptingFrame=true;defer{acceptingFrame=false}
                let order=CityX33TransparentOrderOwner(materialOwner:source.material)
                try order.prime(initial)
                guard let player=try NativeCityVehicleDraw.makeAdvanced(device:device,library:playerLibrary,baseURL:baseURL,
                           sidecarURL:sidecarURL,materialOwner:source.material,frame:initial),
                      let command=queue.makeCommandBuffer()else{throw CityStageError.unavailableOwner}
                upload=command
                guard let physical=recoveryResources else{throw CityStageError.unavailableOwner}
                // One Stage-owned upload, including original terrain texture
                // mipmaps. Reuse typed rough/tide and the advert atlas; no cold
                // second queue/wait or texture copies for sky/buildings.
                let terrainOwner=try CityTerrainContextMetal(queue:queue,library:terrainLibrary,mesh:resources.terrain,uploadCommand:upload)
                let streetOwner=try CityStreetDrawMetal(device:device,library:streetLibrary,mesh:resources.street,atlas:resources.adverts)
                let shared=try terrainOwner.materialTextures()
                sky=try CityAdvancedSkyMetal(device:device,library:skyLibrary,terrain:resources.terrain,geometry:skyGeometry,
                            uploadCommand:upload,sharedTextures:shared)
                let population=try CityX34PopulationMetalResources(device:device,assets:populationAssets,libraries:populationLibraries,
                    session:session,registry:physical.registry,physicalArchive:physical.archive,terrainTextures:shared,
                    adverts:streetOwner.sharedAdvertMetal,upload:upload,materialOwner:source.material,first:initial,
                    pausedScope:{[weak self] in self?.parkedGarageScopeID})
                gpu=try CityStageAdvancedMetalResources(queue:queue,terrainLibrary:terrainLibrary,trafficLibrary:trafficLibrary,
                              streetLibrary:streetLibrary,resources:resources,player:player,sky:sky,order:order,
                              terrainOwner:terrainOwner,streetOwner:streetOwner,population:population,
                              buildingGlow:try buildingGlowAssets.map{try CityBuildingGlowFrameMetal(device:device,assets:$0)},
                              landmarks:try landmarkAssets.map{try CityLandmarksMetal(device:device,assets:$0,facadeLibrary:populationLibraries.buildings,shared:population.sharedFacade)},streetPlacements:streetPlacements)
            }
            guard gpu.isOwned(by:queue),try x33BindView(source,cache:gpu.selectionCache),
                  let first=try x33JoinMaterial(source,run:request,material:initial),x33CurrentView(first,source:source),
                  upload.status == .notEnqueued,upload.commandQueue === queue,vehicleMetal==nil,pendingMetal==nil else{throw CityStageError.staleSubmission}
            let active=AdvancedMetalOwners(queue:queue,resources:gpu,sky:sky,drawableLayer:drawableLayer)
            let slot=VehicleMetalOwners.advanced(active)
            let key=submissionIdentity(slot,tick:first.stamp.snapshot.ticks,viewID:nil,drawable:false)
            active.uploadIdentity=key;vehicleMetal=slot
            commitMetal(upload,owner:slot,identity:key,retention:.advancedUpload(first),completion:completion)
            return .init(identity:active.identity,upload:key,first:first)
        }catch{x33DropView();throw error}
    }
    /// Developer-only poll, never wait. Driver terminal is required and a
    /// failed init retires only the advanced view of this physical owner.
    /// This does not claim that a drawable or gameplay frame was presented.
    func advancedQualificationMetalReady(owner:UUID)throws->Bool {
        guard !acceptingFrame,phase != .retired,case .advanced(let current)?=vehicleMetal,current.identity==owner else{return false}
        do{try requireNoPendingMetal()}catch CityStageError.gpuBusy{return false}
        guard case .advanced(let active)?=vehicleMetal,active===current else{return false}
        return active.ready
    }
    private func x33PrepareMetal(_ frame:CityStageAdvancedQualificationFrame)throws->(AdvancedViewOwners,AdvancedMetalOwners)? {
        guard !acceptingFrame,let source=x33ViewOwners,x33CanAttempt(frame,source:source),
              case .advanced(let active)?=vehicleMetal else{return nil}
        try requireNoPendingMetal()
        guard active.ready,case .advanced(let same)?=vehicleMetal,active===same,x33CurrentView(frame,source:source),
              active.resources.isOwned(by:active.queue),active.resources.selectionCache.isCurrentSelection(frame.candidate.frame.terrain),
              x33ClaimAttempt(frame,source:source)else{return nil}
        return (source,active)
    }
    private func x33SubmitMetal(_ frame:CityStageAdvancedQualificationFrame,source:AdvancedViewOwners,active:AdvancedMetalOwners,
          color:MTLTexture,depth:MTLTexture,drawable:CAMetalDrawable?=nil,
          completion:@escaping @Sendable (MetalCompletion)->Void,presented:(@Sendable (MetalPresentation)->Void)?=nil)throws->AdvancedMetalSubmission? {
        guard x33CurrentView(frame,source:source),source.lastAttemptedReceipt==frame.stamp.receiptID,let admission=source.admission,let command=active.queue.makeCommandBuffer()else{return nil}
        guard let counts=try active.resources.encodeQualification(admission:admission,candidate:frame.candidate,command:command,color:color,depth:depth),
              x33CurrentView(frame,source:source),case .advanced(let current)?=vehicleMetal,current===active,pendingMetal==nil,
              command.status == .notEnqueued,command.commandQueue === active.queue else{throw CityStageError.staleSubmission}
        if let drawable {
            guard let layer=active.drawableLayer,drawable.layer===layer,drawable.texture===color,
                  layer.device===active.queue.device,layer.pixelFormat == .bgra8Unorm_srgb,
                  layer.drawableSize.width==CGFloat(frame.camera.width),layer.drawableSize.height==CGFloat(frame.camera.height)else{throw CityDrawableContractFailure(description:"City drawable replaced during encode: layer=\(drawable.layer===active.drawableLayer) texture=\(drawable.texture===color) size=\(active.drawableLayer?.drawableSize ?? .zero)")}
        }
        let slot=VehicleMetalOwners.advanced(active)
        let key=submissionIdentity(slot,tick:frame.stamp.snapshot.ticks,viewID:frame.stamp.viewID,drawable:drawable != nil,materialID:frame.stamp.materialID)
        // Same pendingMetal slot and immutable exact driver completion as
        // legacy. No await/caller callback after final source acceptance.
        // If any earlier encode or check failed, abandon whole command.
        let retained=AdvancedFlightPayload(source:frame,color:color,depth:depth,drawable:drawable)
        commitMetal(command,owner:slot,identity:key,retention:.advancedDraw(retained),drawable:drawable,completion:completion,presented:presented)
        return .init(commandIdentity:key,counts:counts)
    }
    #endif
    #if HIGHWAY_CITY_STAGE_METAL_TEST
    /// Actual offscreen command, no drawable or presentation evidence.
    func submitAdvancedQualificationMetal(_ frame:CityStageAdvancedQualificationFrame,color:MTLTexture,depth:MTLTexture,
             completion:@escaping @Sendable (MetalCompletion)->Void)throws->AdvancedMetalSubmission? {
        guard let (source,active)=try x33PrepareMetal(frame)else{return nil}
        return try x33SubmitMetal(frame,source:source,active:active,color:color,depth:depth,completion:completion)
    }
    #endif
    #if HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)
    /// Explicit unqualified device preview mode in the EXISTING native
    /// application's bundle. This is not a production admission or another
    /// installed app. One actual CAMetalLayer acquisition after exact
    /// source/owner/queue/extent/terminal checks, no fallback renderer.
    func submitAdvancedPreviewDrawable(_ frame:CityStageAdvancedQualificationFrame,layer:CAMetalLayer,depth:MTLTexture,
          completion:@escaping @Sendable (MetalCompletion)->Void,presented:(@Sendable (MetalPresentation)->Void)?=nil)throws->AdvancedMetalSubmission? {
        guard frame.garage==nil else{return nil}
        return try x33SubmitDrawable(frame,layer:layer,depthTexture:depth,completion:completion,presented:presented)
    }
    private func x33SubmitDrawable(_ frame:CityStageAdvancedQualificationFrame,layer:CAMetalLayer,depthTexture depth:MTLTexture,
          completion:@escaping @Sendable (MetalCompletion)->Void,presented:(@Sendable (MetalPresentation)->Void)?=nil)throws->AdvancedMetalSubmission? {
        guard let (source,active)=try x33PrepareMetal(frame)else{return nil}
        let w=frame.camera.width,h=frame.camera.height,d=active.queue.device
        guard active.drawableLayer===layer,layer.device===d,layer.pixelFormat == .bgra8Unorm_srgb,layer.allowsNextDrawableTimeout,
              layer.drawableSize.width==CGFloat(w),layer.drawableSize.height==CGFloat(h),
              depth.device===d,depth.textureType == .type2D,depth.pixelFormat == .depth32Float,depth.sampleCount==1,depth.storageMode == .private,
              depth.width==w,depth.height==h,depth.mipmapLevelCount==1,depth.usage.contains(.renderTarget),layer.framebufferOnly else{throw CityDrawableContractFailure(description:"City layer/depth: expected \(w)x\(h), layer \(layer.drawableSize), depth \(CityDrawableAttachmentPolicy.facts(depth))")}
        // Existing Stage mutation guard remains held across the potentially
        // blocking Apple drawable request; no nested lifecycle access.
        let drawable:CAMetalDrawable
        do {
            drawable=try CityHeliosTargetAttemptX43.acquire(current:{self.x33CurrentView(frame,source:source) && self.pendingMetal==nil},next:{
                self.acceptingFrame=true;defer{self.acceptingFrame=false}
                return layer.nextDrawable()
            })
        }catch CityHeliosRenderFailureX43.drawableUnavailable{throw CityStageError.drawableUnavailable}
         catch{throw CityStageError.staleSubmission}
        let color=drawable.texture
        guard drawable.layer===layer,color.device===d,color.textureType == .type2D,color.pixelFormat == .bgra8Unorm_srgb,
              color.sampleCount==1,color.width==w,color.height==h,color.mipmapLevelCount==1,
              color.isFramebufferOnly,CityDrawableAttachmentPolicy.color(color),x33CurrentView(frame,source:source)else{throw CityDrawableContractFailure(description:"City drawable: expected \(w)x\(h), \(CityDrawableAttachmentPolicy.facts(color)), layer=\(drawable.layer===layer), device=\(color.device===d), current=\(x33CurrentView(frame,source:source))")}
        return try x33SubmitMetal(frame,source:source,active:active,color:color,depth:depth,drawable:drawable,completion:completion,presented:presented)
    }
    #endif
    /// Source-only/SDK/offscreen proof does not authorize live production.
    /// Deliberately cannot acquire a target or touch pendingMetal.
    func requireAdvancedProductionMetal()throws {try CityAdvancedViewPublicationGate.requireProductionAdmission()}
}
#endif

// X41 additive candidate; this file is appended to the exact Stage owner
// so no caller can construct or borrow the expanded Stage itself.
enum CityHeliosPreviewRoute:CaseIterable {
    case heliosOuterWest,heliosNorthWest,heliosNorth
    fileprivate var start:CitySessionStart {
        switch self{case .heliosOuterWest:return .helios133;case .heliosNorthWest:return .helios134;case .heliosNorth:return .helios135}
    }
    var sourceTileID:Int {
        switch self{case .heliosOuterWest:return 133;case .heliosNorthWest:return 134;case .heliosNorth:return 135}
    }
}

/// Only original sealed physical archive and typed NPC elevation. The
/// app must locate them from its real resource pack in a future qualified
/// build; this is not visual, collision halo, or arbitrary route authority.
struct CityHeliosProductAssets {
    let terrain,registry:Data
    let npcGround:CityTrafficOnlyTerrain
    let scope:CityPhysicalArchiveScope
    let heightRoot:URL?
    #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    let matchedCollisionReceipt:CityMatchedCollisionAssetReceipt?
    #endif
    init(terrain:Data,registry:Data,npcGround:CityTrafficOnlyTerrain,scope:CityPhysicalArchiveScope = .qualifiedHeliosX36,heightRoot:URL?=nil){
        self.terrain=terrain;self.registry=registry;self.npcGround=npcGround;self.scope=scope;self.heightRoot=heightRoot
        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        matchedCollisionReceipt=nil
        #endif
    }
    #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    init(terrain:Data,registry:Data,npcGround:CityTrafficOnlyTerrain,scope:CityPhysicalArchiveScope,heightRoot:URL?,matchedCollision:CityMatchedCollisionAssetReceipt){
        self.terrain=terrain;self.registry=registry;self.npcGround=npcGround;self.scope=scope;self.heightRoot=heightRoot;matchedCollisionReceipt=matchedCollision
    }
    #endif
}

/// The actual existing input reducer and Stage scheduler, not a second
/// physics clock, source steering model, renderer or user pose restore.
/// This is dormant in the shipping app until expanded material, streets,
/// traffic and Metal are qualified. The host can exercise the *same* real
/// consumer in a physical-only lane; that never grants visual authority.
@MainActor final class CityHeliosProductSession {
    enum Failure:Error,Equatable {case rendererNotQualified,ineligible,invalidAttachment,unavailableRecovery,staleRun,invalidStage}
    enum Gate:Equatable {case expandedRendererUnavailable,physicalQualificationOnly,asterionDrawablePreview}
    struct InputStatus:Equatable {
        let accepting:Bool,liveContacts:Int,gasLocked,gasLockArming:Bool,gasLockProgress:Double
    }
    private let stage:CityPracticeStage
    let gate:Gate
    private var offered=false,attached=false,attachmentTerminal=false,focused=false,layoutCertified=false,closed=false
    private var run:CityStageRun?
    private var previousTimestamp:Double?
    private var displayedRun:CityStageRun?
    private lazy var input=CityPracticeInputBinding(eligible:{[weak self] in self?.eligible==true},
        interrupted:{[weak self] reason,captured in self?.interrupt(reason,captured:captured)})
    private init(stage:CityPracticeStage,gate:Gate,sourceID:Int,orbitalWitness:Bool=false)throws{
        let r=stage.readout
        let expectedTiles=orbitalWitness ? CityTileGrid.scopeIDs:[sourceID]
        let expectedVisual:CityStageVisualAvailability=orbitalWitness ? .unavailableAdvancedDynamics:.unavailableOutsideQualifiedZone
        #if !(HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW)
        guard !orbitalWitness else{throw Failure.invalidStage}
        #endif
        guard r.phase == .paused(.initial),r.physicsQualification == .qualifiedLocalRecovery,
              r.snapshot.trafficHistory != nil,r.snapshot.recoveryWarp != nil,r.physicsTileIDs==expectedTiles,
              r.visualAvailability == expectedVisual else{
            try? stage.retire()
            throw Failure.invalidStage
        }
        self.stage=stage;self.gate=gate
    }
    #if canImport(CryptoKit)
    /// A real paused product candidate. Compile and package qualification
    /// may inspect its resource/phase receipts, but no user Resume and no
    /// fabricated drawable can advance it before the renderer is qualified.
    static func open(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute)throws->CityHeliosProductSession{
        guard route != .heliosOuterWest || [.qualifiedHelios132X42,.qualifiedAsterionX44].contains(physical.scope) else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:route.start)
        return try .init(stage:actual,gate:.expandedRendererUnavailable,sourceID:route.sourceTileID)
    }
    #endif
    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && HIGHWAY_CITY_STAGE_HOST_ONLY
    #if HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS
    static func openDamageOrbitalPreviewHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession{
        guard physical.scope == .qualifiedAsterionDamageX45 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.orbital,streamDigest:streamDigest,digest:digest,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.asterionDrawablePreview,sourceID:189,orbitalWitness:true)
    }
    #endif
    static func openSelectedDrawablePreviewHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,domain:CityExpandedWorldDomain,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard domain != .observed91,domain.available,physical.scope==domain.scope else{throw Failure.invalidStage}
        if domain == .base36{return try openDrawablePreviewHost(a,physical:physical,streamDigest:streamDigest,digest:digest)}
        #if HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.orbital,streamDigest:streamDigest,digest:digest,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.asterionDrawablePreview,sourceID:189,orbitalWitness:true)
        #else
        throw Failure.invalidStage
        #endif
    }
    static func openDrawablePreviewHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionX44 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.orbital,streamDigest:streamDigest,digest:digest)
        return try .init(stage:actual,gate:.asterionDrawablePreview,sourceID:189,orbitalWitness:true)
    }
    #endif
    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && canImport(CryptoKit)
    static func openSelectedDrawablePreview(_ a:CityStageAssets,physical:CityHeliosProductAssets,domain:CityExpandedWorldDomain)throws->CityHeliosProductSession {
        guard domain != .observed91,domain.available,physical.scope==domain.scope else{throw Failure.invalidStage}
        if domain == .base36{return try openDrawablePreview(a,physical:physical)}
        #if HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:.orbital,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.asterionDrawablePreview,sourceID:189,orbitalWitness:true)
        #else
        throw Failure.invalidStage
        #endif
    }
    static func openDrawablePreview(_ a:CityStageAssets,physical:CityHeliosProductAssets)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionX44 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:.orbital)
        return try .init(stage:actual,gate:.asterionDrawablePreview,sourceID:189,orbitalWitness:true)
    }
    #endif
    #if HIGHWAY_CITY_STAGE_METAL_TEST && canImport(CryptoKit)
    static func qualificationForDamageMetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionDamageX45,[.damageCenter,.damageFoot,.damageShelter].contains(start) else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:start)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:start == .damageShelter ? 148:167)
    }
    static func qualificationForAsterionOrbitalMetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionX44 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:.orbital)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:189,orbitalWitness:true)
    }
    static func qualificationForAsterionMetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionX44 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:route.start)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:route.sourceTileID)
    }
    #endif
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    static func qualificationForDamageHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionDamageX45,[.damageCenter,.damageFoot,.damageShelter].contains(start) else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:start,streamDigest:streamDigest,digest:digest)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:start == .damageShelter ? 148:167)
    }
    static func qualificationForAsterionOrbitalHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionX44 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.orbital,streamDigest:streamDigest,digest:digest)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:189,orbitalWitness:true)
    }
    static func qualificationForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute,
          streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession{
        guard route != .heliosOuterWest || [.qualifiedHelios132X42,.qualifiedAsterionX44].contains(physical.scope) else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:route.start,streamDigest:streamDigest,digest:digest)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:route.sourceTileID)
    }
    // Same product-facing unavailable-renderer gate, with only host digest
    // plumbing for the existing immutable asset decoder.
    static func blockedProductForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute,
          streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession{
        guard route != .heliosOuterWest || [.qualifiedHelios132X42,.qualifiedAsterionX44].contains(physical.scope) else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:route.start,streamDigest:streamDigest,digest:digest)
        return try .init(stage:actual,gate:.expandedRendererUnavailable,sourceID:route.sourceTileID)
    }
    static func boundaryForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,
          streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession{
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.helios133,streamDigest:streamDigest,digest:digest)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:133)
    }
    /// Only immutable identity: no session, cache, raw lease or prefetched
    /// window escapes the consumer.
    var physicalOwnerForHost:ObjectIdentifier{stage.physicalOwnerForHost}
    #endif

    /// A physical readout is not a displayed frame. No frame or submission
    /// API exists on this candidate. Even the physical qualification lane
    /// cannot authorize a renderer.
    var presentationAvailable:Bool{gate == .asterionDrawablePreview && run != nil && displayedRun==run}
    var readout:CityStageReadout{stage.readout}
    var routeStopEvidence:CityRouteStopEvidence?{stage.routeStopEvidence}
    var activeRun:CityStageRun?{run}
    var inputStatus:InputStatus{
        .init(accepting:input.currentLease != nil,liveContacts:input.liveCount,gasLocked:input.gasLocked,
              gasLockArming:input.gasLockArming,gasLockProgress:input.gasLockProgress)
    }
    private var otherwiseEligible:Bool{attached && !attachmentTerminal && focused && layoutCertified && !closed}
    private var eligible:Bool{
        (gate == .physicalQualificationOnly || presentationAvailable) && otherwiseEligible && stage.readout.phase == .running
    }

    /// The actual app's NativeArrowTouchSurface.attach result and real
    /// layout/focus edges belong to the enclosing coordinator. No permit
    /// for unqualified product input can be fabricated by setting them true.
    func handlers()->NativeArrowSurfaceHandlers<CityStageRun>?{
        guard !offered,!attachmentTerminal,!closed,let h=input.handlers() else{return nil}
        offered=true;return h
    }
    @discardableResult func confirmAttachment(_ actual:Bool)->Bool{
        guard offered,!attached,!attachmentTerminal,!closed else{return false}
        attached=input.confirmAttachment(actual)
        if !attached{attachmentTerminal=true}
        return attached
    }
    func setFocused(_ value:Bool){
        guard !closed,!attachmentTerminal else{return}
        focused=value
        if !value{stop(reason:.focusLost)}
    }
    func certifyLayout(_ actual:Bool){
        guard !closed,!attachmentTerminal else{return}
        layoutCertified=actual && attached
        if !layoutCertified{stop(reason:.focusLost)}
    }
    private func clearRun(){run=nil;displayedRun=nil;previousTimestamp=nil;input.revoke()}
    private func stop(reason:CityStagePause){
        if let active=run{_=stage.pause(run:active,reason:reason)}
        clearRun()
    }
    private func interrupt(_ reason:NativeArrowSurfaceInterruption,captured:CityStageRun?){
        guard !closed else{return}
        if reason == .detached{attached=false;layoutCertified=false;attachmentTerminal=true}
        if reason == .layoutUnavailable{layoutCertified=false}
        if reason == .backgrounded || reason == .focusLost{focused=false}
        // A genuine attachment/focus loss remains authoritative even if
        // the OS lost the contact census. A delayed old capture terminal
        // cannot pause the new actual run on its own.
        if run==captured || !otherwiseEligible{stop(reason:.focusLost)}
    }

    /// No implicit resume on focus gain, layer resize or first display
    /// callback. Each explicit Resume asks the actual Stage once; if the
    /// real touch owner fails to start, pause the same owner immediately.
    func resume()throws->CityStageRun{
        guard gate == .physicalQualificationOnly else{throw Failure.rendererNotQualified}
        guard otherwiseEligible,run==nil,case .paused = stage.readout.phase else{throw Failure.ineligible}
        let current=try stage.resume()
        guard input.start(current)else{
            _=stage.pause(run:current,reason:.focusLost);clearRun();throw Failure.ineligible
        }
        run=current;previousTimestamp=nil
        return current
    }
    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
    #if HIGHWAY_CITY_EXPANDED_RELICS
    func installExpandedRelicProgress(_ progress:NativeCityRelicProgress)->Bool {
        guard gate == .asterionDrawablePreview,!closed,run==nil else{return false}
        return stage.installExpandedRelicProgress(progress)
    }
    var expandedRelicStatus:NativeCityRelicProgress.Status? {stage.relicStatus}
    #endif
    func beginDrawablePreview()throws->CityStageRun {
        guard gate == .asterionDrawablePreview,otherwiseEligible,run==nil,case .paused = stage.readout.phase else{throw Failure.ineligible}
        let current=try stage.resume()
        run=current;displayedRun=nil;previousTimestamp=nil
        return current
    }
    func initialDrawableInterval(run captured:CityStageRun)->CityStageAdvance?{
        guard gate == .asterionDrawablePreview,run==captured,otherwiseEligible,displayedRun==nil else{return nil}
        return stage.advance(seconds:0,run:captured)
    }
    func acceptDrawableStart(_ permit:CityAsterionDisplayedPermit)->Bool {
        guard gate == .asterionDrawablePreview,displayedRun==nil,run==permit.run,otherwiseEligible,
              stage.acceptsDrawableStart(permit) else{return false}
        displayedRun=permit.run
        guard input.start(permit.run)else{displayedRun=nil;stop(reason:.focusLost);return false}
        previousTimestamp=nil;return true
    }
    var onPreviewAudioTick:((CitySessionSnapshot)->Void)? {
        get{stage.onAudioTick}
        set{stage.onAudioTick=newValue}
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    func sourceWorkCountsForHost()->(materials:Int,observed:Int)?{stage.sourceWorkCountsForHost()}
    #endif
    func observeDrawableInterval(run captured:CityStageRun,width:Int,height:Int)throws->Bool {
        guard gate == .asterionDrawablePreview,run==captured,presentationAvailable else{return false}
        return try stage.observeDrawableInterval(run:captured,width:width,height:height)
    }
    func drawableIdentity(_ f:CityAsterionSourceFrame,resourceOwner:UUID)throws->CityStageCommandIdentity {
        guard gate == .asterionDrawablePreview,run==f.interval.run else{throw Failure.staleRun}
        return try stage.drawableIdentity(f,resourceOwner:resourceOwner)
    }
    #endif
    @discardableResult func pause(run captured:CityStageRun)->Bool{
        guard captured==run else{return false}
        let paused=stage.pause(run:captured,reason:.user)
        clearRun();return paused
    }

    /// Sole input sampling route, same X35 callback clock semantics.
    /// No command argument, raw state injection, catch-up, or externally
    /// selected resident IDs. First accepted timestamp consumes zero time.
    func advance(at timestamp:Double,run captured:CityStageRun)->CityStageAdvance?{
        guard captured==run else{return nil}
        guard eligible,input.currentLease==captured else{stop(reason:.focusLost);return nil}
        let elapsed:Double
        if !timestamp.isFinite || timestamp<0{elapsed = .nan}
        else if gate == .asterionDrawablePreview {
            switch CityForegroundInterval.classify(previous:previousTimestamp,current:timestamp,cap:CityPracticeStage.maxCallbackGap) {
            case .invalid:elapsed = .nan
            case .step(let seconds,_):elapsed=seconds
            }
        }else{elapsed=previousTimestamp.map{timestamp-$0} ?? 0}
        previousTimestamp=timestamp
        let result=stage.advance(seconds:elapsed,run:captured,sampleInput:{try input.sample(run:captured)})
        if stage.readout.phase != .running || result==nil{clearRun()}
        return result
    }

    /// An actual user Recover tap asks the *current* Stage for its own
    /// safe source receipt and consumes it synchronously. No caller pose
    /// or speculative prefetch. Missing safety/probe is an explicit error
    /// without touching either the input or committed owner state.
    @discardableResult func recover(run captured:CityStageRun)throws->CityStageReadout{
        guard captured==run,eligible,input.currentLease==captured else{throw Failure.staleRun}
        guard let receipt=try stage.recoveryPoint(run:captured) else{throw Failure.unavailableRecovery}
        let result=try stage.recover(receipt,run:captured)
        clearRun()
        return result
    }
    /// Only an explicit Restart may replace the underlying vehicle owner.
    /// It uses the immutable named original travel start, not a caller
    /// coordinate. Running and product renderer-blocked states cannot.
    func restart()throws{
        guard gate == .physicalQualificationOnly || gate == .asterionDrawablePreview,otherwiseEligible,run==nil else{throw Failure.ineligible}
        try stage.restart();clearRun()
    }
    func retire()throws{
        guard !closed else{throw Failure.ineligible}
        // Expanded Stage cannot own a submitted render command through this
        // consumer. Do not report a visual drain or presentation anyway.
        closed=true;attachmentTerminal=true;attached=false;focused=false;layoutCertified=false
        clearRun();input.retire();try stage.retire()
    }
}

// X43 same-file Stage source bridge. The product X42 pause/Resume gate
// remains unchanged. No oracle or test-only source values enter this owner.
struct CityHeliosRenderIntervalX43 {
    fileprivate let id,stageID,epoch:UUID
    fileprivate let run:CityStageRun
    fileprivate let readout:CityStageReadout
    fileprivate let seconds:Double
}
enum CityHeliosRenderBlockerX43:Hashable {
    case expandedTypedMaterial,appearance,trafficStreet,glow,pines,skyrail,relics,landmarks,wetRaster,buildingIndices,sharedMetalFrame
}
struct CityHeliosRenderReceiptX43 {
    fileprivate let owner:UUID
    fileprivate let interval:CityHeliosRenderIntervalX43
    let camera:CityAdvancedChaseFrame
    let materialWords:[SIMD4<Float>]
    let terrain:[CityTerrainVisualBin]
    let facades:CityHeliosFacadeHostPlan
    let skyline:[CitySkylineInstance]
    let palms:CityAdvancedPalmCatalogue.Selection
    let blockers:Set<CityHeliosRenderBlockerX43>
    var tick:Int{interval.readout.snapshot.ticks}
    var sourceReadout:CityStageReadout{interval.readout}
    // No apparent success path from structural CPU source facts.
    var productionAvailable:Bool{false}
}
extension CityPracticeStage {
    @MainActor private final class HeliosSourceX43 {
        let id=UUID(),run:CityStageRun,resources:CityHeliosRenderResourcesX43
        let pose:CityAdvancedVehiclePoseBinding,camera:CityAdvancedChaseCamera,skyline:CitySkylineSelector
        let poseRun:CityAdvancedVehiclePoseBinding.Run
        let x44Material:CityHeliosProductMaterialOwnerX44
        var clock=0.0,started=false,receipt:CityHeliosRenderReceiptX43?,attempted:UUID?
        init(run:CityStageRun,resources:CityHeliosRenderResourcesX43,pose:CityAdvancedVehiclePoseBinding)throws{
            self.run=run;self.resources=resources;self.pose=pose
            poseRun=try pose.begin()
            camera=CityAdvancedChaseCamera(binding:pose,world:resources.world)
            x44Material=CityHeliosProductMaterialOwnerX44(camera:camera)
            skyline=CitySkylineSelector(resource:resources.skyline)
        }
        func retire(){
            receipt=nil;attempted=nil
            try? x44Material.retire();try? camera.retire();try? pose.retire()
        }
        func prepare(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int)throws->CityHeliosRenderReceiptX43 {
            let dt=i.seconds,s=i.readout.snapshot,p=s.pose,b=p.body
            guard let at=CityHeliosControlledSourceView.owner(x:b.x,z:b.z),i.readout.physicsTileIDs.contains(at),
                  s.trafficHistory != nil,s.streetHistory.active.isEmpty else{throw CityHeliosRenderFailureX43.scope}
            let first = !started
            guard !first || dt==0 else{throw CityHeliosRenderFailureX43.sourceDiscontinuity}
            guard let f=try camera.sample(displaySeconds:dt,resetView:first,width:width,height:height,reach:305.76,
                poseRun:poseRun,pose:{[pose,poseRun] a,reset in try pose.sample(run:poseRun,displaySeconds:a,resetView:reset)})
            else{throw CityHeliosRenderFailureX43.stale}
            guard f.pose.pose.snapshot==s,f.displaySeconds==dt else{throw CityHeliosRenderFailureX43.stale}
            let result=try camera.withAccepted(f){ actual -> CityHeliosRenderReceiptX43 in
                let view=actual.view,input=actual.terrainInput,pose=actual.pose.pose
                // Exact X41 dynamic source calculation, using actual current
                // sprung vehicle lamp and true Stage callback interval.
                let v=try CityHeliosControlledSourceView.x43SourcePaletteWords(x:b.x,z:b.z),m=pose.sprung,y=0.680/2+0.690/2,z=2.230/2+2.228/2
                let lamp=SIMD4(Float(m.position.x+y*m.up.x+z*m.back.x),Float(m.position.z+y*m.up.z+z*m.back.z),Float(m.right.x),Float(m.right.z))
                let next=clock+dt,tide=p.time*0.31,wet=v[12]
                let vectors:[SIMD4<Float>]=[SIMD4(Float(view.eye.x),Float(view.eye.y),Float(view.eye.z),0),SIMD4(v[0],v[1],v[2],0),SIMD4(v[3],v[4],v[5],0),SIMD4(v[6],v[7],v[8],0),.zero,SIMD4(v[9],v[10],v[11],0),lamp,SIMD4(Float(0.520/2+0.760/2),10.6,0,0),.zero,SIMD4(Float(pose.braking),0,0,0),.zero,.zero,SIMD4(Float(next),Float(tide),wet,v[13]),SIMD4(305.76,660.04,v[14],0),SIMD4(0,0,0,38),.zero]
                var blocked:Set<CityHeliosRenderBlockerX43>=[.appearance,.trafficStreet,.glow,.pines,.skyrail,.relics,.landmarks,.sharedMetalFrame]
                do{_=try CityStockTerrainUniforms.clearHeliosFourTileChase(vectors.map{[$0.x,$0.y,$0.z,$0.w]},sourceX:b.x,sourceZ:b.z)}
                catch CityStockTerrainError.unsupported{blocked.insert(.expandedTypedMaterial)}
                if wet>CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged{blocked.insert(.wetRaster)}
                let bins=try resources.terrain.selection.select(input)
                let facade=try CityHeliosFacadeHostPlan(pack:resources.facades,input:input,clip:view.clip)
                if facade.rows.contains(where:{$0.omitted>0}){blocked.insert(.buildingIndices)}
                let skyline=try self.skyline.select(.init(eye:view.eye,planes:view.planes,reach:305.76,horizon:660.04))
                let hits=try resources.palms.palmEvents(s.streetHistory,time:p.time)
                let palms=try resources.palms.project(input,time:p.time,hits:hits)
                return .init(owner:id,interval:i,camera:actual,materialWords:vectors,terrain:bins,facades:facade,skyline:skyline,palms:palms,blockers:blocked)
            }
            guard let result else{throw CityHeliosRenderFailureX43.stale}
            // Same actual camera and interval. Independent typed source owner
            // never takes the structural receipt's raw material words as input.
            guard let material=try x44Material.sample(result.camera),material.camera.id==result.camera.id,
                  material.material.words==result.materialWords,material.sourceClock==clock+dt
            else{throw CityHeliosProductMaterialErrorX44.invalidSource}
            clock+=dt;started=true;receipt=result;return result
        }
    }

    private func x43DropSource(){
        heliosX43Source?.retire();heliosX43Source=nil;heliosX43Interval=nil
        asterionFrameSource?.retire();asterionFrameSource=nil
    }
    private func x43BeginInterval(){
        // No missed source display interval or resurrected candidate. A
        // new callback supersedes the last once-consumed source receipt.
        if heliosX43Interval != nil{x43DropSource()}
        heliosX43Source?.receipt=nil;asterionFrameSource?.receipt=nil
    }
    private func x43RecordInterval(seconds:Double,run request:CityStageRun){
        guard recoveryResources?.npcGround != nil else{return}
        heliosX43SeenInterval=true
        guard heliosX43Source?.run==request || asterionFrameSource?.run==request else{return}
        heliosX43Interval = .init(id:UUID(),stageID:stageID,epoch:epoch,run:request,readout:readout,seconds:seconds)
    }
    /// Real private Stage, same physical lease, one opening only prior to
    /// the first callback of the explicit run. No mid-run reset/fake time.
    func x43OpenHeliosSource(run request:CityStageRun,resources:CityHeliosRenderResourcesX43)throws->Bool{
        guard live(request),recoveryResources?.npcGround != nil,recoveryResources?.archive.scope != .qualifiedAsterionX44,recoveryResources?.archive.scope.damageFamily != true,!heliosX43SeenInterval,!heliosX43Offered,
              heliosX43Source==nil else{return false}
        heliosX43Offered=true
        let pose=try CityAdvancedVehiclePoseBinding(session:session,lease:session.lease)
        heliosX43Source=try HeliosSourceX43(run:request,resources:resources,pose:pose);return true
    }
    /// No time or pose argument: consume exactly the actual accepted Stage
    /// callback (including zero due). View extent is geometry, not authority.
    func x43PrepareHeliosSource(run request:CityStageRun,width:Int,height:Int)throws->CityHeliosRenderReceiptX43?{
        guard live(request),let source=heliosX43Source,let i=heliosX43Interval,source.run==request,
              i.run==request,i.stageID==stageID,i.epoch==epoch,i.readout==readout else{return nil}
        heliosX43Interval=nil
        acceptingFrame=true;defer{acceptingFrame=false}
        do {
            let result=try source.prepare(i,width:width,height:height)
            guard result.camera.pose.physicalOwner==ObjectIdentifier(session),result.sourceReadout==readout,
                  heliosX43Source===source else{throw CityHeliosRenderFailureX43.stale}
            return result
        }catch{x43DropSource();throw error}
    }
    func x43CurrentHeliosSource(_ receipt:CityHeliosRenderReceiptX43)->Bool{
        guard live(receipt.interval.run),let source=heliosX43Source,source.id==receipt.owner,
              source.receipt?.interval.id==receipt.interval.id,receipt.interval.stageID==stageID,
              receipt.interval.epoch==epoch,receipt.sourceReadout==readout,
              receipt.camera.pose.physicalOwner==ObjectIdentifier(session) else{return false}
        return (try? source.camera.withAccepted(receipt.camera,{_ in true}))==true
    }
    private func x43ClaimHeliosSource(_ receipt:CityHeliosRenderReceiptX43)throws{
        guard x43CurrentHeliosSource(receipt),let source=heliosX43Source,
              source.attempted != receipt.interval.id else{throw CityHeliosRenderFailureX43.stale}
        source.attempted=receipt.interval.id
    }

    /// The actual accepted source cannot replace the existing shared typed
    /// view and material gate. Claim once before any target/queue access.
    /// Currently intentionally red; negative source ownership is testable.
    func x43RequireHeliosProductFrame(_ receipt:CityHeliosRenderReceiptX43)throws{
        try x43ClaimHeliosSource(receipt)
        if receipt.blockers.contains(.expandedTypedMaterial){throw CityHeliosRenderFailureX43.typedMaterialUnavailable}
        throw CityHeliosRenderFailureX43.productBlocked
    }
    #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL && HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)
    /// The concrete existing Stage/command/drawable entry. A real shared
    /// frame (not raw words or a Boolean) must describe the SAME source
    /// camera, material, physical owner, snapshot, epoch and run. The old
    /// material and resource blockers prevent any expanded submission.
    func x43SubmitHeliosSharedDrawable(_ receipt:CityHeliosRenderReceiptX43,
            joined:CityStageAdvancedQualificationFrame?,layer:CAMetalLayer,depth:MTLTexture,
            completion:@escaping @Sendable (MetalCompletion)->Void,
            presented:(@Sendable (MetalPresentation)->Void)?=nil)throws->AdvancedMetalSubmission?{
        try x43ClaimHeliosSource(receipt)
        guard receipt.blockers.isEmpty else{throw CityHeliosRenderFailureX43.productBlocked}
        guard let frame=joined,frame.run==receipt.interval.run,frame.stamp.stageID==stageID,
              frame.stamp.epoch==epoch,frame.stamp.physicalOwner==ObjectIdentifier(session),
              frame.stamp.snapshot==receipt.sourceReadout.snapshot,frame.stamp.viewID==receipt.camera.id,
              frame.camera.id==receipt.camera.id,frame.material.uniform.vectors==receipt.materialWords,
              let source=x33ViewOwners,x33CurrentView(frame,source:source)
        else{throw CityHeliosRenderFailureX43.invalidSharedReceipt}
        // No other command or owner. Existing Stage method retains exact
        // source, frame, drawable, depth and resources until actual driver
        // terminal; its own attempt gate and final material checks remain.
        return try submitAdvancedPreviewDrawable(frame,layer:layer,depth:depth,completion:completion,presented:presented)
    }
    #endif
}
extension CityHeliosProductSession {
    // Real shell adapter may ask only on its already active run. The X42
    // blocked product can never acquire that run. No raw Stage escapes.
    func x43OpenRenderSource(run:CityStageRun,resources:CityHeliosRenderResourcesX43)throws->Bool{
        guard activeRun==run else{return false}
        return try stage.x43OpenHeliosSource(run:run,resources:resources)
    }
    func x43PrepareRenderSource(run:CityStageRun,width:Int,height:Int)throws->CityHeliosRenderReceiptX43?{
        guard activeRun==run else{return nil}
        return try stage.x43PrepareHeliosSource(run:run,width:width,height:height)
    }
    func x43CurrentRenderSource(_ receipt:CityHeliosRenderReceiptX43)->Bool{stage.x43CurrentHeliosSource(receipt)}
    func x43RequireRenderFrame(_ receipt:CityHeliosRenderReceiptX43)throws{try stage.x43RequireHeliosProductFrame(receipt)}
    #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL && HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)
    func x43SubmitRenderFrame(_ receipt:CityHeliosRenderReceiptX43,joined:CityStageAdvancedQualificationFrame?,layer:CAMetalLayer,depth:MTLTexture,
            completion:@escaping @Sendable (CityStageCommandCompletion)->Void,presented:(@Sendable (CityStageDrawablePresentation)->Void)?=nil)throws->CityPracticeStage.AdvancedMetalSubmission?{
        try stage.x43SubmitHeliosSharedDrawable(receipt,joined:joined,layer:layer,depth:depth,completion:completion,presented:presented)
    }
    #endif
}
#if HIGHWAY_CITY_STAGE_HOST_ONLY
extension CityPracticeStage {
    func x41VisualBindingForHost(run request:CityStageRun)throws->CityAdvancedVehiclePoseBinding {
        guard live(request),recoveryResources?.npcGround != nil else{throw X41VisualError.stale}
        return try CityAdvancedVehiclePoseBinding(session:session,lease:session.lease)
    }
    func x41VisualCurrentForHost(run request:CityStageRun,wanted:CityStageReadout)->Bool {
        live(request) && recoveryResources?.npcGround != nil && readout==wanted
    }
}
#endif

// Additive X44 structural material seam on the actual existing Stage owner.
// This does not claim an X43 attempt, remove any blocker, or authorize GPU.
extension CityPracticeStage {
    func x44CurrentHeliosMaterial(_ sourceReceipt:CityHeliosRenderReceiptX43)throws->CityHeliosProductMaterialFrameX44?{
        guard x43CurrentHeliosSource(sourceReceipt),let source=heliosX43Source else{return nil}
        let m=try source.x44Material.accepted(for:sourceReceipt.camera)
        guard m?.camera.id==sourceReceipt.camera.id,m?.material.words==sourceReceipt.materialWords,
              x43CurrentHeliosSource(sourceReceipt) else{return nil}
        return m
    }
    func x44AcceptsHeliosMaterial(_ m:CityHeliosProductMaterialFrameX44,source r:CityHeliosRenderReceiptX43)throws->Bool{
        guard let source=heliosX43Source,let current=try x44CurrentHeliosMaterial(r),current.id==m.id else{return false}
        return try source.x44Material.accepts(m)
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Exercise genuine duplicate source rejection; this creates no source.
    func x44DuplicateMaterialForHost(_ r:CityHeliosRenderReceiptX43)throws->Bool{
        guard x43CurrentHeliosSource(r),let s=heliosX43Source else{return false}
        return try s.x44Material.sample(r.camera) != nil
    }
    #endif
}
extension CityHeliosProductSession {
    func x44CurrentRenderMaterial(_ r:CityHeliosRenderReceiptX43)throws->CityHeliosProductMaterialFrameX44?{try stage.x44CurrentHeliosMaterial(r)}
    func x44AcceptsRenderMaterial(_ m:CityHeliosProductMaterialFrameX44,source r:CityHeliosRenderReceiptX43)throws->Bool{try stage.x44AcceptsHeliosMaterial(m,source:r)}
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    func x44DuplicateMaterialForHost(_ r:CityHeliosRenderReceiptX43)throws->Bool{try stage.x44DuplicateMaterialForHost(r)}
    #endif
}

/// Scope belongs to one exact existing Stage epoch and frozen physical
/// snapshot. No drive token, arbitrary pose, second scheduler or GPU owner.
struct CityPausedGarageScope:Equatable {
    fileprivate let id,stageID,epoch:UUID
    fileprivate let snapshot:CitySessionSnapshot
}
#if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
extension CityPracticeStage {
    private func openPausedGarageScope()->CityPausedGarageScope? {
        guard !acceptingFrame,phase == .paused(.user),run==nil,session.paused,
              pausedGarage==nil,let source=x33ViewOwners,source.sampled,source.admission != nil else{return nil}
        let scope=CityPausedGarageScope(id:UUID(),stageID:stageID,epoch:epoch,snapshot:session.snapshot)
        pausedGarage=scope
        return scope
    }
    /// Fresh view/material on the already-paused actual session. One
    /// admitted appearance generation and exact camera yaw, no dt advance.
    func pausedGarageFrame(_ scope:CityPausedGarageScope,generation:UInt64,yaw:Double,width:Int,height:Int)throws->CityStageAdvancedQualificationFrame? {
        guard x33VisualScope(nil,garage:scope),let source=x33ViewOwners,
              yaw.isFinite,abs(yaw)<=Double.pi,source.appearance.capture()?.generation==generation else{return nil}
        #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL
        try requireNoPendingMetal()
        #endif
        guard let material=try x33SampleMaterial(source,run:nil,garage:scope,yaw:yaw,dt:0,width:width,height:height),
              material.look.generation==generation else{return nil}
        return try x33JoinMaterial(source,run:nil,garage:scope,material:material)
    }
    /// Revokes candidate only; the same existing flight retains its
    /// immutable resources until actual terminal. Never touches physics.
    @discardableResult func closePausedGarage(_ scope:CityPausedGarageScope)->Bool {
        guard x33VisualScope(nil,garage:scope) else{return false}
        pausedGarage=nil;invalidateStageFrame();return true
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Actual source-only qualification, cannot acquire a Metal drawable.
    func openPausedGarageForHost()->CityPausedGarageScope? {openPausedGarageScope()}
    #endif
    #if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL
    func openPausedGarage(owner:UUID)throws->CityPausedGarageScope? {
        guard try advancedQualificationMetalReady(owner:owner)else{return nil}
        return openPausedGarageScope()
    }
    #if HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)
    func submitPausedGarageDrawable(_ frame:CityStageAdvancedQualificationFrame,scope:CityPausedGarageScope,layer:CAMetalLayer,depthTexture:MTLTexture,
         completion:@escaping @Sendable (MetalCompletion)->Void,presented:(@Sendable (MetalPresentation)->Void)?=nil)throws->AdvancedMetalSubmission? {
        guard frame.garage==scope,x33VisualScope(nil,garage:scope)else{return nil}
        return try x33SubmitDrawable(frame,layer:layer,depthTexture:depthTexture,completion:completion,presented:presented)
    }
    #endif
    #endif
}
#endif

#if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL && HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
extension CityPracticeStage {
    /// Actual installed GPU resource identity, never an externally chosen
    /// stage/epoch or guessed tick. Valid only for the existing frozen scope.
    func pausedGarageReceiptScope(_ scope:CityPausedGarageScope,owner:UUID,
            appearance:ZxcAppearanceSelectionOwner,store:ZxcAccessoryKitStore)throws->(NativeGaragePreviewReceiptGate.Scope,Int)? {
        guard x33VisualScope(nil,garage:scope),let source=x33ViewOwners,source.appearance===appearance,
              let snapshot=appearance.capture(),
              try appearance.withAccepted(snapshot,{current,_ in current===store})==true,
              case .advanced(let active)?=vehicleMetal,active.identity==owner,active.ready else{return nil}
        return (.init(stage:stageID,resourceOwner:owner,frameEpoch:epoch),scope.snapshot.ticks)
    }
}
#endif

#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE
extension CityPracticeStage {
    // Real private Stage session and exact same permission used by Metal.
    func parkedOwnerForHost(registry:CityTrafficRegistry,archive:CityParkedTrafficArchive,allowGarage:Bool)throws->CityParkedTrafficAuthority {
        try CityParkedTrafficAuthority(session:session,registry:registry,archive:archive,
            pausedScope:{[weak self] in allowGarage ? self?.parkedGarageScopeID : nil})
    }
}
#endif

/// Source-only receipt minted by the actual private Stage after one current
/// callback. It is not accepted by the existing compositor, a drawable or
/// a product Resume grant. Wet values are preserved rather than clamped.
#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
/// Host qualification only. No raw owner list or material can mint this
/// scope. The actual Stage has already authenticated both physical sources.
struct CityObserved91ReefSourceScope {
    fileprivate let archiveOwner:ObjectIdentifier
    fileprivate init(archive:CityTileArchive)throws {
        guard archive.scope == .qualifiedAsterionObserved91X49,archive.scope.extraEnabled,
              archive.matchedCollisionReceipt != nil,archive.archiveHeightBytes==0,
              archive.tileIDs==CityExpandedScopeSeal.observed91.ids,
              archive.staticCount==350,archive.streetCount==3275
        else{throw CityHeliosRenderFailureX43.scope}
        archiveOwner=ObjectIdentifier(archive)
    }
    func owner(_ readout:CityStageReadout)throws->Int {
        let s=readout.snapshot,b=s.pose.body,ids=readout.physicsTileIDs
        guard readout.phase == .running,readout.physicsQualification == .qualifiedLocalRecovery,
              b.x.isFinite,b.z.isFinite,(-1080..<1080).contains(b.x),(-1080..<1080).contains(b.z),
              let id=try? CityTileGrid.owner(b.x,b.z),ids.contains(id),
              (1...4).contains(ids.count),Set(ids).count==ids.count,
              readout.physicsHeightBytes==ids.count*CityTileGrid.tileBytes,
              ids.allSatisfy(CityExpandedScopeSeal.observed91.ids.contains),
              s.trafficHistory != nil,s.recoveryWarp != nil else{throw CityHeliosRenderFailureX43.scope}
        return id
    }
}
#endif

struct CityAsterionSourceFrame {
    fileprivate let owner:UUID,interval:CityHeliosRenderIntervalX43
    let camera:CityAdvancedChaseFrame
    let palette:CityAsterionSourcePalette.Value
    let population:CityAsterionPopulationFrame?
    let biomeAir:CityBiomeAir.Sample?
    let look:ZxcAppearanceSelectionOwner.Snapshot?
    var sourceID:UUID {interval.id}
    let materialWords:[SIMD4<Float>]
    let terrain:[CityTerrainVisualBin]
    var tick:Int{interval.readout.snapshot.ticks}
    var sourceReadout:CityStageReadout{interval.readout}
    var productionAvailable:Bool{false}
    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    fileprivate var observed91ReefScope:CityObserved91ReefSourceScope?=nil
    var observed91ReefSourceQualified:Bool {
        guard let scope=observed91ReefScope,population==nil else{return false}
        return (try? scope.owner(sourceReadout))==palette.owner
    }
    #endif
}
extension CityPracticeStage {
    @MainActor private final class AsterionFrameSource {
        let id=UUID(),run:CityStageRun
        let pose:CityAdvancedVehiclePoseBinding,camera:CityAdvancedChaseCamera,terrain:CityTerrainVisualResource
        let poseRun:CityAdvancedVehiclePoseBinding.Run
        let population:CityAsterionPopulationOwner?
        var receipt:CityAsterionSourceFrame?,clock=0.0,started=false
        var attempted:UUID?
        private var air=CityBiomeAir()
        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        fileprivate var observed91ReefScope:CityObserved91ReefSourceScope?
        #endif
        #if HIGHWAY_CITY_STAGE_HOST_ONLY
        private(set) var materialFrames=0,observedFrames=0
        #endif
        private struct Sampled {
            let frame:CityAdvancedChaseFrame,palette:CityAsterionSourcePalette.Value
            let air:CityBiomeAir,particles:CityBiomeAir.Sample?,clock:Double,tide:Double
        }
        init(run:CityStageRun,pose:CityAdvancedVehiclePoseBinding,terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld,population:CityAsterionPopulationOwner?,qualifiedShelters:Bool=false)throws{
            self.run=run;self.pose=pose;self.terrain=terrain;self.population=population
            poseRun=try pose.begin();camera=CityAdvancedChaseCamera(binding:pose,world:world,qualifiedShelters:qualifiedShelters)
        }
        func retire(){receipt=nil;population?.retire();try? camera.retire();try? pose.retire()}
        private func sample(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int)throws->Sampled{
            let s=i.readout.snapshot,dt=i.seconds,p=s.pose,b=p.body
            guard i.readout.physicsTileIDs.contains(try CityTileGrid.owner(b.x,b.z)),
                  started || dt==0 else{throw CityHeliosRenderFailureX43.scope}
            let palette:CityAsterionSourcePalette.Value
            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
            if let source=observed91ReefScope {
                palette=try CityAsterionSourcePalette.observed91(readout:i.readout,scope:source)
            }else{palette=try CityAsterionSourcePalette.sample(snapshot:s)}
            #else
            palette=try CityAsterionSourcePalette.sample(snapshot:s)
            #endif
            guard palette.words.count==16,
                  let f=try camera.sample(displaySeconds:dt,resetView:!started,width:width,height:height,reach:305.76,
                    poseRun:poseRun,pose:{[pose,poseRun] a,reset in try pose.sample(run:poseRun,displaySeconds:a,resetView:reset)}),
                  f.pose.pose.snapshot==s,f.displaySeconds==dt
            else{throw CityHeliosRenderFailureX43.stale}
            let next=clock+dt,tide=p.time*0.31
            guard next.isFinite,next>=clock,next<=1_000_000,tide.isFinite,tide>=0,tide<=1_000_000 else{throw CityHeliosRenderFailureX43.sourceDiscontinuity}
            var candidateAir=air
            let particles=try candidateAir.update(z:b.z,masks:palette.masks,clock:next,eco:true)
            return .init(frame:f,palette:palette,air:candidateAir,particles:particles,clock:next,tide:tide)
        }
        private func commit(_ candidate:Sampled){
            air=candidate.air;clock=candidate.clock;started=true
        }
        /// No drawable, material arrays, terrain bins, population, or
        /// source-frame receipt on a skipped callback. Camera and air
        /// continue on the exact same timeline as a drawn callback.
        func observe(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int)throws {
            let c=try sample(i,width:width,height:height)
            guard try camera.withAccepted(c.frame,{_ in true})==true else{throw CityHeliosRenderFailureX43.stale}
            commit(c);receipt=nil
            #if HIGHWAY_CITY_STAGE_HOST_ONLY
            observedFrames+=1
            #endif
        }
        func prepare(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int,hunt:NativeRelicHunt?=nil)throws->CityAsterionSourceFrame{
            let s=i.readout.snapshot,c=try sample(i,width:width,height:height)
            let palette=c.palette,particles=c.particles,next=c.clock,tide=c.tide
            guard let result=try camera.withAccepted(c.frame,{ actual -> CityAsterionSourceFrame in
                let eye=actual.view.eye,m=actual.pose.pose.sprung,v=palette.words
                let y=0.680/2+0.690/2,z=2.230/2+2.228/2
                let lamp=SIMD4(Float(m.position.x+y*m.up.x+z*m.back.x),Float(m.position.z+y*m.up.z+z*m.back.z),Float(m.right.x),Float(m.right.z))
                // Original clear stock Eco source material; source clock is
                // callback time, tide is committed physical time. No raw
                // source oracle or arbitrary caller-supplied uniform enters.
                let words:[SIMD4<Float>]=[SIMD4(Float(eye.x),Float(eye.y),Float(eye.z),0),SIMD4(v[0],v[1],v[2],0),SIMD4(v[3],v[4],v[5],0),SIMD4(v[6],v[7],v[8],0),.zero,SIMD4(v[9],v[10],v[11],0),lamp,
                    SIMD4(Float(0.520/2+0.760/2),10.6,0,0),.zero,SIMD4(Float(actual.pose.pose.braking),0,0,0),.zero,.zero,SIMD4(Float(next),Float(tide),v[12],v[13]),SIMD4(305.76,660.04,v[14],0),SIMD4(0,0,0,38),.zero]
                let bins=try terrain.selection.select(actual.terrainInput)
                var f=CityAsterionSourceFrame(owner:id,interval:i,camera:actual,palette:palette,population:try population?.prepare(actual,snapshot:s,air:particles,hunt:hunt),biomeAir:particles,look:try population?.captureLook(),materialWords:words,terrain:bins)
                #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
                f.observed91ReefScope=observed91ReefScope
                #endif
                return f
            })else{throw CityHeliosRenderFailureX43.stale}
            commit(c);receipt=result
            #if HIGHWAY_CITY_STAGE_HOST_ONLY
            materialFrames+=1
            #endif
            return result
        }
    }
    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
    func observeDrawableInterval(run request:CityStageRun,width:Int,height:Int)throws->Bool{
        guard live(request),let source=asterionFrameSource,let i=heliosX43Interval,source.run==request,
              i.run==request,i.stageID==stageID,i.epoch==epoch,i.readout==readout else{return false}
        heliosX43Interval=nil
        acceptingFrame=true;defer{acceptingFrame=false}
        do{
            try source.observe(i,width:width,height:height)
            return true
        }catch{x43DropSource();throw error}
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    func sourceWorkCountsForHost()->(materials:Int,observed:Int)?{
        guard let source=asterionFrameSource else{return nil}
        return (source.materialFrames,source.observedFrames)
    }
    #endif
    func drawableIdentity(_ f:CityAsterionSourceFrame,resourceOwner:UUID)throws->CityStageCommandIdentity {
        guard acceptingFrame,asterionSceneCurrent(f),asterionFrameSource?.attempted==f.interval.id else{throw CityHeliosRenderFailureX43.stale}
        return .init(id:UUID(),stageID:stageID,ownerID:resourceOwner,frameEpoch:epoch,tick:f.tick,viewID:f.camera.id,presentationRequested:true,materialID:f.sourceID)
    }
    func acceptsDrawableStart(_ p:CityAsterionDisplayedPermit)->Bool {
        guard live(p.run),let f=asterionFrameSource?.receipt,asterionSceneCurrent(f),
              asterionFrameSource?.attempted==f.interval.id else{return false}
        let i=p.shown.identity
        return i.stageID==stageID && i.frameEpoch==epoch && i.tick==readout.snapshot.ticks &&
            i.viewID==f.camera.id && i.materialID==f.sourceID && i.presentationRequested && p.shown.presentedTime>0
    }
    #endif
    func openAsterionSource(run request:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool{
        // Mutually exclusive with the old X43 source, on the real qualified
        // physical owner only. No implicit opening in the shipped app.
        let scope=recoveryResources?.archive.scope
        #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        let damage=scope?.damageFamily==true && scope?.extraEnabled==true
        #else
        let damage=false
        #endif
        guard live(request),scope == .qualifiedAsterionX44 || damage,
              !heliosX43SeenInterval,!heliosX43Offered,heliosX43Source==nil,asterionFrameSource==nil else{return false}
        heliosX43Offered=true
        let world=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:obstacles)
        let pose=try CityAdvancedVehiclePoseBinding(session:session,lease:session.lease)
        guard let physical=recoveryResources else{throw CityHeliosRenderFailureX43.scope}
        let owner=try population.map{try CityAsterionPopulationOwner(assets:$0,session:session,physicalArchive:physical.archive,registry:physical.registry,terrain:terrain,world:world)}
        asterionFrameSource=try AsterionFrameSource(run:request,pose:pose,terrain:terrain,world:world,population:owner,qualifiedShelters:damage)
        return true
    }
    func prepareAsterionSource(run request:CityStageRun,width:Int,height:Int)throws->CityAsterionSourceFrame?{
        guard live(request),let source=asterionFrameSource,let i=heliosX43Interval,source.run==request,
              i.run==request,i.stageID==stageID,i.epoch==epoch,i.readout==readout else{return nil}
        heliosX43Interval=nil
        acceptingFrame=true;defer{acceptingFrame=false}
        do{
            #if HIGHWAY_CITY_EXPANDED_RELICS
            let result=try source.prepare(i,width:width,height:height,hunt:relicProgress?.visualHunt)
            #else
            let result=try source.prepare(i,width:width,height:height)
            #endif
            guard result.camera.pose.physicalOwner==ObjectIdentifier(session),result.sourceReadout==readout,
                  asterionFrameSource===source else{throw CityHeliosRenderFailureX43.stale}
            return result
        }catch{x43DropSource();throw error}
    }
    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool{
        guard live(receipt.interval.run) else{return false}
        return asterionSceneCurrent(receipt)
    }
    private func asterionSceneCurrent(_ receipt:CityAsterionSourceFrame)->Bool{
        guard phase == .running,run==receipt.interval.run,let source=asterionFrameSource,source.id==receipt.owner,
              source.receipt?.interval.id==receipt.interval.id,receipt.interval.stageID==stageID,
              receipt.interval.epoch==epoch,receipt.sourceReadout==readout,
              receipt.camera.pose.physicalOwner==ObjectIdentifier(session) else{return false}
        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        if let reef=receipt.observed91ReefScope {
            guard receipt.observed91ReefSourceQualified,let admitted=source.observed91ReefScope,
                  reef.archiveOwner==admitted.archiveOwner,
                  let archive=recoveryResources?.archive,reef.archiveOwner==ObjectIdentifier(archive)
            else{return false}
        }
        #endif
        if let frame=receipt.population{guard source.population?.current(frame)==true,source.population?.acceptsLook(receipt.look)==true else{return false}}
        return (try? source.camera.withAccepted(receipt.camera,{_ in true}))==true
    }
    /// Actual Stage guard, one attempt per source receipt, including a
    /// thrown/rejected encoding. No draw/commit/present is performed here.
    func withAsterionScene<T>(_ receipt:CityAsterionSourceFrame,
        _ body:@MainActor (CityAsterionScenePacket,CityTrafficFullContextAuthority,CityTrafficFullContextAuthority.Run,@MainActor ()->Bool)throws->T)throws->T? {
        guard acceptsAsterionSource(receipt),let source=asterionFrameSource,let pop=source.population,
              source.attempted != receipt.interval.id else{return nil}
        source.attempted=receipt.interval.id
        acceptingFrame=true;defer{acceptingFrame=false}
        @MainActor func current()->Bool {
            acceptingFrame && asterionFrameSource===source && source.attempted==receipt.interval.id
                && asterionSceneCurrent(receipt)
        }
        guard current() else{return nil}
        let packet=try CityAsterionScenePacket(source:receipt,mesh:source.terrain)
        let result=try pop.withTraffic(receipt.population?.traffic){authority,r in
            try body(packet,authority,r,current)
        }
        return current() ? result:nil
    }
}
#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
extension CityPracticeStage {
    fileprivate func openObserved91ReefSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data)throws->Bool {
        guard live(run),let archive=recoveryResources?.archive else{return false}
        let scope=try CityObserved91ReefSourceScope(archive:archive)
        guard try openAsterionSource(run:run,terrain:terrain,obstacles:obstacles,population:nil),
              let source=asterionFrameSource,source.population==nil else{return false}
        source.observed91ReefScope=scope
        return true
    }
    fileprivate func observed91ReefPaletteForHost(run:CityStageRun)throws->CityAsterionSourcePalette.Value? {
        guard live(run),let source=asterionFrameSource,let scope=source.observed91ReefScope,
              let i=heliosX43Interval,i.run==run,i.stageID==stageID,i.epoch==epoch,
              i.readout==readout,let archive=recoveryResources?.archive,
              scope.archiveOwner==ObjectIdentifier(archive) else{return nil}
        return try CityAsterionSourcePalette.observed91(readout:i.readout,scope:scope)
    }
    fileprivate func withObserved91ReefSource<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityAsterionSourceFrame)throws->T)throws->T? {
        guard f.observed91ReefSourceQualified,acceptsAsterionSource(f),
              asterionFrameSource?.population==nil else{return nil}
        let result=try body(f)
        return acceptsAsterionSource(f) ? result:nil
    }
}
extension CityHeliosProductSession {
    func openObserved91ReefSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data)throws->Bool {
        guard gate == .physicalQualificationOnly,activeRun==run,!presentationAvailable else{return false}
        return try stage.openObserved91ReefSource(run:run,terrain:terrain,obstacles:obstacles)
    }
    func observed91ReefPaletteForHost(run:CityStageRun)throws->CityAsterionSourcePalette.Value? {
        guard gate == .physicalQualificationOnly,activeRun==run,!presentationAvailable else{return nil}
        return try stage.observed91ReefPaletteForHost(run:run)
    }
    func withObserved91ReefSource<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityAsterionSourceFrame)throws->T)throws->T? {
        guard gate == .physicalQualificationOnly,activeRun != nil,!presentationAvailable else{return nil}
        return try stage.withObserved91ReefSource(f,body)
    }
}
#endif
extension CityHeliosProductSession {
    func openAsterionSource(run:CityStageRun,terrain:CityTerrainVisualResource,obstacles:Data,population:CityAsterionPopulationAssets?=nil)throws->Bool{
        guard activeRun==run else{return false}
        return try stage.openAsterionSource(run:run,terrain:terrain,obstacles:obstacles,population:population)
    }
    func prepareAsterionSource(run:CityStageRun,width:Int,height:Int)throws->CityAsterionSourceFrame?{
        guard activeRun==run else{return nil}
        return try stage.prepareAsterionSource(run:run,width:width,height:height)
    }
    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool{stage.acceptsAsterionSource(receipt)}
    func withAsterionScene<T>(_ receipt:CityAsterionSourceFrame,
        _ body:@MainActor (CityAsterionScenePacket,CityTrafficFullContextAuthority,CityTrafficFullContextAuthority.Run,@MainActor ()->Bool)throws->T)throws->T? {
        guard activeRun != nil else{return nil}
        return try stage.withAsterionScene(receipt,body)
    }
}

/// Optional read-only source evidence. The actual Stage and its same current
/// camera bind every layer; missing dynamic shader kinds remain explicit.
struct CityAsterionPopulationAssets {
    let facades:CityHeliosFacadeSupplement,skyline:CitySkylineVisualResources,palms:CityAdvancedPalmCatalogue
    let parked:CityParkedTrafficArchive?
    let appearance:ZxcAppearanceSelectionOwner?
    let decoration:CityAsterionDecorationAssets?
    init(facades:CityHeliosFacadeSupplement,skyline:CitySkylineVisualResources,palms:CityAdvancedPalmCatalogue,
         parked:CityParkedTrafficArchive?=nil,appearance:ZxcAppearanceSelectionOwner?=nil,decoration:CityAsterionDecorationAssets?=nil) {
        self.facades=facades;self.skyline=skyline;self.palms=palms;self.parked=parked;self.appearance=appearance;self.decoration=decoration
    }
}
struct CityAsterionPopulationFrame {
    let facades:CityHeliosFacadeHostPlan,skyline:[CitySkylineInstance],palms:CityAdvancedPalmCatalogue.Selection,traffic:CityTrafficFullContextAuthority.Frame
    let parked:CityParkedTrafficAuthority.Frame?
    let decoration:CityAsterionDecorationFrame?
    var productionAvailable:Bool{false}
}
@MainActor private final class CityAsterionPopulationOwner {
    private let assets:CityAsterionPopulationAssets,skyline:CitySkylineSelector,traffic:CityTrafficFullContextAuthority
    private let run:CityTrafficFullContextAuthority.Run
    private let parked:CityParkedTrafficAuthority?,parkedRun:CityParkedTrafficAuthority.Run?
    private let decor:CityAsterionDecorationOwner?
    init(assets:CityAsterionPopulationAssets,session:CityVehicleSession,physicalArchive:CityTileArchive,registry:CityTrafficRegistry,terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld)throws {
        guard assets.facades.asterion != nil,physicalArchive.scope == .qualifiedAsterionX44 || physicalArchive.scope.damageFamily,
              assets.palms.matchesPhysicalArchive(physicalArchive) else{throw CityHeliosRenderFailureX43.scope}
        self.assets=assets;skyline=CitySkylineSelector(resource:assets.skyline);decor=try assets.decoration.map{try CityAsterionDecorationOwner($0,facades:assets.facades,world:world)}
        traffic=try CityTrafficFullContextAuthority(session:session,registry:registry,resource:terrain)
        run=try traffic.begin()
        if let pack=assets.parked {
            let p=try CityParkedTrafficAuthority(session:session,registry:registry,archive:pack)
            parked=p;parkedRun=try p.begin()
        }else{parked=nil;parkedRun=nil}
    }
    func retire(){traffic.retire();parked?.retire()}
    func captureLook()throws->ZxcAppearanceSelectionOwner.Snapshot? {
        guard let appearance=assets.appearance else{return nil}
        guard let look=appearance.capture(),look.prepared.descriptor.vehicleID==31 else{throw CityHeliosRenderFailureX43.stale}
        return look
    }
    func acceptsLook(_ look:ZxcAppearanceSelectionOwner.Snapshot?)->Bool {
        if let appearance=assets.appearance{return look.map{appearance.accepts($0)}==true}
        return look==nil
    }
    func withTraffic<T>(_ frame:CityTrafficFullContextAuthority.Frame?,
        _ body:(CityTrafficFullContextAuthority,CityTrafficFullContextAuthority.Run)throws->T)throws->T? {
        guard let frame,traffic.matchesCurrent(frame,run:run,query:frame.query) else{return nil}
        let value=try body(traffic,run)
        return traffic.matchesCurrent(frame,run:run,query:frame.query) ? value:nil
    }
    func current(_ frame:CityAsterionPopulationFrame)->Bool {
        guard traffic.matchesCurrent(frame.traffic,run:run,query:frame.traffic.query) else{return false}
        if let parked,let parkedRun,let p=frame.parked{return parked.matchesCurrent(p,run:parkedRun,query:p.query)}
        return parked==nil && frame.parked==nil
    }
    func prepare(_ camera:CityAdvancedChaseFrame,snapshot s:CitySessionSnapshot,air:CityBiomeAir.Sample?,hunt:NativeRelicHunt?=nil)throws->CityAsterionPopulationFrame {
        let input=camera.terrainInput,view=camera.view
        guard camera.pose.pose.snapshot==s,input.tick==s.ticks,input.x==s.pose.body.x,input.z==s.pose.body.z else{throw CityHeliosRenderFailureX43.stale}
        let facades=try CityHeliosFacadeHostPlan(pack:assets.facades,input:input,clip:view.glClip,asterion:true)
        let distant=try skyline.select(.init(eye:view.eye,planes:view.planes,reach:input.reach,horizon:660.04))
        let hits=try assets.palms.palmEvents(s.streetHistory,time:s.pose.time)
        let palms=try assets.palms.project(input,time:s.pose.time,hits:hits)
        let query=CityTrafficVisualQuery(reach:input.reach,eco:true,quiet:true,planes:view.planes.map{.init(x:$0[0],y:$0[1],z:$0[2],c:$0[3])})
        let moving=try traffic.capture(query,run:run)
        guard traffic.matchesCurrent(moving,run:run,query:query),moving.stamp.ticks==s.ticks else{throw CityHeliosRenderFailureX43.stale}
        let parkedFrame:CityParkedTrafficAuthority.Frame?
        if let parked,let parkedRun {
            let p=try parked.capture(query,run:parkedRun)
            guard p.stamp.physicalOwner==camera.pose.physicalOwner,p.stamp.tick==s.ticks,
                  parked.matchesCurrent(p,run:parkedRun,query:query) else{throw CityHeliosRenderFailureX43.stale}
            parkedFrame=p
        }else{parkedFrame=nil}
        return .init(facades:facades,skyline:distant,palms:palms,traffic:moving,parked:parkedFrame,decoration:try decor?.prepare(camera,s:s,air:air,hunt:hunt))
    }
}

#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
extension CityPracticeStage {
    fileprivate var matchedStageCollisionWitness:CityMatchedStageCollisionWitness?{session.matchedStageCollisionWitness}
}
extension CityHeliosProductSession {
    var matchedStageCollisionWitness:CityMatchedStageCollisionWitness?{stage.matchedStageCollisionWitness}
}
#endif

#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE
// Only appended to a disposable host test source file. Same actual product
// Orbital constructor and scope, but explicitly physical-only qualification;
// no preview drawable, first-present permit or product input grant.
extension CityHeliosProductSession {
    static func qualifySelectedOrbitalHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,domain:CityExpandedWorldDomain,
         streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard domain != .base36,domain.available,physical.scope==domain.scope else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.orbital,streamDigest:streamDigest,digest:digest,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:189,orbitalWitness:true)
    }
    func observeSelectedOrbitalHost(run captured:CityStageRun,width:Int,height:Int)throws->Bool{
        guard gate == .physicalQualificationOnly,run==captured,!presentationAvailable else{return false}
        return try stage.observeDrawableInterval(run:captured,width:width,height:height)
    }
}
#endif


#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
extension CityAsterionSourceFrame {
    func matchesObserved91ReefArchive(_ archive:CityTileArchive)->Bool {
        guard observed91ReefSourceQualified,let scope=observed91ReefScope else{return false}
        return scope.archiveOwner==ObjectIdentifier(archive)&&archive.scope == .qualifiedAsterionObserved91X49&&archive.matchedCollisionReceipt != nil
    }
}
extension CityPracticeStage {
    fileprivate func withObserved91ReefArchive<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityAsterionSourceFrame,CityTileArchive)throws->T)throws->T? {
        guard f.observed91ReefSourceQualified,acceptsAsterionSource(f),let scope=f.observed91ReefScope,let archive=recoveryResources?.archive,scope.archiveOwner==ObjectIdentifier(archive),archive.scope == .qualifiedAsterionObserved91X49,archive.matchedCollisionReceipt != nil else{return nil}
        let result=try body(f,archive)
        return acceptsAsterionSource(f) ? result:nil
    }
}
extension CityHeliosProductSession {
    func withObserved91ReefArchive<T>(_ f:CityAsterionSourceFrame,_ body:@MainActor (CityAsterionSourceFrame,CityTileArchive)throws->T)throws->T? {
        guard gate == .physicalQualificationOnly,activeRun != nil,!presentationAvailable else{return nil}
        return try stage.withObserved91ReefArchive(f,body)
    }
}
#endif
