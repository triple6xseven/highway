import Foundation

/// Bounded cross-thread *transport* of an actual MTL completed-handler
/// observation. It is not command, Stage, depth, presentation or drive
/// authority. The existing MainActor proof consumes the event exactly once.
final class CityTerminalReceiptMailbox: @unchecked Sendable {
    struct Observation: Sendable {
        let event: CityStageCommandCompletion
        let issuedAt, gpuStart, gpuEnd, arrivedAt: Double
    }
    private let lock=NSLock()
    private var expected:CityStageCommandIdentity?
    private var ready:Observation?
    /// Call before proof.submit and before registering any command handler.
    /// A failed proof.submit can cancel this uncommitted reservation.
    func arm(_ identity:CityStageCommandIdentity)->Bool {
        lock.lock();defer{lock.unlock()}
        guard expected==nil,ready==nil else{return false}
        expected=identity;return true
    }
    /// Only legal before registration/present/commit. Never invoke for
    /// stop/focus/layout/recover/retirement of actual submitted work.
    func cancelUncommitted(_ identity:CityStageCommandIdentity)->Bool {
        lock.lock();defer{lock.unlock()}
        guard expected==identity,ready==nil else{return false}
        expected=nil;return true
    }
    /// Called by the actual registered completion handler. Invalid/missing
    /// timing is not a reason to discard a valid actual terminal event.
    func publish(_ value:Observation)->Bool {
        lock.lock();defer{lock.unlock()}
        guard expected==value.event.identity,ready==nil else{return false}
        ready=value;return true
    }
    /// MainActor tick or completion Task takes ONLY current proof.pending.
    /// The caller invokes the unmodified proof reducer synchronously, with
    /// no await/reentrant admission between take and proof.complete.
    func take(_ identity:CityStageCommandIdentity)->Observation? {
        lock.lock();defer{lock.unlock()}
        guard expected==identity,let result=ready,result.event.identity==identity else{return nil}
        ready=nil;expected=nil;return result
    }
    var counts:(reserved:Int,ready:Int) {
        lock.lock();defer{lock.unlock()}
        return (expected==nil ? 0:1,ready==nil ? 0:1)
    }
}
