#if canImport(Metal)
import Foundation
import Metal

/// Scoped nonactivated original landmark leaf. No render command/encoder,
/// clear, present, hunt ownership or gameplay effect. The shared opaque
/// owner must retain the original Three sorted `landmark.relics` slot.
@MainActor final class CityRelicMetalX44 {
    struct Prepared {
        fileprivate let owner,token:UUID
        fileprivate let authority:CityRelicSessionReadAuthorityX44,signed:CityRelicSessionReadAuthorityX44.Signed
        fileprivate let source:CityRelicDrawPlanX44
    }
    struct Receipt:Equatable {let layer,group:String,ids:[Int],calls,vertices,instanceBytes:Int}
    private let owner=UUID(),device:MTLDevice,mesh:CityRelicMeshX44,pipeline:MTLRenderPipelineState,depth:MTLDepthStencilState,positions,colors:MTLBuffer
    private var current:UUID?
    init(device d:MTLDevice,library:MTLLibrary,mesh:CityRelicMeshX44)throws {
        guard library.device===d,let v=library.makeFunction(name:"cityX44RelicVertex"),let f=library.makeFunction(name:"cityX44RelicFragment"),let pos=mesh.assets.relic.attributes["position"],let color=mesh.assets.relic.attributes["color"] else{throw CityRelicLayerErrorX44.incompatible}
        device=d;self.mesh=mesh
        func buffer(_ bytes:Data)throws->MTLBuffer {guard let b=bytes.withUnsafeBytes({d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)})else{throw CityRelicLayerErrorX44.allocation};return b}
        // 636 actual nonindexed position and linear-color vertices, 15,264
        // immutable bytes in two original streams. Normal/UV retained in
        // sealed resource but not bound by the original unlit specialization.
        positions=try buffer(pos.bytes);colors=try buffer(color.bytes)
        let p=MTLRenderPipelineDescriptor();p.vertexFunction=v;p.fragmentFunction=f;p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.colorAttachments[0].isBlendingEnabled=false;p.depthAttachmentPixelFormat = .depth32Float;p.rasterSampleCount=1
        pipeline=try d.makeRenderPipelineState(descriptor:p)
        let s=MTLDepthStencilDescriptor();s.depthCompareFunction = .lessEqual;s.isDepthWriteEnabled=true
        guard let ds=d.makeDepthStencilState(descriptor:s)else{throw CityRelicLayerErrorX44.allocation};depth=ds
    }
    func prepare(authority:CityRelicSessionReadAuthorityX44,signed:CityRelicSessionReadAuthorityX44.Signed)throws->Prepared {
        current=nil
        let p=try CityRelicDrawPlanX44(mesh:mesh,authority:authority,signed:signed),token=UUID();current=token
        return .init(owner:owner,token:token,authority:authority,signed:signed,source:p)
    }
    func invalidate(){current=nil}
    private func check(_ descriptor:MTLRenderPassDescriptor,_ p:Prepared)throws {
        guard p.owner==owner,p.token==current,try p.authority.accepted(p.signed)==p.source.read else{throw CityRelicLayerErrorX44.stale}
        let v=p.source.read.view,a=descriptor.colorAttachments[0]!,d=descriptor.depthAttachment!
        guard let c=a.texture,let z=d.texture,c.device===device,z.device===device,c.pixelFormat == .bgra8Unorm_srgb,z.pixelFormat == .depth32Float,c.textureType == .type2D,z.textureType == .type2D,c.sampleCount==1,z.sampleCount==1,c.usage.contains(.renderTarget),z.usage.contains(.renderTarget),c.width==v.width,c.height==v.height,z.width==v.width,z.height==v.height,a.level==0,a.slice==0,d.level==0,d.slice==0,a.resolveTexture==nil,d.resolveTexture==nil,descriptor.stencilAttachment.texture==nil,(1..<8).allSatisfy({descriptor.colorAttachments[$0].texture==nil}),p.source.columns.count==p.source.selection.rows.count*4,p.source.selection.rows.count<=CityRelicMeshX44.capacity,MemoryLayout<SIMD4<Float>>.stride==16 else{throw CityRelicLayerErrorX44.incompatible}
    }
    func validate(command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,prepared:Prepared)throws {
        guard command.device===device,command.status == .notEnqueued else{throw CityRelicLayerErrorX44.incompatible};try check(descriptor,prepared)
    }
    @discardableResult func encode(_ e:MTLRenderCommandEncoder,descriptor:MTLRenderPassDescriptor,prepared p:Prepared)throws->Receipt {
        guard e.device===device else{throw CityRelicLayerErrorX44.incompatible};try check(descriptor,p)
        let source=p.source,rows=source.selection.rows,ranges=try CityRelicDrawPlanX44.ranges(rows.count),receipt=Receipt(layer:CityRelicDrawPlanX44.layer,group:CityRelicDrawPlanX44.group,ids:rows.map(\.id),calls:ranges.count,vertices:rows.count*636,instanceBytes:rows.count*64)
        if rows.isEmpty{return receipt}
        // Source MeshBasicMaterial FrontSide, opaque + depth write.
        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depth);e.setCullMode(.back);e.setFrontFacing(.counterClockwise)
        e.setVertexBuffer(positions,offset:0,index:0);e.setVertexBuffer(colors,offset:0,index:1)
        source.read.view.projectionWords.withUnsafeBufferPointer{e.setVertexBytes($0.baseAddress!,length:64,index:3)}
        source.read.view.viewWords.withUnsafeBufferPointer{e.setVertexBytes($0.baseAddress!,length:64,index:4)}
        // Copies immutable packet into the encoder, no in-flight reuse of
        // mutable instance storage (70*64 bytes worst case across 2 calls).
        source.columns.withUnsafeBufferPointer{buf in
            for range in ranges{
                e.setVertexBytes(buf.baseAddress!.advanced(by:range.lowerBound*4),length:range.count*64,index:2)
                e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:636,instanceCount:range.count)
            }
        }
        return receipt
    }
}
#endif
