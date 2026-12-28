import Foundation
import CoreFoundation

enum NativeBodyLookError: Error, Equatable { case invalidVehicle, invalidID, invalidName, duplicate, limit, invalidPayload }

/// Stable authored cosmetic identity. It deliberately contains no GLB path,
/// renderer handle, geometry/material/LOD version or physical dimensions.
/// The asset registry can remap this tuple to a new model without touching
/// a save, stock/undo history, physics or networking.
struct NativeBodyPartKey: Hashable {
    let vehicleID: Int
    let slot: NativeBodySlot
    let part: Int
    fileprivate init(vehicleID: Int, slot: NativeBodySlot, part: Int) {
        self.vehicleID = vehicleID; self.slot = slot; self.part = part
    }
}
struct NativeBodyAppearanceDescriptor: Equatable {
    let vehicleID: Int
    let equipped: NativeBodyKitCode
    let parts: [NativeBodyPartKey]
    init(vehicleID: Int, equipped: NativeBodyKitCode) throws {
        guard NativeBodyGarage.validVehicle(vehicleID) else { throw NativeBodyLookError.invalidVehicle }
        self.vehicleID = vehicleID; self.equipped = equipped
        parts = NativeBodySlot.allCases.map { NativeBodyPartKey(vehicleID: vehicleID, slot: $0, part: equipped.part(at: $0)) }
    }
}

/// One named local cosmetic snapshot. The existing compact kit code remains
/// the sole durable selection; an appearance asset revision is not persisted.
struct NativeBodyLook: Equatable, Codable {
    static let maxNameScalars = 24
    let id: String
    let name: String
    let kit: NativeBodyKitCode

    init(id: String, name: String, kit: NativeBodyKitCode) throws {
        guard Self.validID(id) else { throw NativeBodyLookError.invalidID }
        guard let label = Self.cleanName(name) else { throw NativeBodyLookError.invalidName }
        self.id = id; self.name = label; self.kit = kit
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        try self.init(id: c.decode(String.self, forKey: .id), name: c.decode(String.self, forKey: .name), kit: c.decode(NativeBodyKitCode.self, forKey: .kit))
    }
    static func validID(_ value: String) -> Bool {
        value.utf8.count == 24 && value.utf8.allSatisfy { (48...57).contains($0) || (97...102).contains($0) }
    }
    // ECMAScript whitespace after rejecting authored control and bidi ranges.
    // Do not use locale-sensitive case/space transformations or grapheme
    // count: the source counts Unicode code points and input UTF-16 units.
    private static func sourceWhitespace(_ n: UInt32) -> Bool {
        n == 0x20 || n == 0xa0 || n == 0x1680 || (0x2000...0x200a).contains(n) ||
            n == 0x2028 || n == 0x2029 || n == 0x202f || n == 0x205f || n == 0x3000 || n == 0xfeff
    }
    static func cleanName(_ raw: String) -> String? {
        guard raw.utf16.count <= 100, !raw.unicodeScalars.contains(where: { scalar in
            let n = scalar.value
            return n <= 0x1f || (0x7f...0x9f).contains(n) || (0x202a...0x202e).contains(n) || (0x2066...0x2069).contains(n)
        }) else { return nil }
        var result = String.UnicodeScalarView()
        var pendingSpace = false
        for scalar in raw.precomposedStringWithCanonicalMapping.unicodeScalars {
            if sourceWhitespace(scalar.value) { pendingSpace = !result.isEmpty; continue }
            if pendingSpace { result.append(UnicodeScalar(0x20)!); pendingSpace = false }
            result.append(scalar)
        }
        guard !result.isEmpty, result.count <= maxNameScalars else { return nil }
        return String(result)
    }
    // ECMAScript uses the Unicode default full lowercase mapping. Swift's
    // default lowercase on this host does not apply the contextual final
    // sigma rule to a word. Final_Sigma is the non-locale conditional rule:
    // a cased scalar precedes capital sigma (ignoring case-ignorables), and
    // no cased scalar follows it (also ignoring case-ignorables).
    static func sourceLowercase(_ value: String) -> String {
        let scalars = Array(value.unicodeScalars)
        var result = ""
        for (i, scalar) in scalars.enumerated() {
            if scalar.value == 0x03a3 {
                var preceding = false, following = false
                var j = i
                while j > 0 {
                    j -= 1
                    let p = scalars[j].properties
                    if p.isCaseIgnorable { continue }
                    preceding = p.isCased; break
                }
                j = i + 1
                while j < scalars.count {
                    let p = scalars[j].properties
                    if !p.isCaseIgnorable { following = p.isCased; break }
                    j += 1
                }
                result += preceding && !following ? "ς" : "σ"
            } else {
                result += String(scalar).lowercased()
            }
        }
        return result
    }
    fileprivate var nameKey: Data {
        // Exact byte comparison after NFKC + Unicode default lowercase,
        // not Swift's canonical-equivalent String equality for this key.
        Data(Self.sourceLowercase(name.precomposedStringWithCompatibilityMapping).utf8)
    }
}

/// Local value state; persist only the existing `garageBodyLooks` subdocument
/// if the integration decides to. Never serialize whole game saves here.
/// A malformed document never silently overwrites a previous stored value.
struct NativeBodyLookBook: Equatable {
    static let maximumLooks = 6
    static let maximumImportBytes = 128 * 1024
    private var shelves: [Int: [NativeBodyLook]] = [:]
    init() {}

    func rows(for id: Int) throws -> [NativeBodyLook] {
        guard NativeBodyGarage.validVehicle(id) else { throw NativeBodyLookError.invalidVehicle }
        return shelves[id] ?? []
    }
    private static func validRows(_ rows: [NativeBodyLook]) -> Bool {
        rows.count <= maximumLooks && Set(rows.map(\.id)).count == rows.count && Set(rows.map(\.nameKey)).count == rows.count
    }
    @discardableResult
    mutating func insert(_ row: NativeBodyLook, for id: Int) throws -> Bool {
        var rows = try rows(for: id)
        if rows.contains(where: { $0.id == row.id || $0.nameKey == row.nameKey }) { throw NativeBodyLookError.duplicate }
        guard rows.count < Self.maximumLooks else { throw NativeBodyLookError.limit }
        rows.append(row); shelves[id] = rows
        return true
    }
    @discardableResult
    mutating func remove(_ lookID: String, for id: Int) throws -> Bool {
        var rows = try rows(for: id)
        guard NativeBodyLook.validID(lookID) else { throw NativeBodyLookError.invalidID }
        guard let i = rows.firstIndex(where: { $0.id == lookID }) else { return false }
        rows.remove(at: i); write(rows, for: id)
        return true
    }
    private mutating func write(_ rows: [NativeBodyLook], for id: Int) {
        if rows.isEmpty { shelves.removeValue(forKey: id) } else { shelves[id] = rows }
    }
    // JSON-only migration boundary. Source allows only existing numeric car
    // keys, scans the first 24 rows, drops malformed/duplicate rows, returns
    // detached normalized values. Oversized native inputs fail explicitly.
    static func importedJSON(_ data: Data) throws -> Self {
        guard data.count <= maximumImportBytes else { throw NativeBodyLookError.invalidPayload }
        let raw = try JSONSerialization.jsonObject(with: data, options: [.fragmentsAllowed])
        var result = Self()
        guard let book = raw as? [String: Any] else { return result }
        for id in 0..<NativeBodyGarage.vehicleCount {
            guard let rawRows = book[String(id)] as? [Any] else { continue }
            for rawRow in rawRows.prefix(maximumLooks * 4) {
                guard (try result.rows(for: id)).count < maximumLooks else { break }
                guard let row = rawRow as? [String: Any], let lookID = row["id"] as? String, let name = row["name"] as? String,
                      let rawCode = row["kit"] as? NSNumber, CFGetTypeID(rawCode) != CFBooleanGetTypeID(),
                      rawCode.doubleValue.isFinite, rawCode.doubleValue >= 0, rawCode.doubleValue < 0x100000,
                      Double(rawCode.intValue) == rawCode.doubleValue,
                      let kit = try? NativeBodyKitCode(validating: rawCode.intValue),
                      let normalized = try? NativeBodyLook(id: lookID, name: name, kit: kit) else { continue }
                _ = try? result.insert(normalized, for: id)
            }
        }
        return result
    }
    /// Existing sparse object format, no additional fields or side effects.
    func exportedJSON() throws -> Data {
        let encoder = JSONEncoder(); encoder.outputFormatting = [.sortedKeys]
        return try encoder.encode(Dictionary(uniqueKeysWithValues: shelves.map { (String($0.key), $0.value) }))
    }
    /// Exact three-way row-ID merge of independent edits, preserving current
    /// order, and refusing any conflicting edit atomically. No last-writer
    /// wins, and no resurrection of a deleted or concurrently changed row.
    static func merged(previous: Self, current: Self, after: Self) -> Self? {
        var book = current
        for car in 0..<NativeBodyGarage.vehicleCount {
            let old = previous.shelves[car] ?? [], fresh = after.shelves[car] ?? []
            var rows = current.shelves[car] ?? []
            let oldByID = Dictionary(uniqueKeysWithValues: old.map { ($0.id, $0) })
            let newByID = Dictionary(uniqueKeysWithValues: fresh.map { ($0.id, $0) })
            var seen = Set<String>()
            for id in (old + fresh).map(\.id) where seen.insert(id).inserted {
                let a = oldByID[id], b = newByID[id]
                if a == b { continue }
                let position = rows.firstIndex { $0.id == id }
                let c = position.map { rows[$0] }
                if a != c && b != c { return nil }
                if let b = b {
                    if let position = position { rows[position] = b } else { rows.append(b) }
                } else if let position = position { rows.remove(at: position) }
            }
            guard validRows(rows) else { return nil }
            book.write(rows, for: car)
        }
        return book
    }
}
