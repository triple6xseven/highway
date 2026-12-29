#if canImport(Metal)
import Metal
import Foundation

/// One caller-owned opaque / late additive encoder. This layer does not own
/// targets, load/store, clears, command buffers, presents, waits or frame cuts.
@MainActor final class CityStreetDrawMetal {
    private let device:MTLDevice,vertex:MTLBuffer,index:MTLBuffer
    private let texture:CityStreetAdvertMetal,opaque,glow:MTLRenderPipelineState,writeDepth,readDepth:MTLDepthStencilState
    init(device d:MTLDevice,library:MTLLibrary,mesh:CityStreetMeshPack,atlas:CityStreetAdvertAtlas)throws {
        guard library.device === d else{throw CityStreetDrawError.gpu}
        device=d;texture=try CityStreetAdvertMetal(device:d,atlas:atlas)
        (vertex,index)=try mesh.withGeometryBytes{v,i in guard let a=d.makeBuffer(bytes:v.baseAddress!,length:v.count,options:.storageModeShared),let b=d.makeBuffer(bytes:i.baseAddress!,length:i.count,options:.storageModeShared)else{throw CityStreetDrawError.gpu};return(a,b)}
        func pipeline(_ vs:String,_ fs:String,_ blend:Bool)throws->MTLRenderPipelineState {
            let p=MTLRenderPipelineDescriptor();guard let v=library.makeFunction(name:vs),let f=library.makeFunction(name:fs)else{throw CityStreetDrawError.gpu};p.vertexFunction=v;p.fragmentFunction=f
            p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.depthAttachmentPixelFormat = .depth32Float
            if blend {let a=p.colorAttachments[0]!;a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add;a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .one;a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .one}
            return try d.makeRenderPipelineState(descriptor:p)
        }
        opaque=try pipeline("cityX30StreetVertex","cityX30StreetFragment",false);glow=try pipeline("cityX30StreetGlowVertex","cityX30StreetGlowFragment",true)
        let dd=MTLDepthStencilDescriptor();dd.depthCompareFunction = .lessEqual;dd.isDepthWriteEnabled=true
        guard let a=d.makeDepthStencilState(descriptor:dd)else{throw CityStreetDrawError.gpu};dd.isDepthWriteEnabled=false;guard let b=d.makeDepthStencilState(descriptor:dd)else{throw CityStreetDrawError.gpu};writeDepth=a;readDepth=b
    }
    /// Call before opening the shared encoder. Caller must keep exact same
    /// target and full viewport and perform cross-layer receipt/lifecycle checks.
    func validate(color:MTLTexture,depth:MTLTexture,plan:CityStreetDrawPlan)throws {
        let u=plan.uniforms
        guard color.device === device,depth.device === device,color.textureType == .type2D,depth.textureType == .type2D,
              color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget),
              color.width==u.width,depth.width==u.width,color.height==u.height,depth.height==u.height else{throw CityStreetDrawError.unsupported}
    }
    @discardableResult func encodeOpaque(_ e:MTLRenderCommandEncoder,plan:CityStreetDrawPlan)throws->Int {
        guard e.device === device else{throw CityStreetDrawError.gpu}
        e.setRenderPipelineState(opaque);e.setDepthStencilState(writeDepth);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setFragmentTexture(texture.texture,index:0);e.setFragmentSamplerState(texture.sampler,index:0)
        plan.uniforms.words.withUnsafeBytes{p in e.setVertexBytes(p.baseAddress!,length:p.count,index:1);e.setFragmentBytes(p.baseAddress!,length:p.count,index:1)}
        var draws=0
        for b in plan.batches {
            // Every model starts on the same original quad corner multiple of
            // four. Local UInt16 indices and local vertex id modulo four are exact.
            e.setVertexBuffer(vertex,offset:b.model.firstVertex*32,index:0)
            // setVertexBytes copies <=4096 bytes; chunk at 42 rows * 96B.
            // No per-frame mutable shared buffer or resource lifetime hazard.
            for i in stride(from:0,to:b.keys.count,by:42) {
                let n=min(42,b.keys.count-i)
                b.words.withUnsafeBytes{p in e.setVertexBytes(p.baseAddress!+i*96,length:n*96,index:2)}
                e.drawIndexedPrimitives(type:.triangle,indexCount:b.model.indexCount,indexType:.uint16,indexBuffer:index,indexBufferOffset:b.model.firstIndex*2,instanceCount:n);draws+=1
            }
        }
        return draws
    }
    @discardableResult func encodeGlow(_ e:MTLRenderCommandEncoder,plan:CityStreetDrawPlan)throws->Int {
        guard e.device === device else{throw CityStreetDrawError.gpu}
        guard !plan.glowKeys.isEmpty else{return 0}
        e.setRenderPipelineState(glow);e.setDepthStencilState(readDepth);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        plan.uniforms.words.withUnsafeBytes{p in e.setVertexBytes(p.baseAddress!,length:p.count,index:1)}
        plan.glows.withUnsafeBytes{p in e.setVertexBytes(p.baseAddress!,length:p.count,index:2)}
        e.drawPrimitives(type:.point,vertexStart:0,vertexCount:plan.glowKeys.count);return 1
    }
}
#endif
