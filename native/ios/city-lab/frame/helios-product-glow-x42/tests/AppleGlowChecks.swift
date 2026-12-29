#if canImport(Metal)
import Foundation
import Metal
private struct Row:Decodable{let eye:[Double],reach:Double,ids:[UInt16],view,projection:[Double];let resolution:[Int]}
private struct Witness:Decodable{let views:[Row]}
@main private struct AppleGlowChecks {
    struct Bad:Error{let why:String}
    static func need<T>(_ v:T?,_ why:String)throws->T{guard let x=v else{throw Bad(why:why)};return x}
    static func check(_ v:Bool,_ why:String)throws{if !v{throw Bad(why:why)}}
    @MainActor static func main()throws{
        let args=CommandLine.arguments;try check(args.count==4,"root, raw view witness, raw GLES sample")
        let root=URL(fileURLWithPath:args[1],isDirectory:true)
        let raw=try Data(contentsOf:URL(fileURLWithPath:args[2])),samples=try Data(contentsOf:URL(fileURLWithPath:args[3]))
        try check(CityArchiveDigest.hex(raw)=="59e3b4fd2af7855427a1ecedcbee6d828eafe1b4ea59c131ba17b4d50a604a93","source views")
        try check(CityArchiveDigest.hex(samples)=="939e007cc4dac274294b9474663091111684e4ba1a70f5ec58004fda197ecfda","actual source GLES result")
        let w=try JSONDecoder().decode(Witness.self,from:raw)
        var sampleByView=[Int:Data]()
        try samples.withUnsafeBytes{(r:UnsafeRawBufferPointer)throws in
            try check(String(bytes:r.prefix(8),encoding:.ascii)=="GLWTF1\u{0}\u{0}","sample magic")
            func n(_ off:Int)->Int{Int(UInt32(littleEndian:r.loadUnaligned(fromByteOffset:off,as:UInt32.self)))}
            let count=n(8);var off=12;try check(count==15,"sample count")
            for _ in 0..<count{
                try check(off+8<=r.count,"sample truncation")
                let id=n(off),length=n(off+4);off+=8
                try check(id<w.views.count && sampleByView[id]==nil && length==w.views[id].ids.count*32 && off+length<=r.count,"sample row")
                sampleByView[id]=Data(r[off..<off+length]);off+=length
            }
            try check(off==r.count,"sample trailing bytes")
        }
        let d=try need(MTLCreateSystemDefaultDevice(),"Metal unavailable")
        let options=MTLCompileOptions();options.fastMathEnabled=false
        let library=try d.makeLibrary(source:String(contentsOf:root.appendingPathComponent("CityBuildingGlow.metal"),encoding:.utf8),options:options)
        let probe=try d.makeComputePipelineState(function:try need(library.makeFunction(name:"cityX42BuildingGlowProbe"),"probe"))
        let pack=try CityBuildingGlowPack.load(root:root),selector=CityBuildingGlowSelector(pack:pack)
        let layer=try CityBuildingGlowMetal(device:d,library:library,pack:pack)
        let queue=try need(d.makeCommandQueue(),"queue")
        let vb=try pack.withVertexBytes{p in try need(d.makeBuffer(bytes:p.baseAddress!,length:p.count,options:.storageModeShared),"points")}
        var clipError:Float=0,shadeError:Float=0,sizeError:Float=0,compared=0,shown=0,hidden=0,offscreenBoundary=0
        var draw:CityBuildingGlowMetal.Prepared?
        for (i,row) in w.views.enumerated(){
            let eye=SIMD3(row.eye[0],row.eye[1],row.eye[2])
            let selection=try selector.select(eye:eye,reach:row.reach)
            try check(selection.ids==row.ids,"actual ordered point IDs")
            guard let reference=sampleByView[i] else{continue}
            let u=try CityBuildingGlowUniforms(eye:eye,reach:row.reach,view:row.view,glProjection:row.projection,resolution:.init(row.resolution[0],row.resolution[1]))
            let ib=try selection.ids.withUnsafeBytes{p in try need(d.makeBuffer(bytes:p.baseAddress!,length:p.count,options:.storageModeShared),"indices")}
            let output=try need(d.makeBuffer(length:reference.count,options:.storageModeShared),"output")
            let cmd=try need(queue.makeCommandBuffer(),"command")
            let e=try need(cmd.makeComputeCommandEncoder(),"compute")
            e.setComputePipelineState(probe);e.setBuffer(vb,offset:0,index:0)
            u.words.withUnsafeBytes{e.setBytes($0.baseAddress!,length:$0.count,index:1)}
            e.setBuffer(ib,offset:0,index:2);e.setBuffer(output,offset:0,index:3)
            var n=UInt32(selection.ids.count);e.setBytes(&n,length:4,index:4)
            e.dispatchThreads(MTLSize(width:selection.ids.count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:min(32,probe.maxTotalThreadsPerThreadgroup),height:1,depth:1));e.endEncoding()
            cmd.commit();cmd.waitUntilCompleted();try check(cmd.status == .completed,"Metal probe failed")
            let actual=output.contents().assumingMemoryBound(to:Float.self)
            try reference.withUnsafeBytes{(r:UnsafeRawBufferPointer)throws in
                for j in 0..<selection.ids.count{
                    let off=8*j
                    func want(_ k:Int)->Float{Float(bitPattern:UInt32(littleEndian:r.loadUnaligned(fromByteOffset:4*(off+k),as:UInt32.self)))}
                    let noPoint=want(0)==3&&want(1)==3&&want(2)==3&&want(3)==1
                    let metalNoPoint=actual[off]==3&&actual[off+1]==3&&actual[off+2]==3&&actual[off+3]==1
                    if noPoint != metalNoPoint {
                        func channel(_ k:Int)->Float{noPoint ? actual[off+k]:want(k)}
                        let w=channel(3),outside=w<=0 || abs(channel(0))>w || abs(channel(1))>w || abs(channel(2))>w
                        // Only the same source-proven far fade/sub-LSB
                        // boundary outside clipping can be observationally
                        // equivalent; on-screen discard remains exact.
                        try check(outside&&max(channel(4),max(channel(5),channel(6)))<=0.0000002,"visible source shader discard")
                        offscreenBoundary+=1;continue
                    }
                    if noPoint{hidden+=1}else{shown+=1}
                    for k in 0..<8{
                        let a=actual[off+k];try check(a.isFinite,"nonfinite shader output")
                        let dif=abs(a-want(k))
                        if k<4{clipError=max(clipError,dif)}
                        else if k<7{shadeError=max(shadeError,dif)}
                        else{sizeError=max(sizeError,dif)}
                    }
                }
            }
            compared+=selection.ids.count
            if draw==nil{draw=try layer.prepare(selection:selection,uniforms:u)}
        }
        try check(shown>0&&hidden>0&&clipError<0.0004&&shadeError<0.000006&&sizeError<0.00015,"source GLES vs actual Metal projection")
        // Real original points on the same sRGB/depth attachments as the
        // existing stage. Render isolated source layer, not a fake screen.
        let prepared=try need(draw,"actual source draw")
        func raster(_ times:Int,_ clearDepth:Double)throws->[UInt8]{
            let width=896,height=414
            let cd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm_srgb,width:width,height:height,mipmapped:false);cd.usage=[.renderTarget];cd.storageMode = .private
            let dd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.depth32Float,width:width,height:height,mipmapped:false);dd.usage=[.renderTarget];dd.storageMode = .private
            let color=try need(d.makeTexture(descriptor:cd),"color"),depth=try need(d.makeTexture(descriptor:dd),"depth")
            let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0)
            pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=clearDepth
            let cmd=try need(queue.makeCommandBuffer(),"raster command")
            let encoder=try need(cmd.makeRenderCommandEncoder(descriptor:pass),"raster encoder")
            for _ in 0..<times{try check(try layer.encode(prepared,on:encoder)>0,"no point submit")}
            encoder.endEncoding()
            // Depth/color textures stay private even on discrete Mac GPUs;
            // read the actual render target through aligned shared blit.
            let readback=try need(d.makeBuffer(length:width*height*4,options:.storageModeShared),"raster readback")
            let blit=try need(cmd.makeBlitCommandEncoder(),"raster blit")
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),
                      sourceSize:MTLSize(width:width,height:height,depth:1),to:readback,destinationOffset:0,
                      destinationBytesPerRow:width*4,destinationBytesPerImage:width*height*4)
            blit.endEncoding();cmd.commit();cmd.waitUntilCompleted();try check(cmd.status == .completed,"raster failed")
            return Array(UnsafeRawBufferPointer(start:readback.contents(),count:width*height*4))
        }
        let once=try raster(1,1),two=try raster(2,1),occluded=try raster(1,0)
        var lit=0,brighter=0
        for i in stride(from:0,to:once.count,by:4){
            if once[i] != 0||once[i+1] != 0||once[i+2] != 0{lit+=1}
            try check(two[i]>=once[i]&&two[i+1]>=once[i+1]&&two[i+2]>=once[i+2],"additive color decreased")
            if two[i]>once[i]||two[i+1]>once[i+1]||two[i+2]>once[i+2]{brighter+=1}
        }
        try check(lit>0&&brighter>0&&occluded.allSatisfy{$0==0},"actual visible/additive/depth raster")
        print("X42_BUILDING_GLOW_APPLE_PASS device=\(d.name) points=\(compared) shown=\(shown) hidden=\(hidden) offscreenBoundary=\(offscreenBoundary) clipError=\(clipError) shadeError=\(shadeError) sizeError=\(sizeError) raster=\(lit) brighter=\(brighter)")
    }
}
#endif
