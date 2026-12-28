import Foundation

/// Independent restricted lab gate. Never replaces the all-mode strict
/// RideChecks gate, and never enables app/render/input/runtime activation.
@main
enum ZxcSportLabChecks {
    struct Failure: Error, CustomStringConvertible { let description: String; init(_ text: String) { description = text } }
    struct Vectors: Decodable {
        let schemaVersion: Int
        let sourceRevision, ruleset: String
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
        try require(CommandLine.arguments.count == 2, "usage: zxc-sport-lab-checks oracle.json")
        let path = URL(fileURLWithPath: CommandLine.arguments[1])
        let byteCount = try path.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        try require(byteCount > 0 && byteCount <= 40_000_000, "oracle size")
        let v = try JSONDecoder().decode(Vectors.self, from: Data(contentsOf: path))
        try require(v.schemaVersion == 1 && v.sourceRevision == GroundedPassConfiguration.sourceRevision &&
                    v.ruleset == GroundedPassConfiguration.ruleset && v.scenarios.count == 9, "original full oracle identity")
        let traces = v.scenarios.filter { $0.vehicleID == GroundedZxcSportLab.vehicleID && $0.handling == GroundedZxcSportLab.handling }
        try require(traces.count == 3 && Set(traces.map(\.kind)) == Set(["rail-scrapes","reverse-stop","takeoff-stop"]),
                    "restricted lab requires ALL three original ZXC Sport source traces")
        var comparison = Comparison(), commands = 0, waits = 0, active = 0, contacts = 0, hits = 0, cooldown = 0
        var reverseBlocked = 0, takeoffBlocked = 0
        for trace in traces {
            var lab = try GroundedZxcSportLab()
            try require(lab.vehicleName == trace.vehicleName && lab.snapshot.ground.vehicleID == 31 &&
                        lab.snapshot.ground.handling == "sport", "lab identity")
            try comparison.all(lab.snapshot, trace.initial, "\(trace.kind) initial")
            var stopped = false, scenarioHits = 0
            for (i,test) in trace.steps.enumerated() {
                let before = lab.snapshot, label = "ZXC/Sport/\(trace.kind) command \(i)"
                try require(!stopped, "unexpected attempt after terminal")
                let actual = lab.step(test.command)
                if actual.disposition == .unsupportedComponent { throw Failure("\(label) inner component refused: \(actual.component ?? "unknown")") }
                try comparison.all(actual, test.receipt, label + " receipt")
                try comparison.all(lab.snapshot, test.expected, label + " state")
                try require(!actual.scoringAvailable && lab.snapshot.ground.vehicleID == 31 && lab.snapshot.ground.handling == "sport",
                            "restricted lab lost identity or scoring exclusion")
                switch actual.disposition {
                case .waiting:
                    waits += 1
                    try require(lab.snapshot == before && lab.stopReceipt == nil, "waiting changed snapshot")
                case .advanced:
                    active += 1
                    guard let rail = actual.rail, let witness = actual.preRail else { throw Failure("missing original rail witness") }
                    try require(witness.input.fromX == before.ground.motion.x, "previous position witness")
                    if rail.touched { contacts += 1; try require(lab.snapshot.history.railGap == 0 && lab.snapshot.history.cooldown == 0.62, "contact history") }
                    if rail.newHit { hits += 1; scenarioHits += 1 }
                    if rail.touched && !rail.newHit { cooldown += 1 }
                    try require(lab.snapshot.history.ticks == before.history.ticks + 1 && lab.stopReceipt == nil,
                                "active tick ownership")
                case .unsupportedReverse, .unsupportedTakeoff:
                    stopped = true
                    if actual.disposition == .unsupportedReverse { reverseBlocked += 1; try require(actual.reverse?.wouldReverse == true, "reverse witness") }
                    else { takeoffBlocked += 1; try require(actual.takeoff?.wouldLiftOff == true, "takeoff witness") }
                    try require(lab.snapshot == before && lab.stopReceipt == actual, "partial blocked tick committed")
                    let retry = lab.step(.init(steer: 0, throttle: 1, brake: 0, handbrake: 0, nitro: false))
                    try require(retry == actual && lab.snapshot == before, "latched stop bypassed")
                case .invalidCommand, .unsupportedComponent:
                    throw Failure("unsupported qualified source trace \(label)")
                }
                commands += 1
            }
            if trace.kind == "rail-scrapes" { try require(!stopped && scenarioHits == 3 && lab.snapshot.history.ticks == 960, "incomplete grounded rail trace") }
            else { try require(stopped, "missing actual source branch refusal") }
        }
        try require(commands == 1798 && waits == 9 && active == 1787 && contacts == 123 && hits == 3 && cooldown == 120 &&
                    reverseBlocked == 1 && takeoffBlocked == 1, "restricted original source coverage")
        var invalid = try GroundedZxcSportLab()
        let before = invalid.snapshot
        let refused = invalid.step(.init(steer: .nan, throttle: 1, brake: 0, handbrake: 0, nitro: false))
        try require(refused.disposition == .invalidCommand && invalid.snapshot == before && invalid.stopReceipt == refused, "invalid command committed")
        let retry = invalid.step(.init(steer: 0, throttle: 1, brake: 0, handbrake: 0, nitro: false))
        try require(retry == refused && invalid.snapshot == before, "invalid command latch bypass")
        var invalidTick = try GroundedZxcSportLab()
        let invalidBefore = invalidTick.snapshot
        let invalidResult = invalidTick.step(.init(steer: 0, throttle: 1, brake: 0, handbrake: 0, nitro: false),dt:1/60)
        try require(invalidResult.disposition == .invalidCommand && invalidTick.snapshot == invalidBefore, "variable step committed")
        print("PASS RESTRICTED ZXC MOBILE SPORT LAB ONLY: \(commands) commands, \(active) grounded cumulative ticks, \(contacts) rail contacts / \(hits) counted hits, \(reverseBlocked) reverse + \(takeoffBlocked) takeoff stops")
        print("\(comparison.leaves) numeric leaves compared; max absolute delta \(comparison.maxAbsolute), field \(comparison.worst)")
        print("No global, other-profile, Pro, flight or gameplay/renderer activation claim.")
    }
}
