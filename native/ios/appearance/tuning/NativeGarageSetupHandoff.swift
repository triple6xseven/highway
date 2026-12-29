import Foundation

/// A value-only request to the actual physics owner for a *future* qualified
/// fresh session. The calculator result is not consumed by today's stock-only
/// drive. Never mutate the old owner's configuration or contacts in place.
struct NativeGarageSetupHandoff: Equatable {
    let record: NativeGarageTuningRecord
    let sourceRevision: String
    let ruleset: String
    let calculated: TuningSetup
    private init(record: NativeGarageTuningRecord, calculated: TuningSetup) {
        self.record = record; self.calculated = calculated
        sourceRevision = NativeTuning.sourceRevision; ruleset = NativeTuning.currentRuleset
    }

    @MainActor static func saved(vehicleID: Int, store: NativeGarageTuningStoring) throws -> Self {
        let r = try store.load(vehicleID: vehicleID)
        try r.validateRead(for: vehicleID)
        return .init(record: r, calculated: try NativeTuning.setup(vehicleID: vehicleID, tuning: r.selection))
    }

    /// This does not mint a receipt. A future Agent X physics owner must
    /// supply actual immutable installed configuration and simultaneously
    /// current session scope. Do not construct observations from this request
    /// or use them as a permission/capability. Existing app has no producer.
    func status(actual: NativeGarageInstalledSetupObservation? = nil,
                currentScope: NativeGarageInstalledSetupScope? = nil) -> NativeGarageSetupStatus {
        guard let actual, let currentScope, actual.scope == currentScope,
              actual.record == record, actual.sourceRevision == sourceRevision,
              actual.ruleset == ruleset, actual.effectiveSetup == calculated else {
            return .savedForQualification
        }
        return .installedIn(currentScope)
    }
}

/// Process-local, actual owner/lease identity supplied by Agent X only.
struct NativeGarageInstalledSetupScope: Equatable {
    enum Mode: String { case city, downhill }
    let mode: Mode
    let physicsOwner: UUID
    let sessionLease: UUID
}

/// Observation from the actual physics owner after successful fresh-session
/// setup admission, never an editor acknowledgement. Values explicit rather
/// than a convenience init from NativeGarageSetupHandoff.
struct NativeGarageInstalledSetupObservation {
    let scope: NativeGarageInstalledSetupScope
    let record: NativeGarageTuningRecord
    let sourceRevision: String
    let ruleset: String
    let effectiveSetup: TuningSetup
}

enum NativeGarageSetupStatus: Equatable {
    case savedForQualification
    case installedIn(NativeGarageInstalledSetupScope)
}
