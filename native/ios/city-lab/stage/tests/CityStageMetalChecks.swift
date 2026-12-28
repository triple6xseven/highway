import Foundation
import Metal

/// Actual offscreen GPU witness. The normal stage owns all three real
/// renderer resources and creates/commits its own single color/depth pass.
/// No renderer or raw submitted command is returned to the test harness.
@main enum CityStageMetalChecks {
    struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    static let size=1024
    static func require(_ value:Bool,_ why:String)throws {if !value{throw Failure(why)}}
    static func need<T>(_ value:T?,_ why:String)throws->T {guard let value else{throw Failure(why)};return value}
    final class Completion<T:Sendable>:@unchecked Sendable {
        private let semaphore=DispatchSemaphore(value:0),lock=NSLock()
        private var value:T?
        func set(_ v:T){lock.lock();value=v;lock.unlock();semaphore.signal()}
        var received:Bool {lock.lock();defer{lock.unlock()};return value != nil}
        func wait()throws->T {
            guard semaphore.wait(timeout:.now()+20) == .success else{throw Failure("actual Metal completion timeout")}
            lock.lock();defer{lock.unlock()};return try CityStageMetalChecks.need(value,"actual completion")
        }
    }
    struct Target {
        let color,depth:MTLTexture
        let descriptor:MTLRenderPassDescriptor
        init(device:MTLDevice)throws {
            func texture(_ format:MTLPixelFormat)throws->MTLTexture {
                let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:size,height:size,mipmapped:false)
                d.storageMode = .private;d.usage = .renderTarget
                return try need(device.makeTexture(descriptor:d),"actual offscreen texture")
            }
            color=try texture(.bgra8Unorm_srgb);depth=try texture(.depth32Float);descriptor=MTLRenderPassDescriptor()
            descriptor.colorAttachments[0].texture=color;descriptor.colorAttachments[0].loadAction = .clear;descriptor.colorAttachments[0].storeAction = .store
            descriptor.colorAttachments[0].clearColor=MTLClearColor(red:0,green:0,blue:0,alpha:0)
            descriptor.depthAttachment.texture=depth;descriptor.depthAttachment.loadAction = .clear;descriptor.depthAttachment.clearDepth=1;descriptor.depthAttachment.storeAction = .store
        }
    }
    struct Image:Equatable {let color,depth:Data}
    static func readback(_ t:Target,device:MTLDevice,queue:MTLCommandQueue)throws->Image {
        let row=size*4,count=row*size
        let col=try need(device.makeBuffer(length:count,options:.storageModeShared),"readback color"),dep=try need(device.makeBuffer(length:count,options:.storageModeShared),"readback depth")
        let cmd=try need(queue.makeCommandBuffer(),"readback command"),blit=try need(cmd.makeBlitCommandEncoder(),"readback blit")
        for (src,dst) in [(t.color,col),(t.depth,dep)] {
            blit.copy(from:src,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:size,height:size,depth:1),
                      to:dst,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:count)
        }
        blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
        try require(cmd.status == .completed,"actual color/depth readback: \(String(describing:cmd.error))")
        return .init(color:Data(bytes:col.contents(),count:count),depth:Data(bytes:dep.contents(),count:count))
    }
    static func changed(_ a:Data,_ b:Data)->[Int] {
        precondition(a.count==b.count)
        return stride(from:0,to:a.count,by:4).compactMap{i in (0..<4).contains(where:{a[i+$0] != b[i+$0]}) ? i/4:nil}
    }
    @MainActor static func main()throws {
        let a=CommandLine.arguments
        try require(a.count==13,"actual world/placement/Palm/terrain/textures/stock/ZXC assets and three metallibs")
        func url(_ i:Int)->URL {URL(fileURLWithPath:a[i])}
        func bytes(_ u:URL)throws->Data {try Data(contentsOf:u)}
        func t(_ n:String)throws->Data {try bytes(url(5).appendingPathComponent(n))}
        let resources=try CityStageAssets(world:bytes(url(1)),placement:bytes(url(2)),palmDescriptor:bytes(url(3)),palmPackageRoot:url(4),
            terrainManifest:t("TerrainManifest.json"),terrainVertices:t("TerrainVertices.bin"),terrainIndices:t("TerrainIndices.bin"),terrainVertexShader:t("TerrainVertex.glsl"),terrainFragmentShader:t("TerrainFragment.glsl"))
        let fixture=try JSONDecoder().decode(StockTerrainFixture.self,from:bytes(url(7)))
        let dry=try CityStockTerrainUniforms(need(fixture.frames.first{$0.name=="dry"},"actual source clear").uniform)
        let device=try need(MTLCreateSystemDefaultDevice(),"actual Metal device"),queue=try need(device.makeCommandQueue(),"actual queue")
        let ground=try device.makeLibrary(URL:url(10)),palm=try device.makeLibrary(URL:url(11)),vehicle=try device.makeLibrary(URL:url(12))
        let stage=try CityPracticeStage.open(resources),other=try CityPracticeStage.open(resources)
        let target=try Target(device:device)
        func sample(_ stage:CityPracticeStage,dt:Double=0)throws->CityStageVehicleFrame {
            try need(stage.sampleVehiclePose(need(stage.frame(reducedMotion:true),"actual committed scenery"),displaySeconds:dt),"actual current reduced pose")
        }
        func install(_ frame:CityStageVehicleFrame)throws->UUID? {
            try stage.installVehicleMetal(frame,sourceUniform:dry,width:size,height:size,device:device,queue:queue,
                groundLibrary:ground,palmLibrary:palm,vehicleLibrary:vehicle,textureFolder:url(6),baseURL:url(8),sidecarURL:url(9))
        }
        func render(_ frame:CityStageVehicleFrame)throws->(Image,CityPracticeStage.MetalSubmission) {
            let before=stage.readout,box=Completion<CityPracticeStage.MetalCompletion>()
            let r=try need(stage.submitVehicleMetal(frame,sourceUniform:dry,width:size,height:size,descriptor:target.descriptor,completion:box.set),"actual scene + vehicle submission")
            let c=try box.wait()
            try require(c.completed && c.id==r.id && c.tick==r.tick && r.tick==before.snapshot.ticks,"actual separate GPU completion of exact submitted frame")
            try require(r.geometryBytes==1561024 && r.vehicle.actualBufferBytes==1415328 && r.vehicle.uniformBytes==1056 &&
                        r.scene.terrain.textureBaseBytes==5430080 && r.scene.terrain.patchIDs.count==16 && r.scene.physicalPalmIDs.count==12 &&
                        r.scene.palms.siteIDs.count==12 && r.vehicle.opaqueDraws==5 && r.vehicle.opticalDraws==1 && r.vehicle.reference == .sectorOverhead,
                        "actual one source scene and stock car buffer/range receipts")
            try require(stage.readout==before,"actual GPU command/readback never updates native physics")
            return (try readback(target,device:device,queue:queue),r)
        }
        func reject(_ frame:CityStageVehicleFrame)throws {
            let no=Completion<CityPracticeStage.MetalCompletion>(),before=stage.readout
            try require(try stage.submitVehicleMetal(frame,sourceUniform:dry,width:1,height:1,descriptor:target.descriptor,completion:no.set)==nil && !no.received && stage.readout==before,
                        "stale/foreign stage frame denies before invalid view, command or callback")
        }
        let frame=try sample(stage),foreign=try sample(other)
        try require(try install(foreign)==nil,"foreign frame denied before actual private GPU pair allocation")
        let identity=try need(install(frame),"actual stage installed single pair")
        do{_=try install(frame);throw Failure("duplicate actual renderer allocation admitted")}catch CityStageError.metalAlreadyInstalled{}
        let (full,first)=try render(frame),(repeatImage,repeatReceipt)=try render(frame)
        try require(full==repeatImage && first.ownerID==identity && repeatReceipt.ownerID==identity && first.vehicle.ownerID==repeatReceipt.vehicle.ownerID && first.id != repeatReceipt.id,
                    "same actual frame repeat deterministic with one immutable car owner")
        let sceneCompletion=Completion<Bool>()
        try require(try stage.sceneryOnlyForMetalTest(frame,sourceUniform:dry,width:size,height:size,descriptor:target.descriptor,completion:sceneCompletion.set)==true,"actual same private scene-only negative control")
        try require(try sceneCompletion.wait(),"actual scene-only GPU completed")
        let scene=try readback(target,device:device,queue:queue),colorChanged=changed(full.color,scene.color),depthChanged=changed(full.depth,scene.depth)
        var interior=0
        for y in 1..<(size-1){for x in 1..<(size-1){if full.color[(y*size+x)*4+3]==255 && scene.color[(y*size+x)*4+3]==255{interior+=1}}}
        try require(interior==(size-2)*(size-2),"actual complete opaque terrain coverage while car is drawn in same pass")
        let center=try need(stage.withAcceptedVehicleDraw(frame,sourceUniform:dry,width:size,height:size){_,draw in
            let b=draw.snapshot.pose.body,eye=draw.view.eye
            return (Double(size)*(0.5+(b.x-Double(eye.x))/240),Double(size)*(0.5+(b.z-Double(eye.z))/240))
        },"real same source projected car center")
        try require(colorChanged.count>8 && depthChanged.count>8 && colorChanged.count<3000 && depthChanged.count<3000 &&
                    (colorChanged+depthChanged).allSatisfy{abs(Double($0%size)-center.0)<32 && abs(Double($0/size)-center.1)<32},
                    "actual composed source car visible and depth-writing only in real projected area, no second clear")
        let (seed,_)=try render(frame)
        // Force actual owner invalidation AFTER the actual terrain and Palm
        // commands are encoded, not just before entry. The partial command
        // must never be submitted. Its completion must never run and the
        // existing target must retain both previous color/depth bytes.
        stage.invalidateNextMetalSceneForTest()
        let invalid=Completion<CityPracticeStage.MetalCompletion>(),before=stage.readout
        do{_=try stage.submitVehicleMetal(frame,sourceUniform:dry,width:size,height:size,descriptor:target.descriptor,completion:invalid.set);throw Failure("stale actual partial command committed")}
        catch CityVehicleDrawError.staleAfterScene{}
        try require(try readback(target,device:device,queue:queue)==seed && !invalid.received && stage.readout==before,"stale-after-scene discarded private uncommitted command; both real target readbacks unchanged")
        try reject(frame);try reject(foreign)
        let fresh=try sample(stage)
        target.descriptor.colorAttachments[0].loadAction = .load
        do{_=try stage.submitVehicleMetal(fresh,sourceUniform:dry,width:size,height:size,descriptor:target.descriptor,completion:invalid.set);throw Failure("incompatible attachment load action admitted")}
        catch CityVehicleDrawError.invalidPass{}
        target.descriptor.colorAttachments[0].loadAction = .clear
        try require(try readback(target,device:device,queue:queue)==seed && !invalid.received,"invalid actual attachment yields no scene, clear or completion")
        let (_,freshReceipt)=try render(fresh);try require(freshReceipt.ownerID==identity && freshReceipt.vehicle.ownerID==first.vehicle.ownerID,"same-tick sample reuses exactly the actual private GPU pair")
        let run=try stage.resume();try reject(fresh)
        var moving=try sample(stage)
        for i in 0..<90 {
            try require(stage.input(.init(steer:i>=35&&i<80 ? 0.1:0,throttle:0.65,brake:0,handbrake:0,nitro:false),run:run),"actual raw control")
            let next=try need(stage.advance(seconds:TickClock.stepSeconds,run:run),"actual native clock")
            try require(next.committed==1,"actual native accepted source lane")
            moving=try sample(stage,dt:TickClock.stepSeconds)
        }
        let (motion,motionReceipt)=try render(moving)
        try require(motionReceipt.ownerID==identity && motionReceipt.vehicle.ownerID==first.vehicle.ownerID && motionReceipt.tick==90 && motion != full,"actual shared renderer follows real moving committed car, without geometry reallocation")
        // Deterministically hold the actual queue before one admitted frame
        // so an in-flight old owner cannot allow another command or new
        // private resources while the stage explicitly restarts.
        let event=try need(device.makeSharedEvent(),"actual shared-event flight gate"),block=try need(queue.makeCommandBuffer(),"actual queue blocker")
        block.encodeWaitForEvent(event,value:1);block.commit();defer{event.signaledValue=1}
        let delayed=Completion<CityPracticeStage.MetalCompletion>()
        let pending=try need(stage.submitVehicleMetal(moving,sourceUniform:dry,width:size,height:size,descriptor:target.descriptor,completion:delayed.set),"actual deferred command")
        do{_=try stage.submitVehicleMetal(moving,sourceUniform:dry,width:size,height:size,descriptor:target.descriptor,completion:invalid.set);throw Failure("second outstanding command admitted")}
        catch CityStageError.gpuBusy{}
        try require(stage.pause(run:run),"actual stage may pause while GPU is busy");try stage.restart()
        let restarted=try sample(stage)
        do{_=try install(restarted);throw Failure("new GPU owner installed before old completion drain")}
        catch CityStageError.gpuBusy{}
        event.signaledValue=1
        let done=try delayed.wait()
        try require(done.completed && done.id==pending.id && done.tick==90 && stage.readout.snapshot.ticks==0 && !invalid.received,
                    "old in-flight completion attributed only to old frame, cannot change fresh native owner")
        try reject(moving)
        let newID=try need(install(restarted),"fresh actual owner after drain"),(_,newReceipt)=try render(restarted)
        try require(newID != identity && newReceipt.ownerID==newID && newReceipt.vehicle.ownerID != first.vehicle.ownerID && newReceipt.tick==0,"fresh explicit restart actual independent pair")
        let retiringEvent=try need(device.makeSharedEvent(),"actual retiring event"),retiringBlock=try need(queue.makeCommandBuffer(),"actual retiring queue blocker")
        retiringBlock.encodeWaitForEvent(retiringEvent,value:1);retiringBlock.commit();defer{retiringEvent.signaledValue=1}
        let retiringCompletion=Completion<CityPracticeStage.MetalCompletion>()
        let retiring=try need(stage.submitVehicleMetal(restarted,sourceUniform:dry,width:size,height:size,descriptor:target.descriptor,completion:retiringCompletion.set),"actual retiring command")
        try stage.retire();try reject(restarted)
        retiringEvent.signaledValue=1
        let closed=try retiringCompletion.wait()
        try require(closed.completed && closed.id==retiring.id && stage.readout.phase == .retired && stage.readout.physicsHeightBytes==0 && stage.readout.visualHeightBytes==0,
                    "retired stage releases its owners, actual committed Metal command completes against only old immutable receipt")
        try other.retire()
        print("CITY_STAGE_ACTUAL_METAL_PASS carChangedColorPixels=\(colorChanged.count) carChangedDepthPixels=\(depthChanged.count) opaqueInterior=\(interior) geometryBytes=1561024 groundTextureBaseBytes=5430080 stalePartialUncommitted=1 boundedOneInFlight=1 actualSharedPass=1; offscreen macOS only, not iPhone runtime")
    }
}
