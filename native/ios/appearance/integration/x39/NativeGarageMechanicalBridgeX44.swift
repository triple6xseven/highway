import Foundation

/// Admission only. A durable garage record is not an installed vehicle.
/// Created and consumed synchronously on the same actor as the garage CAS.
@MainActor
enum NativeGarageMechanicalBridgeX44 {
    enum Refusal: Error, Equatable { case staleRecord, mismatchedCalculation }

    /// The caller passes the handoff the user actually selected. Do not silently
    /// replace it with a newer record, even when its visible values compare
    /// equal (save A, B, then A). Re-read immediately before the future
    /// drive owner consumes this value. This does not open or mutate a Stage.
    static func prepare(
        selected: NativeGarageSetupHandoff,
        store: NativeGarageTuningStoring
    ) throws -> CityMechanicalQualifiedX44 {
        let saved = try NativeGarageSetupHandoff.saved(vehicleID: selected.record.vehicleID, store: store)
        guard saved == selected else { throw Refusal.staleRecord }
        let record = selected.record
        let request = try CityMechanicalRequestX44(vehicleID: record.vehicleID,
            revision: record.revision, selection: record.selection,
            sourceRevision: selected.sourceRevision, ruleset: selected.ruleset)
        guard request.calculated == selected.calculated else { throw Refusal.mismatchedCalculation }
        // Actual Agent X whitelist and all five kernel projections. We do
        // not replicate the list, derivative formulas, or create a lease.
        return try CityMechanicalQualifiedX44.prepare(request)
    }
}
