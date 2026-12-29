import Foundation
@main struct LaunchChecks {
    static func main() {
        var n=0
        func check(_ actual:Bool){precondition(actual);n+=1}
        let owner=UUID(),stage=UUID(),epoch=UUID()
        func identity(tick:Int=24,resource:UUID=owner,id:UUID=UUID(),present:Bool=true,view:UUID?=UUID(),material:UUID?=UUID())->CityStageCommandIdentity {
            .init(id:id,stageID:stage,ownerID:resource,frameEpoch:epoch,tick:tick,viewID:view,presentationRequested:present,materialID:material)
        }
        func terminal(_ i:CityStageCommandIdentity,_ pass:Bool=true)->CityStageCommandCompletion {.init(identity:i,status:pass ? .completed:.failed)}
        func shown(_ i:CityStageCommandIdentity,_ time:Double)->CityStageDrawablePresentation {.init(identity:i,presentedTime:time)}
        // Both actual ledger callback orders, same scope, stale/cross-run and
        // equal command UUID with altered metadata never authorizes driving.
        for order in 0..<2 {for _ in 0..<128 {
            var launch=CityDriveLaunchReceipt(),frames=CityPracticeFrameEvents()
            let run=CityStageRun.hostFixture(),other=CityStageRun.hostFixture()
            check(!launch.begin(run,tick:-1));check(launch.begin(run,tick:24));check(!launch.begin(other,tick:24));check(frames.start(run))
            check(launch.poll(run,at:1,uploadReady:false,gpuPending:true) == .wait)
            let upload=identity(present:false,view:nil,material:nil)
            check(frames.submittedInitialization(upload,run:run,ownerID:owner))
            check(frames.complete(terminal(upload))?.presented==nil);check(!launch.canDrive(run))
            check(launch.poll(run,at:1.1,uploadReady:true,gpuPending:false) == .draw)
            let a=identity(),wrongTick=identity(tick:25),wrongOwner=identity(resource:UUID())
            check(!launch.submitted(wrongTick,run:run,owner:owner));check(!launch.submitted(wrongOwner,run:run,owner:owner))
            check(!launch.submitted(a,run:other,owner:owner));check(frames.submitted(a,run:run,ownerID:owner,viewID:a.viewID!,tick:24))
            check(launch.submitted(a,run:run,owner:owner));check(!launch.submitted(identity(),run:run,owner:owner));check(!launch.canDrive(run))
            check(!launch.observe(shown(identity(id:a.id),2),run:run));check(!launch.observe(shown(a,2),run:other));check(!launch.observe(shown(a,0),run:run))
            check(frames.presented(shown(identity(id:a.id),2))==nil)
            let visible:CityStageDrawablePresentation?
            if order==0 {
                check(frames.complete(terminal(a))?.presented==nil);check(!launch.canDrive(run));visible=frames.presented(shown(a,2))
            }else{
                check(frames.presented(shown(a,2))==nil);check(!launch.canDrive(run));visible=frames.complete(terminal(a))?.presented
            }
            check(visible?.identity==a);check(launch.observe(visible!,run:run));check(launch.canDrive(run));check(!launch.canDrive(other));check(!launch.garageAfterPause)
            check(!launch.observe(visible!,run:run));check(launch.poll(run,at:2.1,uploadReady:true,gpuPending:false) == .drive)
            frames.stop();launch.stop();check(!launch.canDrive(run));check(launch.garageAfterPause)
            check(launch.begin(other,tick:24));check(frames.start(other));check(!launch.garageAfterPause)
            check(!launch.observe(visible!,run:other));check(!launch.canDrive(other))
            launch.stop();check(!launch.garageAfterPause);launch.restart();check(!launch.shownForCurrentOrLastRun)
        }}
        for fault in 0..<128 {
            var x=CityDriveLaunchReceipt(),frames=CityPracticeFrameEvents();let run=CityStageRun.hostFixture()
            check(x.begin(run,tick:24));check(frames.start(run))
            if fault%4==0 {
                check(x.poll(run,at:10,uploadReady:false,gpuPending:true) == .wait)
                check(x.poll(run,at:18.01,uploadReady:false,gpuPending:true) == .uploadTimeout)
            }else if fault%4==1 {
                check(x.poll(run,at:10,uploadReady:false,gpuPending:true) == .wait)
                check(x.poll(run,at:9,uploadReady:false,gpuPending:true) == .invalidClock)
            }else{
                check(x.poll(run,at:10,uploadReady:true,gpuPending:false) == .draw)
                let a=identity();check(frames.submitted(a,run:run,ownerID:owner,viewID:a.viewID!,tick:24));check(x.submitted(a,run:run,owner:owner))
                check(frames.complete(terminal(a,fault%4==2))?.presented==nil)
                if fault%4==2 {check(x.poll(run,at:15.01,uploadReady:true,gpuPending:false) == .displayTimeout);check(!x.observe(shown(a,16),run:run))}
                else {check(frames.presented(shown(a,11))==nil);check(!x.canDrive(run))}
            }
            check(!x.canDrive(run));frames.stop();x.stop();check(!x.garageAfterPause)
        }
        for _ in 0..<128 {
            var intent=CityEntryStartIntent();check(intent.schedule(eligible:true)==nil);check(intent.request());check(!intent.request())
            check(intent.schedule(eligible:false)==nil);let id=intent.schedule(eligible:true)!;check(intent.schedule(eligible:true)==nil)
            check(!intent.consume(UUID(),eligible:true));check(intent.consume(id,eligible:true));check(!intent.consume(id,eligible:true));check(intent.schedule(eligible:true)==nil)
            var lost=CityEntryStartIntent();check(lost.request());let stale=lost.schedule(eligible:true)!;lost.cancel();check(!lost.consume(stale,eligible:true));check(lost.schedule(eligible:true)==nil)
            var changed=CityEntryStartIntent();check(changed.request());let old=changed.schedule(eligible:true)!;check(!changed.consume(old,eligible:false));check(changed.schedule(eligible:true)==nil)
        }
        // Exact previous foreground cap. This does not claim wall time or FPS.
        let cap=8.0/120.0
        for i in 1...1000 {
            let t=Double(i)/1000
            check(CityForegroundInterval.classify(previous:0,current:t,cap:cap) == .step(seconds:min(t,cap),dropped:max(0,t-cap)))
        }
        print("ASHLEY_CITY_FIRST_FRAME_PASS assertions=\(n) actualLedger=true oldReceiptsRefused=true garageRequiresDisplay=true noGPU=true")
    }
}
