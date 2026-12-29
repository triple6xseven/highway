import Foundation

/// A snapshot of one car's authored named body kits, not its equipped kit,
/// spare Stock kit, paint/rim/vinyl, mechanical setups or complete save.
struct NativeBodyLookShelfRecord: Equatable {
    let vehicleID: Int
    let revision: UInt64
    let rows: [NativeBodyLook]
}

enum NativeBodyLookShelfError: Error, Equatable { case rowMissing }

/// Local per-car shelves in the single Native Lab process. MainActor
/// serializes check-and-replace across instances. Only explicit append and
/// deletion write. A looked-up row is a value; the current Body edit session
/// owns visual preview, actual presentation receipt and Apply separately.
@MainActor final class NativeBodyLookShelfStore {
    private let folder: URL
    private static let headerBytes = 16
    private static let rowPrefixBytes = 17
    private static let maxNameBytes = NativeBodyLook.maxNameScalars * 4
    static let maximumRecordBytes = headerBytes + NativeBodyLookBook.maximumLooks * (rowPrefixBytes + maxNameBytes)

    init(directory: URL) {
        folder = directory.appendingPathComponent("Highway.BodyLooks.v1", isDirectory: true)
    }

    private func path(_ id: Int) throws -> URL {
        guard NativeBodyGarage.validVehicle(id) else { throw NativeGarageStoreError.invalidVehicle }
        return folder.appendingPathComponent("looks-\(id).shelf", isDirectory: false)
    }

    /// Validate the complete array with the original Book's Unicode folding,
    /// ID uniqueness and max-six semantics. Never invoke lossy importJSON
    /// on a supposedly canonical durable record.
    private func book(vehicleID: Int, rows: [NativeBodyLook]) throws -> NativeBodyLookBook {
        var result = NativeBodyLookBook()
        for row in rows { try result.insert(row, for: vehicleID) }
        return result
    }

    // Exact packed schema: HGBL[4], version, reserved, row count, original
    // vehicle ID, revision[8] big endian; then row count records in original
    // display order. Each row: stable ID[12 raw bytes], nameUTF8ByteCount,
    // native kit code[4 big endian], exact NFC name UTF8. Empty persisted
    // shelves retain a 16-byte revision tombstone (reopen cannot revive A).
    // Only the trusted NativeBodyLook constructor canonicalizes user input;
    // a noncanonical, future, truncated or malformed disk record refuses.
    private static let hexadecimal = Array("0123456789abcdef".utf8)
    private static func hexadecimalID(_ bytes: ArraySlice<UInt8>) -> String {
        var text = [UInt8](); text.reserveCapacity(bytes.count * 2)
        for byte in bytes {
            text.append(hexadecimal[Int(byte >> 4)])
            text.append(hexadecimal[Int(byte & 15)])
        }
        return String(decoding: text, as: UTF8.self)
    }

    private func packed(_ r: NativeBodyLookShelfRecord) throws -> Data {
        guard NativeBodyGarage.validVehicle(r.vehicleID), r.revision > 0 else { throw NativeGarageStoreError.invalidRecord }
        _ = try book(vehicleID: r.vehicleID, rows: r.rows)
        var data = Data([72, 71, 66, 76, 1, 0, UInt8(r.rows.count), UInt8(r.vehicleID)])
        for i in (0..<8).reversed() { data.append(UInt8(truncatingIfNeeded: r.revision >> (i * 8))) }
        for row in r.rows {
            let id = Array(row.id.utf8), name = Array(row.name.utf8), code = UInt32(row.kit.rawValue)
            guard NativeBodyLook.validID(row.id), (1...Self.maxNameBytes).contains(name.count),
                  NativeBodyLook.cleanName(row.name).map({ Array($0.utf8) }) == name else { throw NativeGarageStoreError.invalidRecord }
            for i in stride(from: 0, to: id.count, by: 2) {
                guard let hi = Self.hexadecimal.firstIndex(of: id[i]),
                      let lo = Self.hexadecimal.firstIndex(of: id[i+1]) else { throw NativeGarageStoreError.invalidRecord }
                data.append(UInt8(hi * 16 + lo))
            }
            data.append(UInt8(name.count))
            for i in (0..<4).reversed() { data.append(UInt8(truncatingIfNeeded: code >> (i * 8))) }
            data.append(contentsOf: name)
        }
        guard data.count <= Self.maximumRecordBytes else { throw NativeGarageStoreError.invalidRecord }
        return data
    }

    private func unpack(_ data: Data, vehicleID: Int) throws -> NativeBodyLookShelfRecord {
        let b = Array(data)
        guard b.count >= Self.headerBytes, b.count <= Self.maximumRecordBytes,
              b.prefix(6).elementsEqual([72, 71, 66, 76, 1, 0]),
              b[6] <= NativeBodyLookBook.maximumLooks, Int(b[7]) == vehicleID else { throw NativeGarageStoreError.invalidRecord }
        let revision = b[8..<16].reduce(UInt64(0)) { ($0 << 8) | UInt64($1) }
        guard revision > 0 else { throw NativeGarageStoreError.invalidRecord }
        var offset = Self.headerBytes
        var rows: [NativeBodyLook] = []
        rows.reserveCapacity(Int(b[6]))
        for _ in 0..<Int(b[6]) {
            guard b.count - offset >= Self.rowPrefixBytes else { throw NativeGarageStoreError.invalidRecord }
            let nameCount = Int(b[offset + 12])
            let nameStart = offset + Self.rowPrefixBytes
            guard (1...Self.maxNameBytes).contains(nameCount), nameCount <= b.count - nameStart
            else { throw NativeGarageStoreError.invalidRecord }
            let bytes = b[nameStart..<(nameStart + nameCount)]
            let code = b[(offset+13)..<(offset+17)].reduce(UInt32(0)) { ($0 << 8) | UInt32($1) }
            let id = Self.hexadecimalID(b[offset..<(offset+12)])
            guard let name = String(bytes: bytes, encoding: .utf8),
                  let kit = try? NativeBodyKitCode(validating: Int(code)),
                  let row = try? NativeBodyLook(id: id, name: name, kit: kit),
                  row.name.utf8.elementsEqual(bytes) else { throw NativeGarageStoreError.invalidRecord }
            rows.append(row); offset = nameStart + nameCount
        }
        guard offset == b.count, (try? book(vehicleID: vehicleID, rows: rows)) != nil
        else { throw NativeGarageStoreError.invalidRecord }
        return .init(vehicleID: vehicleID, revision: revision, rows: rows)
    }

    func load(vehicleID: Int) throws -> NativeBodyLookShelfRecord {
        let url = try path(vehicleID), file: FileHandle
        do {
            file = try FileHandle(forReadingFrom: url)
        } catch {
            // Access errors and malformed/future records are not fresh saves.
            let ns = error as NSError
            guard (ns.domain == NSCocoaErrorDomain && (ns.code == NSFileNoSuchFileError || ns.code == NSFileReadNoSuchFileError))
                    || (ns.domain == NSPOSIXErrorDomain && ns.code == Int(ENOENT))
            else { throw error }
            return .init(vehicleID: vehicleID, revision: 0, rows: [])
        }
        defer { try? file.close() }
        var bytes = Data()
        let limit = Self.maximumRecordBytes + 1
        while bytes.count < limit, let chunk = try file.read(upToCount: limit - bytes.count), !chunk.isEmpty { bytes.append(chunk) }
        return try unpack(bytes, vehicleID: vehicleID)
    }

    private func current(_ expected: NativeBodyLookShelfRecord) throws -> NativeBodyLookShelfRecord {
        let fresh = try load(vehicleID: expected.vehicleID)
        guard fresh == expected else { throw NativeGarageStoreError.conflict }
        return fresh
    }

    private func commit(_ rows: [NativeBodyLook], after expected: NativeBodyLookShelfRecord) throws -> NativeBodyLookShelfRecord {
        // Reconfirm after preparing the local row. Synchronous MainActor
        // prevents another app-local operation between comparison and write.
        let fresh = try current(expected)
        guard fresh.revision < UInt64.max else { throw NativeGarageStoreError.exhausted }
        let record = NativeBodyLookShelfRecord(vehicleID: fresh.vehicleID, revision: fresh.revision + 1, rows: rows)
        let bytes = try packed(record), url = try path(fresh.vehicleID)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try bytes.write(to: url, options: .atomic)
        return record
    }

    /// Explicit Save Equipped: caller MUST provide the current confirmed
    /// durable equipped descriptor, never a visual preview/draft or spare.
    /// This store deliberately has no authority over the live body session.
    func append(name: String, equipped: NativeBodyAppearanceDescriptor,
                replacing expected: NativeBodyLookShelfRecord) throws -> NativeBodyLookShelfRecord {
        let fresh = try current(expected)
        guard equipped.vehicleID == fresh.vehicleID else { throw NativeGarageStoreError.invalidVehicle }
        var rng = SystemRandomNumberGenerator()
        let random = (0..<12).map { _ in UInt8.random(in: UInt8.min...UInt8.max, using: &rng) }
        let row = try NativeBodyLook(id: Self.hexadecimalID(random[...]), name: name, kit: equipped.equipped)
        var next = try book(vehicleID: fresh.vehicleID, rows: fresh.rows)
        try next.insert(row, for: fresh.vehicleID)
        return try commit(next.rows(for: fresh.vehicleID), after: fresh)
    }

    /// Resolve by exact stable row ID (not index, normalized name or kit).
    /// Read-only, and reject a displayed shelf from a superseded revision.
    func look(rowID: String, in expected: NativeBodyLookShelfRecord) throws -> NativeBodyLook {
        let fresh = try current(expected)
        guard NativeBodyLook.validID(rowID) else { throw NativeBodyLookError.invalidID }
        guard let row = fresh.rows.first(where: { $0.id == rowID }) else { throw NativeBodyLookShelfError.rowMissing }
        return row
    }

    /// Explicit user deletion of this row only, conditional on that exact
    /// displayed shelf revision. No implicit deletion when previewing Stock.
    func delete(rowID: String, replacing expected: NativeBodyLookShelfRecord) throws -> NativeBodyLookShelfRecord {
        let fresh = try current(expected)
        guard NativeBodyLook.validID(rowID) else { throw NativeBodyLookError.invalidID }
        var next = try book(vehicleID: fresh.vehicleID, rows: fresh.rows)
        guard try next.remove(rowID, for: fresh.vehicleID) else { throw NativeBodyLookShelfError.rowMissing }
        return try commit(next.rows(for: fresh.vehicleID), after: fresh)
    }
}
