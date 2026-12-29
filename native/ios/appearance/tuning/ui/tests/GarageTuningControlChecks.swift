import Foundation

@MainActor private final class MemoryTuningStore: NativeGarageTuningStoring {
    var record: NativeGarageTuningRecord
    var writes = 0
    init(_ record: NativeGarageTuningRecord) { self.record = record }
    func load(vehicleID: Int) throws -> NativeGarageTuningRecord {
        guard record.vehicleID == vehicleID else { throw NativeGarageTuningError.invalidVehicle }; return record
    }
    func save(_ selection: TuningSelection,replacing expected:NativeGarageTuningRecord) throws -> NativeGarageTuningRecord {
        guard expected == record else { throw NativeGarageTuningError.conflict }
        if selection != record.selection {
            record = .init(vehicleID:record.vehicleID,revision:record.revision+1,selection:selection); writes += 1
        }
        return record
    }
}

@main enum GarageTuningControlChecks {
    @MainActor static func main() throws {
        precondition(Set(GarageTuningCatalog.presets.map(\.key)) == Set(TuningPreset.allCases))
        precondition(Set(GarageTuningCatalog.compounds.map(\.key)) == Set(TuningCompound.allCases))
        precondition(Set(GarageTuningCatalog.parts.map(\.key)) == Set(TuningPartSlot.allCases))
        for row in GarageTuningCatalog.parts { precondition(Set(row.choices.map(\.key)) == Set(TuningPartStage.allCases)) }
        let specs = GarageTuningCatalog.scalars
        precondition(specs.count == 17 && Set(specs.map { $0.key.id }).count == specs.count)
        precondition(specs.filter{$0.group == .powertrain}.map{$0.key.id} == ["finalDrive","diff","gear1","gear2","gear3","gear4","gear5","gear6"])
        precondition(specs.filter{$0.group == .chassis}.map{$0.key.id} == ["stiffness","damping","lock","rackSpeed"])

        let base = try TuningSelection()
        let store = MemoryTuningStore(.init(vehicleID:31,revision:0,selection:base))
        let session = NativeGarageTuningEditSession(store:store)
        let opened = try session.open(vehicleID:31)
        precondition(!opened.dirty && store.writes == 0)
        var cases = 0, rejected = 0
        for spec in specs {
            for n in spec.range {
                // Use the identical typed session on release, never an approximate
                // UI solver. Canceled staged values neither mutate nor save.
                let proposal = try spec.proposal(in:opened.draft,vehicleID:31,value:n)
                let expected: TuningSelection
                if n == 0 { expected = opened.draft }
                else {
                    switch spec.key {
                    case let .offset(key): expected = try opened.draft.settingCustom(key,n,vehicleID:31)
                    case let .dial(key): expected = try opened.draft.settingDial(key,n,vehicleID:31)
                    }
                }
                precondition(proposal.selection == expected)
                let expectedSetup = try NativeTuning.setup(vehicleID:31,tuning:expected)
                precondition(proposal.calculated == expectedSetup)
                precondition(spec.key.value(in:proposal.selection)==n)
                precondition(!spec.key.readout(selection:proposal.selection,setup:proposal.calculated).isEmpty)
                precondition(store.writes == 0 && store.record.selection == opened.draft)
                cases += 1
            }
            for n in [spec.range.lowerBound-1,spec.range.upperBound+1] {
                do {
                    _ = try spec.proposal(in:opened.draft,vehicleID:31,value:n)
                    fatalError("out-of-range control was accepted")
                } catch GarageTuningControlError.outOfRange { rejected += 1 }
            }
        }
        var view = opened
        let first = specs[0]
        let preview = try first.proposal(in:view.draft,vehicleID:31,value:1)
        if case let .offset(k) = first.key { view = try session.previewOffset(k,1,using:view) }
        precondition(view.draft == preview.selection && view.calculated == preview.calculated)
        view = try session.previewPart(.engine,.two,using:view)
        view = try session.previewCompound(.grip,using:view)
        view = try session.previewDial(.gear3,3,using:view)
        precondition(GarageTuningReadout.part(.engine,in:view.draft) == .two)
        precondition(GarageTuningReadout.compound(in:view.draft) == .grip)
        let old = view.draft
        view = try session.select(.zxcRaw,using:view)
        precondition(view.partsParked && view.draft.parts == old.parts && view.draft.advanced == old.advanced)
        for spec in specs {
            do {
                _ = try spec.proposal(in:view.draft,vehicleID:31,value:0)
                fatalError("RAW control was accepted")
            } catch GarageTuningControlError.parked { rejected += 1 }
        }
        view = try session.select(.custom,using:view)
        precondition(view.draft == old)
        view = try session.resetOrUndo(using:view)
        precondition(view.canUndoReset && view.draft == base)
        view = try session.resetOrUndo(using:view)
        precondition(!view.canUndoReset && view.draft == old)
        try session.cancel(using:view)
        precondition(store.writes == 0 && store.record.selection == base)
        let summary = GarageTuningReadout.summary(opened.calculated,stock:opened.calculated)
        precondition(summary.contains("hp") && summary.contains("N·m") && summary.contains("kg") && summary.contains("(Stock)"))
        print("NATIVE_WORKSHOP_CONTROL_PASS values=\(cases) invalidOrParkedRefusals=\(rejected) heldOrCanceledWrites=0 actualOwnerInstalls=0")
    }
}
