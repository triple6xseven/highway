import Foundation

/// Event-driven mailbox for a frozen garage's one existing Stage GPU slot.
/// It owns neither a clock nor a GPU object. The caller pumps once on the
/// next main-actor turn after dirty/terminal, and supplies monotonic time.
/// Receipt matching is independent of NativeGaragePreviewReceiptGate,
/// which remains the durable Apply authority.
@MainActor final class CityPausedGarageFramePump {
    typealias Scope = NativeGaragePreviewReceiptGate.Scope
    struct Selection: Equatable {
        let generation: UInt64
        let yaw: Double
        let width, height: Int
        fileprivate var valid: Bool {
            yaw.isFinite && abs(yaw) <= .pi && width > 0 && height > 0 &&
            width <= 8192 && height <= 8192
        }
    }
    struct Attempt: Equatable {
        let selection: Selection
        let ordinal: UInt64
        fileprivate let scope: Scope
        fileprivate let deadline: Double
    }
    enum Fault: Equatable {case unavailable, invalidReceipt, gpuFailed, timedOut, invalidClock}
    struct Confirmation: Equatable {
        let attempt: Attempt
        let command: CityStageCommandIdentity
        let presentedTime: Double
    }
    private struct Flight {
        let attempt: Attempt
        let identity: CityStageCommandIdentity
        var terminal = false
        var presented: Double?
    }
    let scope: Scope
    let frozenTick: Int
    private let timeout: Double
    private var ordinal: UInt64 = 0
    private var latest: Selection?
    private var reservation: Attempt?
    private var flight: Flight?
    private var retired = false
    private var lastTime: Double?
    private(set) var confirmed: Confirmation?
    private(set) var fault: Fault?
    var pendingGPU: Bool {flight.map{!$0.terminal} ?? false}
    var canSubmit: Bool {
        !retired && fault == nil && reservation == nil && !pendingGPU &&
        latest != nil && latest != flight?.attempt.selection && latest != confirmed?.attempt.selection
    }
    /// A closed or timed-out logical scope cannot release a GPU flight.
    /// The actual Stage and its adapter remain responsible for drain.
    var canReleaseScope: Bool {reservation == nil && !pendingGPU}

    init(scope: Scope, frozenTick: Int, timeout: Double = 3) {
        precondition(frozenTick >= 0 && timeout.isFinite && timeout > 0 && timeout <= 10)
        self.scope = scope; self.frozenTick = frozenTick; self.timeout = timeout
    }
    private func tick(_ now: Double) -> Bool {
        guard now.isFinite, now >= 0, lastTime.map({now >= $0}) ?? true else {
            fault = .invalidClock; return false
        }
        lastTime = now
        return true
    }
    @discardableResult func request(_ next: Selection) -> Bool {
        guard !retired, fault == nil, next.valid,
              latest.map({next.generation >= $0.generation}) ?? true else{return false}
        if latest == next {return true}
        latest = next; confirmed = nil
        // At most the in-flight selection plus one latest value. A completed
        // but unpresented older drawable has no future confirmation authority.
        if flight?.terminal == true {flight = nil}
        return true
    }
    func begin(at now: Double) -> Attempt? {
        guard !retired, tick(now), canSubmit, let latest, ordinal < UInt64.max,
              (now + timeout).isFinite else{return nil}
        ordinal += 1
        let next = Attempt(selection:latest,ordinal:ordinal,scope:scope,deadline:now+timeout)
        reservation = next
        return next
    }
    @discardableResult func submitted(_ attempt: Attempt, identity: CityStageCommandIdentity) -> Bool {
        guard reservation == attempt else{return false}
        reservation = nil
        // This is invoked after actual commit. Even if the producer violates
        // the expected identity, do not release custody until its terminal.
        flight = Flight(attempt:attempt,identity:identity)
        guard !retired, identity.stageID == scope.stage, identity.ownerID == scope.resourceOwner,
              identity.frameEpoch == scope.frameEpoch, identity.tick == frozenTick,
              identity.presentationRequested, identity.viewID != nil, identity.materialID != nil else {
            fault = .invalidReceipt; return false
        }
        return true
    }
    /// No actual GPU command was committed; retry explicitly, not a spin loop.
    @discardableResult func refused(_ attempt: Attempt) -> Bool {
        guard reservation == attempt else{return false}
        reservation = nil; fault = .unavailable; return true
    }
    @discardableResult func terminal(_ exact: CityStageCommandCompletion) -> Bool {
        guard var f = flight, f.identity == exact.identity, !f.terminal else{return false}
        f.terminal = true; flight = f
        if !exact.completed {if !retired {fault = .gpuFailed};flight = nil;return true}
        if retired || fault != nil || latest != f.attempt.selection {flight = nil;return true}
        reconcile(); return true
    }
    @discardableResult func presented(_ exact: CityStageDrawablePresentation) -> Bool {
        guard !retired, fault == nil, var f = flight, f.identity == exact.identity,
              f.presented == nil, f.attempt.selection == latest,
              exact.presentedTime.isFinite, exact.presentedTime > 0 else{return false}
        f.presented = exact.presentedTime;flight = f;reconcile();return true
    }
    private func reconcile() {
        guard !retired, fault == nil, let f = flight, f.terminal,
              let shown = f.presented, f.attempt.selection == latest else{return}
        confirmed = Confirmation(attempt:f.attempt,command:f.identity,presentedTime:shown)
        flight = nil
    }
    /// Called by a single deadline callback, never by a new display link.
    /// Timing out a missing terminal does NOT free the live GPU slot.
    @discardableResult func checkDeadline(at now: Double) -> Bool {
        guard !retired, tick(now), fault == nil else{return false}
        if let deadline = reservation?.deadline ?? flight?.attempt.deadline, now >= deadline {
            fault = .timedOut; confirmed = nil
            if flight?.terminal == true {flight = nil}
            return true
        }
        return false
    }
    /// Retry after an explicit user action; no reusing the failed ordinal.
    @discardableResult func retry() -> Bool {
        guard !retired, fault != nil, fault != .invalidReceipt, fault != .invalidClock,
              canReleaseScope, latest != nil else{return false}
        fault = nil;flight = nil;confirmed = nil;return true
    }
    func retire() {
        retired = true;latest = nil;confirmed = nil
        if flight?.terminal == true {flight = nil}
        // Retain a possible reservation/flight; only real submit/refusal or
        // actual terminal may clear it. A new stage owns a different scope.
    }
}
