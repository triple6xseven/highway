#if canImport(Metal)
import Foundation
import Metal

/// One immutable actual point vertex buffer. Reuse an immutable index
/// packet while the source window stays unchanged. Never overwrite an
/// in-flight GPU buffer; the caller retains Prepared until its own shared
/// command finishes, including a nonretained-reference command if used.
/// This owner never opens an encoder, clears, waits, presents or activates.
@MainActor final class CityBuildingGlowMetal {
    struct Prepared {
        fileprivate let owner:CityBuildingGlowMetal
        fileprivate let index:MTLBuffer?
        fileprivate let count:Int
        fileprivate let uniforms:CityBuildingGlowUniforms
    }
    private let pack:CityBuildingGlowPack,device:MTLDevice,points:MTLBuffer
    private let pipeline:MTLRenderPipelineState,depth:MTLDepthStencilState
    private var cachedIDs=[UInt16](),cachedBuffer:MTLBuffer?
    init(device d:MTLDevice,library:MTLLibrary,pack:CityBuildingGlowPack)throws{
        guard library.device === d else{throw CityBuildingGlowError.gpu}
        self.pack=pack;device=d
        points=try pack.withVertexBytes{p in
            guard let b=d.makeBuffer(bytes:p.baseAddress!,length:p.count,options:.storageModeShared)else{throw CityBuildingGlowError.gpu};return b
        }
        let p=MTLRenderPipelineDescriptor()
        guard let v=library.makeFunction(name:"cityX42BuildingGlowVertex"),let f=library.makeFunction(name:"cityX42BuildingGlowFragment")else{throw CityBuildingGlowError.gpu}
        p.vertexFunction=v;p.fragmentFunction=f
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.depthAttachmentPixelFormat = .depth32Float
        let a=p.colorAttachments[0]!;a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
        // Three r187 non-premultiplied AdditiveBlending exact factors.
        a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .one
        a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .one
        pipeline=try d.makeRenderPipelineState(descriptor:p)
        let desc=MTLDepthStencilDescriptor();desc.depthCompareFunction = .lessEqual;desc.isDepthWriteEnabled=false
        guard let s=d.makeDepthStencilState(descriptor:desc)else{throw CityBuildingGlowError.gpu};depth=s
    }
    func prepare(selection:CityBuildingGlowSelection,uniforms:CityBuildingGlowUniforms)throws->Prepared{
        // Selection and uniform must describe the same actual source eye
        // and reach. Existing current accepted run/frame proof still owns
        // the wider renderer handoff, order and command authorization.
        guard selection.belongs(to:pack),uniforms.eye==selection.eye,uniforms.reach==selection.reach else{throw CityBuildingGlowError.identity}
        let ids=selection.ids
        if ids.isEmpty{return .init(owner:self,index:nil,count:0,uniforms:uniforms)}
        if ids != cachedIDs || cachedBuffer==nil{
            let words=ids.map{$0.littleEndian}
            guard let b=words.withUnsafeBytes({device.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)})else{throw CityBuildingGlowError.gpu}
            cachedIDs=ids;cachedBuffer=b
        }
        return .init(owner:self,index:cachedBuffer,count:ids.count,uniforms:uniforms)
    }
    /// Return the number of submitted points. The existing caller orders
    /// this layer with the original transparent lists and retains receipt.
    @discardableResult func encode(_ q:Prepared,on encoder:MTLRenderCommandEncoder)throws->Int{
        guard q.owner === self else{throw CityBuildingGlowError.identity}
        guard q.count>0 else{return 0}
        guard let index=q.index else{throw CityBuildingGlowError.identity}
        encoder.setRenderPipelineState(pipeline);encoder.setDepthStencilState(depth)
        encoder.setVertexBuffer(points,offset:0,index:0)
        q.uniforms.words.withUnsafeBytes{encoder.setVertexBytes($0.baseAddress!,length:$0.count,index:1)}
        encoder.drawIndexedPrimitives(type:.point,indexCount:q.count,indexType:.uint16,indexBuffer:index,indexBufferOffset:0)
        return q.count
    }
}
#endif
