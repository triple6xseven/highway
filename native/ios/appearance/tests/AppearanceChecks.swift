import Foundation

private struct CheckFailure: Error, CustomStringConvertible { let description: String }
private func require(_ value: @autoclosure () throws -> Bool, _ why: @autoclosure () -> String) throws {
    if try !value() { throw CheckFailure(description: why()) }
}
private struct Oracle: Decodable {
    let source: String, vehicleCount: Int, accepted: [Int], cases: [KitCase], inputs: [InputCase], stock: [StockCase]
}
private struct KitCase: Decodable { let raw: Int, parts: [Int], signature: Int, fits: [Int] }
private struct InputCase: Decodable { let raw, normalized: Int; let parts, fits: [Int] }
private struct StockCase: Decodable { let raw, car, other: Int; let transitions: [StockTransition] }
private struct StockTransition: Decodable { let kind: String; let kit: Int?; let changed: Bool; let state: [Int] }

@main enum AppearanceChecks {
    static func main() throws {
        guard CommandLine.arguments.count == 2 else { throw CheckFailure(description: "expected oracle JSON") }
        let oracle = try JSONDecoder().decode(Oracle.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
        try require(oracle.source == "e903161bb5eac7ffd39669eca4eea086f7ddf944" && oracle.vehicleCount == NativeBodyGarage.vehicleCount, "wrong source or vehicle count")
        try require(oracle.accepted.count == 5400 && oracle.cases.count == 5400 && oracle.stock.count == 5400, "oracle coverage")
        let canonical = Set(oracle.accepted)
        try require(canonical.count == 5400, "duplicate canonical code")
        for raw in 0..<0x100000 {
            let expected = canonical.contains(raw)
            try require(NativeBodyKitCode.isCanonical(raw) == expected, "canonical boundary \(raw)")
            try require(NativeBodyKitCode.normalized(raw).rawValue == (expected ? raw : 0), "legacy normalized \(raw)")
        }
        let choices = Array(-1...6)
        for entry in oracle.cases {
            let kit = try NativeBodyKitCode(validating: entry.raw)
            try require(NativeBodySlot.allCases.map { kit.part(at: $0) } == entry.parts, "parts \(entry.raw)")
            try require(kit.signatureKit().rawValue == entry.signature, "signature \(entry.raw)")
            var results: [Int] = []
            for slot in NativeBodySlot.allCases {
                for part in choices { results.append(kit.fitting(part, at: slot).rawValue) }
            }
            try require(results == entry.fits, "fit values \(entry.raw)")
            let encoded = try JSONEncoder().encode(kit)
            let decoded = try JSONDecoder().decode(NativeBodyKitCode.self, from: encoded)
            try require(decoded == kit, "typed codec \(entry.raw)")
        }
        let rawSlots = Array(-1...5)
        for entry in oracle.inputs {
            try require(NativeBodyKitCode.normalized(entry.raw).rawValue == entry.normalized, "bad input \(entry.raw)")
            try require(rawSlots.map { NativeBodyKitCode.partAt(raw: entry.raw, slot: $0) } == entry.parts, "invalid parts")
            let fits = rawSlots.flatMap { slot in choices.map { NativeBodyKitCode.fitPart(raw: entry.raw, slot: slot, part: $0).rawValue } }
            try require(fits == entry.fits, "bad raw fitting")
            if entry.raw != entry.normalized {
                try require((try? NativeBodyKitCode(validating: entry.raw)) == nil, "typed invalid code accepted")
            }
        }
        for invalid in ["null", "true", "\"4096\"", "1.5", "-1", "524352", "1048576", "{}", "[]"] {
            try require((try? JSONDecoder().decode(NativeBodyKitCode.self, from: Data(invalid.utf8))) == nil, "malformed JSON accepted \(invalid)")
        }
        let otherKit = try NativeBodyKitCode(validating: 3)
        for entry in oracle.stock {
            let kit = try NativeBodyKitCode(validating: entry.raw)
            var garage = try NativeBodyGarage(states: [entry.car: .init(equipped: kit), entry.other: .init(equipped: otherKit)])
            for transition in entry.transitions {
                let changed: Bool
                switch transition.kind {
                case "toggle": changed = try garage.toggleStock(for: entry.car)
                case "equip":
                    guard let next = transition.kit else { throw CheckFailure(description: "oracle kit missing") }
                    changed = try garage.equip(NativeBodyKitCode(validating: next), for: entry.car)
                default: throw CheckFailure(description: "unknown oracle transition")
                }
                let state = try garage.state(for: entry.car)
                try require(changed == transition.changed && [state.equipped.rawValue, state.spare.rawValue] == transition.state, "stock/undo \(entry.raw) \(transition.kind)")
                try require(try garage.equippedKit(for: entry.car) == state.equipped, "ride accessor leaked spare")
                try require(try garage.equippedKit(for: entry.other) == otherKit, "other car changed")
                if state.isStock { try require(garage.localStates[entry.car] == nil, "empty state materialized") }
            }
        }
        var empty = NativeBodyGarage()
        let before = empty
        try require(try !empty.toggleStock(for: 0) && empty == before && empty.localStates.isEmpty, "fresh Stock should be no-op")
        for invalid in [-1, 33, Int.max] {
            try require((try? empty.toggleStock(for: invalid)) == nil, "invalid vehicle mutation")
            try require((try? empty.equip(otherKit, for: invalid)) == nil && empty == before, "invalid car equip")
        }
        var selected = NativeBodyGarage()
        _ = try selected.fit(5, at: .front, for: 31)
        let selectedCode = try selected.equippedKit(for: 31)
        _ = try selected.toggleStock(for: 31)
        try require(try !selected.fit(0, at: .front, for: 31), "no-op blank part abandoned spare")
        try require(try selected.state(for: 31).spare == selectedCode, "spare lost")
        _ = try selected.toggleStock(for: 31)
        try require(try selected.equippedKit(for: 31) == selectedCode, "typed restore failed")
        print("NATIVE_APPEARANCE_PASS 1048576 raw boundaries, 5400 canonical codes, 216000 fit transitions, 37800 Stock/undo transitions, typed Codable and car isolation")
    }
}
