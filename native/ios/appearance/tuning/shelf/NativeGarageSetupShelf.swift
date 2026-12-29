import Foundation

/// Device-local labels are not part of a replay, network identity, or physics setup.
struct NativeNamedSetup: Codable, Equatable {
    let id: String
    let name: String
    let tuning: TuningSelection
    /// Revision of the last change to THIS row (includes rename); survives restart.
    let stamp: UInt64

    fileprivate var nameKey: Data {
        Data(NativeBodyLook.sourceLowercase(name.precomposedStringWithCompatibilityMapping).utf8)
    }
}

struct NativeSetupShelfSnapshot: Equatable {
    let vehicleID: Int
    let revision: UInt64
    let rows: [NativeNamedSetup]
}

enum NativeSetupShelfError: Error, Equatable {
    case name, duplicate, limit, missing, conflict, damaged, exhausted, closed
}

/// Separate from NativeGarageTuningFileStore. Disk transactions run synchronously
/// on MainActor, across instances in the one Native Lab process. No shared group,
/// external writer, additional app, background simulation, or save-profile import.
@MainActor final class NativeGarageSetupShelf {
    static let maximum = 8
    static let maxRecordBytes = 16_384
    private let folder: URL
    private let identity = UUID()
    private let fitted: NativeGarageTuningFileStore

    init(directory: URL, tuning: NativeGarageTuningFileStore) {
        folder = directory.appendingPathComponent("Highway.NamedSetups.v1", isDirectory: true)
        fitted = tuning
    }

    private func path(_ car: Int) throws -> URL {
        guard (0..<33).contains(car) else { throw NativeGarageTuningError.invalidVehicle }
        return folder.appendingPathComponent("bank-\(car).hgss", isDirectory: false)
    }
    private func attributes(_ url: URL) throws -> [FileAttributeKey: Any]? {
        do { return try FileManager.default.attributesOfItem(atPath: url.path) }
        catch {
            let e = error as NSError
            if (e.domain == NSCocoaErrorDomain && (e.code == NSFileNoSuchFileError || e.code == NSFileReadNoSuchFileError)) ||
               (e.domain == NSPOSIXErrorDomain && e.code == Int(ENOENT)) { return nil }
            throw error
        }
    }

    private struct Payload: Codable {
        let version: Int
        let source: String
        let ruleset: String
        let car: Int
        let revision: UInt64
        let rows: [NativeNamedSetup]
    }
    private static func canonical(_ p: Payload) throws -> Data {
        let enc = JSONEncoder()
        enc.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        let bytes = try enc.encode(p)
        guard bytes.count <= maxRecordBytes - 8 else { throw NativeSetupShelfError.damaged }
        return bytes
    }
    // CRC is damage detection for private app files, not authenticity.
    private static func crc(_ bytes: Data) -> UInt32 {
        var c: UInt32 = .max
        for byte in bytes {
            c ^= UInt32(byte)
            for _ in 0..<8 { c = (c >> 1) ^ ((c & 1 == 1) ? 0xedb88320 : 0) }
        }
        return ~c
    }
    private static func envelope(_ p: Payload) throws -> Data {
        let json = try canonical(p)
        var bytes = Data([0x48, 0x47, 0x53, 0x53]) // HGSS
        let c = crc(json)
        for shift in [24, 16, 8, 0] { bytes.append(UInt8(truncatingIfNeeded: c >> shift)) }
        bytes.append(json)
        return bytes
    }
    private func validate(_ r: NativeSetupShelfSnapshot) throws {
        guard (0..<33).contains(r.vehicleID), r.rows.count <= Self.maximum,
              Set(r.rows.map(\.id)).count == r.rows.count,
              Set(r.rows.map(\.nameKey)).count == r.rows.count else { throw NativeSetupShelfError.damaged }
        for row in r.rows {
            guard row.stamp > 0, row.stamp <= r.revision, NativeBodyLook.validID(row.id),
                  let n = NativeBodyLook.cleanName(row.name), n.utf8.elementsEqual(row.name.utf8)
            else { throw NativeSetupShelfError.damaged }
            try row.tuning.validateVehicle(r.vehicleID)
        }
    }
    func read(_ car: Int) throws -> NativeSetupShelfSnapshot {
        let url = try path(car)
        if let a = try attributes(folder), a[.type] as? FileAttributeType != .typeDirectory {
            throw NativeSetupShelfError.damaged
        }
        guard let a = try attributes(url) else {
            return .init(vehicleID: car, revision: 0, rows: [])
        }
        guard a[.type] as? FileAttributeType == .typeRegular, let n = a[.size] as? NSNumber,
              n.int64Value > 0, n.int64Value <= Int64(Self.maxRecordBytes) else { throw NativeSetupShelfError.damaged }
        let fh = try FileHandle(forReadingFrom: url)
        defer { try? fh.close() }
        var bytes = Data()
        while bytes.count <= Self.maxRecordBytes, let chunk = try fh.read(upToCount: Self.maxRecordBytes + 1 - bytes.count), !chunk.isEmpty { bytes.append(chunk) }
        guard bytes.count == n.int64Value else { throw NativeSetupShelfError.damaged }
        guard bytes.count > 8, bytes.prefix(4).elementsEqual([0x48, 0x47, 0x53, 0x53]) else { throw NativeSetupShelfError.damaged }
        let json = Data(bytes.dropFirst(8))
        let checksum = bytes.dropFirst(4).prefix(4).reduce(UInt32(0)) { ($0 << 8) | UInt32($1) }
        guard Self.crc(json) == checksum else { throw NativeSetupShelfError.damaged }
        let p = try JSONDecoder().decode(Payload.self, from: json)
        guard p.version == 1, p.car == car, p.revision > 0, p.source == NativeTuning.sourceRevision,
              p.ruleset == NativeTuning.currentRuleset, try Self.canonical(p) == json else {
            throw NativeSetupShelfError.damaged
        }
        let r = NativeSetupShelfSnapshot(vehicleID: car, revision: p.revision, rows: p.rows)
        try validate(r)
        return r
    }
    private func write(_ before: NativeSetupShelfSnapshot, _ rows: [NativeNamedSetup]) throws -> NativeSetupShelfSnapshot {
        let next = NativeSetupShelfSnapshot(vehicleID: before.vehicleID, revision: try nextStamp(before), rows: rows)
        try validate(next)
        let bytes = try Self.envelope(.init(version: 1, source: NativeTuning.sourceRevision,
                                              ruleset: NativeTuning.currentRuleset, car: next.vehicleID,
                                              revision: next.revision, rows: next.rows))
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try bytes.write(to: path(next.vehicleID), options: .atomic)
        return next
    }
    private func nextStamp(_ current: NativeSetupShelfSnapshot) throws -> UInt64 {
        guard current.revision < .max else { throw NativeSetupShelfError.exhausted }
        return current.revision + 1
    }
    private func label(_ raw: String, in current: NativeSetupShelfSnapshot, excluding id: String? = nil) throws -> String {
        guard let name = NativeBodyLook.cleanName(raw) else { throw NativeSetupShelfError.name }
        let key = Data(NativeBodyLook.sourceLowercase(name.precomposedStringWithCompatibilityMapping).utf8)
        guard !current.rows.contains(where: { $0.id != id && $0.nameKey == key }) else { throw NativeSetupShelfError.duplicate }
        return name
    }
    func equipped(_ car: Int) throws -> NativeGarageTuningRecord { try fitted.load(vehicleID: car) }
    private func checkEquipped(_ record: NativeGarageTuningRecord, _ car: Int) throws {
        guard record.vehicleID == car, try equipped(car) == record else { throw NativeSetupShelfError.conflict }
        try record.validateRead(for: car)
    }
    /// Store the captured, actually durable equipped selection, never an editor draft.
    func add(name raw: String, from record: NativeGarageTuningRecord) throws -> NativeSetupShelfSnapshot {
        let bank = try read(record.vehicleID)
        try checkEquipped(record, bank.vehicleID)
        let name = try label(raw, in: bank)
        guard bank.rows.count < Self.maximum else { throw NativeSetupShelfError.limit }
        let digits = Array("0123456789abcdef".utf8)
        var rng = SystemRandomNumberGenerator(), ascii: [UInt8] = []
        for _ in 0..<12 {
            let b = UInt8.random(in: .min ... .max, using: &rng)
            ascii.append(digits[Int(b >> 4)]); ascii.append(digits[Int(b & 15)])
        }
        let id = String(decoding: ascii, as: UTF8.self)
        guard !bank.rows.contains(where: { $0.id == id }) else { throw NativeSetupShelfError.conflict }
        return try write(bank, bank.rows + [.init(id: id, name: name, tuning: record.selection, stamp: try nextStamp(bank))])
    }

    struct Choice {
        let vehicleID: Int
        let row: NativeNamedSetup
        let equipped: NativeGarageTuningRecord
        let calculated: TuningSetup
        fileprivate let owner: UUID
    }
    /// Preview only: no mutation even if this choice differs from the saved setup.
    func preview(id: String, in snapshot: NativeSetupShelfSnapshot) throws -> Choice {
        guard NativeBodyLook.validID(id), let expected = snapshot.rows.first(where: { $0.id == id })
        else { throw NativeSetupShelfError.missing }
        let current = try read(snapshot.vehicleID)
        guard current.rows.first(where: { $0.id == id }) == expected else { throw NativeSetupShelfError.conflict }
        return try .init(vehicleID: current.vehicleID, row: expected, equipped: equipped(current.vehicleID),
                         calculated: NativeTuning.setup(vehicleID: current.vehicleID, tuning: expected.tuning), owner: identity)
    }

    enum Action { case rename(String), replaceWithEquipped, delete, saveForFutureDrive }
    enum Result {
        case bank(NativeSetupShelfSnapshot)
        case futureDrive(NativeGarageTuningRecord)
    }
    /// Pass the exact captured choice after explicit confirmation. A newer
    /// unrelated row is preserved; row-specific stamp rejects ABA, even on a
    /// no-op. No asynchronous gap between row verification and fitted CAS.
    func confirm(_ action: Action, choice: Choice) throws -> Result {
        guard choice.owner == identity else { throw NativeSetupShelfError.conflict }
        let b = try read(choice.vehicleID)
        guard let i = b.rows.firstIndex(where: { $0.id == choice.row.id }), b.rows[i] == choice.row else {
            throw NativeSetupShelfError.conflict
        }
        var rows = b.rows
        let old = rows[i]
        switch action {
        case .rename(let raw):
            let name = try label(raw, in: b, excluding: old.id)
            guard !name.utf8.elementsEqual(old.name.utf8) else { return .bank(b) }
            rows[i] = .init(id: old.id, name: name, tuning: old.tuning, stamp: try nextStamp(b))
        case .delete: rows.remove(at: i)
        case .replaceWithEquipped:
            try checkEquipped(choice.equipped, b.vehicleID)
            guard old.tuning != choice.equipped.selection else { return .bank(b) }
            rows[i] = .init(id: old.id, name: old.name, tuning: choice.equipped.selection, stamp: try nextStamp(b))
        case .saveForFutureDrive:
            try checkEquipped(choice.equipped, b.vehicleID)
            return .futureDrive(try fitted.save(old.tuning, replacing: choice.equipped))
        }
        return .bank(try write(b, rows))
    }
}
