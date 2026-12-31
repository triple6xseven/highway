#if canImport(Metal) && canImport(QuartzCore)
import Foundation
import Metal
import QuartzCore
import simd

/// One lifetime per real Tidal session. No simulation, clock, MTKView or replay
/// belongs here. Input is a committed pose, not a separately advancing vehicle.
final class TidalLiveMetal {
    enum Failure: Error, Equatable { case layout, world, car, device, resource(String), invalidPass, invalidFrame, retired, unavailable }
    struct Submission { let serial: UInt64; let shadowPagesRendered: Int }
    enum Event {
        case completed(UInt64), presented(UInt64, Double), unshown(UInt64), failed(UInt64, String)
    }
    private struct Camera {
        let clip: simd_float4x4
        let eye, forward, right, up: SIMD4<Float>
    }
    private struct PagePair {
        let near, far: AfterglowShadowGrid.GPUPage
    }
    private struct HeldPage {
        let anchor: SIMD3<Float>
        let page: AfterglowShadowGrid.Page
    }
    private let device: MTLDevice, queue: MTLCommandQueue, atlas: MTLTexture
    private let sky, world, caster, body, optics: MTLRenderPipelineState
    private let skyDepth, worldDepth, carDepth, opticalDepth: MTLDepthStencilState
    private let terrainVertices, terrainIndices, carVertices, carIndices, opticVertices, opticIndices: MTLBuffer
    private let indexCount: Int, paint: SIMD4<Float>, rim: SIMD4<Float>
    let contactSupport: ZxcNativeContactSupport
    var staticMeshBytes: Int { terrainVertices.length + terrainIndices.length }
    var carMeshBytes: Int { carVertices.length + carIndices.length + opticVertices.length + opticIndices.length }
    static let maxInFlight = 2
    @MainActor private var lastSerial: UInt64 = 0
    @MainActor private var pending = 0
    @MainActor private var closed = false
    @MainActor private var fault = false
    @MainActor private var waiters: [@MainActor () -> Void] = []
    // Last submitted pages on this one serial queue; never shared with another
    // renderer. A command error poisons the owner instead of reusing bad pages.
    @MainActor private var lastNear: HeldPage?
    @MainActor private var lastFar: HeldPage?

    init(device: MTLDevice, mesh: TidalDistrictMesh, districtLibrary: MTLLibrary, carLibrary: MTLLibrary,
         baseURL: URL, sidecarURL: URL) throws {
        guard device === districtLibrary.device, device === carLibrary.device,
              let q = device.makeCommandQueue() else { throw Failure.device }
        self.device = device; queue = q
        guard MemoryLayout<TidalDistrictMesh.Vertex>.stride == 48, MemoryLayout<Camera>.stride == 128,
              MemoryLayout<AfterglowLighting.Frame>.stride == 64, MemoryLayout<PagePair>.stride == 96,
              MemoryLayout<AfterglowShadowGrid.GPUPage>.stride == 48, MemoryLayout<UInt32>.stride == 4,
              MemoryLayout<ZxcMaterialUniforms>.stride == 176,
              MemoryLayout<ZxcOpaqueVertex>.stride == 48, MemoryLayout<ZxcOpticVertex>.stride == 48 else { throw Failure.layout }
        guard !mesh.vertices.isEmpty, mesh.vertices.count <= TidalDistrictMesh.maxVertices,
              !mesh.indices.isEmpty, mesh.indices.count <= TidalDistrictMesh.maxIndices, mesh.indices.count % 3 == 0,
              mesh.indices.allSatisfy({ Int($0) < mesh.vertices.count }) else { throw Failure.world }
        let stock = CityVehicleDrawResource.stock
        guard stock.vehicleID == 31, stock.vehicleID == ZxcMaterialResource.vehicleID,
              stock.sourceRevision == ZxcMaterialResource.sourceRevision,
              stock.baseSHA256 == ZxcMaterialResource.baseSHA256, stock.sidecarSHA256 == ZxcMaterialResource.sidecarSHA256,
              stock.bufferBytes == 1_415_328 else { throw Failure.car }
        let car = try ZxcMaterialResource.load(baseURL: baseURL, sidecarURL: sidecarURL,
                                               revision: stock.sourceRevision, vehicleID: stock.vehicleID)
        guard car.opaqueIndices.count == stock.opaqueIndices, car.opticalIndices.count == stock.opticIndices,
              CityVehiclePoseAsset.rearRight.upperBound == stock.opaqueIndices, CityVehiclePoseAsset.opticalIndices.upperBound == stock.opticIndices else { throw Failure.car }

        func position(_ p: SIMD4<Float>) -> SIMD3<Float> { SIMD3(p.x,p.y,p.z) }
        let split = ZxcNativeContactSupport.bodyCount
        contactSupport = try ZxcNativeContactSupport(body: car.opaqueVertices.prefix(split).map { position($0.position) },
                                                     optics: car.opticalVertices.map { position($0.position) },
                                                     wheels: car.opaqueVertices.dropFirst(split).map { position($0.position) }, steeredWheels: true)

        func buffer<T>(_ items: [T], _ name: String) throws -> MTLBuffer {
            guard let result = items.withUnsafeBufferPointer({ p -> MTLBuffer? in
                guard let start = p.baseAddress, p.count > 0 else { return nil }
                return device.makeBuffer(bytes: start, length: p.count * MemoryLayout<T>.stride, options: .storageModeShared)
            }) else { throw Failure.resource(name) }
            result.label = name; return result
        }
        terrainVertices = try buffer(mesh.vertices, "Tidal static district vertices")
        terrainIndices = try buffer(mesh.indices, "Tidal static district indices")
        indexCount = mesh.indices.count
        carVertices = try buffer(car.opaqueVertices, "ZXC31 shell and four wheels")
        carIndices = try buffer(car.opaqueIndices, "ZXC31 genuine opaque range")
        opticVertices = try buffer(car.opticalVertices, "ZXC31 glass and covers")
        opticIndices = try buffer(car.opticalIndices, "ZXC31 original optic order")
        paint = SIMD4(car.paintLinear,1); rim = SIMD4(car.rimLinear,1)

        let td = MTLTextureDescriptor()
        td.textureType = .type2DArray; td.pixelFormat = .depth16Unorm
        td.width = AfterglowShadowGrid.Layout.resolution; td.height = td.width; td.arrayLength = 2
        td.storageMode = .private; td.usage = [.renderTarget, .shaderRead]
        guard let t = device.makeTexture(descriptor: td) else { throw Failure.resource("static shadow atlas") }
        atlas = t; atlas.label = "Tidal 2 x 512 depth16 static directional shadow"
        func pipeline(_ lib: MTLLibrary, _ vertex: String, _ fragment: String?, blend: Bool = false) throws -> MTLRenderPipelineState {
            let d = MTLRenderPipelineDescriptor(); d.label = vertex
            guard let v = lib.makeFunction(name: vertex) else { throw Failure.resource(vertex) }
            d.vertexFunction = v
            if let fragment {
                guard let f = lib.makeFunction(name: fragment) else { throw Failure.resource(fragment) }
                d.fragmentFunction = f; d.depthAttachmentPixelFormat = .depth32Float
                let color = d.colorAttachments[0]!
                color.pixelFormat = .bgra8Unorm_srgb; color.isBlendingEnabled = blend
                if blend {
                    color.rgbBlendOperation = .add; color.alphaBlendOperation = .add
                    color.sourceRGBBlendFactor = .one; color.destinationRGBBlendFactor = .oneMinusSourceAlpha
                    color.sourceAlphaBlendFactor = .one; color.destinationAlphaBlendFactor = .oneMinusSourceAlpha
                }
            } else { d.depthAttachmentPixelFormat = .depth16Unorm }
            return try device.makeRenderPipelineState(descriptor: d)
        }
        sky = try pipeline(districtLibrary, "tidalSkyVertex", "tidalSkyFragment")
        world = try pipeline(districtLibrary, "tidalVertex", "tidalFragment")
        caster = try pipeline(districtLibrary, "tidalShadow", nil)
        body = try pipeline(carLibrary, "zxcMaterialOpaqueVertex", "zxcMaterialOpaqueFragment")
        optics = try pipeline(carLibrary, "zxcMaterialOpticalVertex", "zxcMaterialOpticalFragment", blend: true)
        func depth(_ compare: MTLCompareFunction, write: Bool) throws -> MTLDepthStencilState {
            let d = MTLDepthStencilDescriptor(); d.depthCompareFunction = compare; d.isDepthWriteEnabled = write
            guard let s = device.makeDepthStencilState(descriptor: d) else { throw Failure.resource("depth") }; return s
        }
        skyDepth = try depth(.always, write: false)
        worldDepth = try depth(.lessEqual, write: true)
        carDepth = try depth(.less, write: true)
        opticalDepth = try depth(.lessEqual, write: false)
    }

    /// Synchronously refuses new work, then drains GPU commands without waiting
    /// on the main thread. A presentation handler can legally outlive retirement.
    @MainActor func retire(_ done: @escaping @MainActor () -> Void) {
        closed = true
        if pending == 0 { done() } else { waiters.append(done) }
    }
    /// nil means backpressure only. No offscreen substitution for a bad
    /// drawable; GPU completion is never reported as a displayed frame.
    @MainActor func submit(descriptor: MTLRenderPassDescriptor, drawable: CAMetalDrawable,
                            frame: TidalLivePresentation.Frame, brake: Double,
                            event: @escaping @MainActor (Event)->Void) throws -> Submission? {
        try encode(descriptor: descriptor, drawable: drawable, frame: frame, brake: brake, includeCar: true, event: event)
    }
    #if HIGHWAY_TIDAL_LIVE_METAL_TEST
    @MainActor func offscreenForQualification(descriptor: MTLRenderPassDescriptor, frame: TidalLivePresentation.Frame,
                                               brake: Double, includeCar: Bool, event: @escaping @MainActor (Event)->Void) throws -> Submission? {
        try encode(descriptor: descriptor, drawable: nil, frame: frame, brake: brake, includeCar: includeCar, event: event)
    }
    #endif

    @MainActor private func encode(descriptor d: MTLRenderPassDescriptor, drawable: CAMetalDrawable?, frame: TidalLivePresentation.Frame,
                                    brake: Double, includeCar: Bool, event: @escaping @MainActor (Event)->Void) throws -> Submission? {
        guard !closed else { throw Failure.retired }
        guard !fault, lastSerial < UInt64.max else { throw Failure.unavailable }
        guard pending < Self.maxInFlight else { return nil }
        guard let color = d.colorAttachments[0].texture, let z = d.depthAttachment.texture,
              color.device === device, z.device === device, color.textureType == .type2D, z.textureType == .type2D,
              color.pixelFormat == .bgra8Unorm_srgb, z.pixelFormat == .depth32Float, color.sampleCount == 1, z.sampleCount == 1,
              color.width == z.width, color.height == z.height, color.width > 0, color.height > 0,
              CityDrawableAttachmentPolicy.renderTarget(color), z.usage.contains(.renderTarget),
              d.colorAttachments[0].loadAction == .clear, d.colorAttachments[0].storeAction == .store,
              d.depthAttachment.loadAction == .clear, d.depthAttachment.clearDepth == 1,
              d.depthAttachment.storeAction == .dontCare || d.depthAttachment.storeAction == .store,
              d.colorAttachments[0].slice == 0, d.colorAttachments[0].level == 0, d.colorAttachments[0].depthPlane == 0,
              d.depthAttachment.slice == 0, d.depthAttachment.level == 0, d.depthAttachment.depthPlane == 0,
              d.colorAttachments[0].resolveTexture == nil, d.depthAttachment.resolveTexture == nil,
              d.stencilAttachment.texture == nil, (1...7).allSatisfy({d.colorAttachments[$0].texture == nil}) else { throw Failure.invalidPass }
        if let drawable {
            guard color === drawable.texture else { throw Failure.invalidPass }
        } else if color.isFramebufferOnly || color.storageMode != .private { throw Failure.invalidPass }

        let c = frame.camera, pose = frame.pose
        func finite(_ v: SIMD4<Float>) -> Bool { v.x.isFinite && v.y.isFinite && v.z.isFinite && v.w.isFinite }
        func finiteMatrix(_ m: simd_float4x4) -> Bool { finite(m.columns.0) && finite(m.columns.1) && finite(m.columns.2) && finite(m.columns.3) }
        guard brake.isFinite, (0...1).contains(brake),
              c.tanHalfVerticalFOV.isFinite, c.tanHalfVerticalFOV > 0,
              abs(c.aspect - Float(color.width)/Float(color.height)) < 0.0001 else { throw Failure.invalidFrame }
        var camera = Camera(clip: c.metalMatrix, eye: SIMD4(c.eye,1), forward: SIMD4(c.forward,0),
                            right: SIMD4(c.right,c.aspect*c.tanHalfVerticalFOV), up: SIMD4(c.up,c.tanHalfVerticalFOV))
        guard finite(camera.eye), finite(camera.forward), finite(camera.right), finite(camera.up), finiteMatrix(camera.clip),
              finiteMatrix(pose.sprung.metalMatrix), finiteMatrix(pose.frontLeft.metalMatrix), finiteMatrix(pose.frontRight.metalMatrix),
              finiteMatrix(pose.rearLeft.metalMatrix), finiteMatrix(pose.rearRight.metalMatrix) else { throw Failure.invalidFrame }
        var light = AfterglowLighting.Frame.dusk
        let anchor = c.eye - SIMD3<Float>(0,2,0), sun = AfterglowLighting.rgb(light.toSunExposure)
        // The largest sampled radii are 42 m / 128 m. Reuse an existing clean
        // page within 4 m / 12 m: each footprint stays inside its 48 m / 144 m
        // band, avoiding map redraws just because the camera moved one texel.
        func page(near: Bool, previous: HeldPage?) throws -> HeldPage {
            let margin: Float = near ? 4 : 12
            if let previous, simd_distance_squared(previous.anchor, anchor) <= margin*margin { return previous }
            guard let layout = AfterglowShadowGrid.layout(anchor: anchor, toSun: sun) else { throw Failure.invalidFrame }
            return HeldPage(anchor: anchor, page: near ? layout.near : layout.far)
        }
        let near = try page(near: true, previous: lastNear), far = try page(near: false, previous: lastFar)
        let nearDirty = near.page != lastNear?.page, farDirty = far.page != lastFar?.page
        guard let cmd = queue.makeCommandBuffer() else { throw Failure.resource("command buffer") }
        cmd.label = "Tidal live world and ZXC"
        let serial = lastSerial + 1
        func shadow(_ page: AfterglowShadowGrid.Page, _ slice: Int) throws {
            let pass = MTLRenderPassDescriptor(); pass.depthAttachment.texture = atlas; pass.depthAttachment.slice = slice
            pass.depthAttachment.clearDepth = 1; pass.depthAttachment.loadAction = .clear; pass.depthAttachment.storeAction = .store
            guard let e = cmd.makeRenderCommandEncoder(descriptor: pass) else { throw Failure.resource("shadow encoder") }
            e.setRenderPipelineState(caster); e.setDepthStencilState(worldDepth); e.setCullMode(.none)
            e.setViewport(.init(originX: 0,originY: 0,width: Double(atlas.width),height: Double(atlas.height),znear: 0,zfar: 1))
            var gpu = page.gpu
            e.setVertexBuffer(terrainVertices,offset: 0,index: 0); e.setVertexBytes(&gpu,length: MemoryLayout<AfterglowShadowGrid.GPUPage>.stride,index: 1)
            e.drawIndexedPrimitives(type: .triangle,indexCount: indexCount,indexType: .uint32,indexBuffer: terrainIndices,indexBufferOffset: 0)
            e.endEncoding()
        }
        if nearDirty { try shadow(near.page, 0) }
        if farDirty { try shadow(far.page, 1) }
        guard let e = cmd.makeRenderCommandEncoder(descriptor: d) else { throw Failure.resource("scene encoder") }
        // One target and one depth pass: buildings occlude the car, wheels
        // write depth, authored glass/covers follow the opaque world/body.
        e.setViewport(.init(originX: 0,originY: 0,width: Double(color.width),height: Double(color.height),znear: 0,zfar: 1))
        e.setRenderPipelineState(sky); e.setDepthStencilState(skyDepth); e.setCullMode(.none)
        e.setFragmentBytes(&camera,length: MemoryLayout<Camera>.stride,index: 0)
        e.setFragmentBytes(&light,length: MemoryLayout<AfterglowLighting.Frame>.stride,index: 1)
        e.drawPrimitives(type: .triangle,vertexStart: 0,vertexCount: 3)
        e.setRenderPipelineState(world); e.setDepthStencilState(worldDepth)
        e.setVertexBuffer(terrainVertices,offset: 0,index: 0); e.setVertexBytes(&camera,length: MemoryLayout<Camera>.stride,index: 1)
        var pages = PagePair(near: near.page.gpu, far: far.page.gpu), mask: UInt32 = 7
        e.setFragmentBytes(&pages,length: MemoryLayout<PagePair>.stride,index: 2); e.setFragmentBytes(&mask,length: 4,index: 3)
        e.setFragmentTexture(atlas,index: 0)
        e.drawIndexedPrimitives(type: .triangle,indexCount: indexCount,indexType: .uint32,indexBuffer: terrainIndices,indexBufferOffset: 0)
        if includeCar {
            var u = ZxcMaterialUniforms(viewProjection: camera.clip,model: pose.sprung.metalMatrix,eyeBrake: SIMD4(c.eye,Float(brake)),paint: paint,rim: rim)
            func drawPart(_ model: CityVehicleModel, _ range: Range<Int>) {
                u.model = model.metalMatrix
                e.setVertexBytes(&u,length: MemoryLayout<ZxcMaterialUniforms>.stride,index: 1)
                e.drawIndexedPrimitives(type: .triangle,indexCount: range.count,indexType: .uint32,indexBuffer: carIndices,indexBufferOffset: range.lowerBound * 4)
            }
            e.setRenderPipelineState(body); e.setDepthStencilState(carDepth); e.setCullMode(.none); e.setFrontFacing(.counterClockwise)
            e.setVertexBuffer(carVertices,offset: 0,index: 0)
            drawPart(pose.sprung,CityVehiclePoseAsset.bodyIndices); drawPart(pose.frontLeft,CityVehiclePoseAsset.frontLeft); drawPart(pose.frontRight,CityVehiclePoseAsset.frontRight); drawPart(pose.rearLeft,CityVehiclePoseAsset.rearLeft); drawPart(pose.rearRight,CityVehiclePoseAsset.rearRight)
            e.setRenderPipelineState(optics); e.setDepthStencilState(opticalDepth); e.setCullMode(.back)
            e.setVertexBuffer(opticVertices,offset: 0,index: 0)
            u.model = pose.sprung.metalMatrix; e.setVertexBytes(&u,length: MemoryLayout<ZxcMaterialUniforms>.stride,index: 1)
            e.drawIndexedPrimitives(type: .triangle,indexCount: ZxcMaterialResource.opticalIndexCount,indexType: .uint32,indexBuffer: opticIndices,indexBufferOffset: 0)
        }
        e.endEncoding()
        if let drawable {
            drawable.addPresentedHandler { [weak self] shown in
                let time = shown.presentedTime
                Task { @MainActor in
                    guard let self, !self.closed, !self.fault else { return }
                    event(time.isFinite && time > 0 ? .presented(serial,time) : .unshown(serial))
                }
            }
            cmd.present(drawable)
        }
        cmd.addCompletedHandler { [self] finished in
            let success = finished.status == .completed
            let message = success ? "" : (finished.error?.localizedDescription ?? "GPU command status " + String(finished.status.rawValue))
            Task { @MainActor in
                self.pending -= 1
                if !success { self.fault = true; self.lastNear = nil; self.lastFar = nil }
                event(success ? .completed(serial) : .failed(serial,message))
                if self.pending == 0 && self.closed {
                    let callbacks = self.waiters; self.waiters.removeAll()
                    for callback in callbacks { callback() }
                }
            }
        }
        pending += 1; lastSerial = serial; lastNear = near; lastFar = far
        cmd.commit()
        return .init(serial: serial, shadowPagesRendered: (nearDirty ? 1 : 0) + (farDirty ? 1 : 0))
    }
}
#endif
