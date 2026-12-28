import Foundation

/// Host parity executable, not linked to the app or input loop.
@main
enum AssistsChecks {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }

    struct Vectors: Decodable {
        let schemaVersion: Int
        let sourceRevision, ruleset: String
        let coverage: [String: Int]
        let scenarios: [Scenario]
    }
    struct Scenario: Decodable {
        let vehicleID: Int
        let vehicleName, handling: String
        let setting: Setting
        let initial: PassAssistState
        let steps: [Step]
    }
    struct Setting: Decodable {
        let name: String
        let practice: Bool
        let speedAssist, lockAssist, counterAssist: Double
    }
    struct Step: Decodable {
        let command: PassAssistCommand
        let observation: PassAssistObservation
        let overlap: Double
        let expected: PassAssistState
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

        mutating func state(_ a: PassAssistState, _ e: PassAssistState, _ label: String) throws {
            try require(a.empty == e.empty, "\(label): empty latch mismatch")
            try check(a.wheelAngle, e.wheelAngle, "wheelAngle", label)
            try check(a.steer, e.steer, "steer", label)
            try check(a.boost, e.boost, "boost", label)
            try check(a.brake, e.brake, "brake", label)
            try check(a.handbrake, e.handbrake, "handbrake", label)
            try check(a.nitro, e.nitro, "nitro", label)
            try check(a.tank, e.tank, "tank", label)
        }
    }

    static func mode(_ handling: String = "sport", _ ruleset: String = PassAssistMode.supportedRuleset,
                     scope: String = "standalone-pass", stock: Bool = true,
                     practice: Bool = true, speed: Double = 1, lock: Double = 1,
                     counter: Double = 1, reverse: Bool = false,
                     brakePivot: Bool = false, citySport: Bool = false) throws -> PassAssistMode {
        try .init(handling: handling, ruleset: ruleset, scope: scope, stock: stock, practice: practice,
                  speedAssist: speed, lockAssist: lock, counterAssist: counter, reverse: reverse,
                  brakePivot: brakePivot, citySport: citySport)
    }

    static func command(_ steer: Double = 0, _ throttle: Double = 0, _ brake: Double = 0,
                        _ handbrake: Double = 0, _ nitro: Bool = false) -> PassAssistCommand {
        .init(steer: steer, throttle: throttle, brake: brake, handbrake: handbrake, nitro: nitro)
    }

    static func observation(v: Double = 12, heading: Double = 0, slip: Double = 0,
                            yawRate: Double = 0, longitudinal: Double = 12, lateral: Double = 0,
                            ay: Double = 0, rearLoad: Double = 3500, airborne: Bool = false) -> PassAssistObservation {
        .init(v: v, heading: heading, slip: slip, yawRate: yawRate, longitudinal: longitudinal,
              lateral: lateral, ay: ay, rearLoad: rearLoad, airborne: airborne)
    }

    static func reject(_ reason: PassAssistError, _ label: String,
                       _ run: () throws -> Void) throws {
        do { try run() }
        catch let e as PassAssistError {
            try require(e == reason, "\(label) incorrect rejection \(e)")
            return
        }
        throw Failure("Expected rejection: " + label)
    }

    static func bits(_ p: PassAssistState) -> [UInt64] {
        [p.wheelAngle.bitPattern, p.steer.bitPattern, p.boost.bitPattern, p.brake.bitPattern,
         p.handbrake.bitPattern, p.nitro.bitPattern, p.tank.bitPattern, p.empty ? 1 : 0]
    }

    static func main() throws {
        try require(CommandLine.arguments.count == 2, "usage: assists-checks oracle.json")
        let path = URL(fileURLWithPath: CommandLine.arguments[1])
        let byteCount = try path.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        try require(byteCount > 0 && byteCount <= 30_000_000, "oracle byte bound")
        let v = try JSONDecoder().decode(Vectors.self, from: Data(contentsOf: path))
        try require(v.schemaVersion == 1 && v.sourceRevision == PassAssistData.sourceRevision &&
                    v.ruleset == PassAssistMode.supportedRuleset, "oracle revision")
        try require(v.coverage.count == 13 && v.coverage.values.allSatisfy { $0 > 0 }, "missing behavior witnesses")
        try require(PassAssistData.profiles.count == 33, "missing fleet")
        var count = 0, diffs = Differences(), seen = Set<String>(), fleet = Set<Int>()
        for scenario in v.scenarios {
            let label = "\(scenario.vehicleID)/\(scenario.handling)/\(scenario.setting.name)"
            try require(seen.insert(label).inserted, "duplicate scenario " + label)
            fleet.insert(scenario.vehicleID)
            let s = scenario.setting
            let a = try PassAssists(vehicleID: scenario.vehicleID,
                mode: mode(scenario.handling, v.ruleset, practice: s.practice,
                           speed: s.speedAssist, lock: s.lockAssist, counter: s.counterAssist))
            try require(a.vehicleName == scenario.vehicleName, "profile identity")
            var state = scenario.initial
            for (i, tick) in scenario.steps.enumerated() {
                try a.step(state: &state, command: tick.command, observation: tick.observation, overlap: tick.overlap)
                try diffs.state(state, tick.expected, "\(label) tick \(i)")
                count += 1
            }
        }
        try require(v.scenarios.count == 324 && count == 42_957 && fleet == Set(0..<33), "fixture coverage")

        for handling in ["classic", "adrenaline", "downhill", "personal", "SPORT", "zxc-raw", ""] {
            try reject(.unsupportedMode, handling) { _ = try mode(handling) }
        }
        try reject(.unsupportedMode, "history") { _ = try mode("sport", "3.1.1.1.2.1.2") }
        try reject(.unsupportedMode, "future") { _ = try mode("sport", v.ruleset + "-extra") }
        try reject(.unsupportedMode, "city") { _ = try mode(scope: "city") }
        try reject(.unsupportedMode, "connected City pass") { _ = try mode(scope: "city-pass") }
        try reject(.unsupportedMode, "tuned garage") { _ = try mode(stock: false) }
        try reject(.unsupportedMode, "reverse") { _ = try mode(reverse: true) }
        try reject(.unsupportedMode, "brake-pivot") { _ = try mode(brakePivot: true) }
        try reject(.unsupportedMode, "city flag") { _ = try mode(citySport: true) }
        try reject(.invalidInput, "speed assist out of range") { _ = try mode(speed: 1.01) }
        try reject(.invalidInput, "lock assist invalid") { _ = try mode(lock: -.infinity) }
        try reject(.invalidInput, "counter assist invalid") { _ = try mode(counter: .nan) }
        let supported = try mode()
        for id in [-1, 33, Int.max] {
            try reject(.unknownStockVehicle, "vehicle \(id)") { _ = try PassAssists(vehicleID: id, mode: supported) }
        }
        let a = try PassAssists(vehicleID: 31, mode: supported)
        let o = observation(), c = command(-1, 0.7, 0.1, 0.25, false)
        let invalidStates: [(String, (inout PassAssistState) -> Void)] = [
            ("angle", {$0.wheelAngle = 3.14}), ("NaN angle", {$0.wheelAngle = .nan}),
            ("steer outside normalized", {$0.steer = 1.1}), ("boost negative", {$0.boost = -0.01}),
            ("brake inf", {$0.brake = .infinity}), ("handbrake >1", {$0.handbrake = 1.1}),
            ("nitro NaN", {$0.nitro = .nan}), ("tank negative", {$0.tank = -0.01}),
            ("tank >1", {$0.tank = 1.01})
        ]
        for (label, edit) in invalidStates {
            var state = PassAssistState(); edit(&state)
            let before = bits(state)
            try reject(.invalidState, label) { try a.step(state: &state, command: c, observation: o) }
            try require(bits(state) == before, "invalid state changed " + label)
        }
        var state = PassAssistState()
        try a.step(state: &state, command: c, observation: o)
        let before = state
        let badCommands = [command(.nan), command(1.1), command(0,-0.01),
                           command(0,0,.infinity), command(0,0,0,1.1)]
        for bad in badCommands {
            try reject(.invalidInput, "malformed command") { try a.step(state: &state, command: bad, observation: o) }
            try require(state == before, "command rejection mutated state")
        }
        let badObservations = [observation(v: -0.1), observation(v: .nan), observation(heading: 4),
            observation(slip: -4), observation(yawRate: .infinity), observation(longitudinal: 501),
            observation(lateral: .nan), observation(ay: 1001), observation(rearLoad: -1)]
        for bad in badObservations {
            try reject(.invalidInput, "malformed observation") { try a.step(state: &state, command: c, observation: bad) }
            try require(state == before, "observation rejection mutated state")
        }
        for overlap in [-0.1, 1.1, Double.nan] {
            try reject(.invalidInput, "invalid overlap") { try a.step(state: &state, command: c, observation: o, overlap: overlap) }
            try require(state == before, "overlap rejection mutated state")
        }
        for dt in [0.0, -0.001, 1.0 / 60, 0.5, Double.nan, Double.infinity] {
            try reject(.invalidInput, "invalid timestep") { try a.step(state: &state, command: c, observation: o, dt: dt) }
            try require(state == before, "timestep rejection mutated state")
        }

        var empty = PassAssistState(boost: 0.8, nitro: 0.4, tank: 0, empty: true)
        try a.step(state: &empty, command: command(0,0,0,0,true), observation: o)
        try require(empty.empty && empty.tank == 0 && empty.boost > 0.8 && empty.nitro < 0.4,
                    "empty held nitro must keep gas")
        try a.step(state: &empty, command: command(0,0,0.2,0,true), observation: o)
        try require(!empty.empty && empty.tank > 0, "brake while holding nitro failed to refill")
        var noOverlap = PassAssistState(), fullOverlap = PassAssistState()
        try a.step(state: &noOverlap, command: command(0,1,1), observation: o)
        try a.step(state: &fullOverlap, command: command(0,1,1), observation: o, overlap: 1)
        try require(noOverlap.boost == 0 && fullOverlap.boost > 0, "overlap not passed through filtered gas")
        print("PASS \(count) stock pass control ticks across \(seen.count) scenarios (exact empty latch)")
        print("PASS unsupported mode/malformed input rejections and atomic state")
        print("Maximum native/JS absolute differences:", diffs.maxAbs.sorted { $0.key < $1.key })
    }
}
