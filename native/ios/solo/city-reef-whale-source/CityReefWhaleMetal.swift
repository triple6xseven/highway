#if canImport(Metal) && HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
import Foundation
import Metal

/// Source-only Metal binding. No independent queue/encoder/command or
/// presentation; the shared owner must prove current frame and sort order.
@MainActor final class CityReefWhaleMetal {
    private let device:MTLDevice,pos,uv,pigment,indices:MTLBuffer
    private let pipeline:MTLRenderPipelineState,depth:MTLDepthStencilState
    init(device d:MTLDevice,library:MTLLibrary,asset:CityReefWhaleAsset)throws{
        guard library.device===d,let v=library.makeFunction(name:"reefWhaleVertex"),
              let f=library.makeFunction(name:"reefWhaleFragment") else{throw CityReefWhaleSourceError.invalidInput}
        func immutable(_ data:Data)throws->MTLBuffer{
            guard let b=data.withUnsafeBytes({d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)})
            else{throw CityReefWhaleSourceError.invalidInput};return b
        }
        pos=try immutable(asset.positions);uv=try immutable(asset.uv);pigment=try immutable(asset.pigment);indices=try immutable(asset.indices)
        let p=MTLRenderPipelineDescriptor()
        p.vertexFunction=v;p.fragmentFunction=f;p.sampleCount=1;p.inputPrimitiveTopology = .triangle
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
        p.depthAttachmentPixelFormat = .depth32Float
        let a=p.colorAttachments[0]!
        a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
        a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .oneMinusSourceAlpha
        a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
        pipeline=try d.makeRenderPipelineState(descriptor:p)
        let ds=MTLDepthStencilDescriptor();ds.depthCompareFunction = .lessEqual;ds.isDepthWriteEnabled=true
        guard let state=d.makeDepthStencilState(descriptor:ds)else{throw CityReefWhaleSourceError.invalidInput}
        depth=state;device=d
    }
    func encode(_ e:MTLRenderCommandEncoder,plan:CityReefWhaleDrawPlan,
                color:MTLTexture,depth target:MTLTexture)throws->Int{
        guard e.device===device,color.device===device,target.device===device,
              color.pixelFormat == .bgra8Unorm_srgb,target.pixelFormat == .depth32Float,
              color.textureType == .type2D,target.textureType == .type2D,
              color.sampleCount==1,target.sampleCount==1,
              CityDrawableAttachmentPolicy.renderTarget(color),target.usage.contains(.renderTarget),
              color.width==plan.width,color.height==plan.height,target.width==plan.width,target.height==plan.height
        else{throw CityReefWhaleSourceError.invalidInput}
        guard var u=plan.uniform else{
            guard plan.source.instances==0 else{throw CityReefWhaleSourceError.invalidInput};return 0
        }
        guard plan.source.shoalVisible,(1...6).contains(plan.source.instances) else{throw CityReefWhaleSourceError.invalidInput}
        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depth)
        e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setVertexBuffer(pos,offset:0,index:0);e.setVertexBuffer(uv,offset:0,index:1);e.setVertexBuffer(pigment,offset:0,index:2)
        // These are tiny copied command-encoder bytes, not a mutable shared
        // dynamic buffer or another GPU ownership route. 6 matrices max.
        plan.source.words.withUnsafeBytes { e.setVertexBytes($0.baseAddress!,length:$0.count,index:3) }
        e.setVertexBytes(&u,length:CityReefWhaleUniform.byteCount,index:4)
        e.setFragmentBytes(&u,length:CityReefWhaleUniform.byteCount,index:4)
        e.drawIndexedPrimitives(type:.triangle,indexCount:CityReefWhaleAsset.indexCount,indexType:.uint16,
                                indexBuffer:indices,indexBufferOffset:0,instanceCount:plan.source.instances)
        return 1
    }
}
#endif
