import Foundation
import CoreFoundation

@main
enum TuningChecks {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }

    struct Vectors: Decodable {
        let schemaVersion: Int
        let sourceRevision, ruleset: String
        let coverage: [String: Int]
        let valid: [Valid]
        let invalid: [Invalid]
        let transitions: [Transition]
    }
    struct Valid: Decodable {
        let vehicleID: Int
        let input, normalized: String?
        let setup: String
    }
    struct Invalid: Decodable {
        let vehicleID: Int
        let input: String
    }
    struct Transition: Decodable {
        let vehicleID: Int
        let initial: String
        let steps: [Mutation]
    }
    struct Mutation: Decodable {
        let kind, key: String
        let stringValue: String?
        let intValue: Int?
        let normalized, setup: String
    }

    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws {
        if !yes() { throw Failure(why) }
    }

    struct Comparison {
        var numbers = 0
        var maxAbs: [String: Double] = [:]
        mutating func check<T: Encodable>(_ native: T, _ expectedJSON: String, _ path: String) throws {
            let actual = try JSONSerialization.jsonObject(with: JSONEncoder().encode(native), options: [.fragmentsAllowed])
            let expected = try JSONSerialization.jsonObject(with: Data(expectedJSON.utf8), options: [.fragmentsAllowed])
            try compare(actual, expected, path)
        }

        // Compare JSON structure including exact optional field presence;
        // merely decoding expected into the same Swift type would hide
        // unknown/missing fields or false vs absent metadata.
        mutating func compare(_ actual: Any, _ expected: Any, _ path: String) throws {
            if let a = actual as? [String: Any], let e = expected as? [String: Any] {
                try require(Set(a.keys) == Set(e.keys), "\(path) keys: native \(a.keys.sorted()), JS \(e.keys.sorted())")
                for key in e.keys.sorted() { try compare(a[key]!, e[key]!, path + "." + key) }
                return
            }
            if let a = actual as? [Any], let e = expected as? [Any] {
                try require(a.count == e.count, "\(path) array length")
                for (i, pair) in zip(a, e).enumerated() { try compare(pair.0, pair.1, path + "[\(i)]") }
                return
            }
            if let a = actual as? String, let e = expected as? String {
                try require(a == e, "\(path) string: native \(a), JS \(e)")
                return
            }
            if let a = actual as? NSNumber, let e = expected as? NSNumber {
                let ab = CFGetTypeID(a) == CFBooleanGetTypeID()
                let eb = CFGetTypeID(e) == CFBooleanGetTypeID()
                try require(ab == eb, "\(path) number/bool mismatch")
                if ab { try require(a.boolValue == e.boolValue, "\(path) boolean"); return }
                let x = a.doubleValue, y = e.doubleValue
                let field = path.split(separator: ".").last.map(String.init) ?? path
                // Exact integer horsepower and normalized input offsets.
                if field == "hp" || path.contains(".selection.") {
                    try require(x == y, "\(path) integer: native \(x), JS \(y)")
                } else {
                    let delta = abs(x - y), limit = max(1e-10, abs(y) * 2e-12)
                    try require(x.isFinite && y.isFinite && delta <= limit,
                                "\(path) native \(x), JS \(y), delta \(delta), limit \(limit)")
                    maxAbs[field] = max(maxAbs[field] ?? 0, delta)
                }
                numbers += 1
                return
            }
            if actual is NSNull && expected is NSNull { return }
            throw Failure("\(path) value type mismatch: \(type(of: actual)), \(type(of: expected))")
        }
    }

    static func rejects(_ label: String, _ action: () throws -> Void) throws {
        do { try action() }
        catch { return }
        throw Failure("Expected rejection: " + label)
    }

    static func parse(_ json: String, _ vehicle: Int) throws -> TuningSelection {
        try TuningSelection.decode(data: Data(json.utf8), vehicleID: vehicle)
    }

    static func main() throws {
        try require(CommandLine.arguments.count == 2, "usage: tuning-checks oracle.json")
        let path = URL(fileURLWithPath: CommandLine.arguments[1])
        let byteCount = try path.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        try require(byteCount > 0 && byteCount <= 10_000_000, "oracle byte bound")
        let v = try JSONDecoder().decode(Vectors.self, from: Data(contentsOf: path))
        try require(v.schemaVersion == 1 && v.sourceRevision == NativeTuning.sourceRevision &&
                    v.ruleset == NativeTuning.currentRuleset, "oracle reference")
        try require(v.coverage.count == 9 && v.coverage.values.allSatisfy { $0 > 0 }, "missing setup coverage")
        var cmp = Comparison(), seen = Set<Int>()
        for (i, item) in v.valid.enumerated() {
            let whereAt = "case\(i)-vehicle\(item.vehicleID)"
            seen.insert(item.vehicleID)
            let selection = try item.input.map { try parse($0, item.vehicleID) }
            if let selection = selection, let normalized = item.normalized {
                try cmp.check(selection, normalized, whereAt + ".selection")
            } else {
                try require(selection == nil && item.normalized == nil, whereAt + " normalization missing")
            }
            let setup = try NativeTuning.setup(vehicleID: item.vehicleID, tuning: selection)
            try cmp.check(setup, item.setup, whereAt + ".setup")
        }
        try require(seen == Set(0..<33) && v.valid.count == 4_095, "incomplete fleet or fixture")
        for (i, item) in v.invalid.enumerated() {
            try rejects("case\(i) invalid JS tuning vehicle \(item.vehicleID): \(item.input)") {
                _ = try parse(item.input, item.vehicleID)
            }
        }
        try require(v.invalid.count == 420, "invalid coverage")

        var mutations = 0
        for item in v.transitions {
            let id = item.vehicleID
            var selected = try parse(item.initial, id)
            for (i, step) in item.steps.enumerated() {
                let whereAt = "transition\(id)-\(i)"
                let prior = selected
                switch step.kind {
                case "preset":
                    guard let text = step.stringValue, let value = TuningPreset(rawValue: text)
                    else { throw Failure("invalid preset fixture") }
                    selected = try selected.selecting(value, vehicleID: id)
                case "custom":
                    guard let key = TuningOffset(rawValue: step.key), let value = step.intValue
                    else { throw Failure("invalid custom fixture") }
                    selected = try selected.settingCustom(key, value, vehicleID: id)
                case "stage":
                    guard let key = TuningPartSlot(rawValue: step.key), let n = step.intValue,
                          let value = TuningPartStage(rawValue: n)
                    else { throw Failure("invalid part fixture") }
                    selected = try selected.settingPart(key, value, vehicleID: id)
                case "compound":
                    guard let text = step.stringValue, let value = TuningCompound(rawValue: text)
                    else { throw Failure("invalid compound fixture") }
                    selected = try selected.settingCompound(value, vehicleID: id)
                case "dial":
                    guard let key = TuningDial(rawValue: step.key), let value = step.intValue
                    else { throw Failure("invalid dial fixture") }
                    selected = try selected.settingDial(key, value, vehicleID: id)
                default: throw Failure("invalid mutation fixture")
                }
                try cmp.check(selected, step.normalized, whereAt + ".selection")
                try cmp.check(NativeTuning.setup(vehicleID: id, tuning: selected), step.setup, whereAt + ".setup")
                // Re-evaluate the old immutable value after a change; nothing
                // mutates or replaces the generated registry for another car.
                _ = try NativeTuning.setup(vehicleID: id, tuning: prior)
                mutations += 1
            }
        }
        try require(mutations == 46, "transition coverage")
        let stock = try NativeTuning.setup(vehicleID: 31)
        let rawJSON = #"{"version":2,"preset":"zxc-raw","parts":{"engine":3},"advanced":{"gear1":5}}"#
        let rawTune = try parse(rawJSON, 31)
        let raw = try NativeTuning.setup(vehicleID: 31, tuning: rawTune)
        try require(rawTune.parts?.engine == .three && rawTune.advanced?.gear1 == 5 &&
                    raw.splitDrift == nil && raw.torque == 900 && raw.gears[0] == 2.74,
                    "Raw should park, not apply, saved hardware/dials")
        let switched = try rawTune.selecting(.street, vehicleID: 31)
        let upgraded = try NativeTuning.setup(vehicleID: 31, tuning: switched)
        try require(upgraded.splitDrift == true && upgraded.torque > stock.torque &&
                    upgraded.gears[0] > stock.gears[0], "parked loadout did not reattach")
        let stockAfter = try NativeTuning.setup(vehicleID: 31)
        try require(stockAfter == stock, "stock registry mutated")

        for id in [-1, 33, Int.max] {
            try rejects("unknown vehicle \(id)") { _ = try NativeTuning.setup(vehicleID: id) }
            try rejects("unknown tuning vehicle \(id)") { _ = try parse(#"{"version":2,"preset":"street"}"#, id) }
        }
        try rejects("old ruleset") { _ = try NativeTuning.setup(vehicleID: 31, ruleset: "3.1.1.1.2.1.2") }
        try rejects("future ruleset") { _ = try NativeTuning.setup(vehicleID: 31, ruleset: v.ruleset + "-new") }
        try rejects("wrong Raw target") { _ = try NativeTuning.setup(vehicleID: 1, tuning: rawTune) }
        try rejects("oversize JSON") { _ = try TuningSelection.decode(data: Data(count: 16_385), vehicleID: 31) }
        try rejects("broken JSON") { _ = try parse("{", 31) }
        let prior = switched
        try rejects("offset edit out of range") { _ = try prior.settingCustom(.lock, 9, vehicleID: 31) }
        try rejects("dial edit out of range") { _ = try prior.settingDial(.gear1, 6, vehicleID: 31) }
        let street = try TuningSelection()
        try rejects("non-ZXC selects Raw") { _ = try street.selecting(.zxcRaw, vehicleID: 1) }
        print("PASS \(v.valid.count) stock/modified configurations, \(v.invalid.count) rejected payloads, \(mutations) mutations")
        print("Compared \(cmp.numbers) numeric fields; maximum float deltas:", cmp.maxAbs.sorted { $0.key < $1.key })
    }
}
