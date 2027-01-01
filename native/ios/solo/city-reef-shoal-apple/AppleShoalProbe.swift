import Foundation
import Metal

/// Actual shared immutable-slot GPU ring used ONLY by this isolated probe.
/// Completion callback, not frame index or wait guesses, releases submitted
/// instance bytes. One shared storage buffer; distinct 10,240B segments.
private final class GPUInstanceRing: @unchecked Sendable {
    let buffer:MTLBuffer
    private let condition=NSCondition()
    private var ledger=ShoalProbeRingLedger(),callbacks=0,callbackFailures=0
    init(_ d:MTLDevice)throws{
        buffer=try nonnil(d.makeBuffer(length:ShoalProbeRingLedger.slotBytes*ShoalProbeRingLedger.slots,options:.storageModeShared),"actual immutable-slot instance ring")
        buffer.label="Shoal source original 160 matrices ×3 completion-owned slots"
    }
    func reserve(_ bytes:Data,count:Int)->ShoalProbeRingLedger.Lease?{
        condition.lock();defer{condition.unlock()}
        guard let l=ledger.reserve(count:count,byteCount:bytes.count),let off=ledger.offset(l,phase:.reserved)else{return nil}
        bytes.withUnsafeBytes{q in buffer.contents().advanced(by:off).copyMemory(from:q.baseAddress!,byteCount:q.count)}
        return l
    }
    func encode(_ l:ShoalProbeRingLedger.Lease)->Int?{
        condition.lock();defer{condition.unlock()};return ledger.encode(l)
    }
    func cancelUnused(_ l:ShoalProbeRingLedger.Lease)->Bool{
        condition.lock();defer{condition.unlock()};return ledger.cancelUnused(l)
    }
    func submit(_ l:ShoalProbeRingLedger.Lease,command:MTLCommandBuffer)throws{
        let token=UUID(),owner=ObjectIdentifier(command)
        condition.lock()
        let ok=ledger.submit(l,command:token)
        condition.unlock()
        try need(ok,"actual encoded slot can submit exactly once")
        command.addCompletedHandler{[self] finished in
            let terminal=finished.status == .completed || finished.status == .error
            condition.lock()
            if ObjectIdentifier(finished)==owner&&ledger.complete(l,command:token,terminal:terminal){
                callbacks+=1;if finished.status != .completed{callbackFailures+=1}
            }else{callbackFailures+=1}
            condition.broadcast();condition.unlock()
        }
    }
    func stats()->(occupied:Int,callbacks:Int,failures:Int){
        condition.lock();defer{condition.unlock()};return (ledger.occupied,callbacks,callbackFailures)
    }
    func waitAll(timeout:Double=30)->Bool{
        let end=Date().addingTimeInterval(timeout)
        condition.lock();defer{condition.unlock()}
        while ledger.occupied>0{if !condition.wait(until:end){return ledger.occupied==0}}
        return callbackFailures==0
    }
}

@MainActor private final class MarkerOwner {
    private let opaque,transparent:MTLRenderPipelineState
    private let noDepth,writeDepth,readDepth:MTLDepthStencilState
    init(_ d:MTLDevice,_ l:MTLLibrary,_ format:MTLPixelFormat)throws{
        func pipeline(_ blend:Bool)throws->MTLRenderPipelineState{
            let p=MTLRenderPipelineDescriptor()
            p.vertexFunction=l.makeFunction(name:"shoalControlVertex");p.fragmentFunction=l.makeFunction(name:"shoalControlFragment")
            p.colorAttachments[0].pixelFormat=format;p.depthAttachmentPixelFormat = .depth32Float
            let a=p.colorAttachments[0]!
            a.isBlendingEnabled=blend
            if blend{a.rgbBlendOperation = .add;a.alphaBlendOperation = .add;a.sourceRGBBlendFactor = .sourceAlpha;a.destinationRGBBlendFactor = .oneMinusSourceAlpha;a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha}
            return try d.makeRenderPipelineState(descriptor:p)
        }
        func depth(_ compare:MTLCompareFunction,_ write:Bool)throws->MTLDepthStencilState{
            let q=MTLDepthStencilDescriptor();q.depthCompareFunction=compare;q.isDepthWriteEnabled=write
            return try nonnil(d.makeDepthStencilState(descriptor:q),"actual marker depth")
        }
        opaque=try pipeline(false);transparent=try pipeline(true)
        noDepth=try depth(.always,false);writeDepth=try depth(.lessEqual,true);readDepth=try depth(.lessEqual,false)
    }
    func draw(_ e:MTLRenderCommandEncoder,_ s:ShoalCapsule.Sample,strip:Bool,ink:SIMD4<Float>,z:Float,write:Bool?,blend:Bool){
        e.setRenderPipelineState(blend ? transparent:opaque)
        e.setDepthStencilState(write.map{$0 ? writeDepth:readDepth} ?? noDepth)
        e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setScissorRect(.init(x:strip ? s.marker.left:0,y:0,width:strip ? s.marker.width:s.width,height:s.height))
        var c=ink,info=SIMD4<Float>(z,0,0,0)
        e.setVertexBytes(&info,length:16,index:0);e.setFragmentBytes(&c,length:16,index:0)
        e.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
        e.setScissorRect(.init(x:0,y:0,width:s.width,height:s.height))
    }
}
/// Same source layout and actual original frozen shader; linear8 variant
/// changes ONLY the diagnostic attachment format. Wrong-depth marker
/// negative changes ONLY depth-write state. No additional render pass.
@MainActor private final class ShoalMetalOwner {
    private let d:MTLDevice,geometry:MTLBuffer,srgb,linear:MTLRenderPipelineState
    private let depth,wrongDepth:MTLDepthStencilState
    let ring:GPUInstanceRing
    init(_ d:MTLDevice,_ library:MTLLibrary,_ pack:CityReefShoalPack)throws{
        self.d=d;ring=try GPUInstanceRing(d)
        let g=try nonnil(d.makeBuffer(length:CityReefShoalMetalLayout.geometryBytes,options:.storageModeShared),"one immutable original shoal geometry")
        pack.vertices.withUnsafeBytes{q in g.contents().advanced(by:CityReefShoalMetalLayout.vertexOffset).copyMemory(from:q.baseAddress!,byteCount:q.count)}
        pack.indices.withUnsafeBytes{q in g.contents().advanced(by:CityReefShoalMetalLayout.indexOffset).copyMemory(from:q.baseAddress!,byteCount:q.count)}
        geometry=g
        g.label="Original shoal 42 vertices/126 original UInt16 elements"
        let p=try CityReefShoalMetalLayout.descriptor(library:library,sampleCount:1)
        srgb=try d.makeRenderPipelineState(descriptor:p)
        let lp=try CityReefShoalMetalLayout.descriptor(library:library,sampleCount:1);lp.colorAttachments[0].pixelFormat = .rgba8Unorm
        linear=try d.makeRenderPipelineState(descriptor:lp)
        depth=try nonnil(d.makeDepthStencilState(descriptor:CityReefShoalMetalLayout.depthDescriptor()),"source depth LE write true")
        let dd=CityReefShoalMetalLayout.depthDescriptor();dd.isDepthWriteEnabled=false
        wrongDepth=try nonnil(d.makeDepthStencilState(descriptor:dd),"test-only source depth no-write negative")
    }
    func draw(_ e:MTLRenderCommandEncoder,plan:RecordedShoalPlan,lease:ShoalProbeRingLedger.Lease,format:String,wrong:Bool,prefix:Bool)throws->(Int,Int){
        guard e.device===d,var u=plan.uniform,let off=ring.encode(lease),lease.count==plan.sample.count else{throw ShoalProbeError.message("actual source instance lease denied")}
        e.setRenderPipelineState(format=="srgb" ? srgb:linear)
        e.setDepthStencilState(wrong ? wrongDepth:depth)
        e.setCullMode(.none);e.setDepthBias(0,slopeScale:0,clamp:0)
        e.setVertexBuffer(geometry,offset:CityReefShoalMetalLayout.vertexOffset,index:CityReefShoalMetalLayout.geometryBufferIndex)
        e.setVertexBytes(&u,length:CityReefShoalUniform.byteCount,index:CityReefShoalMetalLayout.uniformBufferIndex)
        e.setVertexBuffer(ring.buffer,offset:off,index:CityReefShoalMetalLayout.matrixBufferIndex)
        let count=prefix ? min(64,lease.count):lease.count
        // ONE original draw, original slot IDs 0...count-1. Prefix64 is
        // an explicitly named negative only on the synthetic high frame.
        e.drawIndexedPrimitives(type:.triangle,indexCount:CityReefShoalPack.indexCount,indexType:.uint16,indexBuffer:geometry,indexBufferOffset:CityReefShoalMetalLayout.indexOffset,instanceCount:count)
        return (count,off)
    }
}
@MainActor private final class Capture {
    let sample:ShoalCapsule.Sample,format,mode:String
    let command:MTLCommandBuffer,color,depth:MTLTexture,colorRead,depthRead:MTLBuffer
    let echo:MTLBuffer?,lease:ShoalProbeRingLedger.Lease?,uploaded:Data
    let draws,instances,pitch:Int
    let gated:Bool
    init(d:MTLDevice,queue:MTLCommandQueue,owner:ShoalMetalOwner,marker:MarkerOwner,plan:RecordedShoalPlan,format:String,mode:String,gate:MTLSharedEvent?=nil)throws{
        sample=plan.sample;self.format=format;self.mode=mode;gated=gate != nil
        let w=plan.sample.width,h=plan.sample.height,pitch=((w*4+255)/256)*256
        self.pitch=pitch
        func texture(_ format:MTLPixelFormat)throws->MTLTexture{
            let x=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false)
            x.storageMode = .private;x.usage = .renderTarget
            return try nonnil(d.makeTexture(descriptor:x),"actual offscreen source target")
        }
        color=try texture(format=="srgb" ? .bgra8Unorm_srgb:.rgba8Unorm);depth=try texture(.depth32Float)
        colorRead=try nonnil(d.makeBuffer(length:pitch*h,options:.storageModeShared),"actual RGBA readback")
        depthRead=try nonnil(d.makeBuffer(length:pitch*h,options:.storageModeShared),"actual depth readback")
        let cmd=try nonnil(queue.makeCommandBuffer(),"actual Metal command buffer");command=cmd
        if let gate{cmd.encodeWaitForEvent(gate,value:1)}
        let willDraw=mode != "markerOnly" && plan.sample.count>0
        let data=willDraw ? (mode=="sourceOriginal" ? plan.sample.originalMatrix:plan.nativeRows):Data()
        uploaded=data
        let l:ShoalProbeRingLedger.Lease?
        if willDraw{l=try nonnil(owner.ring.reserve(data,count:plan.sample.count),"actual ring reserve full source prefix")}
        else{l=nil}
        lease=l
        echo=willDraw ? try nonnil(d.makeBuffer(length:data.count,options:.storageModeShared),"actual GPU echo full instance bytes"):nil
        let desc=MTLRenderPassDescriptor()
        desc.colorAttachments[0].texture=color;desc.colorAttachments[0].loadAction = .clear;desc.colorAttachments[0].clearColor = .init(red:0,green:0,blue:0,alpha:0);desc.colorAttachments[0].storeAction = .store
        desc.depthAttachment.texture=depth;desc.depthAttachment.loadAction = .clear;desc.depthAttachment.clearDepth=1;desc.depthAttachment.storeAction = .store
        let e=try nonnil(cmd.makeRenderCommandEncoder(descriptor:desc),"one actual shared source render pass")
        e.setViewport(.init(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1))
        e.setScissorRect(.init(x:0,y:0,width:w,height:h))
        marker.draw(e,plan.sample,strip:false,ink:.init(0.018,0.038,0.075,0.4),z:1,write:nil,blend:false)
        let ordered=["ordered","wrongDepth","markerOnly"].contains(mode)
        if ordered{marker.draw(e,plan.sample,strip:true,ink:.init(0.15,0.42,0.18,1),z:plan.sample.marker.nearDepth,write:true,blend:false)}
        var drawN=0,offset=0
        if let l {
            do{(drawN,offset)=try owner.draw(e,plan:plan,lease:l,format:format,wrong:mode=="wrongDepth",prefix:mode=="prefix64")}
            catch{e.endEncoding();throw error}
        }
        if ordered{marker.draw(e,plan.sample,strip:false,ink:.init(0.52,0.11,0.07,0.37),z:plan.sample.marker.farDepth,write:false,blend:true)}
        e.endEncoding()
        draws=willDraw ? 1:0;instances=drawN
        let blit=try nonnil(cmd.makeBlitCommandEncoder(),"actual readback diagnostic blit")
        for (t,b) in [(color,colorRead),(depth,depthRead)]{
            blit.copy(from:t,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:w,height:h,depth:1),to:b,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:pitch*h)
        }
        if let echo{blit.copy(from:owner.ring.buffer,sourceOffset:offset,to:echo,destinationOffset:0,size:data.count)}
        blit.endEncoding()
        if let l{try owner.ring.submit(l,command:cmd)}
    }
    func finish(root:URL)throws->[String:Any]{
        command.waitUntilCompleted()
        try need(command.status == .completed,"actual command terminal success")
        let w=sample.width,h=sample.height
        func data(_ buffer:MTLBuffer)->Data{
            var b=Data();b.reserveCapacity(w*h*4)
            for y in 0..<h{b.append(buffer.contents().advanced(by:y*pitch).assumingMemoryBound(to:UInt8.self),count:w*4)}
            return b
        }
        var c=data(colorRead);let z=data(depthRead);try need(c.count==w*h*4&&z.count==c.count,"actual color/depth readback byte size")
        if format=="srgb"{c.withUnsafeMutableBytes{(r:UnsafeMutableRawBufferPointer) in for i in stride(from:0,to:r.count,by:4){let b=r[i];r[i]=r[i+2];r[i+2]=b}}}
        let echoBytes=echo.map{Data(bytes:$0.contents(),count:uploaded.count)} ?? Data()
        try need(echoBytes==uploaded,"actual GPU blit proves entire original active instance prefix, including tail")
        var covered=0,near=0
        try z.withUnsafeBytes{q in
            for i in stride(from:0,to:q.count,by:4){
                let v=Float(bitPattern:UInt32(littleEndian:q.loadUnaligned(fromByteOffset:i,as:UInt32.self)))
                try need(v.isFinite&&(0...1).contains(v),"actual finite depth readback")
                if v<1{covered+=1};if v==0.5{near+=1}
            }
        }
        let folder=root.appendingPathComponent(sample.key,isDirectory:true)
        if !FileManager.default.fileExists(atPath:folder.path){try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:false)}
        let cn=format+"-"+mode+".rgba",dn=format+"-"+mode+".depth",en=format+"-"+mode+".matrix"
        try c.write(to:folder.appendingPathComponent(cn));try z.write(to:folder.appendingPathComponent(dn))
        if draws>0{try echoBytes.write(to:folder.appendingPathComponent(en))}
        let gpuMs=(command.gpuEndTime-command.gpuStartTime)*1000
        return ["key":sample.key,"sourceIndex":sample.sourceIndex,"real":sample.real,"control":sample.control,"fmt":format,"mode":mode,"draws":draws,"drawnInstances":instances,
                "uploadedBytes":uploaded.count,"matrixEchoBytes":echoBytes.count,"matrixEchoSHA":CityArchiveDigest.hex(echoBytes),"matrixFile":draws>0 ? en:"",
                "sourceCount":sample.count,"depthPixels":covered,"nearPixels":near,"colorSHA":CityArchiveDigest.hex(c),"depthSHA":CityArchiveDigest.hex(z),"colorFile":cn,"depthFile":dn,
                "slot":lease?.slot as Any? ?? NSNull(),"generation":lease?.generationID as Any? ?? NSNull(),"gated":gated,"gpuMs":gpuMs.isFinite&&gpuMs>=0 ? gpuMs as Any:NSNull()]
    }
}
@main @MainActor enum AppleShoalProbe {
    static func main()throws{
        let a=CommandLine.arguments;try need(a.count==6,"compact, original asset, source metallib, markers metallib, new output")
        let cap=try ShoalCapsule.decode(Data(contentsOf:URL(fileURLWithPath:a[1]))),pack=try CityReefShoalPack.original(Data(contentsOf:URL(fileURLWithPath:a[2]))),plans=try RecordedShoalPlan.prepare(cap,pack)
        let pureDenials=try ShoalProbeLedgerChecks.run()
        let d=try nonnil(MTLCreateSystemDefaultDevice(),"actual Apple Metal device"),queue=try nonnil(d.makeCommandQueue(),"actual Metal command queue")
        let lib=try d.makeLibrary(URL:URL(fileURLWithPath:a[3])),markers=try d.makeLibrary(URL:URL(fileURLWithPath:a[4]))
        let root=URL(fileURLWithPath:a[5],isDirectory:true);try FileManager.default.createDirectory(at:root,withIntermediateDirectories:false)
        let before=d.currentAllocatedSize
        let owner=try ShoalMetalOwner(d,lib,pack),sMarker=try MarkerOwner(d,markers,.bgra8Unorm_srgb),lMarker=try MarkerOwner(d,markers,.rgba8Unorm)
        let after=d.currentAllocatedSize
        var rows=[[String:Any]](),seen=Set<String>(),gpuRingDenials=0,staleReuse=false
        let nativeSources:[[String:Any]]=plans.map{p in ["key":p.sample.key,"nativeSHA":CityArchiveDigest.hex(p.nativeRows),"sourceSHA":CityArchiveDigest.hex(p.sample.originalMatrix),"uniformSHA":CityArchiveDigest.hex(p.nativeUniformBytes),"exactMatrixWords":p.exactMatrixWords,"cancellationWords":p.nearZeroWords,"maxCancellationResidual":p.nearZeroResidual]}
        // Preserve native CPU inputs before the first GPU command; partial
        // raw artifacts and incremental receipts retained if a later check fails.
        try JSONSerialization.data(withJSONObject:nativeSources,options:[.sortedKeys]).write(to:root.appendingPathComponent("native-source-witness.json"),options:.atomic)
        func key(_ p:RecordedShoalPlan,_ fmt:String,_ mode:String)->String{p.sample.key+":"+fmt+":"+mode}
        func record(_ f:Capture)throws{
            let r=try f.finish(root:root);rows.append(r)
            try JSONSerialization.data(withJSONObject:["compactSHA":ShoalCapsule.sha,"actualAppleMetal":true,"partial":true,"nativeSources":nativeSources,"records":rows],options:[.sortedKeys]).write(to:root.appendingPathComponent("metal-partial-receipt.json"),options:.atomic)
            print("SHOAL_APPLE_CAPTURE \(f.sample.key) \(f.format) \(f.mode) draws=\(f.draws) instances=\(f.instances) bytes=\(f.uploaded.count) depthPixels=\(r["depthPixels"]!)")
        }
        func plan(_ i:Int)throws->RecordedShoalPlan{try nonnil(plans.first{$0.sample.sourceIndex==i},"selected gated source sample")}
        let wave=try [57,58,136].map{try plan($0)}
        let event=try nonnil(d.makeSharedEvent(),"actual shared-event controlled GPU completion")
        event.signaledValue=0
        var gated=[Capture]()
        // Deterministic three submitted actual source buffers wait behind
        // one real unsignaled GPU event. Test ring is full IN FLIGHT, not
        // merely allocated on the CPU or after waitUntilCompleted.
        defer{if event.signaledValue<1{event.signaledValue=1}}
        for p in wave{
            let f=try Capture(d:d,queue:queue,owner:owner,marker:sMarker,plan:p,format:"srgb",mode:"baseA",gate:event)
            f.command.commit();gated.append(f);seen.insert(key(p,"srgb","baseA"))
        }
        try need(gated.count==3&&gated.allSatisfy{$0.command.status != .completed && $0.command.status != .error}&&owner.ring.stats().occupied==3,"three actual blocked submitted source slots")
        try need(Set(gated.compactMap{$0.lease?.slot}).count==3&&event.signaledValue==0,"distinct real in-flight ring slots")
        try need(owner.ring.reserve(Data(count:64),count:1)==nil,"actual in-flight overflow refused");gpuRingDenials+=1
        for f in gated{
            let l=try nonnil(f.lease,"actual gated source lease")
            try need(owner.ring.encode(l)==nil && !owner.ring.cancelUnused(l),"actual submitted lease denied re-encode/cancel");gpuRingDenials+=2
        }
        try need(owner.ring.stats().callbacks==0&&owner.ring.stats().occupied==3,"no actual completion before event signal")
        event.signaledValue=1
        for f in gated{try record(f)}
        try need(owner.ring.waitAll()&&owner.ring.stats().callbacks==3&&owner.ring.stats().occupied==0,"only actual terminal completion released ring slots")
        let old=try nonnil(gated.first?.lease,"old actual submitted generation")
        // The next actual draw cycles into slot0 after all three true
        // terminal GPU completions; reject the old generation even now.
        let first=try plan(57),reused=try Capture(d:d,queue:queue,owner:owner,marker:sMarker,plan:first,format:"srgb",mode:"baseB")
        let fresh=try nonnil(reused.lease,"new actual source generation")
        try need(fresh.slot==old.slot&&fresh.generationID != old.generationID&&owner.ring.encode(old)==nil && !owner.ring.cancelUnused(old),"stale actual slot generation denied after reuse")
        gpuRingDenials+=2;staleReuse=true
        reused.command.commit();try record(reused)
        try need(owner.ring.waitAll(),"actual reused command terminal release")
        seen.insert(key(first,"srgb","baseB"));gated.removeAll()
        // Actual native sRGB quality controls and diagnostic same-format
        // linear8 cross-API counterpart; sourceOriginal uses exact original
        // authored matrix bytes, separate from native source selection.
        for p in plans{
            for fmt in ["srgb","linear"]{
                let modes=fmt=="srgb" ? ["baseA","baseB","ordered","wrongDepth","markerOnly","sourceOriginal"]+(p.sample.expectTail ? ["prefix64"]:[]):["baseA","baseB","sourceOriginal"]
                for mode in modes where !seen.contains(key(p,fmt,mode)){
                    let f=try Capture(d:d,queue:queue,owner:owner,marker:fmt=="srgb" ? sMarker:lMarker,plan:p,format:fmt,mode:mode)
                    f.command.commit();try record(f);try need(owner.ring.waitAll(),"actual command completion-owned release")
                    seen.insert(key(p,fmt,mode))
                }
            }
        }
        let stats=owner.ring.stats()
        try need(rows.count==73&&seen.count==rows.count&&stats.occupied==0&&stats.failures==0&&staleReuse&&gpuRingDenials==9,"complete same-API actual source/ring controls")
        let receipt:[String:Any]=["compactSHA":ShoalCapsule.sha,"sourceCommit":"0758bfa","actualAppleMetal":true,"actualOffscreen":true,"physicalDevice":false,"actualStageRenderAuthority":false,"productQualified":false,
          "device":d.name,"nativeTarget":"bgra8Unorm_srgb","diagnosticTarget":"rgba8Unorm","depthTarget":"depth32Float","beforeOwnersBytes":before,"afterOwnersBytes":after,"harnessAllocationNotProductMemory":true,
          "ringSlots":ShoalProbeRingLedger.slots,"ringBytes":owner.ring.buffer.length,"actualCompletionCallbacks":stats.callbacks,"actualCallbackFailures":stats.failures,"gatedCommands":3,"actualGPURingDenials":gpuRingDenials,"pureLedgerDenials":pureDenials,"sameSlotFreshGeneration":staleReuse,
          "nativeSources":nativeSources,"records":rows]
        try JSONSerialization.data(withJSONObject:receipt,options:[.sortedKeys]).write(to:root.appendingPathComponent("metal-receipt.json"))
        print("SHOAL_APPLE_COMPLETE captures=\(rows.count) actualAppleMetal=true actualDisplayed=false actualInFlightRing=true physicalDevice=false productQualified=false")
    }
}
