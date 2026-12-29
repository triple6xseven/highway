#if canImport(Metal)
import Foundation
import Metal

/// Positive original WebGL vs actual Apple Metal layer raster. A separate
/// test-only provider signs each sealed original source snapshot; no
/// product session, actual native collection or physical device claim.
@MainActor enum AppleRelicRasterChecksX44 {
    enum Failure:Error {case device,command,raster,negative,receipt}
    static func run(mesh:CityRelicMeshX44,fixture:RelicRasterFixtureX44,pixels:Data,library:URL)throws {
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw Failure.device}
        let gpu=try CityRelicMetalX44(device:device,library:device.makeLibrary(URL:library),mesh:mesh),wrong=try CityRelicMetalX44(device:device,library:device.makeLibrary(URL:library.deletingLastPathComponent().appendingPathComponent("RelicNegative.metallib")),mesh:mesh)
        let source=RelicFixtureReadSourceX44(),authority=CityRelicSessionReadAuthorityX44(source:source)
        let w=fixture.width,h=fixture.height,pitch=(w*4+255)/256*256,n=w*h*4
        func texture(_ format:MTLPixelFormat)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);d.usage=[.renderTarget];d.storageMode = .private
            guard let t=device.makeTexture(descriptor:d)else{throw Failure.device};return t
        }
        let color=try texture(.bgra8Unorm_srgb),depth=try texture(.depth32Float)
        guard let read=device.makeBuffer(length:pitch*h,options:.storageModeShared)else{throw Failure.device}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
        func render(_ g:CityRelicMetalX44,_ p:CityRelicMetalX44.Prepared,_ row:RelicRasterFixtureX44.Frame)throws->Data {
            guard let cmd=queue.makeCommandBuffer()else{throw Failure.command};try g.validate(command:cmd,descriptor:pass,prepared:p)
            guard let e=cmd.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.command}
            e.setViewport(MTLViewport(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1));let r=try g.encode(e,descriptor:pass,prepared:p)
            guard r.layer=="landmark.relics",r.group=="landmark.relics",r.ids==row.relic.ids,r.calls==(row.relic.count+59)/60,r.vertices==row.relic.count*636,r.instanceBytes==row.relic.count*64 else{throw Failure.receipt};e.endEncoding()
            guard let blit=cmd.makeBlitCommandEncoder()else{throw Failure.command}
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:w,height:h,depth:1),to:read,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:pitch*h);blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
            guard cmd.status == .completed,cmd.error==nil else{throw Failure.command}
            let b=read.contents().assumingMemoryBound(to:UInt8.self);var out=[UInt8](repeating:0,count:n)
            for y in 0..<h{for x in 0..<w{let a=(h-1-y)*pitch+4*x,i=(y*w+x)*4;out[i]=b[a+2];out[i+1]=b[a+1];out[i+2]=b[a];out[i+3]=b[a+3]}}
            return Data(out)
        }
        struct Difference {var covered=0,source=0,alpha=0,changed=0,aboveOne=0,maxDelta=0,invalid=0}
        func compare(_ actual:Data,_ expected:Data)->Difference {
            let a=[UInt8](actual),b=[UInt8](expected);var d=Difference()
            for i in stride(from:0,to:n,by:4){let s=a[i+3],t=b[i+3];if s==255{d.covered+=1};if t==255{d.source+=1};if s != t{d.alpha+=1};if s != 0 && s != 255{d.invalid+=1};if s==0&&(a[i] != 0||a[i+1] != 0||a[i+2] != 0){d.invalid+=1};let err=max(abs(Int(a[i])-Int(b[i])),abs(Int(a[i+1])-Int(b[i+1])),abs(Int(a[i+2])-Int(b[i+2])));if err>0{d.changed+=1};if err>1{d.aboveOne+=1};d.maxDelta=max(d.maxDelta,err)}
            return d
        }
        var previous:CityRelicMetalX44.Prepared?,covered=0,alpha=0,large=0,changed=0,invalid=0,negative=0
        for (i,row) in fixture.cases.enumerated(){
            source.current=try row.read(presentation:UInt64(i+1));let signed=try authority.signCurrent(),p=try gpu.prepare(authority:authority,signed:signed)
            guard let cmd=queue.makeCommandBuffer()else{throw Failure.command}
            if let prev=previous {do {try gpu.validate(command:cmd,descriptor:pass,prepared:prev);throw Failure.receipt}catch CityRelicLayerErrorX44.stale{}}
            do{try wrong.validate(command:cmd,descriptor:pass,prepared:p);throw Failure.receipt}catch CityRelicLayerErrorX44.stale{}
            let bad=MTLRenderPassDescriptor();bad.colorAttachments[0].texture=try texture(.bgra8Unorm);bad.depthAttachment.texture=depth
            do{try gpu.validate(command:cmd,descriptor:bad,prepared:p);throw Failure.receipt}catch CityRelicLayerErrorX44.incompatible{}
            let a=try render(gpu,p,row),b=try render(gpu,p,row),expected=pixels.subdata(in:i*n..<(i+1)*n)
            guard a==b,CityArchiveDigest.hex(expected)==row.sha256 else{throw Failure.raster}
            let d=compare(a,expected);guard d.source==row.covered else{throw Failure.raster};covered+=d.covered;alpha+=d.alpha;large+=d.aboveOne;changed+=d.changed;invalid+=d.invalid
            print("X44_RELIC_REAL_METAL \(row.id) actual=\(d.covered) original=\(d.source) alphaMismatch=\(d.alpha) rgbChanged=\(d.changed) rgb>1=\(d.aboveOne) max=\(d.maxDelta) invalid=\(d.invalid)")
            if row.id=="registry/22/animated/0"{
                let other=try wrong.prepare(authority:authority,signed:signed),bad=try render(wrong,other,row),diff=compare(bad,a);negative=diff.aboveOne
                guard diff.alpha==0,negative>0 else{throw Failure.negative};print("X44_RELIC_REAL_COLOR_NEGATIVE \(negative) pixels >1 against actual unchanged native shader; original Three mutation \(row.negative)")
            }
            previous=p
        }
        guard let last=previous,let cmd=queue.makeCommandBuffer(),let prior=source.current else{throw Failure.command}
        source.current=CityRelicSessionReadX44(run:prior.run,continuity:prior.continuity,presentation:prior.presentation,sessionRevision:prior.sessionRevision,huntRevision:prior.huntRevision+1,state:prior.state,view:prior.view)
        do{try gpu.validate(command:cmd,descriptor:pass,prepared:last);throw Failure.receipt}catch CityRelicLayerErrorX44.stale{}
        source.current=prior;do{try gpu.validate(command:cmd,descriptor:pass,prepared:last);throw Failure.receipt}catch CityRelicLayerErrorX44.stale{}
        let next=try authority.signCurrent(),prepared=try gpu.prepare(authority:authority,signed:next);source.current=nil
        do{try gpu.validate(command:cmd,descriptor:pass,prepared:prepared);throw Failure.receipt}catch CityRelicLayerErrorX44.stale{}
        print("X44_RELIC_GPU_TOTAL device=\(device.name) actual=\(covered) expected=6944 alphaMismatch=\(alpha) changed=\(changed) rgb>1=\(large) invalid=\(invalid), negative=\(negative)")
        // Predeclared strict exact alpha and all RGB channels within 1 U8.
        // No erosion, region masks, boundary exclusions or tuned thresholds.
        guard covered==6944,alpha==0,large==0,invalid==0,negative>0 else{throw Failure.raster}
        print("X44_RELIC_APPLE_GPU 18/18 actual Metal leaf cases; no product hunt authority, shared frame or iPhone claim")
    }
}
#endif
