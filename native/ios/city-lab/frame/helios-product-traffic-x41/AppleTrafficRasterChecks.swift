import Foundation
import Metal

/// The real original moving-body WebGL2 raster against the exact currently
/// permitted native receipt, on an actual Metal device. This is a leaf
/// qualification pass, not an app/frame-presenting owner.
@MainActor final class CityX41TrafficRasterChecks {
    private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    private struct Manifest:Decodable {
        struct Case:Decodable{let start:String,tick:Int,ids:[[Int]],covered:Int,sha256:String}
        let width,height:Int,orientation,rawSHA256:String,cases:[Case]
    }
    private let manifest:Manifest,reference:Data,device:MTLDevice,queue:MTLCommandQueue,gpu:CityTrafficComposedMetal,mesh:CityTrafficMeshArchive
    private var seen=Set<Int>(),different=0,large=0,covered=0
    init(mesh:CityTrafficMeshArchive,library:URL,manifest:URL,raw:URL)throws {
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue() else{throw Failure("actual Apple Metal device required")}
        self.device=device;self.queue=queue;self.mesh=mesh
        self.manifest=try JSONDecoder().decode(Manifest.self,from:Data(contentsOf:manifest))
        self.reference=try Data(contentsOf:raw)
        guard self.manifest.width==896,self.manifest.height==414,
              self.manifest.orientation=="RGBA8_sRGB_lowerLeft",self.manifest.cases.count==8,
              self.reference.count==896*414*4*8,CityArchiveDigest.hex(self.reference)==self.manifest.rawSHA256,
              self.manifest.rawSHA256=="1621bf8bfb8bd157dcbd1ff6ef6f9df2c5c25589e0139dff30a14f6f9d290fa8" else{throw Failure("source raster seal")}
        self.gpu=try CityTrafficComposedMetal(device:device,library:device.makeLibrary(URL:library),archive:mesh)
    }
    func check(start:String,tick:Int,authority:CityTrafficFullContextAuthority,run:CityTrafficFullContextAuthority.Run,
               frame:CityTrafficFullContextAuthority.Frame,clip:[SIMD4<Double>],material:CityStockTerrainUniforms)throws{
        guard let index=manifest.cases.firstIndex(where:{$0.start==start && $0.tick==tick})else{return}
        guard seen.insert(index).inserted else{throw Failure("duplicate actual raster")}
        let source=manifest.cases[index],w=manifest.width,h=manifest.height,pitch=(w*4+255)/256*256
        let plan=try gpu.prepare(authority:authority,run:run,query:frame.query,frame:frame,glClipColumns:clip,material:material,width:w,height:h)
        func texture(_ format:MTLPixelFormat)throws->MTLTexture{
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false)
            d.usage=[.renderTarget];d.storageMode = .private
            guard let t=device.makeTexture(descriptor:d)else{throw Failure("actual Apple texture allocation")}
            return t
        }
        let color=try texture(.bgra8Unorm_srgb),depth=try texture(.depth32Float)
        guard let read=device.makeBuffer(length:pitch*h,options:.storageModeShared)else{throw Failure("actual Apple readback allocation")}
        let pass=MTLRenderPassDescriptor()
        pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear
        pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:1)
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
        func render()throws->Data{
            guard let cmd=queue.makeCommandBuffer()else{throw Failure("actual Apple command")}
            try gpu.validate(command:cmd,descriptor:pass,plan:plan)
            guard let e=cmd.makeRenderCommandEncoder(descriptor:pass)else{throw Failure("actual Apple encoder")}
            e.setViewport(MTLViewport(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1))
            let receipt=try gpu.encode(e,descriptor:pass,plan:plan)
            let indices=mesh.asset(.sedan).drawCount*source.ids[0].count+mesh.asset(.truck).drawCount*source.ids[1].count
            guard [receipt.sedanIDs,receipt.truckIDs]==source.ids,receipt.indexCount==indices,
                  receipt.instanceConstantBytes==64*source.ids.flatMap({$0}).count,
                  receipt.drawCalls==(source.ids[0].count+47)/48+(source.ids[1].count+47)/48 else{throw Failure("actual source GPU draw order/count")}
            e.endEncoding()
            guard let blit=cmd.makeBlitCommandEncoder()else{throw Failure("actual Apple blit")}
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),
                sourceSize:MTLSize(width:w,height:h,depth:1),to:read,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:pitch*h)
            blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
            guard cmd.status == .completed,cmd.error==nil else{throw Failure("actual Metal command not completed")}
            let p=read.contents().assumingMemoryBound(to:UInt8.self)
            // Native BGRA top-left to source RGBA lower-left only.
            var out=[UInt8](repeating:0,count:w*h*4)
            for y in 0..<h{for x in 0..<w{
                let a=(h-1-y)*pitch+4*x,b=(y*w+x)*4
                out[b]=p[a+2];out[b+1]=p[a+1];out[b+2]=p[a];out[b+3]=p[a+3]
            }}
            return Data(out)
        }
        let actual=try render(),again=try render(),n=w*h*4,expected=reference.subdata(in:index*n..<index*n+n)
        guard actual==again,CityArchiveDigest.hex(expected)==source.sha256 else{throw Failure("source or native A/A raster repeat")}
        let a=[UInt8](actual),b=[UInt8](expected)
        var coverage=0,delta=0,over=0
        for i in stride(from:0,to:n,by:4){
            let hit=a[i] != 0 || a[i+1] != 0 || a[i+2] != 0,original=b[i] != 0 || b[i+1] != 0 || b[i+2] != 0
            guard hit==original,a[i+3]==255,b[i+3]==255 else{throw Failure("\(start)/\(tick) source raster coverage/alpha mismatch")}
            if hit{coverage+=1}
            let e=max(abs(Int(a[i])-Int(b[i])),abs(Int(a[i+1])-Int(b[i+1])),abs(Int(a[i+2])-Int(b[i+2])))
            if e>0{delta+=1};if e>1{over+=1}
        }
        // Keep the existing X30 strict real-Metal vs source color rule:
        // no coverage discrepancy and at most 16 pixels above one U8.
        guard coverage==source.covered,over<=16 else{throw Failure("\(start)/\(tick) source raster color mismatch")}
        covered+=coverage;different+=delta;large+=over
        print("X41_TRAFFIC_APPLE_GPU \(start)/\(tick) covered=\(coverage) changed=\(delta) >1=\(over)")
    }
    func finish()throws{
        guard seen.count==manifest.cases.count,covered>0 else{throw Failure("missing actual GPU source frames")}
        print("X41_TRAFFIC_APPLE_COMBINED \(seen.count)/8 real \(device.name) raster cases; \(covered) covered, \(different) changed, \(large) >1; no iPhone FPS")
    }
}
