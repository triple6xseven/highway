import Metal
import simd

/// An isolated candidate owner of the opaque accessory pipeline and immutable
/// uploads. The caller owns the actual frame, stock body/wheel/optical passes,
/// pass formats, clock, command queue, and resource lifecycle. Never compiles
/// another shader, loads JSON, waits or allocates buffers during a draw.
final class ZxcAccessoryMetal {
    enum Failure: Error { case incompatible, allocation, pipeline }
    enum RenderMode:Equatable { case standalone, boundOpaqueOnly }

    final class Uploaded {
        let assetID: String
        let indexCount: Int
        let vertexBytes: Int
        let indexBytes: Int
        fileprivate let vertices: MTLBuffer
        fileprivate let indices: MTLBuffer
        fileprivate init(_ pack: ZxcAccessoryNativePack, vertices: MTLBuffer, indices: MTLBuffer) {
            assetID=pack.assetID; indexCount=pack.indices.count
            vertexBytes=vertices.length; indexBytes=indices.length
            self.vertices=vertices; self.indices=indices
        }

        /// X34 owns the bound advanced opaque PSO, LessEqual depth and the
        /// exact GL clip/sprung/paint/brake uniform already at slot 1.
        /// This method only binds the immutable decoded vertex stream and
        /// submits its UInt16 index stream, never changing those states.
        func supportsBoundOpaque(on device:MTLDevice)->Bool {
            vertices.device === device && indices.device === device &&
                vertexBytes==vertices.length && indexBytes==indices.length &&
                vertexBytes>0 && vertexBytes%48==0 && indexCount>0 &&
                indexCount%3==0 && indexBytes==indexCount*MemoryLayout<UInt16>.stride
        }
        func emitBoundOpaque(_ encoder:MTLRenderCommandEncoder,range:Range<Int>) throws {
            guard encoder.device === vertices.device,range.lowerBound>=0,range.upperBound<=indexCount,
                  !range.isEmpty,range.count%3==0,range.lowerBound%6==0 else{throw Failure.incompatible}
            encoder.setVertexBuffer(vertices,offset:0,index:0)
            encoder.drawIndexedPrimitives(type:.triangle,indexCount:range.count,indexType:.uint16,
                                          indexBuffer:indices,indexBufferOffset:range.lowerBound*MemoryLayout<UInt16>.stride)
        }

        // Test/qualification only: caller owns the blit and its completion.
        // No mapping, synchronization or readback inside encode().
        func copyUpload(to vertexTarget: MTLBuffer, indexTarget: MTLBuffer,
                        using blit: MTLBlitCommandEncoder) throws {
            guard vertexTarget.device === vertices.device, indexTarget.device === indices.device,
                  vertexTarget.length==vertexBytes, indexTarget.length==indexBytes,
                  vertexTarget !== vertices, indexTarget !== indices,
                  vertexTarget !== indexTarget else { throw Failure.incompatible }
            blit.copy(from: vertices, sourceOffset: 0, to: vertexTarget, destinationOffset: 0, size: vertexBytes)
            blit.copy(from: indices, sourceOffset: 0, to: indexTarget, destinationOffset: 0, size: indexBytes)
        }
    }

    private let device: MTLDevice
    private let pipeline: MTLRenderPipelineState?
    private let depth: MTLDepthStencilState?
    var standalonePipelineCount:Int {pipeline == nil ? 0:1}

    init(device: MTLDevice, library: MTLLibrary, color: MTLPixelFormat,
         depthFormat: MTLPixelFormat, sampleCount: Int, renderMode:RenderMode = .standalone) throws {
        guard library.device === device, color == .bgra8Unorm_srgb, depthFormat == .depth32Float,
              [1,2,4].contains(sampleCount), device.supportsTextureSampleCount(sampleCount),
              MemoryLayout<ZxcOpaqueVertex>.stride == 48,
              MemoryLayout<ZxcMaterialUniforms>.stride == 176 else { throw Failure.incompatible }
        self.device=device
        // The advanced City owner already owns its exact clip/depth PSO.
        // Bound-only keeps the verified uploads without an unused PSO.
        if case .boundOpaqueOnly=renderMode {pipeline=nil;depth=nil;return}
        guard let vs=library.makeFunction(name:"zxcMaterialOpaqueVertex"),
              let fs=library.makeFunction(name:"zxcMaterialOpaqueFragment") else { throw Failure.pipeline }
        let p=MTLRenderPipelineDescriptor()
        p.label="ZXC verified accessory opaque"
        p.vertexFunction=vs; p.fragmentFunction=fs
        p.rasterSampleCount=sampleCount; p.depthAttachmentPixelFormat=depthFormat
        p.colorAttachments[0].pixelFormat=color
        p.colorAttachments[0].isBlendingEnabled=false
        pipeline=try device.makeRenderPipelineState(descriptor:p)
        let d=MTLDepthStencilDescriptor()
        d.depthCompareFunction = .less; d.isDepthWriteEnabled=true
        guard let s=device.makeDepthStencilState(descriptor:d) else { throw Failure.pipeline }
        depth=s
    }

    func upload(_ pack: ZxcAccessoryNativePack) throws -> Uploaded {
        // Decoder guarantees finite attributes and valid UInt16 indices.
        func buffer<T>(_ items:[T],_ label:String)throws->MTLBuffer {
            guard let b=items.withUnsafeBufferPointer({p -> MTLBuffer? in
                guard let start=p.baseAddress else{return nil}
                return device.makeBuffer(bytes:start,length:p.count*MemoryLayout<T>.stride,options:.storageModeShared)
            }) else {throw Failure.allocation}
            b.label=label
            return b
        }
        let v=try buffer(pack.vertices,pack.assetID+" vertices")
        let i=try buffer(pack.indices,pack.assetID+" indices")
        return Uploaded(pack,vertices:v,indices:i)
    }

    /// The caller passes the very same sprung uniform as the opaque body,
    /// not a second camera, physics update, pose or material calculation.
    /// No pipeline or vertex/index buffer mutation or allocation per frame.
    @discardableResult
    func encode(_ encoder: MTLRenderCommandEncoder, mesh: Uploaded,
                uniforms: ZxcMaterialUniforms) -> Bool {
        func finite(_ v:SIMD4<Float>)->Bool {v.x.isFinite && v.y.isFinite && v.z.isFinite && v.w.isFinite}
        func finiteMatrix(_ m:simd_float4x4)->Bool {
            finite(m.columns.0) && finite(m.columns.1) && finite(m.columns.2) && finite(m.columns.3)
        }
        guard let pipeline,let depth,encoder.device === device,mesh.vertices.device === device,
              finiteMatrix(uniforms.model),finiteMatrix(uniforms.viewProjection),
              finite(uniforms.eyeBrake),finite(uniforms.paint),finite(uniforms.rim),
              (0...1).contains(uniforms.eyeBrake.w) else {return false}
        var u=uniforms
        encoder.setRenderPipelineState(pipeline)
        encoder.setDepthStencilState(depth)
        encoder.setFrontFacing(.counterClockwise)
        encoder.setCullMode(.none)
        encoder.setVertexBuffer(mesh.vertices,offset:0,index:0)
        encoder.setVertexBytes(&u,length:MemoryLayout<ZxcMaterialUniforms>.stride,index:1)
        encoder.drawIndexedPrimitives(type:.triangle,indexCount:mesh.indexCount,indexType:.uint16,
                                      indexBuffer:mesh.indices,indexBufferOffset:0)
        return true
    }
}
