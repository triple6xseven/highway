import Foundation
import Metal
import CryptoKit
import simd

/// Actual Metal environment evidence, not a product application or a vehicle
/// renderer. Every scene packet comes from real committed new-route physics.
@main @MainActor enum AuroraMetalChecks {
    enum Failure:Error {case invalid(String)}
    struct Step:Decodable{let command:PassAssistCommand,expected:GroundedRideSnapshot,world:AuroraRoadPoint}
    struct Tape:Decodable{let steps:[Step]}
    struct Readback{let color,depth:Data;let counts:AuroraRuntimeSceneRenderer.Counts}
    static let width=448,height=207
    static func require(_ value:Bool,_ what:String)throws {if !value{throw Failure.invalid(what)}}
    static func sha(_ d:Data)->String {SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
    static func pixelDifference(_ a:Data,_ b:Data)->Int {
        if a.count != b.count{return Int.max};let x=[UInt8](a),y=[UInt8](b);var count=0
        for i in stride(from:0,to:x.count,by:4){if x[i] != y[i] || x[i+1] != y[i+1] || x[i+2] != y[i+2] || x[i+3] != y[i+3]{count+=1}};return count
    }
    static func words(_ d:Data)->[UInt32] {let a=[UInt8](d);return stride(from:0,to:a.count,by:4).map { i in let x=UInt32(a[i]),y=UInt32(a[i+1])<<8,z=UInt32(a[i+2])<<16,w=UInt32(a[i+3])<<24;return x|y|z|w}}
    static func draw(device:MTLDevice,queue:MTLCommandQueue,scene:AuroraRuntimeSceneRenderer,packet:AuroraRuntimePacket,camera:NativeRendererMath.Camera,layers:AuroraRuntimeSceneRenderer.Layers)throws->Readback {
        let w=width,h=height,row=(w*4+255)/256*256,n=row*h
        func texture(_ format:MTLPixelFormat)->MTLTexture?{let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget;return device.makeTexture(descriptor:d)}
        guard let c=texture(.bgra8Unorm_srgb),let d=texture(.depth32Float),let cb=queue.makeCommandBuffer(),let cr=device.makeBuffer(length:n,options:.storageModeShared),let dr=device.makeBuffer(length:n,options:.storageModeShared)else{throw Failure.invalid("actual offscreen attachments")}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=c;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColor(red:0.035,green:0.014,blue:0.075,alpha:1)
        pass.depthAttachment.texture=d;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .store;pass.depthAttachment.clearDepth=1
        guard let en=cb.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.invalid("actual render encoder")}
        let counts: AuroraRuntimeSceneRenderer.Counts
        do{defer{en.endEncoding()};counts=try scene.draw(en,packet:packet,camera:camera,width:w,height:h,layers:layers)}
        guard let blit=cb.makeBlitCommandEncoder()else{throw Failure.invalid("actual readback")};let origin=MTLOrigin(x:0,y:0,z:0),size=MTLSize(width:w,height:h,depth:1)
        blit.copy(from:c,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:size,to:cr,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:n)
        blit.copy(from:d,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:size,to:dr,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:n)
        blit.endEncoding();cb.commit();cb.waitUntilCompleted()
        guard cb.status == .completed else{throw Failure.invalid("actual Metal terminal \(String(describing:cb.error))")}
        func bytes(_ b:MTLBuffer)->Data{var data=Data();data.reserveCapacity(w*h*4);for y in 0..<h{data.append(Data(bytes:b.contents().advanced(by:y*row),count:w*4))};return data}
        return .init(color:bytes(cr),depth:bytes(dr),counts:counts)
    }
    // Same exact route7 sky and rough textures, with ONLY aurora's
    // additive ribbon removed in the counterfactual witness shader.
    static func ribbonProbe(device:MTLDevice,queue:MTLCommandQueue,scene:AuroraRuntimeSceneRenderer,omitted:AuroraRuntimeSceneRenderer,packet:AuroraRuntimePacket,eye:SIMD3<Float>,out:URL,label:String)throws->[String:Any]{
        let y:Float=0.26,forward=SIMD3<Float>(0,y,-sqrt(1-y*y)),right=simd_normalize(simd_cross(forward,SIMD3<Float>(0,1,0))),up=simd_normalize(simd_cross(right,forward))
        let axes=NativeRendererMath.Axes(right:right,up:up,forward:forward),half=tan(Float.pi*34/180),halfTan=SIMD2(Float(width)/Float(height)*half,half)
        let camera=NativeRendererMath.Camera(viewProjection:NativeRendererMath.projection(halfTan:halfTan,near:0.1,far:720)*NativeRendererMath.view(eye:eye,axes:axes),eye:eye,axes:axes,halfTan:halfTan)
        let a=try draw(device:device,queue:queue,scene:scene,packet:packet,camera:camera,layers:.sky),b=try draw(device:device,queue:queue,scene:scene,packet:packet,camera:camera,layers:.sky),off=try draw(device:device,queue:queue,scene:omitted,packet:packet,camera:camera,layers:.sky)
        try require(a.color==b.color && a.depth==b.depth && a.depth==off.depth && a.counts.skyTriangles==1088,"actual same-sky ribbon control")
        let diff=pixelDifference(a.color,off.color);try require(diff>100,"actual aurora ribbon must affect source-band readback")
        try a.color.write(to:out.appendingPathComponent(label+"-on.bgra"));try off.color.write(to:out.appendingPathComponent(label+"-omitted.bgra"));try a.depth.write(to:out.appendingPathComponent(label+".depth32"))
        return ["label":label,"time":packet.time,"pixelDiff":diff,"colorSHA256":sha(a.color),"omittedSHA256":sha(off.color),"depthSHA256":sha(a.depth)]
    }
    static func main()throws {
        try require(CommandLine.arguments.count==9,"usage: aurora-metal tape.json sceneDir stockDir old.metallib shared.metallib aurora.metallib omitted.metallib outputDir")
        let args=Array(CommandLine.arguments.dropFirst()).map{URL(fileURLWithPath:$0)},tape=try JSONDecoder().decode(Tape.self,from:Data(contentsOf:args[0]))
        try require(tape.steps.count==12469,"frozen original full drive")
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw Failure.invalid("actual Metal unavailable")}
        let old=try device.makeLibrary(URL:args[3]),shared=try device.makeLibrary(URL:args[4]),aurora=try device.makeLibrary(URL:args[5]);let omittedLibrary=try device.makeLibrary(URL:args[6]);let out=args[7]
        try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        func src(_ n:String)throws->Data{try Data(contentsOf:args[1].appendingPathComponent(n))}
        func stock(_ n:String)throws->Data{try Data(contentsOf:args[2].appendingPathComponent(n))}
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true),route=try AuroraPassRoute(mode:cfg.drivetrainMode)
        let manifest=try src("AuroraFullScenery.json"),payload=try src("AuroraFullScenery.bin"),appearance=try src("AuroraSourceAppearance.json"),rough=try stock("SaffronRough.rgba"),sky=try stock("SaffronSky.xyz"),indices=try stock("SaffronSky.u16")
        func construct(_ m:Data,_ b:Data,library:MTLLibrary?=nil)throws->AuroraRuntimeSceneRenderer{try .init(device:device,queue:queue,oldLibrary:old,sharedLibrary:shared,auroraLibrary:library ?? aurora,route:route,manifest:m,binary:b,appearance:appearance,roughBytes:rough,skyXYZ:sky,skyU16:indices,sampleCount:1)}
        let scene=try construct(manifest,payload),omittedScene=try construct(manifest,payload,library:omittedLibrary)
        func rejects(_ m:Data,_ b:Data)throws{do{_=try construct(m,b)}catch{return};throw Failure.invalid("foreign/corrupt resource accepted")}
        try rejects(stock("PearlFullScenery.json"),payload);try rejects(manifest,stock("PearlFullScenery.bin"));try rejects(stock("FoxfireFullScenery.json"),payload);try rejects(manifest,Data(payload.dropLast()));try rejects(manifest,stock("CanyonFullScenery.bin"));try rejects(stock("VioletFullScenery.json"),payload);try rejects(manifest,stock("VioletFullScenery.bin"))
        var ride=try GroundedAuroraRide(vehicleID:31,configuration:cfg)
        var orbs=[[String:Any]](),frames=[[String:Any]](),thresholds=[16.0,162,500,854,1000,1380,1700,2016,2324,2400,2500],seam:Int?,commands=0,bodyEffects=0,roadEffects=0,skyEffects=0,ridgeEffects=0,haloEffects=0
        let omissions:[(String,AuroraRuntimeSceneRenderer.Layers)]=[("body",.body),("road",.road),("sky",.sky),("ridge",.ridge),("halo",.halo)]
        for (i,s) in tape.steps.enumerated(){let tick=i+1,result=ride.step(s.command),snapshot=ride.snapshot
            try require(result.disposition == .advanced && result.committedTick==tick && !result.scoringAvailable,"native physics refused tick \(tick)")
            // Actual frozen reference comparisons, not pose injection.
            let m=snapshot.ground.motion,e=s.expected.ground.motion
            try require(zip([m.s,m.x,m.v,m.vx,m.yaw,m.slip,snapshot.history.time],[e.s,e.x,e.v,e.vx,e.yaw,e.slip,s.expected.history.time]).allSatisfy{abs($0.0-$0.1)<=max(1e-7,abs($0.1)*2e-10)},"source-state mismatch \(tick)")
            if seam==nil && m.s>=2400{seam=tick}
            var label:String?=tick==1 ? "start":tick==443 ? "tick443":nil
            if let t=thresholds.first,m.s>=t{thresholds.removeFirst();label="station\(Int(t))"}
            guard let label else{continue}
            let packet=try AuroraRuntimePacket.make(ride:ride,route:route),offset=try AuroraRenderDomain.offset(station:packet.station,route:route),p=packet.world
            let local=SIMD3(Float(p.x-offset.x),Float(p.y-offset.y),Float(p.z-offset.z))
            let axes=NativeRendererMath.vehicleAxes(yaw:Float(packet.worldYaw),road:.init(heading:Float(packet.heading),grade:Float(packet.grade),bank:0))
            let camera=NativeRendererMath.chase(position:local,vehicle:axes,aspect:Float(width)/Float(height))
            if tick==1 || tick==443{orbs.append(try ribbonProbe(device:device,queue:queue,scene:scene,omitted:omittedScene,packet:packet,eye:camera.eye,out:out,label:"aurora-ribbon-\(tick)"));commands+=3}
            let a=try draw(device:device,queue:queue,scene:scene,packet:packet,camera:camera,layers:.all),b=try draw(device:device,queue:queue,scene:scene,packet:packet,camera:camera,layers:.all);commands+=2
            let depth=words(a.depth).map{Float(bitPattern:$0)},colors=Set(words(a.color)).count,covered=depth.filter{$0<1}.count
            try a.color.write(to:out.appendingPathComponent(label+".bgra"));try a.depth.write(to:out.appendingPathComponent(label+".depth32"))
            try require(a.color==b.color && a.depth==b.depth,"actual same-domain A/A mismatch \(label)")
            try require(depth.allSatisfy{$0.isFinite && (0...1).contains($0)} && colors>128 && covered>100 && a.counts.roadTriangles>0 && a.counts.bodyTriangles>0 && a.counts.skyTriangles>0 && a.counts.ridgeTriangles>0,"actual nonempty authored scene \(label)")
            var probes=[String:Int]()
            for (name,omit) in omissions {let c=try draw(device:device,queue:queue,scene:scene,packet:packet,camera:camera,layers:AuroraRuntimeSceneRenderer.Layers.all.subtracting(omit));commands+=1;let diff=pixelDifference(a.color,c.color);probes[name]=diff
                switch name{case "body":bodyEffects+=diff;case "road":roadEffects+=diff;case "sky":skyEffects+=diff;case "ridge":ridgeEffects+=diff;case "halo":haloEffects+=diff;default:break}}
            try require(ride.snapshot==snapshot,"draw changed authoritative physics")
            frames.append(["label":label,"tick":tick,"station":packet.station,"colors":colors,"depthCovered":covered,"colorSHA256":sha(a.color),"depthSHA256":sha(a.depth),"layerOmissionPixelDiff":probes,"cycle":floor(packet.station/2400)])
            try JSONSerialization.data(withJSONObject:frames,options:[.prettyPrinted,.sortedKeys]).write(to:out.appendingPathComponent("PARTIAL-FRAMES.json"),options:.atomic)
        }
        try require(ride.snapshot.history.ticks==12469 && ride.snapshot.history.hits==0 && seam==12033 && thresholds.isEmpty && frames.count==13 && orbs.count==2 && (orbs[0]["colorSHA256"] as? String) != (orbs[1]["colorSHA256"] as? String),"complete independent route/environment proof")
        try require(bodyEffects>100 && roadEffects>100 && skyEffects>100 && ridgeEffects>100 && haloEffects>0,"all authored layers must affect readback")
        let receipt:[String:Any]=["route":"ridge7","actualAppleMac":true,"actualMetal":true,"device":device.name,"frames":frames,"ribbonProbes":orbs,"commandsCompleted":commands,"sameDomainAA":true,"wrongAssetRefusals":7,"ticks":12469,"seam":12033,"layerOmissionTotals":["body":bodyEffects,"road":roadEffects,"sky":skyEffects,"ridge":ridgeEffects,"halo":haloEffects],"stockClearOnly":true,"vehicleRendered":false,"productStage":false,"actualUIKit":false,"physicalIPhone":false,"productActivation":false,"releaseQualified":false]
        try JSONSerialization.data(withJSONObject:receipt,options:[.prettyPrinted,.sortedKeys]).write(to:out.appendingPathComponent("RECEIPT.json"),options:.atomic)
        print("AURORA_ACTUAL_METAL_ENVIRONMENT_PASS frames=\(frames.count) commands=\(commands) device=\(device.name) productActivation=false")
    }
}
