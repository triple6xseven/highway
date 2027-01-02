#if HIGHWAY_RESTRICTED_PRACTICE
import Foundation
import MetalKit
import QuartzCore
import simd
import os

private struct NativeSceneUniforms {
    var viewProjection: simd_float4x4
    var model: simd_float4x4
    var eye: SIMD4<Float>
    var sun: SIMD4<Float>
    var carCenter: SIMD4<Float>
    var carAxes: SIMD4<Float>
    var carShadow: SIMD4<Float>
}

private struct NativeSkyUniforms {
    var forward: SIMD4<Float>
    var right: SIMD4<Float>
    var up: SIMD4<Float>
    var sun: SIMD4<Float>
    var lens: SIMD4<Float>
}

// The recorded presentation remains the default. The other lane accepts
// only the already restricted binding; this enum does not start physics.
enum NativeRendererMode {
    case recorded
    case restrictedLive(ZxcSportTouchBinding)
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    case switchbackAcademy(NativeAcademyTouchBinding,NativeAcademyStageResources)
    #endif
}

/// Proof of permanent admission closure and actual terminal GPU callbacks.
/// A failed GPU callback is still a completed GPU frame for the drain count.
/// Abandoned frames acquired admission but never committed a GPU command.
struct NativeRendererRetirementReceipt: Equatable, Sendable {
    let admittedFrames: Int
    let completedGPUFrames: Int
    let abandonedFrames: Int
    let failedGPUFrames: Int
    let inFlightFrames: Int
    let admissionClosed: Bool
    let delegateDetached: Bool
    let callbacksDetached: Bool
    let modeResourcesReleased: Bool

    var fullyRetired: Bool {
        admissionClosed && delegateDetached && callbacksDetached && modeResourcesReleased &&
        inFlightFrames == 0 && admittedFrames == completedGPUFrames + abandonedFrames &&
        failedGPUFrames <= completedGPUFrames
    }
}

// GPU callback proof is separate from view/callback/resource detachment,
// which only the MainActor renderer is able to attest after await.
private struct NativeRenderDrainCounts: Sendable {
    let admittedFrames: Int
    let completedGPUFrames: Int
    let abandonedFrames: Int
    let failedGPUFrames: Int
    let inFlightFrames: Int
    let admissionClosed: Bool
}

// BEGIN PORTABLE DRAWABLE BACKGROUND EPOCH
/// One background resource reclamation request per exact existing view run.
/// This never authorizes rendering or mutates a physics/lifecycle lease.
private struct NativeDrawableReleaseEpoch {
    private enum State {case vacant,waiting(UUID),resolved(UUID)}
    private var state:State = .vacant
    mutating func request()->UUID? {
        guard case .vacant=state else{return nil}
        let ticket=UUID();state = .waiting(ticket);return ticket
    }
    mutating func revoke()->UUID? {
        let waiting:UUID?
        if case .waiting(let id)=state{waiting=id}else{waiting=nil}
        state = .vacant;return waiting
    }
    // Consume this exact notification once, including a refused release.
    // A resumed/new view can never be touched by a stale idle signal.
    mutating func resolve(_ id:UUID,stillBackground:Bool,sameView:Bool,paused:Bool,idle:Bool)->Bool {
        guard case .waiting(let current)=state,current==id else{return false}
        state = .resolved(id)
        return stillBackground && sameView && paused && idle
    }
}
// END PORTABLE DRAWABLE BACKGROUND EPOCH

// Only the small independent completion token outlives each submitted frame.
// A saturated device or contended counter skips admission immediately. No
// semaphore waiting for a GPU permit, no device wait on the main actor.
private final class NativeRenderCompletion: @unchecked Sendable {
    private typealias Waiter = CheckedContinuation<NativeRenderDrainCounts, Never>
    private typealias Delivery = (NativeRenderDrainCounts, [Waiter])
    private let lock = NSLock()
    private var ready = false
    private var warned = false
    private var retired = false
    private var liveFailureEpoch: UInt64 = 0
    private var refusedLiveEpoch: UInt64?
    private var admitted = 0
    private var completed = 0
    private var abandoned = 0
    private var failed = 0
    private var inFlight = 0
    private var drainWaiters: [Waiter] = []
    // One optional observation of the SAME actual admitted-frame count.
    // Distinct from permanent worker retirement: can be revoked while the
    // app is inactive, with no wait or second command admission authority.
    private struct IdleSignal {
        let id:UUID
        let notify:@Sendable(UUID)->Void
    }
    private var idleSignal:IdleSignal?
    private let vehicleID: Int
    private let liveMode: Bool
    private let log = Logger(subsystem: "io.github.triple6xseven.highway.nativeprototype", category: "render")

    init(vehicleID: Int, liveMode: Bool) { self.vehicleID = vehicleID; self.liveMode = liveMode }

    func tryAcquire() -> Bool {
        guard lock.try() else { return false }
        defer { lock.unlock() }
        guard !retired, (!liveMode || refusedLiveEpoch != liveFailureEpoch),
              inFlight < 3, admitted < Int.max else { return false }
        admitted += 1
        inFlight += 1
        return true
    }

    private func receiptLocked() -> NativeRenderDrainCounts {
        precondition(admitted == completed + abandoned + inFlight && failed <= completed)
        return .init(admittedFrames: admitted, completedGPUFrames: completed,
                     abandonedFrames: abandoned, failedGPUFrames: failed, inFlightFrames: inFlight, admissionClosed: retired)
    }

    /// A background pause only needs the existing real idle census.  An
    /// already idle completion owner notifies immediately; callback code
    /// never executes under the counter lock.
    func observeIdle(_ id:UUID,notify:@escaping @Sendable(UUID)->Void)->Bool {
        let signal=IdleSignal(id:id,notify:notify)
        lock.lock()
        guard !retired,idleSignal==nil else{lock.unlock();return false}
        if inFlight==0 {lock.unlock();signal.notify(signal.id)}
        else{idleSignal=signal;lock.unlock()}
        return true
    }
    func cancelIdle(_ id:UUID) {
        lock.lock()
        if idleSignal?.id==id{idleSignal=nil}
        lock.unlock()
    }
    func idleForDrawableRelease()->Bool {
        lock.lock();defer{lock.unlock()}
        return !retired && inFlight==0
    }
    private func idleLocked()->IdleSignal? {
        guard !retired,inFlight==0,let signal=idleSignal else{return nil}
        idleSignal=nil;return signal
    }
    private func deliverIdle(_ signal:IdleSignal?) {
        if let signal{signal.notify(signal.id)}
    }
    private func drainedLocked() -> Delivery? {
        guard retired, inFlight == 0, !drainWaiters.isEmpty else { return nil }
        let waiters = drainWaiters
        drainWaiters.removeAll(keepingCapacity: false)
        return (receiptLocked(), waiters)
    }

    private func deliver(_ delivery: Delivery?) {
        guard let (receipt, waiters) = delivery else { return }
        // Never resume an async stage transition while holding the counter
        // lock. A continuation may immediately schedule the main actor.
        for waiter in waiters { waiter.resume(returning: receipt) }
    }

    func abandon() {
        lock.lock()
        precondition(inFlight > 0)
        inFlight -= 1
        abandoned += 1
        let delivery = drainedLocked(),idle=idleLocked()
        lock.unlock()
        deliver(delivery);deliverIdle(idle)
    }

    // Count every GPU terminal callback, even stale/released generations.
    // Only the epoch actually owning this submission can refuse its next
    // admission. Return each active failure for the exact captured callback;
    // MainActor owns the final per-epoch terminal transition and delivery.
    @discardableResult
    func complete(_ command: MTLCommandBuffer, liveEpoch: UInt64? = nil) -> String? {
        let succeeded = command.status == .completed
        let detail: String? = succeeded ? nil : (command.error?.localizedDescription ?? "unknown command-buffer failure")
        lock.lock()
        precondition(inFlight > 0)
        inFlight -= 1
        completed += 1
        let currentLive = liveMode && liveEpoch == liveFailureEpoch
        if !succeeded {
            failed += 1
            // Stop new admission immediately on a real failure of this
            // epoch, before MainActor receives it. An old generation cannot
            // refuse a later explicit run; recorded retries remain unchanged.
            if currentLive { refusedLiveEpoch = liveFailureEpoch }
        }
        let reportReady = !retired && succeeded && !ready &&
            (!liveMode || (currentLive && refusedLiveEpoch != liveFailureEpoch))
        let reportError = !retired && !succeeded && !warned
        let deliverLiveError = liveMode && !retired && !succeeded && liveEpoch != nil
        if reportReady { ready = true }
        if reportError { warned = true }
        let delivery = drainedLocked(),idle=idleLocked()
        lock.unlock()
        if reportReady {
            if liveMode {
                log.notice("NATIVE_RESTRICTED_LIVE_FRAME_READY vehicle=\(self.vehicleID, privacy: .public)")
            } else {
                log.notice("NATIVE_SLICE_FRAME_READY vehicle=\(self.vehicleID, privacy: .public)")
            }
        } else if reportError, let detail {
            if liveMode { log.error("Native restricted live GPU command failed: \(detail, privacy: .public)") }
            else { log.error("Native slice GPU command failed: \(detail, privacy: .public)") }
        }
        deliver(delivery);deliverIdle(idle)
        return deliverLiveError ? detail : nil
    }

    func updateLiveFailureEpoch(_ epoch: UInt64) {
        lock.lock()
        if liveMode && !retired {
            precondition(epoch > liveFailureEpoch)
            liveFailureEpoch = epoch
            refusedLiveEpoch = nil
        }
        lock.unlock()
    }

    func refuseLiveAdmission(epoch: UInt64) {
        lock.lock()
        precondition(liveMode && epoch == liveFailureEpoch)
        refusedLiveEpoch = epoch
        lock.unlock()
    }

    func stopAdmission() {
        lock.lock()
        retired = true
        idleSignal=nil
        let delivery = drainedLocked()
        lock.unlock()
        deliver(delivery)
    }

    func drain() async -> NativeRenderDrainCounts {
        await withCheckedContinuation { waiter in
            lock.lock()
            precondition(retired)
            if inFlight == 0 {
                let receipt = receiptLocked()
                lock.unlock()
                waiter.resume(returning: receipt)
            } else {
                // Only deliberate stage retirement calls register waiters;
                // the admitted GPU work itself is bounded to three slots.
                drainWaiters.append(waiter)
                lock.unlock()
            }
        }
    }
}

private struct NativeRecordedScene {
    let roadProfile: NativeRoadProfile
    let road: NativeMesh
    let car: NativeMesh?
    let authoredScenery: CanyonScenery?
    let zxcMaterials: ZxcMaterialMetal?
    let playback: Playback
}

private struct NativeRestrictedLiveScene {
    let projection: GroundedFullSceneProjection
    let vehicle: ZxcLiveVehicleMetal
}

private enum NativeSceneResources {
    case recorded(NativeRecordedScene)
    case restrictedLive(NativeRestrictedLiveScene)
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    case switchbackAcademy(NativeAcademyStageSceneMetal)
    #endif
    var isLive:Bool {
        if case .recorded=self{return false};return true
    }
}
private enum NativeLiveScene {
    case mountain(NativeRestrictedLiveScene)
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    case academy(NativeAcademyStageSceneMetal)
    #endif
}
#if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
struct NativeAcademyActualVisual:Sendable {
    enum Evidence:String,Sendable {case physicallyPresentedDrawable,simulatorGPUCompletedDrawable}
    let generation:UUID,tick:Int,submission:UUID,evidence:Evidence,presentedTime:Double?
    #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_CAMERA_UI_WITNESS
    let cameraStamp:NativeAcademyCameraUIStamp
    #endif
    // Device path never substitutes a completed command for real display.
    // The test-only simulator SDK has no physical presentedTime API. Its
    // separate private witness admits only actual same MTKView drawable,
    // command.present scheduled and GPU terminal success. No timestamp is
    // invented; never enabled or reported as a device/product presentation.
    var allowsExplicitResume:Bool {
        switch evidence {
        case .physicallyPresentedDrawable:
            return presentedTime.map{$0.isFinite && $0>0}==true
        case .simulatorGPUCompletedDrawable:
            #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_UI_WITNESS
            return presentedTime==nil
            #else
            return false
            #endif
        }
    }
}
#if !targetEnvironment(simulator)
/// Both actual callbacks belong to one admitted command/drawable. They may
/// arrive in either order; neither submission nor GPU completion alone is
/// visual readiness. No timer or fallback. Holder is command-local.
@MainActor private final class NativeAcademyPresentedPair {
    let generation:UUID,tick:Int,submission=UUID()
    private var gpu=false,shown:Double?,delivered=false
    private let deliver:@MainActor (NativeAcademyActualVisual)->Void
    init(generation:UUID,tick:Int,deliver:@escaping @MainActor (NativeAcademyActualVisual)->Void) {
        self.generation=generation;self.tick=tick;self.deliver=deliver
    }
    func completed(_ success:Bool){guard success else{return};gpu=true;reconcile()}
    func presented(_ time:Double){guard time.isFinite,time>0 else{return};shown=time;reconcile()}
    private func reconcile(){
        guard !delivered,gpu,let shown else{return};delivered=true
        deliver(.init(generation:generation,tick:tick,submission:submission,evidence:.physicallyPresentedDrawable,presentedTime:shown))
    }
}
#endif
#endif

private struct NativeLiveFrameReceipt {
    let seconds: Double
    let speed: Double
    let frozen: Bool
}

@MainActor
final class NativeRenderer: NSObject, MTKViewDelegate {
    private weak var view: MTKView?
    private let queue: MTLCommandQueue
    private let skyPipeline: MTLRenderPipelineState
    private let scenePipeline: MTLRenderPipelineState
    private let skyDepth: MTLDepthStencilState
    private let sceneDepth: MTLDepthStencilState
    // Exactly one mode's GPU resources, released after actual drain. The
    // live lane never constructs Playback or retains a v1 road/scenery/car.
    private var resources: NativeSceneResources?
    private let carShadow: SIMD4<Float>
    private let carShadowReach: Float
    private let sunlight: SIMD3<Float>
    private let completion: NativeRenderCompletion
    private var clock = NativeReplayClock()
    private var lastTelemetry: CFTimeInterval = -.infinity
    private var liveDrawActive = false
    private var liveFailed = false
    private var retiring = false
    private var detachedOwnDelegate = false
    private var drawableRelease=NativeDrawableReleaseEpoch()
    var onTelemetry: ((Double, Double) -> Void)?
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    var onAcademyVisualConfirmed:(@MainActor (NativeAcademyActualVisual)->Void)?
    #endif
    // The stage installs one callback per actual run or frozen request. Its
    // immutable epoch is captured at GPU admission, not when a late result
    // arrives. A delivered current failure is permanent until retirement.
    private var liveFailureEpoch: UInt64 = 0
    var onRestrictedLiveFailure: (@MainActor @Sendable (Error) -> Void)? {
        didSet {
            guard !retiring, !liveFailed else { return }
            precondition(liveFailureEpoch < UInt64.max)
            liveFailureEpoch += 1
            completion.updateLiveFailureEpoch(liveFailureEpoch)
        }
    }

    init(view: MTKView, asset: SliceAsset, mode: NativeRendererMode = .recorded,
         originalCamera:NativeOriginalDrivingCamera = .chase,reducedCameraMotion:Bool=false) throws {
        let resource = try NativeVehicleResource.reference(for: asset)
        let liveMode: Bool
        switch mode {
        case .recorded:liveMode=false
        case .restrictedLive:liveMode=true
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        case .switchbackAcademy:liveMode=true
        #endif
        }
        completion = NativeRenderCompletion(vehicleID: resource.rawValue, liveMode: liveMode)
        guard let device = view.device ?? MTLCreateSystemDefaultDevice(),
              let commandQueue = device.makeCommandQueue(),
              let library = device.makeDefaultLibrary() else {
            throw NativeRendererError.unavailable("device, command queue or compiled shaders")
        }
        self.view = view
        queue = commandQueue
        commandQueue.label = liveMode ? "Highway restricted native live" : "Highway native playback"
        view.isPaused = true
        view.device = device
        view.colorPixelFormat = .bgra8Unorm_srgb
        view.depthStencilPixelFormat = .depth32Float
        // The chosen AA is explicit and visible in MTKView.sampleCount; no
        // frame-time or thermal-driven visual scaling exists in this slice.
        view.sampleCount = device.supportsTextureSampleCount(4) ? 4 : (device.supportsTextureSampleCount(2) ? 2 : 1)
        view.autoResizeDrawable = true
        view.framebufferOnly = true
        view.preferredFramesPerSecond = 60
        view.enableSetNeedsDisplay = false
        view.clearColor = MTLClearColor(red: 0.035, green: 0.014, blue: 0.075, alpha: 1)
        view.clearDepth = 1.0

        func makePipeline(vertex: String, fragment: String, label: String) throws -> MTLRenderPipelineState {
            guard let vs = library.makeFunction(name: vertex), let fs = library.makeFunction(name: fragment) else {
                throw NativeRendererError.unavailable("\(label) shader functions")
            }
            let descriptor = MTLRenderPipelineDescriptor()
            descriptor.label = label
            descriptor.vertexFunction = vs; descriptor.fragmentFunction = fs
            descriptor.colorAttachments[0].pixelFormat = view.colorPixelFormat
            descriptor.depthAttachmentPixelFormat = view.depthStencilPixelFormat
            descriptor.rasterSampleCount = view.sampleCount
            return try device.makeRenderPipelineState(descriptor: descriptor)
        }
        skyPipeline = try makePipeline(vertex: "nativeSkyVertex", fragment: "nativeSkyFragment", label: "Sky")
        scenePipeline = try makePipeline(vertex: "nativeSceneVertex", fragment: "nativeSceneFragment", label: "Road and reference vehicle")
        let skyDescriptor = MTLDepthStencilDescriptor()
        skyDescriptor.depthCompareFunction = .always
        skyDescriptor.isDepthWriteEnabled = false
        let sceneDescriptor = MTLDepthStencilDescriptor()
        sceneDescriptor.depthCompareFunction = .less
        sceneDescriptor.isDepthWriteEnabled = true
        guard let skyState = device.makeDepthStencilState(descriptor: skyDescriptor),
              let sceneState = device.makeDepthStencilState(descriptor: sceneDescriptor) else {
            throw NativeRendererError.unavailable("depth state")
        }
        skyDepth = skyState; sceneDepth = sceneState
        let presentation: NativeVehiclePresentation
        let sourceHeading: Float
        switch mode {
        case .recorded:
            let profile = try NativeRoadProfile(asset.route)
            let authentic = resource == .zxcMobile
            let road = try NativeMesh(device: device, label: "Sampled canyon road",
                                      data: profile.buildMesh(includePreviewRoadside: !authentic))
            let car: NativeMesh?
            let authoredScenery: CanyonScenery?
            let zxcMaterials: ZxcMaterialMetal?
            if authentic {
                authoredScenery = try CanyonScenery(device: device, library: library,
                    colorPixelFormat: view.colorPixelFormat, depthPixelFormat: view.depthStencilPixelFormat,
                    sampleCount: view.sampleCount, asset: asset)
                guard let base = Bundle.main.url(forResource: "ZxcMobile", withExtension: "json"),
                      let side = Bundle.main.url(forResource: "ZxcMobile.materials", withExtension: "json") else {
                    throw NativeRendererError.missingVehicle("ZxcMobile material sidecar")
                }
                let mesh = try ZxcMaterialResource.load(baseURL: base, sidecarURL: side,
                                                         revision: asset.sourceRevision, vehicleID: resource.rawValue)
                // Existing recorded shadow footprint, from the exact authored
                // opaque+optical positions. Its original path is unchanged.
                var low = SIMD3<Float>(repeating: .infinity), high = SIMD3<Float>(repeating: -.infinity)
                func include(_ position: SIMD4<Float>) {
                    let p = SIMD3(position.x, position.y, position.z)
                    low = SIMD3(min(low.x,p.x),min(low.y,p.y),min(low.z,p.z))
                    high = SIMD3(max(high.x,p.x),max(high.y,p.y),max(high.z,p.z))
                }
                for v in mesh.opaqueVertices { include(v.position) }
                for v in mesh.opticalVertices { include(v.position) }
                presentation = try NativeVehiclePresentation(minimum: low, maximum: high, resource: resource)
                zxcMaterials = try ZxcMaterialMetal(device:device,library:library,
                    colorPixelFormat:view.colorPixelFormat,depthPixelFormat:view.depthStencilPixelFormat,
                    sampleCount:view.sampleCount,mesh:mesh)
                car = nil
            } else {
                // Kaido remains the old native comparison scene and static mesh.
                authoredScenery = nil
                zxcMaterials = nil
                let body = try loadVehicleMesh(device: device, revision: asset.sourceRevision, resource: resource)
                presentation = body.presentation
                car = body.mesh
            }
            resources = .recorded(.init(roadProfile: profile, road: road, car: car,
                                        authoredScenery: authoredScenery, zxcMaterials: zxcMaterials,
                                        playback: Playback(asset: asset)))
            sourceHeading = profile.stations[0].heading
        case .restrictedLive(let binding):
            guard resource == .zxcMobile, binding.vehicleID == resource.rawValue,
                  let base = Bundle.main.url(forResource: "ZxcMobile", withExtension: "json"),
                  let side = Bundle.main.url(forResource: "ZxcMobile.materials", withExtension: "json") else {
                throw NativeRendererError.unavailable("restricted ZXC live identity or material resources")
            }
            // Construct the only full v2 scene/ribbon capability and only
            // live vehicle owner. No replay path, duplicate resource loading,
            // fallback v1 surroundings, or shorter road on live failure.
            let projection:GroundedFullSceneProjection
            switch binding.practiceRoute {
            case .canyon:
                let full=try CanyonFullSceneryAsset(device:device,library:library,colorPixelFormat:view.colorPixelFormat,depthPixelFormat:view.depthStencilPixelFormat,sampleCount:view.sampleCount,asset:asset)
                projection=try GroundedFullSceneProjection(binding:binding,asset:full)
            #if HIGHWAY_NATIVE_SAFFRON_ROUTE
            case .saffron:
                // ZxcSlice is the stock vehicle reference only. The new scene
                // is the separately sealed authentic route1 data and shader.
                let full=try SaffronRuntimeSceneRenderer.load(device:device,queue:queue,oldLibrary:library,sampleCount:view.sampleCount,stockAsset:asset)
                projection=try GroundedFullSceneProjection(binding:binding,saffron:full)
            #endif
            #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
            case .foxfire:
                let full=try FoxfireRuntimeSceneRenderer.load(device:device,queue:queue,oldLibrary:library,sampleCount:view.sampleCount,stockAsset:asset)
                projection=try GroundedFullSceneProjection(binding:binding,foxfire:full)
            #endif
            #if HIGHWAY_NATIVE_PEARL_ROUTE
            case .pearl:
                let full=try PearlRuntimeSceneRenderer.load(device:device,queue:queue,oldLibrary:library,sampleCount:view.sampleCount,stockAsset:asset)
                projection=try GroundedFullSceneProjection(binding:binding,pearl:full)
            #endif
            #if HIGHWAY_NATIVE_VIOLET_ROUTE
            case .violet:
                let full=try VioletRuntimeSceneRenderer.load(device:device,queue:queue,oldLibrary:library,sampleCount:view.sampleCount,stockAsset:asset)
                projection=try GroundedFullSceneProjection(binding:binding,violet:full)
            #endif
            #if HIGHWAY_NATIVE_ORCHARD_ROUTE
            case .orchard:
                let full=try OrchardRuntimeSceneRenderer.load(device:device,queue:queue,oldLibrary:library,sampleCount:view.sampleCount,stockAsset:asset)
                projection=try GroundedFullSceneProjection(binding:binding,orchard:full)
            #endif
            #if HIGHWAY_NATIVE_EMBER_ROUTE
            case .ember:
                let full=try EmberRuntimeSceneRenderer.load(device:device,queue:queue,oldLibrary:library,sampleCount:view.sampleCount,stockAsset:asset)
                projection=try GroundedFullSceneProjection(binding:binding,ember:full)
            #endif
            #if HIGHWAY_NATIVE_AURORA_ROUTE
            case .aurora:
                let full=try AuroraRuntimeSceneRenderer.load(device:device,queue:queue,oldLibrary:library,sampleCount:view.sampleCount,stockAsset:asset)
                projection=try GroundedFullSceneProjection(binding:binding,aurora:full)
            #endif
            }
            #if HIGHWAY_NATIVE_ORIGINAL_DOWNHILL_CAMERA && HIGHWAY_NATIVE_SAFFRON_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE
            try projection.installOriginalCamera(originalCamera,reduced:reducedCameraMotion)
            #endif
            let vehicle = try ZxcLiveVehicleMetal(projection: projection, asset: asset,
                baseURL: base, sidecarURL: side, device: device, library: library,
                colorPixelFormat: view.colorPixelFormat, depthPixelFormat: view.depthStencilPixelFormat,
                sampleCount: view.sampleCount)
            presentation = vehicle.presentation
            resources = .restrictedLive(.init(projection: projection, vehicle: vehicle))
            // The full capability has verified this exact source route. No
            // second road profile/playback/scene asset is retained here.
            switch binding.practiceRoute {
            case .canyon:sourceHeading = Float(asset.route.samples[0].heading)
            #if HIGHWAY_NATIVE_SAFFRON_ROUTE
            case .saffron:
                let cfg=try GroundedZxcSportLab.configuration()
                sourceHeading=Float(try SaffronPassRoute(mode:cfg.drivetrainMode).heading(at:0))
            #endif
            #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
            case .foxfire:
                let cfg=try GroundedZxcSportLab.configuration()
                sourceHeading=Float(try FoxfirePassRoute(mode:cfg.drivetrainMode).heading(at:0))
            #endif
            #if HIGHWAY_NATIVE_PEARL_ROUTE
            case .pearl:
                let cfg=try GroundedZxcSportLab.configuration()
                sourceHeading=Float(try PearlPassRoute(mode:cfg.drivetrainMode).heading(at:0))
            #endif
            #if HIGHWAY_NATIVE_VIOLET_ROUTE
            case .violet:
                let cfg=try GroundedZxcSportLab.configuration()
                sourceHeading=Float(try VioletPassRoute(mode:cfg.drivetrainMode).heading(at:0))
            #endif
            #if HIGHWAY_NATIVE_ORCHARD_ROUTE
            case .orchard:
                let cfg=try GroundedZxcSportLab.configuration()
                sourceHeading=Float(try OrchardPassRoute(mode:cfg.drivetrainMode).heading(at:0))
            #endif
            #if HIGHWAY_NATIVE_EMBER_ROUTE
            case .ember:
                let cfg=try GroundedZxcSportLab.configuration()
                sourceHeading=Float(try EmberPassRoute(mode:cfg.drivetrainMode).heading(at:0))
            #endif
            #if HIGHWAY_NATIVE_AURORA_ROUTE
            case .aurora:
                let cfg=try GroundedZxcSportLab.configuration()
                sourceHeading=Float(try AuroraPassRoute(mode:cfg.drivetrainMode).heading(at:0))
            #endif
            }
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        case .switchbackAcademy(let binding,let assets):
            guard resource == .zxcMobile else{throw NativeRendererError.unavailable("Academy stock material identity")}
            let scene=try NativeAcademyStageSceneMetal(binding:binding,resources:assets,stockAsset:asset,device:device,queue:queue,standard:library,sampleCount:view.sampleCount,color:view.colorPixelFormat,depth:view.depthStencilPixelFormat)
            presentation=scene.vehicle.presentation
            resources = .switchbackAcademy(scene);sourceHeading=0
        #endif
        }
        carShadow = presentation.shadow
        carShadowReach = presentation.shadowReach
        let azimuth = sourceHeading - 0.28
        sunlight = NativeRendererMath.unit(SIMD3(sin(azimuth), 0.20, -cos(azimuth)), fallback: SIMD3(0, 0, -1))
        super.init()
        view.delegate = self
    }

    // Platform calls this for app/scene lifecycle and explicit Presentation.
    // In recorded mode the existing replay clock still freezes inactive time.
    // In live mode this controls visual admission ONLY: not a binding pause,
    // resume, simulation clock, input sample or owner lifecycle transition.
    func setActive(_ active: Bool) {
        guard !retiring, let resources else { return }
        // Defensive same-renderer cut before any later actual drawing.
        // No scheduling, physics or readiness mutation beyond the existing
        // method; a canceled old idle signal has no reclaim authority.
        if active{cancelBackgroundDrawableRelease()}
        switch resources {
        case .recorded(let recorded):
            guard clock.setActive(active, now: CACurrentMediaTime(), duration: recorded.playback.duration) else { return }
            view?.isPaused = !clock.shouldRender
            if active { lastTelemetry = -.infinity }
        case .restrictedLive:setLiveActive(active)
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        case .switchbackAcademy:setLiveActive(active)
        #endif
        }
    }
    private func setLiveActive(_ active:Bool){
        guard !liveFailed else{return}
        let changed=liveDrawActive != active;liveDrawActive=active
        if let view,view.isPaused==active{view.isPaused = !active}
        if active && changed{lastTelemetry = -.infinity}
    }

    func reset() {
        // The StageController owns all actual live reset/leave decisions.
        // Resetting presentation must never reset/restart a live binding.
        guard !retiring, case .recorded(let recorded)? = resources else { return }
        clock.reset(now: CACurrentMediaTime())
        lastTelemetry = -.infinity
        view?.isPaused = !clock.shouldRender
        if let onTelemetry { onTelemetry(0, recorded.playback.frame(at: 0).speed) }
    }

    /// Apple MetalKit owns its depth and multisample intermediate textures.
    /// The existing Stage first stops scheduling on a real background edge.
    /// Wait asynchronously for its exact actual GPU census, then check the
    /// still-background source on MainActor before releasing attachments.
    /// No ordinary pause/inactive or screenshot event calls this method.
    func requestBackgroundDrawableRelease(stillBackground:@escaping @MainActor @Sendable ()->Bool) {
        guard !retiring,let view,view.delegate===self,view.isPaused,let ticket=drawableRelease.request() else{return}
        if !completion.observeIdle(ticket,notify:{[weak self] id in
            Task { @MainActor [weak self] in
                self?.releaseBackgroundDrawables(id,stillBackground:stillBackground)
            }
        }){ _=drawableRelease.revoke() }
    }
    func cancelBackgroundDrawableRelease(){
        if let id=drawableRelease.revoke(){completion.cancelIdle(id)}
    }
    private func releaseBackgroundDrawables(_ id:UUID,stillBackground:@MainActor ()->Bool){
        guard !retiring else{return}
        let view=self.view
        let same=view.map{$0.delegate===self}==true
        // Actual actor, not a sampled MTL status or a delay. A new
        // foreground edge may arrive before this idle observer is delivered.
        guard drawableRelease.resolve(id,stillBackground:stillBackground(),sameView:same,
             paused:view?.isPaused==true,idle:completion.idleForDrawableRelease()),let view else{return}
        view.releaseDrawables()
        // Device, pixel/depth formats, sampleCount, resolution and all
        // immutable scene resources are unchanged. MetalKit recreates its
        // attachments on the next real draw. No forced Resume or draw.
    }

    /// Permanent synchronous admission retirement; detach only our own view.
    /// A subsequent StageController transition must await drainRetirement()
    /// before releasing/replacing this exact renderer's GPU owners.
    func beginRetirement() {
        guard !retiring else { return }
        retiring = true
        liveDrawActive = false
        cancelBackgroundDrawableRelease()
        completion.stopAdmission()
        onTelemetry = nil
        onRestrictedLiveFailure = nil
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        onAcademyVisualConfirmed=nil
        #endif
        if let view {
            if view.delegate === self {
                view.isPaused = true
                view.delegate = nil
            }
            detachedOwnDelegate = view.delegate !== self
        } else {
            detachedOwnDelegate = true
        }
        view = nil
    }

    /// The caller can suspend UI work asynchronously; no polling, waitUntil-
    /// Completed, synchronous dispatch, hidden timeout or GPU semaphore wait.
    /// Mode-specific resources are nil only after actual GPU termination (or
    /// pre-submit abandonment) of every acquired slot. Safe on repeat calls.
    func drainRetirement() async -> NativeRendererRetirementReceipt {
        beginRetirement()
        let counts = await completion.drain()
        // A stale caller cannot reattach a callback during the asynchronous
        // drain and carry it into the next stage. Actual old mode storage is
        // released now, even if the caller still retains this retired object.
        onTelemetry = nil
        onRestrictedLiveFailure = nil
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        onAcademyVisualConfirmed=nil
        let academyCallbacksRetired=onAcademyVisualConfirmed==nil
        #else
        let academyCallbacksRetired=true
        #endif
        resources = nil
        let receipt = NativeRendererRetirementReceipt(admittedFrames: counts.admittedFrames,
            completedGPUFrames: counts.completedGPUFrames, abandonedFrames: counts.abandonedFrames,
            failedGPUFrames: counts.failedGPUFrames, inFlightFrames: counts.inFlightFrames,
            admissionClosed: counts.admissionClosed, delegateDetached: detachedOwnDelegate && view == nil,
            callbacksDetached: onTelemetry == nil && onRestrictedLiveFailure == nil && academyCallbacksRetired, modeResourcesReleased: resources == nil)
        precondition(receipt.fullyRetired)
        return receipt
    }

    private func reportLiveFailure(_ error: Error, epoch: UInt64,
                                   callback: (@MainActor @Sendable (Error) -> Void)?) {
        guard !retiring,resources?.isLive==true else{return}
        guard epoch == liveFailureEpoch else {
            // A late submitted failure belongs to the old run/frozen lease.
            // Its captured callback lets the stage reject that exact UUID;
            // never read today's callback, poison current visual admission,
            // or trigger today's physics owner retirement for an old result.
            callback?(error)
            return
        }
        guard !liveFailed else { return }
        liveFailed = true
        liveDrawActive = false
        completion.refuseLiveAdmission(epoch: epoch)
        view?.isPaused = true
        // No physics mutation or fallback. Stage owns the actual binding
        // pause/leave/terminal decision; avoid repeated automatic retries.
        callback?(error)
    }

    func mtkView(_ view: MTKView, drawableSizeWillChange size: CGSize) {
        // MTKView owns its drawable, depth and MSAA resources. Projection is
        // derived from the drawable actually admitted below, so a rotation
        // cannot submit a stale width/height or allocate a second framebuffer.
    }

    func draw(in view: MTKView) {
        guard !retiring, self.view === view, let resources else { return }
        switch resources {
        case .recorded(let recorded): drawRecorded(in: view, recorded: recorded)
        case .restrictedLive(let live):drawRestrictedLive(in:view,scene:.mountain(live))
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        case .switchbackAcademy(let live):drawRestrictedLive(in:view,scene:.academy(live))
        #endif
        }
    }

    private func drawRecorded(in view: MTKView, recorded: NativeRecordedScene) {
        let playback = recorded.playback
        guard clock.shouldRender, completion.tryAcquire() else { return }
        var submitted = false
        defer { if !submitted { completion.abandon() } }
        guard view.drawableSize.width > 0, view.drawableSize.height > 0,
              let pass = view.currentRenderPassDescriptor, let drawable = view.currentDrawable,
              let command = queue.makeCommandBuffer() else { return }
        // Nothing reads the depth attachment after this single render pass.
        pass.depthAttachment.loadAction = .clear
        pass.depthAttachment.storeAction = .dontCare
        guard let encoder = command.makeRenderCommandEncoder(descriptor: pass) else { return }
        // Drawable dimensions, not stale screen bounds, own the projection.
        let aspect = Float(drawable.texture.width) / Float(drawable.texture.height)
        let now = CACurrentMediaTime(), time = clock.seconds(at: now, duration: playback.duration)
        let frame = playback.frame(at: time)
        let position = SIMD3<Float>(Float(frame.x), Float(frame.y), Float(frame.z))
        let vehicle = NativeRendererMath.vehicleAxes(yaw: Float(frame.yaw), road: recorded.roadProfile.attitude(at: frame.s))
        let camera = NativeRendererMath.chase(position: position, vehicle: vehicle, aspect: aspect)
        let sun = NativeRendererMath.vector4(sunlight)
        var sky = NativeSkyUniforms(forward: NativeRendererMath.vector4(camera.axes.forward),
                                    right: NativeRendererMath.vector4(camera.axes.right),
                                    up: NativeRendererMath.vector4(camera.axes.up), sun: sun,
                                    lens: SIMD4(camera.halfTan.x, camera.halfTan.y, 0, 0))
        var scene = NativeSceneUniforms(viewProjection: camera.viewProjection, model: matrix_identity_float4x4,
                                        eye: NativeRendererMath.vector4(camera.eye, 1), sun: sun,
                                        carCenter: NativeRendererMath.vector4(position, carShadowReach),
                                        carAxes: SIMD4(cos(Float(frame.yaw)), sin(Float(frame.yaw)),
                                                       sin(Float(frame.yaw)), -cos(Float(frame.yaw))),
                                        carShadow: carShadow)
        command.label = "Native replay frame"
        encoder.label = "Sky, canyon ribbon, reference vehicle"
        encoder.setFrontFacing(.counterClockwise)
        encoder.setCullMode(.none)
        encoder.setRenderPipelineState(skyPipeline)
        encoder.setDepthStencilState(skyDepth)
        encoder.setFragmentBytes(&sky, length: MemoryLayout<NativeSkyUniforms>.stride, index: 0)
        encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
        recorded.authoredScenery?.drawSkyline(encoder, camera: camera, station: frame.s)
        encoder.setCullMode(.none)
        encoder.setRenderPipelineState(scenePipeline)
        encoder.setDepthStencilState(sceneDepth)
        // set*Bytes copies a tiny constant snapshot into this submission. No
        // shared CPU/GPU mutable uniform buffer or per-frame mesh allocation.
        encoder.setVertexBytes(&scene, length: MemoryLayout<NativeSceneUniforms>.stride, index: 1)
        encoder.setFragmentBytes(&scene, length: MemoryLayout<NativeSceneUniforms>.stride, index: 1)
        recorded.road.draw(encoder)
        recorded.authoredScenery?.drawBody(encoder, camera: camera, drawableHeight: drawable.texture.height)
        scene.model = NativeRendererMath.model(position: position, axes: vehicle)
        if let materials = recorded.zxcMaterials {
            // This recorded pose fixture does not carry brake pedal values.
            // Neutral lamp state is explicit, rather than inventing telemetry.
            let materialFrame = ZxcMaterialFrame(viewProjection: camera.viewProjection,
                model: scene.model, eye: camera.eye, braking: 0)
            guard materials.encode(encoder, frame: materialFrame) else {
                encoder.endEncoding(); return
            }
        } else if let car = recorded.car {
            encoder.setCullMode(.none)
            encoder.setRenderPipelineState(scenePipeline)
            encoder.setDepthStencilState(sceneDepth)
            encoder.setVertexBytes(&scene, length: MemoryLayout<NativeSceneUniforms>.stride, index: 1)
            encoder.setFragmentBytes(&scene, length: MemoryLayout<NativeSceneUniforms>.stride, index: 1)
            car.draw(encoder)
        } else {
            encoder.endEncoding(); return
        }
        encoder.endEncoding()
        command.present(drawable)
        let ticket = completion
        command.addCompletedHandler { finished in _ = ticket.complete(finished) }
        submitted = true
        command.commit()
        if now - lastTelemetry >= 0.20 || time >= playback.duration {
            lastTelemetry = now
            onTelemetry?(time, frame.speed)
        }
        // A replay ends at the recorded endpoint; no jump back into motion
        // and no GPU loop drawing the same frozen scene. Reset explicitly
        // starts it again, including after a background/foreground cycle.
        if time >= playback.duration {
            clock.finish(duration: playback.duration)
            view.isPaused = true
        }
    }

    private func drawRestrictedLive(in view:MTKView,scene:NativeLiveScene) {
        // Failure, no drawable and GPU admission pressure are distinct. A
        // skipped visual frame never prevents the stage's independent actual
        // binding frame callbacks from owning/advancing the next physics tick.
        guard liveDrawActive, !liveFailed, completion.tryAcquire() else { return }
        let failureEpoch = liveFailureEpoch
        let failureCallback = onRestrictedLiveFailure
        var submitted = false
        defer { if !submitted { completion.abandon() } }
        guard view.drawableSize.width > 0, view.drawableSize.height > 0,
              let pass = view.currentRenderPassDescriptor, let drawable = view.currentDrawable else { return }
        let candidateCommand:MTLCommandBuffer?
        switch scene {
        case .mountain:candidateCommand=queue.makeCommandBuffer()
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        case .academy(let academy):candidateCommand=academy.command(on:queue)
        #endif
        }
        guard let command=candidateCommand else{
            reportLiveFailure(NativeRendererError.unavailable("restricted live GPU command buffer"),
                              epoch: failureEpoch, callback: failureCallback)
            return
        }
        pass.depthAttachment.loadAction = .clear
        pass.depthAttachment.storeAction = .dontCare
        command.label = "Native restricted live frame"
        do {
            let outcome:NativeLiveFrameReceipt?
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_UI_WITNESS
            var simulatorDrawable:(NativeAcademyActualVisual,@MainActor (NativeAcademyActualVisual)->Void)?=nil
            #elseif !targetEnvironment(simulator)
            var academyPair:NativeAcademyPresentedPair?=nil
            #endif
            #endif
            switch scene {
            case .mountain(let live):
            // This scope reads the actual binding snapshot ONCE. Prepare
            // validates new full v2 scene coverage before touching encoder
            // state; physical owner cadence remains exclusively StageController's.
            #if HIGHWAY_NATIVE_ORIGINAL_DOWNHILL_CAMERA && HIGHWAY_NATIVE_SAFFRON_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE
            let cameraTime:Double?=live.projection.usesOriginalCamera ? CACurrentMediaTime():nil
            #else
            let cameraTime:Double?=nil
            #endif
            outcome = try live.projection.withFrame(drawableWidth: drawable.texture.width,
                drawableHeight: drawable.texture.height,presentationTime:cameraTime) { frame -> NativeLiveFrameReceipt in
                guard let encoder = command.makeRenderCommandEncoder(descriptor: pass) else {
                    throw NativeRendererError.unavailable("restricted live GPU render encoder")
                }
                defer { encoder.endEncoding() }
                encoder.label = "Full original route scene, live ZXC shell/wheels/optics"
                #if HIGHWAY_NATIVE_SAFFRON_ROUTE
                if frame.practiceRoute == .saffron {
                    try live.projection.drawSaffron(encoder,frame:frame,haloOnly:false)
                    try live.vehicle.drawOpaque(encoder,frame:frame)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOpaque(encoder,frame:frame)
                    #endif
                    try live.projection.drawSaffron(encoder,frame:frame,haloOnly:true)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOptical(encoder,frame:frame)
                    #endif
                    try live.vehicle.drawOptical(encoder,frame:frame)
                    return NativeLiveFrameReceipt(seconds:frame.pose.time,speed:frame.pose.speed,frozen:frame.pose.frozen)
                }
                #endif
                #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
                if frame.practiceRoute == .foxfire {
                    try live.projection.drawFoxfire(encoder,frame:frame,haloOnly:false)
                    try live.vehicle.drawOpaque(encoder,frame:frame)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOpaque(encoder,frame:frame)
                    #endif
                    try live.projection.drawFoxfire(encoder,frame:frame,haloOnly:true)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOptical(encoder,frame:frame)
                    #endif
                    try live.vehicle.drawOptical(encoder,frame:frame)
                    return NativeLiveFrameReceipt(seconds:frame.pose.time,speed:frame.pose.speed,frozen:frame.pose.frozen)
                }
                #endif
                #if HIGHWAY_NATIVE_PEARL_ROUTE
                if frame.practiceRoute == .pearl {
                    try live.projection.drawPearl(encoder,frame:frame,haloOnly:false)
                    try live.vehicle.drawOpaque(encoder,frame:frame)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOpaque(encoder,frame:frame)
                    #endif
                    try live.projection.drawPearl(encoder,frame:frame,haloOnly:true)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOptical(encoder,frame:frame)
                    #endif
                    try live.vehicle.drawOptical(encoder,frame:frame)
                    return NativeLiveFrameReceipt(seconds:frame.pose.time,speed:frame.pose.speed,frozen:frame.pose.frozen)
                }
                #endif
                #if HIGHWAY_NATIVE_VIOLET_ROUTE
                if frame.practiceRoute == .violet {
                    try live.projection.drawViolet(encoder,frame:frame,haloOnly:false)
                    try live.vehicle.drawOpaque(encoder,frame:frame)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOpaque(encoder,frame:frame)
                    #endif
                    try live.projection.drawViolet(encoder,frame:frame,haloOnly:true)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOptical(encoder,frame:frame)
                    #endif
                    try live.vehicle.drawOptical(encoder,frame:frame)
                    return NativeLiveFrameReceipt(seconds:frame.pose.time,speed:frame.pose.speed,frozen:frame.pose.frozen)
                }
                #endif
                #if HIGHWAY_NATIVE_ORCHARD_ROUTE
                if frame.practiceRoute == .orchard {
                    try live.projection.drawOrchard(encoder,frame:frame,haloOnly:false)
                    try live.vehicle.drawOpaque(encoder,frame:frame)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOpaque(encoder,frame:frame)
                    #endif
                    try live.projection.drawOrchard(encoder,frame:frame,haloOnly:true)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOptical(encoder,frame:frame)
                    #endif
                    try live.vehicle.drawOptical(encoder,frame:frame)
                    return NativeLiveFrameReceipt(seconds:frame.pose.time,speed:frame.pose.speed,frozen:frame.pose.frozen)
                }
                #endif
                #if HIGHWAY_NATIVE_EMBER_ROUTE
                if frame.practiceRoute == .ember {
                    try live.projection.drawEmber(encoder,frame:frame,haloOnly:false)
                    try live.vehicle.drawOpaque(encoder,frame:frame)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOpaque(encoder,frame:frame)
                    #endif
                    try live.projection.drawEmber(encoder,frame:frame,haloOnly:true)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOptical(encoder,frame:frame)
                    #endif
                    try live.vehicle.drawOptical(encoder,frame:frame)
                    return NativeLiveFrameReceipt(seconds:frame.pose.time,speed:frame.pose.speed,frozen:frame.pose.frozen)
                }
                #endif
                #if HIGHWAY_NATIVE_AURORA_ROUTE
                if frame.practiceRoute == .aurora {
                    try live.projection.drawAurora(encoder,frame:frame,haloOnly:false)
                    try live.vehicle.drawOpaque(encoder,frame:frame)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOpaque(encoder,frame:frame)
                    #endif
                    try live.projection.drawAurora(encoder,frame:frame,haloOnly:true)
                    #if HIGHWAY_NATIVE_ATTACK_GHOST
                    try live.vehicle.drawGhostOptical(encoder,frame:frame)
                    #endif
                    try live.vehicle.drawOptical(encoder,frame:frame)
                    return NativeLiveFrameReceipt(seconds:frame.pose.time,speed:frame.pose.speed,frozen:frame.pose.frozen)
                }
                #endif
                let pose = frame.pose, camera = pose.camera
                let sun = NativeRendererMath.vector4(sunlight)
                var sky = NativeSkyUniforms(forward: NativeRendererMath.vector4(camera.axes.forward),
                                            right: NativeRendererMath.vector4(camera.axes.right),
                                            up: NativeRendererMath.vector4(camera.axes.up), sun: sun,
                                            lens: SIMD4(camera.halfTan.x, camera.halfTan.y, 0, 0))
                var scene = NativeSceneUniforms(viewProjection: camera.viewProjection, model: matrix_identity_float4x4,
                                                eye: NativeRendererMath.vector4(camera.eye, 1), sun: sun,
                                                carCenter: NativeRendererMath.vector4(pose.position, carShadowReach),
                                                carAxes: pose.shadowAxes, carShadow: carShadow)
                encoder.setFrontFacing(.counterClockwise)
                encoder.setCullMode(.none)
                encoder.setRenderPipelineState(skyPipeline)
                encoder.setDepthStencilState(skyDepth)
                encoder.setFragmentBytes(&sky, length: MemoryLayout<NativeSkyUniforms>.stride, index: 0)
                encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
                try live.projection.drawSkyline(encoder, frame: frame)
                encoder.setCullMode(.none)
                encoder.setRenderPipelineState(scenePipeline)
                encoder.setDepthStencilState(sceneDepth)
                encoder.setVertexBytes(&scene, length: MemoryLayout<NativeSceneUniforms>.stride, index: 1)
                encoder.setFragmentBytes(&scene, length: MemoryLayout<NativeSceneUniforms>.stride, index: 1)
                try live.projection.drawRibbon(encoder, frame: frame)
                try live.projection.drawBody(encoder, frame: frame)
                // One actual pinned live vehicle owner: sprung shell then
                // unsprung four wheels, then real optical child after ALL
                // opaque depth. The material plan uses the same scoped pose
                // and source filtered brake; no fallback opaque glass/car.
                #if HIGHWAY_NATIVE_ATTACK_GHOST
                if frame.ghost != nil {
                    try live.vehicle.drawOpaque(encoder,frame:frame)
                    try live.vehicle.drawGhostOpaque(encoder,frame:frame)
                    try live.vehicle.drawGhostOptical(encoder,frame:frame)
                    try live.vehicle.drawOptical(encoder,frame:frame)
                }else{try live.vehicle.draw(encoder,frame:frame)}
                #else
                try live.vehicle.draw(encoder, frame: frame)
                #endif
                return NativeLiveFrameReceipt(seconds: pose.time, speed: pose.speed, frozen: pose.frozen)
            }
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            case .academy(let live):
                let actual=try live.encode(width:drawable.texture.width,height:drawable.texture.height,command:command,descriptor:pass)
                outcome = .init(seconds:actual.time,speed:actual.speed,frozen:actual.frozen)
                if actual.frozen,let callback=onAcademyVisualConfirmed {
                    #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_UI_WITNESS
                    #if HIGHWAY_NATIVE_ACADEMY_CAMERA_UI_WITNESS
                    // This immutable source camera observation is tied to
                    // exactly the same actual submitted drawable command.
                    // Existing GPU completion gate still solely decides when
                    // the callback may fire; no presentation timestamp.
                    let stamp=actual.cameraStamp
                    guard stamp.generation==actual.generation,stamp.tick==actual.tick,stamp.width==drawable.texture.width,stamp.height==drawable.texture.height else{throw NativeRendererError.unavailable("Academy source camera witness command-local identity")}
                    simulatorDrawable=(.init(generation:actual.generation,tick:actual.tick,submission:stamp.submission,evidence:.simulatorGPUCompletedDrawable,presentedTime:nil,cameraStamp:stamp),callback)
                    #else
                    simulatorDrawable=(.init(generation:actual.generation,tick:actual.tick,submission:UUID(),evidence:.simulatorGPUCompletedDrawable,presentedTime:nil),callback)
                    #endif
                    #elseif !targetEnvironment(simulator)
                    let pair=NativeAcademyPresentedPair(generation:actual.generation,tick:actual.tick,deliver:callback)
                    academyPair=pair
                    drawable.addPresentedHandler{shown in
                        let time=shown.presentedTime
                        Task{@MainActor in pair.presented(time)}
                    }
                    #endif
                }
            #endif
            }
            guard let receipt = outcome else {
                // A retired/released binding never contributes an old pose.
                liveDrawActive = false; view.isPaused = true
                return
            }
            // Scope already expired; every command has captured immutable
            // uniforms and geometry. No render work can reuse its live token.
            command.present(drawable)
            let ticket = completion
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_UI_WITNESS
            if let (actual,callback)=simulatorDrawable {
                // Acquired real MTKView.drawable above; command.present
                // already scheduled on that actual drawable. Simulator SDK
                // does not expose physical present callback; deliver only
                // true GPU completion, typed separately with nil timestamp.
                command.addCompletedHandler{finished in
                    guard finished.status == .completed else{return}
                    Task{@MainActor in callback(actual)}
                }
            }
            #elseif !targetEnvironment(simulator)
            if let pair=academyPair {
                command.addCompletedHandler{finished in
                    let success=finished.status == .completed
                    Task{@MainActor in pair.completed(success)}
                }
            }
            #endif
            #endif
            command.addCompletedHandler { [weak self, failureEpoch, failureCallback] finished in
                if let failure = ticket.complete(finished, liveEpoch: failureEpoch) {
                    // No strong renderer capture or callback from Metal
                    // thread. Capture the old run's exact stage callback;
                    // retirement suppresses any late notification and only
                    // the owning live epoch can fail its active admission.
                    Task { @MainActor [weak self, failureCallback, failureEpoch] in
                        self?.reportLiveFailure(NativeRendererError.unavailable("live GPU command: \(failure)"),
                                                epoch: failureEpoch, callback: failureCallback)
                    }
                }
            }
            submitted = true
            command.commit()
            // A committed paused/interrupted/terminal pose remains drawable
            // once, then stop the GPU loop. The stage can explicitly re-request
            // a new frame (e.g. actual Resume/reset) after observing state.
            if receipt.frozen {
                liveDrawActive = false
                view.isPaused = true
            }
            let now = CACurrentMediaTime()
            if now - lastTelemetry >= 0.20 || receipt.frozen {
                lastTelemetry = now
                onTelemetry?(receipt.seconds, receipt.speed)
            }
        } catch {
            // An unqualified scene/pose or scoped token failure cannot
            // partially present or silently restart replay. The acquired slot
            // is abandoned; the stage receives the explicit failure and owns
            // its actual input/physics terminal/retirement decisions.
            reportLiveFailure(error, epoch: failureEpoch, callback: failureCallback)
        }
    }
}
#else
import Foundation
import MetalKit
import QuartzCore
import simd
import os

private struct NativeSceneUniforms {
    var viewProjection: simd_float4x4
    var model: simd_float4x4
    var eye: SIMD4<Float>
    var sun: SIMD4<Float>
    var carCenter: SIMD4<Float>
    var carAxes: SIMD4<Float>
    var carShadow: SIMD4<Float>
}

private struct NativeSkyUniforms {
    var forward: SIMD4<Float>
    var right: SIMD4<Float>
    var up: SIMD4<Float>
    var sun: SIMD4<Float>
    var lens: SIMD4<Float>
}

// Only the small independent completion token outlives each submitted frame.
// A saturated device skips admission; never block the UI for a GPU permit.
private final class NativeRenderCompletion: @unchecked Sendable {
    private let slots = DispatchSemaphore(value: 3)
    private let lock = NSLock()
    private var ready = false
    private var warned = false
    private let vehicleID: Int
    private let log = Logger(subsystem: "io.github.triple6xseven.highway.nativeprototype", category: "render")

    init(vehicleID: Int) { self.vehicleID = vehicleID }

    func tryAcquire() -> Bool { slots.wait(timeout: .now()) == .success }
    func abandon() { slots.signal() }

    func complete(_ command: MTLCommandBuffer) {
        defer { slots.signal() }
        lock.lock()
        defer { lock.unlock() }
        if command.status == .completed {
            if !ready {
                ready = true
                log.notice("NATIVE_SLICE_FRAME_READY vehicle=\(self.vehicleID, privacy: .public)")
            }
        } else if !warned {
            warned = true
            let description = command.error?.localizedDescription ?? "unknown command-buffer failure"
            log.error("Native slice GPU command failed: \(description, privacy: .public)")
        }
    }
}

@MainActor
final class NativeRenderer: NSObject, MTKViewDelegate {
    private weak var view: MTKView?
    private let queue: MTLCommandQueue
    private let skyPipeline: MTLRenderPipelineState
    private let scenePipeline: MTLRenderPipelineState
    private let skyDepth: MTLDepthStencilState
    private let sceneDepth: MTLDepthStencilState
    private let roadProfile: NativeRoadProfile
    private let road: NativeMesh
    private let car: NativeMesh?
    private let authoredScenery: CanyonScenery?
    private let zxcMaterials: ZxcMaterialMetal?
    private let carShadow: SIMD4<Float>
    private let carShadowReach: Float
    private let playback: Playback
    private let sunlight: SIMD3<Float>
    private let completion: NativeRenderCompletion
    private var clock = NativeReplayClock()
    private var lastTelemetry: CFTimeInterval = -.infinity
    var onTelemetry: ((Double, Double) -> Void)?

    init(view: MTKView, asset: SliceAsset) throws {
        let resource = try NativeVehicleResource.reference(for: asset)
        completion = NativeRenderCompletion(vehicleID: resource.rawValue)
        guard let device = view.device ?? MTLCreateSystemDefaultDevice(),
              let commandQueue = device.makeCommandQueue(),
              let library = device.makeDefaultLibrary() else {
            throw NativeRendererError.unavailable("device, command queue or compiled shaders")
        }
        self.view = view
        queue = commandQueue
        commandQueue.label = "Highway native playback"
        view.isPaused = true
        view.device = device
        view.colorPixelFormat = .bgra8Unorm_srgb
        view.depthStencilPixelFormat = .depth32Float
        // The chosen AA is explicit and visible in MTKView.sampleCount; no
        // frame-time or thermal-driven visual scaling exists in this slice.
        view.sampleCount = device.supportsTextureSampleCount(4) ? 4 : (device.supportsTextureSampleCount(2) ? 2 : 1)
        view.autoResizeDrawable = true
        view.framebufferOnly = true
        view.preferredFramesPerSecond = 60
        view.enableSetNeedsDisplay = false
        view.clearColor = MTLClearColor(red: 0.035, green: 0.014, blue: 0.075, alpha: 1)
        view.clearDepth = 1.0

        func makePipeline(vertex: String, fragment: String, label: String) throws -> MTLRenderPipelineState {
            guard let vs = library.makeFunction(name: vertex), let fs = library.makeFunction(name: fragment) else {
                throw NativeRendererError.unavailable("\(label) shader functions")
            }
            let descriptor = MTLRenderPipelineDescriptor()
            descriptor.label = label
            descriptor.vertexFunction = vs; descriptor.fragmentFunction = fs
            descriptor.colorAttachments[0].pixelFormat = view.colorPixelFormat
            descriptor.depthAttachmentPixelFormat = view.depthStencilPixelFormat
            descriptor.rasterSampleCount = view.sampleCount
            return try device.makeRenderPipelineState(descriptor: descriptor)
        }
        skyPipeline = try makePipeline(vertex: "nativeSkyVertex", fragment: "nativeSkyFragment", label: "Sky")
        scenePipeline = try makePipeline(vertex: "nativeSceneVertex", fragment: "nativeSceneFragment", label: "Road and reference vehicle")
        let skyDescriptor = MTLDepthStencilDescriptor()
        skyDescriptor.depthCompareFunction = .always
        skyDescriptor.isDepthWriteEnabled = false
        let sceneDescriptor = MTLDepthStencilDescriptor()
        sceneDescriptor.depthCompareFunction = .less
        sceneDescriptor.isDepthWriteEnabled = true
        guard let skyState = device.makeDepthStencilState(descriptor: skyDescriptor),
              let sceneState = device.makeDepthStencilState(descriptor: sceneDescriptor) else {
            throw NativeRendererError.unavailable("depth state")
        }
        skyDepth = skyState; sceneDepth = sceneState
        let profile = try NativeRoadProfile(asset.route)
        roadProfile = profile
        let authentic = resource == .zxcMobile
        road = try NativeMesh(device: device, label: "Sampled canyon road",
                              data: profile.buildMesh(includePreviewRoadside: !authentic))
        let presentation: NativeVehiclePresentation
        if authentic {
            authoredScenery = try CanyonScenery(device: device, library: library,
                colorPixelFormat: view.colorPixelFormat, depthPixelFormat: view.depthStencilPixelFormat,
                sampleCount: view.sampleCount, asset: asset)
            guard let base = Bundle.main.url(forResource: "ZxcMobile", withExtension: "json"),
                  let side = Bundle.main.url(forResource: "ZxcMobile.materials", withExtension: "json") else {
                throw NativeRendererError.missingVehicle("ZxcMobile material sidecar")
            }
            let mesh = try ZxcMaterialResource.load(baseURL: base, sidecarURL: side,
                                                     revision: asset.sourceRevision, vehicleID: resource.rawValue)
            // Compute the existing artistic contact footprint from the exact
            // opaque+optical positions, not a second fallback GPU mesh.
            var low = SIMD3<Float>(repeating: .infinity), high = SIMD3<Float>(repeating: -.infinity)
            func include(_ position: SIMD4<Float>) {
                let p = SIMD3(position.x, position.y, position.z)
                low = SIMD3(min(low.x,p.x),min(low.y,p.y),min(low.z,p.z))
                high = SIMD3(max(high.x,p.x),max(high.y,p.y),max(high.z,p.z))
            }
            for v in mesh.opaqueVertices { include(v.position) }
            for v in mesh.opticalVertices { include(v.position) }
            presentation = try NativeVehiclePresentation(minimum: low, maximum: high, resource: resource)
            zxcMaterials = try ZxcMaterialMetal(device:device,library:library,
                colorPixelFormat:view.colorPixelFormat,depthPixelFormat:view.depthStencilPixelFormat,
                sampleCount:view.sampleCount,mesh:mesh)
            car = nil
        } else {
            // Kaido remains the old native comparison scene and static mesh.
            authoredScenery = nil
            zxcMaterials = nil
            let body = try loadVehicleMesh(device: device, revision: asset.sourceRevision, resource: resource)
            presentation = body.presentation
            car = body.mesh
        }
        carShadow = presentation.shadow
        carShadowReach = presentation.shadowReach
        playback = Playback(asset: asset)
        let azimuth = profile.stations[0].heading - 0.28
        sunlight = NativeRendererMath.unit(SIMD3(sin(azimuth), 0.20, -cos(azimuth)), fallback: SIMD3(0, 0, -1))
        super.init()
        view.delegate = self
    }

    // Platform calls this for both app/scene lifecycle and explicit pauses.
    // While inactive the logical cursor is frozen, even if the device's
    // display link fires late or is suspended for several minutes.
    func setActive(_ active: Bool) {
        guard clock.setActive(active, now: CACurrentMediaTime(), duration: playback.duration) else { return }
        view?.isPaused = !clock.shouldRender
        if active { lastTelemetry = -.infinity }
    }

    func reset() {
        clock.reset(now: CACurrentMediaTime())
        lastTelemetry = -.infinity
        view?.isPaused = !clock.shouldRender
        if let onTelemetry { onTelemetry(0, playback.frame(at: 0).speed) }
    }

    func mtkView(_ view: MTKView, drawableSizeWillChange size: CGSize) {
        // MTKView owns its drawable, depth and MSAA resources. Projection is
        // derived from the drawable actually admitted below, so a rotation
        // cannot submit a stale width/height or allocate a second framebuffer.
    }

    func draw(in view: MTKView) {
        guard clock.shouldRender, completion.tryAcquire() else { return }
        var submitted = false
        defer { if !submitted { completion.abandon() } }
        guard view.drawableSize.width > 0, view.drawableSize.height > 0,
              let pass = view.currentRenderPassDescriptor, let drawable = view.currentDrawable,
              let command = queue.makeCommandBuffer() else { return }
        // Nothing reads the depth attachment after this single render pass.
        pass.depthAttachment.loadAction = .clear
        pass.depthAttachment.storeAction = .dontCare
        guard let encoder = command.makeRenderCommandEncoder(descriptor: pass) else { return }
        // Drawable dimensions, not stale screen bounds, own the projection.
        let aspect = Float(drawable.texture.width) / Float(drawable.texture.height)
        let now = CACurrentMediaTime(), time = clock.seconds(at: now, duration: playback.duration)
        let frame = playback.frame(at: time)
        let position = SIMD3<Float>(Float(frame.x), Float(frame.y), Float(frame.z))
        let vehicle = NativeRendererMath.vehicleAxes(yaw: Float(frame.yaw), road: roadProfile.attitude(at: frame.s))
        let camera = NativeRendererMath.chase(position: position, vehicle: vehicle, aspect: aspect)
        let sun = NativeRendererMath.vector4(sunlight)
        var sky = NativeSkyUniforms(forward: NativeRendererMath.vector4(camera.axes.forward),
                                    right: NativeRendererMath.vector4(camera.axes.right),
                                    up: NativeRendererMath.vector4(camera.axes.up), sun: sun,
                                    lens: SIMD4(camera.halfTan.x, camera.halfTan.y, 0, 0))
        var scene = NativeSceneUniforms(viewProjection: camera.viewProjection, model: matrix_identity_float4x4,
                                        eye: NativeRendererMath.vector4(camera.eye, 1), sun: sun,
                                        carCenter: NativeRendererMath.vector4(position, carShadowReach),
                                        carAxes: SIMD4(cos(Float(frame.yaw)), sin(Float(frame.yaw)),
                                                       sin(Float(frame.yaw)), -cos(Float(frame.yaw))),
                                        carShadow: carShadow)
        command.label = "Native replay frame"
        encoder.label = "Sky, canyon ribbon, reference vehicle"
        encoder.setFrontFacing(.counterClockwise)
        encoder.setCullMode(.none)
        encoder.setRenderPipelineState(skyPipeline)
        encoder.setDepthStencilState(skyDepth)
        encoder.setFragmentBytes(&sky, length: MemoryLayout<NativeSkyUniforms>.stride, index: 0)
        encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
        authoredScenery?.drawSkyline(encoder, camera: camera, station: frame.s)
        encoder.setCullMode(.none)
        encoder.setRenderPipelineState(scenePipeline)
        encoder.setDepthStencilState(sceneDepth)
        // set*Bytes copies a tiny constant snapshot into this submission. No
        // shared CPU/GPU mutable uniform buffer or per-frame mesh allocation.
        encoder.setVertexBytes(&scene, length: MemoryLayout<NativeSceneUniforms>.stride, index: 1)
        encoder.setFragmentBytes(&scene, length: MemoryLayout<NativeSceneUniforms>.stride, index: 1)
        road.draw(encoder)
        authoredScenery?.drawBody(encoder, camera: camera, drawableHeight: drawable.texture.height)
        scene.model = NativeRendererMath.model(position: position, axes: vehicle)
        if let materials = zxcMaterials {
            // This recorded pose fixture does not carry brake pedal values.
            // Neutral lamp state is explicit, rather than inventing telemetry.
            let materialFrame = ZxcMaterialFrame(viewProjection: camera.viewProjection,
                model: scene.model, eye: camera.eye, braking: 0)
            guard materials.encode(encoder, frame: materialFrame) else {
                encoder.endEncoding(); return
            }
        } else if let car {
            encoder.setCullMode(.none)
            encoder.setRenderPipelineState(scenePipeline)
            encoder.setDepthStencilState(sceneDepth)
            encoder.setVertexBytes(&scene, length: MemoryLayout<NativeSceneUniforms>.stride, index: 1)
            encoder.setFragmentBytes(&scene, length: MemoryLayout<NativeSceneUniforms>.stride, index: 1)
            car.draw(encoder)
        } else {
            encoder.endEncoding(); return
        }
        encoder.endEncoding()
        command.present(drawable)
        let ticket = completion
        command.addCompletedHandler { finished in ticket.complete(finished) }
        submitted = true
        command.commit()
        if now - lastTelemetry >= 0.20 || time >= playback.duration {
            lastTelemetry = now
            onTelemetry?(time, frame.speed)
        }
        // A replay ends at the recorded endpoint; no jump back into motion
        // and no GPU loop drawing the same frozen scene. Reset explicitly
        // starts it again, including after a background/foreground cycle.
        if time >= playback.duration {
            clock.finish(duration: playback.duration)
            view.isPaused = true
        }
    }
}
#endif
