#if canImport(Metal)
import Foundation
import Metal

/// Optional shared-pass point lane. Created once per future actual Metal
/// owner. Never clears, commits, presents, creates a command queue, or waits.
@MainActor final class CityBiomeAirMetal {
    private let device:MTLDevice,buffer:MTLBuffer,pipeline:MTLRenderPipelineState,depth:MTLDepthStencilState
    init(device d:MTLDevice,library:MTLLibrary)throws{
        guard library.device===d else{throw CityBiomeAir.Failure.source}
        let seeds=CityBiomeAir.seeds
        guard seeds.count==1152,CityArchiveDigest.hex(seeds.withUnsafeBytes{Data($0)})==CityBiomeAir.seedSHA,
              let b=seeds.withUnsafeBytes({d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}) else{throw CityBiomeAir.Failure.source}
        let p=MTLRenderPipelineDescriptor()
        p.vertexFunction=library.makeFunction(name:"cityBiomeAirVertex")
        p.fragmentFunction=library.makeFunction(name:"cityBiomeAirFragment")
        guard p.vertexFunction != nil,p.fragmentFunction != nil else{throw CityBiomeAir.Failure.source}
        p.inputPrimitiveTopology = .point
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
        p.depthAttachmentPixelFormat = .depth32Float
        let a=p.colorAttachments[0]!
        a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
        a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .oneMinusSourceAlpha
        a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
        pipeline=try d.makeRenderPipelineState(descriptor:p)
        let ds=MTLDepthStencilDescriptor();ds.depthCompareFunction = .lessEqual;ds.isDepthWriteEnabled=false
        guard let state=d.makeDepthStencilState(descriptor:ds)else{throw CityBiomeAir.Failure.source}
        device=d;buffer=b;depth=state
    }
    /// Existing accepted source-frame owner must authorize ordering and call
    /// exactly once in its transparent list. This method has no draw receipt.
    func encode(_ e:MTLRenderCommandEncoder,packet:CityBiomeAirDrawPacket)throws{
        guard e.device===device,packet.words.count==11,[128,384].contains(packet.count)else{throw CityBiomeAir.Failure.source}
        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depth);e.setCullMode(.none)
        e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setVertexBuffer(buffer,offset:0,index:0)
        packet.words.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:1);e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}
        e.drawPrimitives(type:.point,vertexStart:0,vertexCount:packet.count)
    }
}
#endif
