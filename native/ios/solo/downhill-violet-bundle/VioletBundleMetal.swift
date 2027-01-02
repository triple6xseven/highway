import Foundation
import Metal
import CryptoKit
import simd

/// Fresh private macOS bundle with actual stock car and product draw code.
/// No UIKit, MTKView/currentDrawable/present or physical iPhone claim.
@MainActor final class VioletBundleMetal {
    enum Failure:Error {case invalid(String)}
    struct Readback {let color:Data,depth:Data?}
    let device:MTLDevice,queue:MTLCommandQueue,library:MTLLibrary,stock:SliceAsset,out:URL
    let samples:[Int];var live:[Int:ActualProductDownhillEncoding]=[:],rows:[[String:Any]]=[],commands=0
    static let width=448,height=207
    init(out:URL)throws {
        self.out=out;try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        guard let d=MTLCreateSystemDefaultDevice(),let q=d.makeCommandQueue(),let u=Bundle.main.url(forResource:"default",withExtension:"metallib")else{throw Failure.invalid("actual bundle/device")}
        device=d;queue=q;library=try d.makeLibrary(URL:u);stock=try SliceAsset.load(vehicleID:31)
        samples=[1,2,4].filter{d.supportsTextureSampleCount($0)}
    }
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Failure.invalid(message)}}
    static func sha(_ b:Data)->String {SHA256.hash(data:b).map{String(format:"%02x",$0)}.joined()}
    static func diff(_ a:Data,_ b:Data)->Int {
        precondition(a.count==b.count);let x=[UInt8](a),y=[UInt8](b);var count=0
        for i in stride(from:0,to:x.count,by:4) {if x[i] != y[i] || x[i+1] != y[i+1] || x[i+2] != y[i+2] || x[i+3] != y[i+3]{count+=1}}
        return count
    }
    static func words(_ d:Data)->[UInt32] {
        let b=[UInt8](d);precondition(b.count%4==0);var result=[UInt32]();result.reserveCapacity(b.count/4)
        for i in stride(from:0,to:b.count,by:4){let b0=UInt32(b[i]),b1=UInt32(b[i+1])<<8,b2=UInt32(b[i+2])<<16,b3=UInt32(b[i+3])<<24;result.append((b0|b1)|(b2|b3))}
        return result
    }
    func checkPrivateBundleNegatives()throws {
        guard let dataURL=Bundle.main.url(forResource:"VioletFullScenery",withExtension:"json"),let shaderURL=Bundle.main.url(forResource:"VioletScene",withExtension:"metallib")else{throw Failure.invalid("missing actual resource")}
        let original=try Data(contentsOf:dataURL),shader=try Data(contentsOf:shaderURL)
        do {defer{try! original.write(to:dataURL,options:.atomic)};try Data(original.dropLast()).write(to:dataURL,options:.atomic)
            try Self.require(!VioletRuntimeSceneRenderer.packageResourcesReady(),"truncated original data cannot appear in menu")
        }
        do {defer{try! shader.write(to:shaderURL,options:.atomic)};try Data("MTLBjunk".utf8).write(to:shaderURL,options:.atomic)
            try Self.require(!VioletRuntimeSceneRenderer.packageResourcesReady(),"corrupt Metal library cannot appear in menu")
            var rejected=false;do{_=try VioletRuntimeSceneRenderer.load(device:device,queue:queue,oldLibrary:library,sampleCount:1,stockAsset:stock)}catch{rejected=true}
            try Self.require(rejected,"malformed actual bundle library accepted")
        }
        guard let oldURL=Bundle.main.url(forResource:"PearlScene",withExtension:"metallib")else{throw Failure.invalid("old qualified library missing")}
        do {defer{try! shader.write(to:shaderURL,options:.atomic)};try Data(contentsOf:oldURL).write(to:shaderURL,options:.atomic)
            try Self.require(!VioletRuntimeSceneRenderer.packageResourcesReady(),"renamed real Pearl Metal must not admit Violet")
            var rejected=false;do{_=try VioletRuntimeSceneRenderer.load(device:device,queue:queue,oldLibrary:library,sampleCount:1,stockAsset:stock)}catch{rejected=true}
            try Self.require(rejected,"renamed actual Pearl library accepted")
        }
        try Self.require(VioletRuntimeSceneRenderer.packageResourcesReady(),"restored exact private bundle")
        print("VIOLET_REAL_BUNDLE_NEGATIVES_PASS truncated manifest no offer; malformed shader load refused")
    }
    func prepare(_ b:ZxcSportTouchBinding)throws {
        try Self.require(VioletRuntimeSceneRenderer.packageResourcesReady() && b.practiceRoute == .violet,"exact bundle preflight")
        for n in samples{live[n]=try ActualProductDownhillEncoding(binding:b,asset:stock,device:device,queue:queue,library:library,sampleCount:n)}
    }
    func draw(_ b:ZxcSportTouchBinding,n:Int,_ control:ActualProductDownhillEncoding.Control)throws->Readback {
        guard let owner=live[n]else{throw Failure.invalid("actual pipeline")};let w=Self.width,h=Self.height,row=(w*4+255)/256*256,bytes=row*h
        func texture(_ format:MTLPixelFormat,_ samples:Int)->MTLTexture? {let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget;if samples>1{d.textureType = .type2DMultisample;d.sampleCount=samples};return device.makeTexture(descriptor:d)}
        guard let color=texture(.bgra8Unorm_srgb,1),let depth=texture(.depth32Float,n),let cb=queue.makeCommandBuffer(),let cr=device.makeBuffer(length:bytes,options:.storageModeShared)else{throw Failure.invalid("readback allocation")}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].clearColor=MTLClearColor(red:0.035,green:0.014,blue:0.075,alpha:1)
        if n==1{pass.colorAttachments[0].texture=color;pass.colorAttachments[0].storeAction = .store}else{guard let ms=texture(.bgra8Unorm_srgb,n)else{throw Failure.invalid("MSAA allocation")};pass.colorAttachments[0].texture=ms;pass.colorAttachments[0].resolveTexture=color;pass.colorAttachments[0].storeAction = .multisampleResolve}
        pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.clearDepth=1;pass.depthAttachment.storeAction = n==1 ? .store:.dontCare
        let before=b.snapshot;var expired:GroundedFullSceneFrame?
        let accepted=try owner.projection.withFrame(drawableWidth:w,drawableHeight:h){frame -> Bool in
            try Self.require(frame.practiceRoute == .violet && frame.pose.committedTick==before.ride.history.ticks && frame.pose.station==before.pose.s,"committed source identity")
            let p=before.pose,cfg=try GroundedZxcSportLab.configuration(),r=try VioletPassRoute(mode:cfg.drivetrainMode),off=try VioletRenderDomain.offset(station:p.s,route:r)
            try Self.require(frame.pose.position==SIMD3(Float(p.x-off.x),Float(p.y-off.y),Float(p.z-off.z)) && frame.wheelRack==nil,"periodic root / grounded neutral-wheel scope")
            _=try owner.vehicle.plan(frame);guard let en=cb.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.invalid("actual render encoder")};defer{en.endEncoding()}
            try owner.encode(en,frame:frame,control:control);expired=frame;return true
        }
        try Self.require(accepted==true&&b.snapshot==before,"render cannot change ride")
        guard let expired else{throw Failure.invalid("missing actual render token")};do{_=try owner.vehicle.plan(expired);throw Failure.invalid("retained frame accepted")}catch GroundedFullSceneError.staleFrame{}
        guard let blit=cb.makeBlitCommandEncoder()else{throw Failure.invalid("blit")};let size=MTLSize(width:w,height:h,depth:1),origin=MTLOrigin(x:0,y:0,z:0)
        blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:size,to:cr,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:bytes)
        var dr:MTLBuffer?;if n==1 {guard let d=device.makeBuffer(length:bytes,options:.storageModeShared)else{throw Failure.invalid("depth readback")};dr=d;blit.copy(from:depth,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:size,to:d,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:bytes)}
        blit.endEncoding();cb.commit();cb.waitUntilCompleted();guard cb.status == .completed else{throw Failure.invalid("GPU failed \(String(describing:cb.error))")};commands+=1
        func raw(_ buf:MTLBuffer)->Data {var result=Data();for y in 0..<h{result.append(Data(bytes:buf.contents().advanced(by:y*row),count:w*4))};return result}
        return .init(color:raw(cr),depth:dr.map(raw))
    }
    func capture(_ label:String,_ b:ZxcSportTouchBinding)throws {
        // All seven/point captures use real single-sample color and depth;
        // grid and moving frame also use actual Stage-preferred MSAA resolve.
        for n in samples where n==1 || label=="grid0" || label=="tick443" {
            let a=try draw(b,n:n,.all),again=try draw(b,n:n,.all),noCar=try draw(b,n:n,.withoutCar),noEnv=try draw(b,n:n,.withoutEnvironment)
            let colors=Set(Self.words(a.color)).count,car=Self.diff(a.color,noCar.color),environment=Self.diff(a.color,noEnv.color)
            try Self.require(colors>32&&a.color==again.color&&car>0&&environment>100,"actual stock/environment coverage \(label) MSAA \(n)")
            var depthCoverage:Int?;if let d=a.depth,let d2=again.depth,let dc=noCar.depth,let de=noEnv.depth{let f=Self.words(d).map{Float(bitPattern:$0)};try Self.require(d==d2 && f.allSatisfy{$0.isFinite&&(0...1).contains($0)} && Self.diff(d,dc)>0 && Self.diff(d,de)>100,"actual depth positive/AA");depthCoverage=f.filter{$0<1}.count}
            let name="\(label)-aa\(n)";try a.color.write(to:out.appendingPathComponent(name+".bgra"));if let d=a.depth{try d.write(to:out.appendingPathComponent(name+".depth32"))}
            rows.append(["label":label,"samples":n,"station":b.snapshot.pose.s,"tick":b.snapshot.ride.history.ticks,"colors":colors,"depthCoverage":depthCoverage as Any? ?? NSNull(),"carDiff":car,"environmentDiff":environment,"colorSHA256":Self.sha(a.color)])
            print("VIOLET_REAL_STOCK_SCENE_FRAME",label,"samples=\(n)","car=\(car)","environment=\(environment)")
        }
    }
    func retire()throws {live.removeAll();try Self.require(live.isEmpty,"all private GPU pack owners released")}
    func final(_ summary:VioletBundleDrive.Summary)throws {
        try Self.require(live.isEmpty && commands==rows.count*4 && rows.contains(where:{$0["label"] as? String=="grid0" && $0["tick"] as? Int==0}),"actual terminal/readback census")
        let s=try JSONSerialization.jsonObject(with:JSONEncoder().encode(summary));let body:[String:Any]=["graph":"05e27495d3e1fc12595396423a2c6eac2274031c1d498f74bc1dcdcba273ee44","actualAppleMac":true,"actualMetal":true,"actualUIKit":false,"physicalIPhone":false,"productActivation":false,"realStockZXC":true,"device":device.name,"commands":commands,"samples":samples,"rows":rows,"drive":s]
        try JSONSerialization.data(withJSONObject:body,options:[.sortedKeys,.prettyPrinted]).write(to:out.appendingPathComponent("RECEIPT.json"));print("VIOLET_ACTUAL_BUNDLED_STOCK_TOUCH_METAL_PASS",summary.ticks,summary.station,"commands=\(commands)","samples=\(samples)")
    }
}
@main @MainActor enum Main {static func main()throws {
    let info=Bundle.main.infoDictionary ?? [:],build=NativeEditionBuild(version:info["CFBundleShortVersionString"] as? String,build:info["CFBundleVersion"] as? String,canyonSource:info["HighwayNativeSourceRevision"] as? String,citySource:info["HighwaySourceRevision"] as? String)!
    let witness=try VioletBundleMetal(out:URL(fileURLWithPath:CommandLine.arguments[1]))
    try witness.checkPrivateBundleNegatives()
    let result=try VioletBundleDrive.run(build:build,resourceReady:VioletRuntimeSceneRenderer.packageResourcesReady(),prepare:witness.prepare,capture:witness.capture,retire:witness.retire)
    try witness.final(result)
}}
