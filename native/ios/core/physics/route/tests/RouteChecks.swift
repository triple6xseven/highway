import Foundation

/// Host-only parity runner. The app does not bundle this executable/oracle.
@main
enum RouteChecks {
    struct Failure: Error, CustomStringConvertible { let description: String; init(_ text: String) { description = text } }
    struct Vectors: Decodable {
        let schemaVersion: Int
        let sourceRevision, ruleset: String
        let tableRows: [TableRow]
        let probes: [Probe]
    }
    struct TableRow: Decodable { let station: Double; let xBits, zBits: String }
    struct Probe: Decodable {
        let kind: String
        let s, x: Double
        let road: CanyonRoadContext
        let point: CanyonRoadPoint
        let surface: CanyonRoadSurface
        let corridor: CanyonRoadCorridor
    }
    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws {
        if !yes() { throw Failure(why) }
    }
    static func mode(_ handling: String = "sport", ruleset: String = StockPassMode.supportedRuleset,
                     scope: String = "standalone-pass", stock: Bool = true, reverse: Bool = false,
                     burn: Double = 0, extra: Double = 0, overdrive: Double = 0) throws -> StockPassMode {
        try StockPassMode(handling: handling, ruleset: ruleset, scope: scope, stock: stock,
                          reverse: reverse, burn: burn, extraSoloNitro: extra, overdrive: overdrive)
    }
    static func rejectMode(_ label: String, _ body: () throws -> Void) throws {
        do { try body() } catch let error as PassDrivetrainError {
            try require(error == .unsupportedMode, "wrong mode rejection: \(label)")
            return
        }
        throw Failure("accepted unsupported mode: " + label)
    }
    static func reject(_ reason: CanyonRouteError, _ label: String, _ body: () throws -> Void) throws {
        do { try body() } catch let error as CanyonRouteError {
            try require(error == reason, "wrong route rejection: \(label) \(error)")
            return
        }
        throw Failure("accepted invalid data: " + label)
    }
    struct Errors {
        var maximum: [String: Double] = [:]
        mutating func check(_ actual: Double, _ expected: Double, _ field: String, _ label: String) throws {
            let delta = abs(actual - expected)
            // V8/libm roundoff only. The table itself is tested bit-exact.
            let tolerance = max(1e-10, abs(expected) * 2e-12)
            guard actual.isFinite, expected.isFinite, delta <= tolerance else {
                throw Failure("\(label) \(field): Swift \(actual), JS \(expected), delta \(delta), tolerance \(tolerance)")
            }
            maximum[field] = max(maximum[field] ?? 0, delta)
        }
    }
    static func main() throws {
        try require(CommandLine.arguments.count == 2, "usage: route-checks oracle.json")
        let path = URL(fileURLWithPath: CommandLine.arguments[1])
        let byteCount = try path.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        try require(byteCount > 0 && byteCount <= 15_000_000, "oracle size")
        let v = try JSONDecoder().decode(Vectors.self, from: Data(contentsOf: path))
        try require(v.schemaVersion == 1 && v.sourceRevision == CanyonPassRoute.sourceRevision &&
                    v.ruleset == CanyonRouteData.ruleset && v.ruleset == StockPassMode.supportedRuleset, "oracle pin")
        let route = try CanyonPassRoute(mode: mode())
        try require(route.id == "canyon" && route.name == "Midnight Touge" && route.index == 0 && route.layout == 1 &&
                    route.direction == 1 && route.version == 4 && !route.banked && !route.divided &&
                    CanyonPassRoute.length == 2400 && CanyonPassRoute.halfWidth == 6.4 && CanyonPassRoute.step == 0.5,
                    "route identity")
        try require(v.tableRows.count == CanyonPassRoute.centerlineSamples && v.tableRows.count == 4_801, "table row count")
        for (i, row) in v.tableRows.enumerated() {
            try require(row.station == Double(i) * 0.5, "table station order")
            guard let x = UInt64(row.xBits, radix: 16), let z = UInt64(row.zBits, radix: 16) else {
                throw Failure("invalid source table bit pattern")
            }
            let actual = try route.point(at: row.station, lateral: 0)
            try require(actual.x.bitPattern == x && actual.z.bitPattern == z, "bit-exact centerline row \(i)")
        }
        var errors = Errors(), counts: [String: Int] = [:]
        try require(v.probes.count == 10_459, "probe count")
        for probe in v.probes {
            let s = probe.s, x = probe.x, expected = probe.road
            let label = "\(probe.kind) station \(s) lateral \(x)"
            counts[probe.kind, default: 0] += 1
            let station = try route.station(s)
            try require(station == s, "station wrapped or clamped: \(label)")
            let road = try route.context(at: s)
            try errors.check(road.heading, expected.heading, "heading", label)
            try errors.check(road.curvature, expected.curvature, "curvature", label)
            try errors.check(road.height, expected.height, "height", label)
            try errors.check(road.grade, expected.grade, "grade", label)
            try errors.check(road.vertical, expected.vertical, "vertical", label)
            try require(road.bank == expected.bank && road.bank == 0 && road.crossSlope == expected.crossSlope &&
                        road.crossSlope == 0, "unexpected bank or cross-slope: \(label)")
            // Scalar and combined paths must agree, not interpolate from the
            // renderer. Each separately follows the exact original formula.
            try errors.check(try route.heading(at: s), road.heading, "scalarHeading", label)
            try errors.check(try route.curvature(at: s), road.curvature, "scalarCurvature", label)
            try errors.check(try route.height(at: s), road.height, "scalarHeight", label)
            try errors.check(try route.grade(at: s), road.grade, "scalarGrade", label)
            try errors.check(try route.vertical(at: s), road.vertical, "scalarVertical", label)
            let bank = try route.bank(at: s)
            try require(bank == 0, "scalar bank: \(label)")
            let point = try route.point(at: s, lateral: x)
            try errors.check(point.x, probe.point.x, "worldX", label)
            try errors.check(point.y, probe.point.y, "worldY", label)
            try errors.check(point.z, probe.point.z, "worldZ", label)
            let surface = try route.surface(at: s, lateral: x)
            try errors.check(surface.y, probe.surface.y, "surfaceY", label)
            try errors.check(surface.grade, probe.surface.grade, "surfaceGrade", label)
            try errors.check(surface.vertical, probe.surface.vertical, "surfaceVertical", label)
            try errors.check(surface.nx, probe.surface.nx, "normalX", label)
            try errors.check(surface.ny, probe.surface.ny, "normalY", label)
            try errors.check(surface.nz, probe.surface.nz, "normalZ", label)
            try require(surface.bank == 0 && surface.crossSlope == 0 && surface.twist == 0 && surface.nx == 0,
                        "unbanked contact altered: \(label)")
            try require(surface.ny > 0 && abs(surface.ny * surface.ny + surface.nz * surface.nz - 1) < 1e-12,
                        "non-unit surface normal: \(label)")
            let corridor = try route.corridor(at: s, lateral: x)
            try require(corridor == probe.corridor && corridor.min == -6.4 && corridor.max == 6.4 && corridor.lane == 0,
                        "corridor altered: \(label)")
        }
        try require(counts == ["half-metre-knot": 4_801, "interior-edge": 4_800, "bearing-knot": 150,
                               "crest": 45, "lap-boundary": 147, "domain-edge": 4, "seeded": 512], "probe family coverage")
        let start = try route.point(at: 0, lateral: 0), finish = try route.point(at: 2400, lateral: 0)
        let before = try route.point(at: -2400, lateral: 0), beyond = try route.point(at: 4800, lateral: 0)
        try require(start.x == 0 && start.y == 0 && start.z == 0, "start origin")
        try require(finish.z < -1000 && abs(finish.y + 139.2) < 1e-12, "finish translation or drop lost")
        try errors.check(before.x, -finish.x, "beforeX", "translated extension")
        try errors.check(before.z, -finish.z, "beforeZ", "translated extension")
        try errors.check(beyond.x, 2 * finish.x, "beyondX", "translated extension")
        try errors.check(beyond.z, 2 * finish.z, "beyondZ", "translated extension")
        let left = try route.point(at: 0, lateral: -6.4), right = try route.point(at: 0, lateral: 6.4)
        try require(left.x == -6.4 && right.x == 6.4 && left.z == 0 && right.z == 0, "lateral sign")
        // Negative checks: no aliasing different route/layout/direction,
        // mode or nonfinite station to this one supported course.
        for i in [-1, 1, 14, Int.max] {
            try reject(.unsupportedCourse, "route index \(i)") { _ = try CanyonPassRoute(mode: mode(), index: i) }
        }
        for l in [0, 2] { try reject(.unsupportedCourse, "layout \(l)") { _ = try CanyonPassRoute(mode: mode(), layout: l) } }
        for d in [-1, 0] { try reject(.unsupportedCourse, "direction \(d)") { _ = try CanyonPassRoute(mode: mode(), direction: d) } }
        try reject(.unsupportedCourse, "old course version") { _ = try CanyonPassRoute(mode: mode(), version: 3) }
        try reject(.unsupportedCourse, "future course version") { _ = try CanyonPassRoute(mode: mode(), version: 5) }
        for name in ["classic", "adrenaline", "downhill", "SPORT", ""] {
            try rejectMode(name) { _ = try CanyonPassRoute(mode: mode(name)) }
        }
        try rejectMode("legacy") { _ = try CanyonPassRoute(mode: mode(ruleset: "3.1.1.1.2.1.2")) }
        try rejectMode("city") { _ = try CanyonPassRoute(mode: mode(scope: "city")) }
        try rejectMode("tuned") { _ = try CanyonPassRoute(mode: mode(stock: false)) }
        try rejectMode("reverse") { _ = try CanyonPassRoute(mode: mode(reverse: true)) }
        try rejectMode("burn") { _ = try CanyonPassRoute(mode: mode(burn: 0.1)) }
        try rejectMode("extra nitro") { _ = try CanyonPassRoute(mode: mode(extra: 0.1)) }
        try rejectMode("overdrive") { _ = try CanyonPassRoute(mode: mode(overdrive: 0.1)) }
        for s in [Double.nan, .infinity, -.infinity, CanyonPassRoute.maxStation + 1, -CanyonPassRoute.maxStation - 1] {
            try reject(.invalidSample, "station domain") { _ = try route.context(at: s) }
            try reject(.invalidSample, "point domain") { _ = try route.point(at: s, lateral: 0) }
            try reject(.invalidSample, "mapped station domain") { _ = try route.station(s) }
        }
        for x in [Double.nan, .infinity, -.infinity, CanyonPassRoute.maxLateral + 1, -CanyonPassRoute.maxLateral - 1] {
            try reject(.invalidSample, "lateral domain") { _ = try route.point(at: 0, lateral: x) }
            try reject(.invalidSample, "surface domain") { _ = try route.surface(at: 0, lateral: x) }
            try reject(.invalidSample, "corridor domain") { _ = try route.corridor(at: 0, lateral: x) }
        }
        print("PASS \(v.tableRows.count) bit-exact centerline rows / \(v.probes.count) analytic road, surface and coordinate probes across 7 families")
        print("Max absolute errors: \(errors.maximum.sorted { $0.key < $1.key })")
    }
}
