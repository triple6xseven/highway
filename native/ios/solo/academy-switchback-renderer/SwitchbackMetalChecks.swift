#if canImport(Metal) && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
import Foundation
import CryptoKit
import Metal
import simd

/// Actual Apple offscreen command witness, no MTKView/drawable/UI/public app.
/// The test's camera is explicitly the existing chase witness camera; the
/// Stage's actual original camera policy is a separate integration owner.
@main @MainActor enum SwitchbackMetalChecks {
    enum Failure:Error {case invalid(String)}
    struct Tape:Decodable{struct Row:Decodable{let command:PassAssistCommand};let rows:[Row]}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Failure.invalid(message)}}
    static func sha(_ b:Data)->String{SHA256.hash(data:b).map{String(format:"%02x",$0)}.joined()}
    static func checked(_ p:URL,_ pin:String)throws->Data{let d=try Data(contentsOf:p);try require(sha(d)==pin,"resource \(p.lastPathComponent)");return d}
    static func floatMatrix(_ a:simd_float4x4)throws->LegacyFleetMatrix{try .init([a.columns.0,a.columns.1,a.columns.2,a.columns.3].flatMap{[$0.x,$0.y,$0.z,$0.w]})}
    static func glClip(_ a:simd_float4x4)->simd_float4x4{func f(_ c:SIMD4<Float>)->SIMD4<Float>{SIMD4(c.x,c.y,2*c.z-c.w,c.w)};return .init(columns:(f(a.columns.0),f(a.columns.1),f(a.columns.2),f(a.columns.3)))}
    static func main()throws {
        let a=CommandLine.arguments
        try require(a.count==9,"physics,assets,zxcBase,zxcMaterials,sceneLib,zxcLib,legacyLib,readback")
        let physical=URL(fileURLWithPath:a[1]),assets=URL(fileURLWithPath:a[2]),out=URL(fileURLWithPath:a[8]);try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue(),let upload=queue.makeCommandBuffer()else{throw Failure.invalid("actual Apple Metal device/queue required")}
        let sceneLib=try device.makeLibrary(URL:URL(fileURLWithPath:a[5])),zxcLib=try device.makeLibrary(URL:URL(fileURLWithPath:a[6])),legacyLib=try device.makeLibrary(URL:URL(fileURLWithPath:a[7]))
        let scene=try SwitchbackSceneMetal(device:device,library:sceneLib,sampleCount:1,color:.bgra8Unorm_srgb,depth:.depth32Float,showroomRoot:assets.appendingPathComponent("OriginalShowroomV1"),extraRoot:assets.appendingPathComponent("SwitchbackAdditionalV1"),uploadCommand:upload)
        let base=URL(fileURLWithPath:a[3]),side=URL(fileURLWithPath:a[4]);_=try checked(base,"3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca");_=try checked(side,"26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd")
        let mesh=try ZxcMaterialResource.load(baseURL:base,sidecarURL:side,revision:ZxcMaterialResource.sourceRevision,vehicleID:31)
        let stockZxc=try ZxcMaterialMetal(device:device,library:zxcLib,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:1,mesh:mesh)
        let fleetRoot=assets.appendingPathComponent("FleetStockV1"),fleet=try FleetStockMetal(directory:fleetRoot,device:device),kaido=try fleet.prepare(vehicleID:1,closeWheels:true)
        try require(kaido.car.vehicleID==1 && kaido.car.name=="Kaido" && kaido.closeWheels,"actual independent Kaido identity")
        let atlasManifest=try checked(fleetRoot.appendingPathComponent("plate-manifest.json"),"00c5f4583ffaf9ecdc147a80fa591e18f63342b3344d0d1d0d64c35898e698d7"),atlasAlpha=try checked(fleetRoot.appendingPathComponent("plate-alpha.bin"),"9fd6730e471d57e1214363f6e20cde18e1f672ccc716ddc43c8497589a90c4f2")
        let atlas=try LegacyFleetPlateTexture(device:device,command:upload,manifest:atlasManifest,alpha:atlasAlpha,expectedSHA256:"9fd6730e471d57e1214363f6e20cde18e1f672ccc716ddc43c8497589a90c4f2")
        let legacy=try LegacyFleetStockMetal(device:device,library:legacyLib,atlas:atlas,color:.bgra8Unorm_srgb,depthFormat:.depth32Float,garageSRGB:true)
        let wheelPose=try LegacyFleetWheels(kaido.car.restWheelMatrices.map{try LegacyFleetMatrix($0)})
        // Witness uses real existing stock Kaido material with source cyan/ice
        // palette; the original echo stripe/glass shader remains separate.
        func color(_ rgb:UInt32)->SIMD3<Float>{func c(_ v:UInt32)->Float{let x=Float(v&255)/255;return x<=0.04045 ? x/12.92:pow((x+0.055)/1.055,2.4)};return .init(c(rgb>>16),c(rgb>>8),c(rgb))}
        let pacePaint=color(0x1af9ec),paceRim=color(0x70fffb)
        // One-time initialization only; an actual Stage may retain and observe
        // this existing command asynchronously. This offscreen test waits.
        upload.commit();upload.waitUntilCompleted();try require(upload.status == .completed,"genuine resource upload \(String(describing:upload.error))")
        func reject(_ action:()throws->Void)throws{do{try action()}catch{return};throw Failure.invalid("bad source resource admitted")}
        if let bad=queue.makeCommandBuffer(){try reject{_=try SwitchbackSceneMetal(device:device,library:sceneLib,sampleCount:1,color:.bgra8Unorm_srgb,depth:.depth32Float,showroomRoot:assets.appendingPathComponent("OriginalShowroomV1"),extraRoot:out,uploadCommand:bad)}}
        if let bad=queue.makeCommandBuffer(){try reject{_=try SwitchbackSceneMetal(device:device,library:zxcLib,sampleCount:1,color:.bgra8Unorm_srgb,depth:.depth32Float,showroomRoot:assets.appendingPathComponent("OriginalShowroomV1"),extraRoot:assets.appendingPathComponent("SwitchbackAdditionalV1"),uploadCommand:bad)}}
        let width=640,height=320,rowBytes=width*4
        struct Readback{let color,depth:Data;let receipt:SwitchbackSceneMetal.DrawReceipt;let playerDraws,paceDraws:Int}
        var commands=1,frames=[[String:Any]](),allPools=Set<String>()
        func draw(domain:NativeAcademyRenderDomain,session:NativeAcademySession,serial:UInt64,settings:NativeAcademyRenderDomain.Presentation,playerVisible:Bool=true,paceVisible:Bool=true)throws->Readback {
            try domain.withFrame(generation:domain.generation,serial:serial,session:session,presentation:settings){packet in
                let player=SwitchbackSceneMetal.models(packet.player),axes=NativeRendererMath.vehicleAxes(yaw:Float(packet.player.yaw),road:.init(heading:0,grade:0,bank:0)),camera=NativeRendererMath.chase(position:player.position,vehicle:axes,aspect:2)
                let solar=0.5+(-0.22*SoloAcademy.heading(packet.player.station)+0.082*sin(packet.player.station*0.0047)+0.043*sin(packet.player.station*0.0012))/2
                let view=SwitchbackSceneMetal.CameraView(camera:camera,width:width,height:height,horizon:0.601,sun:solar,scale:max(1.31,2*(1+abs(0.5-solar)*2.1)),screenCenterX:0.5,tick:packet.tick)
                let cd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm_srgb,width:width,height:height,mipmapped:false);cd.storageMode = .private;cd.usage = [.renderTarget]
                let dd=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.depth32Float,width:width,height:height,mipmapped:false);dd.storageMode = .private;dd.usage = [.renderTarget]
                guard let ct=device.makeTexture(descriptor:cd),let dt=device.makeTexture(descriptor:dd),let cb=device.makeBuffer(length:rowBytes*height,options:.storageModeShared),let db=device.makeBuffer(length:rowBytes*height,options:.storageModeShared),let command=queue.makeCommandBuffer()else{throw Failure.invalid("actual render targets")}
                let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=ct;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColorMake(0.01,0.02,0.03,1);pass.depthAttachment.texture=dt;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .store;pass.depthAttachment.clearDepth=1
                guard let e=command.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.invalid("actual one render encoder")}
                var pCalls=0,kCalls=0
                let modelFrame=ZxcMaterialFrame(viewProjection:camera.viewProjection,model:player.chassis,eye:camera.eye,braking:Float(packet.player.brake))
                let receipt:SwitchbackSceneMetal.DrawReceipt
                do {
                    receipt=try scene.encode(owner:domain,packet:packet,camera:view,command:command,encoder:e,vehiclesOpaque:{encoder,p,c in
                        if playerVisible {try require(stockZxc.encodeOpaque(encoder,frame:modelFrame),"ZXC actual stock opaque");pCalls+=1}
                        if let pace=p.pace,pace.visible,paceVisible {
                            let m=SwitchbackSceneMetal.models(pace)
                            try legacy.encode(encoder,car:kaido,glClip:floatMatrix(glClip(c.camera.viewProjection)),bodyModel:floatMatrix(m.sprung),wheelModel:floatMatrix(m.chassis),eye:c.camera.eye,brake:Float(pace.brake),paint:pacePaint,rim:paceRim,plate:LegacyFleetPlate(""),wheelPose:wheelPose);kCalls+=2 // actual body and four-wheel instances
                        }
                    },vehiclesOptical:{encoder,_,_ in if playerVisible{try require(stockZxc.encodeOptical(encoder,frame:modelFrame),"ZXC actual stock optics");pCalls+=1}})
                }catch{e.endEncoding();throw error};e.endEncoding()
                guard let blit=command.makeBlitCommandEncoder()else{throw Failure.invalid("actual readback blit")}
                for (texture,buffer) in [(ct,cb),(dt,db)]{blit.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:width,height:height,depth:1),to:buffer,destinationOffset:0,destinationBytesPerRow:rowBytes,destinationBytesPerImage:rowBytes*height)}
                blit.endEncoding();command.commit();command.waitUntilCompleted();try require(command.status == .completed,"actual GPU command \(String(describing:command.error))");commands+=1
                let color=Data(bytes:cb.contents(),count:rowBytes*height),depth=Data(bytes:db.contents(),count:rowBytes*height)
                let active=Set(packet.batches.filter{!$0.value.isEmpty}.keys).union(packet.motes>0 ? ["coast.motes"]:[]).union(packet.wraithDust>0 ? ["wraith.dust"]:[])
                try require(receipt.tick==packet.tick && receipt.activePools==active && receipt.roadIndices==18720 && receipt.instances==packet.batches.values.reduce(0,{$0+$1.count}),"real source pool submissions")
                try require(pCalls==(playerVisible ? 2:0) && kCalls==((packet.pace?.visible==true && paceVisible) ? 2:0),"actual vehicle scope")
                return .init(color:color,depth:depth,receipt:receipt,playerDraws:pCalls,paceDraws:kCalls)
            }
        }
        func words(_ b:Data)->[UInt32]{b.withUnsafeBytes{Array($0.bindMemory(to:UInt32.self))}}
        func differences(_ a:Data,_ b:Data)->Int{zip(words(a),words(b)).filter{$0 != $1}.count}
        func record(_ r:Readback,_ label:String)throws {
            let z=words(r.depth).map{Float(bitPattern:$0)},distinct=Set(words(r.color)).count,covered=z.filter{$0<1}.count
            try require(z.allSatisfy{$0.isFinite&&(0...1).contains($0)}&&distinct>128&&covered>100,"nonempty actual color/depth \(label)")
            try r.color.write(to:out.appendingPathComponent(label+".bgra"));try r.depth.write(to:out.appendingPathComponent(label+".depth32"));allPools.formUnion(r.receipt.activePools)
            frames.append(["label":label,"tick":r.receipt.tick,"actualMetalCommand":true,"colorSHA256":sha(r.color),"depthSHA256":sha(r.depth),"depthCovered":covered,"distinctColors":distinct,"sourceInstances":r.receipt.instances,"sourcePools":r.receipt.activePools.sorted(),"playerStockDraws":r.playerDraws,"paceStockDraws":r.paceDraws])
        }
        let tape=try JSONDecoder().decode(Tape.self,from:Data(contentsOf:physical.appendingPathComponent("lesson6-success.json"))),paceTape=try JSONDecoder().decode(Tape.self,from:Data(contentsOf:physical.appendingPathComponent("lesson7-success.json")))
        var session=try NativeAcademySession(index:6);let domains=try SoloHighwayDistrict.allCases.map{try NativeAcademyRenderDomain(generation:UUID(),lesson:6,seed:668,start:$0)};var serial=[UInt64](repeating:0,count:3)
        let targets:Set<Int>=[0,1909,3464,4776,6280,8354,9317,12131,12428]
        var atmosphereColors=Set<String>(),zxcDiff=0,paceDiff=0
        for tick in 0...tape.rows.count {if tick>0{try require(try session.step(tape.rows[tick-1].command) != nil,"physical actual lap tick")};if !targets.contains(tick){continue}
            for i in 0..<3 {let settings=NativeAcademyRenderDomain.Presentation(clock:Double(tick)/120,dream:Double(tick)/120,flow:0,detail:2.4,factor:0.69,aspect:2,reverse:false,eco:false,reduced:true,paused:tick==0);serial[i]+=1
                let r=try draw(domain:domains[i],session:session,serial:serial[i],settings:settings);try record(r,"lap-\(tick)-district-\(i)")
                if tick==0 {atmosphereColors.insert(sha(r.color));serial[i]+=1;let repeatFrame=try draw(domain:domains[i],session:session,serial:serial[i],settings:settings);try require(r.color==repeatFrame.color && r.depth==repeatFrame.depth,"actual same-frame A/A");if i==0{serial[i]+=1;let omit=try draw(domain:domains[i],session:session,serial:serial[i],settings:settings,playerVisible:false);zxcDiff=differences(r.color,omit.color);try require(zxcDiff>100&&differences(r.depth,omit.depth)>100,"actual stock ZXC pixels and depth")}}
            }
        }
        try require(session.completed && session.player.ground.tick==12428 && atmosphereColors.count==3,"source lap and independent district palette")
        var pacer=try NativeAcademySession(index:7);let paceDomain=try NativeAcademyRenderDomain(generation:UUID(),lesson:7,seed:668,start:.sunsetIsles)
        for row in paceTape.rows.prefix(50){try require(try pacer.step(row.command) != nil,"actual independent pace")}
        let settings=NativeAcademyRenderDomain.Presentation(clock:50.0/120,dream:50.0/120,flow:0,detail:2.4,factor:0.69,aspect:2,reverse:false,eco:false,reduced:true,paused:true)
        let withPace=try draw(domain:paceDomain,session:pacer,serial:1,settings:settings);try record(withPace,"actual-kaido-pace-50");let without=try draw(domain:paceDomain,session:pacer,serial:2,settings:settings,paceVisible:false);paceDiff=differences(withPace.color,without.color)
        try require(paceDiff>30&&differences(withPace.depth,without.depth)>30&&withPace.paceDraws==2,"actual Kaido mesh pixels and depth")
        let required=NativeAcademyRenderDomain.activeInstances.union(["coast.motes","wraith.dust"])
        try require(allPools==required,"actual source pool coverage missing \(required.subtracting(allPools))")
        let receipt:[String:Any]=["actualAppleMac":true,"actualMetal":true,"device":device.name,"frames":frames,"commandsCompleted":commands,"sourcePools":allPools.sorted(),"zxcOmissionPixels":zxcDiff,"kaidoOmissionPixels":paceDiff,"actualNativeLapTicks":session.player.ground.tick,"actualPaceTicks":pacer.pace!.ground.tick,"actualScope":"existing Stage encoder adapter offscreen; explicit chase witness camera; stock Kaido material not original echo shader; no presentation","productStage":false,"actualUIKit":false,"physicalIPhone":false,"productActivation":false,"releaseQualified":false]
        try JSONSerialization.data(withJSONObject:receipt,options:[.prettyPrinted,.sortedKeys]).write(to:out.appendingPathComponent("RECEIPT.json"),options:.atomic)
        print("SWITCHBACK_ACTUAL_APPLE_METAL_ENCODER_PASS frames=\(frames.count) commands=\(commands) sourcePools=\(allPools.count) zxcDiff=\(zxcDiff) kaidoDiff=\(paceDiff) productActivation=false")
    }
}
#endif
