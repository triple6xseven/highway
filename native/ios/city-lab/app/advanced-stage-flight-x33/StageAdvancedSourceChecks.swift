import Foundation
private final class OwnerWitness {}
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func check(_ yes:Bool,_ what:String)throws {if !yes{throw Fail(what)}}
private func need<T>(_ value:T?,_ what:String)throws->T {guard let value else{throw Fail(what)};return value}
private struct Raw:Decodable {
    struct State:Decodable {let ticks,warp,owner,destroyed:Int;let time,x,z:Double}
    struct Command:Decodable {let steer,throttle,brake,handbrake:Double;let nitro:Bool
      var raw:PassAssistCommand{.init(steer:steer,throttle:throttle,brake:brake,handbrake:handbrake,nitro:nitro)} }
    struct Row:Decodable{let command:Command,state:State}
    struct Recover:Decodable{let tick:Int,before,after:State}
    struct Trace:Decodable{let name:String,start:CitySessionStart,initial:State,commands:[Row],recover:Recover?}
    let sourceRevision,sourceTree:String,traces:[Trace]
}
@main @MainActor private enum StageAdvancedSourceChecks {
    static func main(){do{try run()}catch{print("X33_STAGE_FAIL \(error)");exit(1)}}
    static func run()throws {
        let a=CommandLine.arguments
        try check(a.count==6,"source, legacy, advanced, composed, obstacles required")
        let tape=try JSONDecoder().decode(Raw.self,from:Data(contentsOf:URL(fileURLWithPath:a[1])))
        let trace=try need(tape.traces.first{$0.name=="same-position-warp"},"actual source trace")
        try check(trace.commands.count==30&&tape.sourceRevision==CityTileGrid.sourceRevision&&tape.sourceTree==CityTileGrid.sourceTree,"original source trace lock")
        let legacy=try CityPracticeResourceBundle.load(root:URL(fileURLWithPath:a[2])),advanced=try CityPracticeAdvancedResourcesV1.load(root:URL(fileURLWithPath:a[3]))
        let composed=try CityComposedVisualResources.load(root:URL(fileURLWithPath:a[4])),obstacles=try Data(contentsOf:URL(fileURLWithPath:a[5]))
        let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        func original()throws->CityPracticeStage{
            try CityPracticeStage.openQualifiedLocalRecoveryForHost(legacy.stageAssets,recoveryAssets:physical,start:trace.start,streamDigest:stream,digest:digest)
        }
        func verify(_ stage:CityPracticeStage,_ s:Raw.State)throws {
            let p=stage.readout.snapshot,b=p.pose.body
            try check(p.ticks==s.ticks&&p.recoveryWarp==s.warp&&p.pose.time==s.time&&abs(b.x-s.x)<2e-10&&abs(b.z-s.z)<2e-10,"exact original raw source outcome")
            try check(stage.readout.visualAvailability == .unavailableAdvancedDynamics&&stage.frame(reducedMotion:true)==nil,"shipping legacy advanced visual gate unchanged")
        }
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let store=ZxcAccessoryKitStore("X33 actual selection host store fixture"),nextStore=ZxcAccessoryKitStore("next effective source store")
        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:1000)
        let stage=try original(),baseline=try original(),other=try original()
        var run=try stage.resume(),brun=try baseline.resume(),otherRun=try other.resume()
        let owner=stage.physicalOwnerForHost,lease=stage.physicalLeaseForHost
        let cache=CityTerrainVisualSelectionCache(composed.terrain.selection),foreignCache=CityTerrainVisualSelectionCache(composed.terrain.selection)
        func open(_ stage:CityPracticeStage,_ run:CityStageRun,_ cache:CityTerrainVisualSelectionCache)throws->Bool {
            try stage.openAdvancedQualificationForHost(run:run,resources:composed,obstacles:obstacles,appearance:appearance,cache:cache)
        }
        try check(try open(stage,run,cache)&&open(other,otherRun,foreignCache),"open real Stage source owner")
        let id=try need(stage.x33ViewIdentityForHost,"source owner identity")
        try check(try !open(stage,run,foreignCache),"second Stage source owner denied")
        try check(try stage.openComposedSourceBinding(resource:composed,terrainCache:foreignCache,acceptsLook:appearance.accepts)==nil,"external binder replacement denied")
        var sampled=0,stale=0,drawPlans=0
        func frame(_ stage:CityPracticeStage,_ run:CityStageRun,_ dt:Double,_ w:Int=896,_ h:Int=414)throws->CityStageAdvancedQualificationFrame {
            sampled+=1;return try need(stage.advancedQualificationFrame(run:run,dt:dt,width:w,height:h),"actual same-session camera/material/candidate")
        }
        func staleFrame(_ f:CityStageAdvancedQualificationFrame,_ stage:CityPracticeStage)throws {
            try check(try stage.withAdvancedQualificationForHost(f){_,_ in true}==nil,"stale/foreign qualification denied")
            stale+=1
        }
        func read(_ f:CityStageAdvancedQualificationFrame,_ stage:CityPracticeStage,_ run:CityStageRun)throws {
            let before=stage.readout,clock=stage.x33SourceClockForHost
            try check(stage.x33CanAttemptForHost(f),"current Stage candidate may acquire one target")
            let result=try stage.withAdvancedQualificationForHost(f){binding,accepted in
                try check(binding.current(accepted.frame)&&accepted.stamp==f.stamp&&cache.isCurrentSelection(accepted.frame.terrain),"actual exact shared cache current")
                try check(!stage.pause(run:run)&&stage.advance(seconds:TickClock.stepSeconds,run:run)==nil,"guard denies reentrant pause and advance")
                // No live renderer commands: original current CPU draw plans.
                let terrain=try CityTerrainContextDrawPlan(accepted.frame.terrain.bins,mesh:composed.terrain)
                let traffic=try need(binding.withAcceptedTraffic(accepted.frame){ authority,run,moving in
                    try CityTrafficComposedPlan(authority:authority,run:run,query:moving.query,frame:moving,glClipColumns:accepted.glClipColumns,material:accepted.material,width:f.camera.width,height:f.camera.height,archive:composed.traffic)
                },"actual traffic matrix preparation")
                try check(!terrain.batches.isEmpty&&traffic.isCurrent()&&binding.current(accepted.frame),"current complete qualified CPU layers")
                drawPlans+=1;return true
            }
            try check(result==true&&stage.readout==before&&stage.x33SourceClockForHost==clock,"read does not step/time or mutate actual Stage")
            try check(!stage.x33CanAttemptForHost(f),"consumed Stage receipt cannot reacquire target")
            try staleFrame(f,stage)
        }
        let a0=try frame(stage,run,0),foreign=try frame(other,otherRun,0)
        // Actual generic custody used by MetalFlight, with host-only test
        // terminal observations. No host MTLCommandBuffer or claimed GPU.
        let identity=CityStageCommandIdentity(id:UUID(),stageID:a0.stamp.stageID,ownerID:id,frameEpoch:a0.stamp.epoch,tick:a0.stamp.snapshot.ticks,viewID:a0.stamp.viewID,presentationRequested:false,materialID:a0.stamp.materialID)
        var marker:OwnerWitness?=OwnerWitness();weak var retainedMarker=marker
        let custody=CityStageFlightCustody(identity:identity,owners:marker!,frame:a0);marker=nil
        try check(custody.releaseIfTerminal()==nil&&retainedMarker != nil,"custody retains old resources without terminal")
        try check(a0.stamp.physicalOwner==owner&&a0.camera.pose.didReset&&a0.camera.presentationIndex==0 && !a0.productionAvailable,"first exact actual source pose camera generation")
        try staleFrame(foreign,stage)
        let pending=try appearance.request(stock,store:nextStore)
        try check(appearance.accepts(a0.look),"pending appearance keeps old effective look")
        try read(a0,stage,run)
        // A is immutable read-only retained source; no host command/flight.
        let b=try frame(stage,run,0,414,896)
        try check(b.stamp.snapshot==a0.stamp.snapshot&&b.stamp.viewID != a0.stamp.viewID&&b.sourceClock==a0.sourceClock,"same-clock B camera")
        let prepared=try need(appearance.prepare(pending,projectedPixels:1000),"actual pending look source")
        let effective=try need(appearance.commit(prepared),"new actual effective look")
        try check(effective.generation != a0.look.generation  && !appearance.accepts(b.look),"committed same-kind look generation cuts B")
        try staleFrame(b,stage)
        let foreignTerminal=CityStageCommandCompletion(identity:.init(id:UUID(),stageID:identity.stageID,ownerID:identity.ownerID,frameEpoch:identity.frameEpoch,tick:identity.tick,viewID:identity.viewID,presentationRequested:false,materialID:identity.materialID),status:.completed)
        try check(!custody.latch.record(foreignTerminal)&&custody.releaseIfTerminal()==nil&&retainedMarker != nil&&custody.retainedFrameForHost?.look.generation==a0.look.generation,"old exact custody survives newer appearance and foreign terminal")
        let c=try frame(stage,run,0)
        try check(c.look.generation==effective.generation && c.camera.presentationIndex==2,"new look current with continuing source clock")
        // Same-clock pause/resume invalidates unconsumed C, no pose reset or
        // material clock reset, no independent physical session or lease.
        try check(stage.pause(run:run),"actual pause");run=try stage.resume()
        try check(stage.x33ViewIdentityForHost==id&&stage.physicalOwnerForHost==owner&&stage.physicalLeaseForHost==lease&&stage.x33SourceClockForHost==0,"ordinary pause keeps owner/history")
        try staleFrame(c,stage)
        try check(!stage.x33PoseRunActiveForHost,"actual Stage epoch cut revokes advanced pose run")
        try check(custody.releaseIfTerminal()==nil&&retainedMarker != nil,"old custody survives ordinary epoch cut")
        let d=try frame(stage,run,0)
        try check(!d.camera.pose.didReset&&d.camera.presentationIndex==3,"ordinary epoch cut preserves camera history")
        try read(d,stage,run)
        let e=try frame(stage,run,0)
        try verify(stage,trace.initial)
        let recovery=try need(trace.recover,"actual same-clock source Recover")
        try verify(stage,recovery.before)
        let recoveryReceipt=try need(stage.recoveryPoint(run:run),"actual Stage recovery point")
        _=try stage.recover(recoveryReceipt,run:run);run=try stage.resume()
        let baseReceipt=try need(baseline.recoveryPoint(run:brun),"independent baseline recovery point")
        _=try baseline.recover(baseReceipt,run:brun);brun=try baseline.resume()
        try verify(stage,recovery.after)
        try staleFrame(e,stage)
        let r=try frame(stage,run,0)
        try check(r.camera.pose.didResetForWarp&&r.camera.resetView&&r.camera.presentationIndex==5&&r.sourceClock==e.sourceClock&&r.stamp.physicalOwner==owner&&stage.physicalLeaseForHost==lease,"actual same-clock Recover resets only pose and camera")
        try read(r,stage,run)
        // Matching failure is terminal cleanup, never GPU/presentation success.
        let terminal=CityStageCommandCompletion(identity:identity,status:.failed)
        try check(custody.latch.record(terminal)&&custody.releaseIfTerminal()==terminal&&retainedMarker==nil&&custody.retainedFrameForHost==nil,"matching portable terminal releases old owner/source")
        try check(!custody.latch.record(terminal)&&custody.releaseIfTerminal()==terminal&&appearance.accepts(effective),"old duplicate terminal cannot reset current appearance")
        var last=r
        for row in trace.commands {
            let actual=try need(stage.advance(seconds:TickClock.stepSeconds,run:run,sampleInput:{row.command.raw}),"actual fixed tick")
            let reference=try need(baseline.advance(seconds:TickClock.stepSeconds,run:brun,sampleInput:{row.command.raw}),"baseline fixed tick")
            try check(actual.committed==1&&reference.committed==1&&stage.readout==baseline.readout,"native feedback unchanged by visual source")
            try verify(stage,row.state);try staleFrame(last,stage)
            last=try frame(stage,run,TickClock.stepSeconds)
            try check(last.stamp.physicalOwner==owner&&stage.x33ViewIdentityForHost==id,"one physical and one advanced visual owner")
            try read(last,stage,run)
        }
        // Failed candidate source is never used to recreate the same physics
        // owner; actual invalid dimensions fail closed with no visual reset.
        let beforeFailure=stage.readout
        do{_=try stage.advancedQualificationFrame(run:run,dt:0,width:0,height:414);throw Fail("invalid camera admitted")}
        catch let f as Fail{throw f}catch{}
        try check(stage.x33BlockedForHost&&stage.x33ViewIdentityForHost==nil&&stage.readout==beforeFailure && !open(stage,run,cache),"failed advanced stream blocked until explicit Restart")
        try check(stage.pause(run:run),"pause for explicit Restart")
        try stage.restart();run=try stage.resume()
        try check(stage.physicalOwnerForHost != owner&&stage.x33ViewIdentityForHost==nil && !stage.x33BlockedForHost,"Restart retires visual authority and opens new real physical owner")
        try staleFrame(last,stage)
        try check(try open(stage,run,cache),"explicit new living source after Restart")
        let fresh=try frame(stage,run,0)
        try check(fresh.camera.presentationIndex==0&&fresh.sourceClock==0&&fresh.camera.pose.didReset&&fresh.look.generation==effective.generation,"new source only at Restart keeps independent effective appearance")
        try read(fresh,stage,run)
        try check(stage.pause(run:run),"pause for Restart with actual live source")
        let liveID=stage.x33ViewIdentityForHost
        try stage.restart();run=try stage.resume()
        try check(liveID != nil&&stage.x33ViewIdentityForHost==nil,"Restart retires previously live source owner")
        try staleFrame(fresh,stage)
        try stage.retire();try other.retire();try baseline.retire()
        try check(stage.x33ViewIdentityForHost==nil&&appearance.accepts(effective)&&stage.readout.physicsHeightBytes==0,"retire drops source without altering independent appearance")
        print("X33_STAGE_SOURCE_PASS actualRawTicks=30 recover=1 sameClockPause=1 currentSamples=\(sampled) staleRefusals=\(stale) actualCPUPlans=\(drawPlans) portableTerminalCustody=true realGPU=false production=false")
    }
}
