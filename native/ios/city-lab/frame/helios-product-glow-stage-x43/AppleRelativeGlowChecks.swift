#if HIGHWAY_X43_GLOW_STAGE_HOST_ONLY && canImport(Metal)
import Foundation
import Metal

/// Actual shared offscreen Apple render proof, not an app/appearance proof.
/// Only the X42 authored building point material is an original game layer.
/// Other passes are synthetic *test probes* to verify ordering, depth and
/// an actual common attachment. Do not package them or promote their IDs.
@MainActor final class X43AppleRelativeGlowAudit{
    let device:MTLDevice,queue:MTLCommandQueue,metal:CityBuildingGlowMetal
    private let prefix:MTLRenderPipelineState,street:MTLRenderPipelineState,optics:MTLRenderPipelineState
    private let depthWrite:MTLDepthStencilState,depthOff:MTLDepthStencilState
    private var orders=Set<[X43GlowLayer]>(),visible=0,occluded=0
    private let w=896,h=414
    private static let probes="""
    #include <metal_stdlib>
    using namespace metal;
    vertex float4 x43probeVertex(uint i [[vertex_id]]) {
        const float2 v[3]={float2(-1,-1),float2(3,-1),float2(-1,3)};
        return float4(v[i],0,1);
    }
    fragment float4 x43probePrefix(){return float4(0);}
    fragment float4 x43probeStreet(){return float4(.025,.013,.008,.3);}
    fragment float4 x43probeOptics(){return float4(.01,.017,.024,.25);}
    """
    static func need<T>(_ v:T?)throws->T{guard let x=v else{throw CityBuildingGlowError.gpu};return x}
    private func check(_ v:Bool,_ what:String)throws{if !v{throw X41VisualError.coverage("X43 Apple "+what)}}
    init(root:URL,pack:CityBuildingGlowPack)throws{
        let d=try Self.need(MTLCreateSystemDefaultDevice());device=d
        queue=try Self.need(d.makeCommandQueue())
        let options=MTLCompileOptions();options.fastMathEnabled=false
        let actual=try d.makeLibrary(source:String(contentsOf:root.appendingPathComponent("CityBuildingGlow.metal"),encoding:.utf8),options:options)
        metal=try CityBuildingGlowMetal(device:d,library:actual,pack:pack)
        let probes=try d.makeLibrary(source:Self.probes,options:options)
        func pipeline(_ fragment:String,blend:Int)throws->MTLRenderPipelineState{
            let k=MTLRenderPipelineDescriptor()
            k.vertexFunction=try Self.need(probes.makeFunction(name:"x43probeVertex"))
            k.fragmentFunction=try Self.need(probes.makeFunction(name:fragment))
            k.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;k.depthAttachmentPixelFormat = .depth32Float
            let a=k.colorAttachments[0]!
            if blend != 0{
                a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
                a.sourceRGBBlendFactor = .sourceAlpha
                a.destinationRGBBlendFactor = blend==1 ? .one:.oneMinusSourceAlpha
                a.sourceAlphaBlendFactor = .one
                a.destinationAlphaBlendFactor = blend==1 ? .one:.oneMinusSourceAlpha
            }
            return try d.makeRenderPipelineState(descriptor:k)
        }
        prefix=try pipeline("x43probePrefix",blend:0)
        street=try pipeline("x43probeStreet",blend:1)
        optics=try pipeline("x43probeOptics",blend:2)
        let dd=MTLDepthStencilDescriptor();dd.depthCompareFunction = .always;dd.isDepthWriteEnabled=true
        depthWrite=try Self.need(d.makeDepthStencilState(descriptor:dd))
        dd.isDepthWriteEnabled=false;depthOff=try Self.need(d.makeDepthStencilState(descriptor:dd))
    }
    private func prefixDraw(_ e:MTLRenderCommandEncoder){
        // Left half has actual occluding depth=0, while the right half
        // retains the far clear. All three transparent draws share depth.
        e.setRenderPipelineState(prefix);e.setDepthStencilState(depthWrite)
        e.setScissorRect(MTLScissorRect(x:0,y:0,width:w/2,height:h))
        e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
        e.setScissorRect(MTLScissorRect(x:0,y:0,width:w,height:h))
    }
    private func neighbor(_ l:X43GlowLayer,_ e:MTLRenderCommandEncoder)throws->Int{
        guard l != .building else{throw X43GlowStageFailure.foreign}
        e.setRenderPipelineState(l == .street ? street:optics)
        e.setDepthStencilState(depthOff);e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
        return 1
    }
    private struct Target{let color,depth:MTLTexture;let pass:MTLRenderPassDescriptor;let cmd:MTLCommandBuffer}
    private func target()throws->Target{
        let cd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm_srgb,width:w,height:h,mipmapped:false);cd.usage=[.renderTarget];cd.storageMode = .private
        let dd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.depth32Float,width:w,height:h,mipmapped:false);dd.usage=[.renderTarget];dd.storageMode = .private
        let c=try Self.need(device.makeTexture(descriptor:cd)),d=try Self.need(device.makeTexture(descriptor:dd))
        let p=MTLRenderPassDescriptor()
        p.colorAttachments[0].texture=c;p.colorAttachments[0].loadAction = .clear;p.colorAttachments[0].storeAction = .store;p.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0)
        p.depthAttachment.texture=d;p.depthAttachment.loadAction = .clear;p.depthAttachment.storeAction = .dontCare;p.depthAttachment.clearDepth=1
        return .init(color:c,depth:d,pass:p,cmd:try Self.need(queue.makeCommandBuffer()))
    }
    private func readback(_ t:Target)throws->[UInt8]{
        let b=try Self.need(device.makeBuffer(length:w*h*4,options:.storageModeShared))
        let e=try Self.need(t.cmd.makeBlitCommandEncoder())
        e.copy(from:t.color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:w,height:h,depth:1),to:b,destinationOffset:0,destinationBytesPerRow:w*4,destinationBytesPerImage:w*h*4)
        e.endEncoding();t.cmd.commit();t.cmd.waitUntilCompleted()
        try check(t.cmd.status == .completed,"shared offscreen GPU completion")
        return Array(UnsafeRawBufferPointer(start:b.contents(),count:w*h*4))
    }
    func check(_ r:CityHeliosGlowStageOwner.Receipt,owner:CityHeliosGlowStageOwner)throws{
        // Every prepared real point buffer and both named neighbor command
        // packets exist before opening the sole render encoder. In-flight
        // packet array is retained through readback/completion.
        let packets=try r.order.map{l -> CityHeliosGlowStageOwner.LayerPacket<MTLRenderCommandEncoder> in
            if l == .building{return try owner.prepareMetalBuilding(r,metal:metal)}
            return try owner.prepareNeighborForQualification(r,layer:l){return {try self.neighbor(l,$0)}}
        }
        let t=try target();var opens=0,closes=0
        let counts=try owner.qualifyRelativePass(r,packets:packets,open:{
            opens+=1;return try Self.need(t.cmd.makeRenderCommandEncoder(descriptor:t.pass))
        },close:{e in closes+=1;e.endEncoding()},opaquePrefixForQualification:{self.prefixDraw($0)})
        try check(opens==1&&closes==1&&counts.order==r.order&&counts.buildingPoints==r.ids.count&&counts.streetDraws==1&&counts.opticsDraws==1,"one shared pass receipt")
        let got=try withExtendedLifetime(packets){try readback(t)}
        // A separate control omits the glow entirely. It is not a replay
        // of the consumed actual receipt, and executes no original geometry.
        let base=try target(),e=try Self.need(base.cmd.makeRenderCommandEncoder(descriptor:base.pass))
        prefixDraw(e)
        for l in r.order where l != .building{_=try neighbor(l,e)}
        e.endEncoding()
        let control=try readback(base)
        var lit=0,blocked=0
        for y in 0..<h{for x in 0..<w{
            let i=(y*w+x)*4
            if x<w/2{
                try check(got[i..<i+4].elementsEqual(control[i..<i+4]),"depth-occluded prefix pixel changed")
                blocked+=1
            }else{
                try check(got[i]>=control[i]&&got[i+1]>=control[i+1]&&got[i+2]>=control[i+2],"additive source color decreased")
                if got[i]>control[i]||got[i+1]>control[i+1]||got[i+2]>control[i+2]{lit+=1}
            }
        }}
        try check(lit>0&&blocked==w/2*h,"real visible and occluded source point raster")
        try check(orders.insert(r.order).inserted,"duplicate Apple order sample")
        visible+=lit;occluded+=blocked
        print("X43_APPLE_SHARED_STAGE_GLOW tick=\(r.presentationIndex) order=\(r.order.map(\.rawValue)) points=\(r.ids.count) lit=\(lit) depthBlocked=\(blocked)")
    }
    func finish()throws{
        try check(orders.count==3&&visible>0&&occluded==3*w/2*h,"all original relative orders")
        print("X43_APPLE_SHARED_GLOW_PASS device=\(device.name) orders=3 lit=\(visible) depthBlocked=\(occluded) productActivation=false")
    }
}
#endif
