import Foundation

/// Render cadence is not physics cadence. Bounded debt prevents a screenshot,
/// debugger or delayed display callback from launching a burst of hundreds
/// of simulation ticks. A recoverable timing gap never pauses the driver.
struct TidalLiveClock {
    static let step=1.0/120.0
    static let maxSteps=12
    private var last:Double?
    private var debt=0.0
    mutating func reset(){last=nil;debt=0}
    struct Advance:Equatable {let steps:Int,discardedSeconds:Double}
    mutating func advance(at now:Double)->Advance {
        guard now.isFinite,now>=0 else{reset();return .init(steps:0,discardedSeconds:0)}
        guard let last else{self.last=now;return .init(steps:0,discardedSeconds:0)}
        guard now>=last else{reset();self.last=now;return .init(steps:0,discardedSeconds:0)}
        self.last=now
        let elapsed=now-last,maxDebt=Self.step*Double(Self.maxSteps)
        let raw=debt+elapsed,discarded=max(0,raw-maxDebt)
        debt=min(raw,maxDebt)
        // The small tolerance accounts for binary display timestamp rounding.
        // It cannot accumulate an extra tick across callbacks.
        let steps=min(Self.maxSteps,Int(floor((debt+1e-10)/Self.step)))
        debt=max(0,debt-Double(steps)*Self.step)
        return .init(steps:steps,discardedSeconds:discarded)
    }
}
