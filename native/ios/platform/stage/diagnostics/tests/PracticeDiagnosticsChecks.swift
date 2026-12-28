import Foundation

@main
enum PracticeDiagnosticsChecks {
    struct Failure:Error,CustomStringConvertible { let description:String }
    static func require(_ value:@autoclosure ()->Bool,_ why:String)throws {
        if !value() { throw Failure(description:why) }
    }
    static let source=String(repeating:"a",count:40),physics=String(repeating:"b",count:40)
    static let unknown=PracticeDiagnosticResource(physicalFootprintBytes:nil,residentBytes:nil,metalAllocatedBytes:nil,thermal:nil)
    static let reading=PracticeDiagnosticResource(physicalFootprintBytes:123,residentBytes:100,metalAllocatedBytes:70,thermal:.fair)

    static func frame(_ capture:NativePracticeDiagnostics,_ at:Double,_ kind:PracticeDiagnosticFrame = .advanced,
                      _ ticks:Int=1,_ contacts:Int=1) {
        capture.frame(callbackAt:at,finishedAt:at+0.001,kind:kind,scheduledTicks:ticks,
                      attemptedTicks:ticks,committedTicks:ticks,observedContacts:contacts)
    }
    static func cadence()throws {
        let c=NativePracticeDiagnostics(at:10,sourceRevision:source,physicsReferenceRevision:physics)!
        frame(c,10.01) // not drawing: no phantom active callback
        c.active(true,at:10.1)
        frame(c,10.11);frame(c,10.12,.advanced,2,2)
        frame(c,10.32,.schedulerGap,0,1)
        let before=c.report(at:10.33)
        try require(before.frameCounts["advanced"]==2 && before.frameCounts["schedulerGap"]==1 &&
                    before.callbackGap.samples==2 && before.ownerWork.samples==3 &&
                    before.scheduledTicks==3 && before.committedTicks==3 && before.peakObservedContacts==2,
                    "real stage deliveries and exact physics counters")
        try require(before.callbackGap.over100Ms==1 && before.callbackGap.p95UpperMs!>=199 &&
                    before.callbackGap.maxMs!>199 && before.callbackGap.maxMs!<201 &&
                    before.ownerWork.maxMs!<1.01,"callback interval and host work are different measurements")
        c.active(false,at:10.4);c.event(.background,at:10.4)
        frame(c,60) // simulated background interval must not inflate cadence
        c.active(true,at:100)
        frame(c,100.02);frame(c,100.04)
        let after=c.report(at:100.05)
        try require(after.callbackGap.samples==3 && after.callbackGap.maxMs==before.callbackGap.maxMs &&
                    after.activeMs<400 && after.elapsedMs>89_000,"background/pause reset cadence without elapsed inflation")
        c.input(.beginGranted,at:100.06);c.input(.staleOrIneligible,at:100.07)
        c.input(.cancelled,at:99) // invalid old owner clock
        c.frame(callbackAt:100.04,finishedAt:100.08,kind:.advanced,scheduledTicks:1,attemptedTicks:1,
                committedTicks:2,observedContacts:9) // malformed, cannot count
        c.stop(at:100.1);c.input(.move,at:101);frame(c,101)
        let stopped=c.report(at:200)
        try require(stopped.stopped && stopped.elapsedMs<91_000 && stopped.inputCounts["beginGranted"]==1 &&
                    stopped.inputCounts["staleOrIneligible"]==1 && stopped.inputCounts["cancelled"]==0 &&
                    stopped.inputCounts["move"]==0 && stopped.frameCounts["advanced"]==4,
                    "stopped/invalid input and physics receipts inert")
    }
    static func provenanceAndResources()throws {
        try require(NativePracticeDiagnostics(at:.nan,sourceRevision:nil,physicsReferenceRevision:nil)==nil,"invalid start")
        let c=NativePracticeDiagnostics(at:0,sourceRevision:"/private/device/id",physicsReferenceRevision:physics)!
        c.active(true,at:0)
        var samples=0
        c.sampleIfDue(at:1){samples+=1;return unknown}
        c.sampleIfDue(at:5.9){samples+=1;return reading}
        c.sampleIfDue(at:6){samples+=1;return reading}
        c.sampleIfDue(at:7){samples+=1;return reading}
        c.event(.memoryWarning,at:7);c.event(.thermalFair,at:8)
        try require(c.checkpointDue(at:8) && !c.checkpointDue(at:17.9) && c.checkpointDue(at:18),"bounded checkpoint rate")
        let report=c.report(at:18),data=try JSONEncoder().encode(report)
        let json=try JSONSerialization.jsonObject(with:data) as! [String:Any]
        try require(samples==2 && report.resourceSamples==2 && report.maxPhysicalFootprintBytes==123 &&
                    report.maxResidentBytes==100 && report.maxMetalAllocatedBytes==70,"device read rate and distinct high-water marks")
        try require(json["sourceRevision"] is NSNull && report.physicsReferenceRevision==physics &&
                    report.eventCounts["memoryWarning"]==1 && report.eventCounts["thermalFair"]==1,
                    "invalid app source not substituted with source pin")
        let resourceRows=json["resources"] as! [[String:Any]],first=resourceRows[0]["reading"] as! [String:Any]
        try require(first["physicalFootprintBytes"] is NSNull && first["thermal"] is NSNull,
                    "simulator/unavailable metrics explicit null")
        let text=String(decoding:data,as:UTF8.self)
        for forbidden in ["/private/device/id","latitude","receipt","throttle","steer","bootTime","gpuExecution","fps"] {
            try require(!text.contains(forbidden),"unexpected private or unsupported metric: \(forbidden)")
        }
    }
    static func bounds()throws {
        let c=NativePracticeDiagnostics(at:0,sourceRevision:source,physicsReferenceRevision:physics)!
        c.active(true,at:0)
        for i in 1...4096 {
            let t=Double(i)
            frame(c,t)
            c.event(.memoryWarning,at:t+0.01)
            c.input(.move,at:t+0.02)
            c.sampleIfDue(at:t+0.03){reading}
        }
        let report=c.report(at:4097)
        try require(report.valid && report.callbackGap.samples==4095 && report.recentEvents.count==96 &&
                    report.evictedEvents>0 && report.resources.count==64 && report.evictedResources>0 &&
                    report.eventCounts["memoryWarning"]==4096 && report.inputCounts["move"]==4096,
                    "bounded recent rings and all-capture counters")
        let bytes=try JSONEncoder().encode(report)
        try require(bytes.count<NativePracticeLogStore.maxReportBytes,"serialized report hard capacity")
        c.stop(at:90_000)
        try require(c.report(at:100_000).elapsedMs==86_400_000 && c.report(at:100_000).stopped,
                    "24-hour capture bound")
    }
    static func export(_ store:NativePracticeLogStore,_ file:URL)throws->[NativePracticeReport] {
        let done=DispatchSemaphore(value:0)
        store.export(to:file){_ in done.signal()}
        try require(done.wait(timeout:.now()+5) == .success,"checkpoint worker stalled")
        let json=try JSONSerialization.jsonObject(with:Data(contentsOf:file)) as! [String:Any]
        let rows=json["reports"] as! [[String:Any]]
        return try rows.map{try JSONDecoder().decode(NativePracticeReport.self,from:JSONSerialization.data(withJSONObject:$0))}
    }
    static func persistence()throws {
        let root=FileManager.default.temporaryDirectory.appendingPathComponent("practice-diagnostic-test-"+UUID().uuidString)
        try FileManager.default.createDirectory(at:root,withIntermediateDirectories:true)
        defer { try? FileManager.default.removeItem(at:root) }
        let folder=root.appendingPathComponent("owned"),share=root.appendingPathComponent("export.json")
        let first=NativePracticeLogStore(folder:folder)
        try require(!FileManager.default.fileExists(atPath:folder.path),"constructor wrote without opt-in")
        let c=NativePracticeDiagnostics(at:0,sourceRevision:source,physicsReferenceRevision:physics)!
        c.event(.memoryWarning,at:1)
        first.checkpoint(token:UUID(),report:c.report(at:2))
        var rows=try export(first,share)
        try require(rows.count==1 && rows[0].sourceRevision==source && !rows[0].stopped,
                    "nonterminal checkpoint survives before Stop")
        // Simulate process relaunch, new explicit opt-in, and coalesced writes.
        let second=NativePracticeLogStore(folder:folder)
        let d=NativePracticeDiagnostics(at:0,sourceRevision:physics,physicsReferenceRevision:physics)!
        let token=UUID()
        for i in 1...300 { d.event(.focusLost,at:Double(i));second.checkpoint(token:token,report:d.report(at:Double(i))) }
        d.stop(at:301);second.checkpoint(token:token,report:d.report(at:301))
        rows=try export(second,share)
        try require(rows.count==2 && rows[0].sourceRevision==source && !rows[0].stopped &&
                    rows[1].sourceRevision==physics && rows[1].stopped && rows[1].eventCounts["focusLost"]==300,
                    "new explicit session preserves prior completed checkpoint and latest bounded coalescing")
        // Corrupt local bytes are decoded/validated, never attached raw.
        try Data("{\"secret\":\"PRIVATE-FILE-PATH\"}".utf8).write(to:folder.appendingPathComponent("previous.json"))
        rows=try export(second,share)
        let exported=try String(contentsOf:share,encoding:.utf8)
        try require(rows.count==1 && rows[0].sourceRevision==physics && !exported.contains("PRIVATE-FILE-PATH"),
                    "corrupt private file must not be forwarded")
        // Genuine typed archive exports owned by separate controller tokens.
        // A retired completion must not delete or overwrite another receipt.
        let oldOwner=UUID(),newOwner=UUID()
        let oldFile=NativePracticeExportFile(root:root,owner:oldOwner),newFile=NativePracticeExportFile(root:root,owner:newOwner)
        try require(oldFile.directory != newFile.directory && oldFile.file != newFile.file &&
                    oldFile.file.lastPathComponent==newFile.file.lastPathComponent,"distinct owner paths, same public filename")
        for lease in [oldFile,newFile] {
            try FileManager.default.createDirectory(at:lease.directory,withIntermediateDirectories:false)
            let reports=try export(second,lease.file)
            try require(reports.count==1 && reports[0].stopped,"actual typed JSON exported to owner path")
        }
        try require(oldFile.cleanupDirectory(current:newOwner,closing:false,confirmed:true)==nil &&
                    oldFile.cleanupDirectory(current:oldOwner,closing:true,confirmed:true)==nil &&
                    newFile.cleanupDirectory(current:newOwner,closing:false,confirmed:false)==nil,
                    "stale/closing/unconfirmed completion cannot delete any export")
        try require(FileManager.default.fileExists(atPath:oldFile.file.path) && FileManager.default.fileExists(atPath:newFile.file.path),"both independently owned JSON files retained")
        let cleanup=newFile.cleanupDirectory(current:newOwner,closing:false,confirmed:true)!
        try FileManager.default.removeItem(at:cleanup)
        try require(FileManager.default.fileExists(atPath:oldFile.file.path) && !FileManager.default.fileExists(atPath:newFile.file.path),"confirmed completion deletes only its own export")
    }
    static func sharePresentation()throws {
        // Previously a nil presentedViewController could submit during the
        // automatic alert dismissal or while its SwiftUI child was detached.
        let q=NativePracticeShareGate.self
        try require(q.admit(now:1,deadline:20,closing:false,attached:true,foreground:true,transitioning:true,modal:.none) == .wait,"nil modal during dismissal is not stable")
        try require(q.admit(now:1,deadline:20,closing:false,attached:false,foreground:true,transitioning:false,modal:.none) == .wait,"detached presenter cannot present")
        try require(q.admit(now:1,deadline:20,closing:false,attached:true,foreground:false,transitioning:false,modal:.none) == .wait,"inactive scene cannot present")
        try require(q.admit(now:1,deadline:20,closing:false,attached:true,foreground:true,transitioning:false,modal:.originatingAlert) == .wait,"origin alert must dismiss")
        try require(q.admit(now:2,deadline:20,closing:false,attached:true,foreground:true,transitioning:false,modal:.none) == .present,"stable original window admits sharing")
        try require(q.admit(now:2,deadline:20,closing:false,attached:true,foreground:true,transitioning:false,modal:.unrelated) == .fail,"never dismiss unrelated modal")
        try require(q.admit(now:20,deadline:20,closing:false,attached:true,foreground:true,transitioning:false,modal:.none) == .fail,"finite export deadline")
        try require(!q.pickerObserved(ownerCurrent:true,hostOwned:true,relationship:false,completed:true,attached:true,stable:true),"completion without actual controller not a witness")
        try require(!q.pickerObserved(ownerCurrent:true,hostOwned:true,relationship:true,completed:false,attached:false,stable:true),"attempt alone not a witness")
        try require(!q.pickerObserved(ownerCurrent:true,hostOwned:true,relationship:true,completed:true,attached:true,stable:false),"unsettled picker not a witness")
        let old=UUID(),new=UUID()
        try require(!q.owns(old,current:new,closing:false) && !q.owns(old,current:old,closing:true) && !q.owns(old,current:nil,closing:false),"retired callback cannot act on new/closing/no owner")
        try require(!q.pickerObserved(ownerCurrent:false,hostOwned:true,relationship:true,completed:true,attached:true,stable:true),"retired owner cannot observe another modal")
        try require(!q.pickerObserved(ownerCurrent:true,hostOwned:false,relationship:true,completed:true,attached:true,stable:true),"detached original presenter cannot observe modal")
        try require(q.pickerObserved(ownerCurrent:true,hostOwned:true,relationship:true,completed:true,attached:false,stable:true),"remote Files picker can be presented without local outer view")
        try require(q.pickerObserved(ownerCurrent:true,hostOwned:true,relationship:true,completed:false,attached:true,stable:true),"actual settled modal attachment can precede completion")

        try require(q.filesOutcome(ownerCurrent:true,pickerIdentity:true,cancelled:true,destinationCount:0) == .cancelled,"real picker Cancel is not a Save")
        try require(q.filesOutcome(ownerCurrent:true,pickerIdentity:true,cancelled:false,destinationCount:1) == .saved,"current picker didPick confirms actual destination")
        for count in [-1,0,2] {
            try require(q.filesOutcome(ownerCurrent:true,pickerIdentity:true,cancelled:false,destinationCount:count) == .invalidSelection,"no or ambiguous destination is not a Save")
        }
        try require(q.filesOutcome(ownerCurrent:true,pickerIdentity:true,cancelled:true,destinationCount:1) == .invalidSelection,"inconsistent cancel/destination rejected")
        try require(q.filesOutcome(ownerCurrent:false,pickerIdentity:true,cancelled:false,destinationCount:1)==nil,"old owner callback not a Save")
        try require(q.filesOutcome(ownerCurrent:true,pickerIdentity:false,cancelled:true,destinationCount:0)==nil,"unrelated picker callback not a Cancel")
    }
    static func main()throws {
        try cadence();try provenanceAndResources();try bounds();try persistence();try sharePresentation()
        print("PASS native stage diagnostics: cadence/lifecycle + input/provenance + resource/bounds + atomic local checkpoint/reopen/export + bounded actual Files picker admission/outcomes")
    }
}
