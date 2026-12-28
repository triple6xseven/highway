import Foundation

struct TuningTorquePoint: Codable, Equatable {
    let rpm, fraction: Double

    init(from decoder: Decoder) throws {
        var c = try decoder.unkeyedContainer()
        rpm = try c.decode(Double.self)
        fraction = try c.decode(Double.self)
        guard c.isAtEnd, rpm.isFinite, fraction.isFinite, rpm > 0, fraction >= 0
        else { throw NativeTuningError.invalidRegistry }
    }

    func encode(to encoder: Encoder) throws {
        var c = encoder.unkeyedContainer()
        try c.encode(rpm); try c.encode(fraction)
    }
}

/// Exact source configuration, including optional presence-sensitive fields.
/// Callers never submit this structure to the calculator. Returned values
/// are independent copies of the generated immutable source registry.
struct TuningSetup: Codable, Equatable {
    let name, description, style, drift, drive: String
    var mass, wheelbase, frontWeight, cgHeight, track, inertia: Double
    var driveFront, torque, idle, redline: Double
    let curve: [TuningTorquePoint]
    var gears: [Double]
    var finalDrive, radius, efficiency, engineBrake, turbo, shiftTime: Double
    var diff, grip, balance, brakeBias, lock, steeringRate, stiffness, damping, drag: Double
    var hp: Int
    var launchBite: Double?
    var driftPack: Bool?
    var rearDriveGrip, rackTrail: Double?
    var splitDrift: Bool?
    var compoundLong, compoundFront, compoundRear, brakeGain, proFrontFalloff: Double?
    var frontTireRate, rearTireRate: Double?
}

private struct TuningStockRegistry: Decodable {
    let profiles: [TuningSetup]
    let rawZxc: TuningSetup
    // Captured from getSetup(32, {street, engine:3}). That special base
    // already includes the exact engine-stage multiplier and horsepower.
    // Remaining setup offsets/parts are independent of torque and curve.
    let taxiRaceStage3: TuningSetup
}

/// Current calibration only, matching the original getSetup() operation
/// order. Legacy replay flags are explicitly outside this API. This is setup
/// calculation, not a new physics solver, tune approval or UI install.
enum NativeTuning {
    static let sourceRevision = TuningStockData.sourceRevision
    static let currentRuleset = TuningStockData.ruleset

    private static let registry: Result<TuningStockRegistry, Error> = Result {
        let r = try JSONDecoder().decode(TuningStockRegistry.self,
            from: Data(TuningStockData.json.utf8))
        guard r.profiles.count == 33, r.profiles[31].name == "ZXC mobile",
              r.profiles[32].name == "RAMANCHIK", r.rawZxc.name == "ZXC mobile",
              r.taxiRaceStage3.name == "RAMANCHIK",
              (r.profiles + [r.rawZxc, r.taxiRaceStage3]).allSatisfy({
                  $0.gears.count == 6 && $0.curve.count >= 2 &&
                  zip($0.curve, $0.curve.dropFirst()).allSatisfy { $0.0.rpm < $0.1.rpm }
              })
        else { throw NativeTuningError.invalidRegistry }
        return r
    }

    static func setup(vehicleID: Int, tuning: TuningSelection? = nil,
                      ruleset: String = currentRuleset) throws -> TuningSetup {
        guard ruleset == currentRuleset else { throw NativeTuningError.unsupportedRuleset }
        let r = try registry.get()
        guard r.profiles.indices.contains(vehicleID) else { throw NativeTuningError.unknownVehicle }
        let base = r.profiles[vehicleID]
        guard let tune = tuning else { return base }
        try tune.validateVehicle(vehicleID)
        // Raw deliberately retains parts/dials in the normalized choice,
        // but never applies them to this period setup.
        if tune.preset == .zxcRaw { return r.rawZxc }
        let taxiSwap = vehicleID == 32 && tune.parts?.engine == .three
        var out = taxiSwap ? r.taxiRaceStage3 : base
        if tune.preset != .street {
            guard let offsets = TuningOffsets.named(tune.preset) ?? tune.custom
            else { throw NativeTuningError.missingCustom }
            out.balance += Double(offsets.balance) / 100
            out.brakeBias += Double(offsets.brakeBias) / 100
            out.diff += Double(offsets.diff) / 100
            out.lock += Double(offsets.lock) * (Double.pi / 180)
            out.finalDrive *= 1 + Double(offsets.finalDrive) / 100
            out.stiffness *= 1 + Double(offsets.stiffness) / 100
            out.damping += Double(offsets.damping) / 100
        }
        if let parts = tune.parts {
            applyParts(&out, parts, skipEngine: taxiSwap)
            // Preserve the actual taxi special override and ZXC split-tyre
            // roll-off order from profiles.js. Missing compound fields stay
            // nil instead of silently turning into default multipliers.
            if taxiSwap && parts.compound == .drift { out.compoundRear = 0.96 }
            if out.splitDrift == true, let rear = out.compoundRear, let front = out.compoundFront, rear < front {
                let ratio = (1 + out.balance) * front / ((1 - out.balance) * rear)
                let excess = ratio - 0.97
                if excess > 0 {
                    let peak = 0.97 + excess / (1 + excess / 0.11)
                    out.proFrontFalloff = 1 - peak / ratio
                }
            }
        }
        if let advanced = tune.advanced { applyAdvanced(&out, advanced) }
        return out
    }

    private static func applyParts(_ out: inout TuningSetup, _ parts: TuningParts, skipEngine: Bool) {
        if let compound = parts.compound {
            let triple: (Double, Double, Double)
            switch compound {
            case .street: triple = (1, 1, 1) // normalized TuningParts omits street
            case .sport: triple = (1.055, 1.055, 1.055)
            case .grip: triple = (1.07, 1.17, 1.17)
            case .drift: triple = (0.98, 1.04, 0.83)
            case .drag: triple = (1.26, 0.78, 0.80)
            }
            out.compoundLong = triple.0; out.compoundFront = triple.1; out.compoundRear = triple.2
        }
        if let stage = parts.engine, !skipEngine {
            out.torque *= [1, 1.05, 1.11, 1.18][stage.rawValue]
            out.hp = horsepower(out)
        }
        if let stage = parts.gearbox {
            out.shiftTime *= [1, 0.88, 0.72, 0.56][stage.rawValue]
            out.efficiency = min(0.99, out.efficiency * [1, 1.008, 1.018, 1.031][stage.rawValue])
        }
        if let stage = parts.brakes {
            out.brakeGain = [1, 1.08, 1.17, 1.28][stage.rawValue]
        }
        if let stage = parts.suspension {
            out.stiffness *= [1, 1.04, 1.09, 1.14][stage.rawValue]
            out.damping *= [1, 1.025, 1.055, 1.085][stage.rawValue]
            out.cgHeight *= [1, 0.988, 0.972, 0.952][stage.rawValue]
        }
        if let stage = parts.weight {
            let multiplier: Double = [1, 0.97, 0.93, 0.89][stage.rawValue]
            out.mass *= multiplier; out.inertia *= multiplier
        }
    }

    private static func applyAdvanced(_ out: inout TuningSetup, _ tune: TuningAdvanced) {
        if let n = tune.frontResponse { out.frontTireRate = 1 + Double(n) / 100 }
        if let n = tune.rearResponse { out.rearTireRate = 1 + Double(n) / 100 }
        if let n = tune.rackSpeed { out.steeringRate *= 1 + Double(n) / 100 }
        if let n = tune.brakePressure { out.brakeGain = (out.brakeGain ?? 1) * (1 + Double(n) / 100) }
        let offsets = tune.gearOffsets
        if offsets.contains(where: { $0 != nil }) {
            out.gears = out.gears.enumerated().map { index, ratio in ratio * (1 + Double(offsets[index] ?? 0) / 100) }
        }
    }

    /// The peak can lie inside a declining torque segment. JS Math.round
    /// rounds nonnegative half values upward, matching floor(x + 0.5).
    private static func horsepower(_ setup: TuningSetup) -> Int {
        var peak = 0.0
        for i in 1..<setup.curve.count {
            let left = setup.curve[i - 1], right = setup.curve[i]
            let a = left.rpm, b = right.rpm, u = left.fraction, v = right.fraction
            let slope = (v - u) / (b - a)
            let rpm = slope < 0 ? max(a, min(b, (a - u / slope) / 2)) : b
            peak = max(peak, rpm * (u + slope * (rpm - a)))
        }
        return Int(floor(peak * setup.torque * Double.pi / 30 / 745.699872 + 0.5))
    }
}
