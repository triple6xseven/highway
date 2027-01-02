#if canImport(Metal) && canImport(CryptoKit)
import Foundation
import Metal

/// Actual Mac offscreen for all 32 legacy source bodies; the companion
/// OriginalPlateMetalChecks uses the exact installed ZXC. Same authenticated
/// FleetStockV1 mesh/atlas and exact original combined preview metallib.
@main struct OriginalGaragePlateFleetMetalChecks {
    struct Image:Equatable{let color,depth:Data}
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1]),library=URL(fileURLWithPath:CommandLine.arguments[2])
        let manifest=try FleetStockFiles.read(url:root.appendingPathComponent("plate-manifest.json"),limit:4096),alpha=try FleetStockFiles.read(url:root.appendingPathComponent("plate-alpha.bin"),limit:196608)
        guard let d=MTLCreateSystemDefaultDevice(),let q=d.makeCommandQueue()else{throw FleetStockError.upload}
        let lib=try d.makeLibrary(URL:library)
        precondition(Set(lib.functionNames)==Set(["legacyFleetBodyVS","legacyFleetWheelVS","legacyFleetFS","legacyFleetProbe","fleetLampVS","fleetLampFS"]),"wrong actual original fleet metallib inventory")
        let fleet=try FleetStockMetal(directory:root,device:d),lamps=try FleetStockLampMetal(device:d,library:lib,colorFormat:.bgra8Unorm_srgb,depthFormat:.depth32Float,garageSRGB:true)
        let w=512,h=256,n=w*h*4
        func target(_ f:MTLPixelFormat)throws->MTLTexture{let td=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:f,width:w,height:h,mipmapped:false);td.storageMode = .private;td.usage = .renderTarget;guard let t=d.makeTexture(descriptor:td)else{throw FleetStockError.upload};return t}
        let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
        guard let cr=d.makeBuffer(length:n,options:.storageModeShared),let zr=d.makeBuffer(length:n,options:.storageModeShared)else{throw FleetStockError.upload}
        var materials:LegacyFleetStockMetal?,frames=0,changedTotal=0,depthChanged=0,cars=0
        func clipFor(_ c:FleetStockPrepared<MTLBuffer>)throws->(LegacyFleetMatrix,Float) {
            let hash=c.car.body,a=c.body.geometry.descriptor
            let raw=try FleetStockFiles.read(url:root.appendingPathComponent("meshes/\(hash).bin"),limit:a.byteCount);precondition(FleetStockFiles.sha256(raw)==hash)
            var found:[SIMD3<Float>]=[]
            raw.withUnsafeBytes{(r:UnsafeRawBufferPointer) in
                func word(_ p:Int)->UInt16 {UInt16(r[p])|UInt16(r[p+1])<<8}
                func f(_ p:Int)->Float{Float(bitPattern:UInt32(word(p))|UInt32(word(p+2))<<16)}
                for i in 0..<a.vertexCount{
                    let p=c.body.geometry.vertexOffset+i*28
                    if word(p+26)==0x4400 {found.append(SIMD3(f(p),f(p+4),f(p+8)))}
                }
            }
            precondition(found.count==32)
            let low=found.map(\.y).min()!,high=found.map(\.y).max()!,mid=(low+high)*0.5
            precondition(high>low && found.allSatisfy{abs($0.z-found[0].z)<0.00001})
            // Real per-body authored plate Y, perspective-free rear view.
            // Source X glyph pitch remains ≤0.392m, Y spans ±0.30 NDC.
            let sy:Float=0.60/(high-low)
            let clip=LegacyFleetMatrix(c0:SIMD4(2.5,0,0,0),c1:SIMD4(0,sy,0,0),c2:SIMD4(0,0,-0.2,0),c3:SIMD4(0,-mid*sy,0,1))
            return (clip,mid)
        }
        func draw(_ c:FleetStockPrepared<MTLBuffer>,clip:LegacyFleetMatrix,mid:Float,label:String)throws->Image {
            let look=try OriginalFleetStockAppearance(c.car),glyphs=LegacyFleetPlate(label)
            let optic=try FleetLampMatrix(glClipFromLocal:[clip.c0,clip.c1,clip.c2,clip.c3].flatMap{[$0.x,$0.y,$0.z,$0.w]})
            guard let cmd=q.makeCommandBuffer()else{throw FleetStockError.upload}
            if materials==nil {let atlas=try LegacyFleetPlateTexture(device:d,command:cmd,manifest:manifest,alpha:alpha,expectedSHA256:"9fd6730e471d57e1214363f6e20cde18e1f672ccc716ddc43c8497589a90c4f2");materials=try LegacyFleetStockMetal(device:d,library:lib,atlas:atlas,color:.bgra8Unorm_srgb,depthFormat:.depth32Float,garageSRGB:true)}
            guard let materials else{throw FleetStockError.upload}
            let p=MTLRenderPassDescriptor();p.colorAttachments[0].texture=color;p.colorAttachments[0].loadAction = .clear;p.colorAttachments[0].storeAction = .store;p.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0)
            p.depthAttachment.texture=depth;p.depthAttachment.loadAction = .clear;p.depthAttachment.storeAction = .store;p.depthAttachment.clearDepth=1
            guard let e=cmd.makeRenderCommandEncoder(descriptor:p)else{throw FleetStockError.upload}
            e.setViewport(.init(originX:0,originY:0,width:Double(w),height:Double(h),znear:0,zfar:1));e.setFrontFacing(.counterClockwise)
            try materials.encode(e,car:c,glClip:clip,bodyModel:.identity,wheelModel:.identity,eye:SIMD3(0,mid,10),brake:0,paint:look.paint,rim:look.rim,plate:glyphs,wheelPose:look.wheelPose)
            guard try lamps.encode(e,car:c,glClipFromLamp:optic,brake:0,coverage:1)else{throw FleetStockError.upload}
            e.endEncoding();guard let b=cmd.makeBlitCommandEncoder()else{throw FleetStockError.upload}
            for (texture,back) in [(color,cr),(depth,zr)] {b.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:w,height:h,depth:1),to:back,destinationOffset:0,destinationBytesPerRow:w*4,destinationBytesPerImage:n)}
            b.endEncoding();cmd.commit();cmd.waitUntilCompleted() // Mac qualification only
            guard cmd.status == .completed else{throw FleetStockError.upload};frames+=1;return .init(color:Data(bytes:cr.contents(),count:n),depth:Data(bytes:zr.contents(),count:n))
        }
        func compare(_ a:Image,_ b:Image,sameLength:Bool,id:Int) {
            var changed=0
            for k in stride(from:0,to:n,by:4) {
                let rgb=a.color[k..<k+4] != b.color[k..<k+4],z=a.depth[k..<k+4] != b.depth[k..<k+4]
                if rgb || z{let p=k/4;precondition(abs(p%w-w/2)<=127 && abs(p/w-h/2)<=40,"non-plate pixel changed car \(id)")}
                if rgb{changed+=1};if z{depthChanged+=1}
            }
            precondition(changed>30,"source plate occluded/missing on car \(id)")
            if sameLength{precondition(a.depth==b.depth,"equal-length glyphs changed body depth car \(id)")}
            changedTotal+=changed
        }
        for id in 0..<33 where id != 31 {
            let car=try fleet.prepare(vehicleID:id,closeWheels:true),view=try clipFor(car)
            let a=try draw(car,clip:view.0,mid:view.1,label:""),same=try draw(car,clip:view.0,mid:view.1,label:"HIGHWAY")
            precondition(a==same,"blank original default differs car \(id)")
            let custom=try draw(car,clip:view.0,mid:view.1,label:"ABC1234"),again=try draw(car,clip:view.0,mid:view.1,label:"ABC1234")
            precondition(custom==again,"unstable glyph frame car \(id)");compare(a,custom,sameLength:true,id:id)
            let symbol=try draw(car,clip:view.0,mid:view.1,label:"Я♥★");compare(a,symbol,sameLength:false,id:id)
            cars+=1
        }
        precondition(cars==32 && frames==160)
        print("ORIGINAL_GARAGE_PLATE_FLEET_REAL_METAL_PASS cars=\(cars) frames=\(frames) changedPixels=\(changedTotal) depthChangedInsidePlate=\(depthChanged) exactEqualLengthDepth=true originalOpticsAndWheels=true blankExact=true repeatExact=true noActualDrawable=true")
    }
}
#endif
