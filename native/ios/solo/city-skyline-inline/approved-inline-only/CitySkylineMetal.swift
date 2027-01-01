#if canImport(Metal) && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE
import Foundation
import Metal

/// Same existing shared-pass source admission, not a second render owner,
/// queue, drawable, color/depth pass or physical session. Encodes original
/// far LOD after detailed/other opaque geometry, before transparent layers.
@MainActor final class CitySkylineMetal {
    struct Prepared {
        fileprivate let owner,token:UUID
        fileprivate let stamp:CityStageComposedStamp
        fileprivate let packet:CitySkylineDrawPacket
        fileprivate let rows:[CitySkylineInstance]
        fileprivate let color,depth:MTLTexture
        var instanceCount:Int{rows.count}
        var sourceIDs:[Int]{rows.map(\.serial)}
        fileprivate init(owner:UUID,token:UUID,stamp:CityStageComposedStamp,packet:CitySkylineDrawPacket,rows:[CitySkylineInstance],color:MTLTexture,depth:MTLTexture){
            self.owner=owner;self.token=token;self.stamp=stamp;self.packet=packet;self.rows=rows;self.color=color;self.depth=depth
        }
    }
    private let id=UUID(),device:MTLDevice,selector:CitySkylineSelector
    private let inlineWords=CitySkylineInlineWords()
    private let positions,normals,indices:MTLBuffer
    private let pipeline:MTLRenderPipelineState,depthState:MTLDepthStencilState
    private var preparedToken,lastPreparedReceipt:UUID?
    // Two Float4 words = 32 bytes per matrix-equivalent instance. Bound
    // inline bytes at 4 KiB, preserve source row order in adjacent calls.
    // Actual canonical 3,080 views reach at most 75 instances, one call.
    private static let maxRowsPerDraw=CitySkylineInlineWords.maxRows
    init(device:MTLDevice,library:MTLLibrary,resource:CitySkylineVisualResources)throws {
        guard library.device===device,device.supportsTextureSampleCount(1)else{throw CitySkylineError.incompatibleTarget}
        self.device=device;selector=CitySkylineSelector(resource:resource)
        func buffer(_ data:Data)throws->MTLBuffer{
            guard let b=data.withUnsafeBytes({device.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)})else{throw CitySkylineError.allocation};return b
        }
        positions=try buffer(resource.positions);normals=try buffer(resource.normals);indices=try buffer(resource.indices)
        guard let vs=library.makeFunction(name:"citySkylineVertex"),let fs=library.makeFunction(name:"citySkylineFragment")else{throw CitySkylineError.allocation}
        let d=MTLRenderPipelineDescriptor();d.vertexFunction=vs;d.fragmentFunction=fs;d.sampleCount=1
        d.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;d.colorAttachments[0].isBlendingEnabled=false
        d.depthAttachmentPixelFormat = .depth32Float
        pipeline=try device.makeRenderPipelineState(descriptor:d)
        let z=MTLDepthStencilDescriptor();z.depthCompareFunction = .lessEqual;z.isDepthWriteEnabled=true
        guard let state=device.makeDepthStencilState(descriptor:z)else{throw CitySkylineError.allocation};depthState=state
    }
    func isOwned(by other:MTLDevice)->Bool{device===other}
    private func target(color:MTLTexture,depth:MTLTexture,width:Int,height:Int)throws {
        guard color !== depth,color.device===device,depth.device===device,color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,
              color.textureType == .type2D,depth.textureType == .type2D,color.sampleCount==1,depth.sampleCount==1,
              CityDrawableAttachmentPolicy.color(color),depth.storageMode == .private,color.mipmapLevelCount==1,depth.mipmapLevelCount==1,
              depth.usage.contains(.renderTarget),color.width==width,color.height==height,depth.width==width,depth.height==height else{throw CitySkylineError.incompatibleTarget}
    }
    func prepare(accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool,color:MTLTexture,depth:MTLTexture)throws->Prepared {
        guard current(),lastPreparedReceipt != accepted.stamp.receiptID else{throw CitySkylineError.stale}
        preparedToken=nil;lastPreparedReceipt=accepted.stamp.receiptID
        let frame=accepted.frame,input=frame.terrain.input
        guard frame.eco,frame.reduced,frame.quiet,input.eye.count==3,input.tick==accepted.stamp.snapshot.ticks else{throw CitySkylineError.invalidQuery}
        try target(color:color,depth:depth,width:input.width,height:input.height)
        // CPU horizon MUST use exact original Double expression. Never
        // widen the lossy Float32 horizon uploaded to the source shader.
        let query=CitySkylineQuery(eye:.init(input.eye[0],input.eye[1],input.eye[2]),planes:input.planes,
                                  reach:input.reach,horizon:CitySkylineQuery.sourceHorizon)
        let packet=try CitySkylineDrawPacket.prepare(query:query,view:accepted.glViewColumns,projection:accepted.glProjectionColumns,
                         clip:accepted.glClipColumns,material:accepted.material.vectors,width:input.width,height:input.height)
        let rows=try selector.select(query)
        guard current(),rows.count<=CitySkylineVisualResources.count else{throw CitySkylineError.stale}
        let token=UUID();preparedToken=token
        return .init(owner:id,token:token,stamp:accepted.stamp,packet:packet,rows:rows,color:color,depth:depth)
    }
    func validate(_ prepared:Prepared,accepted:CityAdvancedViewAdmission.Candidate,color:MTLTexture,depth:MTLTexture,current:@MainActor ()->Bool)throws {
        guard prepared.owner==id,prepared.token==preparedToken,prepared.stamp==accepted.stamp,current()else{throw CitySkylineError.stale}
        guard color===prepared.color,depth===prepared.depth else{throw CitySkylineError.incompatibleTarget}
        try target(color:color,depth:depth,width:prepared.packet.width,height:prepared.packet.height)
    }
    /// Original `distantCity.renderOrder=3`, opaque/depth write, FrontSide.
    /// Exactly the caller's existing encoder/target; no clear, wait or submit.
    /// Return actual draw-call count (population separately instanceCount).
    @discardableResult func encode(_ prepared:Prepared,accepted:CityAdvancedViewAdmission.Candidate,encoder e:MTLRenderCommandEncoder,
                                    color:MTLTexture,depth:MTLTexture,current:@MainActor ()->Bool)throws->Int {
        try validate(prepared,accepted:accepted,color:color,depth:depth,current:current)
        preparedToken=nil
        guard e.device===device else{throw CitySkylineError.incompatibleTarget}
        return try draw(prepared.rows,packet:prepared.packet,encoder:e,current:current)
    }
    func validateAsterion(_ p:CityAsterionScenePacket,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws {
        guard current(),let rows=p.source.population?.skyline,rows.count<=CitySkylineVisualResources.count else{throw CitySkylineError.stale}
        try target(color:color,depth:depth,width:p.skyline.width,height:p.skyline.height)
    }
    func encodeAsterion(_ p:CityAsterionScenePacket,encoder e:MTLRenderCommandEncoder,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws->Int {
        try validateAsterion(p,color:color,depth:depth,current:current)
        guard let rows=p.source.population?.skyline,e.device===device else{throw CitySkylineError.stale}
        return try draw(rows,packet:p.skyline,encoder:e,current:current)
    }
    private func draw(_ sourceRows:[CitySkylineInstance],packet p:CitySkylineDrawPacket,encoder e:MTLRenderCommandEncoder,current:()->Bool)throws->Int {
        guard !sourceRows.isEmpty else{return 0}
        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depthState)
        e.setViewport(MTLViewport(originX:0,originY:0,width:Double(p.width),height:Double(p.height),znear:0,zfar:1))
        e.setScissorRect(MTLScissorRect(x:0,y:0,width:p.width,height:p.height))
        e.setDepthBias(0,slopeScale:0,clamp:0);e.setTriangleFillMode(.fill)
        e.setFrontFacing(.counterClockwise);e.setCullMode(.back)
        e.setVertexBuffer(positions,offset:0,index:0);e.setVertexBuffer(normals,offset:0,index:1)
        p.uniforms.withUnsafeBytes{raw in
            e.setVertexBytes(raw.baseAddress!,length:raw.count,index:2)
            e.setFragmentBytes(raw.baseAddress!,length:raw.count,index:0)
        }
        var draws=0
        for start in stride(from:0,to:sourceRows.count,by:Self.maxRowsPerDraw) {
            guard current()else{throw CitySkylineError.stale}
            let end=min(start+Self.maxRowsPerDraw,sourceRows.count)
            try inlineWords.withBatch(sourceRows,start..<end){e.setVertexBytes($0.baseAddress!,length:$0.count,index:3)}
            e.drawIndexedPrimitives(type:.triangle,indexCount:CitySkylineVisualResources.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0,instanceCount:end-start)
            draws+=1
        }
        guard current()else{throw CitySkylineError.stale}
        return draws
    }
}
#endif
