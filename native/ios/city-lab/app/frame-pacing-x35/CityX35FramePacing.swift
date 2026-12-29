import Foundation

/// Local opt-in fixed-space observations, not a scheduler or render authority.
/// No timestamps, UUIDs, raw controls, device names, network data or positions
/// leave this value. Quantiles are conservative bucket upper bounds.
struct CityX35FramePacing {
    static let sampleLimit=432_000 // 1h at 120 callbacks/s
    struct Distribution:Encodable,Equatable {
        private static let tail:[Double]=[125,150,200,300,500,1000,2000,5000,10000]
        private var counts=[Int](repeating:0,count:110) // 1ms through 100ms, 9 tail, overflow
        private(set) var samples=0,invalid=0,overLimit=0,atLeast50ms=0
        private var sum=0.0,maximum=0.0
        private static func rounded(_ n:Double)->Double {(n*10).rounded()/10}
        private func quantile(_ q:Double)->Double? {
            guard samples>0 else{return nil}
            let rank=max(1,Int(ceil(Double(samples)*q)));var seen=0
            for (i,n) in counts.enumerated(){
                seen+=n
                if seen>=rank {
                    if i<100{return Double(i+1)}
                    if i<109{return Self.tail[i-100]}
                    // Overflow retains maximum, but its quantile bound is
                    // unknown (and must not be reported as 10s).
                    return nil
                }
            }
            return nil
        }
        mutating func add(_ ms:Double) {
            guard samples+invalid+overLimit<CityX35FramePacing.sampleLimit else{return}
            guard ms.isFinite,ms>=0 else{invalid+=1;return}
            // Cap the representable sample magnitude to avoid infinite JSON;
            // still report that a long observation exceeded the bound.
            guard ms<=3_600_000 else{overLimit+=1;return}
            let index:Int
            if ms<=100 {index=max(0,Int(ceil(ms))-1)}
            else if let i=Self.tail.firstIndex(where:{ms<=$0}){index=100+i}
            else{index=109}
            counts[index]+=1;samples+=1
            if ms>=50{atLeast50ms+=1}
            sum+=ms;maximum=max(maximum,ms)
        }
        var valid:Bool {counts.count==110 && counts.allSatisfy{$0>=0} && counts.reduce(0,+)==samples && samples+invalid+overLimit<=CityX35FramePacing.sampleLimit && (0...samples).contains(atLeast50ms) && sum.isFinite && maximum.isFinite}
        enum Key:String,CodingKey{case samples,invalid,overLimit,atLeast50ms,meanMs,p50UpperMs,p95UpperMs,p99UpperMs,maxMs,overflowOver10s}
        func encode(to e:Encoder)throws {
            var c=e.container(keyedBy:Key.self)
            try c.encode(samples,forKey:.samples);try c.encode(invalid,forKey:.invalid);try c.encode(overLimit,forKey:.overLimit);try c.encode(atLeast50ms,forKey:.atLeast50ms)
            try c.encodeIfPresent(samples>0 ? Self.rounded(sum/Double(samples)):nil,forKey:.meanMs)
            try c.encodeIfPresent(quantile(0.5),forKey:.p50UpperMs);try c.encodeIfPresent(quantile(0.95),forKey:.p95UpperMs);try c.encodeIfPresent(quantile(0.99),forKey:.p99UpperMs)
            try c.encodeIfPresent(samples>0 ? Self.rounded(maximum):nil,forKey:.maxMs);try c.encode(counts[109],forKey:.overflowOver10s)
        }
    }
    struct Summary:Encodable,Equatable {
        let version=1
        var callbackEntry=Distribution(),callbackWork=Distribution(),callbackIdle=Distribution(),presented=Distribution(),cpuWorld=Distribution(),gpuCommand=Distribution()
        var callbacks=0,callbacksWithPendingPresentation=0,callbacksWithPendingUpload=0,callbackCuts=0,invalidPair=0,slowEntries=0,idleDominantSlowEntries=0,gpuUnavailable=0
        var valid:Bool {
            [callbackEntry,callbackWork,callbackIdle,presented,cpuWorld,gpuCommand].allSatisfy(\.valid)
            && (0...CityX35FramePacing.sampleLimit).contains(callbacks) && callbacksWithPendingPresentation+callbacksWithPendingUpload<=callbacks
            && idleDominantSlowEntries<=slowEntries && slowEntries<=callbackEntry.samples && invalidPair<=CityX35FramePacing.sampleLimit
        }
    }
    enum Pending:Equatable {case none,upload,presentation}
    private var summary=Summary()
    private var previousEntry:Double?,previousExit:Double?,open:Double?,lastPresent:Double?
    private var crossedCut=false
    var value:Summary {summary}
    private static func validTime(_ t:Double)->Bool {t.isFinite && t>=0}
    private mutating func invalid(){if summary.invalidPair<Self.sampleLimit{summary.invalidPair+=1}}
    mutating func enter(at t:Double,pending:Pending) {
        guard summary.callbacks<Self.sampleLimit else{return}
        guard open==nil,Self.validTime(t) else{invalid();cut();return}
        if let latest=previousExit,t<latest{invalid();cut();return}
        summary.callbacks+=1
        if pending == .presentation{summary.callbacksWithPendingPresentation+=1}
        if pending == .upload{summary.callbacksWithPendingUpload+=1}
        if let prior=previousEntry,let exit=previousExit {
            let gap=(t-prior)*1000,idle=(t-exit)*1000
            guard gap>=0,idle>=0 else{invalid();cut();return}
            summary.callbackEntry.add(gap);summary.callbackIdle.add(idle)
            if gap>=50 && gap<=3_600_000 {summary.slowEntries+=1;if idle>gap/2{summary.idleDominantSlowEntries+=1}}
        }
        open=t;crossedCut=false
    }
    mutating func exit(at t:Double) {
        guard let start=open else{return}
        open=nil
        guard Self.validTime(t),t>=start else{invalid();cut();return}
        summary.callbackWork.add((t-start)*1000)
        if !crossedCut{previousEntry=start;previousExit=t}
        crossedCut=false
    }
    /// Preserve dwell of an already-entered callback, but never make a gap
    /// across focus loss, recovery, mode switch, restart or recording cut.
    mutating func cut() {
        previousEntry=nil;previousExit=nil;lastPresent=nil
        if open != nil{crossedCut=true}
        if summary.callbackCuts<Self.sampleLimit{summary.callbackCuts+=1}
    }
    mutating func acceptedPresentation(at t:Double) {
        guard Self.validTime(t),t>0 else{return}
        if let last=lastPresent {
            guard t>=last else{return}
            if t>last{summary.presented.add((t-last)*1000)}
        }
        lastPresent=t
    }
    mutating func acceptedCPU(_ ms:Double){summary.cpuWorld.add(ms)}
    mutating func acceptedGPU(_ ms:Double?) {
        if let ms{summary.gpuCommand.add(ms)}
        else if summary.gpuUnavailable<Self.sampleLimit{summary.gpuUnavailable+=1}
    }
}
