import Foundation
import Metal

/// Authenticated shared source rough texture. Allocate once per compatible
/// resource owner, not once per structure or frame. Future scene residency
/// may share this same owner; no substitute PBR/albedo texture.
final class NativeHeliosPoolRoughMetal {
    let texture:MTLTexture
    init(device:MTLDevice,queue:MTLCommandQueue,field:HeliosPoolRoughField)throws {
        let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:512,height:512,mipmapped:true)
        #if os(macOS)
        d.storageMode=device.hasUnifiedMemory ? .shared:.managed
        #else
        d.storageMode = .shared
        #endif
        d.usage = .shaderRead
        guard let texture=device.makeTexture(descriptor:d),let cmd=queue.makeCommandBuffer(),let blit=cmd.makeBlitCommandEncoder()else{throw HeliosPoolMaterialError.gpu}
        field.bytes.withUnsafeBytes{texture.replace(region:MTLRegionMake2D(0,0,512,512),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:2048)}
        blit.generateMipmaps(for:texture);blit.endEncoding();cmd.commit();cmd.waitUntilCompleted() // standalone initialization only
        guard cmd.status == .completed else{throw HeliosPoolMaterialError.gpu}
        self.texture=texture
    }
}

/// One authentic WEST Helios pool, no renderer-level physical collision,
/// world admission, glow/brush owner, transparency pass or app activation.
final class NativeHeliosPoolMetal {
    struct Receipt {let placementID:String,tileID:Int,indices,meshBytes,drawBytes:Int;let translation:SIMD3<Float>;let sourceModes:[UInt8]}
    private let vertex,index:MTLBuffer
    private let pipeline:MTLRenderPipelineState,depth:MTLDepthStencilState,probePipeline:MTLComputePipelineState
    private let rough:NativeHeliosPoolRoughMetal,placementID:String
    init(device:MTLDevice,library:MTLLibrary,pack:NativeHeliosPoolPack,rough:NativeHeliosPoolRoughMetal)throws {
        guard pack.placement.id==NativeHeliosPoolPlacement.placementID,pack.placement.sourceGeometry.materialModes==[0,2,4,7] else{throw HeliosPoolMaterialError.incompatible}
        placementID=pack.placement.id;self.rough=rough
        let buffers=try pack.withPayload{v,i->(MTLBuffer,MTLBuffer) in
            guard v.count==6624,i.count==1728,let a=device.makeBuffer(bytes:v.baseAddress!,length:v.count,options:.storageModeShared),let b=device.makeBuffer(bytes:i.baseAddress!,length:i.count,options:.storageModeShared)else{throw HeliosPoolMaterialError.gpu};return(a,b)
        }
        vertex=buffers.0;index=buffers.1
        let layout=MTLVertexDescriptor()
        layout.attributes[0].format = .float3;layout.attributes[0].offset=0;layout.attributes[0].bufferIndex=0
        layout.attributes[1].format = .uchar4Normalized;layout.attributes[1].offset=12;layout.attributes[1].bufferIndex=0
        layout.attributes[2].format = .float2;layout.attributes[2].offset=16;layout.attributes[2].bufferIndex=0
        layout.layouts[0].stride=24;layout.layouts[0].stepFunction = .perVertex
        let p=MTLRenderPipelineDescriptor()
        guard let vf=library.makeFunction(name:"heliosWestPoolVertex"),let ff=library.makeFunction(name:"heliosWestPoolFragment"),let probe=library.makeFunction(name:"heliosWestPoolProbe")else{throw HeliosPoolMaterialError.gpu}
        p.vertexFunction=vf;p.fragmentFunction=ff;p.vertexDescriptor=layout;p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.colorAttachments[0].isBlendingEnabled=false;p.depthAttachmentPixelFormat = .depth32Float
        pipeline=try device.makeRenderPipelineState(descriptor:p);probePipeline=try device.makeComputePipelineState(function:probe)
        let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .lessEqual;d.isDepthWriteEnabled=true
        guard let state=device.makeDepthStencilState(descriptor:d)else{throw HeliosPoolMaterialError.gpu};depth=state
    }
    func draw(_ encoder:MTLRenderCommandEncoder,plan:HeliosPoolDrawPlan)throws->Receipt {
        guard plan.placementID==placementID,plan.tileID==170,plan.constants.count==5 else{throw HeliosPoolMaterialError.incompatible}
        encoder.setRenderPipelineState(pipeline);encoder.setDepthStencilState(depth);encoder.setCullMode(.none) // original DoubleSide
        encoder.setVertexBuffer(vertex,offset:0,index:0)
        plan.constants.withUnsafeBytes{encoder.setVertexBytes($0.baseAddress!,length:$0.count,index:1)}
        plan.uniform.vectors.withUnsafeBytes{encoder.setFragmentBytes($0.baseAddress!,length:$0.count,index:0)}
        encoder.setFragmentTexture(rough.texture,index:0)
        encoder.drawIndexedPrimitives(type:.triangle,indexCount:864,indexType:.uint16,indexBuffer:index,indexBufferOffset:0)
        return .init(placementID:placementID,tileID:170,indices:864,meshBytes:vertex.length+index.length,drawBytes:80,translation:plan.translation,sourceModes:[0,2,4,7])
    }
    func probe(device:MTLDevice,queue:MTLCommandQueue,values:[[[Float]]],uniform:HeliosPoolMaterialUniforms)throws->[[Float]] {
        guard !values.isEmpty,values.count<=256,values.allSatisfy({$0.count==4 && $0.allSatisfy{$0.count==4 && $0.allSatisfy{$0.isFinite}}})else{throw HeliosPoolMaterialError.incompatible}
        let rows=values.flatMap{$0.map{SIMD4<Float>($0)}}
        guard let input=rows.withUnsafeBytes({device.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}),let result=device.makeBuffer(length:values.count*16,options:.storageModeShared),let cmd=queue.makeCommandBuffer(),let e=cmd.makeComputeCommandEncoder()else{throw HeliosPoolMaterialError.gpu}
        e.setComputePipelineState(probePipeline);e.setBuffer(input,offset:0,index:0);e.setBuffer(result,offset:0,index:1)
        uniform.vectors.withUnsafeBytes{e.setBytes($0.baseAddress!,length:$0.count,index:2)}
        var count=UInt32(values.count);e.setBytes(&count,length:4,index:3);e.setTexture(rough.texture,index:0)
        e.dispatchThreads(MTLSize(width:values.count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:min(values.count,probePipeline.threadExecutionWidth),height:1,depth:1))
        e.endEncoding();cmd.commit();cmd.waitUntilCompleted();guard cmd.status == .completed else{throw HeliosPoolMaterialError.gpu}
        let raw=result.contents().bindMemory(to:Float.self,capacity:values.count*4)
        return (0..<values.count).map{Array(UnsafeBufferPointer(start:raw+$0*4,count:4))}
    }
    #if HIGHWAY_HELIOS_POOL_METAL_TEST
    func geometryEvidence(_ pack:NativeHeliosPoolPack)throws->[ObjectIdentifier] {
        try pack.withPayload{v,i in
            guard Data(bytes:vertex.contents(),count:vertex.length)==Data(v),Data(bytes:index.contents(),count:index.length)==Data(i)else{throw HeliosPoolMaterialError.incompatible}
            return [ObjectIdentifier(vertex as AnyObject),ObjectIdentifier(index as AnyObject)]
        }
    }
    #endif
}
