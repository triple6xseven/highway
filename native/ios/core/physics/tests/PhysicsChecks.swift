import Foundation

// Host-only native parity executable; never include this @main in the app.
@main
enum PhysicsChecks {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }

    struct Vectors: Decodable {
        let schemaVersion: Int
        let sourceRevision, ruleset: String
        let coverage: [String: Int]
        let scenarios: [Scenario]
        let curveSamples: [CurveSample]
        let clockOps: [ClockOp]
    }

    struct Scenario: Decodable {
        let vehicleID: Int
        let vehicleName, handling: String
        let initial: PassDrivetrainState
        let steps: [Step]
    }

    struct Step: Decodable {
        let input: PassDrivetrainInput
        let expected: PassDrivetrainState
    }

    struct CurveSample: Decodable {
        let vehicleID: Int
        let rpm, expected: Double
    }

    struct ClockOp: Decodable {
        let seconds: Double?
        let special: String?
        let reset: Bool?
        let expected: Int?
        let ticks, interruptions: Int
        let remainder: Double
    }

    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws {
        if !yes() { throw Failure(why) }
    }

    // Web V8 and native libm can differ in the last few floating bits.
    // No tolerance is applied to modes, gears, clock tick/interruption
    // counts or rejection decisions. Absolute near-zero tolerance is 1e-8;
    // relative tolerance is 2e-12 (about 2e-8 at 10,000 N*m).
    struct Errors {
        var maxAbs: [String: Double] = [:]
        mutating func check(_ actual: Double, _ expected: Double,
                            _ channel: String, _ whereAt: String) throws {
            let error = abs(actual - expected)
            let limit = max(1e-8, abs(expected) * 2e-12)
            guard actual.isFinite, expected.isFinite, error <= limit else {
                throw Failure("\(whereAt) \(channel): got \(actual), JS \(expected), delta \(error), limit \(limit)")
            }
            maxAbs[channel] = max(maxAbs[channel] ?? 0, error)
        }

        mutating func state(_ actual: PassDrivetrainState, _ expected: PassDrivetrainState,
                            _ whereAt: String) throws {
            try require(actual.gear == expected.gear,
                        "\(whereAt) gear: got \(actual.gear), JS \(expected.gear)")
            try check(actual.rpm, expected.rpm, "rpm", whereAt)
            try check(actual.shift, expected.shift, "shift", whereAt)
            try check(actual.turbo, expected.turbo, "turbo", whereAt)
            try check(actual.torque, expected.torque, "torque", whereAt)
            try check(actual.axleTorque, expected.axleTorque, "axleTorque", whereAt)
            try check(actual.overrun, expected.overrun, "overrun", whereAt)
        }
    }

    static func mode(_ handling: String = "sport", _ ruleset: String = StockPassMode.supportedRuleset,
                     scope: String = "standalone-pass", stock: Bool = true,
                     reverse: Bool = false, burn: Double = 0, extra: Double = 0,
                     overdrive: Double = 0) throws -> StockPassMode {
        try StockPassMode(handling: handling, ruleset: ruleset, scope: scope, stock: stock,
                          reverse: reverse, burn: burn, extraSoloNitro: extra, overdrive: overdrive)
    }

    static func reject(_ reason: PassDrivetrainError, _ label: String,
                       _ run: () throws -> Void) throws {
        do { try run() }
        catch let error as PassDrivetrainError {
            try require(error == reason, "\(label) wrong rejection: \(error)")
            return
        }
        throw Failure("Expected rejection: " + label)
    }

    static func stateBits(_ s: PassDrivetrainState) -> [UInt64] {
        [s.rpm.bitPattern, UInt64(bitPattern: Int64(s.gear)), s.shift.bitPattern,
         s.turbo.bitPattern, s.torque.bitPattern, s.axleTorque.bitPattern, s.overrun.bitPattern]
    }

    static func main() throws {
        try require(CommandLine.arguments.count == 2, "usage: physics-checks oracle.json")
        let path = URL(fileURLWithPath: CommandLine.arguments[1])
        let byteCount = try path.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        try require(byteCount > 0 && byteCount <= 10_000_000, "oracle byte bound")
        let v = try JSONDecoder().decode(Vectors.self, from: Data(contentsOf: path))
        try require(v.schemaVersion == 1 && v.sourceRevision == StockPassData.sourceRevision &&
                    v.ruleset == StockPassMode.supportedRuleset, "oracle revision mismatch")
        try require(v.scenarios.count == StockPassData.profiles.count * PassHandling.allCases.count &&
                    StockPassData.profiles.count == 33, "missing fleet or handling")
        try require(v.coverage.count == 7 && v.coverage.values.allSatisfy({ $0 > 0 }), "missing positive coverage")

        var errors = Errors(), stepCount = 0, observed = Set<String>()
        for scenario in v.scenarios {
            let key = "\(scenario.vehicleID)/\(scenario.handling)"
            try require(observed.insert(key).inserted, "duplicate scenario " + key)
            let drive = try PassDrivetrain(vehicleID: scenario.vehicleID, mode: mode(scenario.handling, v.ruleset))
            try require(drive.vehicleName == scenario.vehicleName, "stock registry identity")
            var state = scenario.initial
            for (i, step) in scenario.steps.enumerated() {
                try drive.step(state: &state, input: step.input)
                try errors.state(state, step.expected, "\(key) tick \(i)")
                stepCount += 1
            }
        }
        try require(stepCount == 20_790, "oracle tick count")
        for sample in v.curveSamples {
            try require(StockPassData.profiles.indices.contains(sample.vehicleID), "curve identity")
            let curve = StockPassData.profiles[sample.vehicleID].curve
            let actual = PassDrivetrain.torqueFraction(curve, rpm: sample.rpm)
            try errors.check(actual, sample.expected, "torqueFraction", "vehicle \(sample.vehicleID) at \(sample.rpm)")
        }
        try require(v.curveSamples.count == 487, "curve coverage")

        var clock = TickClock()
        for (i, op) in v.clockOps.enumerated() {
            if op.reset == true {
                clock.reset()
            } else {
                let seconds: Double
                switch op.special {
                case .some("infinity"): seconds = .infinity
                case .some("negativeInfinity"): seconds = -.infinity
                case .some("nan"): seconds = .nan
                case nil:
                    guard let n = op.seconds else { throw Failure("clock missing interval") }
                    seconds = n
                default: throw Failure("unsupported clock fixture")
                }
                guard let expected = op.expected else { throw Failure("clock missing due count") }
                let due = clock.add(seconds)
                try require(due == expected, "clock due count \(i)")
            }
            try require(clock.ticks == op.ticks && clock.interruptions == op.interruptions,
                        "clock counts \(i)")
            try require(abs(clock.remainder - op.remainder) <= 1e-12, "clock remainder drift \(i)")
            try errors.check(clock.remainder, op.remainder, "remainder", "clock \(i)")
        }
        try require(v.clockOps.count == 1_401, "clock operation coverage")

        for handling in ["classic", "adrenaline", "downhill", "personal", "SPORT", ""] {
            try reject(.unsupportedMode, handling) { _ = try mode(handling) }
        }
        try reject(.unsupportedMode, "historical version") { _ = try mode("sport", "3.1.1.1.2.1.2") }
        try reject(.unsupportedMode, "future suffix") { _ = try mode("sport", v.ruleset + "-extra") }
        try reject(.unsupportedMode, "city") { _ = try mode(scope: "city") }
        try reject(.unsupportedMode, "connected City pass") { _ = try mode(scope: "city-pass") }
        try reject(.unsupportedMode, "tuned garage") { _ = try mode(stock: false) }
        try reject(.unsupportedMode, "reverse") { _ = try mode(reverse: true) }
        try reject(.unsupportedMode, "burnout") { _ = try mode(burn: 0.01) }
        try reject(.unsupportedMode, "extra nitro") { _ = try mode(extra: 0.01) }
        try reject(.unsupportedMode, "overdrive") { _ = try mode(overdrive: 0.01) }
        try reject(.unsupportedMode, "nonfinite flag") { _ = try mode(extra: .nan) }

        let supported = try mode()
        for id in [-1, StockPassData.profiles.count, Int.max] {
            try reject(.unknownStockVehicle, "vehicle \(id)") { _ = try PassDrivetrain(vehicleID: id, mode: supported) }
        }
        let drive = try PassDrivetrain(vehicleID: 1, mode: supported)
        let input = PassDrivetrainInput(boost: 1, nitro: 0, longitudinal: 2,
                                        frontWheel: 2, rearWheel: 4, airborne: false)
        let badStates: [(String, (inout PassDrivetrainState) -> Void)] = [
            ("gear zero", { $0.gear = 0 }), ("gear overflow", { $0.gear = 7 }),
            ("negative rpm", { $0.rpm = -1 }), ("rpm over redline", { $0.rpm = 30_000 }),
            ("rpm NaN", { $0.rpm = .nan }), ("negative shift", { $0.shift = -1 }),
            ("unbounded shift", { $0.shift = 1 }), ("turbo >1", { $0.turbo = 1.01 }),
            ("torque inf", { $0.torque = .infinity }), ("negative overrun", { $0.overrun = -1 })
        ]
        for (label, edit) in badStates {
            var state = PassDrivetrainState(); edit(&state)
            let before = stateBits(state)
            try reject(.invalidState, label) { try drive.step(state: &state, input: input) }
            try require(stateBits(state) == before, "invalid state changed: " + label)
        }
        let badInputs = [
            PassDrivetrainInput(boost: .nan, nitro: 0, longitudinal: 2, frontWheel: 2, rearWheel: 4, airborne: false),
            PassDrivetrainInput(boost: 1.01, nitro: 0, longitudinal: 2, frontWheel: 2, rearWheel: 4, airborne: false),
            PassDrivetrainInput(boost: 1, nitro: -0.01, longitudinal: 2, frontWheel: 2, rearWheel: 4, airborne: false),
            PassDrivetrainInput(boost: 1, nitro: 0, longitudinal: .infinity, frontWheel: 2, rearWheel: 4, airborne: false),
            PassDrivetrainInput(boost: 1, nitro: 0, longitudinal: 2, frontWheel: .nan, rearWheel: 4, airborne: false),
            PassDrivetrainInput(boost: 1, nitro: 0, longitudinal: 2, frontWheel: 2, rearWheel: 501, airborne: false)
        ]
        var state = PassDrivetrainState()
        try drive.step(state: &state, input: input)
        let before = state
        for bad in badInputs {
            try reject(.invalidInput, "invalid pedal/velocity") { try drive.step(state: &state, input: bad) }
            try require(state == before, "invalid input changed state")
        }
        for dt in [0.0, -0.01, 1.0/60, 0.5, Double.nan, Double.infinity] {
            try reject(.invalidInput, "invalid fixed step") { try drive.step(state: &state, input: input, dt: dt) }
            try require(state == before, "invalid dt changed state")
        }
        print("PASS \(stepCount) component ticks, \(v.curveSamples.count) curve points, \(v.clockOps.count) clock operations")
        print("PASS unsupported mode and invalid state/input rejections (no mutation)")
        print("Maximum absolute native/JS differences:", errors.maxAbs.sorted { $0.key < $1.key })
    }
}
