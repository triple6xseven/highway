#if canImport(Metal) && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE
import Foundation
import Metal

/// Source-only X33 sky layer. Caller owns the existing full frame's
/// accepted Stage/camera/material/look scope, exact target, encoder and
/// command. No render pass creation, clear, endEncoding, commit, wait,
/// drawable, presentation or driver receipt in the frame path.
@MainActor final class CityAdvancedSkyMetal {
    struct Prepared {
        fileprivate let owner,token,receiptID,viewID,materialID:UUID
        fileprivate let packet:CityAdvancedSkyPacket
        fileprivate let color,depth:MTLTexture
        fileprivate init(owner:UUID,token:UUID,stamp:CityStageComposedStamp,packet:CityAdvancedSkyPacket,color:MTLTexture,depth:MTLTexture){
            self.owner=owner;self.token=token;receiptID=stamp.receiptID;viewID=stamp.viewID;materialID=stamp.materialID
            self.packet=packet;self.color=color;self.depth=depth
        }
    }
    private let device:MTLDevice,id=UUID()
    private let vertices,indices:MTLBuffer
    private let rough,tide:MTLTexture
    private let pipeline:MTLRenderPipelineState,depthState:MTLDepthStencilState
    private var upload:MTLCommandBuffer?
    private var preparedToken,lastPreparedReceipt:UUID?
    func isOwned(by other:MTLDevice)->Bool {other === device}

    /// Immutable upload from the genuine sealed texture owner, not a
    /// replacement noise/palette. Append one blit to caller-owned fresh
    /// upload command, but never commit or wait here. No sky frame is
    /// admitted until the actual upload command succeeds.
    init(device:MTLDevice,library:MTLLibrary,terrain:CityTerrainVisualResource,geometry:CityAdvancedSkyGeometry,
         uploadCommand:MTLCommandBuffer)throws {
        guard library.device === device,uploadCommand.device === device,uploadCommand.status == .notEnqueued else{throw CityAdvancedSkyError.incompatibleTarget}
        self.device=device
        func buffer(_ data:Data)throws->MTLBuffer {
            guard let b=data.withUnsafeBytes({device.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}) else{throw CityAdvancedSkyError.allocation}
            return b
        }
        vertices=try buffer(geometry.positions);indices=try buffer(geometry.indices)
        func texture(_ name:String,_ width:Int,_ height:Int)throws->MTLTexture {
            guard let field=terrain.textures.first(where:{$0.id==name}),field.width==width,field.height==height,
                  field.format=="rgba8-linear",field.wrap=="repeat",field.mag=="linear",
                  field.min=="linear-mipmap-linear",field.mipmaps,field.bytes.count==width*height*4 else{throw CityAdvancedSkyError.invalidSource}
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.rgba8Unorm,width:width,height:height,mipmapped:true)
            #if os(macOS)
            d.storageMode=device.hasUnifiedMemory ? .shared:.managed
            #else
            d.storageMode = .shared
            #endif
            d.usage = .shaderRead
            guard let t=device.makeTexture(descriptor:d)else{throw CityAdvancedSkyError.allocation}
            field.bytes.withUnsafeBytes{t.replace(region:MTLRegionMake2D(0,0,width,height),mipmapLevel:0,withBytes:$0.baseAddress!,bytesPerRow:width*4)}
            return t
        }
        rough=try texture("rough",512,512);tide=try texture("tideMap",192,192)
        guard let vf=library.makeFunction(name:"cityAdvancedSkyVertex"),let ff=library.makeFunction(name:"cityAdvancedSkyFragment") else{throw CityAdvancedSkyError.allocation}
        let p=MTLRenderPipelineDescriptor()
        p.vertexFunction=vf;p.fragmentFunction=ff;p.sampleCount=1
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
        p.colorAttachments[0].isBlendingEnabled=false
        p.depthAttachmentPixelFormat = .depth32Float
        pipeline=try device.makeRenderPipelineState(descriptor:p)
        let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .lessEqual;d.isDepthWriteEnabled=false
        guard let ds=device.makeDepthStencilState(descriptor:d) else{throw CityAdvancedSkyError.allocation}
        depthState=ds
        // All fallible allocation/qualification before touching the upload
        // command. Caller may now include this resource in its actual flight.
        guard let blit=uploadCommand.makeBlitCommandEncoder() else{throw CityAdvancedSkyError.allocation}
        blit.generateMipmaps(for:rough);blit.generateMipmaps(for:tide);blit.endEncoding()
        upload=uploadCommand
    }

    /// Safe synchronous check, not a wait or independent terminal claim.
    /// Caller must also verify its own actual matching driver receipt.
    func requireUploadReady()throws{
        if let command=upload {
            guard command.status == .completed,command.error==nil else{throw CityAdvancedSkyError.uploadIncomplete}
            upload=nil
        }
    }

    private func target(color:MTLTexture,depth:MTLTexture,width:Int,height:Int)throws {
        guard color.device === device,depth.device === device,color !== depth,
            color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,
            color.textureType == .type2D,depth.textureType == .type2D,color.sampleCount==1,depth.sampleCount==1,
            color.storageMode == .private,depth.storageMode == .private,color.mipmapLevelCount==1,depth.mipmapLevelCount==1,
            color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget),
            color.width==width,color.height==height,depth.width==width,depth.height==height else{throw CityAdvancedSkyError.incompatibleTarget}
    }

    /// Must be inside the actual X32 withAccepted source scope. A one-shot
    /// preparation binds its exact receipt and target; never store or
    /// escape the read-only current capability beyond this call.
    func prepare(accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool,
                 color:MTLTexture,depth:MTLTexture)throws->Prepared{
        guard current(),lastPreparedReceipt != accepted.stamp.receiptID else{throw CityAdvancedSkyError.stale}
        preparedToken=nil
        try requireUploadReady()
        let input=accepted.frame.terrain.input,material=accepted.material.vectors
        try target(color:color,depth:depth,width:input.width,height:input.height)
        guard material.count==16,input.reach==292+172*0.08,
              material[13].x==Float(input.reach),material[13].w==0,material[14].x==0 else{throw CityAdvancedSkyError.invalidSource}
        // All active original air.js shader values are exact accepted source
        // material vectors, not independently synthesized sky colours/clock.
        // Original unused magic uniform omitted; the PC aerial lane is off.
        let sky:[SIMD4<Float>]=[material[0],material[1],material[2],material[3],material[12],
                               .init(material[13].z,0,0,0),material[10],material[11]]
        let packet=try CityAdvancedSkyPacket.prepare(view:accepted.glViewColumns,projection:accepted.glProjectionColumns,
                                      clip:accepted.glClipColumns,eye:input.eye,width:input.width,height:input.height,sourceSky:sky)
        guard current()else{throw CityAdvancedSkyError.stale}
        let token=UUID();preparedToken=token;lastPreparedReceipt=accepted.stamp.receiptID
        return .init(owner:id,token:token,stamp:accepted.stamp,packet:packet,color:color,depth:depth)
    }

    func validate(_ prepared:Prepared,accepted:CityAdvancedViewAdmission.Candidate,color:MTLTexture,depth:MTLTexture,current:@MainActor ()->Bool)throws {
        let stamp=accepted.stamp
        guard prepared.owner==id,preparedToken==prepared.token,prepared.receiptID==stamp.receiptID,
              prepared.viewID==stamp.viewID,prepared.materialID==stamp.materialID,current()else{throw CityAdvancedSkyError.stale}
        try requireUploadReady()
        guard prepared.color === color,prepared.depth === depth else{throw CityAdvancedSkyError.incompatibleTarget}
    }

    /// Source scene order: after opaque terrain/traffic/street/player and
    /// before transparent glow/optics. The actual original BackSide sphere
    /// is centered on accepted camera. z=w and lessEqual/no-write allow
    /// only uncovered far-depth pixels; no new clear or depth attachment.
    @discardableResult func encode(_ prepared:Prepared,accepted:CityAdvancedViewAdmission.Candidate,encoder e:MTLRenderCommandEncoder,color:MTLTexture,depth:MTLTexture,
                                   current:@MainActor ()->Bool)throws->Int {
        try validate(prepared,accepted:accepted,color:color,depth:depth,current:current)
        preparedToken=nil
        guard e.device === device else{throw CityAdvancedSkyError.incompatibleTarget}
        let p=prepared.packet
        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depthState)
        e.setViewport(MTLViewport(originX:0,originY:0,width:Double(p.width),height:Double(p.height),znear:0,zfar:1))
        e.setScissorRect(MTLScissorRect(x:0,y:0,width:p.width,height:p.height))
        e.setDepthBias(0,slopeScale:0,clamp:0);e.setTriangleFillMode(.fill)
        e.setFrontFacing(.counterClockwise);e.setCullMode(.front)
        e.setVertexBuffer(vertices,offset:0,index:0)
        p.vertexUniforms.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:1)}
        p.fragmentUniforms.withUnsafeBytes{e.setFragmentBytes($0.baseAddress!,length:$0.count,index:0)}
        e.setFragmentTexture(rough,index:0);e.setFragmentTexture(tide,index:1)
        e.drawIndexedPrimitives(type:.triangle,indexCount:CityAdvancedSkyGeometry.indexCount,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0)
        guard current()else{throw CityAdvancedSkyError.stale}
        return 1
    }
}
#endif
