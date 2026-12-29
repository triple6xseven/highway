#if HIGHWAY_X44_STREET_STAGE_HOST_ONLY && canImport(Metal)
import Foundation
import Metal

/// Existing source shader and one immutable geometry/texture owner. No
/// per-frame resource allocation or mutable in-flight buffers: constant
/// bytes copy 42 rows * 96B, one source glow draw <=128*32B. The caller
/// preflights actual current receipt and targets BEFORE the shared encoder.
@MainActor final class CityX44StreetMetal{
    struct Prepared{
        fileprivate let owner:CityX44StreetMetal,receipt:CityX44StreetStageOwner.Receipt
        fileprivate let stage:CityX44StreetStageOwner,color,depth:MTLTexture
    }
    private let resources:CityX44StreetResources,device:MTLDevice,vertex,index:MTLBuffer
    private let texture:CityStreetAdvertMetal,opaque,glow:MTLRenderPipelineState,writeDepth,readDepth:MTLDepthStencilState
    init(device d:MTLDevice,library:MTLLibrary,resources:CityX44StreetResources)throws{
        guard library.device === d else{throw X44StreetError.gpu}
        self.resources=resources;device=d;texture=try CityStreetAdvertMetal(device:d,atlas:resources.atlas)
        (vertex,index)=try resources.mesh.withGeometryBytes{v,i in
            guard let a=d.makeBuffer(bytes:v.baseAddress!,length:v.count,options:.storageModeShared),
                  let b=d.makeBuffer(bytes:i.baseAddress!,length:i.count,options:.storageModeShared)else{throw X44StreetError.gpu}
            return(a,b)
        }
        func pipeline(_ vs:String,_ fs:String,_ blend:Bool)throws->MTLRenderPipelineState{
            let p=MTLRenderPipelineDescriptor()
            guard let v=library.makeFunction(name:vs),let f=library.makeFunction(name:fs)else{throw X44StreetError.gpu}
            p.vertexFunction=v;p.fragmentFunction=f
            p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.depthAttachmentPixelFormat = .depth32Float
            if blend{
                let a=p.colorAttachments[0]!;a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
                a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .one
                a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .one
            }
            return try d.makeRenderPipelineState(descriptor:p)
        }
        opaque=try pipeline("cityX30StreetVertex","cityX30StreetFragment",false)
        glow=try pipeline("cityX30StreetGlowVertex","cityX30StreetGlowFragment",true)
        let dd=MTLDepthStencilDescriptor();dd.depthCompareFunction = .lessEqual;dd.isDepthWriteEnabled=true
        guard let a=d.makeDepthStencilState(descriptor:dd)else{throw X44StreetError.gpu}
        dd.isDepthWriteEnabled=false;guard let b=d.makeDepthStencilState(descriptor:dd)else{throw X44StreetError.gpu}
        writeDepth=a;readDepth=b
    }
    func prepare(receipt r:CityX44StreetStageOwner.Receipt,stage:CityX44StreetStageOwner,color:MTLTexture,depth:MTLTexture)throws->Prepared{
        try stage.requireCurrent(r)
        guard r.resources === resources,color.device === device,depth.device === device,color.textureType == .type2D,depth.textureType == .type2D,
              color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget),
              color.width==r.uniforms.width,depth.width==r.uniforms.width,color.height==r.uniforms.height,depth.height==r.uniforms.height,
              r.uniforms.words.count==17,r.plan.glowWords.count<=256,r.plan.glowWords.count==r.plan.glowIDs.count*2 else{throw X44StreetError.gpu}
        try stage.requireCurrent(r);return .init(owner:self,receipt:r,stage:stage,color:color,depth:depth)
    }
    func requirePrepared(_ p:Prepared,receipt r:CityX44StreetStageOwner.Receipt)throws{
        guard p.owner === self,p.receipt.resources === resources,p.receipt.sameReceipt(r) else{throw X44StreetError.foreign}
        try p.stage.requireCurrent(p.receipt)
    }
    func encodeOpaque(_ e:MTLRenderCommandEncoder,prepared p:Prepared)throws->Int{
        try requirePrepared(p,receipt:p.receipt);guard e.device === device else{throw X44StreetError.gpu}
        let r=p.receipt
        e.setRenderPipelineState(opaque);e.setDepthStencilState(writeDepth);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setFragmentTexture(texture.texture,index:0);e.setFragmentSamplerState(texture.sampler,index:0)
        r.uniforms.words.withUnsafeBytes{q in e.setVertexBytes(q.baseAddress!,length:q.count,index:1);e.setFragmentBytes(q.baseAddress!,length:q.count,index:1)}
        var draws=0
        for b in r.plan.batches{
            guard b.model==((try resources.mesh.model(assetID:b.model.assetID))),b.words.count==b.ids.count*6 else{throw X44StreetError.missingGeometry}
            e.setVertexBuffer(vertex,offset:b.model.firstVertex*32,index:0)
            for i in stride(from:0,to:b.ids.count,by:42){
                let n=min(42,b.ids.count-i)
                b.words.withUnsafeBytes{q in e.setVertexBytes(q.baseAddress!+i*96,length:n*96,index:2)}
                e.drawIndexedPrimitives(type:.triangle,indexCount:b.model.indexCount,indexType:.uint16,indexBuffer:index,indexBufferOffset:b.model.firstIndex*2,instanceCount:n)
                draws+=1
            }
        }
        guard draws==r.plan.opaqueDraws else{throw X44StreetError.gpu}
        try p.stage.requireCurrent(r);return draws
    }
    func encodeGlow(_ e:MTLRenderCommandEncoder,prepared p:Prepared)throws->Int{
        try requirePrepared(p,receipt:p.receipt);guard e.device === device else{throw X44StreetError.gpu}
        let r=p.receipt
        guard !r.plan.glowIDs.isEmpty,r.plan.glowWords.count<=256 else{throw X44StreetError.scope}
        e.setRenderPipelineState(glow);e.setDepthStencilState(readDepth);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        r.uniforms.words.withUnsafeBytes{q in e.setVertexBytes(q.baseAddress!,length:q.count,index:1)}
        r.plan.glowWords.withUnsafeBytes{q in e.setVertexBytes(q.baseAddress!,length:q.count,index:2)}
        e.drawPrimitives(type:.point,vertexStart:0,vertexCount:r.plan.glowIDs.count)
        try p.stage.requireCurrent(r);return 1
    }
}
#endif
