import Foundation

/// Exact slowest 1% mean without retaining a full frame trace. Keep at most
/// ceil(limit/100) intervals in a min-heap. Every suffix requested by the
/// final sample count is contained in the heap. Export sorts only on request,
/// outside the render callback; no per-frame allocation after reserve.
struct TidalPresentedTail {
    static let maxSamples=CityX35FramePacing.sampleLimit
    static let capacity=(maxSamples+99)/100
    private var heap=[Double]()
    private(set) var samples=0
    private(set) var refused=0
    private var truncated=false
    private var total=0.0
    init(){heap.reserveCapacity(Self.capacity)}
    mutating func add(_ ms:Double) {
        guard samples<Self.maxSamples else{truncated=true;return}
        guard ms.isFinite,ms>0,ms<=3_600_000 else{if refused<Self.maxSamples{refused+=1};return}
        samples+=1;total+=ms
        if heap.count<Self.capacity {
            heap.append(ms);var i=heap.count-1
            while i>0 {
                let p=(i-1)/2
                if heap[p]<=heap[i]{break}
                heap.swapAt(i,p);i=p
            }
        }else if ms>heap[0]{
            heap[0]=ms;var i=0
            while true{
                let l=i*2+1
                if l>=heap.count{break}
                let r=l+1
                let child=r<heap.count && heap[r]<heap[l] ? r:l
                if heap[i]<=heap[child]{break}
                heap.swapAt(i,child);i=child
            }
        }
    }
    struct Summary:Encodable,Equatable {
        let intervals,slowestIntervals,retained,refused:Int
        let truncated:Bool
        let meanFPS,onePercentLowFPS:Double?
        let presentedSeconds:Double
    }
    func export()->Summary{
        guard samples>0,total>0 else{return .init(intervals:samples,slowestIntervals:0,retained:heap.count,refused:refused,truncated:truncated,meanFPS:nil,onePercentLowFPS:nil,presentedSeconds:0)}
        let k=(samples+99)/100
        let slow=heap.sorted(by:>).prefix(k).reduce(0,+)
        return .init(intervals:samples,slowestIntervals:k,retained:heap.count,refused:refused,truncated:truncated,meanFPS:1000*Double(samples)/total,onePercentLowFPS:1000*Double(k)/slow,presentedSeconds:total/1000)
    }
}

/// Opt-in one-run diagnostic adapter: reuses existing pacing histogram and
/// resource trace instead of introducing a second scheduler or samplers.
/// All receipts must belong to the currently active generation. Callbacks,
/// CPU encoding, command-completion GPU time and actual presentation are
/// separate observations. Caller is the exclusive existing Stage owner.
struct TidalPerformanceEvidence {
    enum Invalid:Error {case metadata,time}
    struct Recipe:Encodable,Equatable {
        let sourceRevision,route,quality:String
        let width,height,requestedFPS:Int
        init(sourceRevision:String,route:String,quality:String,width:Int,height:Int,requestedFPS:Int)throws{
            guard sourceRevision.utf8.count==40,sourceRevision.utf8.allSatisfy({(48...57).contains($0)||(97...102).contains($0)}),
                  !route.isEmpty,route.utf8.count<=80,!quality.isEmpty,quality.utf8.count<=40,
                  (1...8192).contains(width),(1...8192).contains(height),[0,30,60,120].contains(requestedFPS) else{throw Invalid.metadata}
            self.sourceRevision=sourceRevision;self.route=route;self.quality=quality;self.width=width;self.height=height;self.requestedFPS=requestedFPS
        }
    }
    struct Scope:Equatable {fileprivate let owner:UUID,generation:UInt64}
    private let owner=UUID(),recipe:Recipe
    private var generation:UInt64=0,phase=false,stopped=false
    private var lastPresented:(serial:UInt64,time:Double)?
    private var openCallback:Scope?
    private let started:Double
    private var latestBoundary:Double,activeSince:Double?,activeSeconds=0.0
    private var lastTerminal:UInt64=0,terminalMask:UInt64=0
    private var pacing=CityX35FramePacing(),tail=TidalPresentedTail(),resources=CityResourceTrace()
    private var stale=0,duplicate=0,badGPUTime=0,actualCommits=0,actualPresents=0
    init(recipe:Recipe,at time:Double)throws{
        guard time.isFinite,time>=0 else{throw Invalid.time}
        self.recipe=recipe;started=time;latestBoundary=time;resources.begin(at:time)
    }
    private func accepts(_ s:Scope)->Bool{!stopped && phase && s.owner==owner && s.generation==generation}
    private mutating func rejected(){if stale<Int.max{stale+=1}}
    private mutating func duplicateReceipt(){if duplicate<Int.max{duplicate+=1}}
    mutating func activate(at time:Double)->Scope? {
        guard !stopped,!phase,time.isFinite,time>=latestBoundary,generation<UInt64.max else{return nil}
        generation+=1;phase=true;activeSince=time;latestBoundary=time;lastPresented=nil;lastTerminal=0;terminalMask=0
        return .init(owner:owner,generation:generation)
    }
    /// Cutting the generation also closes an entered callback at the observed
    /// cut time. A late exit or presented callback from that generation has
    /// no effect, and no background elapsed time contributes to FPS.
    mutating func cut(at time:Double){
        guard phase else{return}
        pacing.cut()
        if openCallback != nil{pacing.exit(at:time);openCallback=nil}
        if let began=activeSince,time.isFinite,time>=began{activeSeconds+=time-began;latestBoundary=time}
        phase=false;activeSince=nil;lastPresented=nil
    }
    mutating func enter(_ scope:Scope,at time:Double,pending:CityX35FramePacing.Pending){
        guard accepts(scope) else{rejected();return}
        guard openCallback==nil else{duplicateReceipt();return}
        pacing.enter(at:time,pending:pending);openCallback=scope
    }
    mutating func exit(_ scope:Scope,at time:Double){
        guard accepts(scope),openCallback==scope else{rejected();return}
        pacing.exit(at:time);openCallback=nil
    }
    mutating func cpuEncoding(_ scope:Scope,milliseconds:Double){
        guard accepts(scope) else{rejected();return};pacing.acceptedCPU(milliseconds)
    }
    /// Must be called only after the actual command's terminal completed
    /// state, not submission/encoded/scheduled. Missing timing remains null.
    /// Fixed receipt window accepts out-of-order completions and rejects
    /// duplicates. The live renderer allows two in-flight commands, so its
    /// 64-slot proof window cannot grow unbounded.
    mutating func completed(_ scope:Scope,serial:UInt64,gpuStart:Double?,gpuEnd:Double?){
        guard accepts(scope) else{rejected();return}
        guard serial>0 else{duplicateReceipt();return}
        if serial>lastTerminal{
            let shift=serial-lastTerminal
            terminalMask=shift<64 ? (terminalMask << Int(shift))|1 : 1
            lastTerminal=serial
        }else{
            let back=lastTerminal-serial
            guard back<64 else{duplicateReceipt();return}
            let bit=UInt64(1)<<Int(back)
            guard terminalMask & bit == 0 else{duplicateReceipt();return}
            terminalMask |= bit
        }
        if actualCommits<Int.max{actualCommits+=1}
        if let a=gpuStart,let b=gpuEnd,a.isFinite,b.isFinite,a>0,b>a,(b-a)<=3600{
            pacing.acceptedGPU((b-a)*1000)
        }else{if badGPUTime<Int.max{badGPUTime+=1};pacing.acceptedGPU(nil)}
    }
    /// Only call on actual CAMetalDrawable positive presentedTime.
    mutating func presented(_ scope:Scope,serial:UInt64,time:Double){
        guard accepts(scope) else{rejected();return}
        guard serial>0,time.isFinite,time>0 else{duplicateReceipt();return}
        if let last=lastPresented{
            guard serial>last.serial,time>last.time else{duplicateReceipt();return}
            tail.add((time-last.time)*1000)
        }
        lastPresented=(serial,time)
        if actualPresents<Int.max{actualPresents+=1};pacing.acceptedPresentation(at:time)
    }
    mutating func sampleResources(_ scope:Scope,at time:Double,_ read:()->PracticeDiagnosticResource){
        guard accepts(scope) else{rejected();return};resources.observe(at:time,read)
    }
    mutating func stop(at time:Double){guard !stopped else{return};cut(at:time);resources.stop();stopped=true}
    struct Report:Encodable {
        let schema="highway-tidal-performance-v1"
        let recipe:Recipe
        let pacing:CityX35FramePacing.Summary
        let actualPresentedIntervals:TidalPresentedTail.Summary
        let resources:CityResourceTrace
        let activeSeconds:Double
        let actualCompletions,actualPresentations,staleReceipts,duplicateOrInvalidReceipts,gpuUnavailable:Int
        let stopped:Bool
    }
    /// Export only after explicitly stopping, keeping measurement sums and
    /// baseline immutable. Resource and pacing types are the existing ones.
    func report()->Report? {
        guard stopped else{return nil}
        return .init(recipe:recipe,pacing:pacing.value,actualPresentedIntervals:tail.export(),resources:resources,activeSeconds:activeSeconds,actualCompletions:actualCommits,actualPresentations:actualPresents,staleReceipts:stale,duplicateOrInvalidReceipts:duplicate,gpuUnavailable:badGPUTime,stopped:stopped)
    }
}
