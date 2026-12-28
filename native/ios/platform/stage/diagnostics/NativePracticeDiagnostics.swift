import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
#if canImport(Darwin)
import Darwin
#elseif canImport(Glibc)
import Glibc
#endif
#if os(iOS) && canImport(Darwin) && canImport(Metal)
import Metal
#endif

// Separate from the staged renderer callback/completion collector at 81915119.
// These are *stage CPU display-link deliveries and physics receipts*, not GPU
// execution, command-buffer submissions, presented frames or measured FPS.
enum PracticeDiagnosticEvent: String, Codable, CaseIterable, Sendable {
    case captureStarted, captureStopped, schedulerStarted, schedulerStopped
    case foreground, background, focusGained, focusLost, stageVisible, stageHidden
    case recordedSelected, practiceSelected, practicePaused, practiceRunning
    case recordedPlaying, recordedPaused, recordedComplete
    case resumeAccepted, resumeRefused, restartAccepted, restartRefused
    case layoutCertified, layoutRefused, ownerUnavailable
    case clockInvalid, clockReversed, clockInterrupted, schedulerGap
    case stoppedReverse, stoppedTakeoff, stoppedComponent, stoppedCommand, stoppedPose
    case unavailableMetal, invalidScene, preparationFailed, cleanupBlocked
    case liveRendererFailed, frozenRendererFailed, memoryWarning
    case thermalNominal, thermalFair, thermalSerious, thermalCritical, thermalUnknown
}

enum PracticeDiagnosticInput: String, Codable, CaseIterable, Sendable {
    case primarySequence, beginGranted, beginNoReceipt, move, ended, cancelled, lostCapture
    case allEnded, layoutInvalidated, staleOrIneligible, surfaceInterrupted
}

enum PracticeDiagnosticFrame: String, Codable, CaseIterable, Sendable {
    case baseline, idle, waiting, advanced, ignored, interrupted, terminal, schedulerGap
}

enum PracticeDiagnosticThermal: String, Codable, CaseIterable, Sendable {
    case nominal, fair, serious, critical
}

struct PracticeDiagnosticResource: Codable, Equatable, Sendable {
    let physicalFootprintBytes, residentBytes, metalAllocatedBytes: UInt64?
    let thermal: PracticeDiagnosticThermal?
    private enum CodingKeys: String, CodingKey { case physicalFootprintBytes, residentBytes, metalAllocatedBytes, thermal }
    func encode(to encoder: Encoder) throws {
        var c=encoder.container(keyedBy:CodingKeys.self)
        try c.encode(physicalFootprintBytes,forKey:.physicalFootprintBytes)
        try c.encode(residentBytes,forKey:.residentBytes)
        try c.encode(metalAllocatedBytes,forKey:.metalAllocatedBytes)
        try c.encode(thermal,forKey:.thermal)
    }
}

struct PracticeDiagnosticEventRow: Codable, Sendable {
    let atMs: UInt64
    let kind: PracticeDiagnosticEvent
}
struct PracticeDiagnosticResourceRow: Codable, Sendable {
    let atMs: UInt64
    let reading: PracticeDiagnosticResource
}

// Fixed-bin all-capture statistics, no per-frame array or sorting. p95/p99
// are nearest-rank upper bucket bounds (null for unknown/open >1024 ms tail).
struct PracticeTimingSummary: Codable, Sendable {
    let samples, over50Ms, over100Ms, over1024Ms: UInt64
    let maxMs, p50UpperMs, p95UpperMs, p99UpperMs: Double?
    private enum CodingKeys: String,CodingKey {
        case samples,over50Ms,over100Ms,over1024Ms,maxMs,p50UpperMs,p95UpperMs,p99UpperMs
    }
    func encode(to encoder:Encoder) throws {
        var c=encoder.container(keyedBy:CodingKeys.self)
        try c.encode(samples,forKey:.samples);try c.encode(over50Ms,forKey:.over50Ms)
        try c.encode(over100Ms,forKey:.over100Ms);try c.encode(over1024Ms,forKey:.over1024Ms)
        try c.encode(maxMs,forKey:.maxMs);try c.encode(p50UpperMs,forKey:.p50UpperMs)
        try c.encode(p95UpperMs,forKey:.p95UpperMs);try c.encode(p99UpperMs,forKey:.p99UpperMs)
    }
}

private struct PracticeTiming {
    // 1 ms buckets to 64; 4 ms to 256; 16 ms to 1024; then open tail.
    private var bins=[UInt64](repeating:0,count:162)
    private var count:UInt64=0, over50:UInt64=0, over100:UInt64=0, over1024:UInt64=0
    private var maximum:Double?
    mutating func add(seconds:Double) {
        let ms=seconds*1000
        guard ms.isFinite,ms>=0 else { return }
        let i:Int
        if ms<=64 { i=Int(ceil(ms)) }
        else if ms<=256 { i=64+Int(ceil((ms-64)/4)) }
        else if ms<=1024 { i=112+Int(ceil((ms-256)/16)) }
        else { i=161 }
        bins[i]+=1;count+=1;maximum=max(maximum ?? 0,ms)
        if ms>50 { over50+=1 };if ms>100 { over100+=1 };if ms>1024 { over1024+=1 }
    }
    private func quantile(_ rank:Double)->Double? {
        guard count>0 else { return nil }
        let target=max(1,UInt64(ceil(Double(count)*rank)))
        var seen:UInt64=0
        for (i,n) in bins.enumerated() {
            seen+=n
            if seen>=target {
                if i<=64 { return Double(i) }
                if i<=112 { return 64+Double(i-64)*4 }
                if i<=160 { return 256+Double(i-112)*16 }
                return nil
            }
        }
        return nil
    }
    var summary:PracticeTimingSummary {
        .init(samples:count,over50Ms:over50,over100Ms:over100,over1024Ms:over1024,
              maxMs:maximum,p50UpperMs:quantile(0.5),p95UpperMs:quantile(0.95),p99UpperMs:quantile(0.99))
    }
}

private struct PracticeRing<Element> {
    private var rows:[Element?]
    private var next=0,retained=0
    private(set) var evicted:UInt64=0
    init(capacity:Int) { rows=Array(repeating:nil,count:capacity) }
    mutating func append(_ row:Element) {
        if retained==rows.count { evicted+=1 } else { retained+=1 }
        rows[next]=row;next=(next+1)%rows.count
    }
    var ordered:[Element] {
        let first=(next+rows.count-retained)%rows.count
        return (0..<retained).compactMap { rows[(first+$0)%rows.count] }
    }
}

struct NativePracticeReport: Codable, Sendable {
    let schemaVersion:Int
    let sourceRevision,physicsReferenceRevision:String?
    let elapsedMs,activeMs:UInt64
    let stopped:Bool
    let callbackGap,ownerWork:PracticeTimingSummary
    let frameCounts,inputCounts,eventCounts:[String:UInt64]
    let scheduledTicks,attemptedTicks,committedTicks:UInt64
    let peakObservedContacts:Int
    let recentEvents:[PracticeDiagnosticEventRow]
    let evictedEvents:UInt64
    let resources:[PracticeDiagnosticResourceRow]
    let evictedResources:UInt64
    let maxPhysicalFootprintBytes,maxResidentBytes,maxMetalAllocatedBytes:UInt64?
    let resourceSamples:UInt64
    private enum CodingKeys:String,CodingKey {
        case schemaVersion,sourceRevision,physicsReferenceRevision,elapsedMs,activeMs,stopped
        case callbackGap,ownerWork,frameCounts,inputCounts,eventCounts,scheduledTicks,attemptedTicks,committedTicks
        case peakObservedContacts,recentEvents,evictedEvents,resources,evictedResources
        case maxPhysicalFootprintBytes,maxResidentBytes,maxMetalAllocatedBytes,resourceSamples
    }
    func encode(to encoder:Encoder) throws {
        var c=encoder.container(keyedBy:CodingKeys.self)
        try c.encode(schemaVersion,forKey:.schemaVersion)
        try c.encode(sourceRevision,forKey:.sourceRevision);try c.encode(physicsReferenceRevision,forKey:.physicsReferenceRevision)
        try c.encode(elapsedMs,forKey:.elapsedMs);try c.encode(activeMs,forKey:.activeMs);try c.encode(stopped,forKey:.stopped)
        try c.encode(callbackGap,forKey:.callbackGap);try c.encode(ownerWork,forKey:.ownerWork)
        try c.encode(frameCounts,forKey:.frameCounts);try c.encode(inputCounts,forKey:.inputCounts);try c.encode(eventCounts,forKey:.eventCounts)
        try c.encode(scheduledTicks,forKey:.scheduledTicks);try c.encode(attemptedTicks,forKey:.attemptedTicks);try c.encode(committedTicks,forKey:.committedTicks)
        try c.encode(peakObservedContacts,forKey:.peakObservedContacts);try c.encode(recentEvents,forKey:.recentEvents)
        try c.encode(evictedEvents,forKey:.evictedEvents);try c.encode(resources,forKey:.resources);try c.encode(evictedResources,forKey:.evictedResources)
        try c.encode(maxPhysicalFootprintBytes,forKey:.maxPhysicalFootprintBytes)
        try c.encode(maxResidentBytes,forKey:.maxResidentBytes);try c.encode(maxMetalAllocatedBytes,forKey:.maxMetalAllocatedBytes)
        try c.encode(resourceSamples,forKey:.resourceSamples)
    }
    // On-device files are only this typed, bounded schema. Decode/re-encode
    // before sharing; do not attach arbitrary contents of local files.
    var valid:Bool {
        schemaVersion==1 && elapsedMs<=86_400_000 && activeMs<=elapsedMs &&
        sourceRevision==NativePracticeDiagnostics.revision(sourceRevision) &&
        physicsReferenceRevision==NativePracticeDiagnostics.revision(physicsReferenceRevision) &&
        (0...8).contains(peakObservedContacts) && committedTicks<=attemptedTicks && attemptedTicks<=scheduledTicks &&
        Set(frameCounts.keys)==Set(PracticeDiagnosticFrame.allCases.map(\.rawValue)) &&
        Set(inputCounts.keys)==Set(PracticeDiagnosticInput.allCases.map(\.rawValue)) &&
        Set(eventCounts.keys)==Set(PracticeDiagnosticEvent.allCases.map(\.rawValue)) &&
        recentEvents.count<=NativePracticeDiagnostics.eventCapacity && resources.count<=NativePracticeDiagnostics.resourceCapacity &&
        recentEvents.allSatisfy{ $0.atMs<=elapsedMs } && resources.allSatisfy{ $0.atMs<=elapsedMs }
    }
}

/// Pure stage-owned model; create ONLY on explicit local opt-in. All input
/// and frame methods are synchronous on the app's main owner. No I/O here.
final class NativePracticeDiagnostics {
    static let eventCapacity=96,resourceCapacity=64,maxCaptureSeconds=86_400.0
    static let resourceInterval=5.0,checkpointInterval=10.0
    private let start:Double
    private let source,physicsReference:String?
    private var latest:Double,activeSince:Double?,activeDuration=0.0,lastCallback:Double?,lastReading:Double?,lastCheckpoint:Double?
    private var stopped=false
    private var callbackGap=PracticeTiming(),ownerWork=PracticeTiming()
    private var frames=Dictionary(uniqueKeysWithValues:PracticeDiagnosticFrame.allCases.map{($0.rawValue,UInt64(0))})
    private var inputs=Dictionary(uniqueKeysWithValues:PracticeDiagnosticInput.allCases.map{($0.rawValue,UInt64(0))})
    private var events=Dictionary(uniqueKeysWithValues:PracticeDiagnosticEvent.allCases.map{($0.rawValue,UInt64(0))})
    private var recent=PracticeRing<PracticeDiagnosticEventRow>(capacity:eventCapacity)
    private var readings=PracticeRing<PracticeDiagnosticResourceRow>(capacity:resourceCapacity)
    private var scheduled:UInt64=0,attempted:UInt64=0,committed:UInt64=0,resourceCount:UInt64=0
    private var peakContacts=0
    private var maxFootprint,maxResident,maxMetal:UInt64?

    static func revision(_ value:String?)->String? {
        guard let value,value.utf8.count==40,value.utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) }) else { return nil }
        return value
    }
    init?(at now:Double, sourceRevision:String?, physicsReferenceRevision:String?) {
        guard now.isFinite,(0...1_000_000_000).contains(now) else { return nil }
        start=now;latest=now;source=Self.revision(sourceRevision);physicsReference=Self.revision(physicsReferenceRevision)
        event(.captureStarted,at:now)
    }
    private func valid(_ now:Double)->Bool {
        !stopped && now.isFinite && now>=latest && now-start<=Self.maxCaptureSeconds && now<=1_000_000_000
    }
    private func relativeMs(_ now:Double)->UInt64 {
        UInt64((max(0,min(Self.maxCaptureSeconds,now-start))*1000).rounded(.down))
    }
    func event(_ kind:PracticeDiagnosticEvent,at now:Double) {
        guard valid(now) else { return }
        latest=now;events[kind.rawValue,default:0]+=1
        recent.append(.init(atMs:relativeMs(now),kind:kind))
    }
    // Input callbacks are aggregate only. No raw coordinates, command,
    // control name, receipt, timestamps or identities ever enter this method.
    func input(_ kind:PracticeDiagnosticInput,at now:Double) {
        guard valid(now) else { return }
        latest=now
        inputs[kind.rawValue,default:0]+=1
    }
    func active(_ value:Bool,at now:Double) {
        guard valid(now) else { return }
        latest=now
        if value, activeSince==nil { activeSince=now;lastCallback=nil;event(.schedulerStarted,at:now) }
        else if !value,let from=activeSince {
            activeDuration+=now-from;activeSince=nil;lastCallback=nil;event(.schedulerStopped,at:now)
        }
    }
    func frame(callbackAt:Double,finishedAt:Double,kind:PracticeDiagnosticFrame,
               scheduledTicks:Int,attemptedTicks:Int,committedTicks:Int,observedContacts:Int) {
        guard activeSince != nil,valid(finishedAt),callbackAt.isFinite,
              callbackAt>=latest,callbackAt<=finishedAt,
              (0...60).contains(scheduledTicks),(0...scheduledTicks).contains(attemptedTicks),
              (0...attemptedTicks).contains(committedTicks),(0...8).contains(observedContacts) else { return }
        if let prior=lastCallback { callbackGap.add(seconds:callbackAt-prior) }
        lastCallback=callbackAt;latest=finishedAt;ownerWork.add(seconds:finishedAt-callbackAt)
        frames[kind.rawValue,default:0]+=1
        scheduled+=UInt64(scheduledTicks);attempted+=UInt64(attemptedTicks);committed+=UInt64(committedTicks)
        peakContacts=max(peakContacts,observedContacts)
        if kind == .schedulerGap { event(.schedulerGap,at:finishedAt) }
    }
    func sampleIfDue(at now:Double,read:()->PracticeDiagnosticResource) {
        guard activeSince != nil,valid(now),lastReading.map({now-$0>=Self.resourceInterval}) ?? true else { return }
        lastReading=now;latest=now
        let value=read();resourceCount+=1;readings.append(.init(atMs:relativeMs(now),reading:value))
        if let n=value.physicalFootprintBytes { maxFootprint=max(maxFootprint ?? 0,n) }
        if let n=value.residentBytes { maxResident=max(maxResident ?? 0,n) }
        if let n=value.metalAllocatedBytes { maxMetal=max(maxMetal ?? 0,n) }
    }
    func checkpointDue(at now:Double)->Bool {
        guard valid(now),lastCheckpoint.map({now-$0>=Self.checkpointInterval}) ?? true else { return false }
        lastCheckpoint=now;return true
    }
    func stop(at now:Double) {
        // A 24 h bound is intentional; a late explicit stop never extends it.
        guard !stopped,now.isFinite,now>=latest else { return }
        let end=min(start+Self.maxCaptureSeconds,now,1_000_000_000)
        active(false,at:end);event(.captureStopped,at:end);stopped=true
    }
    func report(at now:Double)->NativePracticeReport {
        let end=stopped ? latest : max(latest,min(now.isFinite ? now : latest,start+Self.maxCaptureSeconds,1_000_000_000))
        let running=activeSince.map{max(0,end-$0)} ?? 0
        return .init(schemaVersion:1,sourceRevision:source,physicsReferenceRevision:physicsReference,
            elapsedMs:relativeMs(end),activeMs:min(relativeMs(end),UInt64(((activeDuration+running)*1000).rounded(.down))),
            stopped:stopped,callbackGap:callbackGap.summary,ownerWork:ownerWork.summary,
            frameCounts:frames,inputCounts:inputs,eventCounts:events,scheduledTicks:scheduled,attemptedTicks:attempted,
            committedTicks:committed,peakObservedContacts:peakContacts,recentEvents:recent.ordered,evictedEvents:recent.evicted,
            resources:readings.ordered,evictedResources:readings.evicted,maxPhysicalFootprintBytes:maxFootprint,
            maxResidentBytes:maxResident,maxMetalAllocatedBytes:maxMetal,resourceSamples:resourceCount)
    }
}

#if os(iOS) && canImport(Darwin) && canImport(Metal)
// Low-frequency physical-device sample using the existing owner sampler's
// TASK_VM_INFO revision-field checks (81915119). Simulator is explicitly null.
enum NativePracticeDeviceSampler {
    static func thermal()->PracticeDiagnosticThermal? {
        #if targetEnvironment(simulator)
        return nil
        #else
        switch ProcessInfo.processInfo.thermalState {
        case .nominal:return .nominal
        case .fair:return .fair
        case .serious:return .serious
        case .critical:return .critical
        @unknown default:return nil
        }
        #endif
    }
    static func sample(device:MTLDevice?)->PracticeDiagnosticResource {
        #if targetEnvironment(simulator)
        return .init(physicalFootprintBytes:nil,residentBytes:nil,metalAllocatedBytes:nil,thermal:nil)
        #else
        var info=task_vm_info_data_t()
        let requested=MemoryLayout<task_vm_info_data_t>.size/MemoryLayout<integer_t>.size
        var count=mach_msg_type_number_t(requested)
        let result=withUnsafeMutablePointer(to:&info) { value in
            value.withMemoryRebound(to:integer_t.self,capacity:requested) { words in
                task_info(mach_task_self_,task_flavor_t(TASK_VM_INFO),words,&count)
            }
        }
        func present<Value>(_ key:KeyPath<task_vm_info_data_t,Value>)->Bool {
            guard result==KERN_SUCCESS,let offset=MemoryLayout<task_vm_info_data_t>.offset(of:key) else { return false }
            return offset+MemoryLayout<Value>.size<=Int(count)*MemoryLayout<integer_t>.size
        }
        return .init(physicalFootprintBytes:present(\.phys_footprint) ? UInt64(info.phys_footprint):nil,
            residentBytes:present(\.resident_size) ? UInt64(info.resident_size):nil,
            metalAllocatedBytes:device.flatMap{ $0.currentAllocatedSize>=0 ? UInt64($0.currentAllocatedSize):nil },thermal:thermal())
        #endif
    }
}
#endif

// Best-effort asynchronous checkpoints, no per-frame I/O. Only one pending
// snapshot is retained in addition to the worker's active write.
final class NativePracticeLogStore: @unchecked Sendable {
    static let maxReportBytes=128*1024
    private struct Job:Sendable { let token:UUID;let report:NativePracticeReport }
    static let maxArchiveBytes=2*maxReportBytes+1024
    static let exportName="Highway-Native-Logs.json"
    private struct Archive:Codable { let schemaVersion:Int;let reports:[NativePracticeReport] }
    private let folder:URL
    private let queue=DispatchQueue(label:"highway.native.practice.logs",qos:.utility)
    private let lock=NSLock()
    private var pending:Job?,scheduled=false
    private var lastWrittenToken:UUID? // worker queue only; never encoded
    init(folder:URL) { self.folder=folder }
    private var current:URL { folder.appendingPathComponent("latest.json") }
    private var previous:URL { folder.appendingPathComponent("previous.json") }

    func checkpoint(token:UUID,report:NativePracticeReport) {
        guard report.valid else { return }
        lock.lock();pending=Job(token:token,report:report)
        let start = !scheduled
        if start { scheduled=true }
        lock.unlock()
        if start { queue.async { self.drain() } }
    }
    private func take()->Job? {
        lock.lock();defer{lock.unlock()}
        guard let job=pending else { scheduled=false;return nil }
        pending=nil;return job
    }
    private static func encode<T:Encodable>(_ value:T,limit:Int)throws->Data {
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
        let data=try encoder.encode(value)
        guard data.count<=limit else { throw Failure.invalidReport }
        return data
    }
    private enum Failure:Error { case invalidReport,invalidDestination }
    // Read a truly bounded regular file, even if somebody replaces it
    // between looking up its size and opening it. Never follow a symlink.
    private static func readBounded(_ file:URL,limit:Int)throws->Data {
        let fd=file.path.withCString{open($0,O_RDONLY|O_NOFOLLOW|O_CLOEXEC|O_NONBLOCK)}
        guard fd>=0 else{throw Failure.invalidDestination}
        let handle=FileHandle(fileDescriptor:fd,closeOnDealloc:true);defer{try? handle.close()}
        var opened=stat()
        guard fstat(fd,&opened)==0,(opened.st_mode & mode_t(S_IFMT))==mode_t(S_IFREG),
              opened.st_size>0,opened.st_size<=limit else{throw Failure.invalidDestination}
        let size=Int(opened.st_size)
        var data=Data()
        while data.count<=limit {
            guard let part=try handle.read(upToCount:min(32*1024,limit+1-data.count)),!part.isEmpty else{break}
            data.append(part)
        }
        // Confirm this path still names the actual regular file we read,
        // not an intervening replacement or symbolic link.
        var currentFile=stat()
        guard data.count==size,data.count<=limit,
              file.path.withCString({lstat($0,&currentFile)})==0,
              (currentFile.st_mode & mode_t(S_IFMT))==mode_t(S_IFREG),
              currentFile.st_dev==opened.st_dev,currentFile.st_ino==opened.st_ino,currentFile.st_size==opened.st_size else{
            throw Failure.invalidReport
        }
        return data
    }
    private func load(_ file:URL)->NativePracticeReport? {
        guard let data=try? Self.readBounded(file,limit:Self.maxReportBytes),
              let report=try? JSONDecoder().decode(NativePracticeReport.self,from:data),report.valid else { return nil }
        return report
    }
    private func write(_ data:Data,to file:URL)throws {
        #if os(iOS)
        try data.write(to:file,options:[.atomic,.completeFileProtectionUntilFirstUserAuthentication])
        #else
        try data.write(to:file,options:.atomic)
        #endif
    }
    private func drain() {
        while let job=take() {
            do {
                let bytes=try Self.encode(job.report,limit:Self.maxReportBytes)
                try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
                #if os(iOS)
                var location=folder,values=URLResourceValues()
                values.isExcludedFromBackup=true
                try location.setResourceValues(values)
                #endif
                // First successful checkpoint of a new explicit capture
                // keeps the last completed previous report, even across launch.
                if lastWrittenToken != job.token,let old=load(current) {
                    try write(Self.encode(old,limit:Self.maxReportBytes),to:previous)
                }
                try write(bytes,to:current);lastWrittenToken=job.token
            } catch {
                // Optional local diagnostics must never affect gameplay.
                // The next checkpoint can retry; preserve previous valid bytes.
                // Do not emit error descriptions containing private paths.
            }
        }
    }
    // Fixed destination only, private checkpoint directory is NEVER shared.
    // Atomic replacement avoids accumulating files and exposes no temporary
    // archive intentionally. The old visible archive survives a failure to
    // write. A completed write is not a successful receipt until the real
    // destination has been independently reopened and compared.
    private static func documentURL(_ documents:URL)throws->URL {
        guard documents.isFileURL,(try? FileManager.default.destinationOfSymbolicLink(atPath:documents.path))==nil else{throw Failure.invalidDestination}
        try FileManager.default.createDirectory(at:documents,withIntermediateDirectories:true)
        let root=documents.standardizedFileURL.resolvingSymlinksInPath()
        guard (try? root.resourceValues(forKeys:[.isDirectoryKey]).isDirectory)==true else{throw Failure.invalidDestination}
        let file=root.appendingPathComponent(exportName,isDirectory:false)
        guard (try? FileManager.default.destinationOfSymbolicLink(atPath:file.path))==nil else{throw Failure.invalidDestination}
        if FileManager.default.fileExists(atPath:file.path) {
            guard (try? file.resourceValues(forKeys:[.isRegularFileKey]).isRegularFile)==true else{throw Failure.invalidDestination}
        }
        return file
    }
    /// Real archive verification, used by the same export worker that
    /// provides the user's normal HUD receipt. Exact readback bytes must
    /// equal the typed sanitized archive, not just a successful write call.
    /// Canonical re-encoding additionally excludes unknown/tampered fields.
    static func verifyWrittenArchive(file:URL,expectedBytes:Data,owner:UUID)->NativePracticeExportReceipt? {
        guard file.lastPathComponent==exportName,expectedBytes.count<=maxArchiveBytes,
              let actual=try? readBounded(file,limit:maxArchiveBytes),actual==expectedBytes,
              let archive=try? JSONDecoder().decode(Archive.self,from:actual),
              archive.schemaVersion==1,(1...2).contains(archive.reports.count),archive.reports.allSatisfy({$0.valid}),
              let canonical=try? encode(archive,limit:maxArchiveBytes),canonical==actual else{return nil}
        #if canImport(CryptoKit)
        let digest=SHA256.hash(data:actual).map{String(format:"%02x",$0)}.joined()
        #else
        // Linux host still performs exact byte equality + canonical typed
        // re-encoding. Apple production additionally gives the SHA-256.
        let digest:String?=nil
        #endif
        return .init(owner:owner,fileName:exportName,byteCount:actual.count,reportCount:archive.reports.count,
                     stoppedCount:archive.reports.filter{$0.stopped}.count,sha256:digest)
    }
    // Invoke only from an explicit Export tap. All requests run on one
    // serial queue behind pending checkpoints; no stale completion deletes
    // or replaces a later file. Old owners may finish their deliberate
    // request, but cannot publish a later controller's receipt.
    func exportToDocuments(_ documents:URL,owner:UUID,completion:@escaping @Sendable (NativePracticeExportOutcome)->Void) {
        queue.async {
            let reports=[self.load(self.previous),self.load(self.current)].compactMap{$0}
            do {
                guard !reports.isEmpty else {completion(.failed(.noReports));return}
                let bytes=try Self.encode(Archive(schemaVersion:1,reports:reports),limit:Self.maxArchiveBytes)
                let file=try Self.documentURL(documents)
                try self.write(bytes,to:file)
                #if os(iOS)
                var location=file,values=URLResourceValues()
                values.isExcludedFromBackup=true
                try location.setResourceValues(values)
                #endif
                guard let receipt=Self.verifyWrittenArchive(file:file,expectedBytes:bytes,owner:owner) else{
                    completion(.failed(.verification));return
                }
                completion(.verified(receipt))
            } catch {completion(.failed(.write))}
        }
    }
}

/// Process-local UI owner token is not part of any exported data. A receipt
/// exists only if a real regular file was reopened, validated and matched
/// byte-for-byte; mere request/presentation/filename existence is not success.
struct NativePracticeExportReceipt:Equatable,Sendable {
    let owner:UUID
    let fileName:String
    let byteCount,reportCount,stoppedCount:Int
    let sha256:String?
    fileprivate init(owner:UUID,fileName:String,byteCount:Int,reportCount:Int,stoppedCount:Int,sha256:String?) {
        self.owner=owner;self.fileName=fileName;self.byteCount=byteCount;self.reportCount=reportCount
        self.stoppedCount=stoppedCount;self.sha256=sha256
    }
}
enum NativePracticeExportFailure:Equatable,Sendable {case noReports,write,verification}
enum NativePracticeExportOutcome:Equatable,Sendable {case verified(NativePracticeExportReceipt),failed(NativePracticeExportFailure)}
enum NativePracticeExportGate {
    static func owns(_ owner:UUID,current:UUID?,closing:Bool)->Bool {!closing && current==owner}
}
