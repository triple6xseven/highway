import Foundation

private enum TestError: Error { case expectedFailure, assertion(String), diskRefusal }

@MainActor private final class RefusingStore: NativeGarageTuningStoring {
    let store: NativeGarageTuningFileStore
    var refuses = true
    init(_ store: NativeGarageTuningFileStore) { self.store = store }
    func load(vehicleID: Int) throws -> NativeGarageTuningRecord { try store.load(vehicleID: vehicleID) }
    func save(_ selection: TuningSelection, replacing expected: NativeGarageTuningRecord) throws -> NativeGarageTuningRecord {
        if refuses { throw TestError.diskRefusal }
        return try store.save(selection, replacing: expected)
    }
}

@main struct NativeGarageTuningChecks {
    @MainActor static func main() throws {
        let root = URL(fileURLWithPath: NSTemporaryDirectory(), isDirectory: true)
            .appendingPathComponent("HighwayTuningChecks-" + UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: false)
        defer { try? FileManager.default.removeItem(at: root) }
        let store = NativeGarageTuningFileStore(directory: root)
        let secondStore = NativeGarageTuningFileStore(directory: root)
        let dir = root.appendingPathComponent("Highway.MechanicalGarage.v1")
        func path(_ id: Int) -> URL { dir.appendingPathComponent("tune-\(id).hgt") }
        var checks = 0, rejected = 0
        func require(_ yes: @autoclosure () throws -> Bool, _ why: String) throws {
            if try !yes() { throw TestError.assertion(why) }
            checks += 1
        }
        func reject(_ action: () throws -> Void) throws {
            do { try action() } catch { rejected += 1; return }
            throw TestError.expectedFailure
        }
        let stock = try NativeTuning.setup(vehicleID: 31)
        let original = try store.load(vehicleID: 31)
        try require(original.revision == 0 && original.selection.preset == .street, "fresh vehicle")
        try require(!FileManager.default.fileExists(atPath: dir.path), "opening must not write")
        try require(try store.save(original.selection, replacing: original) == original, "unchanged save")
        try require(!FileManager.default.fileExists(atPath: dir.path), "unchanged save must not create folder")
        let editor = NativeGarageTuningEditSession(store: store)
        let initial = try editor.open(vehicleID: 31)
        try require(initial.calculated == stock && !initial.dirty, "exact stock")
        try reject { _ = try editor.open(vehicleID: 31) }
        let engine = try editor.previewPart(.engine, .three, using: initial)
        let dial = try editor.previewDial(.gear1, 5, using: engine)
        let compound = try editor.previewCompound(.drift, using: dial)
        try require(compound.draft.parts?.compound == .drift &&
                    compound.calculated == NativeTuning.setup(vehicleID: 31, tuning: compound.draft), "exact compound")
        let custom = try editor.previewOffset(.lock, 8, using: compound)
        try require(custom.draft.preset == .custom && custom.draft.custom?.lock == 8, "source custom")
        try require(custom.calculated == NativeTuning.setup(vehicleID: 31, tuning: custom.draft), "exact calculated setup")
        try reject { _ = try editor.previewOffset(.lock, 9, using: custom) }
        try reject { _ = try editor.previewDial(.gear1, 6, using: custom) }
        let raw = try editor.select(.zxcRaw, using: custom)
        try require(raw.partsParked && raw.draft.parts?.engine == .three && raw.draft.advanced?.gear1 == 5,
                    "RAW parks hardware/dials")
        try require(raw.calculated.torque == 900 && raw.calculated.gears[0] == 2.74 && raw.calculated.splitDrift == nil,
                    "exact RAW source setup, not stock sport")
        try reject { _ = try editor.previewPart(.engine, .factory, using: raw) }
        try reject { _ = try editor.previewOffset(.lock, 0, using: raw) }
        try reject { _ = try editor.previewDial(.gear1, 0, using: raw) }
        try reject { _ = try editor.previewCompound(.drift, using: raw) }
        let back = try editor.select(.custom, using: raw)
        try require(back.draft == custom.draft && back.calculated == custom.calculated, "RAW restores the parked custom")
        try reject { _ = try editor.saveForFutureDrive(using: custom) } // same value, older generation
        let reset = try editor.resetOrUndo(using: back)
        try require(reset.calculated == stock && reset.canUndoReset, "complete reset")
        let undo = try editor.resetOrUndo(using: reset)
        try require(undo.draft == back.draft && !undo.canUndoReset, "one-shot undo")
        try editor.cancel(using: undo)
        try require(try store.load(vehicleID: 31) == original, "cancel no write")
        try require(!FileManager.default.fileExists(atPath: dir.path), "cancel leaves no store")
        try reject { _ = try editor.saveForFutureDrive(using: undo) }

        let fresh = try editor.open(vehicleID: 31)
        try reject { _ = try editor.select(.street, using: initial) }
        let wanted = try editor.select(.grip, using: fresh)
        let draftSetup = wanted.calculated
        let saved = try editor.saveForFutureDrive(using: wanted)
        try require(saved.revision == 1 && saved.selection.preset == .grip, "durable save")
        try require(try secondStore.load(vehicleID: 31) == saved, "new instance reload")
        // A real stage loss after opening must refuse both mutation and Save.
        // Back is still allowed to discard the exact local draft without writes.
        var stageEditable = true
        let scoped = NativeGarageTuningEditSession(store: secondStore,isCurrent:{stageEditable})
        let scopeFirst = try scoped.open(vehicleID:31)
        let scopeDraft = try scoped.select(.highway,using:scopeFirst)
        stageEditable = false
        try reject { _ = try scoped.select(.drift,using:scopeDraft) }
        try reject { _ = try scoped.previewPart(.engine,.three,using:scopeDraft) }
        try reject { _ = try scoped.saveForFutureDrive(using:scopeDraft) }
        try require(try secondStore.load(vehicleID:31) == saved,"lost stage wrote no record")
        try scoped.cancel(using:scopeDraft)
        try reject { _ = try scoped.open(vehicleID:31) }
        stageEditable = true
        let reopened = try scoped.open(vehicleID:31)
        try require(reopened.saved == saved && !reopened.dirty,"restored owner opens durable value")
        try scoped.cancel(using:reopened)
        let staleEditor = NativeGarageTuningEditSession(store: secondStore)
        let stale = try staleEditor.open(vehicleID: 31)
        let editB = try store.save(TuningSelection(preset: .highway), replacing: saved)
        let editA = try store.save(saved.selection, replacing: editB)
        try require(editA.revision == 3 && editA.selection == saved.selection, "record ABA")
        try reject { _ = try staleEditor.saveForFutureDrive(using: stale) }
        try staleEditor.cancel(using: stale)
        try require(try store.load(vehicleID: 31) == editA, "stale save retained latest")

        // No installed status from a saved request, even with no physical change.
        let handoff = try NativeGarageSetupHandoff.saved(vehicleID: 31, store: store)
        try require(handoff.calculated == draftSetup && handoff.record == editA, "handoff exact saved setup")
        try require(handoff.status() == .savedForQualification, "no invented effect")
        let scope = NativeGarageInstalledSetupScope(mode: .city, physicsOwner: UUID(), sessionLease: UUID())
        // Fixture is a value-only observation, not an actual runtime owner.
        func observation(_ record: NativeGarageTuningRecord = editA, _ source: String = NativeTuning.sourceRevision,
                         _ ruleset: String = NativeTuning.currentRuleset, _ setup: TuningSetup = draftSetup,
                         _ owner: NativeGarageInstalledSetupScope = scope) -> NativeGarageInstalledSetupObservation {
            .init(scope: owner, record: record, sourceRevision: source, ruleset: ruleset, effectiveSetup: setup)
        }
        try require(handoff.status(actual: observation(), currentScope: scope) == .installedIn(scope), "exact fixture receipt")
        try require(handoff.status(actual: observation()) == .savedForQualification, "scope required")
        try require(handoff.status(actual: observation(saved), currentScope: scope) == .savedForQualification, "old revision receipt")
        try require(handoff.status(actual: observation(editA, "foreign"), currentScope: scope) == .savedForQualification, "source receipt")
        try require(handoff.status(actual: observation(editA, NativeTuning.sourceRevision, "foreign"), currentScope: scope) == .savedForQualification, "ruleset receipt")
        try require(handoff.status(actual: observation(editA, NativeTuning.sourceRevision, NativeTuning.currentRuleset, stock), currentScope: scope) == .savedForQualification, "wrong effective setup")
        let nextScope = NativeGarageInstalledSetupScope(mode: .city, physicsOwner: scope.physicsOwner, sessionLease: UUID())
        try require(handoff.status(actual: observation(), currentScope: nextScope) == .savedForQualification, "stale lease/Restart")
        let otherMode = NativeGarageInstalledSetupScope(mode: .downhill, physicsOwner: scope.physicsOwner, sessionLease: scope.sessionLease)
        try require(handoff.status(actual: observation(), currentScope: otherMode) == .savedForQualification, "mode change")
        try require(try NativeGarageSetupHandoff.saved(vehicleID: 31, store: secondStore) == handoff, "persist/relaunch value")

        let refusing = RefusingStore(store)
        let failureEditor = NativeGarageTuningEditSession(store: refusing)
        let f1 = try failureEditor.open(vehicleID: 31)
        let f2 = try failureEditor.select(.drift, using: f1)
        try reject { _ = try failureEditor.saveForFutureDrive(using: f2) }
        try require(try store.load(vehicleID: 31) == editA, "write failure leaves prior")
        refusing.refuses = false
        let f3 = try failureEditor.saveForFutureDrive(using: f2)
        try require(f3.revision == 4 && f3.selection.preset == .drift, "failed draft retained for retry")
        let taxi = try editor.open(vehicleID: 32)
        try reject { _ = try editor.select(.zxcRaw, using: taxi) }
        let race = try editor.previewPart(.engine, .three, using: taxi)
        try require(race.calculated == NativeTuning.setup(vehicleID: 32, tuning: race.draft), "authored taxi special stage")
        try editor.cancel(using: race)

        for id in [-1, 33, Int.max] { try reject { _ = try store.load(vehicleID: id) } }
        // Check complete factory data for all 33 IDs, including stock registry after changes.
        for id in 0..<33 {
            let r = try store.load(vehicleID: id)
            let expected = try NativeTuning.setup(vehicleID: id, tuning: r.selection)
            try require(try NativeGarageSetupHandoff.saved(vehicleID: id, store: secondStore).calculated == expected, "all cars")
        }
        try require(try NativeTuning.setup(vehicleID: 31) == stock, "stock registry unchanged")

        // Disk refusal cases exercise actual file bytes rather than only a mocked store.
        let valid = try Data(contentsOf: path(31))
        func invalid(_ bytes: Data) throws {
            try bytes.write(to: path(31), options: .atomic)
            try reject { _ = try store.load(vehicleID: 31) }
            try reject { _ = try store.save(original.selection, replacing: f3) }
            try require(try Data(contentsOf: path(31)) == bytes, "malformed durable record not overwritten")
            try valid.write(to: path(31), options: .atomic)
        }
        try invalid(Data(valid.dropLast()))
        var broken = valid; broken[23] ^= 0x01
        try invalid(broken)
        try invalid(Data(count: NativeGarageTuningFileStore.maxRecordBytes + 1))
        // Recompute external checksum so the parser, not just CRC, must reject.
        func rewritten(_ json: Data, id: Int = 31, revision: UInt64? = nil) -> Data {
            var b = Data(valid.prefix(16)); b[7] = UInt8(id)
            if let revision {
                for (i, j) in (0..<8).reversed().enumerated() { b[8+i] = UInt8(truncatingIfNeeded: revision >> (j*8)) }
            }
            let count = UInt32(json.count)
            b.append(contentsOf: (0..<4).reversed().map { UInt8(truncatingIfNeeded: count >> ($0*8)) })
            b.append(json)
            var crc: UInt32 = 0xffff_ffff
            for byte in b {
                for bit in 0..<8 {
                    let mix = (crc ^ (UInt32(byte) >> bit)) & 1
                    crc >>= 1
                    if mix != 0 { crc ^= 0xedb8_8320 }
                }
            }
            crc = ~crc
            b.append(contentsOf: (0..<4).reversed().map { UInt8(truncatingIfNeeded: crc >> ($0*8)) })
            return b
        }
        let payload = Data(valid[20..<(valid.count-4)])
        let obj = try JSONSerialization.jsonObject(with: payload) as! [String: Any]
        func encoded(_ o: [String: Any]) throws -> Data { try JSONSerialization.data(withJSONObject: o, options: [.sortedKeys, .withoutEscapingSlashes]) }
        try invalid(rewritten(payload, id: 32))
        var unknown = obj; unknown["unknown"] = true
        try invalid(rewritten(encoded(unknown)))
        var wrongRule = obj; wrongRule["ruleset"] = "alien"
        try invalid(rewritten(encoded(wrongRule)))
        var wrongSource = obj; wrongSource["sourceRevision"] = "0000"
        try invalid(rewritten(encoded(wrongSource)))
        var badSelection = obj; badSelection["selection"] = ["version":2,"preset":"street","unknown":1]
        try invalid(rewritten(encoded(badSelection)))
        badSelection["selection"] = ["version":1,"preset":"street","parts":["engine":1]]
        try invalid(rewritten(encoded(badSelection)))
        badSelection["selection"] = ["version":2,"preset":"street","custom":NSNull()]
        try invalid(rewritten(encoded(badSelection)))
        badSelection["selection"] = ["version":2,"preset":"custom"]
        try invalid(rewritten(encoded(badSelection)))
        let duplicate = Data(payload.dropLast()) + Data(",\"ruleset\":\"\(NativeTuning.currentRuleset)\"}".utf8)
        try invalid(rewritten(duplicate))
        // Integrity-helper positive; its exact canonical rewrite must load.
        try require(rewritten(payload) == valid, "independent CRC exact")
        // Exhausted revision is still valid to inspect, never replace.
        let exhausted = rewritten(payload, revision: UInt64.max)
        try exhausted.write(to: path(31), options: .atomic)
        let exhaustedRecord = try store.load(vehicleID: 31)
        try require(exhaustedRecord.revision == UInt64.max, "revision exhaustion admitted for read")
        try reject { _ = try store.save(original.selection, replacing: exhaustedRecord) }
        try require(try Data(contentsOf: path(31)) == exhausted, "revision overflow refusal")
        try valid.write(to: path(31), options: .atomic)
        // Refuse an ordinary directory or symbolic link at a record path.
        try FileManager.default.createDirectory(at: path(30), withIntermediateDirectories: false)
        try reject { _ = try store.load(vehicleID: 30) }
        try FileManager.default.removeItem(at: path(30))
        try FileManager.default.createSymbolicLink(at: path(30), withDestinationURL: path(31))
        try reject { _ = try store.load(vehicleID: 30) }
        try require(try Data(contentsOf: path(31)) == valid, "symlink target unchanged")
        // Valid RAW record retargeted to a non-ZXC vehicle, valid checksum.
        let rawSaved = try store.save(raw.draft, replacing: f3)
        let rawBytes = try Data(contentsOf: path(31))
        try rewritten(Data(rawBytes[20..<(rawBytes.count-4)]), id: 32).write(to: path(32), options: .atomic)
        try reject { _ = try store.load(vehicleID: 32) }
        try require(try store.load(vehicleID: 31) == rawSaved, "cross-car isolation")
        print("NATIVE_MECHANICAL_GARAGE_PASS assertions=\(checks) rejected=\(rejected) stockCars=33 actualFileCAS=true valueOnly=true installedRuntime=false")
    }
}
