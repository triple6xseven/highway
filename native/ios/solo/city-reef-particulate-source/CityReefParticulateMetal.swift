#if canImport(Metal) && HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_REEF_PARTICULATE_SOURCE_QUALIFICATION && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
import Metal

/// Source-only original two transparent sibling layers. Caller owns the
/// existing pass, active source/order guard, target extent and render serial.
/// No dynamic vertex uploads, no textures, no encoder/command creation.
@MainActor final class CityReefParticulateMetal {
    enum Layer {case plankton,shafts}
    static let geometryBytes=23_056
    private static let pointOffset=0,shaftVertexOffset=16_800,shaftIndexOffset=22_240
    private let device:MTLDevice,geometry:MTLBuffer
    private let pointPipeline:MTLRenderPipelineState
    private let depth:MTLDepthStencilState
    private let sampleCount:Int
    init(device d:MTLDevice,library:MTLLibrary,pack:CityReefParticulatePack,sampleCount:Int=1)throws{
        guard [1,2,4].contains(sampleCount),d.supportsTextureSampleCount(sampleCount),
              library.device===d,MemoryLayout<CityReefParticulateUniform>.stride==176,
              pack.points.count==16_800,pack.shaftVertices.count==5_440,pack.shaftIndices.count==816,
              let g=d.makeBuffer(length:Self.geometryBytes,options:.storageModeShared)
        else{throw CityReefParticulateError.gpu}
        // One immutable upload/owner. Offsets all 16-byte aligned, original
        // UInt16 index IDs retained even when a contiguous subset is drawn.
        pack.points.withUnsafeBytes{g.contents().advanced(by:Self.pointOffset).copyMemory(from:$0.baseAddress!,byteCount:$0.count)}
        pack.shaftVertices.withUnsafeBytes{g.contents().advanced(by:Self.shaftVertexOffset).copyMemory(from:$0.baseAddress!,byteCount:$0.count)}
        pack.shaftIndices.withUnsafeBytes{g.contents().advanced(by:Self.shaftIndexOffset).copyMemory(from:$0.baseAddress!,byteCount:$0.count)}
        g.label="Original City Reef static plankton and sun shafts"
        let p=try d.makeRenderPipelineState(descriptor:Self.descriptor(library:library,sampleCount:sampleCount,isPoint:true))
        let sd=MTLDepthStencilDescriptor();sd.depthCompareFunction = .lessEqual;sd.isDepthWriteEnabled=false
        guard let ds=d.makeDepthStencilState(descriptor:sd)else{throw CityReefParticulateError.gpu}
        self.device=d;geometry=g;pointPipeline=p;depth=ds;self.sampleCount=sampleCount
    }
    /// Exact source state for the two original variants. Current typed
    /// Eco initializes only the point pipeline; the source-high descriptor
    /// may be qualified separately without charging the current boot path.
    static func descriptor(library:MTLLibrary,sampleCount:Int,isPoint:Bool)throws->MTLRenderPipelineDescriptor{
        guard [1,2,4].contains(sampleCount),library.device.supportsTextureSampleCount(sampleCount)else{throw CityReefParticulateError.gpu}
        let vName=isPoint ? "cityReefPlanktonVertex":"cityReefShaftVertex",fName=isPoint ? "cityReefPlanktonFragment":"cityReefShaftFragment"
        let layout=MTLVertexDescriptor()
        layout.attributes[0].format = .float3;layout.attributes[0].offset=0;layout.attributes[0].bufferIndex=0
        if !isPoint{
            layout.attributes[1].format = .float2;layout.attributes[1].offset=12;layout.attributes[1].bufferIndex=0
        }
        layout.layouts[0].stride=isPoint ? 12:20;layout.layouts[0].stepFunction = .perVertex
        guard let v=library.makeFunction(name:vName),let f=library.makeFunction(name:fName)else{throw CityReefParticulateError.gpu}
        let p=MTLRenderPipelineDescriptor()
        p.label=fName;p.vertexFunction=v;p.fragmentFunction=f;p.vertexDescriptor=layout
        p.rasterSampleCount=sampleCount;p.inputPrimitiveTopology=isPoint ? .point:.triangle
        p.depthAttachmentPixelFormat = .depth32Float
        let a=p.colorAttachments[0]!
        a.pixelFormat = .bgra8Unorm_srgb;a.isBlendingEnabled=true
        a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
        // Exact original Three r187 non-premultiplied AdditiveBlending.
        a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .one
        a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .one
        return p
    }
    /// Inactive until common compositor supplies a real current source
    /// receipt/encoder lease and global source ordering. Do not call both
    /// layers unconditionally; the typed Eco source has no shafts.
    func encode(_ e:MTLRenderCommandEncoder,layer:Layer,plan:CityReefParticulateDrawPlan,color:MTLTexture,depth targetDepth:MTLTexture,current:()->Bool)throws->Int{
        guard current(),e.device===device,color.device===device,targetDepth.device===device,
              color.pixelFormat == .bgra8Unorm_srgb,targetDepth.pixelFormat == .depth32Float,
              color.sampleCount==sampleCount,targetDepth.sampleCount==sampleCount,
              color.width==plan.width,color.height==plan.height,targetDepth.width==plan.width,targetDepth.height==plan.height,
              CityDrawableAttachmentPolicy.renderTarget(color),targetDepth.usage.contains(.renderTarget)
        else{throw CityReefParticulateError.gpu}
        let selected=plan.selection
        guard var u=plan.uniform else{
            guard !selected.visible,selected.drawCalls==0 else{throw CityReefParticulateError.scope};return 0
        }
        // Real source qualification only. High terrain/event/shaft branches
        // have pure original source evidence but no typed live draw authority.
        guard selected.visible,selected.pointCount==118,selected.shaft==nil,selected.drawCalls==1 else{throw CityReefParticulateError.scope}
        switch layer {
        case .shafts:return 0
        case .plankton:
            guard current(),selected.order.first?.layer == .plankton else{throw CityReefParticulateError.scope}
            e.setRenderPipelineState(pointPipeline);e.setDepthStencilState(depth)
            e.setCullMode(.none)
            e.setVertexBuffer(geometry,offset:Self.pointOffset,index:0)
            e.setVertexBytes(&u,length:CityReefParticulateUniform.byteCount,index:1)
            e.drawPrimitives(type:.point,vertexStart:0,vertexCount:selected.pointCount)
            return 1
        }
    }
    // A future high-quality typed source can use the qualified shaft descriptor, original
    // vertex buffer offset shaftVertexOffset and original UInt16 index buffer
    // offset shaftIndexOffset + selection.shaft.byteOffset, baseVertex:0.
    // It must set the fragment uniform too, and preserve rank0 ordering.
    // No such source permit is minted by this reference component.
}
#endif
