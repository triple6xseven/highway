import Foundation

enum PassHandling: String, CaseIterable {
    case sport, pro, noobies
}

enum PassDrivetrainError: Error, Equatable {
    case unsupportedMode
    case unknownStockVehicle
    case invalidState
    case invalidInput
}

/// Closed support gate. This is the current stock, standalone, forward pass
/// component of the original drivetrain, not a generic road solver.
/// A future session must derive these arguments from its validated mode,
/// not a player's UI label. Unsupported branches cannot silently fall back.
struct StockPassMode {
    static let supportedRuleset = StockPassData.ruleset
    let handling: PassHandling

    init(handling: String, ruleset: String, scope: String, stock: Bool,
         reverse: Bool = false, burn: Double = 0,
         extraSoloNitro: Double = 0, overdrive: Double = 0) throws {
        guard let h = PassHandling(rawValue: handling),
              ruleset == Self.supportedRuleset, scope == "standalone-pass", stock,
              !reverse, burn == 0, extraSoloNitro == 0, overdrive == 0 else {
            throw PassDrivetrainError.unsupportedMode
        }
        self.handling = h
    }
}

/// Stock values generated from getSetup(id, null), including the exact
/// current web power-delivery calibration. Do not copy garage base presets
/// or accept caller-supplied torque tables in a drivetrain initializer.
struct StockPassProfile {
    let name: String
    let curve: [(Double, Double)]
    let gears: [Double]
    let finalDrive, radius, redline, idle, driveFront: Double
    let shiftTime, turbo, torque, efficiency, engineBrake: Double
}

/// Persistent state owned by the transmission. Reconstructing an existing
/// state preserves shift hold, tachometer and turbo memory. Initialise a
/// fresh pass with the original 900 rpm default rather than per-car idle.
struct PassDrivetrainState: Codable, Equatable {
    var rpm = 900.0
    var gear = 1
    var shift = 0.0
    var turbo = 0.0
    var torque = 0.0
    var axleTorque = 0.0
    var overrun = 0.0
}

/// Actual filtered pedal/nitro values and prior tyre speeds from the outer
/// solver. Wheel velocities are signed metres/second, not angular speeds.
/// No raw throttle filtering, tyre model, brake force or displacement here.
struct PassDrivetrainInput: Decodable, Equatable {
    let boost, nitro, longitudinal, frontWheel, rearWheel: Double
    let airborne: Bool
}

struct PassDrivetrain {
    private let setup: StockPassProfile
    private let mode: StockPassMode
    let vehicleID: Int
    var vehicleName: String { setup.name }

    init(vehicleID: Int, mode: StockPassMode) throws {
        guard StockPassData.profiles.indices.contains(vehicleID) else {
            throw PassDrivetrainError.unknownStockVehicle
        }
        setup = StockPassData.profiles[vehicleID]
        self.vehicleID = vehicleID
        self.mode = mode
    }

    /// Same piecewise curve interpolation; saturates below/above authored
    /// control points. Production always calls this with stock curves.
    static func torqueFraction(_ curve: [(Double, Double)], rpm: Double) -> Double {
        for i in 1..<curve.count {
            let next = curve[i], prior = curve[i - 1]
            if rpm <= next.0 {
                return prior.1 + (next.1 - prior.1) *
                    clamp((rpm - prior.0) / (next.0 - prior.0), 0, 1)
            }
        }
        return curve[curve.count - 1].1
    }

    private func valid(_ state: PassDrivetrainState) -> Bool {
        (1...setup.gears.count).contains(state.gear) &&
        range(state.rpm, 0...setup.redline) &&
        range(state.shift, 0...setup.shiftTime) &&
        range(state.turbo, 0...1) &&
        range(state.torque, 0...1e7) &&
        range(state.axleTorque, 0...1e8) &&
        range(state.overrun, 0...1e8)
    }

    /// One actual 120 Hz fixed tick of src/physics/drivetrain.js, with
    /// hot/street/reverse/burn/extra/overdrive branches explicitly excluded.
    /// No state is committed if invalid data is supplied.
    func step(state: inout PassDrivetrainState, input: PassDrivetrainInput,
              dt: Double = TickClock.stepSeconds) throws {
        // Fresh passes use 900 rpm even for a vehicle whose idle is 1050.
        guard valid(state) else { throw PassDrivetrainError.invalidState }
        guard dt == TickClock.stepSeconds,
              range(input.boost, 0...1), range(input.nitro, 0...1),
              range(input.longitudinal, -500...500), range(input.frontWheel, -500...500),
              range(input.rearWheel, -500...500) else {
            throw PassDrivetrainError.invalidInput
        }
        var p = state
        let u = input.longitudinal
        let scale = 30 / Double.pi * setup.finalDrive / setup.radius
        let base = max(0, u) * scale
        let driven = max(0, input.frontWheel * setup.driveFront +
                            input.rearWheel * (1 - setup.driveFront))
        var gear = p.gear
        p.shift = max(0, p.shift - dt)
        if p.shift == 0 && !input.airborne {
            while gear < setup.gears.count && setup.gears[gear - 1] * base > setup.redline * 0.954 {
                gear += 1
            }
            while gear > 1 && setup.gears[gear - 2] * base < setup.redline * 0.77 {
                gear -= 1
            }
            if gear != p.gear { p.shift = setup.shiftTime }
            p.gear = gear
        }

        let ratio = setup.gears[gear - 1]
        let clutch = setup.idle + input.boost * (0.34 * setup.redline - setup.idle)
        let revs = max(clutch, driven * scale * ratio)
        p.rpm += (clamp(revs, setup.idle, setup.redline) - p.rpm) * (1 - exp(-30 * dt))
        let limiter = clamp((setup.redline - revs) / (0.035 * setup.redline), 0, 1)
        p.turbo += (input.boost - p.turbo) * (setup.turbo != 0 ? 1 - exp(-dt / setup.turbo) : 1)
        let air = setup.turbo != 0 ? 0.60 + 0.40 * p.turbo : 1
        let throttle = setup.torque * Self.torqueFraction(setup.curve, rpm: p.rpm) * air * input.boost
        // Noobies is mapped to Sport by the original setPreset(). Only Pro
        // has no drivetrain traction assist; steering/tyre assists are not here.
        let assist = mode.handling == .pro ? 0.0 : 0.70
        let spin = (driven - u) / max(4, abs(u))
        let traction = 1 - assist * clamp((spin - 0.095) * 4, 0, 1)
        p.torque = throttle * limiter * traction * (p.shift != 0 ? 0.09 : 1) *
                   (1 + 0.52 * input.nitro)
        p.axleTorque = p.torque * ratio * setup.finalDrive * setup.efficiency
        p.overrun = setup.engineBrake * ratio * setup.finalDrive * (1 - input.boost) *
            clamp((p.rpm - setup.idle) / (setup.redline - setup.idle), 0, 1) *
            (p.shift != 0 ? 0.1 : 1) / setup.radius
        guard valid(p) else { throw PassDrivetrainError.invalidState }
        state = p
    }
}

private func clamp(_ value: Double, _ lo: Double, _ hi: Double) -> Double {
    min(hi, max(lo, value))
}

private func range(_ value: Double, _ bounds: ClosedRange<Double>) -> Bool {
    value.isFinite && bounds.contains(value)
}
