import Foundation
import Metal

/// Actual leaf Metal adapter. The product still needs one validated body+
/// debris+static etc. frame transaction. Owns no command/encoder/drawable.
@MainActor final class CityTrafficDebrisMetalX42 {
    struct Plan {fileprivate let owner:UUID;let source:CityTrafficDebrisDrawPlanX42}
    struct Receipt {let rows:[CityTrafficDebrisSelectionX42.Row],drawCalls,vertexCount,constantBytes:Int}
    private let id=UUID(),device:MTLDevice,pipeline:MTLRenderPipelineState,depth:MTLDepthStencilState,vertices:MTLBuffer
    init(device:MTLDevice,library:MTLLibrary,archive:CityTrafficDebrisArchiveX42)throws{
        guard library.device===device,
              let v=library.makeFunction(name:"highwayCityDebrisVertexX42"),
              let f=library.makeFunction(name:"highwayCityDebrisFragmentX42")else{throw CityTrafficDebrisErrorX42.incompatible}
        self.device=device
        let p=MTLRenderPipelineDescriptor();p.vertexFunction=v;p.fragmentFunction=f
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.colorAttachments[0].isBlendingEnabled=false
        p.depthAttachmentPixelFormat = .depth32Float;p.rasterSampleCount=1
        pipeline=try device.makeRenderPipelineState(descriptor:p)
        let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .lessEqual;d.isDepthWriteEnabled=true
        guard let ds=device.makeDepthStencilState(descriptor:d),let vb=archive.vertices.withUnsafeBytes({raw in
            device.makeBuffer(bytes:raw.baseAddress!,length:raw.count,options:.storageModeShared)
        })else{throw CityTrafficDebrisErrorX42.allocation}
        depth=ds;vertices=vb
    }
    func prepare(authority:CityTrafficDebrisAuthorityX42,run:CityTrafficDebrisAuthorityX42.Run,query:CityTrafficVisualQuery,
                 frame:CityTrafficDebrisAuthorityX42.Frame,glClip:[SIMD4<Double>],projection:[SIMD4<Double>],view:[SIMD4<Double>],width:Int,height:Int)throws->Plan{
        .init(owner:id,source:try .init(authority:authority,run:run,query:query,frame:frame,glClip:glClip,glProjection:projection,view:view,width:width,height:height))
    }
    private func check(_ descriptor:MTLRenderPassDescriptor,_ p:CityTrafficDebrisDrawPlanX42)throws{
        let a:MTLRenderPassColorAttachmentDescriptor=descriptor.colorAttachments[0],d:MTLRenderPassDepthAttachmentDescriptor=descriptor.depthAttachment
        guard let c=a.texture,let z=d.texture,c.device===device,z.device===device,
              c.pixelFormat == .bgra8Unorm_srgb,z.pixelFormat == .depth32Float,c.textureType == .type2D,z.textureType == .type2D,
              c.sampleCount==1,z.sampleCount==1,c.usage.contains(.renderTarget),z.usage.contains(.renderTarget),
              c.width==p.width,c.height==p.height,z.width==p.width,z.height==p.height,a.level==0,a.slice==0,d.level==0,d.slice==0,
              a.resolveTexture==nil,d.resolveTexture==nil,descriptor.stencilAttachment.texture==nil,
              (1..<8).allSatisfy({descriptor.colorAttachments[$0].texture==nil})else{throw CityTrafficDebrisErrorX42.incompatible}
    }
    func validate(command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,plan:Plan)throws{
        guard plan.owner==id,plan.source.isCurrent()else{throw CityTrafficDebrisErrorX42.stale}
        guard command.device===device,command.status == .notEnqueued else{throw CityTrafficDebrisErrorX42.incompatible}
        try check(descriptor,plan.source)
    }
    func encode(_ e:MTLRenderCommandEncoder,descriptor:MTLRenderPassDescriptor,plan:Plan)throws->Receipt{
        guard plan.owner==id,plan.source.isCurrent()else{throw CityTrafficDebrisErrorX42.stale}
        guard e.device===device else{throw CityTrafficDebrisErrorX42.incompatible}
        let p=plan.source;try check(descriptor,p)
        let rows=p.frame.selection.rows,c=p.frame.selection.columns
        guard rows.count<=60,c.count==5*rows.count,p.clip.count==4,p.projection.count==4,p.view.count==4,MemoryLayout<SIMD4<Float>>.stride==16 else{throw CityTrafficDebrisErrorX42.incompatible}
        if rows.isEmpty{return .init(rows:[],drawCalls:0,vertexCount:0,constantBytes:0)}
        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depth)
        // Original MeshBasicMaterial FrontSide, opaque .lessEqual depth.
        e.setCullMode(.back);e.setFrontFacing(.counterClockwise)
        e.setVertexBuffer(vertices,offset:0,index:0)
        p.projection.withUnsafeBufferPointer{e.setVertexBytes($0.baseAddress!,length:64,index:2)}
        p.view.withUnsafeBufferPointer{e.setVertexBytes($0.baseAddress!,length:64,index:3)}
        var calls=0
        c.withUnsafeBufferPointer{buffer in
            // 48 * 80 = 3840 < Metal setVertexBytes 4096 limit. Keep exact
            // contiguous source FIFO order when the original 60-row pool
            // requires two explicit draws, with original opaque depth.
            for start in stride(from:0,to:rows.count,by:48){
                let n=min(48,rows.count-start)
                e.setVertexBytes(buffer.baseAddress!.advanced(by:start*5),length:n*80,index:1)
                e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:60,instanceCount:n)
                calls+=1
            }
        }
        return .init(rows:rows,drawCalls:calls,vertexCount:60*rows.count,constantBytes:80*rows.count)
    }
}
