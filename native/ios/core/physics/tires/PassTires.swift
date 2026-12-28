import Foundation

/// Current standalone, stock pass tyre component only. The session gate is
/// shared with the stock drivetrain; no tuned, legacy, City, burn or extra
/// solo nitro branch may enter this component.
enum PassTireError: Error, Equatable {
    case unsupportedMode
    case unknownStockVehicle
    case invalidInput
    case invalidState
}

/// Registry values generated from getSetup(id, nil) of the pinned web source.
/// The absent optional workshop fields are checked by the generator, not
/// silently treated as stock. Missing stock-only multipliers use zero.
struct StockPassTireProfile {
    let name: String
    let mass, frontWeight, driveFront, brakeBias, balance, diff, grip, radius, wheelbase: Double
    let rearDriveGrip, launchBite: Double
    let splitDrift, driftPack: Bool
}

/// Wheel is tread speed (m/s), not angular velocity. Flex is lateral tread
/// deflection angle; slide is the independent scrub/recovery memory.
struct PassAxleMemory: Codable, Equatable {
    var wheel = 0.0
    var flex = 0.0
    var slide = 0.0
}

struct PassTireState: Codable, Equatable {
    var front = PassAxleMemory()
    var rear = PassAxleMemory()
}

/// These are already-filtered pedal values and contact/load outputs, not
/// player input commands. Longitudinal/lateral are velocities in body axes;
/// wheelAngle is the actual front rack angle (rad), steer is the normalized
/// filtered rack value p.steer (not the raw steering command).
/// The outer solver must update each before this call, in original ordering.
struct PassTireInput: Codable, Equatable {
    var longitudinal, lateral, yawRate, wheelAngle: Double
    var frontLoad, rearLoad, transfer, axleTorque, overrun: Double
    var boost, brake, handbrake, steer, grip: Double
    var airborne: Bool
}

/// Forces in each axle's own axes, N. Slip is radians; longSlip is a ratio.
struct PassAxleForces: Codable, Equatable {
    var fx, fy, limit, slip, longSlip: Double
}

/// ax/ay in body tangent (m/s²); yawMoment N*m, excludes body contact or a
/// burnout hold. Applying yaw/displacement/suspension belongs to the solver.
struct PassTireForces: Codable, Equatable {
    var front, rear: PassAxleForces
    var ax, ay, yawMoment: Double
}

struct PassTires {
    let vehicleID: Int
    private let setup: StockPassTireProfile
    private let mode: StockPassMode
    private let referenceTrig: PassReferenceTrig
    var vehicleName: String { setup.name }
    private static let gravity = 9.81
    // Original damping.response caches these only for the exact fixed step.
    private static let scrubAttack = 1 - exp(-12 * TickClock.stepSeconds)
    private static let scrubRelease = 1 - exp(-4.7 * TickClock.stepSeconds)

    init(vehicleID: Int, mode: StockPassMode, referenceTrig: PassReferenceTrig = .platform) throws {
        guard StockPassMode.supportedRuleset == StockPassTireData.ruleset,
              [PassHandling.sport, .pro, .noobies].contains(mode.handling) else {
            throw PassTireError.unsupportedMode
        }
        guard StockPassTireData.profiles.indices.contains(vehicleID) else {
            throw PassTireError.unknownStockVehicle
        }
        self.vehicleID = vehicleID
        self.setup = StockPassTireData.profiles[vehicleID]
        self.mode = mode
        self.referenceTrig = referenceTrig
    }

    private var sportFamily: Bool { mode.handling != .pro }

    private func valid(_ axle: PassAxleMemory) -> Bool {
        tireRange(axle.wheel, -500...500) &&
        tireRange(axle.flex, (-Double.pi / 2)...(Double.pi / 2)) &&
        tireRange(axle.slide, 0...1)
    }

    private func valid(_ input: PassTireInput) -> Bool {
        // Current original loadAxles caps total load at 3g and transfer at
        // 0.48 of the supported load. Permit only floating roundoff at edges.
        let cap = setup.mass * (3 * Self.gravity)
        let total = input.frontLoad + input.rearLoad
        return tireRange(input.longitudinal, -500...500) &&
            tireRange(input.lateral, -500...500) &&
            tireRange(input.yawRate, -100...100) &&
            tireRange(input.wheelAngle, -Double.pi...Double.pi) &&
            tireRange(input.frontLoad, 0...(cap + 1e-8)) &&
            tireRange(input.rearLoad, 0...(cap + 1e-8)) && total <= cap + 1e-8 &&
            input.transfer.isFinite && abs(input.transfer) <= 0.48 * total + 1e-8 &&
            (total != 0 || input.transfer == 0) && (!input.airborne || total == 0) &&
            tireRange(input.axleTorque, 0...1e8) && tireRange(input.overrun, 0...1e8) &&
            tireRange(input.boost, 0...1) && tireRange(input.brake, 0...1) &&
            tireRange(input.handbrake, 0...1) && tireRange(input.steer, -1...1) &&
            tireRange(input.grip, 0...2)
    }

    /// Original front-wheel frame and rear axle velocity, both tire() calls,
    /// then the first force combination in vehicle.js, at exactly 120 Hz.
    /// Refuse invalid input/output atomically; partial front-axle state is
    /// never written if the rear axle or combined output is invalid.
    func step(state: inout PassTireState, input: PassTireInput,
              dt: Double = TickClock.stepSeconds) throws -> PassTireForces {
        guard dt == TickClock.stepSeconds, valid(input) else { throw PassTireError.invalidInput }
        guard valid(state.front), valid(state.rear) else { throw PassTireError.invalidState }
        var next = state
        let b = setup.wheelbase * setup.frontWeight
        let a = setup.wheelbase - b
        let c = referenceTrig.cos(input.wheelAngle), s = referenceTrig.sin(input.wheelAngle)
        let u = input.longitudinal, w = input.lateral
        let side = w + a * input.yawRate
        let front = tire(&next.front, input, front: true, u: u * c + side * s, v: side * c - u * s, dt: dt)
        let rear = tire(&next.rear, input, front: false, u: u, v: w - b * input.yawRate, dt: dt)
        let frontY = front.fy * c + front.fx * s
        let ax = (front.fx * c - front.fy * s + rear.fx) / setup.mass
        let ay = (frontY + rear.fy) / setup.mass
        let moment = a * frontY - b * rear.fy
        guard valid(next.front), valid(next.rear),
              [front.fx, front.fy, front.limit, front.slip, front.longSlip,
               rear.fx, rear.fy, rear.limit, rear.slip, rear.longSlip, ax, ay, moment].allSatisfy({ $0.isFinite }),
              front.limit >= 0, rear.limit >= 0 else { throw PassTireError.invalidState }
        state = next
        return PassTireForces(front: front, rear: rear, ax: ax, ay: ay, yawMoment: moment)
    }

    /// Exact modern stock-only branch of src/physics/tires.js. No extra
    /// handling approximations, deadband, custom grip or body corrections.
    private func tire(_ memory: inout PassAxleMemory, _ p: PassTireInput,
                      front: Bool, u: Double, v: Double, dt: Double) -> PassAxleForces {
        let load = front ? p.frontLoad : p.rearLoad
        let rest = setup.mass * Self.gravity * (front ? setup.frontWeight : 1 - setup.frontWeight)
        let fraction = front ? setup.driveFront : 1 - setup.driveFront
        let bias = front ? setup.brakeBias : 1 - setup.brakeBias
        let balance = front ? 1 + setup.balance : 1 - setup.balance
        let total = p.frontLoad + p.rearLoad
        let skew = 2 * abs(p.transfer) / max(1, total)
        let loadFactor = tireClamp(1 + 0.10 * (1 - load / rest) - 0.10 * skew * skew, 0.7, 1.10)
        let wheel = memory.wheel
        let scale = sqrt(u * u + 12)
        let spinning = tireClamp((abs(wheel - u) / scale - 0.14) * 2, 0, 1)
        let lateralWork = v != 0
        let alpha = lateralWork ? referenceTrig.atan2(v, scale) : v

        var response = 0.0, recovery = 1.0
        if lateralWork {
            let length = (front ? 0.46 : 0.68) * (0.67 + 0.33 * setup.mass / 1460)
            let k = 1 - exp(-dt * max(11, abs(u)) / length)
            let stored = memory.flex
            response = (alpha * stored > 0 ? stored : 0) * (1 - k) + k * alpha
        }
        let before = memory.slide
        var sliding = 0.0
        if before != 0 || (abs(alpha) > 0.087 && abs(u) > 2) {
            let scrub = tireClamp((abs(alpha) - 0.087) * 4.3, 0, 1) * tireClamp((abs(u) - 2) / 8, 0, 1)
            sliding = before + (scrub - before) * (scrub > before ? Self.scrubAttack : Self.scrubRelease)
            recovery -= sliding * (front ? 0.063 : 0.086)
        }
        memory.flex = load > 0 ? response : 0
        memory.slide = sliding

        let baseContact = load * setup.grip * recovery * tireClamp(p.grip, 0, 2) * balance
        let contact = baseContact * loadFactor * (1 - 0.12 * spinning)
        let bite = !front && setup.rearDriveGrip != 0 ?
            (setup.rearDriveGrip - 1) * p.boost * (1 - p.handbrake) * tireClamp(1 - abs(alpha) * 4, 0, 1) : 0
        var limit = bite != 0 ? contact * (1 + bite) : contact
        var launch = 0.0
        if setup.launchBite != 0 && fraction != 0 && !p.airborne && u < 42 {
            let pedal = p.boost * (1 - p.handbrake) * tireClamp(1 - 5 * p.brake, 0, 1)
            let speedFade = tireClamp((42 - u) / 11, 0, 1)
            let straight = tireClamp(1 - 5 * abs(p.steer) - 5 * abs(alpha) - 0.8 * abs(p.yawRate), 0, 1)
            launch = pedal * speedFade * straight
        }
        if launch != 0 { limit *= 1 + setup.launchBite * launch }
        var corner = contact
        if setup.splitDrift && sportFamily { corner *= 1 + (front ? 0.075 : -0.075) / balance }
        let stiffness = front ? 9.5 : 10.4
        let side = lateralWork ? -referenceTrig.sin(1.43 * referenceTrig.atan(stiffness * response)) : -response
        let hand = front ? 0 : p.handbrake
        var torque = p.axleTorque * fraction * (1 - hand) * (1 - (1 - setup.diff) * skew)
        if setup.rearDriveGrip != 0 && !front && torque > 0 && total > 0 {
            if setup.splitDrift {
                let pro = !sportFamily
                let bend = tireClamp(abs(side) * 1.8, 0, 1)
                let cap = limit * setup.radius * (1.012 - (pro ? 0.57 : 0.42) * side * side + 0.105 * hand)
                let slip = tireClamp((wheel - u) / scale * 5.7, 0, 1)
                let clutch = 1 - bend + bend * (pro ? 0.85 + 0.15 * slip : slip)
                torque -= max(0, torque - cap) * clutch
            } else {
                let straight = (0.43 + 0.57 * tireClamp(1 - 5 * abs(alpha) - 0.29 * abs(p.yawRate), 0, 1)) * (1 - hand)
                torque -= max(0, torque - limit * setup.radius * 1.012) * straight
            }
        } else if setup.driftPack && fraction != 0 && total > 0 && torque > 0 {
            let bite = setup.radius * limit * (1.015 - 0.42 * side * side + 0.105 * hand)
            torque -= max(0, torque - bite) * tireClamp((wheel - u) / scale * 5.7, 0, 1)
        }
        if launch != 0 && torque > 0 && total > 0 {
            let blend = sportFamily ? 1.0 : 0.62
            torque -= max(0, torque - setup.radius * limit * 1.013) * launch * blend
        }

        let hydraulic = setup.mass * Self.gravity * 1.63 * bias * p.brake
        let service = hydraulic + p.overrun * fraction
        let absBrake = p.airborne ? service : min(service, limit * (0.96 - 0.39 * side * side))
        let brake = absBrake + setup.mass * Self.gravity * hand
        let mass = 0.024 * setup.mass
        let spring = 10 * limit / scale
        let free = wheel + dt * torque / (mass * setup.radius)
        let stopping = -tireClamp(u * spring, -limit, limit) * dt / mass
        let braked = free + tireClamp(stopping - free, -brake * dt / mass, brake * dt / mass)
        let demand = spring * (braked - u) / (1 + dt * spring / mass)
        let lateral = side * corner
        let sideDemand = side * limit
        let combined = demand * demand + sideDemand * sideDemand
        let share = combined > limit * limit ? limit / sqrt(combined) : 1
        let fx = demand * share, fy = lateral * share
        var next = braked - fx * dt / mass
        if brake > 0 && next * free < 0 { next = 0 }
        memory.wheel = next
        return PassAxleForces(fx: fx, fy: fy, limit: limit, slip: alpha, longSlip: (next - u) / scale)
    }
}

private func tireClamp(_ x: Double, _ lo: Double, _ hi: Double) -> Double { min(hi, max(lo, x)) }
private func tireRange(_ x: Double, _ range: ClosedRange<Double>) -> Bool { x.isFinite && range.contains(x) }
