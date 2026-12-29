import Foundation

@main enum X33DiagnosticHostChecks {
    struct Fault:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    static func require(_ yes:Bool,_ what:String)throws {if !yes{throw Fault(what)}}
    static let stage=UUID(),owner=UUID(),epoch=UUID()
    static func key(_ n:Int,presentation:Bool=true)->CityDevFrameKey {
        .init(command:UUID(),stage:stage,owner:owner,epoch:epoch,tick:n,view:presentation ? UUID():nil,material:presentation ? UUID():nil,presentationRequested:presentation)
    }
    static func forged(_ a:CityDevFrameKey)->CityDevFrameKey {
        .init(command:a.command,stage:a.stage,owner:UUID(),epoch:a.epoch,tick:a.tick,view:a.view,material:a.material,presentationRequested:a.presentationRequested)
    }
    static func read(_ d:CityX33PreviewDiagnostics)throws->[String:Any] {
        guard let value=try JSONSerialization.jsonObject(with:d.export()) as? [String:Any] else{throw Fault("bad report")}
        return value
    }
    static func ints(_ r:[String:Any],_ field:String)throws->[String:Int] {
        guard let c=r[field] as? [String:Int] else{throw Fault("missing counters")};return c
    }
    static func main()throws {
        var d=CityX33PreviewDiagnostics()
        let early=key(1)
        d.submitted(early);d.terminal(early,success:true);d.presented(early,at:1)
        try require(!d.hasReport && !d.recording,"no automatic recording")
        do{_=try d.export();throw Fault("export without opt-in")}catch CityX33PreviewDiagnostics.ExportFailure.noStoppedRecording{}
        let revision=String(repeating:"a",count:40)
        d.phase(.pausedInitial);d.start(sourceRevision:revision)
        d.start(sourceRevision:"foreign text") // cannot replace active recording
        try require(d.recording && d.hasReport,"explicit recording")
        do{_=try d.export();throw Fault("active recording exported")}catch CityX33PreviewDiagnostics.ExportFailure.noStoppedRecording{}
        d.phase(.running)
        let upload=key(0,presentation:false)
        d.submitted(upload);d.terminal(forged(upload),success:true);d.terminal(upload,success:true)
        d.presented(upload,at:2);d.terminal(upload,success:true)
        let first=key(10)
        d.submitted(first);d.presented(first,at:3) // cannot bypass terminal
        d.terminal(first,success:true)
        d.presented(forged(first),at:4);d.presented(first,at:.nan);d.presented(first,at:0)
        d.presented(first,at:5);d.presented(first,at:5)
        let failed=key(11);d.submitted(failed);d.terminal(failed,success:false);d.presented(failed,at:6)
        let late=key(12);d.submitted(late);d.terminal(late,success:true)
        let cut=key(13);d.submitted(cut);d.phase(.pausedFocus);d.terminal(cut,success:true)
        d.presented(late,at:7);d.presented(cut,at:8)
        d.phase(.running)
        let gap=key(14);d.submitted(gap);d.terminal(gap,success:true)
        d.presented(gap,at:4) // monotonic presentation time cannot reverse
        d.presented(gap,at:9)
        let withheld=[key(15),key(16),key(17),key(18)]
        for k in withheld {d.submitted(k);d.terminal(k,success:true)}
        d.presented(withheld[0],at:10) // older observation expired at exact bounded cap
        d.presented(withheld[1],at:10)
        d.layout(false);d.restart()
        let pending=key(19);d.submitted(pending)
        d.callback(at:120);d.callback(at:120.007);d.callback(at:120.027);d.callback(at:120.227);d.callback(at:120.226);d.callback(at:.infinity)
        d.issue(.drawableUnavailable);d.issue(.drawableUnavailable);d.issue(.gpuFailed)
        d.phase(.pausedMaterial);d.stop()
        let bytes=try d.export()
        d.terminal(pending,success:true);d.presented(pending,at:11);d.issue(.cleanupBlocked);d.callback(at:123);d.phase(.retired)
        let frozen=try d.export()
        try require(frozen==bytes,"late callback modified stopped report")
        let r=try read(d),c=try ints(r,"counters"),issues=try ints(r,"issueCounts")
        try require(r["schema"] as? String=="highway-native-city-preview-diagnostics-v1","exact schema")
        try require(r["edition"] as? String=="io.github.triple6xseven.highway.nativeprototype","same native edition")
        try require(r["sourceRevision"] as? String==revision,"exact public revision only")
        try require(r["initialPhase"] as? String=="pausedInitial" && r["finalPhase"] as? String=="pausedMaterial","bounded phase names")
        try require(issues==["drawableUnavailable":1,"gpuFailed":1],"fixed issue counts, duplicate ignored")
        try require(c["initSubmitted"]==1 && c["initCompleted"]==1 && c["initFailed"]==0 && c["initPending"]==0,"init never presented")
        try require(c["frameSubmitted"]==10 && c["frameCompleted"]==8 && c["frameFailed"]==1 && c["framePending"]==1,"actual terminal accounting")
        try require(c["framePresented"]==3 && c["frameAwaitingPresentation"]==0 && c["frameUnshown"]==5,"only matched actual presentations")
        try require(c["unmatchedEvents"]==13 && c["runs"]==2 && c["layoutFailures"]==1 && c["restarts"]==1 && c["cuts"]==2,"rejected foreign/late/duplicate/failed events and lifecycle")
        let cadence=r["cadence"] as? [String:Any]
        try require(cadence?["callbacks"] as? Int==6 && cadence?["firstCallbacks"] as? Int==1 && cadence?["invalidIntervals"] as? Int==2,"callback cadence classification")
        try require(cadence?["intervalBuckets"] as? [Int]==[1,0,0,1,0,0,0,1],"bounded actual callback intervals only")
        let text=String(decoding:bytes,as:UTF8.self)
        for secret in [stage.uuidString,owner.uuidString,epoch.uuidString,first.command.uuidString,first.view!.uuidString,first.material!.uuidString,"processID","presentedTime","coordinate","latitude","longitude","timestamp", #""tick""#, #""pose""#, #""x""#, #""z""#] {
            try require(!text.contains(secret),"private value escaped: "+secret)
        }
        try require(bytes.count<4096,"bounded report size")
        d.start(sourceRevision:"arbitrary device name")
        d.phase(.running)
        let p=key(20);d.submitted(p);d.terminal(p,success:true)
        for i in 0..<CityX33PreviewDiagnostics.eventCap+10 {d.callback(at:Double(i))}
        try require(d.isAtLimit && d.recording,"bounded capture saturates and awaits stop")
        d.presented(p,at:1) // after limit must not change counts
        d.stop();let capped=try read(d),cc=try ints(capped,"counters")
        try require(capped["events"] as? Int==CityX33PreviewDiagnostics.eventCap && capped["eventLimitReached"] as? Bool==true,"exact event cap")
        try require(cc["framePresented"]==0 && cc["frameAwaitingPresentation"]==1,"cap never invents or erases unresolved observations")
        try require(capped["sourceRevision"]==nil && capped["finalPhase"] as? String=="running","arbitrary string not exported")
        var drain=CityX33PreviewDiagnostics()
        drain.phase(.pausedInitial);drain.start(sourceRevision:nil);drain.phase(.running)
        let old=key(32);drain.submitted(old);drain.drained(old,success:true);drain.drained(old,success:true);drain.stop()
        let dc=try ints(read(drain),"counters")
        try require(dc["frameCompleted"]==1 && dc["framePending"]==0 && dc["frameUnshown"]==1 && dc["framePresented"]==0,"actual matching drain terminal counts once, never shown")
        var metrics=CityX33PreviewMetrics();metrics.phase(running:true)
        let mm=key(41);metrics.submitted(mm);metrics.renderTiming(forged(mm),milliseconds:999);metrics.renderTiming(mm,milliseconds:3.2);metrics.renderTiming(mm,milliseconds:100)
        metrics.terminal(mm,success:true,gpuMilliseconds:2.4)
        try require(metrics.summary(at:100,requireFresh:true).presentedFPS==nil,"terminal not presented FPS")
        metrics.presented(mm,at:100)
        try require(metrics.summary(at:100,requireFresh:true).presentedFPS==nil,"one actual presentation has no interval")
        for i in 1...4 {
            let k=key(41+i);metrics.submitted(k);metrics.renderTiming(k,milliseconds:3.2)
            metrics.terminal(k,success:true,gpuMilliseconds:i==1 ? nil:2.4)
            metrics.presented(k,at:100+Double(i)/60)
        }
        let measured=metrics.summary(at:100.1,requireFresh:true)
        try require(measured.presentedFPS==60 && measured.cpuWorldMilliseconds==3.2 && measured.gpuCommandMilliseconds==2.4,"real presentation spacing and separately matched CPU/GPU timings")
        try require(measured.presentedIntervals==4 && measured.cpuSamples==5 && measured.gpuSamples==4 && measured.actualPresented==5,"nil GPU timing not invented")
        try require(metrics.summary(at:103,requireFresh:true).presentedFPS==nil,"stale presentation FPS hidden")
        let oldFrame=key(46);metrics.submitted(oldFrame);metrics.phase(running:false);metrics.phase(running:true)
        metrics.terminal(oldFrame,success:true,gpuMilliseconds:999);metrics.presented(oldFrame,at:104)
        let afterCut=metrics.summary(at:104,requireFresh:true)
        try require(afterCut.presentedFPS==nil && afterCut.gpuCommandMilliseconds==nil && afterCut.actualPresented==5,"old command cannot replenish next run HUD")
        let build=CityX33PreviewBuild(version:"0.1.5",build:"12",sourceRevision:revision)
        try require(build.hud=="X33 v0.1.5 (12) · aaaaaaa","visible exact version/build/source")
        let badBuild=CityX33PreviewBuild(version:"private device",build:"user@example.com",sourceRevision:"not source")
        try require(badBuild.version==nil && badBuild.build==nil && badBuild.sourceRevision==nil,"public build whitelist")
        let immediate=try JSONSerialization.jsonObject(with:d.immediateReport(build:build,performance:measured)) as? [String:Any]
        try require(immediate?["events"] as? Int==0 && immediate?["version"] as? String=="0.1.5" && immediate?["build"] as? String=="12","one-tap Copy current anonymous HUD data without inventing capture")
        try require(immediate?["performance"] != nil,"actual interval and CPU/GPU summary exported")
        print("X33_VISIBLE_METRICS_HOST_PASS matched 60.0 presented FPS, distinct 3.2 CPU/2.4 GPU, absent/foreign/duplicate/cut/stale controls, exact version and immediate local copy schema")
        print("X33_DIAGNOSTICS_HOST_PASS exact terminal/present partitions, 13 rejected events, both lifetime cuts, fixed privacy-safe schema, 60,000 event ceiling, frozen export; synthetic callback inputs only")
    }
}
