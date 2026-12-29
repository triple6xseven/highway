import Foundation

/// A finish-only durable record, keyed by the original vehicle ID.
/// No kit, tyre, tune, vinyl, texture/model revision or online identity.
struct NativeFinishRecord: Equatable {
    let vehicleID: Int
    let revision: UInt64
    let finish: NativeVehicleFinish
}

/// Synchronous, app-local store: within the one Native Lab process the
/// MainActor serializes read/compare/replace across owners. This is not a
/// cross-process database or permission to import a full game save.
@MainActor protocol NativeFinishStoring: AnyObject {
    func load(vehicleID: Int) throws -> NativeFinishRecord
    func save(_ finish: NativeVehicleFinish, replacing expected: NativeFinishRecord) throws -> NativeFinishRecord
}

@MainActor final class NativeFinishFileStore: NativeFinishStoring {
    private let folder: URL
    private static let recordBytes = 24
    init(directory: URL) {
        folder = directory.appendingPathComponent("Highway.FinishGarage.v1", isDirectory: true)
    }

    private func path(_ id: Int) throws -> URL {
        guard NativeBodyGarage.validVehicle(id) else { throw NativeGarageStoreError.invalidVehicle }
        return folder.appendingPathComponent("finish-\(id).finish", isDirectory: false)
    }

    // Fixed 24 bytes HGFN v1; all numbers big endian:
    // magic[4] version flags reserved id revision[8] paint rim coatRGB[3] reserved[3].
    // flags bit 0 = coat present, bit 1 = stripe. A nil coat requires zero
    // RGB payload; custom black is distinguishable by bit 0. Keep the
    // stripe field explicit so an unsupported finish can never masquerade
    // as stock; this stage may read its typed raw value but may not save it
    // through the present finish-only lane. Unknown fields fail closed.
    private func packed(_ r: NativeFinishRecord) throws -> Data {
        guard NativeBodyGarage.validVehicle(r.vehicleID), r.revision > 0 else {
            throw NativeGarageStoreError.invalidRecord
        }
        let f = r.finish
        guard !f.stripe else { throw NativeVehicleFinish.Failure.unsupportedStripe }
        let flags: UInt8 = f.coat == nil ? 0 : 1
        var data = Data([72, 71, 70, 78, 1, flags, 0, UInt8(r.vehicleID)])
        for i in (0..<8).reversed() { data.append(UInt8(truncatingIfNeeded: r.revision >> (8 * i))) }
        data.append(UInt8(f.paint)); data.append(UInt8(f.rim))
        let coat = f.coat ?? 0
        data.append(UInt8(truncatingIfNeeded: coat >> 16))
        data.append(UInt8(truncatingIfNeeded: coat >> 8))
        data.append(UInt8(truncatingIfNeeded: coat))
        data.append(contentsOf: [0, 0, 0])
        return data
    }

    private func unpack(_ data: Data, vehicleID: Int) throws -> NativeFinishRecord {
        let b = Array(data)
        guard b.count == Self.recordBytes, b.prefix(5).elementsEqual([72, 71, 70, 78, 1]),
              b[5] & 0xFC == 0, b[6] == 0, Int(b[7]) == vehicleID,
              b.suffix(3).elementsEqual([0, 0, 0]) else { throw NativeGarageStoreError.invalidRecord }
        let revision = b[8..<16].reduce(UInt64(0)) { ($0 << 8) | UInt64($1) }
        let coat = b[18..<21].reduce(UInt32(0)) { ($0 << 8) | UInt32($1) }
        let hasCoat = b[5] & 1 != 0
        guard revision != 0, hasCoat || coat == 0,
              let finish = try? NativeVehicleFinish(paint: Int(b[16]), rim: Int(b[17]),
                                                    coat: hasCoat ? coat : nil, stripe: b[5] & 2 != 0)
        else { throw NativeGarageStoreError.invalidRecord }
        return .init(vehicleID: vehicleID, revision: revision, finish: finish)
    }

    func load(vehicleID: Int) throws -> NativeFinishRecord {
        let url = try path(vehicleID), file: FileHandle
        do {
            file = try FileHandle(forReadingFrom: url)
        } catch {
            // Only a missing record means factory defaults. Protected data,
            // access errors, a wrong path type, invalid bytes and future
            // schema versions are not equivalent to a fresh car.
            let ns = error as NSError
            guard (ns.domain == NSCocoaErrorDomain && (ns.code == NSFileNoSuchFileError || ns.code == NSFileReadNoSuchFileError))
                    || (ns.domain == NSPOSIXErrorDomain && ns.code == Int(ENOENT))
            else { throw error }
            return .init(vehicleID: vehicleID, revision: 0, finish: try .stock(vehicleID: vehicleID))
        }
        defer { try? file.close() }
        var bytes = Data()
        let limit = Self.recordBytes + 1
        while bytes.count < limit, let chunk = try file.read(upToCount: limit - bytes.count), !chunk.isEmpty { bytes.append(chunk) }
        return try unpack(bytes, vehicleID: vehicleID)
    }

    func save(_ finish: NativeVehicleFinish, replacing expected: NativeFinishRecord) throws -> NativeFinishRecord {
        let url = try path(expected.vehicleID)
        let current = try load(vehicleID: expected.vehicleID)
        guard current == expected else { throw NativeGarageStoreError.conflict }
        // Do not let a caller bypass the render boundary and silently
        // clear a currently unsupported stripe from an existing record.
        guard !current.finish.stripe, !finish.stripe else { throw NativeVehicleFinish.Failure.unsupportedStripe }
        if finish == current.finish { return current }
        guard current.revision < UInt64.max else { throw NativeGarageStoreError.exhausted }
        let next = NativeFinishRecord(vehicleID: expected.vehicleID, revision: expected.revision + 1, finish: finish)
        let bytes = try packed(next)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try bytes.write(to: url, options: .atomic)
        return next
    }
}
