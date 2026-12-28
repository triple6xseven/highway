import Foundation

private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ value:Bool,_ reason:String)throws {if !value{throw Failure(reason)}}
private func need<T>(_ value:T?,_ reason:String)throws->T {guard let value else{throw Failure(reason)};return value}

@main struct CityPracticeAppHostChecks {
    @MainActor static func main()throws {
        guard CommandLine.arguments.count==2 else{throw Failure("exact verified CityPracticeAssets root required")}
        let assets=try CityPracticeResourceBundle.load(root:URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true))
        func open()throws->CityPracticeStage {
            try CityPracticeStage.openForHost(assets.stageAssets,trig:.node24LinuxX64,
                streamDigest:{read in var data=Data();try read{data.append($0)};return try StockTerrainFixture.digest(data)},digest:StockTerrainFixture.digest)
        }
        let stage=try open(),direct=try open(),dt=TickClock.stepSeconds
        let neutral=PassAssistCommand(steer:0,throttle:0,brake:0,handbrake:0,nitro:false)
        let gas=PassAssistCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:false)
        let rightGas=PassAssistCommand(steer:1,throttle:1,brake:0,handbrake:0,nitro:false)
        try require(stage.readout==direct.readout && stage.readout.snapshot.ticks==0,"two genuine fresh stage owners")
        var eligible=true,interruptions=0
        let binding=CityPracticeInputBinding(eligible:{eligible && stage.readout.phase == .running},interrupted:{_,captured in
            interruptions+=1;if let captured{_=stage.pause(run:captured,reason:.focusLost)}
        })
        let handlers=try need(binding.handlers(),"actual surface handler lease")
        try require(binding.handlers()==nil && binding.confirmAttachment(true),"one attachment")
        var router=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),samples=0
        let point=NativeInputPoint(x:120,y:120),swipe=NativeInputPoint(x:120,y:65)
        var run=try stage.resume(),reference=try direct.resume()
        try require(binding.start(run) && binding.currentLease==run,"explicit real stage lease")
        func advance(_ seconds:Double,_ want:PassAssistCommand,_ expectedDue:Int)throws {
            let before=samples
            let a=try need(stage.advance(seconds:seconds,run:run){samples+=1;return try binding.sample(run:run)},"real app due-batch")
            let b=try need(direct.advance(seconds:seconds,run:reference){want},"direct original session comparison")
            try require(a.due==expectedDue && a.committed==b.committed && a.discarded==b.discarded && a.readout==b.readout,
                "exact native stage state for real reducer commands at tick \(a.readout.snapshot.ticks)")
            try require(samples-before==(expectedDue>0 ? 1:0),"only one reducer sample per positive due batch")
        }
        _=router.begin(1,control:.gas,point:point)
        try advance(dt/2,neutral,0) // zero due never consumes a tap
        router.end(1,terminal:.ended,point:point);router.finishPhysicalSequence(terminal:.ended)
        try advance(dt/2,gas,1);try advance(dt,neutral,1)
        _=router.begin(2,control:.gas,point:point);_=router.begin(3,control:.right,point:point)
        try advance(dt*3,rightGas,3)
        router.end(2,terminal:.cancelled,point:nil);router.end(3,terminal:.cancelled,point:nil);router.finishPhysicalSequence(terminal:.cancelled)
        try advance(dt,neutral,1)
        _=router.begin(4,control:.gasLock,point:point);router.move(4,point:swipe,over:.gasLock);router.end(4,terminal:.ended,point:swipe);router.finishPhysicalSequence(terminal:.ended)
        try require(binding.gasLocked,"actual reducer finished lock swipe")
        try advance(dt,gas,1)
        // Retire actual control lease; stale physical releases and a latched
        // lock cannot appear in the fresh explicit City run.
        _=router.begin(5,control:.gas,point:point)
        let old=run,staleReceipt=try need(handlers.begin(.right,point,old),"actual captured old receipt")
        try require(stage.pause(run:run) && direct.pause(run:reference),"explicit pause")
        binding.revoke();try require(!binding.gasLocked && binding.liveCount==0 && binding.currentLease==nil,"pause clears lock and held fingers")
        run=try stage.resume();reference=try direct.resume();try require(run != old && binding.start(run),"fresh actual run")
        try require(handlers.begin(.gas,point,old)==nil,"stale DOWN cannot acquire fresh run")
        handlers.move(staleReceipt,point,.gas,old);handlers.end(staleReceipt,.ended,point,old)
        router.end(5,terminal:.ended,point:point);router.finishPhysicalSequence(terminal:.ended)
        try advance(dt,neutral,1)
        _=router.begin(6,control:.gas,point:point);router.layoutChanged(coordinatesInvalidated:true)
        try require(interruptions==1 && stage.readout.phase == .paused(.focusLost) && binding.currentLease==nil,"real coordinate loss revokes stage and lease")
        try require(direct.pause(run:reference,reason:.focusLost),"direct same loss")
        let count=samples,stopped=stage.readout
        try require(stage.advance(seconds:dt,run:run,sampleInput:{samples+=1;return gas})==nil && samples==count && stage.readout==stopped,"old timer cannot sample or drive")
        run=try stage.resume();reference=try direct.resume();try require(binding.start(run),"explicit resume after layout")
        router.end(6,terminal:.ended,point:point);router.finishPhysicalSequence(terminal:.ended);try advance(dt,neutral,1)
        eligible=false;try require(binding.currentLease==nil,"actual app eligibility revoked")
        do{_=try binding.sample(run:run);throw Failure("ineligible sample accepted")}catch CityPracticeInputBinding.Failure.ineligible{}
        router.interrupt(.backgrounded);try require(stage.readout.phase == .paused(.focusLost) && binding.currentLease==nil,"background actual stage pause")
        try require(direct.pause(run:reference,reason:.focusLost),"direct actual pause")
        eligible=true;run=try stage.resume();reference=try direct.resume();try require(binding.start(run),"fresh resume after real background")
        try advance(dt,neutral,1)
        let beforeGap=samples
        let gap=try need(stage.advance(seconds:CityPracticeStage.maxCallbackGap+dt,run:run){samples+=1;return gas},"actual stage clock gap")
        try require(gap.readout.phase == .paused(.interruptedGap) && gap.committed==0 && samples==beforeGap,"actual gap refused without sample/catchup")
        binding.revoke()
        try require(binding.currentLease==nil && !binding.gasLocked,"adapter revokes input after actual stage gap")
        run=try stage.resume();try require(binding.start(run),"fresh actual resume after gap")
        router.interrupt(.detached);try require(!binding.start(run) && binding.handlers()==nil && binding.currentLease==nil,"terminal detach cannot rebind")
        try stage.retire();try direct.retire()

        // Synthetic immutable receipt identities test the bookkeeping only;
        // they do not represent any Metal command, presentation or Apple test.
        let ownerStage=try open(),r1=try ownerStage.resume();_=ownerStage.pause(run:r1)
        let r2=try ownerStage.resume(),stageID=UUID(),owner=UUID(),foreign=UUID()
        func identity(_ tick:Int,ownerID:UUID?=nil,stage:UUID?=nil,presentation:Bool=true)->CityStageCommandIdentity {
            .init(id:UUID(),stageID:stage ?? stageID,ownerID:ownerID ?? owner,frameEpoch:UUID(),tick:tick,viewID:UUID(),presentationRequested:presentation)
        }
        let first=identity(1),second=identity(2),wrong=identity(1,ownerID:foreign)
        func terminal(_ i:CityStageCommandIdentity,_ status:CityStageCommandStatus = .completed)->CityStageCommandCompletion {.init(identity:i,status:status)}
        func display(_ i:CityStageCommandIdentity,_ time:Double)->CityStageDrawablePresentation {.init(identity:i,presentedTime:time)}
        var receipts=CityPracticeFrameEvents()
        try require(receipts.start(r1),"fixture app run")
        func submit(_ i:CityStageCommandIdentity,_ r:CityStageRun)throws {try require(receipts.submitted(i,run:r,ownerID:owner,viewID:try need(i.viewID,"view"),tick:i.tick),"exact receipt admitted")}
        let wrongView=try need(wrong.viewID,"view")
        try require(!receipts.submitted(wrong,run:r1,ownerID:owner,viewID:wrongView,tick:1),"wrong owner rejected")
        try submit(first,r1)
        let secondView=try need(second.viewID,"view")
        try require(!receipts.submitted(second,run:r1,ownerID:owner,viewID:secondView,tick:2),"one in flight")
        try require(receipts.complete(terminal(wrong))==nil && receipts.presented(display(wrong,1))==nil,"foreign receipts inert")
        try require(receipts.presented(display(first,2))==nil,"actual presentation alone awaits successful terminal")
        let paired=try need(receipts.complete(terminal(first)),"paired receipt")
        try require(paired.currentRun && paired.presented==display(first,2) && receipts.complete(terminal(first))==nil && receipts.presented(display(first,2))==nil,"exact terminal+display once")
        try submit(second,r1);let end=try need(receipts.complete(terminal(second)),"terminal")
        try require(end.presented==nil && receipts.presented(display(second,3))==display(second,3),"terminal alone never claims shown")
        let oldFlight=identity(3);try submit(oldFlight,r1);receipts.stop();try require(receipts.start(r2),"new app run while old GPU drains")
        try require(receipts.presented(display(oldFlight,4))==nil,"old display cannot affect new run")
        let late=try need(receipts.complete(terminal(oldFlight,.failed)),"old terminal releases pending")
        try require(!late.currentRun && late.presented==nil && receipts.pending==nil,"old failed command cannot stop new run")
        let failed=identity(4);try submit(failed,r2);_=receipts.presented(display(failed,5));let f=try need(receipts.complete(terminal(failed,.failed)),"failed current terminal")
        try require(f.currentRun && f.presented==nil,"failed terminal never claims presentation")
        let oldest=identity(5);try submit(oldest,r2);_=receipts.complete(terminal(oldest))
        for i in 6...15 {let command=identity(i);try submit(command,r2);_=receipts.complete(terminal(command));try require(receipts.retainedPresentationCount<=3,"bounded receipts")}
        try require(receipts.presented(display(oldest,6))==nil,"dropped old unobserved callback cannot claim display")
        let drainFlight=identity(16);try submit(drainFlight,r2);let close=UUID()
        try require(receipts.beginClosing() && receipts.bindClose(close),"exact asynchronous close")
        func drain(_ id:UUID,_ stage:UUID,_ t:CityStageCommandCompletion?)->CityStageDrainReceipt {.init(id:id,stageID:stage,closingEpoch:UUID(),terminal:t)}
        try require(!receipts.drain(drain(UUID(),stageID,terminal(drainFlight))) && !receipts.drain(drain(close,foreign,terminal(drainFlight))) &&
                    !receipts.drain(drain(close,stageID,nil)) && !receipts.drain(drain(close,stageID,terminal(wrong))),"wrong/stale/partial drain rejected")
        try require(receipts.drain(drain(close,stageID,terminal(drainFlight))) && receipts.drained && receipts.pending==nil,"matching real-style terminal before app callback can drain")
        try require(receipts.complete(terminal(drainFlight))==nil && !receipts.drain(drain(close,stageID,terminal(drainFlight))),"late terminal and duplicate drain inert")
        var unused=CityPracticeFrameEvents();let empty=UUID()
        try require(unused.beginClosing() && unused.bindClose(empty) && unused.drain(drain(empty,stageID,nil)),"no-flight async receipt")
        try ownerStage.retire()
        print("CITY_APP_ADAPTER_HOST_PASS actualStageReducerDueSamples=\(samples) actualScope=4 realInputLease=1 lockCleared=1 actualGapNoSample=1 syntheticReceiptBookkeeping=1 boundedPresentationReceipts=3; no UIKit/Metal/device claim")
    }
}
