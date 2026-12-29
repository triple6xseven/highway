import Foundation

struct NativeRelic: Codable, Equatable {
    let id: Int
    let x, z, y: Double
    let jump: Bool
    let zone: Int
}
struct NativeRelicPose: Codable {
    let x, z, altitude: Double
    let airborne: Bool
}
/// Only the real local City session is allowed to create persistent finds.
/// Replay, practice, external lobby and garage have no pickup authority.
enum NativeRelicScope { case localCity, practice, replay, garage, online }
struct NativeRelicHunt {
    static let originalKey = "highway.reflex.r1"
    static let ledgerKey = "highway.reflex.r2"
    static let originalCount = 50
    static let count = NativeRelic.original.count
    private static let world: Double = 2160
    private static let columns = 72
    private(set) var found = Set<Int>()
    private(set) var dirty = false
    static func wrap(_ n: Double) -> Double { n - world * floor((n + world / 2) / world) }
    private static func cell(_ x: Double, _ z: Double) -> Int {
        let c = Int(floor((wrap(x) + world / 2) / 30))
        let r = Int(floor((wrap(z) + world / 2) / 30))
        return c + columns * r
    }
    private static let buckets: [[Int]] = {
        var cells = [[Int]](repeating: [], count: columns * columns)
        for r in NativeRelic.original {
            for dx in [-3.0, 3.0] { for dz in [-3.0, 3.0] {
                let idx = cell(r.x + dx, r.z + dz)
                if cells[idx].last != r.id { cells[idx].append(r.id) }
            }}
        }
        return cells
    }()
    private static func bitmap(_ input: String?) -> [UInt8] {
        guard let input, !input.isEmpty, input.utf8.count <= 4096,
              input.utf8.allSatisfy({ $0 == 48 || $0 == 49 }) else { return [] }
        return Array(input.utf8)
    }
    private mutating func merge(_ bits: [UInt8]) {
        for (i,b) in bits.prefix(Self.count).enumerated() where b == 49 { found.insert(i) }
    }
    mutating func load(original: String?, ledger: String?) {
        let old = Self.bitmap(original)
        if old.count == Self.originalCount { merge(old) }
        merge(Self.bitmap(ledger))
    }
    var left: Int { Self.count - found.count }
    func remaining(zone: Int) -> Int {
        NativeRelic.original.reduce(0) { $0 + (($1.zone == zone && !found.contains($1.id)) ? 1 : 0) }
    }
    @discardableResult
    mutating func tick(_ p: NativeRelicPose, scope: NativeRelicScope) -> [Int] {
        guard scope == .localCity, left > 0, p.x.isFinite, p.z.isFinite, p.altitude.isFinite,
              abs(p.x) < 1e9, abs(p.z) < 1e9 else { return [] }
        var result: [Int] = []
        for id in Self.buckets[Self.cell(p.x,p.z)] {
            let r = NativeRelic.original[id]
            guard !found.contains(id), !r.jump || p.airborne,
                  abs(p.altitude - r.y) <= (r.jump ? 2.45 : 1.55) else { continue }
            let dx = Self.wrap(p.x-r.x), dz = Self.wrap(p.z-r.z)
            guard dx*dx + dz*dz <= 5.76 else { continue }
            found.insert(id)
            result.append(id)
            dirty = true
        }
        return result
    }
    /// Re-read immediately before saving; union old and new and retain future
    /// IDs. The 50-bit original key never grows. Load alone never writes.
    mutating func pending(original: String?, ledger: String?) -> (original: String, ledger: String)? {
        guard dirty else { return nil }
        load(original: original, ledger: ledger)
        var bytes = (0..<Self.count).map { found.contains($0) ? UInt8(49) : UInt8(48) }
        bytes.append(contentsOf: Self.bitmap(ledger).dropFirst(Self.count))
        return (String(decoding: bytes.prefix(Self.originalCount), as: UTF8.self),
                String(decoding: bytes, as: UTF8.self))
    }
    mutating func didSave() { dirty = false }
}

/// Single MainActor storage owner. No cross-app WKWebView data claim.
@MainActor final class NativeRelicLedger {
    private let defaults: UserDefaults
    private(set) var hunt = NativeRelicHunt()
    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        hunt.load(original: defaults.string(forKey: NativeRelicHunt.originalKey),
                  ledger: defaults.string(forKey: NativeRelicHunt.ledgerKey))
    }
    @discardableResult
    func tick(_ pose: NativeRelicPose, scope: NativeRelicScope) -> [Int] {
        let found = hunt.tick(pose, scope: scope)
        guard let pending = hunt.pending(original: defaults.string(forKey: NativeRelicHunt.originalKey),
                                        ledger: defaults.string(forKey: NativeRelicHunt.ledgerKey)) else { return found }
        if pending.ledger != defaults.string(forKey: NativeRelicHunt.ledgerKey) {
            defaults.set(pending.ledger, forKey: NativeRelicHunt.ledgerKey)
        }
        if pending.original != defaults.string(forKey: NativeRelicHunt.originalKey) {
            defaults.set(pending.original, forKey: NativeRelicHunt.originalKey)
        }
        hunt.didSave()
        return found
    }
}
