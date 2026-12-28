import Foundation

/// Host-only oracle executable. Never include @main or oracle JSON in iOS app.
@main
enum TireChecks {
    struct Failure: Error, CustomStringConvertible { let description: String; init(_ text: String) { description = text } }
    struct Vectors: Decodable {
        let schemaVersion: Int
        let sourceRevision, ruleset: String
        let coverage: [String: Int]
        let scenarios: [Scenario]
    }
    struct Scenario: Decodable {
        let vehicleID: Int
        let vehicleName, handling: String
        let initial: PassTireState
        let steps: [Step]
    }
    struct Step: Decodable {
        let input: PassTireInput
        let expected: PassTireState
        let expectedForces: PassTireForces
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
    static func reject(_ reason: PassTireError, _ label: String, _ body: () throws -> Void) throws {
        do { try body() } catch let error as PassTireError {
            try require(error == reason, "wrong tire rejection: \(label) \(error)")
            return
        }
        throw Failure("accepted invalid data: " + label)
    }
    static func stateBits(_ state: PassTireState) -> [UInt64] {
        [state.front.wheel, state.front.flex, state.front.slide,
         state.rear.wheel, state.rear.flex, state.rear.slide].map(\.bitPattern)
    }
    /// Allow libm/V8 roundoff only in numbers. Explicit zero contact and
    /// tiny nonzero slip signs are separately required; no deadband hidden
    /// by the numeric comparison. State is carried across every sequence.
    struct Errors {
        var maxAbs: [String: Double] = [:]
        mutating func check(_ actual: Double, _ expected: Double, _ field: String, _ label: String) throws {
            let delta = abs(actual - expected)
            let tolerance = max(1e-8, abs(expected) * 2e-12)
            guard actual.isFinite, expected.isFinite, delta <= tolerance else {
                throw Failure("\(label) \(field): Swift \(actual), JS \(expected), delta \(delta), limit \(tolerance)")
            }
            maxAbs[field] = max(maxAbs[field] ?? 0, delta)
        }
        mutating func axle(_ memory: PassAxleMemory, _ wantMemory: PassAxleMemory,
                           _ force: PassAxleForces, _ want: PassAxleForces,
                           _ label: String) throws {
            try check(memory.wheel, wantMemory.wheel, "wheel", label)
            try check(memory.flex, wantMemory.flex, "flex", label)
            try check(memory.slide, wantMemory.slide, "scrub", label)
            try check(force.fx, want.fx, "forceX", label)
            try check(force.fy, want.fy, "forceY", label)
            try check(force.limit, want.limit, "limit", label)
            try check(force.slip, want.slip, "slip", label)
            try check(force.longSlip, want.longSlip, "longSlip", label)
            if want.slip == 0 {
                try require(force.slip == 0 && force.fy == 0 && memory.flex == 0, "zero slip must release flex: \(label)")
            } else if abs(want.slip) < 1e-9 {
                try require(force.slip * want.slip > 0 && force.fy * want.fy > 0, "tiny slip lost to deadband: \(label)")
            }
            if want.limit == 0 {
                try require(force.fx == 0 && force.fy == 0 && force.limit == 0, "unloaded patch supplied force: \(label)")
            }
            if wantMemory.flex == 0 { try require(memory.flex == 0, "expected flex release: \(label)") }
        }
    }
    static func main() throws {
        try require(CommandLine.arguments.count == 2, "usage: tire-checks oracle.json")
        let path = URL(fileURLWithPath: CommandLine.arguments[1])
        let byteCount = try path.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        try require(byteCount > 0 && byteCount <= 15_000_000, "oracle byte bound")
        let v = try JSONDecoder().decode(Vectors.self, from: Data(contentsOf: path))
        try require(v.schemaVersion == 1 && v.sourceRevision == StockPassTireData.sourceRevision &&
                    v.ruleset == StockPassTireData.ruleset && v.ruleset == StockPassMode.supportedRuleset, "oracle source identity")
        try require(v.scenarios.count == 99 && StockPassTireData.profiles.count == 33, "fleet coverage")
        let coverage = ["awd", "rwd", "driftPack", "zxc", "powered", "braking", "handbrake", "transfer", "steering", "zeroSlip", "tinySlip", "flexReversal", "scrubAttack", "scrubRelease", "airborne", "airborneWheelChange", "wheelLock", "zeroLoadGround", "oneAxleUnloaded", "zeroGrip", "proDifferences"]
        try require(Set(v.coverage.keys) == Set(coverage) && v.coverage.values.allSatisfy({ $0 > 0 }), "missing oracle coverage")
        var errors = Errors(), observed = Set<String>(), ticks = 0
        var actualAirborne = 0, actualLock = 0, actualTiny = 0
        for scenario in v.scenarios {
            let key = "\(scenario.vehicleID)/\(scenario.handling)"
            try require(observed.insert(key).inserted, "duplicate scenario \(key)")
            let solver = try PassTires(vehicleID: scenario.vehicleID, mode: mode(scenario.handling, ruleset: v.ruleset))
            try require(solver.vehicleName == scenario.vehicleName && scenario.steps.count == 117, "registry / sequence coverage")
            var state = scenario.initial
            for (i, step) in scenario.steps.enumerated() {
                let before = state
                let actual = try solver.step(state: &state, input: step.input)
                let label = "\(key) tick \(i)"
                try errors.axle(state.front, step.expected.front, actual.front, step.expectedForces.front, label + " front")
                try errors.axle(state.rear, step.expected.rear, actual.rear, step.expectedForces.rear, label + " rear")
                try errors.check(actual.ax, step.expectedForces.ax, "ax", label)
                try errors.check(actual.ay, step.expectedForces.ay, "ay", label)
                try errors.check(actual.yawMoment, step.expectedForces.yawMoment, "yawMoment", label)
                if step.input.airborne {
                    try require(actual.ax == 0 && actual.ay == 0 && actual.yawMoment == 0,
                                "airborne tyre force: \(label)")
                    actualAirborne += 1
                }
                for (prior, next) in [(before.front, state.front), (before.rear, state.rear)] {
                    if prior.wheel != 0 && next.wheel == 0 && (step.input.brake > 0 || step.input.handbrake > 0) { actualLock += 1 }
                }
                for force in [actual.front, actual.rear] {
                    if abs(force.slip) > 0 && abs(force.slip) < 1e-9 { actualTiny += 1 }
                }
                ticks += 1
            }
        }
        try require(ticks == 11_583 && actualAirborne * 2 == v.coverage["airborne", default: 0], "tire tick/flight coverage")
        try require(actualLock > 0 && actualTiny == v.coverage["tinySlip", default: 0], "lock/tiny slip coverage")

        for name in ["classic", "adrenaline", "downhill", "SPORT", ""] {
            try rejectMode(name) { _ = try mode(name) }
        }
        try rejectMode("legacy") { _ = try mode(ruleset: "3.1.1.1.2.1.2") }
        try rejectMode("future") { _ = try mode(ruleset: v.ruleset + "-new") }
        try rejectMode("city") { _ = try mode(scope: "city") }
        try rejectMode("connected pass") { _ = try mode(scope: "city-pass") }
        try rejectMode("tuned") { _ = try mode(stock: false) }
        try rejectMode("reverse") { _ = try mode(reverse: true) }
        try rejectMode("burn") { _ = try mode(burn: 0.1) }
        try rejectMode("extra nitro") { _ = try mode(extra: 0.1) }
        try rejectMode("overdrive") { _ = try mode(overdrive: 0.1) }
        for id in [-1, 33, Int.max] {
            try reject(.unknownStockVehicle, "registry \(id)") { _ = try PassTires(vehicleID: id, mode: mode()) }
        }
        let solver = try PassTires(vehicleID: 31, mode: mode())
        try require(solver.vehicleName == "ZXC mobile", "primary model identity")
        let profile = StockPassTireData.profiles[31]
        let baseInput = PassTireInput(longitudinal: 10, lateral: 2, yawRate: 0.2, wheelAngle: 0.1,
            frontLoad: 9.81 * profile.mass * profile.frontWeight,
            rearLoad: 9.81 * profile.mass * (1 - profile.frontWeight), transfer: 0, axleTorque: 950,
            overrun: 0, boost: 1, brake: 0, handbrake: 0, steer: 0.3, grip: 1, airborne: false)
        var state = PassTireState(front: PassAxleMemory(wheel: 9, flex: 0.1, slide: 0.4),
                                  rear: PassAxleMemory(wheel: 15, flex: -0.2, slide: 0.5))
        _ = try solver.step(state: &state, input: baseInput)
        func invalidInput(_ label: String, _ mutate: (inout PassTireInput) -> Void) throws {
            var input = baseInput
            mutate(&input)
            let before = stateBits(state)
            try reject(.invalidInput, label) { _ = try solver.step(state: &state, input: input) }
            try require(stateBits(state) == before, "invalid input mutated state: \(label)")
        }
        try invalidInput("NaN speed") { $0.longitudinal = .nan }
        try invalidInput("infinite yaw") { $0.yawRate = .infinity }
        try invalidInput("negative load") { $0.frontLoad = -1 }
        try invalidInput("excess load") { $0.rearLoad = 1e6 }
        try invalidInput("excess transfer") { $0.transfer = $0.frontLoad + $0.rearLoad }
        try invalidInput("airborne load") { $0.airborne = true }
        try invalidInput("invalid pedal") { $0.handbrake = 1.1 }
        try invalidInput("invalid steer") { $0.steer = -1.1 }
        try invalidInput("negative grip") { $0.grip = -0.1 }
        try invalidInput("negative torque") { $0.axleTorque = -1 }
        try invalidInput("infinite wheel angle") { $0.wheelAngle = .infinity }
        let before = stateBits(state)
        try reject(.invalidInput, "variable step") { _ = try solver.step(state: &state, input: baseInput, dt: 1/60) }
        try require(stateBits(state) == before, "variable step mutated state")
        // Force a validly typed input whose resulting rear wheel exceeds the
        // admitted state domain, after a front contact would have executed.
        var excessive = baseInput
        excessive.airborne = true; excessive.frontLoad = 0; excessive.rearLoad = 0
        excessive.axleTorque = 1e8
        try reject(.invalidState, "output domain") { _ = try solver.step(state: &state, input: excessive) }
        try require(stateBits(state) == before, "partial axle commit after invalid second axle")
        var invalid = state
        invalid.rear.flex = .nan
        let invalidBits = stateBits(invalid)
        try reject(.invalidState, "NaN memory") { _ = try solver.step(state: &invalid, input: baseInput) }
        try require(stateBits(invalid) == invalidBits, "invalid memory mutated")
        print("PASS \(ticks) stock tire ticks / \(ticks * 2) axle results / \(actualAirborne) airborne ticks / \(actualLock) wheel locks / \(actualTiny) tiny-slip samples")
        print("Max absolute errors: \(errors.maxAbs.sorted { $0.key < $1.key })")
    }
}
