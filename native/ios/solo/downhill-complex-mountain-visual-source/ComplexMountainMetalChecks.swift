import Foundation
import Metal
import CryptoKit
import simd

/// Actual native GPU component witness from genuine original drive tapes.
/// The established presentation camera provides the view; this fixed witness
/// camera exercises the source bank/corridor seam, not a new product chase rig.
@main @MainActor enum ComplexMountainMetalChecks {
    enum Failure:Error {case invalid(String)}
    struct Vec:Decodable{let x,y,z:Double}
    struct Step:Decodable{let command:PassAssistCommand,world:Vec}
    struct Tape:Decodable{let steps:[Step]}
    struct Result{let color,depth:Data;let counts:ComplexMountainRuntimeSceneRenderer.Counts}
    static let width=448,height=207
    static func require(_ b:Bool,_ s:String)throws{if !b{throw Failure.invalid(s)}}
    static func sha(_ d:Data)->String {SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
    static func words(_ d:Data)->[UInt32] {
        let a=[UInt8](d)
        precondition(a.count.isMultiple(of:4),"Metal readback must contain complete 32-bit words")
        var result=[UInt32]();result.reserveCapacity(a.count/4)
        for i in stride(from:0,to:a.count,by:4) {
            let b0=UInt32(a[i])
            let b1=UInt32(a[i+1]) << 8
            let b2=UInt32(a[i+2]) << 16
            let b3=UInt32(a[i+3]) << 24
            let low:UInt32=b0 | b1
            let high:UInt32=b2 | b3
            result.append(low | high)
        }
        return result
    }
    static func pixelDifference(_ a:Data,_ b:Data)->Int{if a.count != b.count{return Int.max};let x=words(a),y=words(b);return zip(x,y).filter{$0 != $1}.count}
    static func draw(device:MTLDevice,queue:MTLCommandQueue,scene:ComplexMountainRuntimeSceneRenderer,packet:ComplexMountainVisualPacket,camera:NativeRendererMath.Camera,layers:ComplexMountainRuntimeSceneRenderer.Layers,witness:ComplexMountainRuntimeSceneRenderer.WitnessControl = .source)throws->Result{
        let w=width,h=height,row=(w*4+255)/256*256,n=row*h
        func texture(_ format:MTLPixelFormat)->MTLTexture?{let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget;return device.makeTexture(descriptor:d)}
        guard let c=texture(.bgra8Unorm_srgb),let d=texture(.depth32Float),let cb=queue.makeCommandBuffer(),let cr=device.makeBuffer(length:n,options:.storageModeShared),let dr=device.makeBuffer(length:n,options:.storageModeShared)else{throw Failure.invalid("actual offscreen attachments")}
        let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=c;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColor(red:0.035,green:0.014,blue:0.075,alpha:1)
        pass.depthAttachment.texture=d;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .store;pass.depthAttachment.clearDepth=1
        guard let en=cb.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.invalid("actual render encoder")};let counts:ComplexMountainRuntimeSceneRenderer.Counts
        do{defer{en.endEncoding()};counts=try scene.draw(en,packet:packet,camera:camera,width:w,height:h,layers:layers,witness:witness)}
        guard let blit=cb.makeBlitCommandEncoder()else{throw Failure.invalid("actual Metal blit")};let origin=MTLOrigin(x:0,y:0,z:0),size=MTLSize(width:w,height:h,depth:1)
        blit.copy(from:c,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:size,to:cr,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:n);blit.copy(from:d,sourceSlice:0,sourceLevel:0,sourceOrigin:origin,sourceSize:size,to:dr,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:n);blit.endEncoding();cb.commit();cb.waitUntilCompleted()
        guard cb.status == .completed else{throw Failure.invalid("actual GPU terminal \(String(describing:cb.error))")}
        func bytes(_ b:MTLBuffer)->Data {var x=Data();x.reserveCapacity(w*h*4);for y in 0..<h{x.append(Data(bytes:b.contents().advanced(by:y*row),count:w*4))};return x}
        return .init(color:bytes(cr),depth:bytes(dr),counts:counts)
    }
    static func camera(eye:SIMD3<Double>,forward direction:SIMD3<Double>,far:Double,half:Double)->NativeRendererMath.Camera {
        let p=SIMD3(Float(eye.x),Float(eye.y),Float(eye.z)),v=SIMD3(Float(direction.x),Float(direction.y),Float(direction.z)),forward=NativeRendererMath.unit(v,fallback:.init(0,0,-1)),right=NativeRendererMath.unit(simd_cross(forward,.init(0,1,0)),fallback:.init(1,0,0)),up=simd_normalize(simd_cross(right,forward)),axes=NativeRendererMath.Axes(right:right,up:up,forward:forward),tan=SIMD2(Float(Double(width)/Double(height)*half),Float(half))
        return .init(viewProjection:NativeRendererMath.projection(halfTan:tan,near:0.1,far:Float(far))*NativeRendererMath.view(eye:p,axes:axes),eye:p,axes:axes,halfTan:tan)
    }
    static func witnessCamera(_ p:ComplexMountainVisualPacket,_ route:ComplexMountainVisualRoute)throws->NativeRendererMath.Camera {
        // Fixed reduced-comfort witness uses original chase depth/lens and
        // actual route-specific camera correction. Not a complete Stage camera.
        let depth=7.91,guess=p.lateral-depth*sin(p.relativeYaw)*0.76,x=try ComplexMountainCameraSeam.clampLateral(guess,packet:p,route:route,mount:.chase),eyeLocal=try ComplexMountainCameraSeam.correctedEye(.init(x,2.74-depth*p.centreGrade*0.89,depth),packet:p,route:route,mount:.chase)
        let base=try route.rebase(p.centre,station:p.station),eye=ComplexMountainVisualRoute.localToWorld(eyeLocal,origin:base,heading:p.heading),ahead=p.station+9
        let aimX=route.banked ? ComplexMountainVisualRoute.clamp(p.lateral,-route.halfWidth,route.halfWidth):p.lateral,aimGround=try route.rebase(route.point(ahead,aimX),station:p.station),aim=aimGround+SIMD3(0,0.82,0)
        return camera(eye:eye,forward:aim-eye,far:route.far,half:0.493*1.086)
    }
    static func save(_ r:Result,_ out:URL,_ label:String)throws{try r.color.write(to:out.appendingPathComponent(label+".bgra"));try r.depth.write(to:out.appendingPathComponent(label+".depth32"))}
    static func close(_ a:Double,_ b:Double)->Bool{abs(a-b)<=max(1e-7,abs(b)*2e-10)}
    static func main()throws {
        let args=Array(CommandLine.arguments.dropFirst());try require(args.count==5,"source fixture root source rough full earth metallib output")
        let raw=URL(fileURLWithPath:args[0]),rough=try Data(contentsOf:URL(fileURLWithPath:args[1])),earth=try Data(contentsOf:URL(fileURLWithPath:args[2])),libURL=URL(fileURLWithPath:args[3]),out=URL(fileURLWithPath:args[4]),dec=JSONDecoder(),cfg=try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true),orb=try OrbitalBankedRoute(mode:cfg.drivetrainMode),ecl=try EclipseDividedRoute(mode:cfg.drivetrainMode)
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw Failure.invalid("actual Metal unavailable")};let library=try device.makeLibrary(URL:libURL);try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        let or=ComplexMountainVisualRoute.orbital(orb),ec=ComplexMountainVisualRoute.eclipse(ecl)
        func resources(_ r:ComplexMountainVisualRoute)throws->(Data,Data,Data){let pin=ComplexMountainSceneData.Pins.forRoute(r),scene=raw.appendingPathComponent(pin.name.lowercased()+"-scene"),road=raw.appendingPathComponent(pin.name.lowercased()+"-road");return(try Data(contentsOf:scene.appendingPathComponent(pin.name+"SourceScene.json")),try Data(contentsOf:scene.appendingPathComponent(pin.name+"SourceScene.bin")),try Data(contentsOf:road.appendingPathComponent(pin.name+"SourceAppearance.json")))}
        func construct(_ r:ComplexMountainVisualRoute,_ m:Data,_ b:Data,_ a:Data,_ e:Data?)throws->ComplexMountainRuntimeSceneRenderer{try .init(device:device,queue:queue,library:library,route:r,manifest:m,binary:b,appearance:a,roughBytes:rough,earthRGBA:e,sampleCount:1)}
        func rejects(_ f:()throws->Void)throws{do{try f()}catch{return};throw Failure.invalid("foreign resource/GPU admitted")}
        let (om,ob,oa)=try resources(or),(em,eb,ea)=try resources(ec),oScene=try construct(or,om,ob,oa,earth),eScene=try construct(ec,em,eb,ea,nil)
        try rejects{_=try construct(or,om,ob,oa,nil)};try rejects{_=try construct(or,om,ob,oa,earth.dropLast())};try rejects{_=try construct(or,em,ob,oa,earth)};try rejects{_=try construct(ec,em,eb,ea,earth)};try rejects{_=try construct(ec,em,ob,ea,nil)};try rejects{_=try construct(ec,em,eb.dropLast(),ea,nil)}
        let omissions:[(String,ComplexMountainRuntimeSceneRenderer.Layers)]=[("body",.body),("road",.road),("far",.far),("sky",.sky),("halo",.halo)]
        var frames=[[String:Any]](),totals:[Int:[String:Int]]=[14:[:],15:[:]],dynamicEffects=0,commands=0,sourceTicks=0,textureEffect=0,actualEarthProbe=false,materialControl:[String:Data]=[:]
        func one(_ packet:ComplexMountainVisualPacket,_ route:ComplexMountainVisualRoute,_ scene:ComplexMountainRuntimeSceneRenderer,_ label:String)throws {
            let cam=try witnessCamera(packet,route),a=try draw(device:device,queue:queue,scene:scene,packet:packet,camera:cam,layers:.all),b=try draw(device:device,queue:queue,scene:scene,packet:packet,camera:cam,layers:.all);commands+=2;try require(a.color==b.color && a.depth==b.depth && a.counts==b.counts,"actual same domain GPU A/A \(label)")
            let depth=words(a.depth).map{Float(bitPattern:$0)},covered=depth.filter{$0<1}.count,colors=Set(words(a.color)).count
            try require(depth.allSatisfy{$0.isFinite && (0...1).contains($0)} && covered>100 && colors>128 && a.counts.roadTriangles==(route.banked ? 6240:18720) && a.counts.farTriangles==(route.banked ? 3082:732) && a.counts.skyTriangles==2176,"actual original nonempty render \(label) covered=\(covered) colors=\(colors)")
            try save(a,out,label);var deltas=[String:Int]();for (n,layer) in omissions{let z=try draw(device:device,queue:queue,scene:scene,packet:packet,camera:cam,layers:ComplexMountainRuntimeSceneRenderer.Layers.all.subtracting(layer));commands+=1;let d=pixelDifference(a.color,z.color);deltas[n]=d;totals[route.index,default:[:]][n,default:0]+=d;if route.divided && label.contains("station330") && n=="road"{let key=String(packet.currentCorridor.lane);if materialControl[key]==nil{materialControl[key]=a.color}}}
            var dynamicDelta=0;if route.divided{let z=try draw(device:device,queue:queue,scene:scene,packet:packet,camera:cam,layers:.all,witness:.eclipseAllStanding);commands+=1;dynamicDelta=pixelDifference(a.color,z.color);dynamicEffects+=dynamicDelta}
            if route.banked && !actualEarthProbe {let centre=try route.rebase(packet.world,station:packet.station),p=camera(eye:centre+SIMD3(0,2.4,0),forward:SIMD3(-0.188301,-0.373194,-0.908443),far:route.far,half:0.493*1.086);let x=try draw(device:device,queue:queue,scene:scene,packet:packet,camera:p,layers:.sky),y=try draw(device:device,queue:queue,scene:scene,packet:packet,camera:p,layers:.sky,witness:.orbitalAnalyticEarthFallback);commands+=2;textureEffect=pixelDifference(x.color,y.color);try require(textureEffect>1000,"actual original Earth atlas must change sky pixels, fallback not enough");try save(x,out,"orbital-authentic-earth-atlas");try save(y,out,"orbital-analytic-earth-negative");actualEarthProbe=true}
            let counts=try JSONSerialization.jsonObject(with:JSONEncoder().encode(a.counts));frames.append(["route":route.id,"label":label,"tick":packet.committedTick,"station":packet.station,"lateral":packet.lateral,"roadBank":packet.bank,"currentCorridor":packet.currentCorridor.lane,"depthCovered":covered,"colors":colors,"counts":counts,"colorSHA256":sha(a.color),"depthSHA256":sha(a.depth),"layerOmissionPixelDiff":deltas,"emergenceStandingPixelDiff":dynamicDelta]);try JSONSerialization.data(withJSONObject:frames,options:[.prettyPrinted,.sortedKeys]).write(to:out.appendingPathComponent("PARTIAL-FRAMES.json"),options:.atomic)
        }
        // A genuine actual tape; frame selection is source station threshold, not an injected pose.
        let plans:[(Int,String,[Double],Int?)]=[(14,"clean",[0,309,650,1415,1740,2205,2400,2499],nil),(14,"controlled-rail",[1940,2400],8774),(15,"left",[0,200,330,720,1088,1282,1536,2160,2400,2499],nil),(15,"right",[330,720,1536],nil),(15,"divider-refusal",[330,1100,1620],nil),(15,"plaza-switch",[330,1360,2400],nil)]
        for (index,n,samples,hit) in plans {let route=index==14 ? or:ec,scene=index==14 ? oScene:eScene,file=(index==14 ? "orbital":"eclipse")+"-"+n+".json",t=try dec.decode(Tape.self,from:Data(contentsOf:raw.appendingPathComponent(file)));var current=samples,seenHit=false
            func label(_ p:ComplexMountainVisualPacket)->String? {var result:String?;if let s=current.first,p.station>=s{current.removeFirst();result="ridge\(index)-\(n)-station\(Int(s))"};if let tick=hit,p.committedTick==tick{seenHit=true;if result==nil{result="ridge\(index)-\(n)-actualHit\(tick)"}};return result}
            if index==14{var ride=try GroundedOrbitalRide(vehicleID:31,configuration:cfg);for (i,q) in t.steps.enumerated(){let tick=i+1,r=ride.step(q.command);try require(r.disposition == .advanced && r.committedTick==tick,"actual banked source step \(tick)");if let s=current.first,ride.snapshot.ride.ground.motion.s>=s{let before=ride.snapshot,p=try ComplexMountainVisualPacket.make(ride:ride,route:orb);if let l=label(p){try require(close(p.world.x,q.world.x)&&close(p.world.y,q.world.y)&&close(p.world.z,q.world.z),"actual original source native world");try one(p,route,scene,l);try require(ride.snapshot==before,"GPU changed actual physics")}}
                    else if tick==hit{let before=ride.snapshot,p=try ComplexMountainVisualPacket.make(ride:ride,route:orb);if let l=label(p){try one(p,route,scene,l);try require(before==ride.snapshot,"GPU changed actual hit")}}
                }}else{var ride=try GroundedEclipseRide(vehicleID:31,configuration:cfg);for (i,q) in t.steps.enumerated(){let tick=i+1,r=ride.step(q.command);try require(r.disposition == .advanced && r.committedTick==tick,"actual divided source step \(tick)");if let s=current.first,ride.snapshot.ground.motion.s>=s{let before=ride.snapshot,p=try ComplexMountainVisualPacket.make(ride:ride,route:ecl);if let l=label(p){try require(close(p.world.x,q.world.x)&&close(p.world.y,q.world.y)&&close(p.world.z,q.world.z),"actual original source native world");try one(p,route,scene,l);try require(ride.snapshot==before,"GPU changed actual divided physics")}}}}
            try require(current.isEmpty && (hit==nil || seenHit),"all actual source frame thresholds \(index) \(n)");sourceTicks+=t.steps.count
        }
        for index in [14,15]{guard let z=totals[index]else{throw Failure.invalid("missing actual route GPU")};for key in ["body","road","far","sky","halo"]{try require((z[key] ?? 0)>0,"actual layer \(index) \(key) did not affect GPU pixels: \(z)")}}
        try require(textureEffect>1000 && dynamicEffects>100 && materialControl.count==3,"actual source-specific atlas, emergence, and separate branch witness")
        let labels=materialControl.keys.sorted();var branchDiffs=[Int]();for i in 0..<labels.count{for j in i+1..<labels.count{branchDiffs.append(pixelDifference(materialControl[labels[i]]!,materialControl[labels[j]]!))}};try require((branchDiffs.min() ?? 0)>100,"distinct source branch render views")
        let receipt:[String:Any]=["actualAppleMac":true,"actualMetal":true,"device":device.name,"frames":frames,"commandsCompleted":commands,"sameDomainAA":true,"foreignResourceRefusals":6,"actualSourceTicks":sourceTicks,"layerOmissionTotals":["orbital":totals[14]!,"eclipse":totals[15]!],"actualOriginalEarthTextureVsFallbackPixels":textureEffect,"eclipseStandingControlPixels":dynamicEffects,"eclipseDistinctBranchViewPixelDiffs":branchDiffs,"stockClearGroundedOnly":true,"sourceRenderPacket":true,"sourceProofCameraSeamOnly":true,"webGLPixelEquivalence":false,"vehicleRendered":false,"productStage":false,"actualUIKit":false,"physicalIPhone":false,"productActivation":false,"releaseQualified":false]
        try JSONSerialization.data(withJSONObject:receipt,options:[.prettyPrinted,.sortedKeys]).write(to:out.appendingPathComponent("RECEIPT.json"),options:.atomic);print("COMPLEX_ACTUAL_METAL_ENVIRONMENT_PASS frames=\(frames.count) commands=\(commands) actualSourceTicks=\(sourceTicks) EarthDelta=\(textureEffect) EclipseDynamics=\(dynamicEffects) device=\(device.name) productActivation=false")
    }
}
