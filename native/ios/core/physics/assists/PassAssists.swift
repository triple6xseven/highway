import Foundation

enum PassAssistHandling: String, CaseIterable {
    case sport, pro, noobies
}

enum PassAssistError: Error, Equatable {
    case unsupportedMode
    case unknownStockVehicle
    case invalidInput
    case invalidState
}

/// Validated current standalone-pass scope. Practice controls rescue; it
/// does not confer an event/ranking identity. Never pass an actual reverse,
/// City, Highway brake-pivot, Adrenaline, tuned or archived solver here.
struct PassAssistMode {
    static let supportedRuleset = PassAssistData.ruleset
    let handling: PassAssistHandling
    let practice: Bool
    let speedAssist, lockAssist, counterAssist: Double

    init(handling: String, ruleset: String, scope: String, stock: Bool,
         practice: Bool, speedAssist: Double = 1, lockAssist: Double = 1,
         counterAssist: Double = 1, reverse: Bool = false,
         brakePivot: Bool = false, citySport: Bool = false) throws {
        guard let h = PassAssistHandling(rawValue: handling),
              ruleset == Self.supportedRuleset, scope == "standalone-pass", stock,
              !reverse, !brakePivot, !citySport else { throw PassAssistError.unsupportedMode }
        guard assistRange(speedAssist, 0...1), assistRange(lockAssist, 0...1),
              assistRange(counterAssist, 0...1) else { throw PassAssistError.invalidInput }
        self.handling = h; self.practice = practice
        self.speedAssist = speedAssist; self.lockAssist = lockAssist; self.counterAssist = counterAssist
    }
}

/// Generated from getSetup(id,null), not caller-supplied rack constants.
/// Absent mechanical specialisations become false/zero exactly where the
/// original controls tests their truthiness.
struct PassAssistProfile {
    let name: String
    let lock, steeringRate, wheelbase, frontWeight, rackTrail: Double
    let driftPack, splitDrift: Bool
}

/// Filtered values and the actual retained steering rack; all are owned
/// by the assists stage. The corresponding web p.* and d.wheelAngle
/// persist across ticks. Nitro tank and empty are independent states.
struct PassAssistState: Codable, Equatable {
    var wheelAngle = 0.0
    var steer = 0.0
    var boost = 0.0
    var brake = 0.0
    var handbrake = 0.0
    var nitro = 0.0
    var tank = 1.0
    var empty = false
}

/// Raw normalized command, prior body/tire observations, and optional
/// simultaneous-pedal overlap from the real line-lock detector. This
/// component does NOT compute overlap, tyre forces, yaw, velocity or
/// positions. Explicitly signed angles/velocities match the web units.
struct PassAssistCommand: Decodable, Equatable {
    let steer, throttle, brake, handbrake: Double
    let nitro: Bool
}

struct PassAssistObservation: Decodable, Equatable {
    let v, heading, slip, yawRate, longitudinal, lateral, ay, rearLoad: Double
    let airborne: Bool
}

struct PassAssists {
    static let stepSeconds = 1.0 / 120.0
    private let setup: PassAssistProfile
    private let mode: PassAssistMode
    let vehicleID: Int
    var vehicleName: String { setup.name }

    init(vehicleID: Int, mode: PassAssistMode) throws {
        guard PassAssistData.profiles.indices.contains(vehicleID) else { throw PassAssistError.unknownStockVehicle }
        setup = PassAssistData.profiles[vehicleID]
        self.vehicleID = vehicleID; self.mode = mode
    }

    private func valid(_ p: PassAssistState) -> Bool {
        assistRange(p.wheelAngle, (-setup.lock - 1e-12)...(setup.lock + 1e-12)) &&
        assistRange(p.steer, -1...1) && assistRange(p.boost, 0...1) &&
        assistRange(p.brake, 0...1) && assistRange(p.handbrake, 0...1) &&
        assistRange(p.nitro, 0...1) && assistRange(p.tank, 0...1)
    }

    /// One exact current 120 Hz stock standalone-pass controls step.
    /// No implicit malformed-input sanitisation: reject invalid commands or
    /// observations, then commit the result atomically for this component.
    func step(state: inout PassAssistState, command: PassAssistCommand,
              observation: PassAssistObservation, overlap: Double = 0,
              dt: Double = PassAssists.stepSeconds) throws {
        guard valid(state) else { throw PassAssistError.invalidState }
        let d = observation
        guard dt == Self.stepSeconds, assistRange(command.steer, -1...1),
              assistRange(command.throttle, 0...1), assistRange(command.brake, 0...1),
              assistRange(command.handbrake, 0...1), assistRange(overlap, 0...1),
              assistRange(d.v, 0...500), assistRange(d.heading, -Double.pi...Double.pi),
              assistRange(d.slip, -Double.pi...Double.pi),
              assistRange(d.yawRate, -500...500), assistRange(d.longitudinal, -500...500),
              assistRange(d.lateral, -500...500), assistRange(d.ay, -1000...1000),
              assistRange(d.rearLoad, 0...1e7) else { throw PassAssistError.invalidInput }

        var p = state
        let pro = mode.handling == .pro
        let steer = assistClamp(command.steer, -1, 1)
        let speed = mode.speedAssist * (pro ? 0.74 : 0.91)
        let lock = mode.lockAssist * (pro ? 0.035 : 0.14)
        let counter = mode.counterAssist * (pro ? 0.12 : 0.74)
        let travel = d.v * d.v
        let limit = setup.lock * (1 - lock) * (1 - speed * travel / (travel + 135))
        let catchAngle = steer * d.slip < 0 ? assistUnit(abs(d.slip) * 2.5) : 0
        let request = steer * (limit + (setup.lock - limit) * catchAngle)
        let unwind = pro ? 0 : assistClamp(0.42 * d.heading, -0.075, 0.075) * assistUnit(1 - 4 * abs(steer))
        let reaction = (d.slip + 0.13 * d.yawRate + unwind) * counter * assistUnit((d.v - 2) / 6)
        let rescue = mode.practice && !pro
            ? assistUnit((abs(d.slip) - 0.105) * 4) * assistUnit((d.v - 5) / 9) * (1 - assistUnit(command.handbrake))
            : 0
        let recovery = rescue * mode.counterAssist * (0.18 * d.slip + 0.043 * d.yawRate) * (1 - 0.55 * catchAngle)

        // configureDrive.setPreset maps Noobies onto the Sport rack path,
        // but only the actual Sport preset sets driverSport on live cars.
        let sportPack = setup.splitDrift && !pro
        var target: Double
        if setup.rackTrail != 0 && !sportPack {
            let u = d.longitudinal
            let front = setup.wheelbase * (1 - setup.frontWeight)
            let flow = atan2(d.lateral + front * d.yawRate, max(4, u))
            let rate = d.yawRate - d.ay / max(6, u)
            let driftPro = setup.splitDrift && pro
            let release = 1 - abs(steer)
            let strength = driftPro
                ? 0.43 + 0.42 * release + 0.24 * assistUnit((abs(d.slip) - 0.3) * 2)
                : setup.rackTrail
            let trail = strength * assistUnit((abs(d.slip) - 0.028) * 4.3 + 0.16 * abs(d.yawRate)) *
                mode.counterAssist * assistUnit((u - 2) / 6)
            let effort = driftPro ? request * (1 - 0.42 * catchAngle) : request
            let damping = driftPro ? 0.19 + 0.08 * release : 0.14
            target = assistClamp(effort + trail * (flow - damping * rate), -setup.lock, setup.lock)
        } else {
            target = assistClamp(request - recovery - reaction * (1 - 0.65 * abs(steer)), -setup.lock, setup.lock)
            if setup.driftPack || sportPack {
                target = driftCaster(d, steer, target, pro)
            }
        }

        if mode.handling == .sport && !d.airborne && d.rearLoad > 0 &&
            d.longitudinal > 3 && abs(d.slip) > 0.035 {
            let slide = assistUnit((abs(d.slip) - 0.035) * 5.5) * assistUnit((d.longitudinal - 3) / 7)
            let authority = setup.splitDrift || setup.driftPack ? 0.14 : 0.08
            target += authority * slide * (request - target)
        }

        let rackStep = setup.steeringRate * dt * (1 + 0.19 * rescue)
        p.wheelAngle += assistClamp((target - p.wheelAngle) * min(1, dt * 29), -rackStep, rackStep)
        p.steer = assistClamp(p.wheelAngle / setup.lock, -1, 1)
        let brake = assistUnit(command.brake)
        // The nitro button commands full throttle even after the bottle is
        // empty. The empty latch only affects burn, not gas.
        let gas = command.nitro && brake == 0 ? 1 : assistUnit(command.throttle)
        let brakeMix = overlap != 0 ? 1 - brake * (1 - overlap) : 1 - brake
        p.boost = assistMix(p.boost, gas * brakeMix * (1 - 0.14 * rescue), AssistDamping.throttle)
        p.brake = assistMix(p.brake, brake, AssistDamping.brake)
        p.handbrake = assistMix(p.handbrake, assistUnit(command.handbrake), AssistDamping.handbrake)
        if !command.nitro || brake != 0 {
            p.empty = false
            p.tank = min(1, p.tank + dt / 15)
        }
        let burn = command.nitro && brake == 0 && !p.empty && p.tank > 0
        if burn {
            p.tank = max(0, p.tank - dt / 3.3)
            if p.tank < 1e-8 { p.tank = 0; p.empty = true }
        }
        p.nitro = assistMix(p.nitro, burn ? 1 : 0, AssistDamping.nitro)
        guard valid(p) else { throw PassAssistError.invalidState }
        state = p
    }

    private func driftCaster(_ d: PassAssistObservation, _ steer: Double, _ target: Double, _ pro: Bool) -> Double {
        let u = d.longitudinal
        if u < 3 || d.airborne || d.rearLoad == 0 { return target }
        let slip = abs(d.slip)
        let align = assistUnit((slip - 0.026) * 8.4 + abs(d.yawRate) * 0.24) *
            assistUnit((u - 3) / 7) * mode.counterAssist
        let front = setup.wheelbase * (1 - setup.frontWeight)
        let flow = atan2(d.lateral + front * d.yawRate, u)
        let rate = d.yawRate - d.ay / max(6, u)
        let effort = steer * (pro ? 0.193 : 0.173) * (1 + 0.26 * (1 - abs(steer))) *
            (1 - 0.077 * assistUnit((u - 25) * 0.033))
        let caster = flow + effort - 0.106 * rate - d.slip * (0.01 + 0.13 * assistUnit((slip - 0.36) * 4.5))
        return assistClamp(target + (caster - target) * align, -setup.lock, setup.lock)
    }
}

/// The original damping.js caches these gains for the exact 120 Hz step.
/// The outer fixed-tick clock owns time accumulation and interruptions.
private enum AssistDamping {
    static let throttle = 1 - exp(-22 * PassAssists.stepSeconds)
    static let brake = 1 - exp(-32 * PassAssists.stepSeconds)
    static let handbrake = 1 - exp(-26 * PassAssists.stepSeconds)
    static let nitro = 1 - exp(-18 * PassAssists.stepSeconds)
}

private func assistClamp(_ x: Double, _ lo: Double, _ hi: Double) -> Double { min(hi, max(lo, x)) }
private func assistUnit(_ x: Double) -> Double { x.isFinite ? assistClamp(x, 0, 1) : 0 }
private func assistMix(_ x: Double, _ target: Double, _ gain: Double) -> Double { x + (target - x) * gain }
private func assistRange(_ x: Double, _ range: ClosedRange<Double>) -> Bool { x.isFinite && range.contains(x) }
