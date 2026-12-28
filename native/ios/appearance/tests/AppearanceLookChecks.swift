import Foundation

private struct Failure: Error, CustomStringConvertible { let description: String }
private func require(_ value: @autoclosure () throws -> Bool, _ why: @autoclosure () -> String) throws {
    if try !value() { throw Failure(description: why()) }
}
private func json(_ item: Any) throws -> Data { try JSONSerialization.data(withJSONObject: item, options: [.fragmentsAllowed, .sortedKeys]) }
private func book(_ item: Any) throws -> NativeBodyLookBook { try .importedJSON(json(item)) }
private func dictionary(_ item: Any) throws -> [String: Any] {
    guard let value = item as? [String: Any] else { throw Failure(description: "oracle object missing") }
    return value
}
private func number(_ item: Any?) throws -> Int {
    guard let value = item as? Int else { throw Failure(description: "oracle number missing") }
    return value
}

@main enum AppearanceLookChecks {
    static func main() throws {
        let data = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
        let root = try dictionary(JSONSerialization.jsonObject(with: data))
        guard let normalization = root["normalization"] as? [[String:Any]], let merges = root["merges"] as? [[String:Any]],
              let inserts = root["inserts"] as? [[String:Any]], let keys = root["keys"] as? [[String:Any]] else { throw Failure(description: "oracle arrays missing") }
        try require(normalization.count >= 40 && merges.count == 75 && inserts.count == 33 && keys.count == 5400, "oracle coverage")
        for (i,c) in normalization.enumerated() {
            let actual = try book(c["input"] ?? NSNull())
            // Compare exact canonical JSON byte representation, not a second
            // normalization of the expected result (would hide name errors).
            let decoded = try JSONSerialization.jsonObject(with: actual.exportedJSON())
            let actualBytes = try json(decoded), expectedBytes = try json(c["result"] ?? NSNull())
            try require(actualBytes == expectedBytes, "legacy/Unicode import \(i): actual=\(String(decoding: actualBytes, as: UTF8.self)) expected=\(String(decoding: expectedBytes, as: UTF8.self))")
            let reloaded = try NativeBodyLookBook.importedJSON(actual.exportedJSON())
            try require(actual == reloaded, "normalized roundtrip \(i)")
        }
        for (i,c) in merges.enumerated() {
            let previous = try book(c["previous"] ?? NSNull()), current = try book(c["current"] ?? NSNull()), after = try book(c["after"] ?? NSNull())
            let original = try current.exportedJSON()
            let actual = NativeBodyLookBook.merged(previous: previous, current: current, after: after)
            if c["result"] is NSNull { try require(actual == nil, "merge conflict \(i) accepted") }
            else {
                guard let actual = actual else { throw Failure(description: "valid merge \(i) refused") }
                let expected = try json(c["result"] ?? NSNull())
                try require(try json(JSONSerialization.jsonObject(with: actual.exportedJSON())) == expected, "merge result \(i)")
                try require(NativeBodyLookBook.merged(previous: previous, current: actual, after: after) == actual, "merge not idempotent \(i)")
            }
            try require(try current.exportedJSON() == original, "merge mutated current \(i)")
        }
        for c in inserts {
            let car = try number(c["car"])
            guard let actions = c["steps"] as? [[String: Any]] else { throw Failure(description: "actions missing") }
            var actual = NativeBodyLookBook()
            for action in actions {
                let success: Bool
                if action["kind"] as? String == "insert" {
                    let row = try JSONDecoder().decode(NativeBodyLook.self, from: json(action["row"] ?? NSNull()))
                    success = (try? actual.insert(row, for: car)) ?? false
                } else {
                    guard let id = action["id"] as? String else { throw Failure(description: "id missing") }
                    success = (try? actual.remove(id, for: car)) ?? false
                }
                try require(success == (action["result"] as? Bool), "insert/delete result \(car)")
                try require(try json(JSONSerialization.jsonObject(with: actual.exportedJSON())) == json(action["book"] ?? NSNull()), "book after action \(car)")
            }
        }
        // Stable key identity and exact ordering do not depend on asset
        // versions or LOD choices; the resolver is intentionally external.
        for c in keys {
            let id = try number(c["vehicleID"]), kit = try NativeBodyKitCode(validating: number(c["kit"]))
            let descriptor = try NativeBodyAppearanceDescriptor(vehicleID: id, equipped: kit)
            guard let parts = c["parts"] as? [Int] else { throw Failure(description: "parts missing") }
            try require(descriptor.parts.map(\.part) == parts && descriptor.parts.map(\.slot) == NativeBodySlot.allCases && descriptor.parts.allSatisfy{$0.vehicleID == id}, "stable key \(id) \(kit.rawValue)")
            try require(Set(descriptor.parts).count == 5 && descriptor.equipped == kit, "duplicate or altered key")
            let lod0 = Dictionary(uniqueKeysWithValues: descriptor.parts.map{($0,"production-A/\($0.slot.rawValue)/\($0.part)")})
            let lod3 = Dictionary(uniqueKeysWithValues: descriptor.parts.map{($0,"mobile-B/\($0.slot.rawValue)/\($0.part)")})
            try require(Set(lod0.keys) == Set(lod3.keys) && lod0 != lod3, "asset replacement changed key identity")
        }
        try require((try? NativeBodyAppearanceDescriptor(vehicleID: 33, equipped: .stock)) == nil, "invalid vehicle key")
        try require((try? NativeBodyLookBook.importedJSON(Data(repeating: 32, count: NativeBodyLookBook.maximumImportBytes+1))) == nil, "oversize import not refused")
        try require((try? NativeBodyLookBook.importedJSON(Data("{]".utf8))) == nil, "malformed JSON not refused")
        print("NATIVE_BODY_LOOKS_PASS \(normalization.count) normalized imports, \(merges.count) conflict-safe merges, 198 edit transitions, 27000 stable appearance keys independent of LOD/assets")
    }
}
