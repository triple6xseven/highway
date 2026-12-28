import Foundation
import AppKit
import Metal
import QuartzCore

/// Distinct real macOS drawable gate: actual CAMetalLayer backed by a
/// visible AppKit window, real private stage scene+car command, actual
/// platform input reducer/transport with virtual identities (not UITouch).
/// An unavailable WindowServer/GPU/display fails this gate. No fallback.
@main enum CityStageDrawableChecks {
    struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    struct Original:Decodable {
        struct Row:Decodable {let tick,width,height:Int,permitted:Bool,uniform:[[Float]]?,materialAllowed:Bool?}
        struct Trace:Decodable {let name:String,rows:[Row]}
        let pin,tree:String,traces:[Trace]
    }
    final class Receipt<T:Sendable>:@unchecked Sendable {
        private let lock=NSLock()
        private var values:[T]=[]
        func set(_ value:T){lock.lock();defer{lock.unlock()};values.append(value)}
        var all:[T] {lock.lock();defer{lock.unlock()};return values}
    }
    static func require(_ value:Bool,_ why:String)throws {if !value{throw Failure(why)}}
    static func need<T>(_ value:T?,_ why:String)throws->T {guard let value else{throw Failure(why)};return value}
    @MainActor static func wait<T:Sendable>(_ receipt:Receipt<T>,_ why:String)async throws->T {
        let deadline=ProcessInfo.processInfo.systemUptime+20
        while receipt.all.isEmpty && ProcessInfo.processInfo.systemUptime<deadline {
            // Actual window/display event delivery, never wait on Metal on
            // the main actor. An actual hidden/nonpresenting layer fails.
            while let event=NSApp.nextEvent(matching:.any,until:Date(),inMode:.default,dequeue:true){NSApp.sendEvent(event)}
            NSApp.updateWindows()
            try await Task.sleep(nanoseconds:5_000_000)
        }
        return try need(receipt.all.first,why)
    }
    @MainActor static func main() async throws {
        let a=CommandLine.arguments
        try require(a.count==14,"actual world/placement/Palm/terrain/textures/stock/ZXC assets, three metallibs and original shared Chase source")
        func url(_ i:Int)->URL {URL(fileURLWithPath:a[i])}
        func bytes(_ u:URL)throws->Data {try Data(contentsOf:u)}
        func t(_ n:String)throws->Data {try bytes(url(5).appendingPathComponent(n))}
        let resources=try CityStageAssets(world:bytes(url(1)),placement:bytes(url(2)),palmDescriptor:bytes(url(3)),palmPackageRoot:url(4),terrainManifest:t("TerrainManifest.json"),terrainVertices:t("TerrainVertices.bin"),terrainIndices:t("TerrainIndices.bin"),terrainVertexShader:t("TerrainVertex.glsl"),terrainFragmentShader:t("TerrainFragment.glsl"))
        let original=try JSONDecoder().decode(Original.self,from:bytes(url(13)))
        try require(original.pin==CityTileGrid.sourceRevision && original.tree==CityTileGrid.sourceTree,"original exact source witness")
        let source=try need(original.traces.first{$0.name=="orbital-cross-park/landscape"}?.rows.first,"source approved stock boot view")
        try require(source.tick==0 && source.permitted && source.materialAllowed==true,"actual initial source material qualified")
        let w=source.width,h=source.height,boot=try need(source.uniform,"approved legacy clear material")
        let device=try need(MTLCreateSystemDefaultDevice(),"actual Metal device"),queue=try need(device.makeCommandQueue(),"actual queue"),ground=try device.makeLibrary(URL:url(10)),palm=try device.makeLibrary(URL:url(11)),vehicle=try device.makeLibrary(URL:url(12))
        let stage=try CityPracticeStage.open(resources),other=try CityPracticeStage.open(resources),touch=CityStageTouchFixture(stage)
        let direct=try CityVehicleSession(archive:CityTileArchive(data:resources.world),referenceTrig:.platform)
        let application=NSApplication.shared
        _=application.setActivationPolicy(.regular);application.finishLaunching()
        let rect=NSRect(x:0,y:0,width:CGFloat(w),height:CGFloat(h)),window=NSWindow(contentRect:rect,styleMask:[.titled,.closable],backing:.buffered,defer:false)
        let host=NSView(frame:rect),layer=CAMetalLayer()
        host.wantsLayer=true;host.layer=layer;window.contentView=host
        layer.device=device;layer.pixelFormat = .bgra8Unorm_srgb;layer.framebufferOnly=true
        layer.maximumDrawableCount=2;layer.allowsNextDrawableTimeout=true;layer.contentsScale=1
        layer.frame=host.bounds;layer.drawableSize=CGSize(width:CGFloat(w),height:CGFloat(h))
        window.title="Highway actual Metal drawable verification";window.center();window.makeKeyAndOrderFront(nil)
        application.activate(ignoringOtherApps:true);application.updateWindows()
        defer{window.orderOut(nil)}
        try require(window.isVisible && host.layer === layer && host.window === window,"actual active window owns the drawable layer")
        func depth(_ format:MTLPixelFormat = .depth32Float)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false)
            d.storageMode = .private;d.usage = .renderTarget
            return try need(device.makeTexture(descriptor:d),"actual persistent depth target")
        }
        let target=try depth(),wrongDepth=try depth(.bgra8Unorm_srgb)
        func sample(_ owner:CityPracticeStage)throws->CityStageChaseFrame {
            try need(owner.sampleChase(need(owner.frame(reducedMotion:true),"actual current committed scene"),displaySeconds:0,resetView:true,width:w,height:h),"actual reduced-motion source cut")
        }
        func material(_ frame:CityStageChaseFrame)->[[Float]] {
            // Fixed original admitted clear boot material only, with the
            // actual sealed Chase eye and actual vehicle braking. This is
            // not a qualification of new dynamic atmosphere/tide/traffic.
            let e=frame.camera.view.eye
            var u=boot;u[0]=[Float(e.x),Float(e.y),Float(e.z),0];u[9]=[Float(frame.camera.pose.braking),0,0,0];return u
        }
        let initial=try sample(stage),foreign=try sample(other)
        let owner=try need(stage.installChaseMetal(initial,sourceUniform:boot,width:w,height:h,device:device,queue:queue,groundLibrary:ground,palmLibrary:palm,vehicleLibrary:vehicle,textureFolder:url(6),baseURL:url(8),sidecarURL:url(9),drawableLayer:layer),"actual private installed pair")
        let absent=Receipt<CityPracticeStage.MetalCompletion>(),absentPresent=Receipt<CityPracticeStage.MetalPresentation>()
        func refused(_ view:CityStageChaseFrame,_ why:String)throws {
            let acquires=stage.actualDrawableAcquisitionsForTest,presents=stage.actualPresentationRequestsForTest,before=stage.readout
            try require(try stage.submitChaseDrawable(view,sourceUniform:[],layer:layer,depthTexture:target,completion:absent.set,presented:absentPresent.set)==nil && stage.actualDrawableAcquisitionsForTest==acquires && stage.actualPresentationRequestsForTest==presents && stage.readout==before,why)
        }
        try refused(initial,"paused current frame cannot acquire an actual drawable")
        let dt=TickClock.stepSeconds,gasRight=NativeArrowCommand(steer:1,throttle:1,brake:0,handbrake:0,nitro:false),gasOnly=NativeArrowCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:false)
        try touch.beginRide();let staleRun=try need(touch.run,"initial virtual input run")
        try refused(initial,"same-tick resume retires paused view");try refused(foreign,"foreign stage cannot acquire actual drawable")
        try require(touch.begin(1,.gas) && touch.begin(2,.right) && touch.liveCount==2,"simultaneous virtual gas and steering contact ownership")
        try require(try need(touch.advance(dt/2),"fractional tick").due==0 && touch.samples==0,"due-zero does not sample the actual reducer")
        func touched(_ seconds:Double,_ n:Int,_ input:NativeArrowCommand)throws {
            let count=touch.samples,actual=try need(touch.advance(seconds),"real native tick batch")
            for _ in 0..<n{_=try direct.step(CityStageTouchFixture.physical(input),lease:direct.lease)}
            try require(actual.due==n && actual.committed==n && touch.samples==count+1 && touch.last==input && actual.readout.snapshot==direct.snapshot,"one actual reducer sample, independent native state")
        }
        try touched(dt/2,1,gasRight);touch.end(2)
        try require(touch.liveCount==1 && touch.trackedCount==1,"release steering, gas remains")
        try touched(3*dt,3,gasOnly)
        let preInterrupt=try sample(stage),before=stage.readout.snapshot;touch.interrupt()
        try require(touch.liveCount==0 && touch.trackedCount==0 && stage.readout.phase == .paused(.focusLost) && stage.readout.snapshot==before,"interrupted actual virtual hold retires run without changing physics")
        touch.end(1,.cancelled);touch.finish()
        try require(stage.advance(seconds:dt,run:staleRun,sampleInput:{throw Failure("old input consumed")})==nil,"old focus callback denied")
        try refused(preInterrupt,"focus change denies old actual drawable frame")
        try require(try touch.resume(),"explicit actual resume");try touched(dt,1,.neutral)
        let neutral=try sample(stage),u=material(neutral)
        try refused(preInterrupt,"old interrupted frame still denied after resume")
        try require(neutral.camera.pose.snapshot==direct.snapshot && neutral.readout.snapshot==direct.snapshot,"real resumed neutral native pose is the drawable authority")
        let initialAcquires=stage.actualDrawableAcquisitionsForTest,initialPresents=stage.actualPresentationRequestsForTest
        let foreignLayer=CAMetalLayer();foreignLayer.device=device;foreignLayer.pixelFormat = .bgra8Unorm_srgb
        foreignLayer.allowsNextDrawableTimeout=true;foreignLayer.drawableSize=layer.drawableSize
        do{_=try stage.submitChaseDrawable(neutral,sourceUniform:u,layer:foreignLayer,depthTexture:target,completion:absent.set,presented:absentPresent.set);throw Failure("foreign matching layer acquired an actual drawable")}
        catch CityVehicleDrawError.invalidPass{}
        func invalidPass(_ depth:MTLTexture)throws {
            do{_=try stage.submitChaseDrawable(neutral,sourceUniform:u,layer:layer,depthTexture:depth,completion:absent.set,presented:absentPresent.set);throw Failure("invalid actual layer/depth admitted")}
            catch CityVehicleDrawError.invalidPass{}
        }
        layer.drawableSize=CGSize(width:CGFloat(w-1),height:CGFloat(h));try invalidPass(target);layer.drawableSize=CGSize(width:CGFloat(w),height:CGFloat(h))
        layer.pixelFormat = .bgra8Unorm;try invalidPass(target);layer.pixelFormat = .bgra8Unorm_srgb
        try invalidPass(wrongDepth)
        var wrongEye=u;wrongEye[0][0]+=1
        do{_=try stage.submitChaseDrawable(neutral,sourceUniform:wrongEye,layer:layer,depthTexture:target,completion:absent.set,presented:absentPresent.set);throw Failure("wrong material acquired a drawable")}
        catch CityCompositeError.invalidView{}
        try require(stage.actualDrawableAcquisitionsForTest==initialAcquires && stage.actualPresentationRequestsForTest==initialPresents,"foreign layer, wrong extent, format, depth and material rejected before actual acquisition")
        let complete=Receipt<CityPracticeStage.MetalCompletion>(),presented=Receipt<CityPracticeStage.MetalPresentation>()
        let first=try need(stage.submitChaseDrawable(neutral,sourceUniform:u,layer:layer,depthTexture:target,completion:complete.set,presented:presented.set),"actual neutral pose drawable submission")
        let done=try await wait(complete,"actual complete callback missing"),shown=try await wait(presented,"actual presentedTime callback missing")
        try require(first.commandIdentity.presentationRequested && first.ownerID==owner && first.tick==direct.snapshot.ticks && first.viewID==neutral.viewID && first.vehicle.chaseViewID==neutral.viewID && done.identity==first.commandIdentity && done.completed && shown.identity==first.commandIdentity && shown.presentedTime.isFinite && shown.presentedTime>0 && stage.readout.snapshot==direct.snapshot && stage.actualDrawableAcquisitionsForTest==initialAcquires+1 && stage.actualPresentationRequestsForTest==initialPresents+1,"actual native neutral-resume pose, exact joint scene/car/encoder, command terminal and separate real display receipt")
        try require(try touch.begin(3,.gas),"fresh touch restores gas");try touched(dt,1,gasOnly);touch.end(3);touch.finish()
        let fresh=try sample(stage),freshU=material(fresh)
        try refused(neutral,"same native owner, stale displayed view denied")
        // Force actual CAMetalLayer exhaustion using its real two slots. The
        // test (not runtime) holds them; stage performs one bounded acquire
        // and must not present/commit. No fake drawable or nil injection.
        try autoreleasepool {
            // The compositor may retain the currently displayed slot. Hold
            // every actually returned slot, not an assumed pool occupancy.
            var held:[CAMetalDrawable]=[]
            for _ in 0..<layer.maximumDrawableCount {
                guard let next=layer.nextDrawable()else{break}
                try require(next.layer === layer && !held.contains(where:{$0 === next}),"distinct genuine drawable pool identity")
                held.append(next)
            }
            try require(!held.isEmpty,"at least one actual drawable pool slot needed")
            let acquire=stage.actualDrawableAcquisitionsForTest,present=stage.actualPresentationRequestsForTest
            try withExtendedLifetime(held) {
                do{_=try stage.submitChaseDrawable(fresh,sourceUniform:freshU,layer:layer,depthTexture:target,completion:absent.set,presented:absentPresent.set);throw Failure("exhausted actual pool submitted")}
                catch CityStageError.drawableUnavailable{}
                try require(stage.actualDrawableAcquisitionsForTest==acquire+1 && stage.actualPresentationRequestsForTest==present,"actual nil drawable timeout: only one acquisition, no present")
            }
        }
        let beforePartial=stage.readout,priorAcquisition=stage.actualDrawableAcquisitionsForTest,priorPresent=stage.actualPresentationRequestsForTest
        stage.invalidateNextMetalSceneForTest()
        do{_=try stage.submitChaseDrawable(fresh,sourceUniform:freshU,layer:layer,depthTexture:target,completion:absent.set,presented:absentPresent.set);throw Failure("stale actual private scene presented")}
        catch CityVehicleDrawError.staleAfterScene{}
        try require(stage.actualDrawableAcquisitionsForTest==priorAcquisition+1 && stage.actualPresentationRequestsForTest==priorPresent && stage.readout==beforePartial,"actual acquired target after partial stale scene is discarded without present or physics mutation")
        try refused(fresh,"invalidated shared actual view remains stale")
        let current=try sample(stage),currentU=material(current)
        let event=try need(device.makeSharedEvent(),"actual shared-event flight gate"),block=try need(queue.makeCommandBuffer(),"actual queue blocker")
        block.encodeWaitForEvent(event,value:1);block.commit();defer{event.signaledValue=1}
        let pendingComplete=Receipt<CityPracticeStage.MetalCompletion>(),pendingPresent=Receipt<CityPracticeStage.MetalPresentation>(),drained=Receipt<CityPracticeStage.MetalDrainReceipt>()
        let pending=try need(stage.submitChaseDrawable(current,sourceUniform:currentU,layer:layer,depthTexture:target,completion:pendingComplete.set,presented:pendingPresent.set),"actual queued drawable owns current native pose")
        let acquire=stage.actualDrawableAcquisitionsForTest,present=stage.actualPresentationRequestsForTest
        do{_=try stage.submitChaseDrawable(current,sourceUniform:currentU,layer:layer,depthTexture:target,completion:absent.set,presented:absentPresent.set);throw Failure("one-flight gate acquired second drawable")}
        catch CityStageError.gpuBusy{}
        try require(stage.actualDrawableAcquisitionsForTest==acquire && stage.actualPresentationRequestsForTest==present && pending.tick==direct.snapshot.ticks,"busy path never acquires an extra actual drawable")
        let closing=try stage.beginRetire(onDrained:drained.set)
        try require(stage.readout.phase == .retired && stage.readout.physicsHeightBytes==0 && stage.readout.visualHeightBytes==0 && pendingComplete.all.isEmpty && pendingPresent.all.isEmpty && drained.all.isEmpty,"two-phase retire immediately drops physical/visual admission, retains real old flight until terminal")
        try refused(current,"retired stage cannot acquire actual drawable")
        event.signaledValue=1
        let terminal=try await wait(pendingComplete,"old actual command did not terminal"),drain=try await wait(drained,"MainActor exact old-owner drain callback missing"),secondShown=try await wait(pendingPresent,"old actual drawable did not independently present")
        try require(terminal.completed && terminal.identity==pending.commandIdentity && drain.id==closing && drain.stageID==pending.commandIdentity.stageID && drain.closingEpoch==pending.commandIdentity.frameEpoch && drain.terminal==terminal && secondShown.identity==pending.commandIdentity && secondShown.presentedTime>=shown.presentedTime && pendingComplete.all.count==1 && pendingPresent.all.count==1 && drained.all.count==1 && complete.all.count==1 && presented.all.count==1 && absent.all.isEmpty && absentPresent.all.isEmpty,"one terminal, one exact old generation drain, independently observed actual shown time, zero discarded/stale callback")
        let emptyDrain=Receipt<CityPracticeStage.MetalDrainReceipt>(),id=try other.beginRetire(onDrained:emptyDrain.set)
        try require(emptyDrain.all.isEmpty,"no-flight retire also returns before asynchronous callback")
        let empty=try await wait(emptyDrain,"no-flight actual stage retire callback missing")
        try require(empty.id==id && empty.stageID != drain.stageID && empty.terminal==nil && emptyDrain.all.count==1,"no-flight retirement never invents a command or old owner")
        _=try direct.retire(lease:direct.lease)
        print("CITY_STAGE_ACTUAL_DRAWABLE_PASS actualMainWindow=1 actualJointCommands=2 actualDisplayReceipts=2 exactNeutralResumeTick=\(first.tick) exactFreshTouchTick=\(pending.tick) oneFlight=1 actualPoolTimeout=1 stalePartialNoPresent=1 retiredDrain=1; macOS drawable and virtual reducer, not physical iPhone touch/FPS")
    }
}
