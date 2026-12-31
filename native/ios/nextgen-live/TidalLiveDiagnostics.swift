import Foundation

/// Bounded local evidence, without retaining one event per frame. A Metal
/// command completion is never a presentation. Reset interval baseline on
/// interruption, not the accumulated counters.
struct TidalLiveDiagnostics {
    enum Event:String,CaseIterable {case callback,missingDrawable,invalidFrame,backpressure,submitted,completed,presented,unshown,failed,physicsRefused,recover,focusLost}
    private var counts=[UInt64](repeating:0,count:12)
    private var intervals=[UInt64](repeating:0,count:9)
    private var previous:Double?
    private(set) var maxIntervalMs=0.0,discardedSeconds=0.0
    private(set) var actualTicks:UInt64=0,intervalSamples:UInt64=0
    private static let bounds:[Double]=[8.34,16.67,20,25,33.34,50,100,1000]
    private static func plus(_ n:UInt64,_ d:UInt64=1)->UInt64 {
        let (r,over)=n.addingReportingOverflow(d);return over ? .max:r
    }
    mutating func record(_ e:Event,time:Double?=nil) {
        let i=Self.index(e);counts[i]=Self.plus(counts[i])
        if e == .focusLost || e == .recover{previous=nil}
        guard e == .presented,let t=time,t.isFinite,t>0 else{return}
        guard let old=previous else{previous=t;return}
        guard t>old else{return}
        previous=t
        let ms=(t-old)*1000
        guard ms.isFinite else{return}
        let bucket=Self.bounds.firstIndex(where:{ms<=$0}) ?? Self.bounds.count
        intervals[bucket]=Self.plus(intervals[bucket]);intervalSamples=Self.plus(intervalSamples)
        maxIntervalMs=max(maxIntervalMs,ms)
    }
    mutating func committed(_ count:Int,discarded:Double) {
        if count>0{actualTicks=Self.plus(actualTicks,UInt64(count))}
        if discarded.isFinite && discarded>0 {discardedSeconds=min(1e9,discardedSeconds+discarded)}
    }
    private static func index(_ e:Event)->Int {
        switch e{case .callback:return 0;case .missingDrawable:return 1;case .invalidFrame:return 2;case .backpressure:return 3;case .submitted:return 4;case .completed:return 5;case .presented:return 6;case .unshown:return 7;case .failed:return 8;case .physicsRefused:return 9;case .recover:return 10;case .focusLost:return 11}
    }
    func export()->[String:Any]{
        ["counts":Dictionary(uniqueKeysWithValues:Event.allCases.map{($0.rawValue,counts[Self.index($0)])}),
         "presentedIntervalUpperMs":Self.bounds,"presentedIntervalBuckets":intervals,
         "presentedIntervalSamples":intervalSamples,"maxPresentedIntervalMs":maxIntervalMs,"actualTicks":actualTicks,"discardedSeconds":discardedSeconds]
    }
}
