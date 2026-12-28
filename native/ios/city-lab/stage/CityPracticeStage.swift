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
    /// Original fixed visual archive (and legacy physical archive).
    private let archive:CityTileArchive
    /// Separate authenticated physical archive/registry ONLY for the named
    /// X24 route. This value never creates another session or visual cache.
    private struct RecoveryResources {
        let archive:CityTileArchive
        let registry:CityTrafficRegistry
        init(_ assets:CityStageQualifiedRecoveryAssets)throws {
            archive=try CityTileArchive(data:assets.world,scope:.qualifiedWest)
            registry=try CityTrafficRegistry(data:assets.trafficRegistry)
        }
    }
    private let recoveryResources:RecoveryResources?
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
    private var run:CityStageRun?
    private var epoch=UUID()
    private var clock=TickClock()
    private var raw=CityPracticeStage.neutral
    private var acceptingFrame=false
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
    private struct VehicleMetalOwners {
        let identity:UUID
        let queue:MTLCommandQueue
        let scene:NativeCityCompositeMetal
        let vehicle:NativeCityVehicleDraw
        let drawableLayer:CAMetalLayer?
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
        private let latch:CityStageTerminalLatch
        private var command:MTLCommandBuffer?
        private var retained:VehicleMetalOwners?
        private var drain:(UUID,UUID,@MainActor @Sendable (CityStageDrainReceipt)->Void)?
        init(identity:CityStageCommandIdentity,command:MTLCommandBuffer,owners:VehicleMetalOwners) {
            self.identity=identity;self.command=command;retained=owners;latch=CityStageTerminalLatch(identity)
        }
        func attachCompletion(_ completion:@escaping @Sendable (MetalCompletion)->Void) {
            guard let command else{preconditionFailure("flight without command")}
            let expected=ObjectIdentifier(command),key=identity,latch=self.latch
            command.addCompletedHandler{[self] exact in
                guard ObjectIdentifier(exact)==expected else{return}
                let status:CityStageCommandStatus
                switch exact.status {case .completed:status = .completed;case .error:status = .failed;default:return}
                let receipt=MetalCompletion(identity:key,status:status)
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
            guard let terminal=latch.terminal else{return false}
            command=nil;retained=nil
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
    private func invalidateStageFrame() {
        epoch=UUID()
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
        guard !acceptingFrame,case .paused = phase,phase != .paused(.materialUnavailable) else{throw CityStageError.invalidTransition}
        try session.resume(lease:session.lease)
        clearEpoch()
        let next=CityStageRun(token:UUID());run=next;phase = .running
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
        guard seconds.isFinite,seconds>=0,seconds<=Self.maxCallbackGap else {
            freeze(.paused(.interruptedGap));return .init(due:0,committed:0,discarded:0,readout:readout)
        }
        let due=clock.add(seconds)
        guard (0...Self.maxTicksPerCallback).contains(due) else{
            freeze(.paused(.interruptedGap));return .init(due:0,committed:0,discarded:0,readout:readout)
        }
        if due>0,let sampleInput {
            // Same synchronous handoff guard used for frame acceptance:
            // sampling cannot reenter step, input, phase or owner changes.
            acceptingFrame=true
            let sampled:PassAssistCommand
            do{sampled=try sampleInput()}
            catch{acceptingFrame=false;freeze(.paused(.invalidInput));return .init(due:due,committed:0,discarded:due,readout:readout)}
            acceptingFrame=false
            guard live(request),Self.validInput(sampled) else{freeze(.paused(.invalidInput));return .init(due:due,committed:0,discarded:due,readout:readout)}
            raw=sampled
        }
        let batch=raw // one immutable raw value for every due tick
        var done=0
        for _ in 0..<due {
            do {
                // The exact source-qualified hysteresis from X24 applies
                // per real committed physics tick, BEFORE the next step,
                // not to camera position or visual residency. A failed
                // neighbor admission/step never changes committed physics.
                if recoveryResources != nil {
                    let x=session.snapshot.pose.body.x
                    let wanted=x < -105 ? Self.westPhysicsTiles:x > -95 ? CityTileGrid.scopeIDs:session.tileIDs
                    if wanted != session.tileIDs {_=try session.admit(wanted,lease:session.lease)}
                }
                _=try session.step(batch,lease:session.lease);done+=1
            }catch{freeze(.refused(refusal(error)));return .init(due:due,committed:done,discarded:due-done,readout:readout)}
        }
        if done>0 {invalidateStageFrame()}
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
        guard !acceptingFrame else{throw CityStageError.invalidTransition}
        switch phase {case .paused,.refused:break;default:throw CityStageError.invalidTransition}
        let fresh=try Self.makeSession(archive:archive,start:.orbital,trig:trig,wallPolicy:wallPolicy,recovery:recoveryResources)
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
         drawable:CAMetalDrawable?=nil,completion:@escaping @Sendable (MetalCompletion)->Void,
         presented:(@Sendable (MetalPresentation)->Void)?=nil) {
        let flight=MetalFlight(identity:identity,command:command,owners:owner)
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
            let installed=VehicleMetalOwners(identity:UUID(),queue:queue,scene:scenery,vehicle:car,drawableLayer:nil)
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
            let key=submissionIdentity(installed,tick:car.tick,viewID:nil,drawable:false)
            let receipt=MetalSubmission(commandIdentity:key,scene:scenery,vehicle:car)
            commitMetal(command,owner:installed,identity:key,completion:completion);return receipt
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
            let installed=VehicleMetalOwners(identity:UUID(),queue:queue,scene:scenery,vehicle:car,drawableLayer:drawableLayer)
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
        target:(VehicleMetalOwners)throws->ChaseTarget)throws->ChaseMetalSubmission? {
        try withBoundChaseScene(frame,authority:authority,width:width,height:height){paired,view,scene,_,owner,uniform in
            guard let installed=vehicleMetal else{throw CityStageError.unavailableOwner}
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
            let key=submissionIdentity(installed,tick:car.tick,viewID:view.id,drawable:destination.drawable != nil,materialID:authority.materialID)
            let receipt=ChaseMetalSubmission(commandIdentity:key,viewID:view.id,sceneIdentity:scenery.identity,
                                            terrain:scenery.terrain,palms:scenery.palms,physicalPalmIDs:scenery.physicalPalmIDs,vehicle:car)
            // Presentation and commit are exclusively inside this stage and
            // only after the full actual scene/car/encoder/epoch receipt.
            commitMetal(command,owner:installed,identity:key,drawable:destination.drawable,completion:completion,presented:presented);return receipt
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
            guard let installed=vehicleMetal else{throw CityStageError.unavailableOwner}
            try requireNoPendingMetal()
            guard let command=installed.queue.makeCommandBuffer(),let encoder=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityVehicleDrawError.gpu}
            let receipt:NativeCityCompositeMetal.Receipt?
            do{receipt=try installed.scene.encodeChase(encoder,shared:paired.shared,view:view,sourceUniform:uniform,width:width,height:height)}
            catch{encoder.endEncoding();throw error}
            guard let receipt,receipt.matchesChase(view.id,encoder:encoder),receipt.identity==scene.resource else{encoder.endEncoding();throw CityStageError.staleSubmission}
            encoder.endEncoding()
            let key=submissionIdentity(installed,tick:frame.readout.snapshot.ticks,viewID:view.id,drawable:false)
            commitMetal(command,owner:installed,identity:key,completion:{completion($0.completed)});return true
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
            guard let installed=vehicleMetal else{throw CityStageError.unavailableOwner}
            try requireNoPendingMetal()
            guard let command=installed.queue.makeCommandBuffer(),let encoder=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityVehicleDrawError.gpu}
            let scene:NativeCityCompositeMetal.Receipt?
            do{scene=try installed.scene.encode(encoder,replay:replay,plan:plan,sourceUniform:sourceUniform,width:width,height:height)}
            catch{encoder.endEncoding();throw error}
            encoder.endEncoding()
            guard scene != nil else{throw CityStageError.staleSubmission}
            let key=submissionIdentity(installed,tick:frame.readout.snapshot.ticks,viewID:nil,drawable:false)
            commitMetal(command,owner:installed,identity:key,completion:{completion($0.completed)});return true
        }
    }
    #endif
    #endif
}
