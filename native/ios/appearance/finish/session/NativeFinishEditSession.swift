import Foundation

/// One local Finish editing session. Body, drivetrain, vinyl and camera
/// are owned elsewhere. The presenter must compose the current confirmed
/// body and the *entire* requested finish into the shared appearance owner,
/// with no fallback or partial effect on refusal. An integrator must close
/// any Body edit first, and use the exact presentation receipt for this
/// snapshot (not merely a GPU upload/command or a paint/rim value match).
@MainActor final class NativeFinishEditSession {
    struct View: Equatable {
        fileprivate let owner: UUID
        fileprivate let generation: UInt64
        let vehicleID: Int
        let saved: NativeVehicleFinish
        let draft: NativeVehicleFinish
        var dirty: Bool { saved != draft }
    }

    private struct Editing {
        let record: NativeFinishRecord
        let view: View
        let lease: NativeGaragePresentationLease
    }
    private let owner = UUID()
    private var sequence: UInt64 = 0
    private var editing: Editing?
    private var busy = false
    private let store: NativeFinishStoring
    private let present: @MainActor (Int, NativeVehicleFinish) throws -> NativeGaragePresentationLease

    init(store: NativeFinishStoring,
         present: @escaping @MainActor (Int, NativeVehicleFinish) throws -> NativeGaragePresentationLease) {
        self.store = store
        self.present = present
    }

    private func guarded<T>(_ body: () throws -> T) throws -> T {
        guard !busy else { throw NativeGarageEditError.busy }
        busy = true; defer { busy = false }
        return try body()
    }

    private func current(_ view: View) throws -> Editing {
        guard let e = editing, e.view == view else { throw NativeGarageEditError.staleView }
        return e
    }

    private func admitted(_ finish: NativeVehicleFinish, for id: Int) throws -> NativeGaragePresentationLease {
        guard !finish.stripe else { throw NativeVehicleFinish.Failure.unsupportedStripe }
        let lease = try present(id, finish)
        guard lease.isCurrent() else { throw NativeGarageEditError.stalePresentation }
        return lease
    }

    private func publish(record: NativeFinishRecord, draft: NativeVehicleFinish) throws -> View {
        guard sequence < UInt64.max else { throw NativeGarageEditError.exhausted }
        let lease = try admitted(draft, for: record.vehicleID)
        sequence += 1
        let view = View(owner: owner, generation: sequence, vehicleID: record.vehicleID, saved: record.finish, draft: draft)
        editing = Editing(record: record, view: view, lease: lease)
        return view
    }

    func open(vehicleID: Int) throws -> View {
        try guarded {
            guard editing == nil else { throw NativeGarageEditError.alreadyOpen }
            guard NativeBodyGarage.validVehicle(vehicleID) else { throw NativeGarageStoreError.invalidVehicle }
            let record = try store.load(vehicleID: vehicleID)
            guard record.vehicleID == vehicleID else { throw NativeGarageStoreError.invalidRecord }
            return try publish(record: record, draft: record.finish)
        }
    }

    private func preview(using view: View, _ change: (NativeVehicleFinish) throws -> NativeVehicleFinish) throws -> View {
        try guarded {
            let e = try current(view)
            guard e.lease.isCurrent() else { throw NativeGarageEditError.stalePresentation }
            let next = try change(e.view.draft)
            if next == e.view.draft { return e.view }
            return try publish(record: e.record, draft: next)
        }
    }

    func preview(finish: NativeVehicleFinish, using view: View) throws -> View {
        try preview(using: view) { _ in finish }
    }

    func previewPaint(_ index: Int, using view: View) throws -> View {
        try preview(using: view) { try $0.selectingPaint(index) }
    }

    func previewRim(_ index: Int, using view: View) throws -> View {
        try preview(using: view) { try $0.selectingRim(index) }
    }

    func previewCustom(_ rgb: UInt32, using view: View) throws -> View {
        try preview(using: view) { try $0.custom(rgb) }
    }

    func previewReset(using view: View) throws -> View {
        try preview(using: view) { try $0.reset(vehicleID: view.vehicleID) }
    }

    /// UI hint only. Apply must repeat the exact check; neither an admitted
    /// selection nor a stale but identical finish code is a display receipt.
    func canApply(using view: View) -> Bool {
        guard !busy else { return false }
        return (try? guarded { try current(view).lease.canConfirm() }) ?? false
    }

    @discardableResult
    func apply(using view: View) throws -> NativeVehicleFinish {
        try guarded {
            let e = try current(view)
            guard e.lease.isCurrent() else { throw NativeGarageEditError.stalePresentation }
            guard e.lease.canConfirm() else {
                if !e.lease.isCurrent() { throw NativeGarageEditError.stalePresentation }
                throw NativeGarageEditError.previewNotConfirmed
            }
            // Even unchanged Apply checks the durable revision. Failure
            // leaves the same draft available to retry or explicitly cancel.
            _ = try store.save(e.view.draft, replacing: e.record)
            editing = nil
            return e.view.draft
        }
    }

    @discardableResult
    func cancel(using view: View) throws -> NativeVehicleFinish {
        try guarded {
            let e = try current(view), latest = try store.load(vehicleID: e.record.vehicleID)
            guard latest.vehicleID == e.record.vehicleID else { throw NativeGarageStoreError.invalidRecord }
            guard !latest.finish.stripe else { throw NativeVehicleFinish.Failure.unsupportedStripe }
            // No save, and never restore a superseded opened revision after
            // somebody else's successful edit to the same car.
            if !e.lease.isCurrent() || e.view.draft != latest.finish {
                _ = try admitted(latest.finish, for: latest.vehicleID)
            }
            editing = nil
            return latest.finish
        }
    }

    /// Only for a destroyed scene; scene owner retires preview authority.
    /// Normal user cancellation must use Cancel above.
    func abandon(using view: View) throws {
        try guarded { _ = try current(view); editing = nil }
    }
}
