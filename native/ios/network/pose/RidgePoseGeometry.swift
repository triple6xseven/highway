import Foundation
import CryptoKit

// Immutable, source-pinned City centre rows. Only the original remote pose
// location gate is reproduced here, not terrain collision or movement.
struct RidgeRouteContract {
    let pose: Int
    let direction: Double
    let width: Double
    let anchorY: Double
    let banked: Bool
    let divided: Bool
}
struct RidgeCorridor: Decodable, Equatable {
    let min: Double
    let max: Double
    let splitID: Int
    let lane: Int
}
struct RidgePoseLocation: Decodable, Equatable {
    let along: Double
    let side: Double
    let floor: Double
    let bank: Double? // derived, never supplied by a ridge packet
    let corridor: RidgeCorridor?
}
enum RidgeGeometryError: Error, Equatable { case wrongResource }

struct RidgePoseGeometry {
    static let worldHalf = 1080.0, worldSize = 2160.0
    static let roadWidth = 6.4, approach = 128.0, crest = 2528.0, end = 2566.0
    private let data: Data
    // Verify once at initialization, not per packet. Admit only the exact
    // immutable resource authored for this wire geometry revision.
    init(data: Data) throws {
        guard data.count == GeneratedRidgeContract.byteCount,
              SHA256.hash(data: data).map({ String(format: "%02x", $0) }).joined() == GeneratedRidgeContract.sha256 else {
            throw RidgeGeometryError.wrongResource
        }
        self.data = data
    }

    private static let routeIndexByPose: [Int: Int] = Dictionary(uniqueKeysWithValues:
        GeneratedRidgeContract.routes.enumerated().map { ($0.element.pose, $0.offset) })

    static func wrap(_ n: Double) -> Double { n - worldSize * floor((n + worldHalf) / worldSize) }
    private static func clamp(_ n: Double, _ lo: Double, _ hi: Double) -> Double { max(lo, min(hi, n)) }
    private static func blend(_ t: Double) -> Double { let v = clamp(t, 0, 1); return v * v * (3 - 2 * v) }
    private static func ease(_ t: Double) -> Double { t * t * t * (10 + t * (-15 + 6 * t)) }
    private static func rate(_ t: Double) -> Double { 30 * t * t * (1 - t) * (1 - t) }

    private func channel(route: Int, row: Int, field: Int) -> Double {
        let i = data.startIndex + ((route * GeneratedRidgeContract.rowCount + row) * 5 + field) * 4
        let bits = UInt32(data[i]) | (UInt32(data[i + 1]) << 8) | (UInt32(data[i + 2]) << 16) | (UInt32(data[i + 3]) << 24)
        return Double(Float(bitPattern: bits))
    }
    private func centre(_ route: Int, _ d: Double) -> (x: Double, y: Double, z: Double, fx: Double, fz: Double) {
        // ridge-road.js: the same Float32 rows, interpolated as Double.
        let f = d / 2, i = min(Int(floor(f)), GeneratedRidgeContract.rowCount - 2)
        let t = f - Double(i)
        func mix(_ field: Int) -> Double {
            let a = channel(route: route, row: i, field: field)
            let b = channel(route: route, row: i + 1, field: field)
            return a + (b - a) * t
        }
        return (mix(0), mix(1), mix(2), mix(3), mix(4))
    }
    private static func sideAt(_ d: Double, _ width: Double) -> Double {
        let delta = width != roadWidth ? (width - roadWidth) * blend((d - 88) / 40) * blend((crest - d) / 47) : 0
        if d < 16 { return roadWidth + 0.13 * (16 - d) }
        if d < crest - 47 { return roadWidth + delta }
        let t = min(1, (d - crest + 47) / 52)
        return roadWidth + 16 * t * t * (3 - 2 * t) + delta
    }
    // eclipse-ridge-topology.js terminal corridor and mirrored physical
    // source branches; exact smooth shape, not an outer bounding rectangle.
    private static let forks: [[Double]] = [[80, 200, 460, 760, 1020, 1120], [1220, 1360, 1620, 1900, 2160, 2280]]
    private static func eclipseCorridor(_ d: Double, _ side: Double) -> RidgeCorridor {
        if d < approach || d > crest {
            var half = roadWidth
            if d < 16 { half += 0.13 * (16 - d) }
            else if d > 98 && d < approach { half += (14 - roadWidth) * ease((d - 98) / (approach - 98)) }
            else if d > crest { half = 14 + (22.4 - 14) * ease(min(1, (d - crest) / 26)) }
            return RidgeCorridor(min: -half, max: half, splitID: -1, lane: 0)
        }
        let s = crest - d, q = s - 2400 * floor(s / 2400)
        let start = 14.0 / 3
        var half = start, spread = 0.0
        // Deliberately retain exact threshold order (shared immediately
        // after join, distinct split intervals, nonzero gaps only).
        for f in forks {
            let widen = f[0], split = f[1], full = f[2], merge = f[3], join = f[4], narrow = f[5]
            if q < widen || q >= narrow { continue }
            if q < split { half += (9.5 - start) * ease((q - widen) / (split - widen)) }
            else if q >= join { half += (9.5 - start) * ease((narrow - q) / (narrow - join)) }
            else {
                half = 9.5
                if q < full { spread = 46 * ease((q - split) / (full - split)) }
                else if q <= merge { spread = 46 }
                else { spread = 46 * ease((join - q) / (join - merge)) }
            }
            break
        }
        if spread == 0 { return RidgeCorridor(min: -3 * half, max: 3 * half, splitID: -1, lane: 0) }
        let divider = half + spread * 0.5, x = -side
        let physicalLane = x < -divider ? -1 : x > divider ? 1 : 0
        let c = Double(physicalLane) * (2 * half + spread)
        let splitID = forks.firstIndex { s > $0[1] && s < $0[4] } ?? -1
        return RidgeCorridor(min: -(c + half), max: -(c - half), splitID: splitID, lane: -physicalLane)
    }
    // Orbital's exact authored deck is evaluated at the real station rather
    // than linearly approximating its bank, altitude, slope or curvature.
    private static func span(_ knots: [[Double]], _ d: Double) -> (base: Double, turn: Double, length: Double, t: Double) {
        var a = 0, b = knots.count - 1
        while b - a > 1 { let c = (a + b) / 2; if knots[c][0] <= d { a = c } else { b = c } }
        let length = knots[a + 1][0] - knots[a][0]
        return (knots[a][1], knots[a + 1][1] - knots[a][1], length, (d - knots[a][0]) / length)
    }
    private static func orbitalSurface(_ route: RidgeRouteContract, _ s: Double, _ side: Double,
                                       _ azimuth: Double) -> (floor: Double, bank: Double)? {
        // Same order as touge-track.js authoredVertical.deck()/surface(),
        // and city/ridge-surface.js applyBankedRidgeSurface/ridgeBank.
        let d = s - 2400 * floor(s / 2400), radians = 2 * Double.pi / 2400
        let baseGrade = -GeneratedRidgeContract.orbitalDrop / 2400
        var y = baseGrade * s, grade = baseGrade
        let q = d * radians
        for row in GeneratedRidgeContract.orbitalHarmonics {
            let cycles = row[0], amplitude = row[1], omega = cycles * radians, angle = cycles * q
            y += amplitude * sin(angle)
            grade += (amplitude * omega) * cos(angle)
        }
        if let row = GeneratedRidgeContract.orbitalCrests.first(where: { abs(d - $0[0]) < $0[1] }) {
            let w = row[1], h = row[2], x = (d - row[0]) / w, b = 1 - x * x
            y += h * b * b * b
            grade += -6 * h * x * b * b / w
        }
        let bankSpan = span(GeneratedRidgeContract.orbitalBank, d)
        let turnSpan = span(GeneratedRidgeContract.orbitalHeading, d)
        let angle = bankSpan.base + bankSpan.turn * ease(bankSpan.t)
        let cross = tan(angle)
        let a = bankSpan.turn * rate(bankSpan.t) / bankSpan.length, sec2 = 1 + cross * cross
        let slopeRate = sec2 * a
        let x = -side
        let scale = 1 - x * turnSpan.turn * rate(turnSpan.t) / turnSpan.length
        guard scale.isFinite, scale > 0 else { return nil }
        let localGrade = -(grade + x * slopeRate) / scale
        let height = y + x * cross + route.anchorY
        let heading = turnSpan.base + turnSpan.turn * ease(turnSpan.t)
        let fx = -route.direction * sin(heading), fz = route.direction * cos(heading)
        let crossSlope = -cross
        let gx = fx * localGrade - fz * crossSlope, gz = fz * localGrade + fx * crossSlope
        let sn = sin(azimuth), cs = cos(azimuth), rise = gx * sn - gz * cs
        let bank = atan((gx * cs + gz * sn) / hypot(1, rise))
        guard height.isFinite, bank.isFinite else { return nil }
        return (height, bank)
    }

    // Exact readPose() world gate (validLocation with 3.5cm Cathedral
    // tolerance). Does not project/move a vehicle or authorize teleporting.
    func validate(pose: Int, climb: Double, x: Double, z: Double, altitude: Double, azimuth: Double) -> RidgePoseLocation? {
        guard let index = Self.routeIndexByPose[pose], climb.isFinite, (0...Self.end).contains(climb),
              x.isFinite, z.isFinite, altitude.isFinite, azimuth.isFinite,
              abs(x) <= Self.worldHalf, abs(z) <= Self.worldHalf,
              (-15...205).contains(altitude), (-3.15...3.15).contains(azimuth) else { return nil }
        let route = GeneratedRidgeContract.routes[index], p = centre(index, climb)
        let dx = Self.wrap(x - p.x), dz = Self.wrap(z - p.z)
        let along = dx * p.fx + dz * p.fz, side = dz * p.fx - dx * p.fz
        guard abs(along) < 3.1 else { return nil }
        let corridor = route.divided ? Self.eclipseCorridor(climb, side) : nil
        if let c = corridor {
            guard side >= c.min - 0.035, side <= c.max + 0.035 else { return nil }
        } else {
            guard abs(side) < Self.sideAt(climb, route.width) + 0.55 else { return nil }
        }
        var height = p.y, bank: Double? = nil
        if route.banked && climb >= Self.approach && climb <= Self.crest {
            guard let surface = Self.orbitalSurface(route, Self.crest - climb, side, azimuth) else { return nil }
            height = surface.floor; bank = surface.bank
        }
        guard altitude >= height - 1, altitude <= height + 65 else { return nil }
        return RidgePoseLocation(along: along, side: side, floor: height, bank: bank, corridor: corridor)
    }
}
