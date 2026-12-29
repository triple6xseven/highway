import Foundation

struct VinylRecord: Equatable, Codable {
    let schema: Int, vehicleID: Int
    let generation: UInt64
    let printID: String?
    let layers: [VinylLayer]
    func check(_ car:Int) throws {
        guard schema == 1, (0..<33).contains(car), car == vehicleID, layers.count <= NativeVinyl.maxLayers,
              generation > 0 || layers.isEmpty, layers.isEmpty == (printID == nil),
              printID.map(NativeVinyl.printID) != false else { throw VinylFault.invalid }
    }
}

/// Single Native Lab process. MainActor serializes CAS across separate store instances.
/// An empty save after a real design keeps the generation tombstone, preventing ABA.
@MainActor final class VinylFileStore {
    static let maxRecordBytes = 256 * 1024
    private let folder: URL
    init(directory:URL) { folder = directory.appendingPathComponent("Highway.VinylStudio.v1",isDirectory:true) }
    private func path(_ car:Int) throws -> URL {
        guard (0..<33).contains(car) else { throw VinylFault.invalid }
        return folder.appendingPathComponent("vinyl-\(car).json",isDirectory:false)
    }
    private func attributes(_ url:URL) throws -> [FileAttributeKey:Any]? {
        do { return try FileManager.default.attributesOfItem(atPath:url.path) }
        catch {
            let e = error as NSError
            if (e.domain == NSCocoaErrorDomain && (e.code == NSFileNoSuchFileError || e.code == NSFileReadNoSuchFileError))
                || (e.domain == NSPOSIXErrorDomain && e.code == Int(ENOENT)) { return nil }
            throw error
        }
    }
    func read(_ car:Int) throws -> VinylRecord {
        let url = try path(car)
        if let dir = try attributes(folder), dir[.type] as? FileAttributeType != .typeDirectory { throw VinylFault.io }
        guard let a = try attributes(url) else {
            return .init(schema:1,vehicleID:car,generation:0,printID:nil,layers:[])
        }
        guard a[.type] as? FileAttributeType == .typeRegular, let size = a[.size] as? NSNumber,
              size.int64Value > 0, size.int64Value <= Int64(Self.maxRecordBytes) else { throw VinylFault.io }
        let fh = try FileHandle(forReadingFrom:url); defer { try? fh.close() }
        var bytes = Data()
        while bytes.count <= Self.maxRecordBytes, let next = try fh.read(upToCount:Self.maxRecordBytes + 1 - bytes.count), !next.isEmpty { bytes.append(next) }
        guard bytes.count == size.intValue else { throw VinylFault.io }
        let record = try JSONDecoder().decode(VinylRecord.self,from:bytes)
        try record.check(car)
        guard record.generation > 0, try NativeVinyl.json(record) == bytes else { throw VinylFault.invalid }
        return record
    }
    fileprivate func replace(_ prior:VinylRecord, with layers:[VinylLayer]) throws -> VinylRecord {
        let current = try read(prior.vehicleID)
        guard current == prior else { throw VinylFault.conflict }
        guard layers.count <= NativeVinyl.maxLayers else { throw VinylFault.limit }
        if current.layers == layers { return current }
        guard prior.generation < UInt64.max else { throw VinylFault.limit }
        let id = layers.isEmpty ? nil : (0..<8).map { _ in String(format:"%02x",UInt8.random(in: .min...(.max))) }.joined()
        let next = VinylRecord(schema:1,vehicleID:prior.vehicleID,generation:prior.generation+1,printID:id,layers:layers)
        try next.check(prior.vehicleID)
        let data = try NativeVinyl.json(next)
        guard data.count <= Self.maxRecordBytes else { throw VinylFault.limit }
        try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
        try data.write(to:path(prior.vehicleID),options:.atomic)
        return next
    }
}

/// Rebuilt controls must not interpret a delayed UI action against a new
/// layer, page, or owner's draft. Only the exact visible control epoch may act.
struct VinylControlEpoch {
    private(set) var current = UUID()
    mutating func invalidate() { current = UUID() }
    func accepts(_ token: UUID) -> Bool { current == token }
}

struct VinylPreview {
    let session:UUID, vehicleID:Int, serial:UInt64, layers:[VinylLayer]
}

/// Value-only editor. The owner checks its own visible preview, including scope/car/session/serial,
/// before calling Apply. Save never installs a texture, moves a camera or changes vehicle physics.
@MainActor final class VinylEdit {
    let base: VinylRecord
    private let store: VinylFileStore
    private let session = UUID()
    private var serial: UInt64 = 0
    private(set) var draft:[VinylLayer]
    private(set) var isOpen = true
    init(vehicleID:Int, store:VinylFileStore) throws {
        self.store = store; base = try store.read(vehicleID); draft = base.layers
    }
    func preview() throws -> VinylPreview {
        guard isOpen else { throw VinylFault.inactive }
        return .init(session:session,vehicleID:base.vehicleID,serial:serial,layers:draft)
    }
    private func stage(_ rows:[VinylLayer]) throws {
        guard isOpen else { throw VinylFault.inactive }
        guard rows.count <= NativeVinyl.maxLayers, serial < UInt64.max else { throw VinylFault.limit }
        if rows != draft { draft = rows; serial += 1 }
    }
    func selectLook(_ index:Int) throws {
        guard VinylCatalog.rows.indices.contains(index) else { throw VinylFault.invalid }
        try stage(VinylCatalog.rows[index].layers)
    }
    func clear() throws { try stage([]) }
    func append(_ layer:VinylLayer) throws { try stage(draft + [layer]) }
    func replace(at i:Int, with layer:VinylLayer) throws {
        guard draft.indices.contains(i) else { throw VinylFault.invalid }
        var next = draft; next[i] = layer; try stage(next)
    }
    func remove(at i:Int) throws {
        guard draft.indices.contains(i) else { throw VinylFault.invalid }
        var next = draft; next.remove(at:i); try stage(next)
    }
    func duplicate(_ i:Int) throws {
        guard draft.indices.contains(i) else { throw VinylFault.invalid }
        let l = draft[i]
        let copy = try VinylLayer(l.motif,l.face,l.x + (l.x < 870 ? 64 : -64),l.y,l.width,l.angle,l.rgb,l.label)
        var next = draft; next.insert(copy,at:i+1); try stage(next)
    }
    func move(_ i:Int, by delta:Int) throws {
        guard draft.indices.contains(i), delta == 1 || delta == -1, draft.indices.contains(i+delta) else { throw VinylFault.invalid }
        var next = draft; next.swapAt(i,i+delta); try stage(next)
    }
    /// A callback must attest the actual host's current display, not just receipt of a draft.
    /// If it reenters the editor, do not persist a later draft using the earlier receipt.
    func apply(_ shown:VinylPreview, displayed:(VinylPreview)->Bool) throws -> VinylRecord {
        guard isOpen, shown.session == session, shown.vehicleID == base.vehicleID, shown.serial == serial,
              shown.layers == draft, displayed(shown), isOpen, serial == shown.serial else { throw VinylFault.scope }
        let saved = try store.replace(base,with:draft); isOpen = false
        return saved
    }
    /// Load the *current* durable design before closing (another session could have saved).
    func cancel(restoring confirmRestore: (VinylRecord)throws -> Void) throws -> VinylRecord {
        guard isOpen else { throw VinylFault.inactive }
        let current = try store.read(base.vehicleID), before = serial
        // The owner must report successful restore, not merely submission of a display request.
        // On refusal (including a still-pending dirty frame), leave editor and original draft open.
        try confirmRestore(current)
        guard isOpen, before == serial, try store.read(base.vehicleID) == current else {throw VinylFault.conflict}
        isOpen = false
        return current
    }
}
