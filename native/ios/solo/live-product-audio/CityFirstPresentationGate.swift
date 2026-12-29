import Foundation

/// A visible first frame is a *separate* event from upload completion or
/// a successful command commit. Until the matching Stage receipt is shown,
/// there is no control lease or physics tick. No retry loop outside the
/// existing display link, no manufactured presentation time.
struct CityFirstPresentationGate {
    enum Decision:Equatable {case wait,draw,drive,uploadTimeout,displayTimeout,invalidClock}
    private(set) var hasDisplayed=false
    private var started:Double?,uploaded:Double?,last:Double?,submission:UUID?
    private var terminal:Decision?
    mutating func reset(){self=Self()}
    mutating func poll(at timestamp:Double,uploadReady:Bool,gpuPending:Bool)->Decision {
        if let terminal{return terminal}
        guard timestamp.isFinite,timestamp>=0,last.map({timestamp >= $0}) ?? true else{terminal = .invalidClock;return .invalidClock}
        if started==nil{started=timestamp}
        last=timestamp
        if hasDisplayed{return .drive}
        if !uploadReady{if timestamp-started!>8{terminal = .uploadTimeout;return .uploadTimeout};return .wait}
        if uploaded==nil{uploaded=timestamp}
        if timestamp-uploaded!>5{terminal = .displayTimeout;return .displayTimeout}
        return submission==nil && !gpuPending ? .draw:.wait
    }
    mutating func submitted(_ id:UUID)->Bool{
        guard terminal==nil,!hasDisplayed,uploaded != nil,submission==nil else{return false}
        submission=id;return true
    }
    @discardableResult mutating func displayed(_ id:UUID,time:Double)->Bool{
        guard terminal==nil,!hasDisplayed,submission==id,time.isFinite,time>0 else{return false}
        hasDisplayed=true;return true
    }
}
enum CityForegroundInterval:Equatable {
    case step(seconds:Double,dropped:Double),invalid
    /// Retain the actual admitted prefix, discard the unrepresented tail.
    /// No giant physics catch-up, no restart on ordinary foreground delay,
    /// no fabricated time. At very low FPS simulation slows predictably.
    static func classify(previous:Double?,current:Double,cap:Double)->Self {
        guard current.isFinite,current>=0,cap.isFinite,cap>0 else{return .invalid}
        guard let previous else{return .step(seconds:0,dropped:0)}
        let elapsed=current-previous
        guard elapsed.isFinite,elapsed>=0 else{return .invalid}
        let accepted=min(elapsed,cap)
        return .step(seconds:accepted,dropped:elapsed-accepted)
    }
}
