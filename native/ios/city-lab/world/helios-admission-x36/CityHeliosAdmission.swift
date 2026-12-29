// Candidate only. GPU residency and physical ownership are independent.
enum CityHeliosAdmissionError: Error, Equatable {
    case unsupportedScope, unsupportedFootprint, invalidWindow, staleRun
}

enum CityHeliosAdmission {
    // Includes the two previously sealed legacy pool tiles (170/171).
    // New pool/ramp owners 152, 153 and 172 are intentionally absent.
    static let candidates = [133,134,135,136,151,154,169,170,171,187,188,189,190]

    struct Scope {
        fileprivate let ids: Set<Int>
        init(sealedIDs: [Int]) throws {
            guard !sealedIDs.isEmpty, sealedIDs.count <= CityHeliosAdmission.candidates.count,
                  Set(sealedIDs).count == sealedIDs.count,
                  sealedIDs.allSatisfy(CityHeliosAdmission.candidates.contains)
            else { throw CityHeliosAdmissionError.unsupportedScope }
            ids = Set(sealedIDs)
        }
    }

    // Excluded pool/ramp owners may leave two diagonal tiles meeting at
    // a point without an ordinary connecting side. Do not warm across it.
    private static func connected(_ ids: [Int], from origin:Int) -> [Int] {
        var seen = [origin]
        var cursor = 0
        while cursor < seen.count {
            let at = seen[cursor]
            for id in ids where !seen.contains(id) {
                if abs(id % CityTileGrid.columns - at % CityTileGrid.columns) + abs(id / CityTileGrid.columns - at / CityTileGrid.columns) == 1 { seen.append(id) }
            }
            cursor += 1
        }
        return seen.sorted()
    }

    private static func isNeighborhood(_ ids: [Int]) -> Bool {
        guard (1...4).contains(ids.count), Set(ids).count == ids.count else { return false }
        let cols = ids.map { $0 % CityTileGrid.columns }, rows = ids.map { $0 / CityTileGrid.columns }
        return cols.max()! - cols.min()! <= 1 && rows.max()! - rows.min()! <= 1 && connected(ids,from:ids[0]).count == ids.count
    }

    // Only the admitted inner Helios rectangle can call this: no 17/0 wrap.
    private static func footprint(_ x: Double, _ z: Double, _ radius: Double) throws -> [Int] {
        let lo = try CityTileGrid.owner(x - radius, z - radius)
        let hi = try CityTileGrid.owner(x + radius, z + radius)
        let a = lo % CityTileGrid.columns, b = hi % CityTileGrid.columns
        let c = lo / CityTileGrid.columns, d = hi / CityTileGrid.columns
        guard b >= a, b-a <= 1, d >= c, d-c <= 1 else { throw CityHeliosAdmissionError.unsupportedFootprint }
        var result = [lo]
        if b != a { result.append(c * CityTileGrid.columns + b) }
        if d != c { result.append(d * CityTileGrid.columns + a); if b != a { result.append(hi) } }
        return result
    }

    /// Synchronous proposal; no receipt or speculative terrain escapes.
    /// No camera, raw input, predicted pose or saved reference trace.
    static func wanted(x: Double, z: Double, current: [Int], scope: Scope) throws -> [Int] {
        guard current == current.sorted(), isNeighborhood(current), current.allSatisfy(scope.ids.contains)
        else { throw CityHeliosAdmissionError.invalidWindow }
        let p = try CityTileGrid.canonical(x,z)
        // No teleport into an owner that was not already resident.
        guard current.contains(p.id) else { throw CityHeliosAdmissionError.unsupportedFootprint }
        // The current body's longest ordinary terrain load probe is 9 m.
        // This conservative square includes gradients/wheel patches too.
        // It is NOT a guarantee for future motion, collision, traffic or Recover.
        let need = try footprint(p.x,p.z,9)
        guard need.allSatisfy(scope.ids.contains) else { throw CityHeliosAdmissionError.unsupportedFootprint }
        // Preload available near-side members inside 17 m; only replace a
        // window when something is missing. Reversing across the SAME seam
        // never evicts it just because the centre changed tiles.
        let warm = connected(try footprint(p.x,p.z,17).filter(scope.ids.contains),from:p.id)
        if warm.allSatisfy(current.contains) { return current }
        // Keep compatible old members; key order is explicit and bounded.
        var next = warm
        for id in current where !next.contains(id) && isNeighborhood(next + [id]) { next.append(id) }
        return next.sorted()
    }
}

/// One stage-run-local binding. Stage passes its CURRENT live run (or nil
/// when paused/reentrant), not the request as a surrogate. There is no
/// deferred commit. Both pose and window come from the same real owner.
@MainActor
final class CityHeliosSessionAdmission<Run: Equatable> {
    private let session: CityVehicleSession
    private let run: Run
    private let scope: CityHeliosAdmission.Scope

    init(session: CityVehicleSession, archive: CityTileArchive, run: Run) throws {
        self.session = session
        self.run = run
        self.scope = try .init(sealedIDs: archive.tileIDs)
    }

    func admit(request: Run, liveRun: Run?, lease: CityTileLease) throws -> CityTileWindow {
        guard run == request, liveRun == request, lease == session.lease, !session.paused
        else { throw CityHeliosAdmissionError.staleRun }
        let p = session.snapshot.pose.body
        let ids = try CityHeliosAdmission.wanted(x:p.x,z:p.z,current:session.tileIDs,scope:scope)
        // Even a no-change result must consult the actual live session:
        // a retired owner can still have readable historical snapshots.
        guard let result = try session.admit(ids,lease:lease) else { throw CityHeliosAdmissionError.staleRun }
        return result
    }
}
