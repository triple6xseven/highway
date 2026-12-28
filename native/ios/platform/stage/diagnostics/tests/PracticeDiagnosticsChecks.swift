import Foundation

@main
enum PracticeDiagnosticsChecks {
    struct Failure:Error,CustomStringConvertible { let description:String }
    static func require(_ value:@autoclosure ()throws->Bool,_ why:String)throws {
        if try !value() { throw Failure(description:why) }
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
    private final class OutcomeBox:@unchecked Sendable {
        private let lock=NSLock()
        private var value:NativePracticeExportOutcome?
        func set(_ outcome:NativePracticeExportOutcome){lock.lock();value=outcome;lock.unlock()}
        func get()->NativePracticeExportOutcome? {lock.lock();defer{lock.unlock()};return value}
    }
    static func export(_ store:NativePracticeLogStore,_ documents:URL,owner:UUID)throws->NativePracticeExportOutcome {
        let done=DispatchSemaphore(value:0),box=OutcomeBox()
        store.exportToDocuments(documents,owner:owner){outcome in box.set(outcome);done.signal()}
        try require(done.wait(timeout:.now()+5) == .success,"checkpoint/export worker stalled")
        guard let result=box.get() else{throw Failure(description:"missing actual export outcome")}
        return result
    }
    static func verified(_ outcome:NativePracticeExportOutcome,_ documents:URL,owner:UUID)throws->(NativePracticeExportReceipt,Data,[NativePracticeReport]) {
        guard case .verified(let receipt)=outcome else{throw Failure(description:"actual verified Documents export failed: \(outcome)")}
        let file=documents.appendingPathComponent(NativePracticeLogStore.exportName),bytes=try Data(contentsOf:file)
        let json=try JSONSerialization.jsonObject(with:bytes) as! [String:Any]
        let rows=try (json["reports"] as! [[String:Any]]).map{try JSONDecoder().decode(NativePracticeReport.self,from:JSONSerialization.data(withJSONObject:$0))}
        try require(receipt.owner==owner && receipt.fileName==file.lastPathComponent && receipt.byteCount==bytes.count &&
                    receipt.reportCount==rows.count && receipt.stoppedCount==rows.filter{$0.stopped}.count &&
                    rows.allSatisfy{$0.valid} && bytes.count<=NativePracticeLogStore.maxArchiveBytes,
                    "actual readback receipt must describe genuine typed archive")
        try require(NativePracticeLogStore.verifyWrittenArchive(file:file,expectedBytes:bytes,owner:owner)==receipt,
                    "independent re-open matches genuine persisted receipt")
        #if canImport(CryptoKit)
        try require(receipt.sha256?.utf8.count==64,"Apple actual SHA-256 receipt")
        #else
        try require(receipt.sha256==nil,"host claims exact byte comparison, not unavailable CryptoKit SHA-256")
        #endif
        return (receipt,bytes,rows)
    }
    static func persistence()throws {
        let root=FileManager.default.temporaryDirectory.appendingPathComponent("practice-diagnostic-test-"+UUID().uuidString)
        try FileManager.default.createDirectory(at:root,withIntermediateDirectories:true)
        defer { try? FileManager.default.removeItem(at:root) }
        let folder=root.appendingPathComponent("private-application-support"),docs=root.appendingPathComponent("Documents")
        let file=docs.appendingPathComponent(NativePracticeLogStore.exportName)
        let first=NativePracticeLogStore(folder:folder)
        try require(!FileManager.default.fileExists(atPath:folder.path) && !FileManager.default.fileExists(atPath:docs.path),
                    "constructor wrote without opt-in or export")
        let c=NativePracticeDiagnostics(at:0,sourceRevision:source,physicsReferenceRevision:physics)!
        let firstToken=UUID(),firstOwner=UUID(),secondOwner=UUID()
        c.event(.memoryWarning,at:1)
        first.checkpoint(token:firstToken,report:c.report(at:2))
        let one=try verified(export(first,docs,owner:firstOwner),docs,owner:firstOwner)
        try require(one.2.count==1 && one.2[0].sourceRevision==source && !one.2[0].stopped,
                    "actual nonterminal typed archive survives before Stop")
        c.stop(at:3);first.checkpoint(token:firstToken,report:c.report(at:3))
        let stopped=try verified(export(first,docs,owner:firstOwner),docs,owner:firstOwner)
        try require(stopped.2.count==1 && stopped.2[0].stopped && stopped.1 != one.1,"actual stopped first receipt")
        // Simulate process relaunch, new explicit opt-in, and coalesced writes.
        // On the same fixed user-visible filename a genuine second typed
        // archive replaces (not appends to) the old valid bytes.
        let second=NativePracticeLogStore(folder:folder)
        let d=NativePracticeDiagnostics(at:0,sourceRevision:physics,physicsReferenceRevision:physics)!
        let token=UUID()
        for i in 1...300 { d.event(.focusLost,at:Double(i));second.checkpoint(token:token,report:d.report(at:Double(i))) }
        d.stop(at:301);second.checkpoint(token:token,report:d.report(at:301))
        let two=try verified(export(second,docs,owner:secondOwner),docs,owner:secondOwner)
        try require(two.2.count==2 && two.2[0].sourceRevision==source && two.2[0].stopped &&
                    two.2[1].sourceRevision==physics && two.2[1].stopped && two.2[1].eventCounts["focusLost"]==300 &&
                    two.1 != stopped.1 && two.0.stoppedCount==2,"two actual stopped typed archives, bounded coalescing")
        try require(try FileManager.default.contentsOfDirectory(atPath:docs.path)==[NativePracticeLogStore.exportName],
                    "only fixed latest typed JSON exposed, no private checkpoint or temp copies")
        try require(!NativePracticeExportGate.owns(firstOwner,current:secondOwner,closing:false) &&
                    !NativePracticeExportGate.owns(firstOwner,current:firstOwner,closing:true) &&
                    !NativePracticeExportGate.owns(firstOwner,current:nil,closing:false) &&
                    NativePracticeExportGate.owns(secondOwner,current:secondOwner,closing:false),"retired owner cannot publish verified receipt")
        // A no-reports export is a real failure, never an old-file receipt;
        // it must leave the previous valid Documents file byte-identical.
        let empty=NativePracticeLogStore(folder:root.appendingPathComponent("no-logs"))
        let noReports=try export(empty,docs,owner:UUID())
        try require(noReports == .failed(.noReports) && (try Data(contentsOf:file))==two.1,
                    "no reports cannot claim an existing file or change its bytes")
        // Actual failed filesystem destinations, including a symlink to a
        // real private checkpoint. No target is touched, no partial archive,
        // no success receipt and the current valid visible file remains.
        let fm=FileManager.default,blocked=root.appendingPathComponent("blocked-documents")
        try fm.createDirectory(at:blocked,withIntermediateDirectories:true)
        let blockedFile=blocked.appendingPathComponent(NativePracticeLogStore.exportName,isDirectory:true)
        try fm.createDirectory(at:blockedFile,withIntermediateDirectories:true)
        let marker=blockedFile.appendingPathComponent("keep")
        let keep=Data("USER-KEEP".utf8);try keep.write(to:marker)
        try require(try export(second,blocked,owner:UUID()) == .failed(.write),"directory destination must refuse actual export")
        try require(try Data(contentsOf:marker)==keep && fm.contentsOfDirectory(atPath:blockedFile.path)==["keep"],"failed write preserves unrelated directory without partial archive")
        let linked=root.appendingPathComponent("linked-documents")
        try fm.createDirectory(at:linked,withIntermediateDirectories:true)
        let privateFile=folder.appendingPathComponent("latest.json"),privateBytes=try Data(contentsOf:privateFile)
        let symlink=linked.appendingPathComponent(NativePracticeLogStore.exportName)
        try fm.createSymbolicLink(at:symlink,withDestinationURL:privateFile)
        try require(try export(second,linked,owner:UUID()) == .failed(.write),"symbolic link destination must refuse")
        try require(try Data(contentsOf:privateFile)==privateBytes && fm.destinationOfSymbolicLink(atPath:symlink.path)==privateFile.path &&
                    Data(contentsOf:file)==two.1,"failed destination cannot overwrite a private report or later archive")
        let verifyLinkFolder=root.appendingPathComponent("verify-link")
        try fm.createDirectory(at:verifyLinkFolder,withIntermediateDirectories:true)
        let verifyLink=verifyLinkFolder.appendingPathComponent(NativePracticeLogStore.exportName)
        try fm.createSymbolicLink(at:verifyLink,withDestinationURL:file)
        try require(NativePracticeLogStore.verifyWrittenArchive(file:verifyLink,expectedBytes:two.1,owner:secondOwner)==nil,
                    "exact valid JSON through symlink must not confirm a regular file")
        // Real same-length alteration of valid report bytes must not match an
        // earlier exact receipt even though the modified typed data decodes.
        var changed=two.1
        let needle=Data(source.utf8)
        guard let range=changed.range(of:needle) else{throw Failure(description:"expected genuine source revision")}
        changed[range.lowerBound]=99 // 'c', still valid lowercase 40-hex
        try changed.write(to:file,options:.atomic)
        try require(NativePracticeLogStore.verifyWrittenArchive(file:file,expectedBytes:two.1,owner:secondOwner)==nil,
                    "same-length valid typed tamper cannot confirm old write")
        // Even treating a forged readback as its own expected bytes cannot
        // authorize arbitrary unknown fields or a truncated/oversize file.
        var extra=try JSONSerialization.jsonObject(with:two.1) as! [String:Any];extra["secret"]="DO-NOT-EXPORT"
        let forged=try JSONSerialization.data(withJSONObject:extra,options:.sortedKeys)
        try forged.write(to:file,options:.atomic)
        try require(NativePracticeLogStore.verifyWrittenArchive(file:file,expectedBytes:forged,owner:secondOwner)==nil,
                    "canonical typed archive refuses unexpected fields")
        let truncated=Data(two.1.dropLast())
        try truncated.write(to:file,options:.atomic)
        try require(NativePracticeLogStore.verifyWrittenArchive(file:file,expectedBytes:truncated,owner:secondOwner)==nil,
                    "partial JSON write cannot confirm")
        let huge=Data(repeating:32,count:NativePracticeLogStore.maxArchiveBytes+1)
        try huge.write(to:file,options:.atomic)
        try require(NativePracticeLogStore.verifyWrittenArchive(file:file,expectedBytes:huge,owner:secondOwner)==nil,
                    "oversize readback cannot confirm")
        let repaired=try verified(export(second,docs,owner:secondOwner),docs,owner:secondOwner)
        try require(repaired.1==two.1,"explicit retry reconstructs sanitized archive from private typed checkpoints")
        // Corrupt private local bytes are decoded/validated, never attached raw.
        try Data("{\"secret\":\"PRIVATE-FILE-PATH\"}".utf8).write(to:folder.appendingPathComponent("previous.json"))
        let repairOwner=UUID(),safe=try verified(export(second,docs,owner:repairOwner),docs,owner:repairOwner)
        try require(safe.2.count==1 && safe.2[0].sourceRevision==physics && !String(decoding:safe.1,as:UTF8.self).contains("PRIVATE-FILE-PATH"),
                    "corrupt private file must not be forwarded")
    }
    static func main()throws {
        try cadence();try provenanceAndResources();try bounds();try persistence()
        print("PASS native stage diagnostics: cadence/lifecycle + input/provenance + resource/bounds + atomic local checkpoint + genuine typed Documents readback/ownership/tamper/failure")
    }
}
