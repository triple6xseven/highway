#if canImport(Metal) && canImport(CryptoKit)
import Foundation
import Metal
import simd

/// Actual Mac Metal image/depth regression with the exact installed native
/// ZXC mesh and one genuine accessory kit. No physical drawable or Stage
/// receipt. Product continues to use its original opaque PSO when stripe off.
@main struct OriginalStripeMetalChecks {
    enum Failure:Error {case gpu,visibility,unexpectedChange}
    struct Image:Equatable {let color,depth:Data}
    @MainActor static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true),linked=URL(fileURLWithPath:CommandLine.arguments[2]),candidate=URL(fileURLWithPath:CommandLine.arguments[3])
        let manifest=try Data(contentsOf:root.appendingPathComponent("catalog.json"));precondition(ZxcMaterialResource.sha256(manifest)=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81")
        let folder=root.appendingPathComponent("vehicles/zxc-mobile")
        let mesh=try ZxcMaterialResource.load(baseURL:folder.appendingPathComponent("geometry.json"),sidecarURL:folder.appendingPathComponent("materials.json"),revision:ZxcMaterialResource.sourceRevision,vehicleID:31)
        guard let d=MTLCreateSystemDefaultDevice(),let q=d.makeCommandQueue() else{throw Failure.gpu}
        let cfg=MTLCompileOptions();cfg.fastMathEnabled=false
        let product=try d.makeLibrary(URL:linked)
        let expected=Set(["zxcAdvancedOpaqueVertex","zxcAdvancedOpaqueFragment","zxcAdvancedOpticalVertex","zxcAdvancedOpticalFragment","zxcOriginalStripeVertex","zxcOriginalStripeFragment"])
        precondition(Set(product.functionNames)==expected,"wrong combined Player.metal entry inventory")
        let src=try String(contentsOf:candidate,encoding:.utf8)
        let maskLibrary=try d.makeLibrary(source:src+"\nfragment float4 originalStripeEvidenceMask(ZxcOpaqueOut in [[stage_in]]){return float4(in.panel.y>.26f && in.coat.a>=0.f ? 1.f:0.f,0.f,0.f,1.f);}\n",options:cfg)
        func pipeline(_ lib:MTLLibrary,_ v:String,_ f:String,optics:Bool=false)throws->MTLRenderPipelineState {
            let p=MTLRenderPipelineDescriptor();guard let vs=lib.makeFunction(name:v),let fs=lib.makeFunction(name:f)else{throw Failure.gpu};p.vertexFunction=vs;p.fragmentFunction=fs;p.rasterSampleCount=1;p.depthAttachmentPixelFormat = .depth32Float
            let a=p.colorAttachments[0]!;a.pixelFormat = .bgra8Unorm_srgb;a.isBlendingEnabled=optics
            if optics{a.rgbBlendOperation = .add;a.alphaBlendOperation = .add;a.sourceRGBBlendFactor = .one;a.destinationRGBBlendFactor = .oneMinusSourceAlpha;a.sourceAlphaBlendFactor = .one;a.destinationAlphaBlendFactor = .oneMinusSourceAlpha}
            return try d.makeRenderPipelineState(descriptor:p)
        }
        let pOld=try pipeline(product,"zxcAdvancedOpaqueVertex","zxcAdvancedOpaqueFragment"),pStripe=try pipeline(product,"zxcOriginalStripeVertex","zxcOriginalStripeFragment"),pMask=try pipeline(maskLibrary,"zxcOriginalStripeVertex","originalStripeEvidenceMask"),pOptic=try pipeline(product,"zxcAdvancedOpticalVertex","zxcAdvancedOpticalFragment",optics:true)
        func stencil(_ write:Bool)throws->MTLDepthStencilState {let p=MTLDepthStencilDescriptor();p.depthCompareFunction = .lessEqual;p.isDepthWriteEnabled=write;guard let x=d.makeDepthStencilState(descriptor:p)else{throw Failure.gpu};return x}
        let dw=try stencil(true),dr=try stencil(false)
        func buffer<T>(_ items:[T])throws->MTLBuffer {try items.withUnsafeBufferPointer{p in guard let pointer=p.baseAddress,let b=d.makeBuffer(bytes:pointer,length:p.count*MemoryLayout<T>.stride,options:.storageModeShared)else{throw Failure.gpu};return b}}
        let v=try buffer(mesh.opaqueVertices),i=try buffer(mesh.opaqueIndices),ov=try buffer(mesh.opticalVertices)
        // Current City original optical order. Exact same original four
        // source kind runs; no new optic shader or geometry.
        let order=[0..<1968,2736..<3564,1968..<2736,3564..<4392].flatMap{Array(mesh.opticalIndices[$0])},oi=try buffer(order)
        let store=try ZxcAccessoryKitStore(manifest:manifest,root:root,device:d,library:product,color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1,renderMode:.boundOpaqueOnly)
        let w=256,h=192,n=w*h*4
        func target(_ f:MTLPixelFormat)throws->MTLTexture{let p=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:f,width:w,height:h,mipmapped:false);p.storageMode = .private;p.usage = .renderTarget;guard let t=d.makeTexture(descriptor:p)else{throw Failure.gpu};return t}
        let rgb=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
        guard let cr=d.makeBuffer(length:n,options:.storageModeShared),let zr=d.makeBuffer(length:n,options:.storageModeShared)else{throw Failure.gpu}
        let clip=simd_float4x4(columns:(SIMD4(0.32,0,0,0),SIMD4(0,0.61,-0.015,0),SIMD4(0.15,0.16,-0.19,0),SIMD4(0,-0.55,0,1)))
        var frames=0,changedTotal=0,visibleTotal=0
        func frame(_ look:ZxcAppearanceSelectionOwner.Snapshot,pipe:MTLRenderPipelineState,sign:Float=0,optics:Bool=false)throws->Image {
            let p=MTLRenderPassDescriptor();p.colorAttachments[0].texture=rgb;p.colorAttachments[0].loadAction = .clear;p.colorAttachments[0].storeAction = .store;p.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0)
            p.depthAttachment.texture=depth;p.depthAttachment.loadAction = .clear;p.depthAttachment.storeAction = .store;p.depthAttachment.clearDepth=1
            guard let c=q.makeCommandBuffer(),let e=c.makeRenderCommandEncoder(descriptor:p)else{throw Failure.gpu}
            e.setViewport(.init(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1));e.setFrontFacing(.counterClockwise);e.setCullMode(.none);e.setDepthStencilState(dw);e.setRenderPipelineState(pipe)
            var value=sign;e.setFragmentBytes(&value,length:4,index:0)
            var u=ZxcMaterialUniforms(viewProjection:clip,model:matrix_identity_float4x4,eyeBrake:SIMD4(3.1,2.4,8,0),paint:look.colors.paint,rim:look.colors.rim)
            let calls=try ZxcCityOpaqueKit.encode(e,kit:look.prepared,source:.init(vertices:v,indices:i),bodyUniform:u,wheels:.init(fl:matrix_identity_float4x4,fr:matrix_identity_float4x4,rl:matrix_identity_float4x4,rr:matrix_identity_float4x4))
            precondition(calls==ZxcCityOpaqueKit.expectedDraws(look.prepared))
            if optics {e.setRenderPipelineState(pOptic);e.setDepthStencilState(dr);e.setCullMode(.back);e.setVertexBuffer(ov,offset:0,index:0);e.setVertexBytes(&u,length:176,index:1);e.drawIndexedPrimitives(type:.triangle,indexCount:order.count,indexType:.uint32,indexBuffer:oi,indexBufferOffset:0)}
            e.endEncoding();guard let b=c.makeBlitCommandEncoder()else{throw Failure.gpu}
            for (texture,back) in [(rgb,cr),(depth,zr)]{b.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),sourceSize:.init(width:w,height:h,depth:1),to:back,destinationOffset:0,destinationBytesPerRow:w*4,destinationBytesPerImage:n);};b.endEncoding();c.commit();c.waitUntilCompleted();guard c.status == .completed else{throw Failure.gpu};frames+=1;return .init(color:Data(bytes:cr.contents(),count:n),depth:Data(bytes:zr.contents(),count:n))
        }
        let stock=try NativeVehicleFinish.stock(vehicleID:31)
        let fitted=NativeBodyKitCode.stock.fitting(1,at:.front).fitting(1,at:.rear)
        for kit in [NativeBodyKitCode.stock,fitted] {
            let desc=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:kit)
            for finish in [stock,try stock.custom(0x222033)] {
                let owner=try ZxcAppearanceSelectionOwner(store:store,initial:desc,projectedPixels:512,finish:finish,allowOriginalStripe:true)
                guard let off=owner.capture()else{throw Failure.gpu}
                let before=(store.cachedCount,store.cachedBytes),a=try frame(off,pipe:pOld),again=try frame(off,pipe:pOld),control=try frame(off,pipe:pStripe),mask=try frame(off,pipe:pMask)
                precondition(a==again && a==control && a.depth==mask.depth,"stripe sign zero or opaque baseline changed")
                let ticket=try owner.request(desc,store:store,finish:finish.togglingStripe())
                guard let prep=try owner.prepare(ticket,projectedPixels:512),let on=try owner.commit(prep)else{throw Failure.gpu}
                precondition(!owner.accepts(off) && owner.accepts(on) && (store.cachedCount,store.cachedBytes)==before && on.finish.stripe)
                let s=try NativeOriginalStripe.sign(on.finish);precondition(s == -1 || s == 1)
                let b=try frame(on,pipe:pStripe,sign:s),repeatFrame=try frame(on,pipe:pStripe,sign:s)
                precondition(b==repeatFrame && a.depth==b.depth,"stripe changed geometry depth or repeated bytes")
                var changed=0,seen=0
                for k in stride(from:0,to:n,by:4){if a.color[k+3]==255{seen+=1};precondition(a.color[k+3]==b.color[k+3]);if a.color[k..<k+3] != b.color[k..<k+3]{precondition(mask.color[k+2]==255,"stripe changed nonpaint at byte \(k)");changed+=1}}
                guard seen>100,changed>10 else{throw Failure.visibility};visibleTotal+=seen;changedTotal+=changed
                let fullA=try frame(off,pipe:pOld,optics:true),fullB=try frame(on,pipe:pStripe,sign:s,optics:true),fullRepeat=try frame(on,pipe:pStripe,sign:s,optics:true)
                precondition(fullB==fullRepeat && fullA.depth==fullB.depth && fullA.color != fullB.color)
                try owner.retire()
            }
        }
        print("ORIGINAL_STRIPE_ACTUAL_METAL_PASS frames=\(frames) stockAndAuthenticKit=true darkAndLight=true changedPaintPixels=\(changedTotal) visiblePixels=\(visibleTotal) zeroOutsidePaint=true depthExact=true repeatsExact=true baselineSignZeroExact=true geometryCacheUnchanged=true exactPlayerEntryInventory=6 actualDrawable=false")
    }
}
#endif
