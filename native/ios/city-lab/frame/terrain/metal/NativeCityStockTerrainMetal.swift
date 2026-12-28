import Foundation
import Metal

/// Standalone native stock-opaque ground resource. No app, MTKView,
/// stage/cache owner or physics changes. Apple gate must compile and execute
/// this exact source before the native material is considered qualified.
final class NativeCityStockTerrainMetal {
    struct Receipt {let patchIDs:[Int],indices,meshBytes,textureBaseBytes,drawConstantBytes:Int}
    private let meshIdentity:[String]
    private let vertex,index:MTLBuffer
    private let fields:[String:MTLTexture]
    private let pipeline:MTLRenderPipelineState,depth:MTLDepthStencilState,probePipeline:MTLComputePipelineState
    init(device:MTLDevice,queue:MTLCommandQueue,library:MTLLibrary,pack:CityTerrainPack,textures:CityStockTerrainTextures)throws {
        // Admission precedes *all* GPU allocation, including geometry.
        let uploadFields=try textures.verifiedFields(for:pack)
        meshIdentity=[pack.manifest.vertexSHA256,pack.manifest.indexSHA256,pack.manifest.material.fragmentShaderSHA256]
        func buffer(_ bytes:Data)throws->MTLBuffer {
            guard let value=bytes.withUnsafeBytes({device.makeBuffer(bytes:$0.baseAddress!,length:bytes.count,options:.storageModeShared)})else{throw CityStockTerrainError.gpu};return value
        }
        vertex=try buffer(pack.vertices);index=try buffer(pack.indices)
        var fields=[String:MTLTexture]()
        for f in uploadFields {
            let t=f.descriptor,format:MTLPixelFormat=t.format=="r32float-le" ? .r32Float:.rgba8Unorm
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:t.width,height:t.height,mipmapped:t.mipmaps)
            #if os(macOS)
            d.storageMode=device.hasUnifiedMemory ? .shared:.managed
            #else
            d.storageMode = .shared
            #endif
            d.usage = .shaderRead
            guard let tex=device.makeTexture(descriptor:d),fields[t.id]==nil else{throw CityStockTerrainError.gpu}
            f.bytes.withUnsafeBytes{tex.replace(region:MTLRegionMake2D(0,0,t.width,t.height),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:t.width*4)}
            fields[t.id]=tex
        }
        guard fields.keys.sorted()==CityStockTerrainTextures.ids.sorted(),let upload=queue.makeCommandBuffer(),let blit=upload.makeBlitCommandEncoder()else{throw CityStockTerrainError.gpu}
        for t in fields.values where t.mipmapLevelCount>1{blit.generateMipmaps(for:t)}
        blit.endEncoding();upload.commit();upload.waitUntilCompleted() // standalone initialization only, not a live scheduling path
        guard upload.status == .completed else{throw CityStockTerrainError.gpu}
        self.fields=fields
        let desc=MTLRenderPipelineDescriptor()
        guard let vf=library.makeFunction(name:"cityTerrainStockVertex"),let ff=library.makeFunction(name:"cityTerrainStockFragment"),let probe=library.makeFunction(name:"cityTerrainMaterialProbe")else{throw CityStockTerrainError.gpu}
        desc.vertexFunction=vf;desc.fragmentFunction=ff;desc.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;desc.depthAttachmentPixelFormat = .depth32Float
        pipeline=try device.makeRenderPipelineState(descriptor:desc)
        probePipeline=try device.makeComputePipelineState(function:probe)
        let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .lessEqual;d.isDepthWriteEnabled=true
        guard let state=device.makeDepthStencilState(descriptor:d)else{throw CityStockTerrainError.gpu};depth=state
    }
    /// Real index-template draws of immutable source patch selections. No
    /// substitute mesh/material or per-patch duplicate texture allocation.
    func draw(_ encoder:MTLRenderCommandEncoder,plan:CityStockTerrainDrawPlan)throws->Receipt {
        guard plan.meshIdentity==meshIdentity,!plan.entries.isEmpty,plan.entries.count<=16 else{throw CityStockTerrainError.selection}
        encoder.setRenderPipelineState(pipeline);encoder.setDepthStencilState(depth);encoder.setCullMode(.none) // standalone ground witness, facing policy separate
        encoder.setVertexTexture(fields["bendField"],index:0);encoder.setVertexTexture(fields["gardens"],index:1)
        encoder.setFragmentTexture(fields["rough"],index:0);encoder.setFragmentTexture(fields["cityInk"],index:1);encoder.setFragmentTexture(fields["tideMap"],index:2)
        plan.uniform.vectors.withUnsafeBytes{encoder.setFragmentBytes($0.baseAddress!,length:$0.count,index:0)}
        for entry in plan.entries {
            encoder.setVertexBuffer(vertex,offset:entry.patch.offsetBytes,index:0)
            entry.constants.withUnsafeBytes{encoder.setVertexBytes($0.baseAddress!,length:$0.count,index:1)}
            encoder.drawIndexedPrimitives(type:.triangle,indexCount:entry.template.indexCount,indexType:.uint16,indexBuffer:index,indexBufferOffset:entry.template.offsetBytes)
        }
        return .init(patchIDs:plan.patchIDs,indices:plan.indexCount,meshBytes:vertex.length+index.length,textureBaseBytes:CityStockTerrainTextures.payloadBytes,drawConstantBytes:plan.drawConstantBytes)
    }
    /// Host gate numeric probes use an actual Metal kernel and source byte
    /// textures, independent of the full fragment draw pixel readback.
    func probe(device:MTLDevice,queue:MTLCommandQueue,points:[SIMD4<Float>],uniform:CityStockTerrainUniforms)throws->[[Float]] {
        guard !points.isEmpty,points.count<=256,points.allSatisfy({$0.x.isFinite && $0.y.isFinite && $0.z.isFinite})else{throw CityStockTerrainError.selection}
        guard let input=points.withUnsafeBytes({device.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}),let result=device.makeBuffer(length:points.count*64,options:.storageModeShared),let cmd=queue.makeCommandBuffer(),let e=cmd.makeComputeCommandEncoder()else{throw CityStockTerrainError.gpu}
        e.setComputePipelineState(probePipeline);e.setBuffer(input,offset:0,index:0);e.setBuffer(result,offset:0,index:1)
        uniform.vectors.withUnsafeBytes{e.setBytes($0.baseAddress!,length:$0.count,index:2)}
        var count=UInt32(points.count);e.setBytes(&count,length:4,index:3)
        e.setTexture(fields["rough"],index:0);e.setTexture(fields["cityInk"],index:1)
        e.dispatchThreads(MTLSize(width:points.count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:min(points.count,probePipeline.threadExecutionWidth),height:1,depth:1))
        e.endEncoding();cmd.commit();cmd.waitUntilCompleted()
        guard cmd.status == .completed else{throw CityStockTerrainError.gpu}
        let raw=result.contents().bindMemory(to:Float.self,capacity:points.count*16)
        return (0..<points.count).map{Array(UnsafeBufferPointer(start:raw+16*$0,count:16))}
    }
}
