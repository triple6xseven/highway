import Foundation

/// User-opt-in, in-memory local diagnostic counters. Identity keys and the
/// latest callback timestamp are transient matching inputs only, NEVER
/// Codable report properties. No renderer/physics authority or FPS claim.
struct CityX33PreviewDiagnostics {
    static let eventCap=60_000
    static let receiptCap=3
    enum Phase:String,Codable,CaseIterable {
        case loading,metalUnavailable,assetsUnavailable,running,pausedInitial,pausedUser,pausedFocus,pausedGap,pausedInvalidInput,pausedMaterial,pausedRecovered
        case refusedStreet,refusedWall,refusedRidge,refusedFlight,refusedLine,refusedTile,refusedState,retired
    }
    enum Issue:String,Codable,CaseIterable {
        case invalidAttachment,layoutUnavailable,metalUnavailable,materialUnavailable,stageUnavailable,drawableUnavailable,gpuFailed,invalidReceipt,cleanupBlocked
    }
    struct Counters:Codable,Equatable {
        fileprivate(set) var submissions=0,initSubmitted=0,initCompleted=0,initFailed=0,initPending=0
        fileprivate(set) var frameSubmitted=0,frameCompleted=0,frameFailed=0,framePending=0
        fileprivate(set) var framePresented=0,frameAwaitingPresentation=0,frameUnshown=0
        fileprivate(set) var unmatchedEvents=0,runs=0,restarts=0,layoutFailures=0,cuts=0
    }
    struct Cadence:Codable,Equatable {
        fileprivate(set) var callbacks=0,firstCallbacks=0,invalidIntervals=0
        // Actual display-link callback spacing, not GPU/presented FPS.
        // Bucket upper bounds 8,12,17,25,34,50,100 ms; final >100 ms.
        fileprivate(set) var intervalBuckets=[Int](repeating:0,count:8)
        static let limitsMillis:[Double]=[8,12,17,25,34,50,100]
    }
    struct Report:Encodable {
        let schema="highway-native-city-preview-diagnostics-v1"
        let edition="io.github.triple6xseven.highway.nativeprototype"
        let scope="local-opt-in-adapter-events-not-gpu-fps-or-production-qualification"
        let sourceRevision:String?
        let version,build:String?
        fileprivate(set) var performance:CityX33PreviewMetrics.Summary?
        fileprivate(set) var initialPhase:Phase,finalPhase:Phase
        fileprivate(set) var finalIssue:Issue?
        fileprivate(set) var issueCounts=[Issue:Int]()
        fileprivate(set) var events=0
        fileprivate(set) var eventLimitReached=false
        fileprivate(set) var counters=Counters()
        fileprivate(set) var cadence=Cadence()
        var valid:Bool {
            let c=counters,h=cadence
            let counts=[c.submissions,c.initSubmitted,c.initCompleted,c.initFailed,c.initPending,c.frameSubmitted,c.frameCompleted,c.frameFailed,c.framePending,
                        c.framePresented,c.frameAwaitingPresentation,c.frameUnshown,c.unmatchedEvents,c.runs,c.restarts,c.layoutFailures,c.cuts,h.callbacks,h.firstCallbacks,h.invalidIntervals]+h.intervalBuckets+Array(issueCounts.values)
            return events>=0 && events<=CityX33PreviewDiagnostics.eventCap && counts.allSatisfy{(0...events).contains($0)}
                && c.submissions==c.initSubmitted+c.frameSubmitted
                && c.initSubmitted==c.initCompleted+c.initFailed+c.initPending
                && c.frameSubmitted==c.frameCompleted+c.frameFailed+c.framePending
                && c.frameCompleted==c.framePresented+c.frameAwaitingPresentation+c.frameUnshown
                && c.initPending+c.framePending<=1 && c.frameAwaitingPresentation<=CityX33PreviewDiagnostics.receiptCap
                && h.intervalBuckets.count==8 && h.callbacks==h.firstCallbacks+h.invalidIntervals+h.intervalBuckets.reduce(0,+)
        }
        // Explicit object keyed by fixed enum raw values, not arbitrary
        // error text, underlying UUIDs, scene coordinates, paths or dates.
        func encode(to encoder:Encoder)throws {
            enum Key:String,CodingKey {
                case schema,edition,scope,sourceRevision,version,build,performance,initialPhase,finalPhase,finalIssue,issueCounts,events,eventLimitReached,counters,cadence
            }
            guard valid else{throw ExportFailure.inconsistent}
            var c=encoder.container(keyedBy:Key.self)
            try c.encode(schema,forKey:.schema);try c.encode(edition,forKey:.edition);try c.encode(scope,forKey:.scope)
            try c.encodeIfPresent(sourceRevision,forKey:.sourceRevision);try c.encodeIfPresent(version,forKey:.version);try c.encodeIfPresent(build,forKey:.build);try c.encodeIfPresent(performance,forKey:.performance);try c.encode(initialPhase,forKey:.initialPhase);try c.encode(finalPhase,forKey:.finalPhase)
            try c.encodeIfPresent(finalIssue,forKey:.finalIssue);try c.encode(Dictionary(uniqueKeysWithValues:issueCounts.map{($0.key.rawValue,$0.value)}),forKey:.issueCounts)
            try c.encode(events,forKey:.events);try c.encode(eventLimitReached,forKey:.eventLimitReached);try c.encode(counters,forKey:.counters);try c.encode(cadence,forKey:.cadence)
        }
    }
    enum ExportFailure:Error {case noStoppedRecording,inconsistent}
    private struct Pending {let key:CityDevFrameKey;var presentationEligible:Bool}
    private var latestPhase:Phase = .loading
    private var latestIssue:Issue?
    private var pending:Pending?
    private var awaiting=[CityDevFrameKey]()
    private var recent=[CityDevFrameKey]()
    private var lastCallback:Double?
    private var lastPresented=0.0
    private var value:Report?
    private(set) var recording=false
    var hasReport:Bool {value != nil}
    var isAtLimit:Bool {value?.eventLimitReached==true}
    var observedFrames:Int {value?.counters.framePresented ?? 0}
    var observedFailures:Int {(value?.counters.initFailed ?? 0)+(value?.counters.frameFailed ?? 0)}
    var statusSummary:String {
        if recording {return isAtLimit ? "Diagnostics: limit reached; stop to export":"Diagnostics: recording locally"}
        return hasReport ? "Diagnostics: report ready to share":"Diagnostics: off"
    }
    mutating func start(sourceRevision:String?,version:String?=nil,build:String?=nil) {
        guard !recording else{return}
        pending=nil;awaiting.removeAll(keepingCapacity:true);recent.removeAll(keepingCapacity:true);lastCallback=nil;lastPresented=0
        let identity=CityX33PreviewBuild(version:version,build:build,sourceRevision:sourceRevision)
        value=Report(sourceRevision:identity.sourceRevision,version:identity.version,build:identity.build,initialPhase:latestPhase,finalPhase:latestPhase,finalIssue:latestIssue)
        recording=true
    }
    mutating func stop(performance:CityX33PreviewMetrics.Summary?=nil) {
        guard recording else{return}
        value?.performance=performance
        recording=false;pending=nil;awaiting.removeAll();recent.removeAll();lastCallback=nil;lastPresented=0
        // Preserve the actual unresolved/presentation-awaiting counts at
        // the cut. Unknown late callbacks never retroactively become shown.
    }
    func export()throws->Data {
        guard !recording,let value else{throw ExportFailure.noStoppedRecording}
        guard value.valid else{throw ExportFailure.inconsistent}
        let e=JSONEncoder();e.outputFormatting=[.prettyPrinted,.sortedKeys]
        return try e.encode(value)
    }
    func immediateReport(build:CityX33PreviewBuild,performance:CityX33PreviewMetrics.Summary)throws->Data {
        var copy=CityX33PreviewDiagnostics()
        copy.phase(latestPhase);copy.issue(latestIssue)
        copy.start(sourceRevision:build.sourceRevision,version:build.version,build:build.build)
        copy.stop(performance:performance)
        return try copy.export()
    }
    /// Every mutation is bounded, including ignored malformed events.
    /// Preexisting in-flight callbacks after Start are unmatched, not success.
    private mutating func accept()->Bool {
        guard recording,let events=value?.events else{return false}
        guard events<Self.eventCap else{value?.eventLimitReached=true;return false}
        value?.events+=1
        if events+1==Self.eventCap {value?.eventLimitReached=true}
        return true
    }
    private mutating func mismatch(){value?.counters.unmatchedEvents+=1}
    private mutating func remember(_ key:CityDevFrameKey) {
        if recent.count == 6 {recent.removeFirst()}
        recent.append(key)
    }
    private mutating func presentationCut() {
        if let n=value?.counters.frameAwaitingPresentation {value?.counters.frameUnshown+=n}
        value?.counters.frameAwaitingPresentation=0;awaiting.removeAll(keepingCapacity:true)
        pending?.presentationEligible=false;lastCallback=nil
    }
    mutating func phase(_ phase:Phase) {
        guard latestPhase != phase else{return}
        let before=latestPhase;latestPhase=phase
        guard accept() else{return}
        value?.finalPhase=phase
        if phase != .running && before == .running {value?.counters.cuts+=1;presentationCut()}
        if phase == .running {value?.counters.runs+=1;lastCallback=nil}
    }
    mutating func issue(_ issue:Issue?) {
        guard latestIssue != issue else{return}
        latestIssue=issue
        guard accept() else{return}
        value?.finalIssue=issue
        if let issue {value?.issueCounts[issue,default:0]+=1}
    }
    mutating func layout(_ certified:Bool) {
        guard !certified,accept() else{return}
        value?.counters.layoutFailures+=1;presentationCut()
    }
    mutating func restart() {
        guard accept() else{return}
        value?.counters.restarts+=1;presentationCut()
    }
    mutating func callback(at now:Double) {
        guard accept() else{return}
        value?.cadence.callbacks+=1
        guard now.isFinite,now>=0 else{value?.cadence.invalidIntervals+=1;lastCallback=nil;return}
        guard let before=lastCallback else{value?.cadence.firstCallbacks+=1;lastCallback=now;return}
        let ms=(now-before)*1000
        guard ms.isFinite,ms>0 else{value?.cadence.invalidIntervals+=1;lastCallback=nil;return}
        lastCallback=now
        let i=Cadence.limitsMillis.firstIndex(where:{ms<=$0}) ?? 7
        value?.cadence.intervalBuckets[i]+=1
    }
    mutating func submitted(_ key:CityDevFrameKey) {
        guard accept() else{return}
        let presentation=key.presentationRequested
        guard pending==nil,key.tick>=0,!recent.contains(where:{$0.command==key.command}),
              !awaiting.contains(where:{$0.command==key.command}),
              presentation ? (key.view != nil && key.material != nil && latestPhase == .running):(key.view==nil && key.material==nil)
        else{mismatch();return}
        pending=Pending(key:key,presentationEligible:presentation && latestPhase == .running)
        value?.counters.submissions+=1
        if presentation {value?.counters.frameSubmitted+=1;value?.counters.framePending=1}
        else {value?.counters.initSubmitted+=1;value?.counters.initPending=1}
        remember(key)
    }
    mutating func terminal(_ key:CityDevFrameKey,success:Bool) {
        guard accept() else{return}
        guard let p=pending,p.key==key else{mismatch();return}
        pending=nil
        if key.presentationRequested {
            value?.counters.framePending=0
            if !success {value?.counters.frameFailed+=1;return}
            value?.counters.frameCompleted+=1
            if p.presentationEligible && latestPhase == .running {
                if awaiting.count==Self.receiptCap {awaiting.removeFirst();value?.counters.frameUnshown+=1;value?.counters.frameAwaitingPresentation-=1}
                awaiting.append(key);value?.counters.frameAwaitingPresentation+=1
            } else {value?.counters.frameUnshown+=1}
        } else {
            value?.counters.initPending=0
            if success {value?.counters.initCompleted+=1}else{value?.counters.initFailed+=1}
        }
    }
    /// Actual adapter drain may precede the matching completion Task.
    /// Only the exact retained pending terminal can contribute to counts;
    /// a previously matched terminal must not be counted twice.
    mutating func drained(_ key:CityDevFrameKey?,success:Bool?) {
        phase(.retired)
        guard let key,let success,pending?.key==key else{return}
        terminal(key,success:success)
    }
    /// Existing adapter only emits presentation AFTER its matching terminal.
    /// Require that same retained key and finite, positive real drawable time.
    /// The time is checked and discarded; not exported or used as FPS.
    mutating func presented(_ key:CityDevFrameKey,at time:Double) {
        guard accept() else{return}
        guard key.presentationRequested,time.isFinite,time>0,time>=lastPresented,latestPhase == .running,
              let i=awaiting.firstIndex(of:key) else{mismatch();return}
        lastPresented=time;awaiting.remove(at:i);value?.counters.frameAwaitingPresentation-=1;value?.counters.framePresented+=1
    }
}

/// Always-visible, bounded anonymous HUD observations. The owner adapter
/// already admits exact real events; this independently matches the
/// full identities and never derives FPS from display-link callbacks.
struct CityX33PreviewMetrics {
    struct Summary:Encodable,Equatable {
        let presentedFPS,cpuWorldMilliseconds,gpuCommandMilliseconds:Double?
        let presentedIntervals,cpuSamples,gpuSamples:Int
        let actualDrivingSubmissions,actualTerminalSuccess,actualTerminalFailure,actualPresented:Int
    }
    private var running=false,pending:CityDevFrameKey?,cpuSeen=false,pendingEligible=false
    private var completed=[CityDevFrameKey]()
    private var latestPresented:Double?
    private var intervals=[Double](),cpu=[Double](),gpu=[Double]()
    private var submits=0,successes=0,failures=0,presentations=0
    private static let cap=60
    private static func append(_ x:Double,_ into:inout [Double]) {
        if into.count==cap {into.removeFirst()}
        into.append(x)
    }
    static func safeMillis(_ x:Double)->Bool {x.isFinite && x>=0 && x<=10_000}
    private static func increment(_ n:inout Int) {if n<CityX33PreviewDiagnostics.eventCap{n+=1}}
    mutating func phase(running value:Bool) {
        guard running != value else{return}
        running=value;completed.removeAll(keepingCapacity:true)
        if !value {pendingEligible=false}
        if value {latestPresented=nil;intervals.removeAll(keepingCapacity:true);cpu.removeAll(keepingCapacity:true);gpu.removeAll(keepingCapacity:true)}
    }
    mutating func submitted(_ k:CityDevFrameKey) {
        guard k.presentationRequested,k.view != nil,k.material != nil,running,pending==nil,
              !completed.contains(where:{$0.command==k.command}) else{return}
        pending=k;cpuSeen=false;pendingEligible=true;Self.increment(&submits)
    }
    mutating func renderTiming(_ k:CityDevFrameKey,milliseconds:Double) {
        guard running,pendingEligible,pending==k,!cpuSeen,Self.safeMillis(milliseconds) else{return}
        cpuSeen=true;Self.append(milliseconds,&cpu)
    }
    mutating func terminal(_ k:CityDevFrameKey,success:Bool,gpuMilliseconds:Double?) {
        guard pending==k else{return}
        let eligible=pendingEligible;pending=nil;cpuSeen=false;pendingEligible=false
        if success {
            Self.increment(&successes)
            if eligible,let ms=gpuMilliseconds,Self.safeMillis(ms) {Self.append(ms,&gpu)}
            if running && eligible {
                if completed.count==CityX33PreviewDiagnostics.receiptCap {completed.removeFirst()}
                completed.append(k)
            }
        } else {Self.increment(&failures)}
    }
    mutating func presented(_ k:CityDevFrameKey,at time:Double) {
        guard running,time.isFinite,time>0,let i=completed.firstIndex(of:k) else{return}
        if let prior=latestPresented {
            let dt=time-prior
            guard dt>=0,dt.isFinite else{return}
            if dt>2 {intervals.removeAll(keepingCapacity:true)}else if dt>0 {Self.append(dt,&intervals)}
        }
        latestPresented=time;completed.remove(at:i);Self.increment(&presentations)
    }
    func summary(at now:Double,requireFresh:Bool)->Summary {
        let fresh=latestPresented.map{now.isFinite && now >= $0 && now-$0<=2} ?? false
        let showFPS = !intervals.isEmpty && (!requireFresh || (running && fresh))
        func mean(_ a:[Double])->Double? {
            guard !a.isEmpty,!requireFresh || running else{return nil}
            let x=a.reduce(0,+)/Double(a.count)
            return (x*10).rounded()/10
        }
        let fps=showFPS ? Double(intervals.count)/intervals.reduce(0,+):0
        return .init(presentedFPS:showFPS && fps.isFinite && fps<=1000 ? (fps*10).rounded()/10:nil,
                     cpuWorldMilliseconds:mean(cpu),gpuCommandMilliseconds:mean(gpu),
                     presentedIntervals:intervals.count,cpuSamples:cpu.count,gpuSamples:gpu.count,
                     actualDrivingSubmissions:submits,actualTerminalSuccess:successes,actualTerminalFailure:failures,actualPresented:presentations)
    }
}

/// Public build metadata only; no arbitrary Bundle strings in the report.
struct CityX33PreviewBuild:Encodable,Equatable {
    let version,build,sourceRevision:String?
    init(version:String?,build:String?,sourceRevision:String?) {
        func numeric(_ s:String?)->String? {s.flatMap{v in !v.isEmpty && v.utf8.count<=24 && v.utf8.allSatisfy{(48...57).contains($0)||$0==46} ? v:nil}}
        self.version=numeric(version);self.build=numeric(build)
        self.sourceRevision=sourceRevision.flatMap{s in s.utf8.count==40 && s.utf8.allSatisfy{(48...57).contains($0)||(97...102).contains($0)} ? s:nil}
    }
    var hud:String {
        let release=version.map{"v"+String($0.prefix(10))} ?? "v?"
        let number=build.map{"("+String($0.prefix(10))+")"} ?? "(?)"
        let sha=sourceRevision.map{String($0.prefix(7))} ?? "SHA unavailable"
        return "X33 "+release+" "+number+" · "+sha
    }
}
