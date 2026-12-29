import Foundation
import Metal

/// Actual isolated shared opaque pass. One caller-owned color/depth pair,
/// one command buffer and encoder, original body then debris with no clear
/// between them. Never presents a drawable or changes Stage physics.
@MainActor final class X43AppleCompositionChecks {
    private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    private struct Manifest:Decodable {
        struct Chip:Decodable{let id,fragment:Int}
        struct Case:Decodable{let start:String,tick,index:Int,ids:[[Int]],fragments:[Chip],covered:Int,sha256:String}
        let width,height:Int,orientation,rawSHA256,sourceSHA256:String,cases:[Case]
    }
    private let m:Manifest,reference:Data,device:MTLDevice,queue:MTLCommandQueue,gpu:CityStageTrafficMetalX43,mesh:CityTrafficMeshArchive
    private var seen=Set<Int>(),old:CityStageTrafficMetalX43.Plan?,stale=0,invalid=0,covered=0,changed=0,over1=0,both=0
    init(mesh:CityTrafficMeshArchive,fragments:CityTrafficDebrisArchiveX42,bodyLibrary:URL,debrisLibrary:URL,manifest:URL,raw:URL)throws{
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw Failure("actual Apple Metal device required")}
        self.device=device;self.queue=queue;self.mesh=mesh
        let b=try Data(contentsOf:manifest);self.m=try JSONDecoder().decode(Manifest.self,from:b);reference=try Data(contentsOf:raw)
        guard CityArchiveDigest.hex(b)=="4c32fd001ba468c1fe5e7af14a1e0faeddaa046d32fc23c738d81253aff988eb",m.width==512,m.height==512,m.orientation=="RGBA8_sRGB_lowerLeft",
              m.sourceSHA256=="5bf7c979e242dcd7b2c607364859038e4706fd37e91df7348c8c7eaa070c9f07",m.cases.count==13,reference.count==13*512*512*4,
              m.rawSHA256=="f1c8cb0d07b0ff9752ac47605eb60a51581c7cfba0957caf882bf2f94e7c8d93",CityArchiveDigest.hex(reference)==m.rawSHA256 else{throw Failure("original shared raster seal")}
        gpu=try .init(device:device,bodyLibrary:device.makeLibrary(URL:bodyLibrary),debrisLibrary:device.makeLibrary(URL:debrisLibrary),mesh:mesh,fragments:fragments)
    }
    func check(owner:CityStageTrafficCompositionX43,frame:CityStageTrafficCompositionX43.Frame,start:String,tick:Int,index:Int)throws->Bool{
        guard let k=m.cases.firstIndex(where:{$0.start==start && $0.tick==tick && $0.index==index})else{return false}
        let source=m.cases[k],w=m.width,h=m.height,pitch=(w*4+255)/256*256,n=w*h*4,label="\(start)/\(tick)/\(index)"
        guard seen.insert(k).inserted,owner.matches(frame),frame.bodyIDs==source.ids,
              frame.debrisRows.map(\.id)==source.fragments.map(\.id),frame.debrisRows.map(\.fragment)==source.fragments.map(\.fragment)else{throw Failure(label+" source order")}
        let plan=try gpu.prepare(authority:owner,frame:frame)
        func texture(_ format:MTLPixelFormat)throws->MTLTexture{
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);d.usage=[.renderTarget];d.storageMode = .private
            guard let t=device.makeTexture(descriptor:d)else{throw Failure(label+" texture allocation")};return t
        }
        let color=try texture(.bgra8Unorm_srgb),depth=try texture(.depth32Float)
        guard let read=device.makeBuffer(length:pitch*h,options:.storageModeShared)else{throw Failure(label+" read allocation")}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store
        pass.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:1)
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
        // The rejected commands never even acquire an encoder or commit.
        guard let invalidCommand=queue.makeCommandBuffer()else{throw Failure(label+" negative command")}
        let invalidPass=MTLRenderPassDescriptor();invalidPass.colorAttachments[0].texture=color
        do{try gpu.validate(command:invalidCommand,descriptor:invalidPass,plan:plan);throw Failure(label+" partial invalid pass admitted")}
        catch CityTrafficComposedError.incompatible{guard invalidCommand.status == .notEnqueued else{throw Failure(label+" invalid partial commit")};invalid+=1}
        if let old{
            guard let staleCommand=queue.makeCommandBuffer()else{throw Failure(label+" stale command")}
            do{try gpu.validate(command:staleCommand,descriptor:pass,plan:old);throw Failure(label+" stale shared pass admitted")}
            catch CityTrafficCompositionErrorX43.stale{guard staleCommand.status == .notEnqueued else{throw Failure(label+" stale partial commit")};stale+=1}
        }
        self.old=plan
        func render()throws->Data{
            guard let cmd=queue.makeCommandBuffer()else{throw Failure(label+" actual command")}
            try gpu.validate(command:cmd,descriptor:pass,plan:plan)
            guard let e=cmd.makeRenderCommandEncoder(descriptor:pass)else{throw Failure(label+" actual encoder")}
            let receipt:CityStageTrafficMetalX43.Receipt
            do{
                e.setViewport(MTLViewport(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1))
                receipt=try gpu.encode(command:cmd,encoder:e,descriptor:pass,plan:plan)
            }catch{
                // Atomic refusal: no command submission, no partial
                // completed body-only image, even on a late sibling error.
                e.endEncoding();throw error
            }
            e.endEncoding()
            let bodies=source.ids[0].count+source.ids[1].count,fragments=source.fragments.count
            guard receipt.groups==frame.orderedGroups,receipt.body.sedanIDs==source.ids[0],receipt.body.truckIDs==source.ids[1],
                  receipt.body.indexCount==mesh.asset(.sedan).drawCount*source.ids[0].count+mesh.asset(.truck).drawCount*source.ids[1].count,
                  receipt.body.instanceConstantBytes==64*bodies,receipt.body.drawCalls==(source.ids[0].count+47)/48+(source.ids[1].count+47)/48,
                  receipt.debris.rows==frame.debrisRows,receipt.debris.drawCalls==(fragments+47)/48,receipt.debris.vertexCount==60*fragments,receipt.debris.constantBytes==80*fragments,
                  owner.matches(frame)else{throw Failure(label+" actual shared receipt")}
            guard let blit=cmd.makeBlitCommandEncoder()else{throw Failure(label+" blit")}
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:w,height:h,depth:1),
                      to:read,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:pitch*h)
            blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
            guard cmd.status == .completed,cmd.error==nil else{throw Failure(label+" incomplete command")}
            let bytes=read.contents().assumingMemoryBound(to:UInt8.self);var result=[UInt8](repeating:0,count:n)
            for y in 0..<h{for x in 0..<w{let a=(h-1-y)*pitch+4*x,b=(y*w+x)*4
                result[b]=bytes[a+2];result[b+1]=bytes[a+1];result[b+2]=bytes[a];result[b+3]=bytes[a+3]
            }}
            return Data(result)
        }
        let native=try render(),again=try render(),expected=reference.subdata(in:k*n..<k*n+n)
        guard native==again,CityArchiveDigest.hex(expected)==source.sha256 else{throw Failure(label+" source or native A/A")}
        let a=[UInt8](native),b=[UInt8](expected);var nativeCovered=0,sourceCovered=0,mask=0,delta=0,large=0,alpha=0,first="none"
        for i in stride(from:0,to:n,by:4){
            let x=a[i] != 0 || a[i+1] != 0 || a[i+2] != 0,y=b[i] != 0 || b[i+1] != 0 || b[i+2] != 0
            if x{nativeCovered+=1};if y{sourceCovered+=1}
            if x != y{mask+=1;if first=="none"{first="\((i/4)%w),\((i/4)/w)"}}
            if a[i+3] != 255 || b[i+3] != 255{alpha+=1}
            let e=max(abs(Int(a[i])-Int(b[i])),abs(Int(a[i+1])-Int(b[i+1])),abs(Int(a[i+2])-Int(b[i+2])))
            if e>0{delta+=1};if e>1{large+=1}
        }
        print("X43_COMBINED_METAL \(label) native=\(nativeCovered) source=\(sourceCovered) maskDiff=\(mask) alpha=\(alpha) changed=\(delta) over1=\(large) firstMask=\(first) groups=\(frame.orderedGroups)")
        // Exact coverage; <=16 >1 U8 only in the source body-containing
        // cases (existing X41 rule). Chips-only still obeys strict X42.
        guard mask==0,alpha==0,nativeCovered==source.covered,sourceCovered==source.covered,
              large<=(source.ids.flatMap{$0}.isEmpty ? 0:16)else{throw Failure(label+" actual combined WebGL/Metal raster mismatch")}
        covered+=nativeCovered;changed+=delta;over1+=large
        if source.ids.flatMap({$0}).count>0 && !source.fragments.isEmpty{both+=1}
        return true
    }
    func finish(expected:Int)throws{
        guard expected==13,seen.count==13,invalid==13,stale==12,covered==7876,both>=4 else{throw Failure("missing shared GPU coverage")}
        print("X43_COMBINED_METAL_PASS 13 actual commands A/A (26 submissions), \(covered) covered, \(changed) changed, \(over1) >1, both=\(both), invalid=\(invalid), stale=\(stale) real \(device.name). No full City/iPhone claim.")
    }
}
