import Foundation
import Metal
import simd
private enum Fail:Error {case bad(String)}
private func need(_ ok:Bool,_ what:String)throws{if !ok{throw Fail.bad(what)}}
private struct Wire:Decodable {
    struct Row:Decodable {let visible:Bool,count:Int,words:[Float]?,eye,view,projection:[Float]}
    let actual,controlled:[Row],seedWords:[UInt32]
}
@main enum GPUChecks {
    static func main()throws{
        let a=CommandLine.arguments;try need(a.count==3,"arguments")
        guard let d=MTLCreateSystemDefaultDevice(),let queue=d.makeCommandQueue() else{throw Fail.bad("actual GPU required")}
        let lib=try d.makeLibrary(URL:URL(fileURLWithPath:a[1]))
        let witness=try JSONDecoder().decode(Wire.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        let seeds=witness.seedWords.map{Float(bitPattern:$0)}
        try need(seeds.count==1152,"original seed stream")
        guard let seed=seeds.withUnsafeBytes({d.makeBuffer(bytes:$0.baseAddress!,length:$0.count,options:.storageModeShared)}),
              let output=d.makeBuffer(length:384*32,options:.storageModeShared),
              let compute=lib.makeFunction(name:"cityBiomeAirProbe"),
              let vf=lib.makeFunction(name:"cityBiomeAirVertex"),let ff=lib.makeFunction(name:"cityBiomeAirFragment") else{throw Fail.bad("actual compiled shader entries")}
        let pipe=try d.makeComputePipelineState(function:compute)
        let actual=witness.actual.filter{ $0.visible },controlled=witness.controlled.filter{$0.visible}
        try need(actual.count==550&&controlled.count==439,"source sample coverage")
        let rows=(0..<12).map{actual[$0*(actual.count-1)/11]}+(0..<12).map{controlled[$0*(controlled.count-1)/11]}
        func packet(_ row:Wire.Row)->[Float]{
            let w=row.words!
            var result=row.view
            result += row.projection;result += row.eye
            result += [w[0],w[1],w[2],w[3],0,w[4],w[5],w[6],0]
            return result
        }
        func smooth(_ a:Float,_ b:Float,_ x:Float)->Float{let t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
        func matrix(_ v:[Float])->simd_float4x4{
            .init(columns:(SIMD4(v[0],v[1],v[2],v[3]),SIMD4(v[4],v[5],v[6],v[7]),SIMD4(v[8],v[9],v[10],v[11]),SIMD4(v[12],v[13],v[14],v[15])))
        }
        var n=0,comparisons=0,maxClip:Float=0,maxAlpha:Float=0,maxSize:Float=0
        for row in rows{
            let p=packet(row),w=row.words!,eye=SIMD3(row.eye[0],row.eye[1],row.eye[2])
            try need(p.count==44,"176 byte source ABI")
            guard let c=queue.makeCommandBuffer(),let e=c.makeComputeCommandEncoder()else{throw Fail.bad("command")}
            e.setComputePipelineState(pipe);e.setBuffer(seed,offset:0,index:0)
            p.withUnsafeBytes{e.setBytes($0.baseAddress!,length:$0.count,index:1)}
            e.setBuffer(output,offset:0,index:2);var count=UInt32(row.count);e.setBytes(&count,length:4,index:3)
            e.dispatchThreads(MTLSize(width:row.count,height:1,depth:1),threadsPerThreadgroup:MTLSize(width:min(64,pipe.maxTotalThreadsPerThreadgroup),height:1,depth:1))
            e.endEncoding();c.commit();c.waitUntilCompleted();try need(c.status == .completed,"GPU command")
            let got=output.contents().bindMemory(to:SIMD4<Float>.self,capacity:768)
            let v=matrix(row.view),projection=matrix(row.projection)
            let period=SIMD3<Float>(54,24,54),half=SIMD3<Float>(27,12,27)
            for i in 0..<row.count{
                let s=SIMD3(seeds[i*3],seeds[i*3+1],seeds[i*3+2])
                var p=s*period-half
                p.x+=sin(w[0]+s.y*60)*1.6;p.y+=w[1]
                let raw=p-eye+half
                p=raw-period*SIMD3(floor(raw.x/period.x),floor(raw.y/period.y),floor(raw.z/period.z))-half
                var alpha=(1-smooth(8,12,abs(p.y)))*(1-smooth(16,26,hypot(p.x,p.z)))
                let world=eye+p,gl=projection*(v*SIMD4(world.x,world.y,world.z,1))
                if w[2]>0{alpha*=1+((0.6+0.4*sin(2.4*w[0]+s.x*50))-1)*w[2]}
                let size=max(Float(1),min(Float(6),(36+25*w[2])/max(1,gl.w)))
                let q=SIMD4(gl.x,gl.y,(gl.z+gl.w)*0.5,gl.w)
                for j in 0..<4{let r=abs(got[2*i][j]-q[j]);maxClip=max(maxClip,r);try need(r<0.003,"clip");comparisons+=1}
                let ar=abs(got[2*i+1].x-alpha),sr=abs(got[2*i+1].y-size)
                maxAlpha=max(maxAlpha,ar);maxSize=max(maxSize,sr);try need(ar<0.0005&&sr<0.001,"alpha/point size")
                comparisons+=2;n+=1
            }
        }
        // Real original points as hardware point primitives, same transparent
        // blend and depth-read/no-write contract. Render the strongest actual
        // source frame twice to prove the depth gate, plus original full mode.
        let p=MTLRenderPipelineDescriptor();p.vertexFunction=vf;p.fragmentFunction=ff;p.inputPrimitiveTopology = .point
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.depthAttachmentPixelFormat = .depth32Float
        let a=p.colorAttachments[0]!
        a.isBlendingEnabled=true;a.rgbBlendOperation = .add;a.alphaBlendOperation = .add
        a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .oneMinusSourceAlpha
        a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha
        let render=try d.makeRenderPipelineState(descriptor:p),ds=MTLDepthStencilDescriptor()
        ds.depthCompareFunction = .lessEqual;ds.isDepthWriteEnabled=false
        guard let depthState=d.makeDepthStencilState(descriptor:ds)else{throw Fail.bad("depth")}
        let width=896,height=414
        let cd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm_srgb,width:width,height:height,mipmapped:false);cd.usage = .renderTarget;cd.storageMode = .private
        let dd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.depth32Float,width:width,height:height,mipmapped:false);dd.usage = .renderTarget;dd.storageMode = .private
        guard let color=d.makeTexture(descriptor:cd),let depth=d.makeTexture(descriptor:dd),let readback=d.makeBuffer(length:width*height*4,options:.storageModeShared)else{throw Fail.bad("targets")}
        func raster(_ row:Wire.Row,_ clear:Double)throws->Int{
            let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear
            pass.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,1);pass.colorAttachments[0].storeAction = .store
            pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.clearDepth=clear;pass.depthAttachment.storeAction = .dontCare
            guard let c=queue.makeCommandBuffer(),let e=c.makeRenderCommandEncoder(descriptor:pass)else{throw Fail.bad("point encoder")}
            e.setRenderPipelineState(render);e.setDepthStencilState(depthState);e.setVertexBuffer(seed,offset:0,index:0)
            packet(row).withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:1);e.setFragmentBytes($0.baseAddress!,length:$0.count,index:1)}
            e.drawPrimitives(type:.point,vertexStart:0,vertexCount:row.count);e.endEncoding()
            guard let blit=c.makeBlitCommandEncoder()else{throw Fail.bad("point readback")}
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),sourceSize:.init(width:width,height:height,depth:1),to:readback,destinationOffset:0,destinationBytesPerRow:width*4,destinationBytesPerImage:width*height*4)
            blit.endEncoding();c.commit();c.waitUntilCompleted();try need(c.status == .completed,"point raster")
            let bytes=readback.contents().assumingMemoryBound(to:UInt8.self)
            var lit=0;for i in stride(from:0,to:width*height*4,by:4){if bytes[i] != 0 || bytes[i+1] != 0 || bytes[i+2] != 0{lit+=1}}
            return lit
        }
        let best=actual.max{($0.words![3])<($1.words![3])}!,full=controlled.filter{$0.count==384}.max{($0.words![3])<($1.words![3])}!
        let ecoLit=try raster(best,1),blocked=try raster(best,0),fullLit=try raster(full,1)
        try need(ecoLit>0&&fullLit>0&&blocked==0&&comparisons==n*6,"actual transparent point raster and depth")
        print("ASHLEY_BIOME_AIR_GPU_PASS device=\(d.name) cases=24 vertices=\(n) comparisons=\(comparisons) maxClip=\(maxClip) maxAlpha=\(maxAlpha) maxSize=\(maxSize) ecoPixels=\(ecoLit) fullPixels=\(fullLit) depthBlocked=\(blocked) actualDisplay=false physicalDevice=false")
    }
}
