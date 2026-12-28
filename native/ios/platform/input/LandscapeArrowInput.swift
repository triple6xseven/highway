import Foundation

// The first native offline pass uses the source's modern Arrows mode. No
// guessed physics, key bindings, tilt, Thumb, wheel or auto-steering here.
enum NativeArrowControl: String, CaseIterable, Codable, Hashable {
    case left, right, gas, brake, handbrake, nitro, gasLock
    fileprivate var slidePedal: Bool {
        self == .gas || self == .brake || self == .handbrake || self == .nitro
    }
    fileprivate var feathered: Bool { self == .gas || self == .brake || self == .handbrake }
    fileprivate var bufferedTap: Bool { self == .left || self == .right || self == .gas || self == .brake }
}
enum NativeTouchTerminal: String, Codable, Equatable {
    case ended, cancelled, lostCapture
}
enum NativeArrowPhase: String, Codable, Equatable {
    case inactive, driving, paused
}

// Coordinates are logical VIEW points, not drawable pixels. The shipped
// web input uses CSS pixels for these exact pressure/gesture thresholds.
struct NativeInputPoint: Codable, Equatable {
    let x, y: Double
    fileprivate var valid: Bool {
        x.isFinite && y.isFinite && abs(x) <= 32768 && abs(y) <= 32768
    }
}

// Small, process-local ephemeral receipt assigned to a real native touch.
// Adapter retains it until that touch's terminal. Never log or persist it.
struct NativeTouchReceipt: Hashable {
    fileprivate let serial: UInt64
}

struct NativeArrowCommand: Codable, Equatable {
    var steer, throttle, brake, handbrake: Double
    var nitro: Bool
    static let neutral = NativeArrowCommand(steer: 0, throttle: 0, brake: 0, handbrake: 0, nitro: false)
}

// Nothing here grants permission to advance a physics tick. The platform
// drives this reducer on its input/render owner thread and the future
// runtime consumes one immutable command per actual sample, not per event.
struct LandscapeArrowInput {
    static let contactLimit = 8
    static let featherPoints = 60.0
    static let lockSwipeVertical = 42.0
    static let lockSwipeHorizontalLimit = 44.0

    private struct Held {
        var control: NativeArrowControl
        var startY: Double
        var pressure = 1.0
        var sampled = false
    }
    private struct LockGrip {
        let receipt: NativeTouchReceipt
        let origin: NativeInputPoint
        var progress = 0.0
    }

    private var held: [NativeTouchReceipt: Held] = [:]
    private var parkedGas: [NativeTouchReceipt: Held] = [:]
    private var taps: [NativeArrowControl: Double] = [:]
    private var grip: LockGrip?
    private var serial: UInt64 = 0
    private(set) var gasLocked = false
    private(set) var phase: NativeArrowPhase = .inactive
    var liveCount: Int { held.count }
    var parkedGasCount: Int { parkedGas.count }
    var gasLockArming: Bool { grip != nil }
    var gasLockProgress: Double { grip?.progress ?? 0 }
    var manualDriveActive: Bool { phase == .driving && !held.isEmpty }

    init() {
        held.reserveCapacity(Self.contactLimit)
        parkedGas.reserveCapacity(Self.contactLimit)
        taps.reserveCapacity(4)
    }

    // Only the active offline practice owner may begin/resume a ride.
    // Every new ride starts with the original manual throttle state.
    mutating func beginRide() {
        clearMomentary(); gasLocked = false; phase = .driving
    }
    mutating func leaveRide() {
        clearMomentary(); gasLocked = false; phase = .inactive
    }

    // UIKit adapter must call this on ANY genuine new sole/primary touch
    // sequence, including a non-driving target while paused. Browser
    // source releaseTouchOwners(false) retires stale contacts without a
    // buffered tap; already completed taps remain until the next sample.
    // Also retire a stale lock grip in native ownership so a missing
    // terminal can never prevent the next intentional swipe.
    mutating func newPrimarySequence() {
        held.removeAll(keepingCapacity: true)
        parkedGas.removeAll(keepingCapacity: true)
        grip = nil
    }

    // Returns a receipt only for a live momentary control or lock grip.
    // Tapping an already latched lock releases on DOWN and owns no pedal.
    mutating func begin(_ control: NativeArrowControl, at point: NativeInputPoint,
                        startsNewSequence: Bool = false) -> NativeTouchReceipt? {
        guard point.valid else { return nil }
        if startsNewSequence { newPrimarySequence() }
        guard phase == .driving else { return nil }
        if control == .gasLock {
            guard grip == nil else { return nil }
            if gasLocked { gasLocked = false; return nil }
        }
        let count = held.count + (grip == nil ? 0 : 1)
        guard count < Self.contactLimit, serial < UInt64.max else { return nil }
        serial += 1
        let receipt = NativeTouchReceipt(serial: serial)
        if control == .gasLock {
            grip = LockGrip(receipt: receipt, origin: point)
        } else {
            held[receipt] = Held(control: control, startY: point.y)
        }
        return receipt
    }

    // `over` is the currently hit pedal button, not the captured UIView.
    // Sliding between the four pedal actions transfers the single owner's
    // pressure and starts at full force, exactly like input.js. Steering
    // arrows stay captured; moving them over other buttons cannot steal gas.
    mutating func move(_ receipt: NativeTouchReceipt, to point: NativeInputPoint,
                       over: NativeArrowControl? = nil) {
        guard point.valid, phase == .driving else { return }
        if var lock = grip, lock.receipt == receipt {
            lock.progress = min(1, abs(point.y - lock.origin.y) / Self.lockSwipeVertical)
            grip = lock
            return
        }
        guard var owner = held[receipt] else { return }
        if owner.control.slidePedal, let next = over, next.slidePedal, next != owner.control {
            owner = Held(control: next, startY: point.y)
        }
        if owner.control.feathered {
            owner.pressure = max(0, min(1, 1 + (point.y - owner.startY) / Self.featherPoints))
        }
        held[receipt] = owner
    }

    // Loss/cancel never synthesizes taps; a completed off-button end
    // releases only its own receipt. A stale/duplicate receipt is inert.
    mutating func end(_ receipt: NativeTouchReceipt, terminal: NativeTouchTerminal,
                      at point: NativeInputPoint? = nil) {
        parkedGas.removeValue(forKey: receipt)
        let complete = terminal == .ended && (point?.valid ?? true) && phase == .driving
        if let lock = grip, lock.receipt == receipt {
            grip = nil
            if complete, let point, !gasLocked,
               abs(point.y - lock.origin.y) >= Self.lockSwipeVertical,
               abs(point.x - lock.origin.x) < Self.lockSwipeHorizontalLimit {
                gasLocked = true
            }
            return
        }
        guard let owner = held.removeValue(forKey: receipt) else { return }
        if complete && !owner.sampled && owner.control.bufferedTap {
            if owner.control == .left { taps.removeValue(forKey: .right) }
            else if owner.control == .right { taps.removeValue(forKey: .left) }
            taps[owner.control] = owner.pressure
        }
    }

    // Only invoke when the platform confirms NO physical touch remains.
    // Match source insertion order for simultaneous un-sampled tap cleanup.
    // Unknown terminal coordinates can never commit the Gas Lock swipe.
    mutating func allTouchesEnded(terminal: NativeTouchTerminal) {
        let ids = held.keys.sorted { $0.serial < $1.serial }
        for receipt in ids { end(receipt, terminal: terminal) }
        parkedGas.removeAll(keepingCapacity: true)
        grip = nil
    }

    private func pressure(_ control: NativeArrowControl) -> Double {
        var result = 0.0
        for owner in held.values where owner.control == control {
            result = max(result, owner.pressure)
        }
        return result
    }

    // Reproduce modern touch-only branches of createInput.sample and the
    // current same-ride Gas Lock overlay in main.js. A short ordinary tap
    // contributes exactly once even when down+up occur between samples.
    // Nitro/handbrake do not synthesize a tap. Do not mix this with
    // auto-recovery or steering assist math from a different solver.
    mutating func sample() -> NativeArrowCommand {
        guard phase == .driving else { return .neutral }
        for (receipt, owner) in held where !owner.sampled { held[receipt]?.sampled = true }
        let tapTurn = (taps[.right] == nil ? 0.0 : 1.0) - (taps[.left] == nil ? 0.0 : 1.0)
        let heldTurn = (pressure(.right) > 0 ? 1.0 : 0.0) - (pressure(.left) > 0 ? 1.0 : 0.0)
        let braking = max(pressure(.brake), taps[.brake] ?? 0)
        let handbrake = pressure(.handbrake)
        let nitro = braking == 0 && pressure(.nitro) > 0
        // Every Nitro input in this touch-only contract is touch Nitro.
        // Brake suppresses Nitro, not independent manually held gas.
        var throttle = max(pressure(.gas), taps[.gas] ?? 0, nitro ? 1 : 0)
        taps.removeAll(keepingCapacity: true)
        if gasLocked {
            if braking > 0 || handbrake > 0 { gasLocked = false }
            else { throttle = 1 }
        }
        return NativeArrowCommand(steer: tapTurn != 0 ? tapTurn : heldTurn,
                                  throttle: throttle, brake: braking,
                                  handbrake: handbrake, nitro: nitro)
    }

    // Deliberately paused same offline pass may park only actual held Gas
    // for the original successful synchronous Retry. Nothing parked
    // contributes to a command, and normal Resume never consumes it.
    mutating func pause(parkHeldGas: Bool = false) {
        guard phase != .inactive else { clearMomentary(); return }
        if phase == .driving && parkHeldGas {
            parkedGas = held.filter { $0.value.control == .gas }
        } else { parkedGas.removeAll(keepingCapacity: true) }
        held.removeAll(keepingCapacity: true)
        taps.removeAll(keepingCapacity: true)
        grip = nil
        phase = .paused
        // Deliberate same-ride Gas Lock is not a momentary touch.
        // Match solo web Pause: it remains latched but no sample drives.
    }

    @discardableResult
    mutating func resume() -> Bool {
        guard phase == .paused else { return false }
        clearMomentary(); phase = .driving
        return true
    }

    // Only call immediately following the outer owner's successful,
    // synchronous same-drive Retry transaction; never from an async task.
    // A terminal/primary/blur/background/layout change received before this
    // call has already cleared the parked owner. Failure is one-shot.
    @discardableResult
    mutating func retryPaused(resetSucceeded: Bool) -> Bool {
        guard phase == .paused else { return false }
        let carry = parkedGas
        clearMomentary()
        guard resetSucceeded else { return false }
        phase = .driving; gasLocked = false
        for (receipt, original) in carry {
            var owner = original
            owner.sampled = true; held[receipt] = owner
        }
        return true
    }

    // Explicit active Retry retains current steering and physical Gas only;
    // Recover retains steering only. Both are after a successful reset.
    func holding(_ control: NativeArrowControl) -> Bool { pressure(control) > 0 }
    mutating func restart() { hotReset(keepGas: true) }
    mutating func recover() { hotReset(keepGas: false) }
    private mutating func hotReset(keepGas: Bool) {
        guard phase == .driving else { return }
        let carry = held.filter {
            $0.value.control == .left || $0.value.control == .right || (keepGas && $0.value.control == .gas)
        }
        clearMomentary(); gasLocked = false
        for (receipt, original) in carry {
            var owner = original
            owner.sampled = true; held[receipt] = owner
        }
    }

    // Focus/visibility loss is a non-manual Pause. Never auto-resume when
    // foregrounded; the caller must explicitly Resume same ride.
    mutating func focusLost() { pause() }
    mutating func backgrounded() { pause() }

    // Source toolbar-only resize preserves held arrow/pedals but discards a
    // provisional Gas Lock swipe; rotation invalidates all touch positions.
    mutating func layoutChanged(coordinatesInvalidated: Bool) {
        grip = nil
        if coordinatesInvalidated { clearMomentary() }
    }

    private mutating func clearMomentary() {
        held.removeAll(keepingCapacity: true)
        parkedGas.removeAll(keepingCapacity: true)
        taps.removeAll(keepingCapacity: true)
        grip = nil
    }
}

// Geometry supply only: exact wide (>=730 logical px) default Arrows centre
// fractions from src/touch-layout.js, before custom/persistent layout and
// dynamic collision avoidance. Never place a real control if it cannot fit
// the measured safe rectangle; the owner still has to resolve overlaps,
// mirrored/user layouts, compact-flow fallback and Gas Lock dock.
struct NativeTouchSafeRect: Codable, Equatable {
    let left, top, right, bottom: Double
}
enum LandscapeArrowLayout {
    static func preferredCenter(_ control: NativeArrowControl, width: Double, height: Double,
                                buttonWidth: Double, buttonHeight: Double,
                                safe: NativeTouchSafeRect) -> NativeInputPoint? {
        guard width.isFinite, height.isFinite, width >= 730, width <= 32768, width > height, height > 0,
              buttonWidth.isFinite, buttonHeight.isFinite, buttonWidth >= 44, buttonHeight >= 44,
              safe.left.isFinite, safe.right.isFinite, safe.top.isFinite, safe.bottom.isFinite,
              safe.left >= 0, safe.top >= 0, safe.right <= width, safe.bottom <= height,
              safe.right - safe.left >= buttonWidth, safe.bottom - safe.top >= buttonHeight,
              let anchor = LandscapeArrowData.anchors[control] else { return nil }
        let x = min(safe.right - buttonWidth / 2, max(safe.left + buttonWidth / 2, anchor.x * width))
        let y = min(safe.bottom - buttonHeight / 2, max(safe.top + buttonHeight / 2, anchor.y * height))
        return NativeInputPoint(x: x, y: y)
    }
}
