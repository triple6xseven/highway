import Foundation
import Metal
import simd

/// Actual Apple Metal acceptance. A source CPU oracle supplies real
/// authored geometry/placement and stable interior source pixels; this
/// executable creates the real adapter, GPU draw and BGRA8 sRGB readback.
/// No app/UI, fake raster or substitute mesh can satisfy this test.
@main
enum PalmMetalChecks {
    struct Failure:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
    static func require(_ yes:Bool,_ why:String)throws {if !yes{throw Failure(why)}}
    struct Image {
        let bytes:Data,width,height,rowBytes:Int
        func rgba(_ x:Int,_ y:Int)->[UInt8] {
            let at=y*rowBytes+x*4
            return [bytes[at+2],bytes[at+1],bytes[at],bytes[at+3]]
        }
        var visiblePixels:Int {
            var n=0
            for y in 0..<height{for x in 0..<width{if bytes[y*rowBytes+x*4+3]==255{n+=1}}}
            return n
        }
    }
    static func render(device:MTLDevice,queue:MTLCommandQueue,owner:NativePalmMetal,fixture:PalmMaterialFixture,
                       projection:simd_float4x4,batch:NativePalmDrawBatch,frame:PalmMaterialFixture.Frame,
                       rejectPC:Bool=false)throws->Image {
        let w=fixture.width,h=fixture.height,row=(w*4+255)/256*256
        func texture(_ format:MTLPixelFormat)->MTLTexture? {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false)
            d.storageMode = .private;d.usage = .renderTarget
            return device.makeTexture(descriptor:d)
        }
        guard let color=texture(.bgra8Unorm_srgb),let depth=texture(.depth32Float),
              let readback=device.makeBuffer(length:row*h,options:.storageModeShared),
              let command=queue.makeCommandBuffer()else{throw Failure("test GPU targets/command")}
        let pass=MTLRenderPassDescriptor()
        pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear
        pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear
        pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
        guard let e=command.makeRenderCommandEncoder(descriptor:pass)else{throw Failure("test GPU encoder")}
        e.setViewport(MTLViewport(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1))
        let params=try fixture.parameters(frame)
        if rejectPC {
            // Stock-only construction must refuse PC explicitly before
            // touching this encoder. A subsequent actual stock pass works.
            do{
                _=try owner.draw(e,projection:projection,parameters:params,batch:batch,mode:.pcBlade)
                e.endEncoding();throw Failure("stock-only owner admitted unsupported PC shader")
            }catch NativePalmDrawError.unsupported {}
        }
        let receipt=try owner.draw(e,projection:projection,parameters:params,batch:batch,mode:frame.pc ? .pcBlade:.stock)
        try require(receipt.siteIDs==batch.siteIDs && receipt.instanceConstantBytes==batch.instanceConstantBytes &&
                    receipt.geometryBytes==77188 && receipt.drew == (batch.count>0),"stable actual draw identity and bounded instance bytes")
        e.endEncoding()
        guard let blit=command.makeBlitCommandEncoder()else{throw Failure("test color readback encoder")}
        blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),
                  sourceSize:MTLSize(width:w,height:h,depth:1),to:readback,destinationOffset:0,
                  destinationBytesPerRow:row,destinationBytesPerImage:row*h)
        blit.endEncoding();command.commit();command.waitUntilCompleted() // acceptance-only, never live owner
        try require(command.status == .completed,"Metal command failed: \(String(describing:command.error))")
        return .init(bytes:Data(bytes:readback.contents(),count:row*h),width:w,height:h,rowBytes:row)
    }
    static func check(_ actual:Image,frame:PalmMaterialFixture.Frame)throws {
        // Interior samples exclude triangle/occlusion edges and dither
        // thresholds. Compare hardware sRGB output to source linear shader
        // and standard sRGB transfer. Allow bounded 8-bit derivative/libm
        // variation, never silently accept wrong geometry/coverage.
        let tolerance=frame.pc ? 4:2
        var maxRGB=0
        for expected in frame.samples {
            let got=actual.rgba(expected.x,expected.y)
            try require(got[3]==expected.rgba[3],"actual coverage \(frame.name) (\(expected.x),\(expected.y)): \(got) vs \(expected.rgba)")
            for i in 0..<3 {
                let err=abs(Int(got[i])-Int(expected.rgba[i]));maxRGB=max(maxRGB,err)
                try require(err<=tolerance,"actual authored color \(frame.name) (\(expected.x),\(expected.y)): \(got) vs source \(expected.rgba)")
            }
        }
        let count=actual.visiblePixels
        if frame.visiblePixels==0 {try require(count==0,"fully faded source must draw no fragments")}
        else {
            // Full-frame edge/subpixel rasterization is implementation
            // dependent; the exact stable samples above are the stronger
            // geometry/color gate. This catches broad coverage drift too.
            try require(abs(count-frame.visiblePixels)<=max(120,Int(Double(frame.visiblePixels)*0.05)),
                        "actual shape area \(frame.name) \(count) vs CPU source \(frame.visiblePixels)")
        }
        print("NATIVE_PALM_METAL_FRAME mode=\(frame.name) stableSamples=\(frame.samples.count) visiblePixels=\(count) max8bitRGBError=\(maxRGB)")
    }
    static func main()throws {
        let args=CommandLine.arguments;try require(args.count==5,"fixture catalog package-root compiled-metallib")
        let fixture=try JSONDecoder().decode(PalmMaterialFixture.self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
        let batch=try fixture.check(),catalogData=try Data(contentsOf:URL(fileURLWithPath:args[2]))
        let catalog=try NativeAssetCatalog.decode(catalogData),root=URL(fileURLWithPath:args[3],isDirectory:true)
        let verified=try NativeAssetCatalog.loadVerified(catalogData,packageRoot:root)
        let selected=try verified.nativeLOD("city.foliage.palm",lodID:"authored",meshContracts:[.nativeMesh],materialContracts:["city.palm.vertex-color"])
        guard let artifact=catalog.artifacts.first else{throw Failure("missing authenticated Palm package")}
        let pack=try NativePalmPack.load(selected,artifact:artifact)
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw Failure("actual host Metal device/queue unavailable")}
        let library=try device.makeLibrary(URL:URL(fileURLWithPath:args[4]))
        let owner=try NativePalmMetal(device:device,library:library,colorPixelFormat:.bgra8Unorm_srgb,
                                      depthPixelFormat:.depth32Float,sampleCount:1,pack:pack,enablesPCBlade:true)
        let evidence=try owner.geometryEvidence(pack)
        try require(evidence.count==2 && Set(evidence).count==2 && NativePalmMetal.geometryBytes==77188,"one immutable vertex/index owner")
        let p=fixture.projection
        func column(_ i:Int)->SIMD4<Float>{SIMD4(p[i],p[i+1],p[i+2],p[i+3])}
        let projection=simd_float4x4(columns:(column(0),column(4),column(8),column(12)))
        var outputs=[String:Image]()
        for frame in fixture.frames{
            let image=try render(device:device,queue:queue,owner:owner,fixture:fixture,projection:projection,batch:batch,frame:frame)
            try check(image,frame:frame);outputs[frame.name]=image
            try require(try owner.geometryEvidence(pack)==evidence,"immutable actual GPU buffers not replaced/rewritten")
        }
        guard let stock=outputs["stock"],let dry=outputs["pc-dry"],let wet=outputs["pc-submerged"],
              let dissolve=outputs["dissolve"]else{throw Failure("missing actual GPU outputs")}
        try require(dissolve.visiblePixels>0 && dissolve.visiblePixels<stock.visiblePixels,"actual screen-door partial coverage")
        var changed=0,wetMax=0
        for p in fixture.sensitive {
            let s=stock.rgba(p.x,p.y),d=dry.rgba(p.x,p.y),w=wet.rgba(p.x,p.y)
            try require(s[3]==255 && d[3]==255 && w[3]==255,"PC witness is same actual blade geometry")
            let delta=(0..<3).map{abs(Int(s[$0])-Int(d[$0]))}.max()!
            if delta>=2{changed+=1}
            wetMax=max(wetMax,(0..<3).map{abs(Int(s[$0])-Int(w[$0]))}.max()!)
        }
        try require(changed>=fixture.sensitive.count*3/4 && wetMax<=1,"actual source PC blade response and submerged dry-factor negative")
        let empty=try NativePalmDrawBatch([])
        let blank=try render(device:device,queue:queue,owner:owner,fixture:fixture,projection:projection,batch:empty,frame:fixture.frames[0])
        try require(blank.visiblePixels==0,"zero sites issue no draw")
        try require(try owner.geometryEvidence(pack)==evidence,"actual same buffers across all draws")
        // Separate test-only owner proves default stock-only mode rejects
        // missing PC capability; not an extra live asset allocation.
        let stockOnly=try NativePalmMetal(device:device,library:library,colorPixelFormat:.bgra8Unorm_srgb,
                                          depthPixelFormat:.depth32Float,sampleCount:1,pack:pack)
        let stockAfterRefusal=try render(device:device,queue:queue,owner:stockOnly,fixture:fixture,projection:projection,
                                       batch:batch,frame:fixture.frames[0],rejectPC:true)
        try check(stockAfterRefusal,frame:fixture.frames[0])
        print("NATIVE_PALM_ACTUAL_METAL_PASS actualWorldSiteIDs=\(batch.siteIDs) pcChanged=\(changed)/\(fixture.sensitive.count) wetMax=\(wetMax) immutablePayloadBytes=77188 instanceBytes=128 sampleCount=1; offscreen source reference, not phone FPS")
    }
}
