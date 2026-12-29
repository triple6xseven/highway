import Foundation

/// Joins the garage's edit transaction to the *installed* appearance owner.
/// The application supplies the same store and owner already retained by its
/// renderer; this binder neither creates a stage nor owns a render pipeline.
/// Construct once per installed mode/scene. Never use from a frame callback.
@MainActor
final class ZxcGaragePresentationBinding {
    enum Failure: Error, Equatable { case unavailable, wrongVehicle, invalidProjection, superseded, foreignStore }
    private weak var owner: ZxcAppearanceSelectionOwner?
    private weak var store: ZxcAccessoryKitStore?
    private let isInstalledAndEditable: @MainActor () -> Bool
    private let projectedPixels: @MainActor () -> Double
    private let requestPresentation: @MainActor (UInt64) -> Void
    private let hasPresented: @MainActor (UInt64) -> Bool

    init(owner: ZxcAppearanceSelectionOwner, store: ZxcAccessoryKitStore,
         isInstalledAndEditable: @escaping @MainActor () -> Bool,
         projectedPixels: @escaping @MainActor () -> Double,
         requestPresentation: @escaping @MainActor (UInt64) -> Void,
         hasPresented: @escaping @MainActor (UInt64) -> Bool) {
        self.owner = owner; self.store = store
        self.isInstalledAndEditable = isInstalledAndEditable
        self.projectedPixels = projectedPixels
        self.requestPresentation = requestPresentation
        self.hasPresented = hasPresented
    }

    /// Called by NativeGarageEditSession for open/preview/cancel. The
    /// closure for the lease checks the exact owner generation and current
    /// scope, not the matching kit value (A/B/A must not reauthorize A).
    /// A lease does not retain GPU resources: the real submitted command,
    /// independently, must retain its snapshot until terminal completion.
    func present(_ descriptor: NativeBodyAppearanceDescriptor) throws -> NativeGaragePresentationLease {
        try present(descriptor,finish:nil)
    }

    /// Finish tab uses the exact currently installed body descriptor, never
    /// a stale saved kit. The host excludes overlapping Body/Finish editors.
    func presentFinish(_ vehicleID:Int,_ finish:NativeVehicleFinish)throws->NativeGaragePresentationLease {
        guard vehicleID==31 else{throw Failure.wrongVehicle}
        guard let snapshot=owner?.capture(),snapshot.prepared.descriptor.vehicleID==vehicleID else{throw Failure.unavailable}
        return try present(snapshot.prepared.descriptor,finish:finish,expectedGeneration:snapshot.generation)
    }

    /// Restore both durable selections in one renderer generation at install.
    func present(_ descriptor: NativeBodyAppearanceDescriptor,finish:NativeVehicleFinish?) throws -> NativeGaragePresentationLease {
        try present(descriptor,finish:finish,expectedGeneration:nil)
    }

    private func present(_ descriptor: NativeBodyAppearanceDescriptor,finish:NativeVehicleFinish?,expectedGeneration:UInt64?) throws -> NativeGaragePresentationLease {
        guard descriptor.vehicleID == 31 else { throw Failure.wrongVehicle }
        guard isInstalledAndEditable(), let owner, let store else { throw Failure.unavailable }
        let pixels = projectedPixels()
        guard pixels.isFinite, pixels > 0 else { throw Failure.invalidProjection }
        // Stock/open or a repeated selection can already be installed. Reuse
        // only if the exact owner/store is still current. Never re-upload.
        guard let snapshot = owner.capture(),
              try owner.withAccepted(snapshot, { current, _ in current === store }) == true else {
            // An obsolete UI binding never reinstalls its previous catalog,
            // even if the new catalog uses the same durable kit or SHA.
            throw Failure.foreignStore
        }
        guard expectedGeneration.map({$0==snapshot.generation}) ?? true else{throw Failure.superseded}
        let effective=finish ?? snapshot.finish
        if snapshot.prepared.descriptor == descriptor && snapshot.finish == effective {
            requestPresentation(snapshot.generation)
            return lease(snapshot.generation)
        }
        let ticket = try owner.request(descriptor, store: store, finish:effective)
        do {
            guard let prepared = try owner.prepare(ticket, projectedPixels: pixels),
                  isInstalledAndEditable(), owner.accepts(snapshot),
                  let committed = try owner.commit(prepared) else { throw Failure.superseded }
            // The real stage schedules a preview, with no simulation tick.
            // This requests a frame; it is NOT a presentation receipt.
            requestPresentation(committed.generation)
            return lease(committed.generation)
        } catch {
            // Cancel our exact pending ticket only. No overwrite of a newer
            // operation and no restore of stale/foreign resources.
            _ = try? owner.cancel(ticket)
            throw error
        }
    }

    private func lease(_ generation: UInt64) -> NativeGaragePresentationLease {
        NativeGaragePresentationLease({ [weak self] in
            guard let self, self.isInstalledAndEditable(), let owner = self.owner,
                  let store = self.store, let snapshot = owner.capture(),
                  snapshot.generation == generation else { return false }
            // Compare store identity, not only the manifest or kit. No
            // snapshot is retained by this long-lived UI authorization.
            return (try? owner.withAccepted(snapshot, { current, _ in current === store })) == true
        }, confirmed: { [weak self] in
            guard let self, self.isInstalledAndEditable() else { return false }
            // Caller verifies the exact installed stage/view and generation
            // against matched real Metal terminal AND drawable presentation.
            // There is deliberately no synthetic receipt or default true.
            return self.hasPresented(generation)
        })
    }
}
