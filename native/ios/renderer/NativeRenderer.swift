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
        let delivery = drainedLocked()
        lock.unlock()
        deliver(delivery)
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
        let delivery = drainedLocked()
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
        deliver(delivery)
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
}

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
    var onTelemetry: ((Double, Double) -> Void)?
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

    init(view: MTKView, asset: SliceAsset, mode: NativeRendererMode = .recorded) throws {
        let resource = try NativeVehicleResource.reference(for: asset)
        let liveMode: Bool
        switch mode { case .recorded: liveMode = false; case .restrictedLive: liveMode = true }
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
            let full = try CanyonFullSceneryAsset(device: device, library: library,
                colorPixelFormat: view.colorPixelFormat, depthPixelFormat: view.depthStencilPixelFormat,
                sampleCount: view.sampleCount, asset: asset)
            let projection = try GroundedFullSceneProjection(binding: binding, asset: full)
            let vehicle = try ZxcLiveVehicleMetal(projection: projection, asset: asset,
                baseURL: base, sidecarURL: side, device: device, library: library,
                colorPixelFormat: view.colorPixelFormat, depthPixelFormat: view.depthStencilPixelFormat,
                sampleCount: view.sampleCount)
            presentation = vehicle.presentation
            resources = .restrictedLive(.init(projection: projection, vehicle: vehicle))
            // The full capability has verified this exact source route. No
            // second road profile/playback/scene asset is retained here.
            sourceHeading = Float(asset.route.samples[0].heading)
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
        switch resources {
        case .recorded(let recorded):
            guard clock.setActive(active, now: CACurrentMediaTime(), duration: recorded.playback.duration) else { return }
            view?.isPaused = !clock.shouldRender
            if active { lastTelemetry = -.infinity }
        case .restrictedLive:
            guard !liveFailed else { return }
            // Explicit true can re-request a single frozen frame (newly
            // paused/reset/terminal, rotated drawable) or resumed drawing.
            let changed = liveDrawActive != active
            liveDrawActive = active
            if let view, view.isPaused == active { view.isPaused = !active }
            if active && changed { lastTelemetry = -.infinity }
        }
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

    /// Permanent synchronous admission retirement; detach only our own view.
    /// A subsequent StageController transition must await drainRetirement()
    /// before releasing/replacing this exact renderer's GPU owners.
    func beginRetirement() {
        guard !retiring else { return }
        retiring = true
        liveDrawActive = false
        completion.stopAdmission()
        onTelemetry = nil
        onRestrictedLiveFailure = nil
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
        resources = nil
        let receipt = NativeRendererRetirementReceipt(admittedFrames: counts.admittedFrames,
            completedGPUFrames: counts.completedGPUFrames, abandonedFrames: counts.abandonedFrames,
            failedGPUFrames: counts.failedGPUFrames, inFlightFrames: counts.inFlightFrames,
            admissionClosed: counts.admissionClosed, delegateDetached: detachedOwnDelegate && view == nil,
            callbacksDetached: onTelemetry == nil && onRestrictedLiveFailure == nil, modeResourcesReleased: resources == nil)
        precondition(receipt.fullyRetired)
        return receipt
    }

    private func reportLiveFailure(_ error: Error, epoch: UInt64,
                                   callback: (@MainActor @Sendable (Error) -> Void)?) {
        guard !retiring, case .some(.restrictedLive(_)) = resources else { return }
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
        case .restrictedLive(let live): drawRestrictedLive(in: view, live: live)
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

    private func drawRestrictedLive(in view: MTKView, live: NativeRestrictedLiveScene) {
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
        guard let command = queue.makeCommandBuffer() else {
            reportLiveFailure(NativeRendererError.unavailable("restricted live GPU command buffer"),
                              epoch: failureEpoch, callback: failureCallback)
            return
        }
        pass.depthAttachment.loadAction = .clear
        pass.depthAttachment.storeAction = .dontCare
        command.label = "Native restricted live frame"
        do {
            // This scope reads the actual binding snapshot ONCE. Prepare
            // validates new full v2 scene coverage before touching encoder
            // state; physical owner cadence remains exclusively StageController's.
            let outcome = try live.projection.withFrame(drawableWidth: drawable.texture.width,
                drawableHeight: drawable.texture.height) { frame -> NativeLiveFrameReceipt in
                guard let encoder = command.makeRenderCommandEncoder(descriptor: pass) else {
                    throw NativeRendererError.unavailable("restricted live GPU render encoder")
                }
                defer { encoder.endEncoding() }
                encoder.label = "Sky, full Canyon source road/scenery, live ZXC shell/wheels/optics"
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
                try live.vehicle.draw(encoder, frame: frame)
                return NativeLiveFrameReceipt(seconds: pose.time, speed: pose.speed, frozen: pose.frozen)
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
