import Foundation

/// Host parity executable, independent of tires, suspension, app or UI.
@main
enum MotionChecks {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }

    struct Vectors: Decodable {
        let schemaVersion: Int
        let sourceRevision, ruleset, stageSHA256: String
        let coverage: [String: Int]
        let rows: [Row]
    }

    struct Row: Decodable {
        let vehicleID: Int
        let vehicleName, handling, label, kind: String
        let before: PassMotionState
        let after: PassMotionAfterForces
        let expected: PassMotionState
    }

    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws {
        if !yes() { throw Failure(why) }
    }

    struct Differences {
        var maxAbs: [String: Double] = [:]
        mutating func check(_ actual: Double, _ expected: Double,
                            _ channel: String, _ label: String) throws {
            let error = abs(actual - expected)
            let limit = max(1e-10, abs(expected) * 2e-12)
            try require(actual.isFinite && expected.isFinite && error <= limit,
                        "\(label) \(channel): native \(actual), JS \(expected), delta \(error)")
            maxAbs[channel] = max(maxAbs[channel] ?? 0, error)
        }

        mutating func state(_ a: PassMotionState, _ e: PassMotionState, _ label: String) throws {
            try require(a.recovering == e.recovering, "\(label): recovering latch mismatch")
            try check(a.v, e.v, "v", label); try check(a.vx, e.vx, "vx", label)
            try check(a.s, e.s, "s", label); try check(a.x, e.x, "x", label)
            try check(a.yaw, e.yaw, "yaw", label); try check(a.heading, e.heading, "heading", label)
            try check(a.slip, e.slip, "slip", label)
            try check(a.longitudinal, e.longitudinal, "longitudinal", label)
            try check(a.lateral, e.lateral, "lateral", label)
            try check(a.frontWheel, e.frontWheel, "frontWheel", label)
            try check(a.rearWheel, e.rearWheel, "rearWheel", label)
            try check(a.yawRate, e.yawRate, "yawRate", label)
        }
    }

    static func mode(_ handling: String = "sport", _ ruleset: String = PassMotionMode.supportedRuleset,
                     scope: String = "standalone-pass", stock: Bool = true, free: Bool = false,
                     reverse: Bool = false, brakePivot: Bool = false,
                     forwardClutch: Bool = false, citySport: Bool = false) throws -> PassMotionMode {
        try .init(handling: handling, ruleset: ruleset, scope: scope, stock: stock, free: free,
                  reverse: reverse, brakePivot: brakePivot, forwardClutch: forwardClutch, citySport: citySport)
    }

    static func forces(ax: Double = 1, ay: Double = 0, gradeForce: Double = 0,
                       frontLoad: Double = 3500, rearLoad: Double = 4000, yawRate: Double = 0,
                       frontWheel: Double = 2, rearWheel: Double = 3, boost: Double = 0.5,
                       brake: Double = 0, handbrake: Double = 0, curvature: Double = 0,
                       crossSlope: Double = 0, impact: Double = 0, railGap: Double? = nil,
                       airborne: Bool = false, modernDeflection: Bool = true,
                       bodyContact: Bool = false, prototype: Bool = false,
                       tumbleRoll: Double = 0, tumblePitch: Double = 0, burn: Double = 0) -> PassMotionAfterForces {
        .init(ax: ax, ay: ay, gradeForce: gradeForce, frontLoad: frontLoad, rearLoad: rearLoad,
              yawRate: yawRate, frontWheel: frontWheel, rearWheel: rearWheel, boost: boost, brake: brake,
              handbrake: handbrake, curvature: curvature, crossSlope: crossSlope, impact: impact,
              railGap: railGap, airborne: airborne, modernDeflection: modernDeflection,
              bodyContact: bodyContact, prototype: prototype, tumbleRoll: tumbleRoll, tumblePitch: tumblePitch, burn: burn)
    }

    static func reject(_ reason: PassMotionError, _ label: String, _ run: () throws -> Void) throws {
        do { try run() }
        catch let e as PassMotionError {
            try require(e == reason, "\(label) wrong rejection: \(e)")
            return
        }
        throw Failure("Expected rejection: " + label)
    }

    static func bits(_ p: PassMotionState) -> [UInt64] {
        [p.v.bitPattern, p.vx.bitPattern, p.x.bitPattern, p.s.bitPattern, p.yaw.bitPattern,
         p.heading.bitPattern, p.slip.bitPattern, p.longitudinal.bitPattern, p.lateral.bitPattern,
         p.frontWheel.bitPattern, p.rearWheel.bitPattern, p.yawRate.bitPattern, p.recovering ? 1 : 0]
    }

    static func main() throws {
        try require(CommandLine.arguments.count == 2, "usage: motion-checks oracle.json")
        let path = URL(fileURLWithPath: CommandLine.arguments[1])
        let byteCount = try path.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        try require(byteCount > 0 && byteCount <= 30_000_000, "oracle byte bound")
        let v = try JSONDecoder().decode(Vectors.self, from: Data(contentsOf: path))
        try require(v.schemaVersion == 1 && v.sourceRevision == PassMotionData.sourceRevision &&
                    v.ruleset == PassMotionMode.supportedRuleset && v.stageSHA256 == PassMotionData.stageSHA256,
                    "oracle exact stage identity")
        try require(v.coverage.count == 16 && v.coverage.values.allSatisfy { $0 > 0 }, "missing behavior witnesses")
        try require(PassMotionData.profiles.count == 33, "missing fleet")
        var diffs = Differences(), full = 0, synthetic = 0, seen = Set<String>(), fleet = Set<Int>()
        var drives: [String: PassMotion] = [:]
        for row in v.rows {
            let key = "\(row.vehicleID)/\(row.handling)"
            let label = key + "/" + row.label
            try require(seen.insert(label).inserted, "duplicate row " + label)
            fleet.insert(row.vehicleID)
            let a: PassMotion
            if let cached = drives[key] { a = cached } else {
                a = try .init(vehicleID: row.vehicleID, mode: mode(row.handling, v.ruleset))
                drives[key] = a
            }
            try require(a.vehicleName == row.vehicleName, "profile identity")
            var state = row.before
            try a.step(state: &state, after: row.after)
            try diffs.state(state, row.expected, label)
            try require(state.s >= row.before.s && state.v >= 0, "backwards road progress")
            if row.kind == "full" { full += 1 }
            else if row.kind == "synthetic" { synthetic += 1 }
            else { throw Failure("unknown oracle row") }
        }
        try require(full == 9504 && synthetic == 6138 && v.rows.count == 15_642 &&
                    fleet == Set(0..<33) && drives.count == 99, "incomplete fleet or oracle")

        for handling in ["classic", "adrenaline", "downhill", "personal", "SPORT", "zxc-raw", ""] {
            try reject(.unsupportedMode, handling) { _ = try mode(handling) }
        }
        try reject(.unsupportedMode, "history") { _ = try mode("sport", "3.1.1.1.2.1.2") }
        try reject(.unsupportedMode, "future") { _ = try mode("sport", v.ruleset + "-extra") }
        try reject(.unsupportedMode, "city") { _ = try mode(scope: "city") }
        try reject(.unsupportedMode, "connected pass") { _ = try mode(scope: "city-pass") }
        try reject(.unsupportedMode, "free") { _ = try mode(free: true) }
        try reject(.unsupportedMode, "reverse") { _ = try mode(reverse: true) }
        try reject(.unsupportedMode, "tuned") { _ = try mode(stock: false) }
        try reject(.unsupportedMode, "brake pivot") { _ = try mode(brakePivot: true) }
        try reject(.unsupportedMode, "forward clutch") { _ = try mode(forwardClutch: true) }
        try reject(.unsupportedMode, "city flag") { _ = try mode(citySport: true) }
        let supported = try mode()
        for id in [-1, 33, Int.max] {
            try reject(.unknownStockVehicle, "vehicle \(id)") { _ = try PassMotion(vehicleID: id, mode: supported) }
        }
        let a = try PassMotion(vehicleID: 31, mode: supported)
        let badStates: [(String, (inout PassMotionState) -> Void)] = [
            ("negative road speed", {$0.v = -0.01}), ("NaN speed", {$0.vx = .nan}),
            ("negative station", {$0.s = -1}), ("position infinity", {$0.x = .infinity}),
            ("yaw beyond seam", {$0.yaw = 4}), ("slip invalid", {$0.slip = -4}),
            ("body velocity invalid", {$0.longitudinal = 1001}), ("wheel invalid", {$0.frontWheel = .nan}),
            ("yaw rate invalid", {$0.yawRate = 121})
        ]
        for (label, edit) in badStates {
            var state = PassMotionState(); edit(&state)
            let before = bits(state)
            try reject(.invalidState, label) { try a.step(state: &state, after: forces()) }
            try require(bits(state) == before, "invalid state changed " + label)
        }

        var state = PassMotionState(v: 22, s: 100, longitudinal: 22)
        try a.step(state: &state, after: forces())
        let before = state
        let badForces = [forces(ax: .nan), forces(ay: 1001), forces(gradeForce: .infinity),
            forces(frontLoad: -1), forces(rearLoad: .nan), forces(yawRate: 121), forces(frontWheel: .nan),
            forces(rearWheel: -1001), forces(boost: 1.01), forces(brake: -.infinity), forces(handbrake: -0.1),
            forces(curvature: 0.101), forces(crossSlope: 1.1), forces(impact: 1.1), forces(railGap: -.infinity)]
        for bad in badForces {
            try reject(.invalidInput, "malformed post-force input") { try a.step(state: &state, after: bad) }
            try require(state == before, "malformed post-force input mutated state")
        }
        let unsupported = [forces(bodyContact: true), forces(prototype: true), forces(modernDeflection: false),
            forces(tumbleRoll: 0.01), forces(tumblePitch: -0.01), forces(burn: 0.1)]
        for bad in unsupported {
            try reject(.unsupportedMode, "unsupported force path") { try a.step(state: &state, after: bad) }
            try require(state == before, "unsupported path mutated state")
        }
        for dt in [0.0, -0.001, 1.0/60, 0.5, Double.nan, Double.infinity] {
            try reject(.invalidInput, "invalid timestep") { try a.step(state: &state, after: forces(), dt: dt) }
            try require(state == before, "invalid time mutated state")
        }

        var held = PassMotionState(v: 0.12, x: 2, s: 100, yaw: 0.025, slip: 0.025, recovering: true)
        try a.step(state: &held, after: forces(boost: 1))
        try require(held.v == 0 && held.vx == 0 && held.s == 100 && held.x == 2 &&
                    held.frontWheel == 0 && held.rearWheel == 0 &&
                    held.yawRate == 0 && held.yaw == 0 && !held.recovering, "static reset state")
        var free = PassMotionState(v: 0.3)
        try a.step(state: &free, after: forces(ax: -900, ay: 0, boost: 1))
        try require(free.v == 0 && free.v.sign == .plus && free.s == 0, "forward clamp or signed zero")
        var flight = PassMotionState(v: 20), flightControl = flight
        try a.step(state: &flight, after: forces(frontLoad: 0, rearLoad: 0, crossSlope: 0.8, airborne: true))
        try a.step(state: &flightControl, after: forces(frontLoad: 0, rearLoad: 0, crossSlope: 0, airborne: true))
        try require(flight == flightControl, "airborne bank leaked lateral force")

        print("PASS \(full) traced original full-step stages and \(synthetic) exact suffix boundary rows")
        print("PASS unsupported mode/malformed post-force rejection and atomic state")
        print("Maximum native/JS absolute differences:", diffs.maxAbs.sorted { $0.key < $1.key })
    }
}
