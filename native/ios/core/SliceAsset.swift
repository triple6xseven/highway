import Foundation

/// A snapshot exported from the existing game. Loading a slice never starts
/// simulation, opens a socket or grants authority to a presentation frame.
struct SliceAsset: Decodable {
    let schemaVersion: Int
    let sourceRevision: String
    let route: SliceRoute
    let vehicle: SliceVehicle
    let frames: [DriveFrame]

    static let maximumFileBytes = 16 * 1024 * 1024
    static let maximumFrames = 120_001

    private enum CodingKeys: String, CodingKey {
        case schemaVersion, sourceRevision, route, vehicle, frames
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        schemaVersion = try c.decode(Int.self, forKey: .schemaVersion)
        guard schemaVersion == 1 else { throw SliceError.invalid("Unsupported schema version.") }
        sourceRevision = try c.decode(String.self, forKey: .sourceRevision)
        guard sourceRevision.utf8.count == 40,
              sourceRevision.utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) })
        else { throw SliceError.invalid("Missing full source revision.") }
        route = try c.decode(SliceRoute.self, forKey: .route)
        vehicle = try c.decode(SliceVehicle.self, forKey: .vehicle)
        guard vehicle.id >= 0, vehicle.id <= 65_535, validName(vehicle.name),
              within(vehicle.mass, 1...100_000), within(vehicle.track, 0.1...20),
              within(vehicle.wheelbase, 0.1...50) else {
            throw SliceError.invalid("Invalid vehicle identity or dimensions.")
        }
        frames = try readArray(c, key: .frames, limit: Self.maximumFrames)
        guard frames.count >= 2, frames[0].t == 0 else {
            throw SliceError.invalid("Playback needs at least two frames starting at time zero.")
        }
        var previous = -Double.infinity
        for frame in frames {
            guard within(frame.t, 0...3_600), frame.t > previous,
                  within(frame.s, -32...(route.length + 32)),
                  withinWorld(frame.x), withinWorld(frame.y), withinWorld(frame.z),
                  within(frame.yaw, -10_000...10_000), within(frame.speed, -500...500)
            else { throw SliceError.invalid("Invalid frame position, time, speed or yaw.") }
            previous = frame.t
        }
    }

    // ZXC mobile is the owner's primary native vehicle. Kaido remains the
    // immutable control fixture; do not silently substitute it on failure.
    static let primaryVehicleID = 31

    static func resourceName(for vehicleID: Int) -> String? {
        switch vehicleID {
        case 1: return "Slice"
        case 31: return "ZxcSlice"
        default: return nil
        }
    }

    static func load(vehicleID: Int = primaryVehicleID) throws -> SliceAsset {
        guard let name = resourceName(for: vehicleID),
              let url = Bundle.main.url(forResource: name, withExtension: "json") else {
            throw SliceError.invalid("The selected bundled reference is missing.")
        }
        let asset = try load(from: url)
        guard asset.vehicle.id == vehicleID else {
            throw SliceError.invalid("Bundled reference vehicle identity mismatch.")
        }
        return asset
    }

    /// The file-size checks bound allocations for a malformed build artifact.
    /// This entry point only reads local files; there is no remote fallback.
    static func load(from url: URL) throws -> SliceAsset {
        guard url.isFileURL,
              let n = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize,
              n > 0, n <= maximumFileBytes else {
            throw SliceError.invalid("Slice is not a bounded local file.")
        }
        return try decode(data: Data(contentsOf: url, options: .mappedIfSafe))
    }

    static func decode(data: Data) throws -> SliceAsset {
        guard !data.isEmpty, data.count <= maximumFileBytes else {
            throw SliceError.invalid("Slice payload exceeds the permitted size.")
        }
        return try JSONDecoder().decode(SliceAsset.self, from: data)
    }
}

struct SliceRoute: Decodable {
    let id: String
    let name: String
    let index: Int
    let layout: Int
    let direction: Int
    let length: Double
    let halfWidth: Double
    let samples: [RouteSample]

    static let maximumSamples = 65_536

    private enum CodingKeys: String, CodingKey {
        case id, name, index, layout, direction, length, halfWidth, samples
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        name = try c.decode(String.self, forKey: .name)
        index = try c.decode(Int.self, forKey: .index)
        layout = try c.decode(Int.self, forKey: .layout)
        direction = try c.decode(Int.self, forKey: .direction)
        length = try c.decode(Double.self, forKey: .length)
        halfWidth = try c.decode(Double.self, forKey: .halfWidth)
        guard !id.isEmpty, id.utf8.count <= 64,
              id.utf8.allSatisfy({ (97...122).contains($0) || (48...57).contains($0) || $0 == 45 }),
              validName(name), (0...65_535).contains(index), (1...65_535).contains(layout),
              direction == 1 || direction == -1, within(length, 1...500_000),
              within(halfWidth, 0.1...256) else {
            throw SliceError.invalid("Invalid route metadata.")
        }
        samples = try readArray(c, key: .samples, limit: Self.maximumSamples)
        guard samples.count >= 2, samples[0].s == 0,
              abs(samples[samples.count - 1].s - length) <= 0.000_001 else {
            throw SliceError.invalid("Route samples do not cover the authored station range.")
        }
        var previous = -Double.infinity
        for sample in samples {
            guard within(sample.s, 0...(length + 0.000_001)), sample.s > previous,
                  withinWorld(sample.x), withinWorld(sample.y), withinWorld(sample.z),
                  within(sample.heading, -10_000...10_000), within(sample.bank, -1.55...1.55)
            else { throw SliceError.invalid("Invalid route position, station, heading or bank.") }
            previous = sample.s
        }
    }
}

struct SliceVehicle: Decodable {
    let id: Int
    let name: String
    let wheelbase: Double
    let track: Double
    let mass: Double
}

struct RouteSample: Decodable, Equatable {
    let s, x, y, z, heading, bank: Double
}

struct DriveFrame: Decodable, Equatable {
    let t, s, x, y, z, yaw, speed: Double
}

enum SliceError: LocalizedError {
    case invalid(String)
    var errorDescription: String? {
        switch self { case .invalid(let message): return message }
    }
}

private func validName(_ s: String) -> Bool {
    !s.isEmpty && s.utf8.count <= 128 &&
        !s.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty &&
        !s.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) })
}

private func within(_ x: Double, _ range: ClosedRange<Double>) -> Bool {
    x.isFinite && range.contains(x)
}

private func withinWorld(_ x: Double) -> Bool { within(x, -10_000_000...10_000_000) }

/// Reject excessive counts before decoding members or reserving output space.
private func readArray<Element: Decodable, Key: CodingKey>(
    _ c: KeyedDecodingContainer<Key>, key: Key, limit: Int
) throws -> [Element] {
    var a = try c.nestedUnkeyedContainer(forKey: key)
    if let n = a.count, n > limit { throw SliceError.invalid("Too many slice records.") }
    var out: [Element] = []
    if let n = a.count { out.reserveCapacity(n) }
    while !a.isAtEnd {
        guard out.count < limit else { throw SliceError.invalid("Too many slice records.") }
        out.append(try a.decode(Element.self))
    }
    return out
}
