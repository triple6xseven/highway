#if canImport(Metal) && HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_REEF_GARDEN_SOURCE_QUALIFICATION && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
import Metal

/// Source-only pipeline descriptor and ABI, no renderer, resource lease, draw,
/// upload, command buffer or presentation. Apple compilation/paired render
/// remains required. Caller owns source-order compositor and in-flight slots.
enum CityReefGardenMantaMetalLayout {
    enum Kind {case garden,manta}
    static let geometryBytes=148_168
    static let maximumActiveMatrixBytes=(6*130+7)*64
    static let geometryBufferIndex=0,uniformBufferIndex=1,matrixBufferIndex=2,tideTextureIndex=0
    static let requiredCullMode:MTLCullMode = .none // original DoubleSide
    static func vertexDescriptor(_ kind:Kind)->MTLVertexDescriptor{
        let d=MTLVertexDescriptor()
        d.attributes[0].format = .float3
        d.attributes[0].offset=0
        d.attributes[0].bufferIndex=geometryBufferIndex
        switch kind {
        case .garden:
            // Original non-normalized Uint8 tone. Shader performs /255
            // and independently scales neon; no second normalization.
            d.attributes[1].format = .uchar4
            d.layouts[0].stride=16
        case .manta:
            // Original GLTFLoader normalized U16 RGBA source, not tone.
            d.attributes[1].format = .ushort4Normalized
            d.layouts[0].stride=20
        }
        d.attributes[1].offset=12
        d.attributes[1].bufferIndex=geometryBufferIndex
        d.layouts[0].stepFunction = .perVertex
        d.layouts[0].stepRate=1
        return d
    }
    static func pipelineDescriptor(_ kind:Kind,library:MTLLibrary,sampleCount:Int)throws->MTLRenderPipelineDescriptor{
        guard [1,2,4].contains(sampleCount),
              library.device.supportsTextureSampleCount(sampleCount),
              MemoryLayout<CityReefGardenMantaUniform>.stride==208,
              MemoryLayout<CityReefGardenMantaRow>.stride==64
        else{throw CityReefGardenMantaError.gpu}
        let vertex:String,fragment:String
        switch kind {
        case .garden:vertex="cityReefGardenVertex";fragment="cityReefGardenFragment"
        case .manta:vertex="cityReefMantaVertex";fragment="cityReefMantaFragment"
        }
        guard let v=library.makeFunction(name:vertex),let f=library.makeFunction(name:fragment) else{throw CityReefGardenMantaError.gpu}
        let p=MTLRenderPipelineDescriptor()
        p.label=fragment;p.vertexFunction=v;p.fragmentFunction=f
        p.vertexDescriptor=vertexDescriptor(kind)
        p.rasterSampleCount=sampleCount
        p.depthAttachmentPixelFormat = .depth32Float
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
        p.colorAttachments[0].isBlendingEnabled=false // source opaque
        p.inputPrimitiveTopology = .triangle
        return p
    }
    static func depthDescriptor()->MTLDepthStencilDescriptor{
        let d=MTLDepthStencilDescriptor()
        d.depthCompareFunction = .lessEqual
        d.isDepthWriteEnabled=true
        return d
    }
}
#endif
