import Foundation

/// Only cosmetic equipped/spare codes cross this boundary. Physics, tunes,
/// unrelated preferences, renderer handles and asset revisions never do.
struct NativeGarageKitRecord: Equatable {
    let vehicleID: Int
    let revision: UInt64
    let state: NativeBodyKitState
}

enum NativeGarageStoreError: Error, Equatable {
    case invalidVehicle, invalidRecord, conflict, exhausted
}

/// This app-local store is used synchronously by the single Native Lab
/// process. MainActor serializes check-and-replace across scenes/instances;
/// no App Group, preference synchronization, external writer or cross-process
/// lock is implied. Reads and writes happen on garage actions, never per draw.
@MainActor protocol NativeGarageKitStoring: AnyObject {
    func load(vehicleID: Int) throws -> NativeGarageKitRecord
    func save(_ state: NativeBodyKitState, replacing expected: NativeGarageKitRecord) throws -> NativeGarageKitRecord
}

@MainActor final class NativeGarageKitFileStore: NativeGarageKitStoring {
    private let folder: URL
    /// Supply Application Support (or a temporary directory in tests).
    /// The fixed subdirectory is private to this schema. Opening is read-only.
    init(directory: URL) {
        folder = directory.appendingPathComponent("Highway.BodyGarage.v1", isDirectory: true)
    }

    private func url(_ id: Int) throws -> URL {
        guard NativeBodyGarage.validVehicle(id) else { throw NativeGarageStoreError.invalidVehicle }
        return folder.appendingPathComponent("body-\(id).kit", isDirectory: false)
    }

    // Fixed 24 bytes, big endian. Bounded and exact: magic/version/reserved,
    // vehicle ID, revision, original equipped and reversible Stock/spare codes.
    // Unknown formats never normalize to Stock or overwrite an existing save.
    private func packed(_ r: NativeGarageKitRecord) throws -> Data {
        guard NativeBodyGarage.validVehicle(r.vehicleID), r.revision > 0,
              r.state.equipped == .stock || r.state.spare == .stock else {
            throw NativeGarageStoreError.invalidRecord
        }
        var bytes = Data([72, 71, 66, 75, 1, 0, 0, UInt8(r.vehicleID)]) // HGBK
        func add(_ n: UInt64, _ count: Int) {
            for i in (0..<count).reversed() { bytes.append(UInt8(truncatingIfNeeded: n >> (8 * i))) }
        }
        add(r.revision, 8); add(UInt64(r.state.equipped.rawValue), 4); add(UInt64(r.state.spare.rawValue), 4)
        return bytes
    }

    private func unpack(_ data: Data, vehicleID: Int) throws -> NativeGarageKitRecord {
        let b = Array(data)
        guard b.count == 24, b.prefix(7).elementsEqual([72, 71, 66, 75, 1, 0, 0]),
              Int(b[7]) == vehicleID else { throw NativeGarageStoreError.invalidRecord }
        func uint(_ range: Range<Int>) -> UInt64 { range.reduce(0) { ($0 << 8) | UInt64(b[$1]) } }
        let revision = uint(8..<16)
        guard revision != 0,
              let equipped = try? NativeBodyKitCode(validating: Int(uint(16..<20))),
              let spare = try? NativeBodyKitCode(validating: Int(uint(20..<24))),
              equipped == .stock || spare == .stock else { throw NativeGarageStoreError.invalidRecord }
        return .init(vehicleID: vehicleID, revision: revision, state: .init(equipped: equipped, spare: spare))
    }

    func load(vehicleID: Int) throws -> NativeGarageKitRecord {
        let path = try url(vehicleID), file: FileHandle
        do {
            file = try FileHandle(forReadingFrom: path)
        } catch {
            // Access errors, protected/unavailable data, malformed/truncated
            // files and wrong path types must not be interpreted as a fresh car.
            let ns = error as NSError
            guard (ns.domain == NSCocoaErrorDomain && (ns.code == NSFileReadNoSuchFileError || ns.code == NSFileNoSuchFileError))
                    || (ns.domain == NSPOSIXErrorDomain && ns.code == Int(ENOENT)) else { throw error }
            return .init(vehicleID: vehicleID, revision: 0, state: .init())
        }
        defer { try? file.close() }
        var bytes = Data()
        while bytes.count < 25, let chunk = try file.read(upToCount: 25 - bytes.count), !chunk.isEmpty {
            bytes.append(chunk)
        }
        return try unpack(bytes, vehicleID: vehicleID)
    }

    func save(_ state: NativeBodyKitState, replacing expected: NativeGarageKitRecord) throws -> NativeGarageKitRecord {
        let path = try url(expected.vehicleID)
        let current = try load(vehicleID: expected.vehicleID)
        guard current == expected else { throw NativeGarageStoreError.conflict }
        if state == current.state { return current } // no file creation or revision change on unchanged Apply
        guard current.revision < UInt64.max else { throw NativeGarageStoreError.exhausted }
        let next = NativeGarageKitRecord(vehicleID: expected.vehicleID, revision: current.revision + 1, state: state)
        let bytes = try packed(next)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try bytes.write(to: path, options: .atomic) // replacement or unchanged prior file on write failure
        return next
    }
}
