#if canImport(Metal) && HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_REEF_BOUNDARY_SOURCE_QUALIFICATION && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
import Foundation
import Metal

/// Isolated Apple SDK/Metal source-only candidate. NOT installed as a live
/// scene layer. A future compositor must own current frame/attachment and
/// transparent render-order admission before calling encode. This object
/// creates immutable geometry just once, reuses the authenticated shared
/// terrain tide texture/mip upload, and never opens/submits a render pass.
@MainActor final class CityReefBoundaryMetal {
    private let device:MTLDevice,vertices:MTLBuffer,indices:MTLBuffer
    private let tide:MTLTexture,pipeline:MTLRenderPipelineState,depth:MTLDepthStencilState
    private var upload:MTLCommandBuffer?
    init(device d:MTLDevice,library:MTLLibrary,shared:CityTerrainContextMetal.MaterialTextures)throws{
        guard library.device===d,shared.device===d,shared.tide.device===d,
              shared.tide.pixelFormat == .rgba8Unorm,shared.tide.textureType == .type2D,
              shared.tide.width==192,shared.tide.height==192,shared.tide.mipmapLevelCount==8,
              shared.tide.sampleCount==1,shared.tide.usage.contains(.shaderRead),
              shared.uploadCommand.map({$0.device===d}) ?? true,
              let vf=library.makeFunction(name:"cityReefBoundaryVertex"),
              let ff=library.makeFunction(name:"cityReefBoundaryFragment")else{throw CityReefBoundaryError.gpu}
        let mesh=try CityReefBoundaryGeometry.original()
        func buffer(_ bytes:Data)throws->MTLBuffer{
            guard let b=bytes.withUnsafeBytes({d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}) else{throw CityReefBoundaryError.gpu}
            return b
        }
        vertices=try buffer(mesh.vertices);indices=try buffer(mesh.indices)
        let p=MTLRenderPipelineDescriptor()
        p.vertexFunction=vf;p.fragmentFunction=ff;p.sampleCount=1;p.inputPrimitiveTopology = .triangle
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
        p.depthAttachmentPixelFormat = .depth32Float
        let a=p.colorAttachments[0]!
        a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
        a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .oneMinusSourceAlpha
        a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
        pipeline=try d.makeRenderPipelineState(descriptor:p)
        let ds=MTLDepthStencilDescriptor();ds.depthCompareFunction = .lessEqual;ds.isDepthWriteEnabled=false
        guard let depth=d.makeDepthStencilState(descriptor:ds)else{throw CityReefBoundaryError.gpu}
        self.depth=depth;device=d;tide=shared.tide;upload=shared.uploadCommand
    }
    /// Source-only staging; no explicit submission/presentation receipt.
    /// The caller's already-open encoder and matching frame must be admitted
    /// by the actual future renderer, not this immutable source plan.
    func encode(_ e:MTLRenderCommandEncoder,plan:CityReefBoundaryDrawPlan,
                color:MTLTexture,depth targetDepth:MTLTexture)throws->Int {
        guard e.device===device,color.device===device,targetDepth.device===device,
              color.pixelFormat == .bgra8Unorm_srgb,targetDepth.pixelFormat == .depth32Float,
              color.textureType == .type2D,targetDepth.textureType == .type2D,
              color.sampleCount==1,targetDepth.sampleCount==1,
              CityDrawableAttachmentPolicy.renderTarget(color),targetDepth.usage.contains(.renderTarget),
              color.width==plan.width,color.height==plan.height,
              targetDepth.width==plan.width,targetDepth.height==plan.height else{throw CityReefBoundaryError.gpu}
        if let command=upload {
            guard command.status == .completed,command.error==nil else{throw CityReefBoundaryError.gpu}
            upload=nil
        }
        guard var u=plan.uniform else{
            guard !plan.placement.visible,plan.drawCalls==0 else{throw CityReefBoundaryError.scope};return 0
        }
        guard plan.placement.visible,plan.drawCalls==1,plan.indexCount==264 else{throw CityReefBoundaryError.scope}
        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depth)
        e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setVertexBuffer(vertices,offset:0,index:0)
        e.setVertexBytes(&u,length:CityReefBoundaryUniform.byteCount,index:1)
        e.setFragmentBytes(&u,length:CityReefBoundaryUniform.byteCount,index:1)
        e.setFragmentTexture(tide,index:0)
        e.drawIndexedPrimitives(type:.triangle,indexCount:plan.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0)
        return 1
    }
}
#endif
