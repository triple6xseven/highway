import Foundation
import Metal
import CryptoKit

/// Real Mac offscreen perspective stage, using exact original source
/// boot uniforms and real three native libraries. No CPU substitute.
@main enum CityStageChaseMetalChecks {
    struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    struct Original:Decodable {
        struct Row:Decodable {let tick,width,height:Int,permitted:Bool,uniform:[[Float]]?,materialAllowed:Bool?}
        struct Trace:Decodable {let name:String,rows:[Row]}
        let pin,tree:String,traces:[Trace]
    }
    static func require(_ value:Bool,_ why:String)throws {if !value{throw Failure(why)}}
    static func need<T>(_ value:T?,_ why:String)throws->T {guard let value else{throw Failure(why)};return value}
    final class Completion<T:Sendable>:@unchecked Sendable {
        private let semaphore=DispatchSemaphore(value:0),lock=NSLock()
        private var value:T?
        func set(_ v:T){lock.lock();value=v;lock.unlock();semaphore.signal()}
        var received:Bool {lock.lock();defer{lock.unlock()};return value != nil}
        func wait()throws->T {
            guard semaphore.wait(timeout:.now()+20) == .success else{throw Failure("actual Metal completion timeout")}
            lock.lock();defer{lock.unlock()};return try CityStageChaseMetalChecks.need(value,"actual completion")
        }
    }
    struct Target {
        let width,height:Int
        let color,depth:MTLTexture
        let descriptor:MTLRenderPassDescriptor
        var rowBytes:Int {(width*4+255)/256*256}
        init(device:MTLDevice,width:Int,height:Int)throws {
            self.width=width;self.height=height
            func texture(_ format:MTLPixelFormat)throws->MTLTexture {
                let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:width,height:height,mipmapped:false)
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
        let row=t.rowBytes,count=row*t.height
        let col=try need(device.makeBuffer(length:count,options:.storageModeShared),"readback color"),dep=try need(device.makeBuffer(length:count,options:.storageModeShared),"readback depth")
        let cmd=try need(queue.makeCommandBuffer(),"readback command"),blit=try need(cmd.makeBlitCommandEncoder(),"readback blit")
        for (src,dst) in [(t.color,col),(t.depth,dep)] {
            blit.copy(from:src,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:t.width,height:t.height,depth:1),
                      to:dst,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:count)
        }
        blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
        try require(cmd.status == .completed,"actual color/depth readback: \(String(describing:cmd.error))")
        // Rectangular exact drawable dimensions need padded GPU row strides.
        // Compare only real pixels: uninitialized padding is not evidence.
        func packed(_ buffer:MTLBuffer)->Data {
            var bytes=Data();bytes.reserveCapacity(t.width*t.height*4)
            for y in 0..<t.height {bytes.append(buffer.contents().advanced(by:y*row).assumingMemoryBound(to:UInt8.self),count:t.width*4)}
            return bytes
        }
        return .init(color:packed(col),depth:packed(dep))
    }
    static func changed(_ a:Data,_ b:Data)->Int {
        precondition(a.count==b.count)
        return stride(from:0,to:a.count,by:4).reduce(0){n,i in n+((0..<4).contains(where:{a[i+$0] != b[i+$0]}) ? 1:0)}
    }
    // First actual Apple GPU repeat gate diagnostic only. Render/readback
    // bytes and strict acceptance predicate are not changed. Always write to
    // stderr because an uncaught Swift test failure can truncate stdout.
    static func report(_ line:String) {FileHandle.standardError.write(Data((line+"\n").utf8))}
    static func sha(_ bytes:Data)->String {SHA256.hash(data:bytes).map{String(format:"%02x",$0)}.joined()}
    static func word(_ bytes:Data,_ i:Int)->UInt32 {
        UInt32(bytes[i]) | UInt32(bytes[i+1])<<8 | UInt32(bytes[i+2])<<16 | UInt32(bytes[i+3])<<24
    }
    static func readbackDifference(_ name:String,_ a:Data,_ b:Data,width:Int,height:Int,depth:Bool) {
        guard a.count==width*height*4,b.count==a.count else{report("CITY_CHASE_GPU_REPEAT_DIAGNOSTIC name=\(name) invalid lengths=\(a.count)/\(b.count) expected=\(width*height*4)");return}
        var pixels=0,bytes=0,minX=width,maxX = -1,minY=height,maxY = -1,maxByte=0
        var finiteA=0,finiteB=0,clearDepthA=0,clearDepthB=0,coveredA=0,coveredB=0,maxDepthDelta=0.0,depthAbove=0,depthBelow=0
        var samples=[String]()
        for i in stride(from:0,to:a.count,by:4) {
            let aw=word(a,i),bw=word(b,i),x=(i/4)%width,y=(i/4)/width
            if depth {
                let fa=Float(bitPattern:aw),fb=Float(bitPattern:bw)
                if fa.isFinite{finiteA+=1};if fb.isFinite{finiteB+=1}
                if fa==1{clearDepthA+=1};if fb==1{clearDepthB+=1}
                if fa.isFinite && fa<1{coveredA+=1};if fb.isFinite && fb<1{coveredB+=1}
                if fa.isFinite && fb.isFinite {maxDepthDelta=max(maxDepthDelta,abs(Double(fa)-Double(fb)));if fa>fb{depthAbove+=1};if fa<fb{depthBelow+=1}}
            }else{if a[i+3]>0{coveredA+=1};if b[i+3]>0{coveredB+=1}}
            guard aw != bw else{continue}
            pixels+=1;minX=min(minX,x);maxX=max(maxX,x);minY=min(minY,y);maxY=max(maxY,y)
            for k in 0..<4{let delta=abs(Int(a[i+k])-Int(b[i+k]));if delta != 0{bytes+=1;maxByte=max(maxByte,delta)}}
            if samples.count<8 {
                if depth{samples.append("\(x),\(y):\(String(aw,radix:16))/\(String(bw,radix:16))=\(Float(bitPattern:aw))/\(Float(bitPattern:bw))")}
                else{samples.append("\(x),\(y):\(Array(a[i..<(i+4)]))/\(Array(b[i..<(i+4)]))")}
            }
        }
        report("CITY_CHASE_GPU_REPEAT_DIAGNOSTIC name=\(name) size=\(width)x\(height) equal=\(a==b) shaA=\(sha(a)) shaB=\(sha(b)) changedPixels=\(pixels) changedBytes=\(bytes) maxByteDelta=\(maxByte) bbox=\(minX),\(minY)..\(maxX),\(maxY) covered=\(coveredA)/\(coveredB) finiteDepth=\(finiteA)/\(finiteB) clearDepth=\(clearDepthA)/\(clearDepthB) maxDepthDelta=\(maxDepthDelta) depthAboveBelow=\(depthAbove)/\(depthBelow) samples=\(samples.joined(separator:";"))")
    }
    @MainActor static func main()throws {
        let a=CommandLine.arguments
        try require(a.count==14,"actual world/placement/Palm/terrain/textures/stock/ZXC assets, three metallibs and original shared Chase source")
        func url(_ i:Int)->URL {URL(fileURLWithPath:a[i])}
        func bytes(_ u:URL)throws->Data {try Data(contentsOf:u)}
        func t(_ n:String)throws->Data {try bytes(url(5).appendingPathComponent(n))}
        let resources=try CityStageAssets(world:bytes(url(1)),placement:bytes(url(2)),palmDescriptor:bytes(url(3)),palmPackageRoot:url(4),terrainManifest:t("TerrainManifest.json"),terrainVertices:t("TerrainVertices.bin"),terrainIndices:t("TerrainIndices.bin"),terrainVertexShader:t("TerrainVertex.glsl"),terrainFragmentShader:t("TerrainFragment.glsl"))
        let stock=try JSONDecoder().decode(StockTerrainFixture.self,from:bytes(url(7))),source=try JSONDecoder().decode(Original.self,from:bytes(url(13)))
        try require(source.pin==CityTileGrid.sourceRevision && source.tree==CityTileGrid.sourceTree,"original exact source witness")
        let fixedDry=try CityStockTerrainUniforms(need(stock.frames.first{$0.name=="dry"},"actual source fixed material").uniform)
        func initial(_ orientation:String)throws->Original.Row {
            let row=try need(source.traces.first{$0.name=="orbital-cross-park/"+orientation}?.rows.first,"original source initial camera")
            try require(row.tick==0 && row.permitted && row.materialAllowed==true,"actual initial source material qualified")
            return row
        }
        let wide=try initial("landscape"),tall=try initial("portrait"),uniform=try need(wide.uniform,"actual landscape material"),portraitUniform=try need(tall.uniform,"actual portrait material")
        let device=try need(MTLCreateSystemDefaultDevice(),"actual Metal device"),queue=try need(device.makeCommandQueue(),"actual queue"),ground=try device.makeLibrary(URL:url(10)),palm=try device.makeLibrary(URL:url(11)),vehicle=try device.makeLibrary(URL:url(12))
        let stage=try CityPracticeStage.open(resources),other=try CityPracticeStage.open(resources)
        let landscape=try Target(device:device,width:wide.width,height:wide.height),portrait=try Target(device:device,width:tall.width,height:tall.height),square=try Target(device:device,width:512,height:512)
        func sample(_ stage:CityPracticeStage,_ target:Target,reset:Bool=true)throws->CityStageChaseFrame {
            try need(stage.sampleChase(need(stage.frame(reducedMotion:true),"actual committed scenery"),displaySeconds:0,resetView:reset,width:target.width,height:target.height),"actual current source cut")
        }
        func install(_ f:CityStageChaseFrame,_ target:Target,_ u:[[Float]])throws->UUID? {
            try stage.installChaseMetal(f,sourceUniform:u,width:target.width,height:target.height,device:device,queue:queue,groundLibrary:ground,palmLibrary:palm,vehicleLibrary:vehicle,textureFolder:url(6),baseURL:url(8),sidecarURL:url(9))
        }
        func render(_ f:CityStageChaseFrame,_ target:Target,_ u:[[Float]])throws->(Image,CityPracticeStage.ChaseMetalSubmission) {
            let before=stage.readout,box=Completion<CityPracticeStage.MetalCompletion>()
            let r=try need(stage.submitChaseMetal(f,sourceUniform:u,width:target.width,height:target.height,descriptor:target.descriptor,completion:box.set),"actual stage perspective scene+car command")
            let c=try box.wait()
            try require(c.completed && c.id==r.id && c.tick==r.tick && r.tick==before.snapshot.ticks,"actual separate GPU completion of exact submitted frame")
            try require(r.viewID==f.viewID && r.vehicle.chaseViewID==f.viewID && r.vehicle.reference == .qualifiedChase && r.geometryBytes==1561024 && r.vehicle.actualBufferBytes==1415328 && r.vehicle.uniformBytes==1056 &&
                        r.terrain.textureBaseBytes==5430080 && r.terrain.patchIDs.count==16 && r.physicalPalmIDs.count==12 && r.palms.siteIDs.count==12 && r.vehicle.opaqueDraws==5 && r.vehicle.opticalDraws==1,
                        "actual matched source scene/car receipts, copied values not escaping encoder")
            try require(stage.readout==before,"actual GPU command/readback never updates native physics")
            return (try readback(target,device:device,queue:queue),r)
        }
        func stale(_ f:CityStageChaseFrame,_ target:Target)throws {
            let box=Completion<CityPracticeStage.MetalCompletion>(),before=stage.readout
            try require(try stage.submitChaseMetal(f,sourceUniform:[],width:target.width,height:target.height,descriptor:target.descriptor,completion:box.set)==nil && !box.received && stage.readout==before,"stale/foreign stage frame denied before material, command or callback")
        }
        let initialView=try sample(stage,landscape),foreign=try sample(other,landscape)
        try require(try install(foreign,landscape,[])==nil,"foreign stage cannot install actual scene/car owner")
        let owner=try need(install(initialView,landscape,uniform),"one actual private pair")
        do{_=try install(initialView,landscape,uniform);throw Failure("duplicate GPU pair allocated")}catch CityStageError.metalAlreadyInstalled{}
        let (full,first)=try render(initialView,landscape,uniform),(repeatImage,repeatReceipt)=try render(initialView,landscape,uniform)
        // Preserve the actual two original render calls and the exact
        // previous conjunction. Inspect each component on real GPU bytes;
        // never tolerate a changed pixel or retry a failed render as success.
        report("CITY_CHASE_GPU_REPEAT_RECEIPTS device=\(device.name) unifiedMemory=\(device.hasUnifiedMemory) colorEqual=\(full.color==repeatImage.color) depthEqual=\(full.depth==repeatImage.depth) installedOwner=\(owner) firstOwner=\(first.ownerID) secondOwner=\(repeatReceipt.ownerID) firstOwnerMatch=\(first.ownerID==owner) secondOwnerMatch=\(repeatReceipt.ownerID==owner) firstCarOwner=\(first.vehicle.ownerID) secondCarOwner=\(repeatReceipt.vehicle.ownerID) carOwnerMatch=\(first.vehicle.ownerID==repeatReceipt.vehicle.ownerID) firstID=\(first.id) secondID=\(repeatReceipt.id) distinctSubmission=\(first.id != repeatReceipt.id) firstView=\(first.viewID) secondView=\(repeatReceipt.viewID) initialView=\(initialView.viewID) currentTick=\(stage.readout.snapshot.ticks) rowBytes=\(landscape.rowBytes)")
        readbackDifference("first-vs-second-color",full.color,repeatImage.color,width:landscape.width,height:landscape.height,depth:false)
        readbackDifference("first-vs-second-depth",full.depth,repeatImage.depth,width:landscape.width,height:landscape.height,depth:true)
        if full != repeatImage {
            // No third draw and no modification of the failed images: a
            // second blit of the exact current target distinguishes unstable
            // readback from a real repeat-render difference. Even identical
            // reread never rescues the original strict failed comparison.
            do {
                let reread=try readback(landscape,device:device,queue:queue)
                readbackDifference("second-vs-reread-color",repeatImage.color,reread.color,width:landscape.width,height:landscape.height,depth:false)
                readbackDifference("second-vs-reread-depth",repeatImage.depth,reread.depth,width:landscape.width,height:landscape.height,depth:true)
            }catch{report("CITY_CHASE_GPU_REPEAT_DIAGNOSTIC reread failed=\(error)")}
        }
        try require(full==repeatImage && first.ownerID==owner && repeatReceipt.ownerID==owner && first.vehicle.ownerID==repeatReceipt.vehicle.ownerID && first.id != repeatReceipt.id,"same source joint perspective repeated actual readback and GPU owner")
        let sceneOnly=Completion<Bool>()
        try require(try stage.sceneryOnlyChaseForMetalTest(initialView,sourceUniform:uniform,width:landscape.width,height:landscape.height,descriptor:landscape.descriptor,completion:sceneOnly.set)==true,"actual same private scene-only control")
        try require(try sceneOnly.wait(),"actual scene-only completed")
        let scene=try readback(landscape,device:device,queue:queue),colorChanged=changed(full.color,scene.color),depthChanged=changed(full.depth,scene.depth)
        try require(colorChanged>100 && depthChanged>100 && colorChanged<landscape.width*landscape.height/2 && depthChanged<landscape.width*landscape.height/2,"actual stock car visible with depth over same actual terrain/Palm; no different clear")
        let (seed,_)=try render(initialView,landscape,uniform),failed=Completion<CityPracticeStage.MetalCompletion>()
        let frozen=stage.readout
        stage.invalidateNextMetalSceneForTest()
        do{_=try stage.submitChaseMetal(initialView,sourceUniform:uniform,width:landscape.width,height:landscape.height,descriptor:landscape.descriptor,completion:failed.set);throw Failure("stale actual shared partial command committed")}
        catch CityVehicleDrawError.staleAfterScene{}
        try require(try readback(landscape,device:device,queue:queue)==seed && !failed.received && stage.readout==frozen,"actual stale-after-scene discarded private uncommitted command; both real target readbacks unchanged")
        try stale(initialView,landscape);try stale(foreign,landscape)
        let refreshed=try sample(stage,landscape)
        landscape.descriptor.colorAttachments[0].loadAction = .load
        do{_=try stage.submitChaseMetal(refreshed,sourceUniform:uniform,width:landscape.width,height:landscape.height,descriptor:landscape.descriptor,completion:failed.set);throw Failure("invalid actual pass attachment admitted")}
        catch CityVehicleDrawError.invalidPass{}
        landscape.descriptor.colorAttachments[0].loadAction = .clear
        try require(try readback(landscape,device:device,queue:queue)==seed && !failed.received,"invalid real pass produces no scene or clear")
        let (_,refreshedReceipt)=try render(refreshed,landscape,uniform)
        try require(refreshedReceipt.ownerID==owner && refreshedReceipt.vehicle.ownerID==first.vehicle.ownerID,"same-tick sample does not allocate geometry")
        let portraitView=try sample(stage,portrait),(_,portraitReceipt)=try render(portraitView,portrait,portraitUniform)
        try require(portraitReceipt.ownerID==owner && portraitReceipt.vehicle.ownerID==first.vehicle.ownerID,"actual portrait drawable uses same real resource pair")
        try stale(refreshed,landscape)
        // Actual old sector and new shared perspective use the same pair.
        let fixedFrame=try need(stage.sampleVehiclePose(need(stage.frame(reducedMotion:true),"actual fixed sector scene"),displaySeconds:0),"actual fixed sector pose")
        try stale(portraitView,portrait)
        let fixedBox=Completion<CityPracticeStage.MetalCompletion>()
        let fixed=try need(stage.submitVehicleMetal(fixedFrame,sourceUniform:fixedDry,width:512,height:512,descriptor:square.descriptor,completion:fixedBox.set),"actual existing sector pass reuses Chase-installed pair")
        try require(try fixedBox.wait().completed && fixed.ownerID==owner && fixed.vehicle.ownerID==first.vehicle.ownerID,"same native resource pair across real fixed and Chase submits")
        do{_=try sample(stage,landscape,reset:false);throw Failure("fixed→Chase unobserved camera interval accepted")}
        catch CityChaseError.resetRequired{}
        let again=try sample(stage,landscape),(_,againReceipt)=try render(again,landscape,uniform)
        try require(againReceipt.ownerID==owner && againReceipt.vehicle.ownerID==first.vehicle.ownerID,"new explicit source cut reuses both actual owners")
        // Hold one actual queued command while switching lane and restarting.
        // It must block another real sector command and new resource install.
        let event=try need(device.makeSharedEvent(),"actual shared-event flight gate"),block=try need(queue.makeCommandBuffer(),"actual queue blocker")
        block.encodeWaitForEvent(event,value:1);block.commit();defer{event.signaledValue=1}
        let delayed=Completion<CityPracticeStage.MetalCompletion>()
        let pending=try need(stage.submitChaseMetal(again,sourceUniform:uniform,width:landscape.width,height:landscape.height,descriptor:landscape.descriptor,completion:delayed.set),"actual pending shared command")
        let whilePending=try need(stage.sampleVehiclePose(need(stage.frame(reducedMotion:true),"actual fixed scene while Chase in flight"),displaySeconds:0),"actual fixed pose while Chase in flight")
        do{_=try stage.submitVehicleMetal(whilePending,sourceUniform:fixedDry,width:512,height:512,descriptor:square.descriptor,completion:failed.set);throw Failure("different lane bypassed one actual outstanding GPU command")}
        catch CityStageError.gpuBusy{}
        try stage.restart();let restarted=try sample(stage,landscape)
        do{_=try install(restarted,landscape,uniform);throw Failure("new owner allocated before old shared command drained")}
        catch CityStageError.gpuBusy{}
        event.signaledValue=1
        let done=try delayed.wait()
        try require(done.completed && done.id==pending.id && stage.readout.snapshot.ticks==0 && !failed.received,"old completion belongs only to original submitted command")
        try stale(again,landscape)
        let newID=try need(install(restarted,landscape,uniform),"new actual fresh pair after drain"),(_,newReceipt)=try render(restarted,landscape,uniform)
        try require(newID != owner && newReceipt.ownerID==newID && newReceipt.vehicle.ownerID != first.vehicle.ownerID,"fresh independent pose-owned resources after old drain")
        try stage.retire();try stale(restarted,landscape);try other.retire()
        print("CITY_STAGE_ACTUAL_SHARED_CHASE_METAL_PASS sourceView=landscape+portrait carChangedColorPixels=\(colorChanged) carChangedDepthPixels=\(depthChanged) samePrivatePair=1 stalePartialUncommitted=1 oneInFlightAcrossLanes=1 actualSharedEncoder=1; offscreen macOS only, not physical iPhone")
    }
}
