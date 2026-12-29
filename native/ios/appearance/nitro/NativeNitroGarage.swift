import Foundation

/// Single Native Lab process. MainActor serializes read/compare/replace across
/// store instances; no cross-process locking or whole-profile import is implied.
@MainActor final class NativeNitroStore {
    struct Record: Equatable { let id: Int; let revision: UInt64; let look: NativeNitroLook }
    private let folder: URL
    init(directory: URL) { folder = directory.appendingPathComponent("Highway.NitroGarage.v1", isDirectory: true) }

    private func url(_ id: Int) throws -> URL {
        guard (0..<33).contains(id) else { throw NativeNitroError.invalidVehicle }
        return folder.appendingPathComponent("nitro-\(id).bin", isDirectory: false)
    }

    // HGNT v1, fixed 24 bytes, big endian. Four final bytes are CRC32 to
    // detect accidental corruption (not authentication). Keep a stock tombstone
    // revision after Reset so a previous session cannot succeed after A→B→A.
    private func checksum(_ bytes: ArraySlice<UInt8>) -> UInt32 {
        var c = ~UInt32(0)
        for b in bytes { c ^= UInt32(b); for _ in 0..<8 { c = (c >> 1) ^ ((c & 1 == 1) ? 0xedb88320 : 0) } }
        return ~c
    }
    private func packed(_ r: Record) -> Data {
        var b: [UInt8] = [72,71,78,84,1, UInt8(r.id), UInt8(r.look.effect.shaderShape), r.look.color == nil ? 0 : 1]
        for n in (0..<8).reversed() { b.append(UInt8(truncatingIfNeeded: r.revision >> (n * 8))) }
        let c = r.look.color ?? 0
        b += [UInt8(c >> 16), UInt8(truncatingIfNeeded: c >> 8), UInt8(truncatingIfNeeded: c), 0]
        let sum = checksum(b[...])
        for n in (0..<4).reversed() { b.append(UInt8(truncatingIfNeeded: sum >> (n * 8))) }
        return Data(b)
    }
    private func unpack(_ data: Data, id: Int) throws -> Record {
        let b = Array(data)
        guard b.count == 24, b.prefix(5).elementsEqual([72,71,78,84,1]), Int(b[5]) == id,
              let effect = NativeNitroEffect.allCases.first(where: { $0.shaderShape == Int(b[6]) }),
              b[7] <= 1, b[19] == 0,
              checksum(b[0..<20]) == b[20...23].reduce(UInt32(0), { $0 << 8 | UInt32($1) }) else { throw NativeNitroError.invalidRecord }
        let revision = b[8..<16].reduce(UInt64(0), { $0 << 8 | UInt64($1) })
        let color = b[16..<19].reduce(UInt32(0), { $0 << 8 | UInt32($1) })
        guard revision > 0, b[7] != 0 || color == 0 else { throw NativeNitroError.invalidRecord }
        return try Record(id: id, revision: revision, look: .init(color: b[7] == 0 ? nil : color, effect: effect))
    }
    func load(_ id: Int) throws -> Record {
        let path = try url(id), file: FileHandle
        do { file = try FileHandle(forReadingFrom: path) } catch {
            let e = error as NSError
            guard (e.domain == NSCocoaErrorDomain && (e.code == NSFileNoSuchFileError || e.code == NSFileReadNoSuchFileError)) ||
                  (e.domain == NSPOSIXErrorDomain && e.code == Int(ENOENT)) else { throw error }
            return Record(id: id, revision: 0, look: .stock)
        }
        defer { try? file.close() }
        var bytes = Data()
        while bytes.count < 25, let d = try file.read(upToCount: 25 - bytes.count), !d.isEmpty { bytes.append(d) }
        return try unpack(bytes, id: id)
    }
    func save(_ look: NativeNitroLook, replacing expected: Record) throws -> Record {
        let path = try url(expected.id), latest = try load(expected.id)
        guard expected == latest else { throw NativeNitroError.conflict }
        if look == latest.look { return latest }
        guard latest.revision < .max else { throw NativeNitroError.exhausted }
        let next = Record(id: expected.id, revision: expected.revision + 1, look: look)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try packed(next).write(to: path, options: .atomic)
        return next
    }
}

/// Draft and qualified durable preference only. No renderer receipt, physical
/// nitro, race state or implicit audition. One edit session per panel instance.
@MainActor final class NativeNitroGarage {
    struct View: Equatable {
        fileprivate let owner: UUID
        fileprivate let generation: UInt64
        let vehicleID: Int
        let saved, draft: NativeNitroLook
        var dirty: Bool { saved != draft }
    }
    private let owner = UUID(), store: NativeNitroStore
    private let base: NativeNitroStore.Record
    private(set) var view: View?
    init(store: NativeNitroStore, vehicleID: Int) throws {
        self.store = store
        base = try store.load(vehicleID)
        view = View(owner: owner, generation: 1, vehicleID: vehicleID, saved: base.look, draft: base.look)
    }
    private func check(_ ticket: View) throws {
        guard let current = view else { throw NativeNitroError.closed }
        guard ticket == current else { throw NativeNitroError.stale }
    }
    @discardableResult func preview(_ look: NativeNitroLook, using ticket: View) throws -> View {
        try check(ticket)
        if ticket.draft == look { return ticket }
        guard ticket.generation < .max else { throw NativeNitroError.exhausted }
        let updated = View(owner: owner, generation: ticket.generation + 1, vehicleID: base.id,
                           saved: base.look, draft: look)
        view = updated
        return updated
    }
    @discardableResult func confirm(using ticket: View) throws -> NativeNitroStore.Record {
        try check(ticket)
        let result = try store.save(ticket.draft, replacing: base)
        view = nil
        return result
    }
    @discardableResult func cancel(using ticket: View) throws -> NativeNitroLook {
        try check(ticket)
        let latest = try store.load(base.id)
        view = nil
        return latest.look
    }
    func abandon() { view = nil } // Owner stopped/left; never writes.
}
