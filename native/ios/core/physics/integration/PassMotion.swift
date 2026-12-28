import Foundation

enum PassMotionHandling: String, CaseIterable {
    case sport, pro, noobies
}

enum PassMotionError: Error, Equatable {
    case unsupportedMode
    case unknownStockVehicle
    case invalidState
    case invalidInput
}

/// Current forward standalone pass only. The original rollingRecovery and
/// controlledRecovery gates are both enabled on this exact ruleset for Drift.
/// Ranked eligibility, route transitions and separate reverse driving
/// are explicitly outside this component.
struct PassMotionMode {
    static let supportedRuleset = PassMotionData.ruleset
    let handling: PassMotionHandling

    init(handling: String, ruleset: String, scope: String, stock: Bool,
         free: Bool = false, reverse: Bool = false, brakePivot: Bool = false,
         forwardClutch: Bool = false, citySport: Bool = false) throws {
        guard let h = PassMotionHandling(rawValue: handling),
              ruleset == Self.supportedRuleset, scope == "standalone-pass", stock,
              !free, !reverse, !brakePivot, !forwardClutch, !citySport
        else { throw PassMotionError.unsupportedMode }
        self.handling = h
    }
}

/// Generated exact current stock mass/drag from getSetup(id,null).
struct PassMotionProfile {
    let name: String
    let mass, drag: Double
}

/// Previous tick's road-frame pose and motion, in metres/radians/seconds.
/// The two wheel speeds may be replaced by the already-completed force
/// stage's values; yawRate here is the pre-moment rate for trapezoidal yaw.
/// Signed body velocities are not the separate reverse-driving mode.
struct PassMotionState: Codable, Equatable {
    var v = 0.0
    var vx = 0.0
    var x = 0.0
    var s = 0.0
    var yaw = 0.0
    var heading = 0.0
    var slip = 0.0
    var longitudinal = 0.0
    var lateral = 0.0
    var frontWheel = 0.0
    var rearWheel = 0.0
    var yawRate = 0.0
    var recovering = false
}

/// Input from the actual completed force/suspension stages and route. No
/// duplicate spring, tire, engine, moment, assist or collision calculations.
/// ax/ay are body-frame acceleration (m/s²); gradeForce is newtons in the road
/// tangent. yawRate is the post-moment rate. Modern deflection is required
/// for the current airborne cross-slope rule. Body flags reflect the actual
/// stage entry, not a visual roll angle.
struct PassMotionAfterForces: Decodable, Equatable {
    let ax, ay, gradeForce, frontLoad, rearLoad, yawRate, frontWheel, rearWheel: Double
    let boost, brake, handbrake: Double
    let curvature, crossSlope, impact: Double
    let railGap: Double?
    let airborne, modernDeflection, bodyContact, prototype: Bool
    let tumbleRoll, tumblePitch, burn: Double
}

/// Exact trailing road-frame translation from stepVehicle (current stock
/// non-body/non-burn standalone pass). It is not a full vehicle integrator.
/// Nothing is committed until the supplied and resulting state is valid.
struct PassMotion {
    static let stepSeconds = 1.0 / 120.0
    private let setup: PassMotionProfile
    private let mode: PassMotionMode
    private let referenceTrig: PassReferenceTrig
    let vehicleID: Int
    var vehicleName: String { setup.name }

    init(vehicleID: Int, mode: PassMotionMode, referenceTrig: PassReferenceTrig = .platform) throws {
        guard PassMotionData.profiles.indices.contains(vehicleID) else { throw PassMotionError.unknownStockVehicle }
        setup = PassMotionData.profiles[vehicleID]
        self.vehicleID = vehicleID; self.mode = mode; self.referenceTrig = referenceTrig
    }

    private func valid(_ p: PassMotionState) -> Bool {
        motionRange(p.v, 0...500) && motionRange(p.vx, -500...500) &&
        motionRange(p.x, -1000...1000) && motionRange(p.s, 0...10_000_000) &&
        motionRange(p.yaw, -Double.pi...Double.pi) &&
        motionRange(p.heading, -Double.pi...Double.pi) &&
        motionRange(p.slip, -Double.pi...Double.pi) &&
        motionRange(p.longitudinal, -1000...1000) && motionRange(p.lateral, -1000...1000) &&
        motionRange(p.frontWheel, -1000...1000) && motionRange(p.rearWheel, -1000...1000) &&
        motionRange(p.yawRate, -120...120)
    }

    func step(state: inout PassMotionState, after: PassMotionAfterForces,
              dt: Double = PassMotion.stepSeconds) throws {
        try integrate(state:&state, after:after, dt:dt, allowPureRoll:false, contact:nil)
    }

    /// Restricted pure-roll seam. The session keeps the original suspension
    /// owner, and supplies its exact body contact operation only when the
    /// actual entry predicate is true. Standalone motion cannot fabricate
    /// body impulses through its original grounded step API.
    func stepPracticePureRoll(state: inout PassMotionState, after: PassMotionAfterForces,
                              dt: Double = PassMotion.stepSeconds,
                              contact: (Double, Double) throws -> (u:Double,w:Double)) throws {
        guard vehicleID == 31, mode.handling == .sport else { throw PassMotionError.unsupportedMode }
        try withoutActuallyEscaping(contact) { resolver in
            try integrate(state:&state, after:after, dt:dt, allowPureRoll:true, contact:resolver)
        }
    }

    private func integrate(state: inout PassMotionState, after: PassMotionAfterForces,
                           dt: Double, allowPureRoll: Bool,
                           contact: ((Double, Double) throws -> (u:Double,w:Double))?) throws {
        guard valid(state) else { throw PassMotionError.invalidState }
        // Exclude the full original body's support-dependent scraper and
        // contact impulse path, and the separate line-lock force path.
        guard after.modernDeflection, !after.prototype, after.tumblePitch == 0, after.burn == 0,
              allowPureRoll ? (!after.bodyContact || !after.airborne) &&
                  motionRange(after.tumbleRoll, -Double.pi...Double.pi) &&
                  (after.airborne || after.bodyContact || after.tumbleRoll == 0)
                : (!after.bodyContact && after.tumbleRoll == 0)
        else { throw PassMotionError.unsupportedMode }
        guard dt == Self.stepSeconds,
              motionRange(after.ax, -1000...1000), motionRange(after.ay, -1000...1000),
              motionRange(after.gradeForce, -1e7...1e7),
              motionRange(after.frontLoad, 0...1e7), motionRange(after.rearLoad, 0...1e7),
              motionRange(after.yawRate, -120...120),
              motionRange(after.frontWheel, -1000...1000), motionRange(after.rearWheel, -1000...1000),
              motionRange(after.boost, 0...1), motionRange(after.brake, 0...1),
              motionRange(after.handbrake, 0...1),
              motionRange(after.curvature, -0.1...0.1), motionRange(after.crossSlope, -1...1),
              motionRange(after.impact, 0...1),
              after.railGap.map({ motionRange($0, 0...1000) }) ?? true
        else { throw PassMotionError.invalidInput }

        // These are the original initial tangent frame values. The previous
        // yaw rate and the new force-integrated yaw rate are distinct.
        let v = state.v, vx = state.vx, yaw = state.yaw
        let previousYawRate = state.yawRate
        let cs = referenceTrig.cos(yaw), sn = referenceTrig.sin(yaw)
        let u = v * cs + vx * sn
        var p = state
        p.yawRate = after.yawRate
        p.frontWheel = after.frontWheel
        p.rearWheel = after.rearWheel

        let speed = sqrt(v * v + vx * vx)
        let resistance = (0.6125 * setup.drag * speed * speed +
                          0.014 * (after.frontLoad + after.rearLoad)) / setup.mass
        let keep = 1 - motionClamp(resistance * dt / max(0.001, speed), 0, 1)
        if abs(p.yaw) > 1.15 { p.recovering = true }

        // Original current-rule catch: a travelling grounded car can clear
        // the stalled-spin latch on either a straight or a qualified
        // shallow slide. A glancing scrape or high yaw velocity cannot.
        if p.recovering && !after.bodyContact && !after.airborne && after.frontLoad > 0 && after.rearLoad > 0 &&
            u > 5 && v > 5 && abs(p.yawRate) < 0.35 {
            let straight = abs(p.yaw) < 0.30 && abs(p.slip) < 0.08
            let controlled = abs(p.yaw) < 0.60 && abs(p.slip) < 0.42 &&
                abs(p.heading) < 0.22 && (after.railGap.map { $0 > 0.05 } ?? true) &&
                after.impact < 0.02
            if straight || controlled { p.recovering = false }
        }

        // This is the original stationary early return, not a new brake
        // or reset. It zeros contact-wheel memory, heading and yaw rate.
        // Position/arc station do not change while held.
        if !after.bodyContact && !after.airborne && speed < 0.28 {
            if p.recovering || (after.boost < 0.01 &&
                (after.brake > 0.03 || after.handbrake > 0.03 || speed < 0.05)) {
                p.v = 0; p.vx = 0; p.heading = 0
                p.longitudinal = 0; p.lateral = 0
                p.frontWheel = 0; p.rearWheel = 0; p.yawRate = 0
                if p.recovering {
                    p.yaw -= motionClamp(p.yaw, -3 * dt, 3 * dt)
                    if p.yaw == 0 { p.recovering = false }
                }
                p.slip = p.yaw
                guard valid(p) else { throw PassMotionError.invalidState }
                state = p
                return
            }
        }

        var forward = v * keep + dt * (after.ax * cs - after.ay * sn + after.gradeForce / setup.mass)
        // The current modern airborne contact path removes bank entirely.
        let bank = after.airborne ? 0 : after.crossSlope
        var right = vx * keep + dt * (after.ay * cs + after.ax * sn - bank * 9.81)
        // Pure roll is the only supported body path. It cannot reach the
        // separate dual-axis bodyScrub branch. Convert to old yaw tangent,
        // resolve the actual body contact, then rotate back exactly once.
        if after.bodyContact {
            guard let contact else { throw PassMotionError.unsupportedMode }
            let skid = try contact(forward * cs + right * sn, right * cs - forward * sn)
            forward = skid.u * cs - skid.w * sn
            right = skid.w * cs + skid.u * sn
        }
        let k = after.curvature
        let ds = motionNonnegative(0.5 * (v + forward) * dt / max(0.2, 1 - k * p.x))
        let turn = k * ds
        let turnCos = referenceTrig.cos(turn), turnSin = referenceTrig.sin(turn)
        p.yaw = motionWrap(p.yaw + 0.5 * (previousYawRate + p.yawRate) * dt - turn)
        p.v = motionNonnegative(forward * turnCos + right * turnSin)
        p.vx = right * turnCos - forward * turnSin
        p.x += 0.5 * (vx + p.vx) * dt
        p.s += ds
        p.heading = referenceTrig.atan2(p.vx, p.v)
        p.slip = motionWrap(p.yaw - p.heading)
        let endC = referenceTrig.cos(p.yaw), endS = referenceTrig.sin(p.yaw)
        p.longitudinal = p.v * endC + p.vx * endS
        p.lateral = p.vx * endC - p.v * endS

        guard valid(p) else { throw PassMotionError.invalidState }
        state = p
    }
}

private func motionRange(_ x: Double, _ r: ClosedRange<Double>) -> Bool { x.isFinite && r.contains(x) }
private func motionClamp(_ x: Double, _ lo: Double, _ hi: Double) -> Double { min(hi, max(lo, x)) }
/// Math.max(0, -0) in JS returns positive zero. Preserve that sign because
/// atan2 at a stationary tangent can distinguish positive/negative zero.
private func motionNonnegative(_ x: Double) -> Double { x > 0 ? x : 0 }
private func motionWrap(_ a: Double) -> Double {
    a > Double.pi ? a - 2 * Double.pi : a < -Double.pi ? a + 2 * Double.pi : a
}
