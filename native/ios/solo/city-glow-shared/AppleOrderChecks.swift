import Foundation
import Metal
/// Original glow points and original source camera. Neighbor geometry here
/// is intentionally a test-only overlapping quad, not the live City car or
/// street mesh. The separate Stage check exercises real neighbors.
@MainActor enum AppleOrderChecks {
    struct Witness:Decodable {
        let clip,model,eye,view,projection:[Double],order:[String],points:[UInt16]
    }
    private enum Fail:Error {case proof}
    private static func require(_ value:Bool)throws{if !value{throw Fail.proof}}
    private static func get<T>(_ x:T?)throws->T{guard let x else{throw Fail.proof};return x}
    static func run(device:MTLDevice,queue:MTLCommandQueue,pack:CityBuildingGlowPack,library:MTLLibrary,witnessURL:URL)throws{
        let rows=try JSONDecoder().decode([Witness].self,from:Data(contentsOf:witnessURL))
        try require(rows.count==3)
        let metal=try CityBuildingGlowMetal(device:device,library:library,pack:pack),selector=CityBuildingGlowSelector(pack:pack),center=try CityBuildingGlowOrder.center(pack)
        let w=896,h=414,stride=((w*4+255)/256)*256
        let source="""
        #include <metal_stdlib>
        using namespace metal;
        vertex float4 testGlowVertex(uint i [[vertex_id]]) {
          const float2 v[3]={float2(-1,-1),float2(3,-1),float2(-1,3)};return float4(v[i],0,1);
        }
        fragment float4 testGlowPrefix(){return float4(0);}
        fragment float4 testGlowStreet(){return float4(.025,.013,.008,.3);}
        fragment float4 testGlowOptics(){return float4(.01,.017,.024,.25);}
        """
        let probes=try device.makeLibrary(source:source,options:nil)
        func pipeline(_ name:String,_ blend:Int)throws->MTLRenderPipelineState{
            let d=MTLRenderPipelineDescriptor()
            d.vertexFunction=probes.makeFunction(name:"testGlowVertex");d.fragmentFunction=probes.makeFunction(name:name)
            d.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;d.depthAttachmentPixelFormat = .depth32Float
            let a=d.colorAttachments[0]!
            if blend != 0{
                a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
                a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = blend==1 ? .one:.oneMinusSourceAlpha
                a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = blend==1 ? .one:.oneMinusSourceAlpha
            }
            return try device.makeRenderPipelineState(descriptor:d)
        }
        let prefix=try pipeline("testGlowPrefix",0),street=try pipeline("testGlowStreet",1),optics=try pipeline("testGlowOptics",2)
        let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .always;d.isDepthWriteEnabled=true
        let write=try get(device.makeDepthStencilState(descriptor:d))
        d.isDepthWriteEnabled=false;let noWrite=try get(device.makeDepthStencilState(descriptor:d))
        func target(_ format:MTLPixelFormat)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget
            return try get(device.makeTexture(descriptor:d))
        }
        func cols(_ a:[Double])->[SIMD4<Double>] {stride(from:0,to:a.count,by:4).map{.init(a[$0],a[$0+1],a[$0+2],a[$0+3])}}
        var seen=Set<[CityBuildingGlowLayer]>(),lit=0,blocked=0
        for row in rows {
            let eye=SIMD3(row.eye[0],row.eye[1],row.eye[2])
            // Independent selector per witness; the actual hysteretic source
            // IDs were already tested on all 1202 consecutive frames. Here
            // reproduce that exact selection by replaying the committed
            // witness's cell; the sealed pack owns every selected point.
            let s=try selector.select(eye:eye,reach:305.76)
            try require(s.ids==row.points)
            let u=try CityBuildingGlowUniforms(eye:eye,reach:305.76,view:row.view,glProjection:row.projection,resolution:.init(w,h))
            let p=try metal.prepare(selection:s,uniforms:u)
            let order=try CityBuildingGlowOrder.project(clip:cols(row.clip),model:cols(row.model),building:center)
            try require(order.map(\.rawValue)==row.order && seen.insert(order).inserted)
            let legacy:CityX33TransparentOrder=order.first == .optics ? .opticsThenGlow:.glowThenOptics
            func draw(_ included:Bool)throws->[UInt8]{
                let c=try target(.bgra8Unorm_srgb),dep=try target(.depth32Float),command=try get(queue.makeCommandBuffer())
                let pass=MTLRenderPassDescriptor()
                pass.colorAttachments[0].texture=c;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0)
                pass.depthAttachment.texture=dep;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
                let counts=try CityX34SharedPassTransaction.encode(current:{true},preflight:{},transparentOrder:legacy,open:{
                    try get(command.makeRenderCommandEncoder(descriptor:pass))
                },close:{$0.endEncoding()},opaque:{layer,e in
                    if layer == .playerOpaque{
                        e.setRenderPipelineState(prefix);e.setDepthStencilState(write)
                        e.setScissorRect(.init(x:0,y:0,width:w/2,height:h));e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
                        e.setScissorRect(.init(x:0,y:0,width:w,height:h));return 5
                    }
                    return layer == .sky ? 1:0
                },streetGlow:{e in
                    e.setRenderPipelineState(street);e.setDepthStencilState(noWrite);e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3);return 1
                },playerOptics:{e in
                    e.setRenderPipelineState(optics);e.setDepthStencilState(noWrite);e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3);return 1
                },building:included ? (order,s.ids.count):nil,buildingGlow:{e in try metal.encode(p,on:e)})
                try require(counts.glowOrder==(included ? order:order.filter{$0 != .building}) && counts.buildingPoints==(included ? s.ids.count:0))
                let b=try get(device.makeBuffer(length:stride*h,options:.storageModeShared)),blit=try get(command.makeBlitCommandEncoder())
                blit.copy(from:c,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),sourceSize:.init(width:w,height:h,depth:1),to:b,destinationOffset:0,destinationBytesPerRow:stride,destinationBytesPerImage:stride*h)
                blit.endEncoding();command.commit();command.waitUntilCompleted();try require(command.status == .completed)
                return Array(UnsafeRawBufferPointer(start:b.contents(),count:stride*h))
            }
            let actual=try draw(true),control=try draw(false)
            var visible=0
            for y in 0..<h{for x in 0..<w{
                let k=y*stride+x*4
                if x<w/2{try require(actual[k..<k+4].elementsEqual(control[k..<k+4]));blocked+=1}
                else{
                    try require((0..<3).allSatisfy{actual[k+$0]>=control[k+$0]})
                    if (0..<3).contains(where:{actual[k+$0]>control[k+$0]}){visible+=1}
                }
            }}
            try require(visible>0);lit+=visible
        }
        try require(seen.count==3 && blocked==3*w/2*h && lit>0)
        print("ASHLEY_CITY_GLOW_APPLE_RELATIVE_PASS orders=3 lit=\(lit) depthBlocked=\(blocked) actualOriginalPoints=true actualNeighbors=false physicalDevice=false")
    }
}
