import Foundation

/// Host-only cumulative practice physics and actual source outer seam gate.
@main
enum RideChecks {
    struct Failure: Error, CustomStringConvertible { let description: String; init(_ text: String) { description = text } }
    struct Vectors: Decodable {
        let schemaVersion: Int
        let sourceRevision, ruleset: String
        let coverage: [String: Int]
        let scenarios: [Scenario]
    }
    struct Scenario: Decodable {
        let vehicleID: Int
        let vehicleName, handling, kind: String
        let initial: GroundedRideSnapshot
        let steps: [Step]
    }
    struct Step: Decodable {
        let command: PassAssistCommand
        let expected: GroundedRideSnapshot
        let receipt: GroundedRideReceipt
    }
    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws { if !yes() { throw Failure(why) } }
    static func config(_ handling: String = "sport", practice: Bool = true,
                       resolved: Bool = true) throws -> GroundedPassConfiguration {
        try .init(handling: handling, ruleset: GroundedPassConfiguration.ruleset,
                  scope: "standalone-pass", stock: true, practice: practice, resolvedRailHistory: resolved)
    }
    static func rejectScope(_ label: String, _ body: () throws -> Void) throws {
        do { try body() } catch let error as GroundedRideError {
            try require(error == .unsupportedMode, "wrong scope refusal: \(label)"); return
        }
        throw Failure("accepted unsupported ride: \(label)")
    }
    /// Recursively compare every typed value, including exact enum/counter/
    /// boolean/optional-presence decisions. Same cumulative tolerance as the
    /// inner session parity gate, not a loose final-pose comparison.
    struct Comparison {
        var leaves = 0, maxAbsolute = 0.0, worst = ""
        mutating func all(_ actual: Any, _ expected: Any, _ whereAt: String) throws {
            try require(Swift.type(of: actual) == Swift.type(of: expected), "\(whereAt) type mismatch")
            if let a = actual as? GroundedRideDisposition, let e = expected as? GroundedRideDisposition {
                try require(a == e, "\(whereAt) disposition \(a) vs \(e)")
                return
            }
            if Swift.type(of: actual) == Double.self, let a = actual as? Double, let e = expected as? Double {
                let delta = abs(a - e), limit = max(1e-7, abs(e) * 2e-10)
                guard a.isFinite, e.isFinite, delta <= limit else {
                    throw Failure("\(whereAt): Swift \(a), JS \(e), delta \(delta), limit \(limit)")
                }
                leaves += 1
                if delta > maxAbsolute { maxAbsolute = delta; worst = whereAt }
                return
            }
            if Swift.type(of: actual) == Bool.self, let a = actual as? Bool, let e = expected as? Bool {
                try require(a == e, "\(whereAt) bool \(a) vs \(e)"); return
            }
            if Swift.type(of: actual) == Int.self, let a = actual as? Int, let e = expected as? Int {
                try require(a == e, "\(whereAt) int \(a) vs \(e)"); return
            }
            if Swift.type(of: actual) == String.self, let a = actual as? String, let e = expected as? String {
                try require(a == e, "\(whereAt) identity \(a) vs \(e)"); return
            }
            let a = Mirror(reflecting: actual), e = Mirror(reflecting: expected)
            if a.displayStyle == .optional || e.displayStyle == .optional {
                try require(a.displayStyle == e.displayStyle && a.children.count == e.children.count,
                            "\(whereAt) optional presence mismatch")
                if let x = a.children.first, let y = e.children.first { try all(x.value, y.value, whereAt + ".some") }
                return
            }
            try require(a.displayStyle == .struct && e.displayStyle == .struct && a.children.count == e.children.count,
                        "\(whereAt) unsupported state leaf")
            for (x,y) in zip(a.children,e.children) {
                try require(x.label == y.label && x.label != nil, "\(whereAt) field mismatch")
                try all(x.value, y.value, whereAt + "." + x.label!)
            }
        }
    }
    static func main() throws {
        try require(CommandLine.arguments.count == 2, "usage: ride-checks oracle.json")
        let path = URL(fileURLWithPath: CommandLine.arguments[1])
        let byteCount = try path.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        try require(byteCount > 0 && byteCount <= 40_000_000, "oracle size")
        let v = try JSONDecoder().decode(Vectors.self, from: Data(contentsOf: path))
        try require(v.schemaVersion == 1 && v.sourceRevision == GroundedPassConfiguration.sourceRevision &&
                    v.ruleset == GroundedPassConfiguration.ruleset, "oracle source identity")
        try require(v.scenarios.count == 9, "scenario count")
        let keys = ["waiting","active","contacts","newHits","cooldownContact","left","right","postHitContinuation","sourceAwardChanged",
                    "reverseBlocked","takeoffBlocked","braking","positiveSteer","negativeSteer","recovering","sourceTwinTicks"]
        try require(Set(v.coverage.keys) == Set(keys) && v.coverage.values.allSatisfy({ $0 > 0 }), "oracle coverage")
        var comparison = Comparison(), commands = 0, waiting = 0, active = 0, contacts = 0, hits = 0, cooldown = 0
        var reverseBlocked = 0, takeoffBlocked = 0, continuation = 0, observed = Set<String>()
        for scenario in v.scenarios {
            let label = "\(scenario.vehicleID)/\(scenario.handling)/\(scenario.kind)"
            try require(observed.insert(label).inserted, "duplicate scenario \(label)")
            var ride = try GroundedCanyonRide(vehicleID: scenario.vehicleID, configuration: config(scenario.handling))
            try require(ride.vehicleName == scenario.vehicleName, "vehicle registry \(label)")
            try comparison.all(ride.snapshot, scenario.initial, label + " initial")
            var stopped = false, scenarioHits = 0
            for (n,test) in scenario.steps.enumerated() {
                try require(!stopped, "source fixture attempts post-stop tick")
                let before = ride.snapshot
                let actual = ride.step(test.command)
                let at = "\(label) command \(n)"
                if actual.disposition == .unsupportedComponent { throw Failure("\(at) inner component refused: \(actual.component ?? "unknown")") }
                try comparison.all(actual, test.receipt, at + " receipt")
                try comparison.all(ride.snapshot, test.expected, at + " state")
                try require(!actual.scoringAvailable, "mechanical adapter produced scoring authority")
                switch actual.disposition {
                case .waiting:
                    waiting += 1
                    try require(ride.snapshot == before && ride.stopReceipt == nil, "waiting advanced state \(at)")
                case .advanced:
                    active += 1
                    if before.history.hits > 0 { continuation += 1 }
                    guard let rail = actual.rail, let witness = actual.preRail else { throw Failure("missing contact receipt \(at)") }
                    try require(witness.input.fromX == before.ground.motion.x, "previous position witness \(at)")
                    if rail.touched { contacts += 1 }
                    if rail.newHit { hits += 1; scenarioHits += 1 }
                    if rail.touched && !rail.newHit { cooldown += 1 }
                    try require(ride.snapshot.history.ticks == before.history.ticks + 1 && ride.stopReceipt == nil,
                                "tick not committed exactly once \(at)")
                    try require(ride.snapshot.ground.motion.s >= before.ground.motion.s, "unexpected signed reverse \(at)")
                    // A current rail contact is resolved before the next
                    // tick. Neither gas lock nor previous axle/wheel state
                    // is reset to zero to accommodate this event.
                    if rail.touched { try require(ride.snapshot.history.railGap == 0 && ride.snapshot.history.cooldown == 0.62, "contact history \(at)") }
                case .unsupportedReverse, .unsupportedTakeoff:
                    stopped = true
                    if actual.disposition == .unsupportedReverse { reverseBlocked += 1; try require(actual.reverse?.wouldReverse == true, "reverse witness \(at)") }
                    else { takeoffBlocked += 1; try require(actual.takeoff?.wouldLiftOff == true, "takeoff witness \(at)") }
                    try require(ride.snapshot == before && ride.stopReceipt == actual, "blocked candidate committed \(at)")
                    // Even a new otherwise admissible command cannot skip
                    // the unsupported attempted tick. Explicit new ride needed.
                    let retry = ride.step(.init(steer: 0, throttle: 1, brake: 0, handbrake: 0, nitro: false))
                    try require(retry == actual && ride.snapshot == before, "latched stop bypassed \(at)")
                case .invalidCommand, .unsupportedComponent:
                    throw Failure("unexpected rejection during qualified original trace \(at): \(actual.component ?? "")")
                }
                commands += 1
            }
            if scenario.kind == "rail-scrapes" {
                try require(!stopped && scenarioHits >= 2 && ride.snapshot.history.ticks == 960,
                            "incomplete grounded rail trace \(label)")
            } else { try require(stopped, "unsupported source branch was not refused \(label)") }
        }
        try require(commands == 7_005 && waiting == 27 && active == 6_975 && contacts == 992 && hits == 14 &&
                    cooldown == 978 && reverseBlocked == 2 && takeoffBlocked == 1 && continuation == 4_205,
                    "expected actual original coverage not reproduced")
        try require(waiting == v.coverage["waiting",default:0] && active == v.coverage["active",default:0] &&
                    contacts == v.coverage["contacts",default:0] && hits == v.coverage["newHits",default:0] &&
                    cooldown == v.coverage["cooldownContact",default:0], "oracle count drift")
        try rejectScope("attack") { _ = try GroundedCanyonRide(vehicleID: 31, configuration: config(), event: "attack") }
        try rejectScope("slide") { _ = try GroundedCanyonRide(vehicleID: 31, configuration: config(), event: "slide") }
        try rejectScope("online") { _ = try GroundedCanyonRide(vehicleID: 31, configuration: config(), online: true) }
        try rejectScope("wet") { _ = try GroundedCanyonRide(vehicleID: 31, configuration: config(), forecast: "rain") }
        try rejectScope("non-practice config") { _ = try GroundedCanyonRide(vehicleID: 31, configuration: config(practice: false)) }
        try rejectScope("resolved rail not authorized") { _ = try GroundedCanyonRide(vehicleID: 31, configuration: config(resolved: false)) }
        for command in [PassAssistCommand(steer: .nan, throttle: 1, brake: 0, handbrake: 0, nitro: false),
                        .init(steer: 0, throttle: 1.1, brake: 0, handbrake: 0, nitro: false),
                        .init(steer: 0, throttle: 0, brake: -0.1, handbrake: 0, nitro: false)] {
            var ride = try GroundedCanyonRide(vehicleID: 31, configuration: config())
            let before = ride.snapshot
            let stopped = ride.step(command)
            try require(stopped.disposition == .invalidCommand && ride.snapshot == before && ride.stopReceipt == stopped,
                        "invalid command advanced candidate")
            let retry = ride.step(.init(steer: 0, throttle: 1, brake: 0, handbrake: 0, nitro: false))
            try require(retry == stopped && ride.snapshot == before, "invalid command latch bypass")
        }
        var badStep = try GroundedCanyonRide(vehicleID: 31, configuration: config())
        let before = badStep.snapshot
        let failure = badStep.step(.init(steer: 0, throttle: 1, brake: 0, handbrake: 0, nitro: false), dt: 1/60)
        try require(failure.disposition == .invalidCommand && badStep.snapshot == before, "variable step accepted")
        print("PASS \(commands) commands, \(active) grounded cumulative ticks, \(contacts) rail contacts / \(hits) counted hits / \(continuation) following a hit, \(reverseBlocked) reverse and \(takeoffBlocked) takeoff stops")
        print("\(comparison.leaves) numeric leaves compared; max absolute delta \(comparison.maxAbsolute), field \(comparison.worst)")
    }
}
