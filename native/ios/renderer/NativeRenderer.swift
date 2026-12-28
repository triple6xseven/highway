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
