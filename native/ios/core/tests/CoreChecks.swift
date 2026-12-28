import Foundation

// Host executable for macOS CI. Do NOT include this @main in the iOS app.
@main
enum CoreChecks {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }

    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws {
        if !yes() { throw Failure(why) }
    }

    static let source = "2bb35b1ea71b80acae63d5effbf8e616adc08274"

    static func sample(_ s: Double) -> [String: Any] {
        ["s": s, "x": 0.0, "y": -0.02 * s, "z": -s, "heading": 0.0, "bank": 0.0]
    }

    static func frame(_ t: Double, _ yaw: Double) -> [String: Any] {
        ["t": t, "s": t * 10, "x": t * 2, "y": 2 - t, "z": -t * 10,
         "yaw": yaw, "speed": t * 2]
    }

    static func root() -> [String: Any] {
        let route: [String: Any] = [
            "id": "canyon", "name": "Midnight Touge", "index": 0, "layout": 1,
            "direction": 1, "length": 20.0, "halfWidth": 6.4,
            "samples": [sample(0), sample(10), sample(20)]
        ]
        let vehicle: [String: Any] = ["id": 1, "name": "Kaido", "wheelbase": 2.52,
                                     "track": 1.55, "mass": 1210.0]
        let degree = Double.pi / 180
        return ["schemaVersion": 1, "sourceRevision": source, "route": route,
                "vehicle": vehicle, "frames": [frame(0, 179 * degree), frame(1, -179 * degree),
                                               frame(2, -177 * degree)]]
    }

    static func encode(_ r: [String: Any]) throws -> Data {
        try JSONSerialization.data(withJSONObject: r)
    }

    static func rejects(_ label: String, _ operation: () throws -> Void) throws {
        do { try operation() }
        catch { return }
        throw Failure("Expected rejection: " + label)
    }

    static func rejectMutation(_ label: String, _ edit: (inout [String: Any]) -> Void) throws {
        var doc = root()
        edit(&doc)
        let bytes = try encode(doc)  // Reject the slice, not the test serialization.
        try rejects(label) { _ = try SliceAsset.decode(data: bytes) }
    }

    static func changeRoute(_ doc: inout [String: Any], _ edit: (inout [String: Any]) -> Void) {
        var route = doc["route"] as! [String: Any]
        edit(&route)
        doc["route"] = route
    }

    static func changeVehicle(_ doc: inout [String: Any], _ edit: (inout [String: Any]) -> Void) {
        var vehicle = doc["vehicle"] as! [String: Any]
        edit(&vehicle)
        doc["vehicle"] = vehicle
    }

    static func main() throws {
        let bytes = try encode(root())
        let asset = try SliceAsset.decode(data: bytes)
        try require(asset.sourceRevision == source && asset.vehicle.id == 1, "identity")
        let play = Playback(asset: asset)
        try require(play.duration == 2, "duration")
        for t in [-Double.infinity, -10.0, 0.0, Double.nan] {
            try require(play.frame(at: t) == asset.frames[0], "lower bound")
        }
        for t in [2.0, 150.0, Double.infinity] {
            try require(play.frame(at: t) == asset.frames[2], "upper bound")
        }
        try require(play.frame(at: 1) == asset.frames[1], "exact middle sample")
        let midpoint = play.frame(at: 0.5)
        try require(midpoint.s == 5 && midpoint.x == 1 && midpoint.y == 1.5 &&
                    midpoint.z == -5 && midpoint.speed == 1 && midpoint.t == 0.5,
                    "unmodified SI channels")
        try require(abs(abs(midpoint.yaw) - Double.pi) < 1e-12, "shortest turning arc")
        // Exercise out-of-order lookups, both halves of the binary search,
        // and exact repeatability independent of caller render cadence.
        for n in 0..<4_096 {
            let t = Double((n * 811) % 2048) / 1024
            let a = play.frame(at: t)
            _ = play.frame(at: 2 - t)
            try require(a == play.frame(at: t), "state leaked between seeks")
            try require(abs(a.s - t * 10) < 1e-12, "linear station witness")
        }

        try rejectMutation("schema") { $0["schemaVersion"] = 2 }
        try rejectMutation("truncated hash") { $0["sourceRevision"] = "2bb35b1" }
        try rejectMutation("nonhex hash") { $0["sourceRevision"] = String(repeating: "g", count: 40) }
        try rejectMutation("missing route") { $0.removeValue(forKey: "route") }
        try rejectMutation("unsafe identifier") { doc in changeRoute(&doc) { $0["id"] = "../local" } }
        try rejectMutation("wrong direction") { doc in changeRoute(&doc) { $0["direction"] = 0 } }
        try rejectMutation("wrong type") { doc in changeRoute(&doc) { $0["length"] = "20" } }
        try rejectMutation("width") { doc in changeRoute(&doc) { $0["halfWidth"] = -1 } }
        try rejectMutation("partial route") { doc in changeRoute(&doc) { $0["samples"] = [sample(0), sample(19)] } }
        try rejectMutation("reordered stations") { doc in changeRoute(&doc) {
            $0["samples"] = [sample(0), sample(12), sample(10), sample(20)]
        } }
        try rejectMutation("duplicate station") { doc in changeRoute(&doc) {
            $0["samples"] = [sample(0), sample(0), sample(20)]
        } }
        try rejectMutation("excessive samples") { doc in changeRoute(&doc) {
            $0["samples"] = Array(repeating: NSNull(), count: SliceRoute.maximumSamples + 1)
        } }
        try rejectMutation("invalid vehicle") { doc in changeVehicle(&doc) { $0["wheelbase"] = 0 } }
        try rejectMutation("name contains control") { doc in changeVehicle(&doc) { $0["name"] = "Car\n1" } }
        try rejectMutation("missing playback") { $0["frames"] = [] }
        try rejectMutation("nonzero epoch") { $0["frames"] = [frame(1, 0), frame(2, 0)] }
        try rejectMutation("decreasing time") { $0["frames"] = [frame(0, 0), frame(2, 0), frame(1, 0)] }
        try rejectMutation("duplicate time") { $0["frames"] = [frame(0, 0), frame(0, 0)] }
        try rejectMutation("unbounded frame") { doc in
            var f = frame(1, 0); f["s"] = 9999
            doc["frames"] = [frame(0, 0), f]
        }
        try rejectMutation("nonfinite string") { doc in
            var f = frame(1, 0); f["speed"] = "NaN"
            doc["frames"] = [frame(0, 0), f]
        }
        try rejectMutation("excessive frames") {
            $0["frames"] = Array(repeating: NSNull(), count: SliceAsset.maximumFrames + 1)
        }
        try rejects("malformed JSON") { _ = try SliceAsset.decode(data: Data("{".utf8)) }
        try rejects("oversize file") {
            _ = try SliceAsset.decode(data: Data(count: SliceAsset.maximumFileBytes + 1))
        }
        try rejects("network URL") {
            _ = try SliceAsset.load(from: URL(string: "https://example.invalid/Slice.json")!)
        }

        try require(SliceAsset.primaryVehicleID == 31 &&
                    SliceAsset.resourceName(for: 31) == "ZxcSlice" &&
                    SliceAsset.resourceName(for: 1) == "Slice" &&
                    SliceAsset.resourceName(for: 0) == nil,
                    "ZXC must be primary with explicit Kaido control mapping")
        let expected = [(1, "Kaido"), (31, "ZXC mobile")]
        for (index, path) in CommandLine.arguments.dropFirst().enumerated() {
            try require(index < expected.count, "unexpected reference input")
            let real = try SliceAsset.load(from: URL(fileURLWithPath: path))
            try require(real.sourceRevision == source && real.route.id == "canyon" &&
                        real.route.index == 0 && real.vehicle.id == expected[index].0 &&
                        real.vehicle.name == expected[index].1, "wrong reference source/identity")
            try require(real.route.samples.count == 1_201 && real.route.length == 2_400,
                        "incomplete authored Midnight Touge")
            try require(Playback(asset: real).duration == 45, "incorrect reference replay duration")
            print("Validated real resource:", real.route.name, real.vehicle.name,
                  real.route.samples.count, "stations,", real.frames.count, "frames")
        }
        print("PASS native slice decoding, negative cases, repeated seeking and angle interpolation")
    }
}
