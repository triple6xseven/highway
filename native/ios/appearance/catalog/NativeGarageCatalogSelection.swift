import Foundation

/// A preferred *future* vehicle, not what the Metal renderer or a physics session installed.
struct NativeGarageVehiclePreference: Equatable {
    let vehicleID: Int
    let revision: UInt64
    static let fresh = Self(vehicleID: NativeGarageCatalog.initialVehicleID, revision: 0)
}
enum NativeGarageCatalogEditError: Error, Equatable { case invalidRecord, conflict, exhausted, closed, staleSelection }

/// One private app-local profile root, one process. MainActor compare-and-swap
/// serializes native scenes/store instances; this isn't a shared-container or cloud store.
@MainActor final class NativeGarageVehiclePreferenceStore {
    private let folder: URL
    private var file: URL { folder.appendingPathComponent("preferred-car.hgv", isDirectory: false) }
    init(directory: URL) {
        folder = directory.appendingPathComponent("Highway.GarageCollection.v1", isDirectory: true)
    }

    private static let magic: [UInt8] = [72,71,86,80,1,0,0]   // HGVP v1, two reserved bytes
    private static func crc(_ input: ArraySlice<UInt8>) -> UInt32 {
        var c: UInt32 = 0xffffffff
        for b in input {
            c ^= UInt32(b)
            for _ in 0..<8 { c = (c >> 1) ^ ((c & 1 == 0) ? 0 : 0xedb88320) }
        }
        return ~c
    }
    private static func pack(_ r: NativeGarageVehiclePreference) -> Data {
        var b = magic + [UInt8(r.vehicleID)]
        for shift in (0..<8).reversed() { b.append(UInt8(truncatingIfNeeded: r.revision >> (shift * 8))) }
        let sum = crc(b[...])
        for shift in (0..<4).reversed() { b.append(UInt8(truncatingIfNeeded: sum >> (shift * 8))) }
        return Data(b)
    }
    private static func unpack(_ file: Data) throws -> NativeGarageVehiclePreference {
        let b = Array(file)
        guard b.count == 20, b.prefix(7).elementsEqual(magic),
              Int(b[7]) < NativeGarageCatalog.count,
              b[16..<20].reduce(UInt32(0), { $0 << 8 | UInt32($1) }) == crc(b[0..<16]) else {
            throw NativeGarageCatalogEditError.invalidRecord
        }
        let revision = b[8..<16].reduce(UInt64(0)) { $0 << 8 | UInt64($1) }
        guard revision != 0 else { throw NativeGarageCatalogEditError.invalidRecord }
        return .init(vehicleID: Int(b[7]), revision: revision)
    }
    private func attributes(_ url: URL) throws -> [FileAttributeKey: Any]? {
        do { return try FileManager.default.attributesOfItem(atPath: url.path) }
        catch {
            let e = error as NSError
            if (e.domain == NSCocoaErrorDomain && (e.code == NSFileNoSuchFileError || e.code == NSFileReadNoSuchFileError))
                || (e.domain == NSPOSIXErrorDomain && e.code == Int(ENOENT)) { return nil }
            throw error
        }
    }

    func read() throws -> NativeGarageVehiclePreference {
        guard let parent = try attributes(folder) else { return .fresh }
        guard parent[.type] as? FileAttributeType == .typeDirectory else { throw NativeGarageCatalogEditError.invalidRecord }
        guard let attr = try attributes(file) else { return .fresh }
        guard attr[.type] as? FileAttributeType == .typeRegular, (attr[.size] as? NSNumber)?.intValue == 20 else {
            throw NativeGarageCatalogEditError.invalidRecord
        }
        let handle = try FileHandle(forReadingFrom: file)
        defer { try? handle.close() }
        var data = Data()
        while data.count <= 20, let more = try handle.read(upToCount: 21 - data.count), !more.isEmpty {
            data.append(more)
        }
        return try Self.unpack(data)
    }

    func save(_ id: Int, replacing expected: NativeGarageVehiclePreference) throws -> NativeGarageVehiclePreference {
        _ = try NativeGarageCatalog.vehicle(id)
        let current = try read()
        guard current == expected else { throw NativeGarageCatalogEditError.conflict }
        if current.vehicleID == id { return current }
        guard current.revision < .max else { throw NativeGarageCatalogEditError.exhausted }
        let new = NativeGarageVehiclePreference(vehicleID: id, revision: current.revision + 1)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try Self.pack(new).write(to: file, options: .atomic)
        return new
    }
}

/// A card preview is metadata, not a rendered model. A draft can be saved as a
/// preference for a future qualified owner. No API in this module installs or
/// attests to a rendered mesh, equipment, unlock, physics state or live vehicle.
@MainActor final class NativeGarageCatalogSession {
    struct Choice: Equatable {
        fileprivate let session: UUID
        fileprivate let generation: UInt64
        let vehicleID: Int
    }
    private let store: NativeGarageVehiclePreferenceStore
    let original: NativeGarageVehiclePreference
    private let session = UUID()
    private var generation: UInt64 = 0
    private(set) var closed = false
    private(set) var selectedID: Int
    var choice: Choice { .init(session: session, generation: generation, vehicleID: selectedID) }

    init(store: NativeGarageVehiclePreferenceStore) throws {
        self.store = store
        original = try store.read()
        _ = try NativeGarageCatalog.vehicle(original.vehicleID)
        selectedID = original.vehicleID
    }
    @discardableResult func preview(_ id: Int) throws -> Choice {
        guard !closed else { throw NativeGarageCatalogEditError.closed }
        _ = try NativeGarageCatalog.vehicle(id)
        if selectedID != id {
            guard generation < .max else { throw NativeGarageCatalogEditError.exhausted }
            selectedID = id; generation += 1
        }
        return choice
    }
    func save(_ selection: Choice) throws -> NativeGarageVehiclePreference {
        guard !closed else { throw NativeGarageCatalogEditError.closed }
        guard choice == selection else { throw NativeGarageCatalogEditError.staleSelection }
        let saved = try store.save(selection.vehicleID, replacing: original)
        closed = true
        return saved
    }
    func cancel() {
        // Never restore by writing the original file: another scene may have saved.
        guard !closed else { return }
        selectedID = original.vehicleID; closed = true
    }
}
