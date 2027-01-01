#if canImport(Metal) && HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_REEF_SHOAL_SOURCE_QUALIFICATION && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
import Metal

/// Source-only original shoal descriptor, no GPU lease or mutable instance
/// buffer. Actual source Eco may reach 65*64=4160 B (>Metal setVertexBytes
/// 4 KiB). Preserve original one draw and gl_InstanceID, do not split.
enum CityReefShoalMetalLayout {
    static let geometryBytes=1596,vertexOffset=0,indexOffset=1344
    static let geometryBufferIndex=0,uniformBufferIndex=1,matrixBufferIndex=2
    static let maxEcoMatrixBytes=65*64,maxHighMatrixBytes=120*64,originalCapacityMatrixBytes=160*64
    static let renderOrder = -5
    static func descriptor(library:MTLLibrary,sampleCount:Int)throws->MTLRenderPipelineDescriptor{
        guard [1,2,4].contains(sampleCount),library.device.supportsTextureSampleCount(sampleCount),
              MemoryLayout<CityReefShoalRow>.stride==64,MemoryLayout<CityReefShoalUniform>.stride==144,
              let v=library.makeFunction(name:"cityReefShoalVertex"),let f=library.makeFunction(name:"cityReefShoalFragment")
        else{throw CityReefShoalError.gpu}
        let d=MTLVertexDescriptor()
        d.attributes[0].format = .float3;d.attributes[0].bufferIndex=geometryBufferIndex;d.attributes[0].offset=0
        d.attributes[1].format = .float2;d.attributes[1].bufferIndex=geometryBufferIndex;d.attributes[1].offset=12
        d.attributes[2].format = .float3;d.attributes[2].bufferIndex=geometryBufferIndex;d.attributes[2].offset=20
        d.layouts[0].stride=32;d.layouts[0].stepFunction = .perVertex
        let p=MTLRenderPipelineDescriptor();p.vertexFunction=v;p.fragmentFunction=f;p.vertexDescriptor=d
        p.label="Original Reef non-whale shoal";p.rasterSampleCount=sampleCount;p.inputPrimitiveTopology = .triangle
        p.depthAttachmentPixelFormat = .depth32Float
        let a=p.colorAttachments[0]!
        a.pixelFormat = .bgra8Unorm_srgb;a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
        // Original Three NormalBlending non-premultiplied; same depth-write
        // transparent tie as whale but distinct source object ID.
        a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .oneMinusSourceAlpha
        a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
        return p
    }
    static func depthDescriptor()->MTLDepthStencilDescriptor{
        let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .lessEqual;d.isDepthWriteEnabled=true
        return d
    }
    /// Future common renderer may allocate a single immutable geometry buffer
    /// with original vertex/index offsets; source requires .none cull and
    /// forceSinglePass. It owns a completion-guarded matrix ring and exact
    /// active prefix upload (or same-generation slot). One indexed draw with
    /// original indexCount126, UInt16 indices, instanceCount source.count,
    /// baseInstance0. No slot rollover/rebase/splitting/commits here.
}
#endif
