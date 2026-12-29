import Foundation

/// Original src/nitro-looks.js IDs. No geometry, vehicle setup or fuel ownership.
enum NativeNitroEffect: String, CaseIterable {
    case stock, bubbles, butterflies, hearts, stars
    var label: String { rawValue.capitalized }
    var shaderShape: Int {
        switch self { case .stock: return 0; case .bubbles: return 1
        case .butterflies: return 2; case .hearts: return 3; case .stars: return 4 }
    }
}

enum NativeNitroError: Error, Equatable {
    case invalidVehicle, invalidColor, invalidEffect, invalidRecord, conflict, closed, stale, exhausted
}

struct NativeNitroLook: Equatable {
    struct Chip { let label: String; let color: UInt32? }
    static let palette = [
        Chip(label: "Stock", color: nil), Chip(label: "Ice", color: 0x7ef7ff),
        Chip(label: "Azure", color: 0x4ea7ff), Chip(label: "Violet", color: 0xa278ff),
        Chip(label: "Rose", color: 0xff70bc), Chip(label: "Amber", color: 0xffb559),
        Chip(label: "Jade", color: 0x64ffb7), Chip(label: "Pearl", color: 0xf3eeff)
    ]
    let color: UInt32?
    let effect: NativeNitroEffect
    static let stock = NativeNitroLook(validated: nil, effect: .stock)
    private init(validated: UInt32?, effect: NativeNitroEffect) { self.color = validated; self.effect = effect }
    init(color: UInt32?, effect: NativeNitroEffect) throws {
        guard color.map({ $0 <= 0xffffff }) ?? true else { throw NativeNitroError.invalidColor }
        self.init(validated: color, effect: effect)
    }
    static func parseHex(_ input: String) throws -> UInt32 {
        // Original HTML color picker always submitted #rrggbb. Accept ASCII only.
        let bytes = input.utf8
        guard bytes.count == 7, bytes.first == 35,
              bytes.dropFirst().allSatisfy({ (48...57).contains($0) || (65...70).contains($0) || (97...102).contains($0) }),
              let value = UInt32(input.dropFirst(), radix: 16) else { throw NativeNitroError.invalidColor }
        return value
    }
    var summary: String {
        guard let c = color else { return effect.label }
        let name = Self.palette.first(where: { $0.color == c })?.label ?? String(format: "#%06X", c)
        return effect.label + " · " + name
    }
}

/// Prepared on edit/vehicle change only. Uses the same qualified Three.js sRGB
/// table as body finish. A stock shape (0) with a tint is a valid original look.
struct NativeNitroPrepared: Equatable {
    let tint: SIMD3<Float>?
    let shape: Int
    init(_ look: NativeNitroLook) throws {
        shape = look.effect.shaderShape
        if let c = look.color {
            let rgba = try NativeVehicleFinish.linear(c)
            tint = .init(rgba.x, rgba.y, rgba.z)
        } else { tint = nil }
    }
}

struct NativeNitroParameters: Equatable {
    let tint: SIMD3<Float>?
    let shape, emberInstances: Int

    /// Consume *existing* stage decisions (tech/firing/embers.visible). Inactive
    /// ember count is zero *drawn*, independent of retained source instanceCount.
    /// No RGB conversion, buffers, writes, heap collections or GPU calls per frame.
    static func resolve(_ prepared: NativeNitroPrepared, tech: Bool, firing: Bool,
                        embersVisible: Bool, eco: Bool) -> Self {
        let custom = tech && firing
        let visible = firing && embersVisible
        let shape = custom && visible ? prepared.shape : 0
        return .init(tint: custom ? prepared.tint : nil, shape: shape,
                     emberInstances: !visible ? 0 : shape != 0 ? (eco ? 6 : 12)
                     : tech ? (eco ? 8 : 24) : (eco ? 20 : 48))
    }
}

/// Exactly the original explicit garage audition’s visual boost envelope, not
/// engine audio, neutral crank simulation, physical nitro or an emission timer.
struct NativeNitroBurst {
    static let duration = 1.05
    private(set) var remaining: Double = 0
    mutating func play() { remaining = Self.duration }
    mutating func stop() { remaining = 0 }
    mutating func step(_ dt: Double) -> Double {
        guard remaining > 0 else { return 0 }
        guard dt.isFinite, dt >= 0 else { stop(); return 0 }
        remaining = max(0, remaining - dt)
        return 0.86 * min(1, (Self.duration - remaining) / 0.12, remaining / 0.21)
    }
}
