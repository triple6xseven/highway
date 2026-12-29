import Foundation

/// This editor previews calculated values only; no simulation owner, Metal
/// resource, appearance generation, input or displayed-frame claim.
@MainActor final class NativeGarageTuningEditSession {
    struct View {
        let vehicleID: Int
        let saved: NativeGarageTuningRecord
        let draft: TuningSelection
        let calculated: TuningSetup
        let canUndoReset: Bool
        var dirty: Bool { draft != saved.selection }
        var partsParked: Bool { draft.preset == .zxcRaw }
        fileprivate let editor: UUID
        fileprivate let generation: UInt64
    }

    private let store: NativeGarageTuningStoring
    private let isCurrent: @MainActor () -> Bool
    private var current: View?
    private var undo: TuningSelection?
    private var busy = false

    init(store: NativeGarageTuningStoring, isCurrent: @escaping @MainActor () -> Bool = { true }) {
        self.store = store; self.isCurrent = isCurrent
    }

    var scopeEditable: Bool { isCurrent() }

    func open(vehicleID: Int) throws -> View {
        guard !busy else { throw NativeGarageTuningError.busy }
        guard isCurrent() else { throw NativeGarageTuningError.staleEditor }
        guard current == nil else { throw NativeGarageTuningError.activeEditor }
        busy = true; defer { busy = false }
        let record = try store.load(vehicleID: vehicleID)
        guard isCurrent() else { throw NativeGarageTuningError.staleEditor }
        try record.validateRead(for: vehicleID)
        let calc = try NativeTuning.setup(vehicleID: vehicleID, tuning: record.selection)
        let v = View(vehicleID: vehicleID, saved: record, draft: record.selection, calculated: calc,
                     canUndoReset: false, editor: UUID(), generation: 0)
        current = v; undo = nil
        return v
    }

    private func accepted(_ token: View, requiresEditable: Bool = true) throws -> View {
        guard !busy else { throw NativeGarageTuningError.busy }
        guard !requiresEditable || isCurrent() else { throw NativeGarageTuningError.staleEditor }
        guard let v = current, v.editor == token.editor, v.generation == token.generation,
              v.vehicleID == token.vehicleID else { throw NativeGarageTuningError.staleEditor }
        return v
    }

    private func move(_ from: View, _ next: TuningSelection, nextUndo: TuningSelection? = nil) throws -> View {
        guard from.generation < UInt64.max else { throw NativeGarageTuningError.exhausted }
        let calc = try NativeTuning.setup(vehicleID: from.vehicleID, tuning: next)
        let v = View(vehicleID: from.vehicleID, saved: from.saved, draft: next, calculated: calc,
                     canUndoReset: nextUndo != nil, editor: from.editor, generation: from.generation + 1)
        current = v; undo = nextUndo
        return v
    }

    func select(_ preset: TuningPreset, using token: View) throws -> View {
        let v = try accepted(token)
        return try move(v, v.draft.selecting(preset, vehicleID: v.vehicleID))
    }

    private func editable(_ token: View) throws -> View {
        let v = try accepted(token)
        // The source garage hides mechanical edits while RAW is active.
        // Quick preset change retains the parked build for later use.
        guard !v.partsParked else { throw NativeGarageTuningError.rawPartsParked }
        return v
    }

    func previewOffset(_ key: TuningOffset, _ value: Int, using token: View) throws -> View {
        let v = try editable(token)
        return try move(v, v.draft.settingCustom(key, value, vehicleID: v.vehicleID))
    }

    func previewPart(_ key: TuningPartSlot, _ stage: TuningPartStage, using token: View) throws -> View {
        let v = try editable(token)
        return try move(v, v.draft.settingPart(key, stage, vehicleID: v.vehicleID))
    }

    func previewCompound(_ compound: TuningCompound, using token: View) throws -> View {
        let v = try editable(token)
        return try move(v, v.draft.settingCompound(compound, vehicleID: v.vehicleID))
    }

    func previewDial(_ key: TuningDial, _ value: Int, using token: View) throws -> View {
        let v = try editable(token)
        return try move(v, v.draft.settingDial(key, value, vehicleID: v.vehicleID))
    }

    /// Original reversible Reset tune. Saved named setups and appearance
    /// records are separate. Another edit clears this transient undo.
    func resetOrUndo(using token: View) throws -> View {
        let v = try accepted(token)
        if let prior = undo { return try move(v, prior) }
        return try move(v, TuningSelection(), nextUndo: v.draft)
    }

    /// Only saves the value for a future qualified drive. A failed CAS or
    /// write leaves the current draft active, never implies a live install.
    func saveForFutureDrive(using token: View) throws -> NativeGarageTuningRecord {
        let v = try accepted(token)
        busy = true; defer { busy = false }
        let saved = try store.save(v.draft, replacing: v.saved)
        try saved.validateRead(for: v.vehicleID)
        let changed = v.draft != v.saved.selection
        if changed {
            guard v.saved.revision < UInt64.max, saved.revision == v.saved.revision + 1,
                  saved.selection == v.draft else { throw NativeGarageTuningError.invalidRecord }
        } else {
            guard saved == v.saved else { throw NativeGarageTuningError.invalidRecord }
        }
        current = nil; undo = nil
        return saved
    }

    /// No persistence or presentation callback on cancel.
    func cancel(using token: View) throws {
        _ = try accepted(token, requiresEditable: false)
        current = nil; undo = nil
    }
}
