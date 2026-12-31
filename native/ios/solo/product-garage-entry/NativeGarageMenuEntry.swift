import Foundation

/// A request to prepare a real *frozen* garage, not permission to drive.
/// Bound to one controller and consumed only after a reconciled display.
struct NativeGarageMenuEntry {
    enum Phase: Equatable {case absent, waiting, rendering, delivered, cancelled}
    private(set) var phase:Phase = .absent
    var dedicated:Bool {phase != .absent}
    mutating func request()->Bool {
        guard phase == .absent else{return false}
        phase = .waiting;return true
    }
    mutating func begin()->Bool {
        guard phase == .waiting else{return false}
        phase = .rendering;return true
    }
    mutating func displayed(eligible:Bool)->Bool {
        guard phase == .rendering else{return false}
        phase=eligible ? .delivered:.cancelled
        return eligible
    }
    mutating func cancel(){
        if phase == .waiting || phase == .rendering{phase = .cancelled}
    }
}
