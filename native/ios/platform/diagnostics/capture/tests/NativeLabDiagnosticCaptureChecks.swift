import Foundation
import Dispatch

// No UIKit, device, screenshots, sleeps, wall-clock timestamps or GPU waits.
// Host fixtures pass exact logical times and actual inner collector paths.
@main
enum NativeLabDiagnosticCaptureChecks {
    struct Failure: Error, CustomStringConvertible { let description:String }
    static let drawing=NativeLabActivity(processForeground:true,processActive:true,sceneActive:true,stageVisible:true,drawing:true)
    static let paused=NativeLabActivity(processForeground:true,processActive:true,sceneActive:true,stageVisible:true,drawing:false)
    static let background=NativeLabActivity(processForeground:false,processActive:false,sceneActive:false,stageVisible:true,drawing:false)
    static let missing=NativeDeviceReading(physicalFootprintBytes:nil,residentBytes:nil,metalAllocatedBytes:nil,thermal:nil)
    static func require(_ yes:@autoclosure ()->Bool,_ why:String) throws { if !yes() { throw Failure(description:why) } }
    static func near(_ a:Double?,_ b:Double,_ why:String) throws { try require(a.map { abs($0-b)<0.00001 } ?? false,why) }
    static func start(_ c:NativeLabDiagnosticCapture,at now:Double,activity:NativeLabActivity=NativeLabDiagnosticCaptureChecks.drawing) throws -> NativeLabCaptureLease {
        guard let lease=c.start(at:now,activity:activity) else { throw Failure(description:"capture start") };return lease
    }
    static func callback(_ c:NativeLabDiagnosticCapture,_ l:NativeLabCaptureLease,_ at:Double) throws -> NativeLabCallbackReceipt {
        guard let cb=c.beginCallback(lease:l,at:at) else { throw Failure(description:"callback absent") };return cb
    }
    static func submission(_ c:NativeLabDiagnosticCapture,_ cb:NativeLabCallbackReceipt,_ at:Double) throws -> NativeLabCompletionReceipt {
        guard let sub=c.recordSubmission(cb,at:at) else { throw Failure(description:"submission absent") };return sub
    }
    static func report(_ c:NativeLabDiagnosticCapture,_ l:NativeLabCaptureLease,_ at:Double) throws -> NativeLabDiagnosticReport {
        guard let r=c.snapshot(lease:l,at:at) else { throw Failure(description:"snapshot absent") };return r
    }
    static func stop(_ c:NativeLabDiagnosticCapture,_ l:NativeLabCaptureLease,_ at:Double) throws -> NativeLabDiagnosticReport {
        guard let r=c.stop(lease:l,at:at) else { throw Failure(description:"stop absent") };return r
    }
    static func main() throws {
        try optInAndTiming()
        try screenshotCorrelationAndLifecycle()
        try staleGenerationAndResourceRace()
        try pendingAndOtherThread()
        try boundedExport()
        try invalidTimeAndInactive()
        print("Native Lab diagnostic capture: 6 host scenario groups; real frame model, bounded marker/export, stale receipts and local-only screenshot notification fixture")
    }

    static func optInAndTiming() throws {
        let c=NativeLabDiagnosticCapture()
        try require(c.activeLease==nil,"constructor captured")
        let a=try start(c,at:100)
        try require(c.activeLease==a && c.start(at:100,activity:drawing)==nil,"second start admitted")
        let first=try callback(c,a,100)
        let sub=try submission(c,first,100.004)
        try require(c.recordSubmission(first,at:100.3)==nil,"duplicate submission")
        try require(sub.complete(succeeded:true,at:100.014,gpuStart:900,gpuEnd:900.003),"GPU completion failed")
        try require(!sub.complete(succeeded:true,at:100.015),"duplicate GPU completion")
        let skipped=try callback(c,a,100.016)
        try require(c.recordSkip(skipped,reason:.backpressure,at:100.017),"real skipped callback")
        let next=try callback(c,a,100.032)
        let incomplete=try submission(c,next,100.035)
        try require(incomplete.complete(succeeded:true,at:100.042,gpuStart:0,gpuEnd:0),"terminal with missing GPU times")
        let bad=try callback(c,a,100.048)
        let failed=try submission(c,bad,100.05)
        try require(failed.complete(succeeded:false,at:100.052,gpuStart:2,gpuEnd:3),"GPU failure missing")
        let r=try report(c,a,100.06)
        try require(!r.stopped && r.notificationSource == .notObserved && r.notificationObservationStartedAtMs==nil && r.markerCount==1,"uninstalled notification capability inferred")
        try require(r.frames.callbacks==4 && r.frames.submitted==3 && r.frames.completed==2 && r.frames.failed==1 && r.frames.skippedByReason["backpressure"]==1,"frame receipt accounting")
        try require(r.frames.cpuPreparation.samples==3 && r.frames.gpuExecution.samples==1 && r.frames.unknownGPUForCompleted==1,"host preparation versus GPU coverage")
        try near(r.frames.cpuPreparation.maxMs,4,"host preparation duration")
        try near(r.frames.gpuExecution.maxMs,3,"GPU duration")
        try require(r.frames.recentFrames[1].cpuPreparationMs==nil && r.frames.recentFrames[2].gpuExecutionMs==nil && r.frames.recentFrames[3].gpuExecutionMs==nil,"false measurement for skipped/unknown/failed")
        let s=try stop(c,a,100.07)
        try require(s.stopped && s.markerCounts["captureStopped"]==1 && c.activeLease==nil && !sub.complete(succeeded:true,at:100.08),"Stop did not retire")
    }

    static func screenshotCorrelationAndLifecycle() throws {
        let c=NativeLabDiagnosticCapture();let a=try start(c,at:1_000)
        try require(c.attachFixtureNotifications(lease:a,at:1_000,processForeground:true,processActive:true,sceneActive:true),"observation attach")
        try require(!c.attachFixtureNotifications(lease:a,at:1_000,processForeground:true,processActive:true,sceneActive:true),"duplicate observation attach")
        let first=try callback(c,a,1_000.01);try require(c.recordSkip(first,reason:.noDrawable,at:1_000.012),"first draw")
        try require(c.fixtureNotification(.screenshotNotification,lease:a,at:1_000.02),"screenshot receipt")
        let hitch=try callback(c,a,1_000.31);let late=try submission(c,hitch,1_000.313)
        let beforePause=try report(c,a,1_000.32)
        try near(beforePause.frames.callbackGap.maxMs,300,"screenshot marker must not reset hitch cadence")
        try require(beforePause.frames.callbackGap.over100Ms==1 && beforePause.markerCounts["screenshotNotification"]==1 && beforePause.recentMarkers.last?.renderingActive==true,"active screenshot marker evidence")
        try require(c.fixtureNotification(.appWillResignActive,lease:a,at:1_000.33),"resign observer")
        try require(c.beginCallback(lease:a,at:1_000.34)==nil,"diagnostics sampled background as active")
        try require(late.complete(succeeded:true,at:1_000.35,gpuStart:5,gpuEnd:5.004),"old active-segment completion must still terminalize")
        try require(c.fixtureNotification(.appDidEnterBackground,lease:a,at:1_000.36) && c.fixtureNotification(.sceneDidEnterBackground,lease:a,at:1_000.37),"background markers")
        try require(c.fixtureNotification(.screenshotNotification,lease:a,at:1_001),"inactive screenshot receipt")
        // A stale-looking owner update reporting active while OS unavailable
        // must not reopen cadence; gain markers alone also cannot do it.
        try require(c.updateActivity(drawing,lease:a,at:1_001.01),"update while OS unavailable")
        try require(c.beginCallback(lease:a,at:1_001.02)==nil,"active flag bypassed OS loss")
        try require(c.fixtureNotification(.appWillEnterForeground,lease:a,at:1_030) && c.fixtureNotification(.sceneWillEnterForeground,lease:a,at:1_030.01) && c.fixtureNotification(.sceneDidActivate,lease:a,at:1_030.02) && c.fixtureNotification(.appDidBecomeActive,lease:a,at:1_030.03),"gain markers")
        try require(c.beginCallback(lease:a,at:1_030.04)==nil && !c.sampleResourcesForHostTest(lease:a,at:1_030.04,read:{ preconditionFailure("awaiting owner refresh read") }),"gain marker falsely resumed diagnostics")
        try require(c.updateActivity(drawing,lease:a,at:1_030.05),"actual owner refresh")
        let resumed=try callback(c,a,1_030.06);try require(c.recordSkip(resumed,reason:.other,at:1_030.061),"resume first callback")
        let after=try report(c,a,1_030.07)
        try require(after.frames.recentFrames.last?.callbackGapMs==nil && after.frames.callbackGap.samples==1 && after.frames.ignoredCompletionCadence==1,"inactive gap counted as hitch")
        try near(after.frames.activeMs,350,"actual active segments only")
        try require(after.markerCounts["screenshotNotification"]==2 && after.recentMarkers.filter{$0.kind == .screenshotNotification}.map{$0.renderingActive}==[true,false],"active/inactive screenshot distinction")
        try require(after.notificationSource == .hostFixture && after.notificationObservationStartedAtMs==0,"fixture marked as real UIKit")
        try require(c.updateActivity(paused,lease:a,at:1_030.08),"manual pause evidence")
        try require(c.fixtureNotification(.memoryWarningNotification,lease:a,at:1_030.09),"memory warning marker")
        let final=try stop(c,a,1_030.10)
        try require(final.markerCounts["memoryWarningNotification"]==1 && final.markerCounts["renderingInactive"]==2 && !final.renderingActiveAtSnapshot,"manual pause marker")
    }

    static func staleGenerationAndResourceRace() throws {
        let c=NativeLabDiagnosticCapture();let a=try start(c,at:1)
        try require(c.attachFixtureNotifications(lease:a,at:1,processForeground:true,processActive:true,sceneActive:true),"observation attach")
        let open=try callback(c,a,1.01);let pending=try submission(c,open,1.02)
        var new:NativeLabCaptureLease?
        // OS read occurs outside the model lock; Stop/restart during that
        // call cannot mutate the replacement capture. Old completion weak
        // target is also invalid even while this stack retains old collector.
        try require(!c.sampleResourcesForHostTest(lease:a,at:1.03,read:{
            precondition(c.stop(lease:a,at:1.03)?.frames.trackedInFlight==1)
            new=c.start(at:2,activity:drawing)
            precondition(!pending.complete(succeeded:true,at:2.01))
            return NativeDeviceReading(physicalFootprintBytes:123,residentBytes:456,metalAllocatedBytes:789,thermal:.critical)
        }),"stale resource result accepted")
        guard let b=new else { throw Failure(description:"replacement not started") }
        try require(a != b && c.activeLease==b && !c.fixtureNotification(.screenshotNotification,lease:a,at:2.1) && c.beginCallback(lease:a,at:2.1)==nil && c.recordSubmission(open,at:2.1)==nil,"old capture retagged")
        try require(!c.recordSkip(open,reason:.other,at:2.1) && !c.updateActivity(background,lease:a,at:2.1) && c.stop(lease:a,at:2.1)==nil,"stale lifecycle mutated replacement")
        let fresh=try report(c,b,2.1)
        try require(fresh.frames.callbacks==0 && fresh.frames.resourceSamples==0 && fresh.markerCount==1 && fresh.notificationSource == .notObserved,"replacement inherited stale metrics/markers")
        try require(!c.fixtureNotification(.screenshotNotification,lease:b,at:2.1),"unattached notification marker accepted")
        var reads=0
        try require(c.sampleResourcesForHostTest(lease:b,at:2.2,read:{reads+=1;return missing}),"new resource sample")
        try require(!c.sampleResourcesForHostTest(lease:b,at:2.3,read:{reads+=1;return missing}),"rate limit bypass")
        try require(c.sampleResourcesForHostTest(lease:b,at:4.3,read:{reads+=1;return NativeDeviceReading(physicalFootprintBytes:1_000,residentBytes:2_000,metalAllocatedBytes:3_000,thermal:.fair)}),"second resource sample")
        let result=try stop(c,b,4.4)
        try require(reads==2 && result.frames.resourceSamples==2 && result.frames.resourceCoverage.thermalSamples==1 && result.frames.maxPhysicalFootprintBytes==1_000 && result.frames.maxResidentBytes==2_000 && result.frames.maxMetalAllocatedBytes==3_000,"known versus unknown resource coverage")
        let object=try JSONSerialization.jsonObject(with:NativeLabDiagnosticCapture.localJSON(result)) as! [String:Any]
        let frame=object["frames"] as! [String:Any], resources=frame["recentResources"] as! [[String:Any]], unknown=resources[0]["reading"] as! [String:Any]
        try require(unknown["physicalFootprintBytes"] is NSNull && unknown["residentBytes"] is NSNull && unknown["metalAllocatedBytes"] is NSNull && unknown["thermal"] is NSNull,"unknown device readings encoded as zero")
        try require(object["notificationObservationStartedAtMs"] is NSNull,"unobserved notification start not null")
    }

    static func pendingAndOtherThread() throws {
        let c=NativeLabDiagnosticCapture();let a=try start(c,at:100)
        var receipts:[NativeLabCompletionReceipt]=[]
        let n=NativeFrameDiagnostics.pendingLimit+2
        for i in 0..<n {
            let now=100+Double(i)*0.01
            let cb=try callback(c,a,now)
            receipts.append(try submission(c,cb,now))
        }
        let before=try report(c,a,100.1)
        try require(before.frames.submitted==UInt64(n) && before.frames.trackedInFlight==NativeFrameDiagnostics.pendingLimit && before.frames.untrackedSubmissions==2,"wrapper throttled or miscounted overflow submission")
        try require(!receipts.last!.complete(succeeded:true,at:100.2),"untracked completion invented outcome")
        // Bounded host synchronization ONLY: actual completion receipt is
        // callable on another thread, while owner operations reject it.
        // No real GPU wait, timer or blocking in production adapter.
        let done=DispatchSemaphore(value:0),actualReceipt=receipts[0]
        DispatchQueue.global(qos:.utility).async {
            precondition(!Thread.isMainThread)
            precondition(c.beginCallback(lease:a,at:100.2)==nil)
            precondition(c.activeLease==nil && c.stop(lease:a,at:100.2)==nil)
            precondition(actualReceipt.complete(succeeded:true,at:100.2,gpuStart:10,gpuEnd:10.001))
            done.signal()
        }
        try require(done.wait(timeout:.now()+10) == .success,"host asynchronous completion did not finish")
        let final=try stop(c,a,100.3)
        try require(final.frames.completed==1 && final.frames.trackedInFlight==NativeFrameDiagnostics.pendingLimit-1 && c.activeLease==nil,"async completion or owner isolation")
        let b=try start(c,at:101)
        try require(!receipts[1].complete(succeeded:true,at:101.1),"old completion crossed fresh capture")
        let after=try stop(c,b,101.2)
        try require(after.frames.completed==0 && after.frames.trackedInFlight==0,"fresh capture received old completion")
    }

    static func boundedExport() throws {
        let c=NativeLabDiagnosticCapture();let a=try start(c,at:500_000)
        try require(c.attachFixtureNotifications(lease:a,at:500_000,processForeground:true,processActive:true,sceneActive:true),"attach bounded marker fixture")
        let count=4_096, markerEvery=3
        var now=500_000.0
        for i in 0..<count {
            now+=0.016
            let cb=try callback(c,a,now)
            if i%2==0 {
                let sub=try submission(c,cb,now)
                try require(sub.complete(succeeded:true,at:now,gpuStart:7,gpuEnd:7.001),"bounded terminal")
            } else { try require(c.recordSkip(cb,reason:.other,at:now),"bounded skip") }
            if i%markerEvery==0 { try require(c.fixtureNotification(.screenshotNotification,lease:a,at:now),"bounded marker") }
        }
        let s=try stop(c,a,now)
        let screenshots=UInt64((count-1)/markerEvery+1),total=screenshots+3
        try require(s.frames.callbacks==UInt64(count) && s.frames.recentFrames.count==NativeFrameDiagnostics.frameCapacity,"frame ring lost count/bound")
        try require(s.markerCount==total && s.markerCounts["screenshotNotification"]==screenshots && s.recentMarkers.count==NativeLabDiagnosticCapture.markerCapacity && s.evictedMarkers==total-UInt64(NativeLabDiagnosticCapture.markerCapacity),"marker ring/accounting")
        try require(s.recentMarkers.first?.kind == .screenshotNotification && s.recentMarkers.last?.kind == .captureStopped,"ring ordering")
        try require(s.markerCounts.values.reduce(0,+)==total,"report all-capture marker counts")
        let data=try NativeLabDiagnosticCapture.localJSON(s),again=try NativeLabDiagnosticCapture.localJSON(s)
        try require(data==again && data.count>0 && data.count<NativeLabDiagnosticCapture.maxExportBytes,"local stable bounded JSON")
        let obj=try JSONSerialization.jsonObject(with:data) as! [String:Any]
        let forbidden=Set(["lease","token","deviceID","deviceName","screenImage","image","screenshotData","userInfo","absoluteTime","gpuStart","gpuEnd","path","sessionID","ipAddress"])
        func containsForbidden(_ value:Any)->Bool {
            if let dict=value as? [String:Any] { return !forbidden.isDisjoint(with:dict.keys) || dict.values.contains(where:containsForbidden) }
            if let list=value as? [Any] { return list.contains(where:containsForbidden) }
            return false
        }
        try require(!containsForbidden(obj),"export leaked unexpected identity/image/clock key")
        try require(s.recentMarkers.allSatisfy{$0.receivedAtMs>=0 && $0.receivedAtMs<100_000},"marker absolute clock escaped")
    }

    static func invalidTimeAndInactive() throws {
        let c=NativeLabDiagnosticCapture()
        let invalid=NativeLabActivity(processForeground:false,processActive:true,sceneActive:false,stageVisible:true,drawing:true)
        try require(c.start(at:.nan,activity:drawing)==nil && c.start(at:-1,activity:drawing)==nil && c.start(at:1,activity:invalid)==nil,"invalid initial input")
        let a=try start(c,at:10,activity:background)
        try require(c.beginCallback(lease:a,at:11)==nil && !c.sampleResourcesForHostTest(lease:a,at:11,read:{preconditionFailure("inactive resource")}),"inactive callback or sample")
        try require(c.attachFixtureNotifications(lease:a,at:11,processForeground:false,processActive:false,sceneActive:false),"inactive observation")
        try require(!c.fixtureNotification(.renderingActive,lease:a,at:11.1) && !c.fixtureNotification(.screenshotNotification,lease:a,at:10.9),"fabricated/retrograde marker")
        let foreign=NativeLabDiagnosticCapture(),foreignLease=try start(foreign,at:11)
        try require(c.beginCallback(lease:foreignLease,at:12)==nil && !c.fixtureNotification(.screenshotNotification,lease:foreignLease,at:12),"foreign owner lease")
        try require(c.snapshot(lease:a,at:10.9)==nil && c.stop(lease:a,at:10.9)==nil && c.activeLease==a,"invalid stop retired active capture")
        try require(!c.fixtureNotification(.screenshotNotification,lease:a,at:10+NativeFrameDiagnostics.maxCaptureSeconds+1),"marker beyond capture time bound")
        let capped=try stop(c,a,10+NativeFrameDiagnostics.maxCaptureSeconds+1)
        try near(capped.frames.elapsedMs,NativeFrameDiagnostics.maxCaptureSeconds*1_000,"24h bound")
        try near(capped.recentMarkers.last?.receivedAtMs,NativeFrameDiagnostics.maxCaptureSeconds*1_000,"stop marker clipped to capture cap")
        try require(capped.frames.callbacks==0 && capped.frames.activeMs==0 && capped.markerCounts["screenshotNotification"]==0,"inactive capture invented observations")
        _=try stop(foreign,foreignLease,12)
    }
}
