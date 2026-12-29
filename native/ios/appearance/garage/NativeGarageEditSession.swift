import Foundation

/// Capture the *exact* immutable renderer snapshot, not just its kit code:
/// { [weak owner] in owner?.accepts(snapshot) == true }. Restart, superseded
/// A→B→A selection, store retirement or scene replacement invalidates it.
@MainActor struct NativeGaragePresentationLease {
    private let check: @MainActor () -> Bool
    private let confirmed: @MainActor () -> Bool

    /// A valid renderer selection is not evidence that the player saw it.
    /// No default or synthetic production acknowledgement: the owner supplies
    /// its own matched terminal+presentation receipt for this exact snapshot.
    init(_ check: @escaping @MainActor () -> Bool,
         confirmed: @escaping @MainActor () -> Bool) {
        self.check = check
        self.confirmed = confirmed
    }
    func isCurrent() -> Bool { check() }
    func canConfirm() -> Bool {
        guard check(), confirmed() else { return false }
        return check()
    }
}

enum NativeGarageEditError: Error, Equatable {
    case busy, alreadyOpen, staleView, stalePresentation, previewNotConfirmed, invalidChoice, exhausted
}

/// One active editing session per owner. Drafts affect appearance only;
/// the durable record changes on explicit Apply only. Accepted/not-yet-shown
/// drafts can be previewed, but are never confirmable without the actual
/// matched presentation receipt. All callbacks are synchronous and guarded against
/// reentry; the shared City stage still owns its own command admission/drain.
@MainActor final class NativeGarageEditSession {
    struct View: Equatable {
        fileprivate let owner: UUID
        fileprivate let generation: UInt64
        let vehicleID: Int
        let equipped: NativeBodyKitCode
        let draft: NativeBodyKitCode
        let dirty: Bool
        let canToggleStock: Bool
        let isLookPreview: Bool
    }

    private struct LookPreview {
        let base:NativeBodyKitState
        let selected:NativeBodyLook
    }
    private struct Editing {
        let saved: NativeGarageKitRecord
        let draft: NativeBodyKitState
        let view: View
        let lease: NativeGaragePresentationLease
        let look:LookPreview?
    }
    private let owner = UUID()
    private var sequence: UInt64 = 0
    private var editing: Editing?
    private var busy = false
    private let store: NativeGarageKitStoring
    private let present: @MainActor (NativeBodyAppearanceDescriptor) throws -> NativeGaragePresentationLease

    /// The presenter atomically prepares/publishes the complete visual kit
    /// or throws before replacing the current visual state. No selected
    /// part may go missing under a silent Stock fallback.
    init(store: NativeGarageKitStoring,
         present: @escaping @MainActor (NativeBodyAppearanceDescriptor) throws -> NativeGaragePresentationLease) {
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

    private func descriptor(_ kit: NativeBodyKitCode, _ id: Int) throws -> NativeBodyAppearanceDescriptor {
        try .init(vehicleID: id, equipped: kit)
    }
    private func admitted(_ descriptor: NativeBodyAppearanceDescriptor) throws -> NativeGaragePresentationLease {
        let lease = try present(descriptor)
        guard lease.isCurrent() else { throw NativeGarageEditError.stalePresentation }
        return lease
    }

    private func publish(saved: NativeGarageKitRecord, draft: NativeBodyKitState, look:LookPreview?=nil) throws -> View {
        guard sequence < UInt64.max else { throw NativeGarageEditError.exhausted }
        let lease = try admitted(descriptor(draft.equipped, saved.vehicleID))
        sequence += 1
        let view = View(owner: owner, generation: sequence, vehicleID: saved.vehicleID,
                        equipped: saved.state.equipped, draft: draft.equipped, dirty: draft != saved.state,
                        canToggleStock: !draft.isStock,isLookPreview:look != nil)
        editing = Editing(saved: saved, draft: draft, view: view, lease: lease,look:look)
        return view
    }

    func open(vehicleID: Int) throws -> View {
        try guarded {
            guard editing == nil else { throw NativeGarageEditError.alreadyOpen }
            guard NativeBodyGarage.validVehicle(vehicleID) else { throw NativeGarageStoreError.invalidVehicle }
            let saved = try store.load(vehicleID: vehicleID)
            guard saved.vehicleID == vehicleID else { throw NativeGarageStoreError.invalidRecord }
            return try publish(saved: saved, draft: saved.state)
        }
    }

    private func preview(using view: View, _ edit: (inout NativeBodyKitState) throws -> Void) throws -> View {
        try guarded {
            let e = try current(view)
            guard e.lease.isCurrent() else { throw NativeGarageEditError.stalePresentation }
            // Manual fitting first ends a named preview, then operates on
            // the complete earlier draft including its reversible spare.
            var next = e.look?.base ?? e.draft; try edit(&next)
            guard e.lease.isCurrent() else { throw NativeGarageEditError.stalePresentation }
            if next == e.draft && e.look==nil { return e.view }
            return try publish(saved: e.saved, draft: next)
        }
    }

    func preview(slot: NativeBodySlot, part: Int, using view: View) throws -> View {
        try preview(using: view) { draft in
            // Raw transition in the legacy codec is an intentional no-op on
            // invalid part. UI and external intents must explicitly refuse it.
            guard (0...slot.maximumPart).contains(part) else { throw NativeGarageEditError.invalidChoice }
            draft.equip(draft.equipped.fitting(part, at: slot))
        }
    }

    func preview(kit: NativeBodyKitCode, using view: View) throws -> View {
        try preview(using: view) { $0.equip(kit) }
    }

    /// Apply a source-authored preset to the effective manual draft, not
    /// to the transient chosen look. In particular Street/Touring/Rush
    /// preserve the previous draft's wing, not the browsed look's wing.
    func previewTransform(using view:View,_ transform:(NativeBodyKitCode)throws->NativeBodyKitCode)throws->View {
        try preview(using:view){ draft in draft.equip(try transform(draft.equipped)) }
    }

    func previewStock(using view: View) throws -> View {
        try preview(using: view) { $0.toggleStock() }
    }

    /// Named looks are transient within the existing body edit transaction.
    /// A→B browsing does not erase the earlier Stock spare; only an explicit
    /// successful Apply commits the selected resulting kit.
    func previewLook(_ row:NativeBodyLook,using view:View)throws->View {
        try guarded {
            let e=try current(view)
            guard e.lease.isCurrent()else{throw NativeGarageEditError.stalePresentation}
            if e.look?.selected==row{return e.view}
            let base=e.look?.base ?? e.draft
            var next=base;next.equip(row.kit)
            return try publish(saved:e.saved,draft:next,look:.init(base:base,selected:row))
        }
    }
    func endLookPreview(using view:View)throws->View {
        try guarded {
            let e=try current(view)
            guard e.lease.isCurrent()else{throw NativeGarageEditError.stalePresentation}
            guard let look=e.look else{return e.view}
            return try publish(saved:e.saved,draft:look.base)
        }
    }

    /// For UI affordances only; a positive answer never grants Apply.
    /// The actual operation independently rechecks before writing.
    func canApply(using view: View) -> Bool {
        guard !busy else { return false }
        return (try? guarded {
            let e = try current(view)
            return e.lease.canConfirm()
        }) ?? false
    }

    @discardableResult
    func apply(using view: View, validateLook:((NativeBodyLook)throws->Void)?=nil) throws -> NativeBodyAppearanceDescriptor {
        try guarded {
            let e = try current(view)
            guard e.lease.isCurrent() else { throw NativeGarageEditError.stalePresentation }
            guard e.lease.canConfirm() else {
                if !e.lease.isCurrent() { throw NativeGarageEditError.stalePresentation }
                throw NativeGarageEditError.previewNotConfirmed
            }
            if let look=e.look {
                // The shelf's actual record/row is validated synchronously
                // inside this edit guard. Without it a deleted/changed row
                // could be persisted after an outdated shelf selection.
                guard let validateLook else{throw NativeGarageEditError.staleView}
                try validateLook(look.selected)
                guard e.lease.canConfirm() else{throw NativeGarageEditError.stalePresentation}
            }
            let result = try descriptor(e.draft.equipped, e.saved.vehicleID)
            // Compare even if clean: a different window may have changed the
            // car away and back. A rejected/failed write leaves the draft live.
            _ = try store.save(e.draft, replacing: e.saved)
            editing = nil
            return result
        }
    }

    @discardableResult
    func cancel(using view: View) throws -> NativeBodyAppearanceDescriptor {
        try guarded {
            let e = try current(view), latest = try store.load(vehicleID: e.saved.vehicleID)
            guard latest.vehicleID == e.saved.vehicleID else { throw NativeGarageStoreError.invalidRecord }
            let result = try descriptor(latest.state.equipped, latest.vehicleID)
            // Restore the latest durable value, never a stale opening snapshot
            // from before another scene's successful Apply.
            if !e.lease.isCurrent() || e.draft.equipped != latest.state.equipped { _ = try admitted(result) }
            editing = nil
            return result
        }
    }

    /// The actual scene owner is being torn down. It invalidates its GPU
    /// selection/leases separately. Do not use this instead of user Cancel.
    func abandon(using view: View) throws {
        try guarded { _ = try current(view); editing = nil }
    }
}
