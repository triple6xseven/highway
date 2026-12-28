import Foundation

/// Exact current 120 Hz accumulator from src/physics/version.js.
/// A lifecycle interruption discards fractional input; only the outer
/// session decides whether to suspend. reset() intentionally preserves the
/// interruption counter, just like the web implementation.
struct TickClock: Equatable {
    static let stepSeconds = 1.0 / 120.0

    private(set) var remainder = 0.0
    private(set) var ticks = 0
    private(set) var interruptions = 0

    mutating func reset() {
        remainder = 0
        ticks = 0
    }

    /// Returns -1 for the original invalid/suspended interval contract.
    mutating func add(_ seconds: Double) -> Int {
        guard seconds.isFinite, seconds >= 0, seconds <= 0.5 else {
            interruptions += 1
            remainder = 0
            return -1
        }
        let due = remainder + seconds * 120
        let count = Int(floor(due + 1e-9))
        remainder = due - Double(count)
        ticks += count
        return count
    }
}
