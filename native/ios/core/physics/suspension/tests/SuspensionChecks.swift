import Foundation

// Host-only parity executable. Do not compile this entry point into the app.
@main
enum SuspensionChecks {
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
        let vehicleName, handling, label: String
        let initial: PassSuspensionState
        let steps: [Step]
    }
    struct GradeInput: Decodable { let grade: Double }
    enum Operation {
        case load(PassAxleLoadInput)
        case suspend(PassAttitudeInput)
        case lift(GradeInput)
        case flight(PassFlightRotationInput)
        case touchdown(PassTouchdownInput)
    }
    struct Step: Decodable {
        let action: Operation
        let expected: PassSuspensionState
        let loss: Double?
        enum CodingKeys: String, CodingKey { case kind, input, expected, loss }
        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            switch try c.decode(String.self, forKey: .kind) {
            case "load": action = .load(try c.decode(PassAxleLoadInput.self, forKey: .input))
            case "suspend": action = .suspend(try c.decode(PassAttitudeInput.self, forKey: .input))
            case "lift": action = .lift(try c.decode(GradeInput.self, forKey: .input))
            case "flight": action = .flight(try c.decode(PassFlightRotationInput.self, forKey: .input))
            case "touchdown": action = .touchdown(try c.decode(PassTouchdownInput.self, forKey: .input))
            default: throw Failure("Unknown operation")
            }
            expected = try c.decode(PassSuspensionState.self, forKey: .expected)
            loss = try c.decodeIfPresent(Double.self, forKey: .loss)
        }
    }

    static let channels: [(String, KeyPath<PassSuspensionState, Double>)] = [
        ("roll", \.roll), ("rollRate", \.rollRate), ("pitch", \.pitch), ("pitchRate", \.pitchRate),
        ("tumbleRoll", \.tumbleRoll), ("tumblePitch", \.tumblePitch), ("airPitch", \.airPitch),
        ("deflection", \.deflection), ("heaveRate", \.heaveRate), ("touchSpeed", \.touchSpeed),
        ("airTime", \.airTime), ("flightAngle", \.flightAngle), ("flightRate", \.flightRate),
        ("bankRate", \.bankRate), ("endRate", \.endRate), ("wheelImpulse", \.wheelImpulse),
        ("preLanding", \.preLanding), ("landing", \.landing), ("gradeForce", \.gradeForce),
        ("support", \.support), ("frontLoad", \.frontLoad), ("rearLoad", \.rearLoad), ("transfer", \.transfer)
    ]

    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws {
        if !yes() { throw Failure(why) }
    }
    static func mode(_ handling: String = "sport") throws -> StockPassMode {
        try StockPassMode(handling: handling, ruleset: StockPassMode.supportedRuleset, scope: "standalone-pass", stock: true)
    }
    static func bits(_ state: PassSuspensionState) -> [UInt64] {
        channels.map { state[keyPath: $0.1].bitPattern }
    }
    static func reject(_ reason: PassSuspensionError, _ operation: () throws -> Void) throws {
        do { try operation() }
        catch let error as PassSuspensionError {
            try require(error == reason, "Wrong rejection: \(error)")
            return
        }
        throw Failure("Expected rejection: \(reason)")
    }

    // Differences from native libm/V8 are permitted, not tuning drift.
    // 1e-8 absolute near zero; 2e-12 relative in physical units.
    struct Errors {
        var maxAbs: [String: Double] = [:]
        mutating func check(_ actual: Double, _ expected: Double, _ name: String, _ path: String) throws {
            let error = abs(actual - expected)
            let limit = max(1e-8, abs(expected) * 2e-12)
            guard actual.isFinite, expected.isFinite, error <= limit else {
                throw Failure("\(path) \(name): got \(actual), JS \(expected), delta \(error) > \(limit)")
            }
            maxAbs[name] = max(maxAbs[name] ?? 0, error)
        }
        mutating func state(_ actual: PassSuspensionState, _ expected: PassSuspensionState, _ path: String) throws {
            for (name, key) in SuspensionChecks.channels {
                try check(actual[keyPath: key], expected[keyPath: key], name, path)
            }
        }
    }

    static func main() throws {
        try require(CommandLine.arguments.count == 2, "usage: suspension-checks oracle.json")
        let path = URL(fileURLWithPath: CommandLine.arguments[1])
        let byteCount = try path.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        try require(byteCount > 0 && byteCount <= 15_000_000, "oracle byte bound")
        let v = try JSONDecoder().decode(Vectors.self, from: Data(contentsOf: path))
        try require(v.schemaVersion == 1 && v.sourceRevision == PassSuspensionData.sourceRevision &&
                    v.ruleset == PassSuspensionData.ruleset, "oracle revision mismatch")
        try require(PassSuspensionData.profiles.count == 33 &&
                    v.scenarios.count == 270 && v.coverage.count == 20 &&
                    v.coverage.values.allSatisfy { $0 > 0 }, "incomplete oracle")

        var seen = Set<String>(), fleetModes = Set<String>(), errors = Errors(), operations = 0
        for scenario in v.scenarios {
            let run = try PassSuspension(vehicleID: scenario.vehicleID, mode: mode(scenario.handling))
            try require(run.vehicleName == scenario.vehicleName, "stock registry mismatch")
            let key = "\(scenario.vehicleID)/\(scenario.handling)/\(scenario.label)"
            try require(seen.insert(key).inserted, "duplicate scenario " + key)
            fleetModes.insert("\(scenario.vehicleID)/\(scenario.handling)")
            var state = scenario.initial
            for (i, step) in scenario.steps.enumerated() {
                let position = "\(key)#\(i)"
                switch step.action {
                case let .load(input):
                    try run.loadAxles(state: &state, input: input)
                    if input.airborne {
                        try require(state.gradeForce == 0 && state.support == 0 &&
                                    state.frontLoad == 0 && state.rearLoad == 0 && state.transfer == 0, position + " flying support")
                    }
                case let .suspend(input):
                    try run.suspend(state: &state, input: input)
                case let .lift(input):
                    try run.liftOff(state: &state, grade: input.grade)
                    try require(state.pitchRate == 0 && state.rollRate == 0 && state.wheelImpulse == 0, position + " launch rate transfer")
                case let .flight(input):
                    try run.airborneRotation(state: &state, input: input)
                case let .touchdown(input):
                    let loss = try run.touchdown(state: &state, input: input)
                    guard let expected = step.loss else { throw Failure(position + " missing loss") }
                    try errors.check(loss, expected, "touchdownLoss", position)
                    try require(loss >= 0 && loss <= 0.13, position + " loss bound")
                }
                try errors.state(state, step.expected, position)
                try require(state.deflection >= -0.131 && state.deflection <= 0.081 &&
                            state.support >= 0 && state.support <= 3 &&
                            state.frontLoad >= 0 && state.rearLoad >= 0, position + " physical bounds")
                operations += 1
            }
        }
        try require(fleetModes.count == 99 && operations == 7203 && errors.maxAbs.count == 24, "coverage changed")
        try negativeChecks()
        print("Native suspension parity: \(v.scenarios.count) scenarios, \(operations) operations, \(errors.maxAbs.count) channels; max absolute differences \(errors.maxAbs)")
    }

    static func negativeChecks() throws {
        let good = try mode()
        try reject(.unknownStockVehicle) { _ = try PassSuspension(vehicleID: -1, mode: good) }
        try reject(.unknownStockVehicle) { _ = try PassSuspension(vehicleID: 33, mode: good) }
        // Scope is explicitly the validated shared mode, never a UI string.
        for handle in ["classic", "adrenaline", "personal", ""] {
            do {
                _ = try mode(handle)
                throw Failure("accepted unsupported handling " + handle)
            } catch PassDrivetrainError.unsupportedMode {}
        }
        let run = try PassSuspension(vehicleID: 31, mode: good)
        var s = PassSuspensionState()
        let flat = PassAxleLoadInput(speed: 23, airV: 0, ax: 0, ay: 0,
                                    airborne: false, road: PassSuspensionRoad(slope: 0, vertical: 0))
        try run.loadAxles(state: &s, input: flat)
        let baseline = bits(s)
        try reject(.invalidInput) { try run.loadAxles(state: &s, input: flat, dt: 1.0 / 60) }
        try require(bits(s) == baseline, "wrong tick mutated state")
        let badDeck = PassAxleLoadInput(speed: 20, airV: 0, ax: 0, ay: 0, airborne: false,
            road: PassSuspensionRoad(slope: 0, vertical: 0,
                                     deck: PassDeckForces(grade: 0, gravity: -.infinity, attraction: 1, normalAccel: 0)))
        try reject(.invalidInput) { try run.loadAxles(state: &s, input: badDeck) }
        try require(bits(s) == baseline, "invalid deck mutated state")
        try reject(.invalidInput) { try run.suspend(state: &s, input: PassAttitudeInput(ax: .nan, ay: 0, bodyContact: false)) }
        try require(bits(s) == baseline, "NaN acceleration mutated state")
        try reject(.invalidInput) { try run.liftOff(state: &s, grade: 9) }
        try reject(.invalidInput) { try run.airborneRotation(state: &s, input: PassFlightRotationInput(speed: -1, airV: 0, grade: 0)) }
        try reject(.invalidInput) { _ = try run.touchdown(state: &s, input: PassTouchdownInput(closing: .nan, pitchError: 0, slip: 0)) }
        try require(bits(s) == baseline, "bad flight input mutated state")
        s.heaveRate = .nan
        let invalid = bits(s)
        try reject(.invalidState) { try run.loadAxles(state: &s, input: flat) }
        try require(bits(s) == invalid, "invalid checkpoint changed")
        s = PassSuspensionState(); s.tumbleRoll = 4
        let badAngle = bits(s)
        try reject(.invalidState) { try run.suspend(state: &s, input: PassAttitudeInput(ax: 0, ay: 0, bodyContact: false)) }
        try require(bits(s) == badAngle, "invalid rigid angle changed")
    }
}
