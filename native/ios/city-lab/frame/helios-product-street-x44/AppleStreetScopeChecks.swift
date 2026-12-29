#if HIGHWAY_X44_STREET_STAGE_HOST_ONLY && canImport(Metal)
import Foundation
import Metal

/// Actual shared encoder, original X30 street and X42 building shaders.
/// Only the depth control and neighboring optics are synthetic probes; no
/// claim of original optics, full City material or full scene pixel parity.
@MainActor final class X44AppleStreetScopeAudit{
    let device:MTLDevice,queue:MTLCommandQueue,street:CityX44StreetMetal,glowLibrary:MTLLibrary
    private var building:CityBuildingGlowMetal?,orders=Set<[X43GlowLayer]>(),lit=0,blocked=0,draws=0,points=0
    private let probe:MTLRenderPipelineState,writeDepth,readDepth:MTLDepthStencilState
    private let w=896,h=414
    private static let code="""
    #include <metal_stdlib>
    using namespace metal;
    vertex float4 x44ProbeV(uint i [[vertex_id]]) {
        const float2 v[3]={float2(-1,-1),float2(3,-1),float2(-1,3)};
        return float4(v[i],0,1);
    }
    fragment float4 x44ProbeF(){return float4(0);}
    """
    nonisolated static func need<T>(_ v:T?)throws->T{guard let x=v else{throw X44StreetError.gpu};return x}
    nonisolated private func check(_ ok:Bool,_ what:String)throws{if !ok{throw X41VisualError.coverage("X44 Apple "+what)}}
    init(root:URL,resources:CityX44StreetResources)throws{
        let d=try Self.need(MTLCreateSystemDefaultDevice());device=d
        queue=try Self.need(d.makeCommandQueue())
        let options=MTLCompileOptions();options.fastMathEnabled=false
        let frame=root.deletingLastPathComponent()
        let sl=try d.makeLibrary(source:String(contentsOf:frame.appendingPathComponent("street-draw-x30/CityStreetDraw.metal"),encoding:.utf8),options:options)
        glowLibrary=try d.makeLibrary(source:String(contentsOf:frame.appendingPathComponent("helios-product-glow-x42/CityBuildingGlow.metal"),encoding:.utf8),options:options)
        street=try CityX44StreetMetal(device:d,library:sl,resources:resources)
        let l=try d.makeLibrary(source:Self.code,options:options),p=MTLRenderPipelineDescriptor()
        p.vertexFunction=try Self.need(l.makeFunction(name:"x44ProbeV"));p.fragmentFunction=try Self.need(l.makeFunction(name:"x44ProbeF"))
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.depthAttachmentPixelFormat = .depth32Float
        probe=try d.makeRenderPipelineState(descriptor:p)
        let dd=MTLDepthStencilDescriptor();dd.depthCompareFunction = .always;dd.isDepthWriteEnabled=true
        writeDepth=try Self.need(d.makeDepthStencilState(descriptor:dd))
        dd.isDepthWriteEnabled=false;readDepth=try Self.need(d.makeDepthStencilState(descriptor:dd))
    }
    func check(_ r:CityX44StreetStageOwner.Receipt,stage:CityX44StreetStageOwner,glow g:CityHeliosGlowStageOwner.Receipt,glowOwner:CityHeliosGlowStageOwner,pack:CityBuildingGlowPack)throws{
        if building==nil{building=try CityBuildingGlowMetal(device:device,library:glowLibrary,pack:pack)}
        let layer=try Self.need(building)
        let cd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm_srgb,width:w,height:h,mipmapped:false);cd.usage=[.renderTarget];cd.storageMode = .private
        let dd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.depth32Float,width:w,height:h,mipmapped:false);dd.usage=[.renderTarget];dd.storageMode = .private
        let c=try Self.need(device.makeTexture(descriptor:cd)),d=try Self.need(device.makeTexture(descriptor:dd))
        let p=MTLRenderPassDescriptor()
        p.colorAttachments[0].texture=c;p.colorAttachments[0].loadAction = .clear;p.colorAttachments[0].storeAction = .store;p.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0)
        p.depthAttachment.texture=d;p.depthAttachment.loadAction = .clear;p.depthAttachment.storeAction = .dontCare;p.depthAttachment.clearDepth=1
        let prep=try street.prepare(receipt:r,stage:stage,color:c,depth:d)
        let packets=try g.order.map{l -> CityHeliosGlowStageOwner.LayerPacket<MTLRenderCommandEncoder> in
            switch l{
            case .street:return try stage.prepareGlowNeighbor(r,metal:street,prepared:prep)
            case .building:return try glowOwner.prepareMetalBuilding(g,metal:layer)
            case .optics:return try glowOwner.prepareNeighborForQualification(g,layer:.optics){
                return {e in
                    // A tiny black test-only neighboring draw. Do not cover
                    // original scene with invented optics or count it as art.
                    e.setRenderPipelineState(self.probe);e.setDepthStencilState(self.readDepth)
                    e.setScissorRect(MTLScissorRect(x:self.w-8,y:0,width:8,height:8))
                    e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
                    e.setScissorRect(MTLScissorRect(x:0,y:0,width:self.w,height:self.h))
                    return 1
                }
            }
            }
        }
        let cmd=try Self.need(queue.makeCommandBuffer())
        var opens=0,closes=0,opaqueCount=0
        let count=try glowOwner.qualifyRelativePass(g,packets:packets,open:{
            opens+=1;return try Self.need(cmd.makeRenderCommandEncoder(descriptor:p))
        },close:{e in closes+=1;e.endEncoding()},opaquePrefixForQualification:{e in
            e.setRenderPipelineState(self.probe);e.setDepthStencilState(self.writeDepth)
            e.setScissorRect(MTLScissorRect(x:0,y:0,width:self.w/2,height:self.h))
            e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
            e.setScissorRect(MTLScissorRect(x:0,y:0,width:self.w,height:self.h))
            opaqueCount=try self.street.encodeOpaque(e,prepared:prep)
        })
        try check(opens==1&&closes==1&&opaqueCount==r.plan.opaqueDraws&&count.order==r.order&&count.streetDraws==1&&count.buildingPoints==g.ids.count,"actual opaque + transparent command")
        let bytes=try Self.need(device.makeBuffer(length:w*h*4,options:.storageModeShared)),blit=try Self.need(cmd.makeBlitCommandEncoder())
        blit.copy(from:c,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:w,height:h,depth:1),to:bytes,destinationOffset:0,destinationBytesPerRow:w*4,destinationBytesPerImage:w*h*4)
        blit.endEncoding()
        withExtendedLifetime((packets,prep)){cmd.commit();cmd.waitUntilCompleted()}
        try check(cmd.status == .completed,"actual command failed")
        let pixels=UnsafeRawBufferPointer(start:bytes.contents(),count:w*h*4)
        var visible=0,occluded=0
        for y in 0..<h{for x in 0..<w{
            let i=(y*w+x)*4,nonzero=pixels[i] != 0 || pixels[i+1] != 0 || pixels[i+2] != 0
            if x<w/2{try check(!nonzero,"depth probe failed");occluded+=1}
            else if nonzero{visible+=1}
        }}
        try check(visible>0&&occluded==w/2*h,"real shared source raster")
        try check(orders.insert(r.order).inserted,"duplicate source order sample")
        lit+=visible;blocked+=occluded;draws+=opaqueCount;points+=r.plan.glowIDs.count
        print("X44_APPLE_STAGE_STREET tick=\(r.presentationIndex) opaqueDraws=\(opaqueCount) streetPoints=\(r.plan.glowIDs.count) buildingPoints=\(g.ids.count) order=\(r.order.map(\.rawValue)) visible=\(visible)")
    }
    func finish()throws{
        try check(orders.count==3&&lit>0&&draws>0&&points>0&&blocked==3*w/2*h,"three original relative orders")
        print("X44_APPLE_SHARED_STREET_PASS device=\(device.name) opaqueDraws=\(draws) streetPoints=\(points) lit=\(lit) depthBlocked=\(blocked) productActivation=false")
    }
}
#endif
