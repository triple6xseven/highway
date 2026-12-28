import Foundation
import CryptoKit
import Metal
import simd

/// Actual device renders against the existing material shader. No terrain,
/// no substitute shader, no tolerances for A/A or byte-distinct A/B.
@main enum ZxcAccessoryMetalChecks {
    struct Failure: Error {let message:String}
    static func check(_ yes:@autoclosure ()->Bool,_ message:String)throws {
        if !yes(){throw Failure(message:message)}
    }
    static func hash(_ bytes:Data)->String {SHA256.hash(data:bytes).map{String(format:"%02x",$0)}.joined()}
    struct Receipt:Decodable {
        struct Row:Decodable {
            let version,id,artifactID,packSHA256,gpuVertexSHA256,indexSHA256,indexedGPUStreamSHA256:String
        }
        let rows:[Row]
    }
    static let width=320,height=240,rowBytes=1280
    struct Target {
        let color,depth:MTLTexture
        let readback:MTLBuffer
        init(_ device:MTLDevice)throws {
            func texture(_ format:MTLPixelFormat)throws->MTLTexture {
                let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:width,height:height,mipmapped:false)
                d.storageMode = .private; d.usage = .renderTarget
                guard let t=device.makeTexture(descriptor:d)else{throw Failure(message:"texture")}
                return t
            }
            color=try texture(.bgra8Unorm_srgb);depth=try texture(.depth32Float)
            guard let b=device.makeBuffer(length:rowBytes*height,options:.storageModeShared)else{throw Failure(message:"readback")}
            readback=b
        }
        func render(_ queue:MTLCommandQueue,_ draw:(MTLRenderCommandEncoder)throws->Void)throws->Data {
            guard let c=queue.makeCommandBuffer()else{throw Failure(message:"command")}
            let p=MTLRenderPassDescriptor()
            p.colorAttachments[0].texture=color;p.colorAttachments[0].loadAction = .clear
            p.colorAttachments[0].storeAction = .store
            p.colorAttachments[0].clearColor=MTLClearColor(red:0.025,green:0.055,blue:0.09,alpha:1)
            p.depthAttachment.texture=depth;p.depthAttachment.loadAction = .clear
            p.depthAttachment.clearDepth=1;p.depthAttachment.storeAction = .dontCare
            guard let e=c.makeRenderCommandEncoder(descriptor:p)else{throw Failure(message:"render encoder")}
            do {try draw(e)} catch {e.endEncoding();throw error}
            e.endEncoding()
            guard let blit=c.makeBlitCommandEncoder()else{throw Failure(message:"readback encoder")}
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),
                      sourceSize:MTLSize(width:width,height:height,depth:1),to:readback,destinationOffset:0,
                      destinationBytesPerRow:rowBytes,destinationBytesPerImage:rowBytes*height)
            blit.endEncoding();c.commit();c.waitUntilCompleted()
            try check(c.status == .completed,"GPU render failed: \(String(describing:c.error))")
            return Data(bytes:readback.contents(),count:rowBytes*height)
        }
    }
    static func changed(_ a:Data,_ b:Data)->Int {
        precondition(a.count==b.count)
        var count=0
        a.withUnsafeBytes {ap in b.withUnsafeBytes {bp in
            let x=ap.bindMemory(to:UInt32.self),y=bp.bindMemory(to:UInt32.self)
            for i in x.indices where x[i] != y[i] {count+=1}
        }}
        return count
    }
    static func colors(_ data:Data)->Int {data.withUnsafeBytes{Set($0.bindMemory(to:UInt32.self)).count}}
    static func xyz(_ p:SIMD4<Float>)->SIMD3<Float> {SIMD3(p.x,p.y,p.z)}
    static func frame(center:SIMD3<Float>,radius:Float,pose:Int,paint:SIMD3<Float>,rim:SIMD3<Float>)->ZxcMaterialUniforms {
        // Two deterministic oblique cameras and a rigid rolled/pitched model.
        // Use the existing production Metal projection convention.
        let model:simd_float4x4
        if pose==0 {model=matrix_identity_float4x4}
        else {
            let roll=simd_quatf(angle:0.24,axis:SIMD3<Float>(0,0,1))
            let pitch=simd_quatf(angle:-0.13,axis:SIMD3<Float>(1,0,0))
            model=simd_float4x4(roll*pitch)
        }
        let aim=xyz(model*SIMD4(center.x,center.y,center.z,1))
        let direction=simd_normalize(pose==0 ? SIMD3<Float>(1.2,0.8,1) : SIMD3<Float>(-1,0.65,-1.2))
        let eye=aim+direction*max(0.35,radius*3.1)
        let f=simd_normalize(aim-eye),right=simd_normalize(simd_cross(f,SIMD3<Float>(0,1,0))),up=simd_cross(right,f)
        let view=NativeRendererMath.view(eye:eye,axes:.init(right:right,up:up,forward:f))
        let vp=NativeRendererMath.projection(halfTan:SIMD2(Float(width)/Float(height)*0.46,0.46),near:0.02,far:50)*view
        return .init(viewProjection:vp,model:model,eyeBrake:SIMD4(eye.x,eye.y,eye.z,0),
                     paint:SIMD4(paint.x,paint.y,paint.z,1),rim:SIMD4(rim.x,rim.y,rim.z,1))
    }
    static func pack(_ folder:URL,_ row:Receipt.Row,catalog:NativeAssetCatalog,
                     verified:NativeAssetCatalog.Verified)throws->ZxcAccessoryNativePack {
        guard let a=catalog.artifacts.first(where:{$0.id==row.artifactID && $0.sha256==row.packSHA256})else{
            throw Failure(message:"receipt artifact missing")
        }
        return try ZxcAccessoryNativePack.load(verified.nativeLOD(row.id,lodID:"authored",meshContracts:[.nativeMesh],
            materialContracts:["zxc.dry.opaque"]),artifact:a)
    }
    static func verifyUpload(_ mesh:ZxcAccessoryMetal.Uploaded,_ row:Receipt.Row,_ device:MTLDevice,_ queue:MTLCommandQueue)throws {
        guard let vertices=device.makeBuffer(length:mesh.vertexBytes,options:.storageModeShared),
              let indices=device.makeBuffer(length:mesh.indexBytes,options:.storageModeShared),
              let command=queue.makeCommandBuffer(),let blit=command.makeBlitCommandEncoder()else{throw Failure(message:"upload witness")}
        try mesh.copyUpload(to:vertices,indexTarget:indices,using:blit)
        blit.endEncoding();command.commit();command.waitUntilCompleted()
        try check(command.status == .completed,"upload blit failed")
        try check(hash(Data(bytes:vertices.contents(),count:vertices.length))==row.gpuVertexSHA256,"GPU vertex upload changed")
        try check(hash(Data(bytes:indices.contents(),count:indices.length))==row.indexSHA256,"GPU index upload changed")
    }

    @MainActor static func main()throws {
        let args=CommandLine.arguments
        try check(args.count==5,"usage: checks pack metallib base sidecar")
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw Failure(message:"actual Metal device required")}
        let lib=try device.makeLibrary(URL:URL(fileURLWithPath:args[2]))
        print("ZXC_ACCESSORY_METAL_DEVICE \(device.name) unifiedMemory=\(device.hasUnifiedMemory)")
        let root=URL(fileURLWithPath:args[1],isDirectory:true)
        let receipt=try JSONDecoder().decode(Receipt.self,from:Data(contentsOf:root.appendingPathComponent("native-receipt.json")))
        try check(receipt.rows.count==44,"all 44 independent packs")
        let a=root.appendingPathComponent("a"),b=root.appendingPathComponent("b")
        let ad=try Data(contentsOf:a.appendingPathComponent("catalog.json")),bd=try Data(contentsOf:b.appendingPathComponent("catalog.json"))
        let ac=try NativeAssetCatalog.decode(ad),bc=try NativeAssetCatalog.decode(bd)
        let av=try NativeAssetCatalog.loadVerified(ad,packageRoot:a),bv=try NativeAssetCatalog.loadVerified(bd,packageRoot:b)
        let base=try ZxcMaterialResource.load(baseURL:URL(fileURLWithPath:args[3]),sidecarURL:URL(fileURLWithPath:args[4]),
            revision:ZxcMaterialResource.sourceRevision,vehicleID:31)
        let stock=try ZxcMaterialMetal(device:device,library:lib,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:1,mesh:base)
        let owner=try ZxcAccessoryMetal(device:device,library:lib,color:.bgra8Unorm_srgb,depthFormat:.depth32Float,sampleCount:1)
        let t=try Target(device),clear=try t.render(queue){_ in}
        var compared=0,uploaded=0,visible=0,painted=0
        var fittedFront:ZxcAccessoryMetal.Uploaded?
        for ra in receipt.rows where ra.version=="a" {
            guard let rb=receipt.rows.first(where:{$0.version=="b" && $0.id==ra.id})else{throw Failure(message:"missing revision B")}
            // The B revision reverses the vertex table and remaps every
            // index. Raw upload hashes MUST differ; the indexed triangle
            // stream, including all 12 Float32 bits, must be identical.
            try check(ra.packSHA256 != rb.packSHA256 && ra.gpuVertexSHA256 != rb.gpuVertexSHA256 &&
                      ra.indexSHA256 != rb.indexSHA256 && ra.indexedGPUStreamSHA256==rb.indexedGPUStreamSHA256,"independent reordered source revisions")
            let pa=try pack(a,ra,catalog:ac,verified:av),pb=try pack(b,rb,catalog:bc,verified:bv)
            try check(pa.vertices.count==pb.vertices.count && pa.indices.count==pb.indices.count,"A/B counts")
            func bits(_ v:SIMD4<Float>)->SIMD4<UInt32> {
                SIMD4(v.x.bitPattern,v.y.bitPattern,v.z.bitPattern,v.w.bitPattern)
            }
            for (ia,ib) in zip(pa.indices,pb.indices) {
                let x=pa.vertices[Int(ia)],y=pb.vertices[Int(ib)]
                try check(bits(x.position)==bits(y.position) && bits(x.normal)==bits(y.normal) &&
                    bits(x.finish)==bits(y.finish),"ordered indexed GPU attributes differ")
            }
            let ma=try owner.upload(pa),mb=try owner.upload(pb)
            try verifyUpload(ma,ra,device,queue);try verifyUpload(mb,rb,device,queue);uploaded+=2
            let points=pa.vertices.map{xyz($0.position)}
            let lo=points.reduce(SIMD3<Float>(repeating:.infinity)){simd_min($0,$1)}
            let hi=points.reduce(SIMD3<Float>(repeating:-.infinity)){simd_max($0,$1)}
            let center=(lo+hi)*0.5,radius=simd_length(hi-lo)*0.5
            var maxVisible=0,paintDelta=0
            for pose in 0...1 {
                let u=frame(center:center,radius:radius,pose:pose,paint:base.paintLinear,rim:base.rimLinear)
                func render(_ m:ZxcAccessoryMetal.Uploaded,_ u:ZxcMaterialUniforms)throws->Data {
                    try t.render(queue){e in try check(owner.encode(e,mesh:m,uniforms:u),"admitted accessory draw")}
                }
                let first=try render(ma,u),repeatA=try render(ma,u),revisionB=try render(mb,u)
                let repeatDiff=changed(first,repeatA),revDiff=changed(first,revisionB)
                try check(repeatDiff==0 && revDiff==0,"\(ra.id) pose \(pose) A/A=\(repeatDiff) A/B=\(revDiff)")
                let v=changed(first,clear);maxVisible=max(maxVisible,v);visible+=v;compared+=1
                if pose==0 {
                    var alternate=u;alternate.paint=SIMD4(0.8,0.025,0.12,1)
                    paintDelta=changed(first,try render(ma,alternate))
                    var invalid=u;invalid.eyeBrake.w = .nan
                    let refused=try t.render(queue){e in try check(!owner.encode(e,mesh:ma,uniforms:invalid),"invalid frame accepted")}
                    try check(refused==clear,"invalid frame issued a draw")
                }
                try check(v>0 && colors(first)>2,"\(ra.id) pose \(pose) invisible or flat")
            }
            if paintDelta>0 {painted+=1}
            print("ZXC_ACCESSORY_VISIBLE \(ra.id) pixels=\(maxVisible) paintDelta=\(paintDelta)")
            if ra.id=="vehicle.zxc-mobile.front.part-4" {fittedFront=ma}
        }
        try check(compared==44 && uploaded==44 && painted>0,"complete actual GPU coverage")
        guard let front=fittedFront else{throw Failure(message:"front accessory missing")}
        // Composed witness: stock body and optical path remain the actual
        // existing reference; just one additive front mesh before optics.
        // Not a fully equipped kit: factory-wing mask and stance are separate.
        var composed=0
        for pose in 0...1 {
            let u=frame(center:SIMD3(0,0.65,0),radius:2.55,pose:pose,paint:base.paintLinear,rim:base.rimLinear)
            let f=ZxcMaterialFrame(viewProjection:u.viewProjection,model:u.model,eye:xyz(u.eyeBrake))
            func render(_ fit:Bool)throws->Data {
                try t.render(queue){e in
                    try check(stock.encodeOpaque(e,frame:f),"stock opaque")
                    if fit {try check(owner.encode(e,mesh:front,uniforms:u),"front opaque")}
                    try check(stock.encodeOptical(e,frame:f),"stock optical")
                }
            }
            let s=try render(false)
            let sRepeat=try render(false)
            try check(s==sRepeat,"stock A/A")
            let fitted=try render(true)
            let fittedRepeat=try render(true)
            try check(fitted==fittedRepeat,"fitted A/A")
            let delta=changed(s,fitted);composed+=delta
            print("ZXC_ACCESSORY_COMPOSED pose=\(pose) changedPixels=\(delta)")
        }
        try check(composed>0,"front part invisible in composed car")
        print("NATIVE_ZXC_ACCESSORY_METAL_PASS uploaded=\(uploaded) posePairs=\(compared) visiblePixels=\(visible) paintResponsive=\(painted) composedChanged=\(composed) exactAAAB=0")
        try ZxcKitCompositionChecks.verify(root:root,device:device,lib:lib,queue:queue,base:base,reference:stock)
    }
}
