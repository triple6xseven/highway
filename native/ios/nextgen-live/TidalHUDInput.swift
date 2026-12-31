import Foundation
#if canImport(CoreGraphics)
import CoreGraphics
#endif

/// A UIKit contact identity never escapes this bridge. All steering, feathering,
/// Nitro/brake priority and short-tap decisions remain in the original input owner.
struct TidalHUDInput<Key: Hashable> {
    private struct Contact {
        let receipt: NativeTouchReceipt
        var control: NativeArrowControl
    }
    private var contacts: [Key: Contact] = [:]
    private var arrows = LandscapeArrowInput()
    private(set) var enabled = false

    mutating func setEnabled(_ value: Bool) {
        guard enabled != value else { return }
        enabled = value
        cancel()
    }
    mutating func cancel() {
        contacts.removeAll(keepingCapacity: true)
        arrows.leaveRide() // no parked gas, no buffered tap or hidden lock
        if enabled { arrows.beginRide() }
    }
    @discardableResult mutating func begin(_ key: Key, _ c: NativeArrowControl, _ p: NativeInputPoint) -> Bool {
        guard enabled, contacts[key] == nil, c != .gasLock,
              let receipt = arrows.begin(c, at: p) else { return false }
        contacts[key] = Contact(receipt: receipt, control: c)
        return true
    }
    mutating func move(_ key: Key, _ p: NativeInputPoint, over c: NativeArrowControl?) {
        guard var owner = contacts[key], p.x.isFinite, p.y.isFinite,
              abs(p.x) <= 32768, abs(p.y) <= 32768 else { return }
        arrows.move(owner.receipt, to: p, over: c)
        if let c, Self.isPedal(c), Self.isPedal(owner.control), c != owner.control {
            owner.control = c
            contacts[key] = owner
        }
    }
    mutating func end(_ key: Key, terminal: NativeTouchTerminal, at p: NativeInputPoint) {
        guard let owner = contacts.removeValue(forKey: key) else { return }
        arrows.end(owner.receipt, terminal: terminal, at: p)
    }
    func pressed(_ c: NativeArrowControl) -> Bool { contacts.values.contains { $0.control == c } }
    mutating func sample() -> PassAssistCommand {
        let c = arrows.sample()
        return .init(steer: c.steer, throttle: c.throttle, brake: c.brake,
                     handbrake: c.handbrake, nitro: c.nitro)
    }
    private static func isPedal(_ c: NativeArrowControl) -> Bool {
        c == .gas || c == .brake || c == .handbrake || c == .nitro
    }
}

/// Geometry only at safe-area/layout changes. Reserve the original player
/// seatGauge silhouette in the lower centre before placing either thumb bank.
struct TidalHUDLayout: Equatable {
    let pads: [NativeArrowControl: CGRect]
    let menu, recover, gauge, legend: CGRect
    static func make(safe r: CGRect, interfaceScale percent: Int = 100) -> Self? {
        let w = r.width, h = r.height
        guard [r.minX,r.minY,r.maxX,r.maxY,w,h].allSatisfy(\.isFinite),
              w >= 354, h >= 210, w > h, NativeSoloSettings.interfaceChoices.contains(percent) else { return nil }
        let edge: CGFloat = 8, gap: CGFloat = 8
        let f = CGFloat(percent)/100
        // Grow actual controls, not an affine overlay transform. Smaller screens
        // may constrain growth before losing the existing 100pt centre gauge.
        // Never allow text preferences to produce sub-44pt physical hit boxes.
        let menuH = max(44,44*f), menuW = max(44,72*f)
        let baseW = min(72, max(44, floor((w - 150) / 4) - gap))
        let baseH = min(56, max(44, floor(h * 0.145)))
        let capW = floor((w - 2*edge - 4*gap - 100) / 4)
        let capH = floor((h - 2*edge - 2*gap - menuH) / 2)
        let bw = max(44,min(capW,(baseW*f).rounded(.down)))
        let bh = max(44,min(capH,(baseH*f).rounded(.down)))
        let y = r.maxY - edge - bh, y2 = y - gap - bh
        let l = r.minX + edge, right = r.maxX - edge - bw, innerRight = right - gap - bw
        func pad(_ x: CGFloat, _ y: CGFloat) -> CGRect { CGRect(x:x,y:y,width:bw,height:bh) }
        let pads: [NativeArrowControl:CGRect] = [
            .left:pad(l,y), .right:pad(l+bw+gap,y),
            .brake:pad(innerRight,y), .gas:pad(right,y),
            .handbrake:pad(innerRight,y2), .nitro:pad(right,y2)
        ]
        let centreSpace = innerRight - (l + bw*2 + gap) - gap*2
        let gw = min(158*f, centreSpace)
        guard gw >= 100 else { return nil }
        let gaugeH = 49*f
        let gauge = CGRect(x:r.midX-gw/2,y:r.maxY-edge-gaugeH,width:gw,height:gaugeH)
        let menu = CGRect(x:l,y:r.minY+edge,width:menuW,height:menuH)
        let recover = CGRect(x:l,y:y2,width:min(bw*2+gap,max(44,94*f)),height:bh)
        let legendW = min(240*f,w-menuW-2*edge-gap)
        let legend = CGRect(x:r.maxX-edge-legendW,y:r.minY+edge,width:legendW,height:40*f)
        return .init(pads:pads,menu:menu,recover:recover,gauge:gauge,legend:legend)
    }
}

struct TidalHUDReading: Equatable {
    let kmh, gear, tankPercent: Int
    let reverse: Bool
    init(metresPerSecond v: Double, gear g: Int, reverse: Bool, tank t: Double) {
        kmh = v.isFinite ? Int((min(999.0/3.6,max(0,v))*3.6).rounded()) : 0
        gear = min(99,max(1,g))
        self.reverse = reverse
        tankPercent = t.isFinite ? Int((min(1,max(0,t))*100).rounded()) : 0
    }
}

/// Recover is a session action, not a held pedal. A refused physics tick
/// disables drive input while leaving a user-controlled way out. No
/// permission persists over layout loss, background or retirement.
struct TidalHUDActionAvailability:Equatable {
    let drive,recover:Bool
    init(attached:Bool,focused:Bool,laidOut:Bool,retired:Bool,drivingRequested:Bool,recoveryRequested:Bool){
        let ready=attached && focused && laidOut && !retired
        drive=ready && drivingRequested
        recover=ready && recoveryRequested
    }
}
