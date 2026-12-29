#if canImport(Metal)
import Foundation
import Metal

/// Opaque leaf of the original facade group. No independent command,
/// encoder, clear, present or product activation. A shared-frame owner must
/// validate its own current run/pose/material transaction before prepare.
@MainActor final class CitySkyRailMetalX43 {
    struct Prepared {
        fileprivate let owner:UUID,generation:UUID
        fileprivate let source:CitySkyRailDrawPlanX43
    }
    struct Receipt:Equatable {
        let layer,group:String,rows,drawCalls,indexCount,instanceBytes:Int
    }
    private let owner=UUID(),device:MTLDevice,mesh:CitySkyRailDrawPlanX43.Mesh
    private let pipeline:MTLRenderPipelineState,depth:MTLDepthStencilState,positions,tints,indices:MTLBuffer
    private var current:UUID?
    init(device d:MTLDevice,library:MTLLibrary,assets:CityHeliosRailRelicAssets)throws{
        let mesh=try CitySkyRailDrawPlanX43.Mesh(assets)
        guard library.device===d,let v=library.makeFunction(name:"cityX43SkyRailVertex"),let f=library.makeFunction(name:"cityX43SkyRailFragment"),
              let pos=assets.rail.attributes["position"],let tint=assets.rail.attributes["tint"],let idx=assets.rail.indices else{throw CitySkyRailDrawErrorX43.incompatible}
        device=d;self.mesh=mesh
        func buffer(_ bytes:Data)throws->MTLBuffer {
            guard let b=bytes.withUnsafeBytes({raw in d.makeBuffer(bytes:raw.baseAddress!,length:raw.count,options:.storageModeShared)})else{throw CitySkyRailDrawErrorX43.allocation}
            return b
        }
        // 8,064 + 2,688 + 2,016 = 12,768 bytes; all immutable original
        // geometry, allocated once, never updated by any frame.
        positions=try buffer(pos.bytes);tints=try buffer(tint.bytes);indices=try buffer(idx.bytes)
        let p=MTLRenderPipelineDescriptor();p.vertexFunction=v;p.fragmentFunction=f
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.colorAttachments[0].isBlendingEnabled=false
        p.depthAttachmentPixelFormat = .depth32Float;p.rasterSampleCount=1
        pipeline=try d.makeRenderPipelineState(descriptor:p)
        let s=MTLDepthStencilDescriptor();s.depthCompareFunction = .lessEqual;s.isDepthWriteEnabled=true
        guard let ds=d.makeDepthStencilState(descriptor:s)else{throw CitySkyRailDrawErrorX43.allocation};depth=ds
    }
    /// A valid new preparation retires the previous leaf receipt. Failure
    /// retires it too (fail closed), rather than drawing an old rail view.
    func prepare(x:Double,z:Double,trafficClock:Double,reach:Double,eye:SIMD3<Double>,glProjection:[Double],view:[Double],planes:[[Double]],material:[[Float]],width:Int,height:Int,lane:CitySkyRailDrawPlanX43.Lane)throws->Prepared {
        current=nil
        let p=try CitySkyRailDrawPlanX43(mesh:mesh,x:x,z:z,trafficClock:trafficClock,reach:reach,eye:eye,glProjection:glProjection,view:view,planes:planes,material:material,width:width,height:height,lane:lane)
        let id=UUID();current=id;return .init(owner:owner,generation:id,source:p)
    }
    func invalidate(){current=nil}
    private func check(_ descriptor:MTLRenderPassDescriptor,_ p:Prepared)throws{
        guard p.owner==owner,p.generation==current else{throw CitySkyRailDrawErrorX43.stale}
        let source=p.source,a=descriptor.colorAttachments[0]!,d=descriptor.depthAttachment!
        guard let c=a.texture,let z=d.texture,c.device===device,z.device===device,
              c.pixelFormat == .bgra8Unorm_srgb,z.pixelFormat == .depth32Float,c.textureType == .type2D,z.textureType == .type2D,
              c.sampleCount==1,z.sampleCount==1,c.usage.contains(.renderTarget),z.usage.contains(.renderTarget),
              c.width==source.width,c.height==source.height,z.width==source.width,z.height==source.height,
              a.level==0,a.slice==0,d.level==0,d.slice==0,a.resolveTexture==nil,d.resolveTexture==nil,
              descriptor.stencilAttachment.texture==nil,(1..<8).allSatisfy({descriptor.colorAttachments[$0].texture==nil}),
              source.rows.count<=CitySkyRailDrawPlanX43.maxRows,source.columns.count==source.rows.count*5,
              source.projection.count==4,source.view.count==4,source.uniforms.count==5,MemoryLayout<SIMD4<Float>>.stride==16
        else{throw CitySkyRailDrawErrorX43.incompatible}
    }
    func validate(command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,prepared:Prepared)throws{
        guard command.device===device,command.status == .notEnqueued else{throw CitySkyRailDrawErrorX43.incompatible}
        try check(descriptor,prepared)
    }
    @discardableResult func encode(_ e:MTLRenderCommandEncoder,descriptor:MTLRenderPassDescriptor,prepared:Prepared)throws->Receipt {
        guard e.device===device else{throw CitySkyRailDrawErrorX43.incompatible};try check(descriptor,prepared)
        let p=prepared.source
        let loc=Receipt(layer:CitySkyRailDrawPlanX43.layer,group:CitySkyRailDrawPlanX43.orderGroup,rows:p.rows.count,drawCalls:p.drawCalls,indexCount:p.indexCount,instanceBytes:p.instanceBytes)
        if p.rows.isEmpty{return loc}
        // DoubleSide opaque + depth-write original facade shader. The
        // coordinator retains its original ordered position, before sky /
        // glow / optics, never treats moving rails as transparent glow.
        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depth);e.setCullMode(.none);e.setFrontFacing(.counterClockwise)
        e.setVertexBuffer(positions,offset:0,index:0);e.setVertexBuffer(tints,offset:0,index:1)
        p.projection.withUnsafeBufferPointer{e.setVertexBytes($0.baseAddress!,length:64,index:3)}
        p.view.withUnsafeBufferPointer{e.setVertexBytes($0.baseAddress!,length:64,index:4)}
        p.uniforms.withUnsafeBufferPointer{e.setFragmentBytes($0.baseAddress!,length:80,index:0)}
        let batches=try CitySkyRailDrawPlanX43.batches(p.rows.count)
        p.columns.withUnsafeBufferPointer{buf in
            // Inline copied constants, no mutable reusable frame buffer or
            // in-flight overwrite. Worst case 5,760 bytes across two draws.
            for range in batches{
                let i=range.lowerBound,n=range.count
                e.setVertexBytes(buf.baseAddress!.advanced(by:i*5),length:n*80,index:2)
                e.drawIndexedPrimitives(type:.triangle,indexCount:CitySkyRailDrawPlanX43.indices,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0,instanceCount:n)
            }
        }
        return loc
    }
}
#endif
