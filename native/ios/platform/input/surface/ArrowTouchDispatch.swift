import Foundation

// This is an ownership transport, not another input reducer. The caller owns
// the only LandscapeArrowInput and all practice/session/lease decisions.
// Calls are synchronous on the same thread as the frame owner (main in UIKit).
enum NativeArrowSurfaceInterruption: Equatable {
    case focusLost, backgrounded, captureLost, detached, layoutUnavailable
}

struct NativeArrowSurfaceHandlers<Lease: Equatable> {
    let currentLease: () -> Lease?
    let newPrimary: (Lease) -> Void
    let begin: (NativeArrowControl, NativeInputPoint, Lease) -> NativeTouchReceipt?
    let move: (NativeTouchReceipt, NativeInputPoint, NativeArrowControl?, Lease) -> Void
    let end: (NativeTouchReceipt, NativeTouchTerminal, NativeInputPoint?, Lease) -> Void
    let allEnded: (NativeTouchTerminal, Lease) -> Void
    let layoutChanged: (Bool, Lease) -> Void
    // Only the currently bound owner receives these synchronous signals.
    // It may pause/invalidate its live lease; never automatically resume.
    let interrupted: (NativeArrowSurfaceInterruption) -> Void
}

// Track the whole observed ancestor's physical touch sequence (including
// non-driving HUD), but retain at most 16 identities, never a queue of events.
// Eight actual driving owners and the lock grip remain the reducer's limit.
// Every receipt is dispatched with the immutable lease captured at DOWN.
// No lease is fetched for a later MOVE, UP, or all-ended fallback.
struct NativeArrowTouchDispatch<Identity: Hashable, Lease: Equatable> {
    static var identityLimit: Int { 16 }
    private struct Contact {
        let lease: Lease?
        let receipt: NativeTouchReceipt?
    }

    private let handlers: NativeArrowSurfaceHandlers<Lease>
    private var contacts: [Identity: Contact] = [:]
    private var lastSequenceLease: Lease?
    private(set) var overflowed = false
    var trackedCount: Int { contacts.count }

    init(handlers: NativeArrowSurfaceHandlers<Lease>) {
        self.handlers = handlers
        contacts.reserveCapacity(Self.identityLimit)
    }

    // True only when the physical contact was accepted for observation,
    // independently of whether it targeted anything or obtained a receipt.
    @discardableResult
    mutating func begin(_ identity: Identity, control: NativeArrowControl?, point: NativeInputPoint) -> Bool {
        guard !overflowed, contacts[identity] == nil else { return false }
        guard contacts.count < Self.identityLimit else {
            // UIKit observer must fail/retire this entire sequence; never
            // silently drop an untracked physical contact then claim all-up.
            discardContacts(); overflowed = true
            handlers.interrupted(.captureLost)
            return false
        }
        let lease = handlers.currentLease()
        if contacts.isEmpty {
            lastSequenceLease = nil
            if let lease { handlers.newPrimary(lease) }
        }
        if let lease { lastSequenceLease = lease }
        var receipt: NativeTouchReceipt?
        if let lease, let control {
            receipt = handlers.begin(control, point, lease)
        }
        contacts[identity] = Contact(lease:lease, receipt:receipt)
        return true
    }

    mutating func move(_ identity: Identity, point: NativeInputPoint, over: NativeArrowControl?) {
        guard let contact = contacts[identity], let lease = contact.lease, let receipt = contact.receipt else { return }
        handlers.move(receipt, point, over, lease)
    }

    // A terminal is authoritative only for a currently observed identity.
    // A physical final callback can release buffered taps; an observer reset
    // or a discarded/overflowed sequence can never manufacture all-up.
    mutating func end(_ identity: Identity, terminal: NativeTouchTerminal, point: NativeInputPoint?) {
        guard let contact = contacts.removeValue(forKey: identity) else { return }
        if let lease = contact.lease, let receipt = contact.receipt {
            handlers.end(receipt, terminal, point, lease)
        }
    }

    // Called only on actual OS evidence that no touch in the observed
    // sequence remains. If the OS missed reporting any individual terminal,
    // use lost capture rather than inventing a completed tap or lock swipe.
    mutating func finishPhysicalSequence(terminal: NativeTouchTerminal) {
        guard !overflowed else { return }
        let lease = lastSequenceLease
        let disposition: NativeTouchTerminal = contacts.isEmpty ? terminal : .lostCapture
        discardContacts()
        if let lease { handlers.allEnded(disposition, lease) }
    }

    // Actual new-primary evidence before new DOWN callbacks (the event
    // contains no continuing physical touches) retires stale receipts by
    // the reducer's normal newPrimary callback on the next accepted begin.
    mutating func abandonPreviousSequence(ifDisjointWith newIdentities: Set<Identity>) {
        guard !newIdentities.isEmpty, contacts.keys.allSatisfy({ !newIdentities.contains($0) }) else { return }
        discardContacts()
    }

    // Rotation or actual control geometry movement destroys native capture
    // coordinates. Keep the physical contact census until its real terminal,
    // but retire all receipts; pre-layout fingers cannot steer newly moved
    // buttons. Do not fetch a new lease on their later release.
    mutating func layoutChanged(coordinatesInvalidated: Bool) {
        if let lease = handlers.currentLease() { handlers.layoutChanged(coordinatesInvalidated, lease) }
        if coordinatesInvalidated {
            for id in Array(contacts.keys) { contacts[id] = Contact(lease:nil, receipt:nil) }
            lastSequenceLease = nil
        }
    }

    mutating func interrupt(_ reason: NativeArrowSurfaceInterruption) {
        // A genuine external interruption invalidates the session even when
        // the observer happened to have zero contacts (e.g. latched Gas Lock).
        discardContacts()
        handlers.interrupted(reason)
    }

    @discardableResult
    mutating func observerReset() -> Bool {
        if overflowed {
            // Overflow already sent exactly one fail-closed interruption.
            overflowed = false
            return false
        }
        if !contacts.isEmpty {
            // Unexpected reset while fingers remain is lost capture, not UP.
            interrupt(.captureLost)
            return true
        }
        lastSequenceLease = nil
        return false
    }

    private mutating func discardContacts() {
        contacts.removeAll(keepingCapacity:true)
        lastSequenceLease = nil
    }
}
