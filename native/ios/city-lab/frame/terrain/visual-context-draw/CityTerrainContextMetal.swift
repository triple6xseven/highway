import Foundation
import Metal

/// Standalone, offscreen lab component. It does NOT submit a command buffer,
/// present, or claim to own a live Stage, viewport, late ink, or current frame.
@MainActor final class CityTerrainContextMetal {
    private let device: MTLDevice
    let selectionCache: CityTerrainVisualSelectionCache
    private let mesh: CityTerrainVisualResource
    private let vertex, index: MTLBuffer
    private let tex: [String: MTLTexture]
    private let pipelines: [MTLRenderPipelineState]
    private let depthState: MTLDepthStencilState

    init(queue: MTLCommandQueue, library: MTLLibrary, mesh: CityTerrainVisualResource) throws {
        let d = queue.device
        guard library.device === d else { throw CityTerrainContextDrawError.gpu }
        self.device = d
        self.mesh = mesh
        self.selectionCache = CityTerrainVisualSelectionCache(mesh.selection)
        func buffer(_ bytes: Data) throws -> MTLBuffer {
            guard let b = bytes.withUnsafeBytes({ d.makeBuffer(bytes: $0.baseAddress!, length: $0.count, options: .storageModeShared) })
            else { throw CityTerrainContextDrawError.gpu }; return b
        }
        // Only a sealed, once-loaded resource can supply these immutable data.
        vertex = try buffer(mesh.vertices)
        index = try buffer(mesh.indices)
        func texture(_ data: Data, _ width: Int, _ height: Int, _ format: MTLPixelFormat, _ mip: Bool) throws -> MTLTexture {
            guard data.count == width * height * 4 else { throw CityTerrainContextDrawError.shape }
            let desc = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: format, width: width, height: height, mipmapped: mip)
            #if os(macOS)
            desc.storageMode = d.hasUnifiedMemory ? .shared : .managed
            #else
            desc.storageMode = .shared
            #endif
            desc.usage = .shaderRead
            guard let t = d.makeTexture(descriptor: desc) else { throw CityTerrainContextDrawError.gpu }
            data.withUnsafeBytes { t.replace(region: MTLRegionMake2D(0,0,width,height), mipmapLevel: 0,
                withBytes: $0.baseAddress!, bytesPerRow: width*4) }
            return t
        }
        var textures = ["heightField": try texture(mesh.heightField,720,720,.r32Float,false)]
        for field in mesh.textures {
            let format: MTLPixelFormat
            switch field.format {
            case "r32float-le": format = .r32Float
            case "rgba8-linear": format = .rgba8Unorm
            default: throw CityTerrainContextDrawError.shape
            }
            textures[field.id] = try texture(field.bytes,field.width,field.height,format,field.mipmaps)
        }
        guard Set(textures.keys) == Set(["heightField","bendField","gardens","rough","cityInk","tideMap"]),
              let upload = queue.makeCommandBuffer(), let blit = upload.makeBlitCommandEncoder()
        else { throw CityTerrainContextDrawError.gpu }
        for t in textures.values where t.mipmapLevelCount > 1 { blit.generateMipmaps(for:t) }
        blit.endEncoding(); upload.commit(); upload.waitUntilCompleted() // Once, at admission. Never on a frame.
        guard upload.status == .completed else { throw CityTerrainContextDrawError.gpu }
        tex = textures
        guard let vf = library.makeFunction(name:"cityTerrainContextVertex") else { throw CityTerrainContextDrawError.gpu }
        var states = [MTLRenderPipelineState]()
        for outer in [false,true] {
            var value = outer
            let constants = MTLFunctionConstantValues()
            constants.setConstantValue(&value,type:.bool,index:0)
            let desc = MTLRenderPipelineDescriptor()
            desc.vertexFunction = vf
            desc.fragmentFunction = try library.makeFunction(name:"cityTerrainContextFragment",constantValues:constants)
            desc.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
            desc.depthAttachmentPixelFormat = .depth32Float
            states.append(try d.makeRenderPipelineState(descriptor:desc))
        }
        pipelines = states
        let dd = MTLDepthStencilDescriptor()
        dd.depthCompareFunction = .lessEqual; dd.isDepthWriteEnabled = true
        guard let ds = d.makeDepthStencilState(descriptor:dd) else { throw CityTerrainContextDrawError.gpu }
        depthState = ds
    }

    /// One immutable prepared geometry/material draw. Minted only after
    /// checking source receipt, camera, reach and exact target identities.
    /// No stage authority: outer coordinator still owns the composed lease
    /// and must check it before opening/using the actual render pass.
    struct Prepared {
        fileprivate let plan: CityTerrainContextFramePlan
        fileprivate let color, depth: MTLTexture
        fileprivate init(plan:CityTerrainContextFramePlan,color:MTLTexture,depth:MTLTexture) {
            self.plan=plan;self.color=color;self.depth=depth
        }
    }

    /// Does not touch any GPU command-buffer or encoder. Coordinator should
    /// preflight all layers, then revalidate against its actual attachments.
    func prepareComposed(color: MTLTexture, depth: MTLTexture,
                        receipt: CityTerrainVisualSelectionCache.Receipt,
                        glClipColumns: [SIMD4<Double>], material: CityStockTerrainUniforms) throws -> Prepared {
        try prepare(color:color,depth:depth,receipt:receipt,glClipColumns:glClipColumns,material:material)
    }

    private func prepare(color: MTLTexture, depth: MTLTexture,
                         receipt: CityTerrainVisualSelectionCache.Receipt,
                         glClipColumns: [SIMD4<Double>], material: CityStockTerrainUniforms) throws -> Prepared {
        guard selectionCache.isCurrentSelection(receipt) else { throw CityTerrainContextDrawError.stale }
        let v = receipt.input
        guard color.device === device, depth.device === device,
              color.pixelFormat == .bgra8Unorm_srgb, depth.pixelFormat == .depth32Float,
              color.textureType == .type2D, depth.textureType == .type2D,
              color.sampleCount == 1, depth.sampleCount == 1,
              color.usage.contains(.renderTarget), depth.usage.contains(.renderTarget),
              color.width == v.width, color.height == v.height, depth.width == v.width, depth.height == v.height
        else { throw CityTerrainContextDrawError.unsupported }
        let plan = try CityTerrainContextFramePlan.prepare(cache:selectionCache, receipt:receipt,mesh:mesh,
                     glClipColumns:glClipColumns,materialVectors:material.vectors)
        return .init(plan:plan,color:color,depth:depth)
    }

    /// Must be called before opening the shared pass. A same-size replacement
    /// attachment or stale selection never inherits the preparation.
    func validateComposed(_ prepared:Prepared,color:MTLTexture,depth:MTLTexture)throws {
        try prepared.plan.validate(cache:selectionCache)
        guard prepared.color === color, prepared.depth === depth else {
            throw CityTerrainContextDrawError.unsupported
        }
    }

    /// Encodes only into the one already-open, coordinator-owned encoder.
    /// Metal does not expose an encoder's actual attachment descriptor;
    /// coordinator must supply the actual attachments here and abort submission
    /// on any layer error. Never clear, store, end, commit, or present here.
    func encodeComposed(_ prepared:Prepared,encoder:MTLRenderCommandEncoder,
                        color:MTLTexture,depth:MTLTexture)throws->Int {
        try validateComposed(prepared,color:color,depth:depth)
        guard encoder.device === device else { throw CityTerrainContextDrawError.gpu }
        return draw(prepared,encoder:encoder)
    }

    /// Legacy standalone full-viewport pass, with the original load/clear and
    /// color-store/depth-discard contract and signature. It still makes its
    /// own encoder because no prior scene shares these disposable targets.
    func encodeOffscreen(commandBuffer: MTLCommandBuffer, color: MTLTexture, depth: MTLTexture,
                        receipt: CityTerrainVisualSelectionCache.Receipt,
                        glClipColumns: [SIMD4<Double>], material: CityStockTerrainUniforms) throws -> Int {
        let prepared = try prepare(color:color,depth:depth,receipt:receipt,glClipColumns:glClipColumns,material:material)
        guard commandBuffer.device === device else { throw CityTerrainContextDrawError.unsupported }
        let pass = MTLRenderPassDescriptor()
        pass.colorAttachments[0].texture = color; pass.colorAttachments[0].loadAction = .clear
        pass.colorAttachments[0].clearColor = MTLClearColorMake(0,0,0,0)
        pass.colorAttachments[0].storeAction = .store
        pass.depthAttachment.texture = depth; pass.depthAttachment.loadAction = .clear
        pass.depthAttachment.clearDepth = 1; pass.depthAttachment.storeAction = .dontCare
        guard let e = commandBuffer.makeRenderCommandEncoder(descriptor:pass) else { throw CityTerrainContextDrawError.gpu }
        defer { e.endEncoding() }
        return draw(prepared,encoder:e)
    }

    private func draw(_ prepared:Prepared,encoder e:MTLRenderCommandEncoder)->Int {
        let plan=prepared.plan, v=plan.receipt.input
        // Previous layers may have set different dynamic state. The terrain
        // is the full-viewport original stock opaque/dissolve mesh, not a
        // scissored, wireframe, biased or differently facing surface.
        e.setViewport(MTLViewport(originX:0,originY:0,width:Double(v.width),height:Double(v.height),znear:0,zfar:1))
        e.setScissorRect(MTLScissorRect(x:0,y:0,width:v.width,height:v.height))
        e.setDepthBias(0,slopeScale:0,clamp:0); e.setTriangleFillMode(.fill)
        e.setDepthStencilState(depthState); e.setCullMode(.back); e.setFrontFacing(.counterClockwise)
        plan.packedClip.withUnsafeBytes { e.setVertexBytes($0.baseAddress!,length:$0.count,index:1) }
        e.setVertexTexture(tex["bendField"],index:0); e.setVertexTexture(tex["gardens"],index:1); e.setVertexTexture(tex["heightField"],index:2)
        e.setFragmentTexture(tex["rough"],index:0); e.setFragmentTexture(tex["cityInk"],index:1); e.setFragmentTexture(tex["tideMap"],index:2)
        plan.materialVectors.withUnsafeBytes { e.setFragmentBytes($0.baseAddress!,length:$0.count,index:0) }
        var h = Float(v.height); e.setFragmentBytes(&h,length:4,index:1)
        for batch in plan.staged.batches {
            e.setRenderPipelineState(pipelines[batch.outer ? 1 : 0])
            e.setVertexBuffer(vertex,offset:batch.vertexOffset,index:0)
            batch.origins.withUnsafeBytes { e.setVertexBytes($0.baseAddress!,length:$0.count,index:2) }
            e.drawIndexedPrimitives(type:.triangle,indexCount:batch.indexCount,indexType:.uint16,
                                    indexBuffer:index,indexBufferOffset:batch.indexOffset,instanceCount:batch.origins.count)
        }
        return plan.staged.batches.count
    }
}
