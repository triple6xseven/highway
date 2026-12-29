import Foundation
import Metal

#if HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_CHASE_VIEW
/// Additive ownership of the exact four source parked meshes only; the
/// existing moving owner remains the one moving registry/render consumer.
/// Same caller's shared encoder / BGRA-sRGB / Depth32Float, no pass or submit.
@MainActor final class CityParkedTrafficMetal {
    @MainActor struct Plan {
        fileprivate let owner,token:UUID
        fileprivate let ordering:CityParkedTrafficOrderOwner.Prepared,orderOwner:CityParkedTrafficOrderOwner
        var source:CityParkedTrafficPlan {ordering.source}
        var drawOrder:[Int] {ordering.colors}
    }
    @MainActor struct Validated {
        fileprivate let plan:Plan,command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,color,depth:MTLTexture
    }
    struct Receipt {
        let ids:[[Int]],drawOrder:[Int],indices,drawCalls,instanceConstantBytes,allocatedMeshBytes:Int
    }
    private let id=UUID(),device:MTLDevice,archive:CityParkedTrafficArchive
    private let pipeline:MTLRenderPipelineState,depth:MTLDepthStencilState,vertices,indices:MTLBuffer
    private var prepared:UUID?,busy=false
    init(device:MTLDevice,library:MTLLibrary,archive:CityParkedTrafficArchive)throws {
        guard device===library.device,let vs=library.makeFunction(name:"highwayCityParkedVertex"),let fs=library.makeFunction(name:"highwayCityParkedFragment") else{throw CityParkedTrafficError.gpu}
        self.device=device;self.archive=archive
        let p=MTLRenderPipelineDescriptor();p.vertexFunction=vs;p.fragmentFunction=fs;p.rasterSampleCount=1
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.colorAttachments[0].isBlendingEnabled=false;p.depthAttachmentPixelFormat = .depth32Float
        pipeline=try device.makeRenderPipelineState(descriptor:p)
        let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .lessEqual;d.isDepthWriteEnabled=true
        guard let ds=device.makeDepthStencilState(descriptor:d)else{throw CityParkedTrafficError.gpu};depth=ds
        func buffer(_ bytes:Data)throws->MTLBuffer {try bytes.withUnsafeBytes{raw in guard let start=raw.baseAddress,let b=device.makeBuffer(bytes:start,length:raw.count,options:.storageModeShared)else{throw CityParkedTrafficError.gpu};return b}}
        vertices=try buffer(archive.vertices);indices=try buffer(archive.indices)
        guard vertices.length==2840*16,indices.length==4260*2 else{throw CityParkedTrafficError.gpu}
    }
    func isOwned(by d:MTLDevice)->Bool {device===d}
    func prepare(authority:CityParkedTrafficAuthority,run:CityParkedTrafficAuthority.Run,query:CityTrafficVisualQuery,frame:CityParkedTrafficAuthority.Frame,
                 orderOwner:CityParkedTrafficOrderOwner,materialOwner:CityAdvancedClearMaterialOwner,materialFrame:CityAdvancedClearMaterialFrame)throws->Plan {
        guard !busy else{throw CityParkedTrafficError.stale};prepared=nil
        guard query==frame.query,let p=try orderOwner.prepare(authority:authority,run:run,frame:frame,materialOwner:materialOwner,materialFrame:materialFrame),orderOwner.matches(p) else{throw CityParkedTrafficError.stale}
        let token=UUID();prepared=token;return .init(owner:id,token:token,ordering:p,orderOwner:orderOwner)
    }
    private func check(_ plan:Plan,command:MTLCommandBuffer,descriptor d:MTLRenderPassDescriptor)throws->(MTLTexture,MTLTexture){
        guard plan.owner==id,prepared==plan.token,plan.source.isCurrent(),plan.orderOwner.matches(plan.ordering) else{throw CityParkedTrafficError.stale}
        let ca:MTLRenderPassColorAttachmentDescriptor=d.colorAttachments[0]
        let da:MTLRenderPassDepthAttachmentDescriptor=d.depthAttachment,p=plan.source
        guard command.device===device,command.status == .notEnqueued,
              let c=ca.texture,let z=da.texture,c.device===device,z.device===device,
              c.pixelFormat == .bgra8Unorm_srgb,z.pixelFormat == .depth32Float,c.textureType == .type2D,z.textureType == .type2D,
              c.sampleCount==1,z.sampleCount==1,c.width==p.width,c.height==p.height,z.width==p.width,z.height==p.height,
              c.usage.contains(.renderTarget),z.usage.contains(.renderTarget),ca.level==0,ca.slice==0,ca.depthPlane==0,
              da.level==0,da.slice==0,da.depthPlane==0,ca.resolveTexture==nil,da.resolveTexture==nil,
              ca.loadAction == .clear,ca.storeAction == .store,da.loadAction == .clear,da.clearDepth==1,
              da.storeAction == .store || da.storeAction == .dontCare,d.stencilAttachment.texture==nil,
              (1..<8).allSatisfy({d.colorAttachments[$0].texture==nil}) else{throw CityParkedTrafficError.gpu}
        return (c,z)
    }
    /// Before any shared encoder exists; the outer Stage verifies same actual
    /// camera/material/snapshot and all layer authorities using its current cut.
    func validate(command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,plan:Plan)throws->Validated {
        guard !busy else{throw CityParkedTrafficError.stale};let (c,z)=try check(plan,command:command,descriptor:descriptor)
        return .init(plan:plan,command:command,descriptor:descriptor,color:c,depth:z)
    }
    /// The coordinator owns viewport/scissor, clear, order, exact validated
    /// command/descriptor, encoder end/submit. MTLRenderCommandEncoder has
    /// no attachment introspection; never independently re-open a pass.
    func encode(_ encoder:MTLRenderCommandEncoder,validated v:Validated,current:@MainActor ()->Bool)throws->Receipt {
        guard !busy else{throw CityParkedTrafficError.stale};busy=true;defer{busy=false}
        guard encoder.device===device,current() else{throw CityParkedTrafficError.stale}
        let (c,z)=try check(v.plan,command:v.command,descriptor:v.descriptor)
        guard c===v.color,z===v.depth else{throw CityParkedTrafficError.gpu}
        let p=v.plan.source,batches=p.frame.selection.batches
        let order=v.plan.ordering.colors
        guard batches.count==4,Set(order)==Set(batches.indices.filter{!batches[$0].ids.isEmpty}),order.count==Set(order).count else{throw CityParkedTrafficError.source}
        for (k,b) in batches.enumerated(){guard b.ids.count<=63,b.columns.count==b.ids.count*4,b.ids.allSatisfy({(0..<63).contains($0)&&archive.sites[$0].color==k})else{throw CityParkedTrafficError.source}}
        guard current(),p.isCurrent(),v.plan.orderOwner.matches(v.plan.ordering) else{throw CityParkedTrafficError.stale}
        // Consume once before any commands; even a cut after encoding may
        // not resurrect this token. Coordinator discards unsubmitted pass.
        prepared=nil
        // Most normal Chase frames have no parked cars inside the selected
        // source slots. Do not bind a pipeline, uniforms or buffers at all.
        if batches.allSatisfy({$0.ids.isEmpty}) {
            guard current(),p.isCurrent(),v.plan.orderOwner.matches(v.plan.ordering) else{throw CityParkedTrafficError.stale}
            return .init(ids:batches.map(\.ids),drawOrder:order,indices:0,drawCalls:0,instanceConstantBytes:0,allocatedMeshBytes:vertices.length+indices.length)
        }
        var calls=0,total=0,bytes=0
        encoder.setRenderPipelineState(pipeline);encoder.setDepthStencilState(depth);encoder.setCullMode(.none);encoder.setFrontFacing(.counterClockwise)
        encoder.setDepthBias(0,slopeScale:0,clamp:0);encoder.setTriangleFillMode(.fill)
        p.vectors.withUnsafeBufferPointer{u in encoder.setVertexBytes(u.baseAddress!,length:144,index:2);encoder.setFragmentBytes(u.baseAddress!,length:144,index:2)}
        for k in order {
            let b=batches[k],m=archive.models[k];encoder.setVertexBuffer(vertices,offset:m.vertexOffset,index:0)
            b.columns.withUnsafeBufferPointer{cols in
                for start in stride(from:0,to:cols.count,by:192){
                    let n=min(192,cols.count-start),instances=n/4
                    encoder.setVertexBytes(cols.baseAddress!.advanced(by:start),length:n*16,index:1)
                    encoder.drawIndexedPrimitives(type:.triangle,indexCount:m.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:m.indexOffset,instanceCount:instances)
                    calls+=1;total+=m.indexCount*instances;bytes+=n*16
                }
            }
        }
        guard current(),p.isCurrent(),v.plan.orderOwner.matches(v.plan.ordering) else{throw CityParkedTrafficError.stale}
        return .init(ids:batches.map(\.ids),drawOrder:order,indices:total,drawCalls:calls,instanceConstantBytes:bytes,allocatedMeshBytes:vertices.length+indices.length)
    }
}
#endif
