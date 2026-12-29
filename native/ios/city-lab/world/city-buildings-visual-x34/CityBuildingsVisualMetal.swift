#if canImport(Metal)
import Metal
import Foundation

/// Same immutable stock source facade textures for detailed tiles and other
/// actual facade consumers. The production-only initializer receives them
/// solely from the existing typed terrain/street resident owners. No raw
/// arbitrary texture intake is available outside this file.
@MainActor final class CityBuildingsSharedFacadeTextures {
    let device:MTLDevice,rough,stores,passes:MTLTexture,adverts:CityStreetAdvertMetal
    let roughSampler,storeSampler,passSampler:MTLSamplerState
    private var pendingUpload:MTLCommandBuffer?
    fileprivate init(device d:MTLDevice,pack:CityBuildingsVisualPack,rough:MTLTexture,adverts:CityStreetAdvertMetal,upload:MTLCommandBuffer?)throws {
        guard rough.device===d,rough.pixelFormat == .rgba8Unorm,rough.textureType == .type2D,rough.width==512,rough.height==512,rough.mipmapLevelCount==10,rough.usage.contains(.shaderRead),rough.sampleCount==1,
              adverts.texture.device===d,adverts.sampler.device===d,adverts.texture.pixelFormat == .rgba8Unorm,adverts.texture.textureType == .type2D,adverts.texture.width==512,adverts.texture.height==1024,adverts.texture.mipmapLevelCount==11,adverts.texture.usage.contains(.shaderRead) else{throw CityBuildingsVisualError.gpu}
        device=d;self.rough=rough;self.adverts=adverts;pendingUpload=upload
        func texture(_ t:CityBuildingsVisualPack.Texture,_ data:Data)throws->MTLTexture {
            let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:t.width,height:t.height,mipmapped:true);td.usage = .shaderRead;td.storageMode = .shared
            guard let tex=d.makeTexture(descriptor:td),tex.mipmapLevelCount==t.levels.count else{throw CityBuildingsVisualError.gpu}
            data.withUnsafeBytes{raw in for (i,l) in t.levels.enumerated(){tex.replace(region:MTLRegionMake2D(0,0,l.width,l.height),mipmapLevel:i,withBytes:raw.baseAddress!+l.offset,bytesPerRow:l.width*4)}};return tex
        }
        stores=try texture(pack.manifest.textures[0],pack.stores);passes=try texture(pack.manifest.textures[1],pack.passes)
        func sampler(_ repeatUV:Bool,_ anisotropy:Int)throws->MTLSamplerState {let s=MTLSamplerDescriptor();s.sAddressMode=repeatUV ? .repeat:.clampToEdge;s.tAddressMode=repeatUV ? .repeat:.clampToEdge;s.minFilter = .linear;s.magFilter = .linear;s.mipFilter = .linear;s.normalizedCoordinates=true;s.maxAnisotropy=anisotropy;guard let state=d.makeSamplerState(descriptor:s)else{throw CityBuildingsVisualError.gpu};return state}
        roughSampler=try sampler(true,1);storeSampler=try sampler(false,pack.manifest.textures[0].anisotropy);passSampler=try sampler(false,pack.manifest.textures[1].anisotropy)
    }
    fileprivate func requireReady()throws {
        if let command=pendingUpload{guard command.status == .completed else{throw CityBuildingsVisualError.gpu};pendingUpload=nil}
    }
}

/// Authenticated static original facade renderer. One caller-owned pass. No
/// clears, own command queue, waits, present, publication, or new physics.
@MainActor final class CityBuildingsVisualMetal {
    private let device:MTLDevice,geometry:MTLBuffer,pipeline:MTLRenderPipelineState,depthState:MTLDepthStencilState
    private let pack:CityBuildingsVisualPack
    let shared:CityBuildingsSharedFacadeTextures
    private init(device d:MTLDevice,library:MTLLibrary,pack:CityBuildingsVisualPack,shared:CityBuildingsSharedFacadeTextures)throws {
        guard library.device===d,shared.device===d else{throw CityBuildingsVisualError.gpu}
        device=d;self.pack=pack;self.shared=shared
        guard let buffer=pack.geometry.withUnsafeBytes({d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}) else{throw CityBuildingsVisualError.gpu};geometry=buffer
        let p=MTLRenderPipelineDescriptor();p.vertexFunction=library.makeFunction(name:"cityX34BuildingVertex");p.fragmentFunction=library.makeFunction(name:"cityX34BuildingFragment");guard p.vertexFunction != nil,p.fragmentFunction != nil else{throw CityBuildingsVisualError.gpu};p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.depthAttachmentPixelFormat = .depth32Float;p.colorAttachments[0].isBlendingEnabled=false
        pipeline=try d.makeRenderPipelineState(descriptor:p);let ds=MTLDepthStencilDescriptor();ds.depthCompareFunction = .lessEqual;ds.isDepthWriteEnabled=true;guard let state=d.makeDepthStencilState(descriptor:ds)else{throw CityBuildingsVisualError.gpu};depthState=state
    }
    #if HIGHWAY_X34_SHARED_FACADE
    /// The exact existing typed terrain texture capability is created only
    /// by the reviewed root owner overlay. The existing actual street owner
    /// hands over its authenticated adverts GPU resource. No duplicate
    /// rough/adverts texture or upload; require the actual root setup command terminal before encoding.
    convenience init(device d:MTLDevice,library:MTLLibrary,pack:CityBuildingsVisualPack,terrainTextures:CityTerrainContextMetal.MaterialTextures,adverts:CityStreetAdvertMetal,upload:MTLCommandBuffer)throws {
        guard terrainTextures.device===d,upload.device===d else{throw CityBuildingsVisualError.gpu}
        let shared=try CityBuildingsSharedFacadeTextures(device:d,pack:pack,rough:terrainTextures.rough,adverts:adverts,upload:upload)
        try self.init(device:d,library:library,pack:pack,shared:shared)
    }
    #endif
    #if HIGHWAY_X34_BUILDINGS_STANDALONE_TEST
    /// Isolated component test only, never the composed production factory.
    /// A separate test may use its own actual source rough/adverts resources.
    convenience init(device d:MTLDevice,library:MTLLibrary,pack:CityBuildingsVisualPack,terrain:CityTerrainVisualResource,adverts:CityStreetAdvertAtlas,upload:MTLCommandBuffer)throws {
        guard upload.device===d,upload.status == .notEnqueued,let source=terrain.textures.first(where:{$0.id=="rough"}),source.width==512,source.height==512,source.format=="rgba8-linear",source.wrap=="repeat",source.mag=="linear",source.min=="linear-mipmap-linear",source.mipmaps,source.bytes.count==1048576,CityArchiveDigest.hex(source.bytes)=="23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3" else{throw CityBuildingsVisualError.source}
        let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:512,height:512,mipmapped:true);td.usage = .shaderRead;td.storageMode = .shared
        guard let rough=d.makeTexture(descriptor:td)else{throw CityBuildingsVisualError.gpu};source.bytes.withUnsafeBytes{rough.replace(region:MTLRegionMake2D(0,0,512,512),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:2048)}
        let shared=try CityBuildingsSharedFacadeTextures(device:d,pack:pack,rough:rough,adverts:CityStreetAdvertMetal(device:d,atlas:adverts),upload:upload)
        guard let blit=upload.makeBlitCommandEncoder()else{throw CityBuildingsVisualError.gpu};blit.generateMipmaps(for:rough);blit.endEncoding()
        try self.init(device:d,library:library,pack:pack,shared:shared)
    }
    #endif
    func validate(color:MTLTexture,depth:MTLTexture,plan:CityBuildingsDrawPlan)throws {
        try shared.requireReady()
        guard plan.packIdentity==CityBuildingsVisualPack.manifestSHA256,color.device===device,depth.device===device,color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,color.width==plan.input.width,color.height==plan.input.height,depth.width==plan.input.width,depth.height==plan.input.height,color.sampleCount==1,depth.sampleCount==1,color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget) else{throw CityBuildingsVisualError.gpu}
    }
    /// Exact source row/material/sort key lets the actual coordinator merge
    /// original facade render lists. No raw external row, no arbitrary camera
    /// or material, no independent pass or GPU presentation authority.
    @discardableResult func encode(_ e:MTLRenderCommandEncoder,plan:CityBuildingsDrawPlan,row:CityBuildingsDrawPlan.Row)throws->Int {
        try shared.requireReady()
        guard e.device===device,plan.packIdentity==CityBuildingsVisualPack.manifestSHA256,plan.rows.contains(row),pack.manifest.rows.indices.contains(row.id) else{throw CityBuildingsVisualError.stale}
        let t=pack.manifest.rows[row.id];guard t.packed,let vo=t.vertexOffset,let io=t.indexOffset else{throw CityBuildingsVisualError.missingTile(row.id)}
        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depthState);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        let words=plan.clip+plan.uniform.vectors;words.withUnsafeBytes{raw in e.setVertexBytes(raw.baseAddress!,length:raw.count,index:1);e.setFragmentBytes(raw.baseAddress!,length:raw.count,index:1)}
        var draw=SIMD4(Float(row.offsetX),Float(row.offsetZ),Float(plan.input.height),row.inner ? 1:0);e.setVertexBytes(&draw,length:16,index:2);e.setFragmentBytes(&draw,length:16,index:2)
        e.setVertexBuffer(geometry,offset:vo,index:0);e.setFragmentTexture(shared.rough,index:0);e.setFragmentTexture(shared.adverts.texture,index:1);e.setFragmentTexture(shared.stores,index:2);e.setFragmentTexture(shared.passes,index:3);e.setFragmentSamplerState(shared.roughSampler,index:0);e.setFragmentSamplerState(shared.adverts.sampler,index:1);e.setFragmentSamplerState(shared.storeSampler,index:2);e.setFragmentSamplerState(shared.passSampler,index:3)
        for r in row.runs{e.drawIndexedPrimitives(type:.triangle,indexCount:r.count,indexType:t.indexStride==2 ? .uint16:.uint32,indexBuffer:geometry,indexBufferOffset:io+r.lowerBound*t.indexStride)}
        return row.runs.count
    }
}
#endif
