#if canImport(Metal) && canImport(CryptoKit) && HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE
import Foundation
import Metal
import simd

/// Actual Mac Metal same-pass regression using the exact installed native
/// stock packet, genuine accessory kits and original Canvas alpha atlas.
/// This is offscreen evidence, never a drawable or Stage save receipt.
@main struct OriginalPlateMetalChecks {
    enum Failure:Error {case gpu,visibility,unexpectedChange}
    struct Image:Equatable {let color,depth:Data}
    @MainActor static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true),fleet=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true),linked=URL(fileURLWithPath:CommandLine.arguments[3])
        let manifest=try Data(contentsOf:root.appendingPathComponent("catalog.json"));precondition(ZxcMaterialResource.sha256(manifest)=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81")
        let folder=root.appendingPathComponent("vehicles/zxc-mobile")
        let mesh=try ZxcMaterialResource.load(baseURL:folder.appendingPathComponent("geometry.json"),sidecarURL:folder.appendingPathComponent("materials.json"),revision:ZxcMaterialResource.sourceRevision,vehicleID:31)
        guard let d=MTLCreateSystemDefaultDevice(),let q=d.makeCommandQueue() else{throw Failure.gpu}
        let product=try d.makeLibrary(URL:linked)
        let expected=Set(["zxcAdvancedOpaqueVertex","zxcAdvancedOpaqueFragment","zxcAdvancedOpticalVertex","zxcAdvancedOpticalFragment","zxcOriginalStripeVertex","zxcOriginalStripeFragment","zxcOriginalPlateVertex","zxcOriginalPlateFragment"])
        precondition(Set(product.functionNames)==expected,"wrong combined Player.metal entry inventory")
        func pipeline(_ vertex:String,_ fragment:String)throws->MTLRenderPipelineState {
            let p=MTLRenderPipelineDescriptor();guard let vs=product.makeFunction(name:vertex),let fs=product.makeFunction(name:fragment)else{throw Failure.gpu}
            p.vertexFunction=vs;p.fragmentFunction=fs;p.rasterSampleCount=1;p.depthAttachmentPixelFormat = .depth32Float;p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
            return try d.makeRenderPipelineState(descriptor:p)
        }
        let stockPipe=try pipeline("zxcAdvancedOpaqueVertex","zxcAdvancedOpaqueFragment"),stripePipe=try pipeline("zxcOriginalStripeVertex","zxcOriginalStripeFragment")
        let dp=MTLDepthStencilDescriptor();dp.depthCompareFunction = .lessEqual;dp.isDepthWriteEnabled=true
        guard let ds=d.makeDepthStencilState(descriptor:dp)else{throw Failure.gpu}
        func buffer<T>(_ items:[T])throws->MTLBuffer {try items.withUnsafeBufferPointer{p in guard let pointer=p.baseAddress,let b=d.makeBuffer(bytes:pointer,length:p.count*MemoryLayout<T>.stride,options:.storageModeShared)else{throw Failure.gpu};return b}}
        let v=try buffer(mesh.opaqueVertices),i=try buffer(mesh.opaqueIndices)
        let plate=try OriginalZxcPlateMetal(device:d,library:product,sourceVertices:v,sourceIndices:i,atlasRoot:fleet)
        let otherPlate=try OriginalZxcPlateMetal(device:d,library:product,sourceVertices:v,sourceIndices:i,atlasRoot:fleet)
        let stock=try NativeVehicleFinish.stock(vehicleID:31),accessories=try ZxcAccessoryKitStore(manifest:manifest,root:root,device:d,library:product,color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1,renderMode:.boundOpaqueOnly)
        // Uncommitted atlas is not a successful upload. A later real command
        // must independently encode it; actual same-command reuse is exact.
        guard let discard=q.makeCommandBuffer()else{throw Failure.gpu}
        let abandoned=try plate.sharedAtlas(command:discard)
        let sameDiscard=try plate.sharedAtlas(command:discard);precondition(sameDiscard===abandoned)
        let w=512,h=256,n=w*h*4
        func target(_ f:MTLPixelFormat)throws->MTLTexture{let p=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:f,width:w,height:h,mipmapped:false);p.storageMode = .private;p.usage = .renderTarget;guard let t=d.makeTexture(descriptor:p)else{throw Failure.gpu};return t}
        let rgb=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
        guard let cr=d.makeBuffer(length:n,options:.storageModeShared),let zr=d.makeBuffer(length:n,options:.storageModeShared)else{throw Failure.gpu}
        // Direct actual orthographic rear inspection of the original
        // geometry, with authentic body/backing still depth-tested.
        let clip=simd_float4x4(columns:(SIMD4(2.5,0,0,0),SIMD4(0,5.5,0,0),SIMD4(0,0,-0.2,0),SIMD4(0,-0.699*5.5,0,1)))
        let allowedX=(w/2-127)...(w/2+127),allowedY=(h/2-40)...(h/2+40)
        var frames=0,changedTotal=0,depthChanged=0,cache:LegacyFleetPlateTexture?
        func frame(_ look:ZxcAppearanceSelectionOwner.Snapshot,label:String?)throws->Image {
            let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=rgb;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0)
            pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .store;pass.depthAttachment.clearDepth=1
            guard let c=q.makeCommandBuffer()else{throw Failure.gpu}
            let plan:OriginalZxcPlateMetal.Prepared?
            if let label{
                do{_ = try plate.prepare(label:"not-canonical",command:c);fatalError("noncanonical plate accepted")}catch{}
                plan=try plate.prepare(label:label,command:c);let actual=try plate.sharedAtlas(command:c);precondition(actual !== abandoned)
                if let cache {precondition(cache===actual)}else{cache=actual}
            }else{plan=nil}
            guard let e=c.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.gpu}
            let pipeline=look.finish.stripe ? stripePipe:stockPipe
            func bind(){e.setRenderPipelineState(pipeline);e.setDepthStencilState(ds);e.setFrontFacing(.counterClockwise);e.setCullMode(.none);e.setVertexBuffer(v,offset:0,index:0)}
            e.setViewport(.init(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1));bind()
            if look.finish.stripe {var s=try NativeOriginalStripe.sign(look.finish);e.setFragmentBytes(&s,length:4,index:0)}
            let u=ZxcMaterialUniforms(viewProjection:clip,model:matrix_identity_float4x4,eyeBrake:SIMD4(0,0.699,10,0),paint:look.colors.paint,rim:look.colors.rim)
            let afterBody:(()throws->Int)?=plan.map{prepared in { 
                do{_ = try otherPlate.encode(e,prepared:prepared,uniforms:u);fatalError("foreign glyph owner accepted")}catch{}
                let draws=try plate.encode(e,prepared:prepared,uniforms:u);bind();var restored=u;e.setVertexBytes(&restored,length:176,index:1);return draws
            }}
            let calls=try ZxcCityOpaqueKit.encode(e,kit:look.prepared,source:.init(vertices:v,indices:i),bodyUniform:u,wheels:.init(fl:matrix_identity_float4x4,fr:matrix_identity_float4x4,rl:matrix_identity_float4x4,rr:matrix_identity_float4x4),afterBody:afterBody)
            precondition(calls==ZxcCityOpaqueKit.expectedDraws(look.prepared)+(plan==nil ? 0:1))
            e.endEncoding();guard let b=c.makeBlitCommandEncoder()else{throw Failure.gpu}
            for (texture,back) in [(rgb,cr),(depth,zr)]{b.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),sourceSize:.init(width:w,height:h,depth:1),to:back,destinationOffset:0,destinationBytesPerRow:w*4,destinationBytesPerImage:n);};b.endEncoding();c.commit();c.waitUntilCompleted();guard c.status == .completed else{throw Failure.gpu};frames+=1;return .init(color:Data(bytes:cr.contents(),count:n),depth:Data(bytes:zr.contents(),count:n))
        }
        func compare(_ a:Image,_ b:Image)throws ->Int {
            var changed=0
            for k in stride(from:0,to:n,by:4) {
                let rgbChange=a.color[k..<k+4] != b.color[k..<k+4],zChange=a.depth[k..<k+4] != b.depth[k..<k+4]
                if rgbChange || zChange {let p=k/4;guard allowedX.contains(p%w),allowedY.contains(p/w)else{throw Failure.unexpectedChange}}
                if rgbChange{changed+=1};if zChange{depthChanged+=1}
            }
            guard changed>30 else{throw Failure.visibility};changedTotal+=changed;return changed
        }
        let fitted=NativeBodyKitCode.stock.fitting(1,at:.front).fitting(1,at:.rear)
        for kit in [NativeBodyKitCode.stock,fitted] {
            for finish in [stock,try stock.custom(0x222033).togglingStripe()]{
                let desc=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:kit),owner=try ZxcAppearanceSelectionOwner(store:accessories,initial:desc,projectedPixels:512,finish:finish,allowOriginalStripe:true,allowOriginalPlate:true)
                guard let off=owner.capture()else{throw Failure.gpu}
                let before=(accessories.cachedCount,accessories.cachedBytes),a=try frame(off,label:nil),baseline=try frame(off,label:nil);precondition(a==baseline)
                let blank=try frame(off,label:""),defaultText=try frame(off,label:"HIGHWAY");precondition(blank==defaultText)
                _=try compare(a,blank)
                for label in ["ABC1234","ZXC★","АБ77Я♥","A","ABCDEFGH"] {
                    let ticket=try owner.request(desc,store:accessories,originalPlateLabel:label)
                    guard let next=try owner.prepare(ticket,projectedPixels:512),let actual=try owner.commit(next)else{throw Failure.gpu}
                    precondition(owner.accepts(actual) && !owner.accepts(off) && actual.originalPlateLabel==label && actual.finish==finish && (accessories.cachedCount,accessories.cachedBytes)==before)
                    let b=try frame(actual,label:actual.originalPlateLabel),repeatB=try frame(actual,label:actual.originalPlateLabel)
                    precondition(b==repeatB);_=try compare(blank,b)
                    // Same width/length changes glyph ink, never source depth.
                    if label=="ABC1234" {precondition(blank.depth==b.depth)}
                }
                try owner.retire()
            }
        }
        print("ORIGINAL_PLATE_ACTUAL_METAL_PASS frames=\(frames) stockAndAuthenticKit=true stripeAndPlain=true changedPixels=\(changedTotal) depthChangedWithinPlate=\(depthChanged) outsideGlyphBoundsExact=true defaultExact=true repeatsExact=true foreignOwnerRefused=true oneAuthenticatedAtlas=true actualDrawable=false")
    }
}
#endif
