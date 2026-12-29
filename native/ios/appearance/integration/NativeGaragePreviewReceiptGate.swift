import Foundation

/// Value-only witness for the existing stage's real command and drawable
/// callbacks. Does NOT submit commands, own drawables, wait on GPU, claim
/// an offscreen render was displayed, or retain any mesh/texture.
/// The application binds the scope to the actual installed stage/epoch and
/// calls these events only from its existing verified Metal owner.
@MainActor final class NativeGaragePreviewReceiptGate {
    struct Scope: Equatable { let stage, resourceOwner, frameEpoch: UUID }
    struct Submission: Equatable {
        let scope: Scope
        let generation: UInt64
        let view, material, command: UUID
        let ordinal: UInt64
        let presentationRequested: Bool
    }
    private struct Observed {
        let submission: Submission
        var terminal = false
        var presentation: Double?
    }
    private let scope: Scope
    private var generation: UInt64?
    private var observed: Observed?
    private var lastOrdinal: UInt64?
    private var confirmed = false
    private var retired = false
    init(scope: Scope) { self.scope = scope }

    /// Same generation is a no-op; an older selection never revives a prior
    /// witness. New scope needs a new gate. No receipt is implied by select.
    @discardableResult func select(_ next: UInt64) -> Bool {
        guard !retired, generation.map({ next >= $0 }) ?? true else { return false }
        if generation != next { generation = next; observed = nil; confirmed = false }
        return true
    }
    @discardableResult func submitted(_ candidate: Submission) -> Bool {
        guard !retired, candidate.scope == scope, candidate.generation == generation,
              candidate.presentationRequested, !confirmed,
              lastOrdinal.map({ candidate.ordinal > $0 }) ?? true else { return false }
        // Existing Stage enforces one in-flight command. Independently refuse
        // replacement until terminal here. A completed-but-not-shown frame may
        // be superseded by a *new* command; its late callback must not qualify.
        if let old = observed {
            guard old.terminal, old.submission.command != candidate.command else { return false }
        }
        lastOrdinal = candidate.ordinal
        observed = Observed(submission: candidate)
        return true
    }
    @discardableResult func terminal(_ submission: Submission, completed: Bool) -> Bool {
        guard !retired, var old = observed, old.submission == submission, !old.terminal else { return false }
        if !completed { observed = nil; return true }
        old.terminal = true; observed = old; reconcile(); return true
    }
    @discardableResult func presented(_ submission: Submission, actualTime: Double) -> Bool {
        guard !retired, var old = observed, old.submission == submission,
              old.presentation == nil, actualTime.isFinite, actualTime > 0 else { return false }
        old.presentation = actualTime; observed = old; reconcile(); return true
    }
    private func reconcile() {
        if let observed, observed.terminal, observed.presentation != nil { confirmed = true }
    }
    func hasPresented(_ current: UInt64) -> Bool { !retired && generation == current && confirmed }
    func retire() { retired = true; observed = nil; generation = nil; confirmed = false }
}
