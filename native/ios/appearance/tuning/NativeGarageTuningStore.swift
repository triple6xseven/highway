import Foundation

/// A saved *selection*, not a live setup. Revision zero is an absent record.
/// The owning physics session must never treat this record as installation proof.
struct NativeGarageTuningRecord: Equatable {
    let vehicleID: Int
    let revision: UInt64
    let selection: TuningSelection

    func validateRead(for id: Int) throws {
        guard (0..<33).contains(id), vehicleID == id else { throw NativeGarageTuningError.invalidRecord }
        try selection.validateVehicle(id)
        if revision == 0 {
            guard selection == (try TuningSelection()) else { throw NativeGarageTuningError.invalidRecord }
        }
    }
}

enum NativeGarageTuningError: Error, Equatable {
    case invalidVehicle, invalidRecord, conflict, exhausted, activeEditor
    case staleEditor, rawPartsParked, busy
}

/// Application-local, one Native Lab process. MainActor serializes CAS across
/// store instances; no shared app group, external writer, network or physics.
@MainActor protocol NativeGarageTuningStoring: AnyObject {
    func load(vehicleID: Int) throws -> NativeGarageTuningRecord
    func save(_ selection: TuningSelection, replacing expected: NativeGarageTuningRecord) throws -> NativeGarageTuningRecord
}

@MainActor final class NativeGarageTuningFileStore: NativeGarageTuningStoring {
    static let maxJSONBytes = 16_384
    static let maxRecordBytes = 20 + maxJSONBytes + 4
    private let folder: URL

    init(directory: URL) {
        folder = directory.appendingPathComponent("Highway.MechanicalGarage.v1", isDirectory: true)
    }

    private func path(_ id: Int) throws -> URL {
        guard (0..<33).contains(id) else { throw NativeGarageTuningError.invalidVehicle }
        return folder.appendingPathComponent("tune-\(id).hgt", isDirectory: false)
    }

    private struct Payload: Codable {
        let sourceRevision: String
        let ruleset: String
        let selection: TuningSelection
    }

    private static func canonical(_ payload: Payload) throws -> Data {
        let encoder = JSONEncoder()
        // Only ASCII keys, enum names, integer choices and pinned source
        // text. Deterministic canonical comparison rejects duplicate keys,
        // unknown envelope fields and noncanonical coercions.
        encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        let bytes = try encoder.encode(payload)
        guard !bytes.isEmpty, bytes.count <= maxJSONBytes else { throw NativeGarageTuningError.invalidRecord }
        return bytes
    }

    /// CRC-32 catches accidental corruption, not authenticity. The record
    /// is private app-local data, not an externally authenticated package.
    private static func crc(_ bytes: Data) -> UInt32 {
        var c: UInt32 = 0xffff_ffff
        for b in bytes {
            c ^= UInt32(b)
            for _ in 0..<8 { c = (c >> 1) ^ ((c & 1) != 0 ? 0xedb8_8320 : 0) }
        }
        return ~c
    }

    private static func packed(_ r: NativeGarageTuningRecord) throws -> Data {
        guard (0..<33).contains(r.vehicleID), r.revision > 0 else { throw NativeGarageTuningError.invalidRecord }
        _ = try NativeTuning.setup(vehicleID: r.vehicleID, tuning: r.selection)
        let json = try canonical(.init(sourceRevision: NativeTuning.sourceRevision,
                                       ruleset: NativeTuning.currentRuleset, selection: r.selection))
        var bytes = Data([72, 71, 84, 85, 1, 0, 0, UInt8(r.vehicleID)]) // HGTU
        func add(_ n: UInt64, _ count: Int) {
            for i in (0..<count).reversed() { bytes.append(UInt8(truncatingIfNeeded: n >> (i * 8))) }
        }
        add(r.revision, 8)
        add(UInt64(json.count), 4)
        bytes.append(json)
        let checksum = crc(bytes)
        add(UInt64(checksum), 4)
        return bytes
    }

    private static func unpack(_ bytes: Data, vehicleID: Int) throws -> NativeGarageTuningRecord {
        let b = Array(bytes)
        guard b.count > 24, b.count <= maxRecordBytes,
              b.prefix(7).elementsEqual([72, 71, 84, 85, 1, 0, 0]),
              Int(b[7]) == vehicleID else { throw NativeGarageTuningError.invalidRecord }
        func uint(_ range: Range<Int>) -> UInt64 { range.reduce(0) { ($0 << 8) | UInt64(b[$1]) } }
        let revision = uint(8..<16), count = uint(16..<20)
        guard revision > 0, count > 0, count <= UInt64(maxJSONBytes),
              Int(count) == b.count - 24,
              uint((b.count-4)..<b.count) == UInt64(crc(Data(b.dropLast(4)))) else {
            throw NativeGarageTuningError.invalidRecord
        }
        let json = Data(b[20..<(b.count-4)])
        let payload = try JSONDecoder().decode(Payload.self, from: json)
        guard payload.sourceRevision == NativeTuning.sourceRevision,
              payload.ruleset == NativeTuning.currentRuleset,
              try canonical(payload) == json else { throw NativeGarageTuningError.invalidRecord }
        _ = try NativeTuning.setup(vehicleID: vehicleID, tuning: payload.selection)
        return .init(vehicleID: vehicleID, revision: revision, selection: payload.selection)
    }

    private func isMissing(_ error: Error) -> Bool {
        let e = error as NSError
        return (e.domain == NSCocoaErrorDomain && (e.code == NSFileNoSuchFileError || e.code == NSFileReadNoSuchFileError))
            || (e.domain == NSPOSIXErrorDomain && e.code == Int(ENOENT))
    }

    private func checkFolderIfPresent() throws {
        let attributes: [FileAttributeKey: Any]
        do { attributes = try FileManager.default.attributesOfItem(atPath: folder.path) }
        catch { if isMissing(error) { return }; throw error }
        guard attributes[.type] as? FileAttributeType == .typeDirectory else { throw NativeGarageTuningError.invalidRecord }
    }

    func load(vehicleID: Int) throws -> NativeGarageTuningRecord {
        let p = try path(vehicleID)
        try checkFolderIfPresent()
        let attributes: [FileAttributeKey: Any]
        do { attributes = try FileManager.default.attributesOfItem(atPath: p.path) }
        catch {
            guard isMissing(error) else { throw error }
            return .init(vehicleID: vehicleID, revision: 0, selection: try TuningSelection())
        }
        guard attributes[.type] as? FileAttributeType == .typeRegular,
              let n = attributes[.size] as? NSNumber, n.int64Value > 24,
              n.int64Value <= Int64(Self.maxRecordBytes) else { throw NativeGarageTuningError.invalidRecord }
        let file = try FileHandle(forReadingFrom: p)
        defer { try? file.close() }
        var bytes = Data()
        while bytes.count < Self.maxRecordBytes + 1,
              let chunk = try file.read(upToCount: Self.maxRecordBytes + 1 - bytes.count), !chunk.isEmpty {
            bytes.append(chunk)
        }
        guard bytes.count == n.int64Value else { throw NativeGarageTuningError.invalidRecord }
        return try Self.unpack(bytes, vehicleID: vehicleID)
    }

    func save(_ selection: TuningSelection, replacing expected: NativeGarageTuningRecord) throws -> NativeGarageTuningRecord {
        let p = try path(expected.vehicleID)
        let current = try load(vehicleID: expected.vehicleID)
        guard current == expected else { throw NativeGarageTuningError.conflict }
        // Validate even an unchanged request. A failed operation never becomes
        // an apparent stock/factory success or an arbitrary physics setup.
        _ = try NativeTuning.setup(vehicleID: current.vehicleID, tuning: selection)
        if selection == current.selection { return current }
        guard current.revision < UInt64.max else { throw NativeGarageTuningError.exhausted }
        let next = NativeGarageTuningRecord(vehicleID: current.vehicleID, revision: current.revision + 1, selection: selection)
        let bytes = try Self.packed(next)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try bytes.write(to: p, options: .atomic)
        return next
    }
}
