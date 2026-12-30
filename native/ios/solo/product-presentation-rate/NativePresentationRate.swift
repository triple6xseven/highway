import Foundation

/// A render-only request, not a graphics preset or physics/touch cadence.
/// The original saved 120/unlimited values stay intact, but are not exposed
/// as supported capabilities of this current product (Auto fallback).
enum NativePresentationRate: Int, CaseIterable, Sendable {
    case automatic=0, fps30=30, fps60=60
    init(_ target:NativeSoloSettings.FPS) {
        switch target {case .f30:self = .fps30;case .f60:self = .fps60;default:self = .automatic}
    }
    static let offered:[NativeSoloSettings.FPS]=[.auto,.f30,.f60]
    static func label(_ rate:NativeSoloSettings.FPS)->String{
        switch rate {case .auto:return "Auto";case .f30:return "30 FPS";case .f60:return "60 FPS";case .f120,.unlimited:return "Auto (saved target unsupported)"}
    }
    /// The existing Canyon MTKView was fixed to 60 in Auto.
    var canyonPreferredFPS:Int {self == .automatic ? 60:rawValue}
    var logValue:String {self == .automatic ? "auto":String(rawValue)}
}

/// City still advances actual fixed-step physics and camera on every valid
/// scheduler callback. This value never creates commands, timers or leases.
/// A skipped draw is consumed through the existing observe-only path.
/// After a failed drawable attempt wait for the next eligible interval;
/// after GPU backpressure there is no catch-up burst.
struct NativeDrawCadence {
    let rate:NativePresentationRate
    private var lastAttempt:Double?
    init(_ rate:NativePresentationRate){self.rate=rate}
    mutating func reset(){lastAttempt=nil}
    mutating func permit(at t:Double)->Bool {
        guard t.isFinite,t>=0 else{return false}
        if let prior=lastAttempt,t<prior{return false}
        guard rate != .automatic else{lastAttempt=t;return true}
        let period=1.0/Double(rate.rawValue)
        // 0.25ms accommodates display timestamp rounding around a nominal
        // refresh interval; it is not accumulated and cannot permit bursts.
        if let prior=lastAttempt,t-prior+0.00025<period{return false}
        lastAttempt=t;return true
    }
}
