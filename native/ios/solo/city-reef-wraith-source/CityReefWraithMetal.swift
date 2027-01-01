#if canImport(Metal) && HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_REEF_WRAITH_SOURCE_QUALIFICATION && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
import Foundation
import Metal

/// Source-only original visual layer. Never installs itself in a product
/// renderer or creates a command, texture, pass, or presentation grant.
/// Existing shared compositor must authorize current frame and order.
@MainActor final class CityReefWraithMetal {
    enum Layer:Equatable {case far,near,dust}
    private struct Mesh{let vertex,index:MTLBuffer;let indexCount:Int}
    private let device:MTLDevice,near:Mesh,far:Mesh,dust:MTLBuffer
    private let medusaPipeline,dustPipeline:MTLRenderPipelineState,depth:MTLDepthStencilState
    init(device d:MTLDevice,library:MTLLibrary)throws{
        guard library.device===d,CityReefWraithRows.validLayout,
              MemoryLayout<CityReefWraithUniform>.stride==176,
              let mv=library.makeFunction(name:"cityReefWraithVertex"),
              let mf=library.makeFunction(name:"cityReefWraithFragment"),
              let dv=library.makeFunction(name:"cityReefWraithDustVertex"),
              let df=library.makeFunction(name:"cityReefWraithDustFragment")else{throw CityReefWraithError.gpu}
        let source=try CityReefWraithGeometry.original()
        func buffer(_ bytes:Data)throws->MTLBuffer{
            guard let b=bytes.withUnsafeBytes({d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)})else{throw CityReefWraithError.gpu}
            return b
        }
        func mesh(_ original:CityReefWraithGeometry.Batch)throws->Mesh{
            .init(vertex:try buffer(original.vertices),index:try buffer(original.indices),indexCount:original.indexCount)
        }
        near=try mesh(source.near);far=try mesh(source.far);dust=try buffer(source.dust)
        func pipeline(v:MTLFunction,f:MTLFunction,points:Bool)throws->MTLRenderPipelineState{
            let p=MTLRenderPipelineDescriptor()
            p.vertexFunction=v;p.fragmentFunction=f;p.sampleCount=1
            p.inputPrimitiveTopology=points ? .point:.triangle
            p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
            p.depthAttachmentPixelFormat = .depth32Float
            let a=p.colorAttachments[0]!
            a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
            // Original Three r187 custom medusa: ONE, ONE_MINUS_SRC_ALPHA
            // for RGB and alpha. Some luminous parts intentionally alpha=0:
            // do NOT multiply source color by its alpha a second time.
            // Original non-premultiplied additive dust: SRC_ALPHA, ONE
            // for RGB; ONE, ONE for alpha.
            a.sourceRGBBlendFactor=points ? .sourceAlpha:.one
            a.destinationRGBBlendFactor=points ? .one:.oneMinusSourceAlpha
            a.sourceAlphaBlendFactor = .one
            a.destinationAlphaBlendFactor=points ? .one:.oneMinusSourceAlpha
            return try d.makeRenderPipelineState(descriptor:p)
        }
        medusaPipeline=try pipeline(v:mv,f:mf,points:false);dustPipeline=try pipeline(v:dv,f:df,points:true)
        let ds=MTLDepthStencilDescriptor();ds.depthCompareFunction = .lessEqual;ds.isDepthWriteEnabled=false
        guard let state=d.makeDepthStencilState(descriptor:ds)else{throw CityReefWraithError.gpu}
        depth=state;device=d
    }
    /// One source layer at a time: original far -5, near -4, dust -2. This
    /// allows the future existing shared transparent order to insert other
    /// original layers correctly, not a second render pass. Exact source
    /// frame/encoder lease/draw ordering must be checked by that owner.
    func encode(_ e:MTLRenderCommandEncoder,layer:Layer,plan:CityReefWraithDrawPlan,color:MTLTexture,depth targetDepth:MTLTexture)throws->Int{
        guard e.device===device,color.device===device,targetDepth.device===device,
              color.pixelFormat == .bgra8Unorm_srgb,targetDepth.pixelFormat == .depth32Float,
              color.textureType == .type2D,targetDepth.textureType == .type2D,
              color.sampleCount==1,targetDepth.sampleCount==1,
              CityDrawableAttachmentPolicy.renderTarget(color),targetDepth.usage.contains(.renderTarget),
              color.width==plan.width,color.height==plan.height,targetDepth.width==plan.width,targetDepth.height==plan.height
        else{throw CityReefWraithError.gpu}
        let s=plan.selection
        guard var u=plan.uniform else{
            guard !s.visible,s.draws==0 else{throw CityReefWraithError.scope};return 0
        }
        guard s.visible,s.eco,s.near.count+s.far.count<=12,s.dustCount==87 else{throw CityReefWraithError.scope}
        switch layer {
        case .far,.near:
            let source:CityReefWraithRows=layer == .far ? s.far:s.near
            let mesh:Mesh=layer == .far ? far:near
            guard source.count>0 else{return 0}
            e.setRenderPipelineState(medusaPipeline);e.setDepthStencilState(depth)
            // Match source CCW convention of existing renderer. Real hood
            // front_facing parity still needs Apple raster qualification.
            e.setCullMode(.none);e.setFrontFacing(.counterClockwise);e.setDepthBias(0,slopeScale:0,clamp:0)
            e.setVertexBuffer(mesh.vertex,offset:0,index:0)
            e.setVertexBytes(&u,length:CityReefWraithUniform.byteCount,index:1)
            source.withActiveBytes{raw in
                e.setVertexBytes(raw.baseAddress!,length:raw.count,index:2)
            }
            e.drawIndexedPrimitives(type:.triangle,indexCount:mesh.indexCount,indexType:.uint16,indexBuffer:mesh.index,indexBufferOffset:0,instanceCount:source.count)
            return 1
        case .dust:
            guard s.dustCount>0 else{return 0}
            e.setRenderPipelineState(dustPipeline);e.setDepthStencilState(depth);e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
            e.setVertexBuffer(dust,offset:0,index:0);e.setVertexBytes(&u,length:CityReefWraithUniform.byteCount,index:1)
            e.drawPrimitives(type:.point,vertexStart:0,vertexCount:s.dustCount)
            return 1
        }
    }
}
#endif
