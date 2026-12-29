#if canImport(Metal)
import Foundation
import Metal

/// Positive original WebGL vs real Apple Metal leaf draw qualification.
/// No emulator or shader shim, no substituted coverage/masks, no IPA claim.
@MainActor enum AppleSkyRailRasterChecksX43 {
    enum Failure:Error {case device,command,raster,negative,receipt}
    static func run(assets:CityHeliosRailRelicAssets,fixture:SkyRailFixtureX43,pixels:Data,library:URL)throws {
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw Failure.device}
        let gpu=try CitySkyRailMetalX43(device:device,library:device.makeLibrary(URL:library),assets:assets)
        let wrong=try CitySkyRailMetalX43(device:device,library:device.makeLibrary(URL:library.deletingLastPathComponent().appendingPathComponent("SkyRailNegative.metallib")),assets:assets)
        let w=fixture.width,h=fixture.height,pitch=(w*4+255)/256*256,n=w*h*4
        func texture(_ format:MTLPixelFormat)throws->MTLTexture{
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false)
            d.usage=[.renderTarget];d.storageMode = .private
            guard let t=device.makeTexture(descriptor:d)else{throw Failure.device};return t
        }
        let color=try texture(.bgra8Unorm_srgb),depth=try texture(.depth32Float)
        guard let read=device.makeBuffer(length:pitch*h,options:.storageModeShared)else{throw Failure.device}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color
        pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store
        pass.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
        func prepare(_ g:CitySkyRailMetalX43,_ row:SkyRailFixtureX43.Frame,lane:CitySkyRailDrawPlanX43.Lane? = nil)throws->CitySkyRailMetalX43.Prepared{
            try g.prepare(x:row.x,z:row.z,trafficClock:row.trafficClock,reach:row.reach,eye:SIMD3(row.eye[0],row.eye[1],row.eye[2]),glProjection:row.projection,view:row.view,planes:row.planes,material:row.material,width:w,height:h,lane:lane ?? (row.controlIndex == nil ? .stockDryClearReduced : .referenceCameraControl))
        }
        func render(_ g:CitySkyRailMetalX43,_ p:CitySkyRailMetalX43.Prepared,_ row:SkyRailFixtureX43.Frame)throws->Data {
            guard let cmd=queue.makeCommandBuffer()else{throw Failure.command}
            try g.validate(command:cmd,descriptor:pass,prepared:p)
            guard let e=cmd.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.command}
            e.setViewport(MTLViewport(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1))
            let r=try g.encode(e,descriptor:pass,prepared:p)
            guard r.layer=="landmark.skyrail",r.group=="facade",r.rows==row.rail.count,r.drawCalls==(row.rail.count+47)/48,r.indexCount==row.rail.count*1008,r.instanceBytes==row.rail.count*80 else{throw Failure.receipt}
            e.endEncoding()
            guard let blit=cmd.makeBlitCommandEncoder()else{throw Failure.command}
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:w,height:h,depth:1),to:read,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:pitch*h)
            blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
            guard cmd.status == .completed,cmd.error==nil else{throw Failure.command}
            let b=read.contents().assumingMemoryBound(to:UInt8.self);var out=[UInt8](repeating:0,count:n)
            // Explicit BGRA top-left -> RGBA lower-left conversion ONLY.
            for y in 0..<h{for x in 0..<w{let a=(h-1-y)*pitch+4*x,i=(y*w+x)*4;out[i]=b[a+2];out[i+1]=b[a+1];out[i+2]=b[a];out[i+3]=b[a+3]}}
            return Data(out)
        }
        struct Difference {var covered=0,source=0,alpha=0,changed=0,aboveOne=0,maxDelta=0,invalid=0}
        func compare(_ actual:Data,_ expected:Data)->Difference{
            let a=[UInt8](actual),b=[UInt8](expected);var d=Difference()
            for i in stride(from:0,to:n,by:4){
                let s=a[i+3],t=b[i+3]
                if s==255{d.covered+=1};if t==255{d.source+=1}
                if s != t{d.alpha+=1}
                if s != 0 && s != 255{d.invalid+=1}
                if s==0&&(a[i] != 0||a[i+1] != 0||a[i+2] != 0){d.invalid+=1}
                let error=max(abs(Int(a[i])-Int(b[i])),abs(Int(a[i+1])-Int(b[i+1])),abs(Int(a[i+2])-Int(b[i+2])))
                if error>0{d.changed+=1};if error>1{d.aboveOne+=1};d.maxDelta=max(d.maxDelta,error)
            }
            return d
        }
        var previous:CitySkyRailMetalX43.Prepared?,covered=0,alpha=0,large=0,channels=0,invalid=0,neg=0
        for (i,row) in fixture.cases.enumerated(){
            let p=try prepare(gpu,row)
            guard let cmd=queue.makeCommandBuffer()else{throw Failure.command}
            if let last=previous {do {try gpu.validate(command:cmd,descriptor:pass,prepared:last);throw Failure.receipt}catch CitySkyRailDrawErrorX43.stale{}}
            do {try wrong.validate(command:cmd,descriptor:pass,prepared:p);throw Failure.receipt}catch CitySkyRailDrawErrorX43.stale{}
            let bad=MTLRenderPassDescriptor();bad.colorAttachments[0].texture=try texture(.bgra8Unorm);bad.depthAttachment.texture=depth
            do{try gpu.validate(command:cmd,descriptor:bad,prepared:p);throw Failure.receipt}catch CitySkyRailDrawErrorX43.incompatible{}
            let a=try render(gpu,p,row),b=try render(gpu,p,row),expected=pixels.subdata(in:i*n..<(i+1)*n)
            guard a==b,CityArchiveDigest.hex(expected)==row.sha256 else{throw Failure.raster}
            let d=compare(a,expected)
            // Predeclared strict exact alpha/coverage, all RGB channels <=1
            // U8. No boundary erosion, morphology or changing tolerances.
            guard d.source==row.covered else{throw Failure.raster}
            covered+=d.covered;alpha+=d.alpha;large+=d.aboveOne;channels+=d.changed;invalid+=d.invalid
            print("X43_SKYRAIL_REAL_METAL \(row.id) actual=\(d.covered) original=\(d.source) alphaMismatch=\(d.alpha) rgbChanged=\(d.changed) rgb>1=\(d.aboveOne) max=\(d.maxDelta) invalid=\(d.invalid)")
            if row.controlIndex==180{
                let wrongPlan=try prepare(wrong,row),negative=try render(wrong,wrongPlan,row)
                let d2=compare(negative,a);neg=d2.aboveOne
                guard d2.alpha==0,neg>0 else{throw Failure.negative}
                print("X43_METAL_LINEAR_COLOR_NEGATIVE \(neg) pixels >1 against unchanged native shader; original Three mutation \(row.negative) pixels")
            }
            previous=p
        }
        guard let cmd=queue.makeCommandBuffer(),let last=previous else{throw Failure.command}
        do{_=try prepare(gpu,fixture.cases[0],lane:.other);throw Failure.receipt}catch CitySkyRailDrawErrorX43.scope{}
        do{try gpu.validate(command:cmd,descriptor:pass,prepared:last);throw Failure.receipt}catch CitySkyRailDrawErrorX43.stale{}
        let candidate=try prepare(gpu,fixture.cases[0]);gpu.invalidate()
        do{try gpu.validate(command:cmd,descriptor:pass,prepared:candidate);throw Failure.receipt}catch CitySkyRailDrawErrorX43.stale{}
        print("X43_SKYRAIL_GPU_TOTAL device=\(device.name) actual=\(covered) expected=23092 alphaMismatch=\(alpha) changed=\(channels) rgb>1=\(large) invalid=\(invalid), negative=\(neg)")
        guard covered==23092,alpha==0,large==0,invalid==0,neg>0 else{throw Failure.raster}
        print("X43_SKYRAIL_APPLE_GPU 12/12 real Metal leaf raster cases matched original; no composed-frame/iPhone/FPS claim")
    }
}
#endif
