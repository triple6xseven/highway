import Foundation

enum GroundedPassError: Error, Equatable {
    case unsupportedMode
    case unsupportedContact
    case unsupportedLineLock
    case unknownStockVehicle
    case invalidContext
    case invalidState
}

/// Explicit intersection of the qualified *component contracts*, not a
/// general game session or a claim that native CI has already passed.
struct GroundedPassConfiguration {
    static let sourceRevision = PassSessionData.sourceRevision
    static let ruleset = PassSessionData.ruleset
    let handling: PassHandling
    let practice: Bool
    let resolvedRailHistory: Bool
    let drivetrainMode: StockPassMode
    let assistMode: PassAssistMode
    let motionMode: PassMotionMode

    init(handling: String, ruleset: String, scope: String, stock: Bool,
         practice: Bool = true, speedAssist: Double = 1, lockAssist: Double = 1,
         counterAssist: Double = 1, reverse: Bool = false, free: Bool = false,
         citySport: Bool = false, brakePivot: Bool = false, forwardClutch: Bool = false,
         extraSoloNitro: Double = 0, overdrive: Double = 0, burn: Double = 0,
         resolvedRailHistory: Bool = false) throws {
        guard let h = PassHandling(rawValue: handling), ruleset == Self.ruleset,
              scope == "standalone-pass", stock, !reverse, !free, !citySport,
              !brakePivot, !forwardClutch, extraSoloNitro == 0, overdrive == 0, burn == 0
        else { throw GroundedPassError.unsupportedMode }
        guard sessionRange(speedAssist, 0...1), sessionRange(lockAssist, 0...1),
              sessionRange(counterAssist, 0...1) else { throw GroundedPassError.invalidContext }
        // The registries must share an exact source and current input ruleset.
        guard StockPassData.sourceRevision == Self.sourceRevision,
              PassAssistData.sourceRevision == Self.sourceRevision,
              PassSuspensionData.sourceRevision == Self.sourceRevision,
              StockPassTireData.sourceRevision == Self.sourceRevision,
              PassMotionData.sourceRevision == Self.sourceRevision,
              [StockPassMode.supportedRuleset, PassAssistMode.supportedRuleset,
               PassMotionMode.supportedRuleset, PassSuspensionData.ruleset,
               StockPassTireData.ruleset].allSatisfy({ $0 == ruleset })
        else { throw GroundedPassError.unsupportedMode }
        self.handling = h; self.practice = practice; self.resolvedRailHistory = resolvedRailHistory
        drivetrainMode = try .init(handling: handling, ruleset: ruleset, scope: scope, stock: stock)
        assistMode = try .init(handling: handling, ruleset: ruleset, scope: scope, stock: stock,
                               practice: practice, speedAssist: speedAssist, lockAssist: lockAssist,
                               counterAssist: counterAssist)
        motionMode = try .init(handling: handling, ruleset: ruleset, scope: scope, stock: stock)
    }
}

/// Actual source-road context and explicit outer contact state. Only the
/// ordinary dry unbanked grounded branch enters this fixed tick adapter.
/// The future outer solver must detect/handle rail, flight, departure and
/// finish events; this adapter must not silently pretend they did not occur.
struct GroundedPassRoad: Codable, Equatable {
    let curvature, slope, vertical: Double
    var grip = 1.0, crossSlope = 0.0, impact = 0.0
    var railGap: Double? = nil
    var airborne = false, railContact = false, flightContact = false
    var banked = false, prototype = false, reverse = false
}

/// Tire flex and sliding memory are axle-specific. Actual wheel speeds have
/// one persistent owner, motion.frontWheel/rearWheel; the temporary tire
/// memory receives those speeds and writes them back through PassMotion.
struct GroundedScrubMemory: Codable, Equatable {
    var frontFlex = 0.0, rearFlex = 0.0
    var frontSlide = 0.0, rearSlide = 0.0

    init() {}
    init(_ state: PassTireState) {
        frontFlex = state.front.flex; rearFlex = state.rear.flex
        frontSlide = state.front.slide; rearSlide = state.rear.slide
    }
    func tires(frontWheel: Double, rearWheel: Double) -> PassTireState {
        .init(front: .init(wheel: frontWheel, flex: frontFlex, slide: frontSlide),
              rear: .init(wheel: rearWheel, flex: rearFlex, slide: rearSlide))
    }
}

/// Original retained d.ax,d.ay, front/rear force/limit/slip outputs.
/// The next loadAxles call consumes the prior acceleration, not a freshly
/// calculated acceleration; yawMoment itself is a step receipt, not history.
struct GroundedForceHistory: Codable, Equatable {
    var front = PassAxleForces(fx: 0, fy: 0, limit: 0, slip: 0, longSlip: 0)
    var rear = PassAxleForces(fx: 0, fy: 0, limit: 0, slip: 0, longSlip: 0)
    var ax = 0.0, ay = 0.0

    init() {}
    init(_ forces: PassTireForces) {
        front = forces.front; rear = forces.rear; ax = forces.ax; ay = forces.ay
    }
}

/// Complete value history of this narrow fixed-tick component. No geometry,
/// render state, score, timers or unvalidated player/world authority here.
struct GroundedPassState: Codable, Equatable {
    let vehicleID: Int
    let handling: String
    var tick = 0
    var motion = PassMotionState()
    var assists = PassAssistState()
    var drivetrain = PassDrivetrainState()
    var suspension = PassSuspensionState()
    var scrub = GroundedScrubMemory()
    var force = GroundedForceHistory()

    /// Equivalent fresh initVehicle state for a specified ordinary pose.
    /// No prior contact/flight restoration or arbitrary tuned fields.
    static func fresh(vehicleID: Int, handling: String, v: Double = 0, vx: Double = 0,
                      x: Double = 0, s: Double = 0, yaw: Double? = nil) throws -> GroundedPassState {
        guard sessionRange(v, 0...500), sessionRange(vx, -500...500),
              sessionRange(x, -1000...1000), sessionRange(s, 0...10_000_000),
              yaw.map({ sessionRange($0, -Double.pi...Double.pi) }) ?? true
        else { throw GroundedPassError.invalidState }
        let heading = atan2(vx, v)
        let actualYaw = yaw ?? heading
        let u = v * cos(actualYaw) + vx * sin(actualYaw)
        let w = vx * cos(actualYaw) - v * sin(actualYaw)
        let rawSlip = actualYaw - heading
        let slip = rawSlip > Double.pi ? rawSlip - 2 * Double.pi
            : rawSlip < -Double.pi ? rawSlip + 2 * Double.pi : rawSlip
        var state = GroundedPassState(vehicleID: vehicleID, handling: handling)
        state.motion = .init(v: v, vx: vx, x: x, s: s, yaw: actualYaw,
                             heading: heading, slip: slip, longitudinal: u, lateral: w,
                             frontWheel: u, rearWheel: u)
        return state
    }
}

struct GroundedBodyEntry: Codable, Equatable {
    let longitudinal, lateral, frontWheel, rearWheel: Double
    let wheelSynchronized: Bool
}

/// Development-stage witness at each actual seam in the original sequence.
/// Values are typed component results, not independently estimated metrics.
struct GroundedPassReceipt: Codable, Equatable {
    let body: GroundedBodyEntry
    let assists: PassAssistState
    let drivetrain: PassDrivetrainState
    let load: PassSuspensionState
    let tire: PassTireForces
    let scrub: GroundedScrubMemory
    let frontWheel, rearWheel, newYawRate: Double
    let suspension: PassSuspensionState
}

/// Adapter-owned exact stock inertia for original moment/inertia*dt.
/// The component owning tire forces already computes yawMoment; do not
/// recalculate force combination or stock profile parameters at runtime.
struct PassSessionProfile {
    let name: String
    let inertia: Double
}

/// Actual passCrest vertical state. A fresh explicitly scoped practice
/// session owns this optional state; it is not an input/checkpoint format.
struct CanyonCrestState: Codable, Equatable {
    var airborne = false
    var airY = 0.0, airV = 0.0
    var landings = 0
}

struct GroundedPassSession {
    let vehicleID: Int
    let configuration: GroundedPassConfiguration
    private let setup: PassSessionProfile
    private let assist: PassAssists
    private let transmission: PassDrivetrain
    private let tire: PassTires
    private let springs: PassSuspension
    private let motion: PassMotion
    private(set) var state: GroundedPassState
    private(set) var crest: CanyonCrestState?
    private let allowsPracticePureRoll: Bool
    private let referenceTrig: PassReferenceTrig
    private var pendingCrest: (from: Double, road: GroundedPassRoad)?
    var vehicleName: String { setup.name }

    init(vehicleID: Int, configuration: GroundedPassConfiguration,
         initial: GroundedPassState? = nil, allowsPracticeFlight: Bool = false,
         allowsPracticePureRoll: Bool = false, referenceTrig: PassReferenceTrig = .platform) throws {
        guard referenceTrig == .platform || allowsPracticePureRoll else { throw GroundedPassError.unsupportedMode }
        guard !allowsPracticePureRoll || allowsPracticeFlight else { throw GroundedPassError.unsupportedMode }
        guard !allowsPracticeFlight || (initial == nil && vehicleID == 31 && configuration.handling == .sport &&
              configuration.practice && configuration.resolvedRailHistory && configuration.assistMode.speedAssist == 1 &&
              configuration.assistMode.lockAssist == 1 && configuration.assistMode.counterAssist == 1)
        else { throw GroundedPassError.unsupportedMode }
        guard PassSessionData.profiles.indices.contains(vehicleID) else { throw GroundedPassError.unknownStockVehicle }
        let profile = PassSessionData.profiles[vehicleID]
        let controls = try PassAssists(vehicleID: vehicleID, mode: configuration.assistMode)
        let drive = try PassDrivetrain(vehicleID: vehicleID, mode: configuration.drivetrainMode)
        let tires = try PassTires(vehicleID: vehicleID, mode: configuration.drivetrainMode, referenceTrig: referenceTrig)
        let suspension = try PassSuspension(vehicleID: vehicleID, mode: configuration.drivetrainMode)
        let translator = try PassMotion(vehicleID: vehicleID, mode: configuration.motionMode, referenceTrig: referenceTrig)
        guard [controls.vehicleName,drive.vehicleName,tires.vehicleName,suspension.vehicleName,
               translator.vehicleName].allSatisfy({ $0 == profile.name })
        else { throw GroundedPassError.invalidState }
        let start: GroundedPassState
        if let initial = initial { start = initial }
        else { start = try GroundedPassState.fresh(vehicleID: vehicleID, handling: configuration.handling.rawValue) }
        self.vehicleID = vehicleID; self.configuration = configuration
        setup = profile; assist = controls; transmission = drive
        tire = tires; springs = suspension; motion = translator; state = start
        crest = allowsPracticeFlight ? CanyonCrestState() : nil
        self.allowsPracticePureRoll = allowsPracticePureRoll
        self.referenceTrig = referenceTrig
        try validateIdentityAndGround(state)
    }

    private func validateIdentityAndGround(_ current: GroundedPassState) throws {
        guard current.vehicleID == vehicleID, current.handling == configuration.handling.rawValue,
              (0...10_000_000).contains(current.tick) else { throw GroundedPassError.invalidState }
        let s = current.suspension
        // Previous flight/contact history is explicitly outside this first
        // end-to-end gate, even though PassSuspension can evaluate isolated
        // flight callbacks. No reset of supplied history is performed.
        // True current pure roll remains admitted only by the explicit
        // restricted flight scope. End-over-end/combined body stays refused.
        guard s.tumblePitch == 0, s.endRate == 0,
              allowsPracticePureRoll ? sessionRange(s.tumbleRoll, -Double.pi...Double.pi) && sessionRange(s.bankRate, -100...100)
                 : (s.tumbleRoll == 0 && s.bankRate == 0)
        else { throw GroundedPassError.unsupportedContact }
        if crest == nil {
            guard [s.airPitch,s.airTime,s.flightAngle,s.flightRate,s.wheelImpulse,
                   s.preLanding,s.landing,s.touchSpeed].allSatisfy({ $0 == 0 })
            else { throw GroundedPassError.unsupportedContact }
        }
        // In the explicitly admitted flight slices a landing's entire
        // retained suspension history is owned by the same components.
        // Never erase it just to pass the original grounded-only guard.
        let f = current.force
        guard [f.ax,f.ay,f.front.fx,f.front.fy,f.front.limit,f.front.slip,f.front.longSlip,
               f.rear.fx,f.rear.fy,f.rear.limit,f.rear.slip,f.rear.longSlip].allSatisfy({ $0.isFinite }),
              f.front.limit >= 0, f.rear.limit >= 0 else { throw GroundedPassError.invalidState }
    }

    /// The original solo driveCourse kinematic reverse branch returns before
    /// stepVehicle/passCrest. Forward wheel/spring/gear memories must survive
    /// intact for the first ordinary tick after backing. The outer ride still
    /// applies arrival curvature/rail contact and commits the same fixed tick.
    mutating func stepPracticeBacking(speed: Double, steer: Double, curvature: Double) throws {
        guard configuration.practice, configuration.resolvedRailHistory,
              configuration.handling == .sport, vehicleID == 31, crest?.airborne != true, pendingCrest == nil else { throw GroundedPassError.unsupportedMode }
        try validateIdentityAndGround(state)
        let p = state.motion
        guard speed.isFinite, speed > 0, speed <= 5, sessionRange(steer, -1...1),
              sessionRange(curvature, -0.1...0.1), p.s.isFinite, p.s > 0,
              p.x.isFinite, p.yaw.isFinite else { throw GroundedPassError.invalidContext }
        let ds = -speed * TickClock.stepSeconds
        let turn = ds * (tan(0.5 * steer) / 2.65 - curvature)
        let yaw = min(0.95, max(-0.95, p.yaw + turn))
        let advance = ds * cos(yaw)
        var next = state
        if -advance >= p.s {
            // Clip the projected station displacement, not the tyre's path.
            let fraction = p.s / -advance
            next.motion.x += ds * sin(yaw) * fraction
            next.motion.yaw = min(0.95, max(-0.95, p.yaw + turn * fraction))
            next.motion.s = 0
        } else {
            next.motion.yaw = yaw
            next.motion.x += ds * sin(yaw)
            next.motion.s += advance
        }
        next.motion.v = 0; next.motion.vx = 0
        next.motion.heading = 0; next.motion.slip = 0
        next.motion.longitudinal = 0; next.motion.lateral = 0; next.motion.yawRate = 0
        next.assists.steer = steer
        next.tick += 1
        try validateIdentityAndGround(next)
        state = next
    }

    /// The outer Canyon practice adapter owns impact, cooldown and hit
    /// history. It projects the exact just-computed body into a rail
    /// state; this method verifies that projection and runs the qualified
    /// contact primitive ONCE, applying only the fields it actually owns.
    /// No arbitrary state replacement, repeated contact, or wheel/reset
    /// shortcut. Both values are committed atomically on success.
    mutating func resolveGroundedRail(_ handler: CanyonRailContact, state rail: inout PassRailState,
                                      input: PassRailInput) throws -> PassRailResolution {
        guard configuration.resolvedRailHistory, handler.vehicleID == vehicleID, pendingCrest == nil else {
            throw GroundedPassError.unsupportedContact
        }
        try validateIdentityAndGround(state)
        let p = state.motion, r = rail.body, d = rail.dynamics, s = state.suspension
        guard r.s == p.s, r.x == p.x, r.v == p.v, r.vx == p.vx, r.yaw == p.yaw,
              r.heading == p.heading, r.slip == p.slip,
              r.rollRate == s.rollRate, r.pitchRate == s.pitchRate,
              r.airborne == (crest?.airborne ?? false), !r.prototype,
              r.bodyContact == (!r.airborne && (s.tumbleRoll != 0 || s.bankRate != 0)), r.tumbleRoll == s.tumbleRoll,
              r.tumblePitch == s.tumblePitch,
              d.yawRate == p.yawRate, d.longitudinal == p.longitudinal, d.lateral == p.lateral,
              d.frontFlex == state.scrub.frontFlex, d.rearFlex == state.scrub.rearFlex
        else { throw GroundedPassError.invalidState }
        var candidate = rail
        let result = try handler.resolve(state: &candidate, input: input, allowsUprightAirborne: crest != nil, allowsPureRoll: allowsPracticePureRoll)
        let body = candidate.body, dynamics = candidate.dynamics
        guard body.s == p.s, body.yaw == p.yaw,
              dynamics.frontFlex == d.frontFlex, dynamics.rearFlex == d.rearFlex
        else { throw GroundedPassError.invalidState }
        var next = state
        next.motion.x = body.x; next.motion.v = body.v; next.motion.vx = body.vx
        next.motion.heading = body.heading; next.motion.slip = body.slip
        next.motion.yawRate = dynamics.yawRate
        next.motion.longitudinal = dynamics.longitudinal; next.motion.lateral = dynamics.lateral
        next.suspension.rollRate = body.rollRate; next.suspension.pitchRate = body.pitchRate
        try validateIdentityAndGround(next)
        state = next
        rail = candidate
        return result
    }

    #if HIGHWAY_NATIVE_SAFFRON_ROUTE
    mutating func resolveGroundedRail(_ handler: SaffronRailContact, state rail: inout PassRailState,
                                      input: PassRailInput) throws -> PassRailResolution {
        guard configuration.resolvedRailHistory, handler.vehicleID == vehicleID, pendingCrest == nil else {
            throw GroundedPassError.unsupportedContact
        }
        try validateIdentityAndGround(state)
        let p = state.motion, r = rail.body, d = rail.dynamics, s = state.suspension
        guard r.s == p.s, r.x == p.x, r.v == p.v, r.vx == p.vx, r.yaw == p.yaw,
              r.heading == p.heading, r.slip == p.slip,
              r.rollRate == s.rollRate, r.pitchRate == s.pitchRate,
              r.airborne == (crest?.airborne ?? false), !r.prototype,
              r.bodyContact == (!r.airborne && (s.tumbleRoll != 0 || s.bankRate != 0)), r.tumbleRoll == s.tumbleRoll,
              r.tumblePitch == s.tumblePitch,
              d.yawRate == p.yawRate, d.longitudinal == p.longitudinal, d.lateral == p.lateral,
              d.frontFlex == state.scrub.frontFlex, d.rearFlex == state.scrub.rearFlex
        else { throw GroundedPassError.invalidState }
        var candidate = rail
        let result = try handler.resolve(state: &candidate, input: input, allowsUprightAirborne: crest != nil, allowsPureRoll: allowsPracticePureRoll)
        let body = candidate.body, dynamics = candidate.dynamics
        guard body.s == p.s, body.yaw == p.yaw,
              dynamics.frontFlex == d.frontFlex, dynamics.rearFlex == d.rearFlex
        else { throw GroundedPassError.invalidState }
        var next = state
        next.motion.x = body.x; next.motion.v = body.v; next.motion.vx = body.vx
        next.motion.heading = body.heading; next.motion.slip = body.slip
        next.motion.yawRate = dynamics.yawRate
        next.motion.longitudinal = dynamics.longitudinal; next.motion.lateral = dynamics.lateral
        next.suspension.rollRate = body.rollRate; next.suspension.pitchRate = body.pitchRate
        try validateIdentityAndGround(next)
        state = next
        rail = candidate
        return result
    }

    #endif
    #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
    mutating func resolveGroundedRail(_ handler: FoxfireRailContact, state rail: inout PassRailState,
                                      input: PassRailInput) throws -> PassRailResolution {
        guard configuration.resolvedRailHistory, handler.vehicleID == vehicleID, pendingCrest == nil else {
            throw GroundedPassError.unsupportedContact
        }
        try validateIdentityAndGround(state)
        let p = state.motion, r = rail.body, d = rail.dynamics, s = state.suspension
        guard r.s == p.s, r.x == p.x, r.v == p.v, r.vx == p.vx, r.yaw == p.yaw,
              r.heading == p.heading, r.slip == p.slip,
              r.rollRate == s.rollRate, r.pitchRate == s.pitchRate,
              r.airborne == (crest?.airborne ?? false), !r.prototype,
              r.bodyContact == (!r.airborne && (s.tumbleRoll != 0 || s.bankRate != 0)), r.tumbleRoll == s.tumbleRoll,
              r.tumblePitch == s.tumblePitch,
              d.yawRate == p.yawRate, d.longitudinal == p.longitudinal, d.lateral == p.lateral,
              d.frontFlex == state.scrub.frontFlex, d.rearFlex == state.scrub.rearFlex
        else { throw GroundedPassError.invalidState }
        var candidate = rail
        let result = try handler.resolve(state: &candidate, input: input, allowsUprightAirborne: crest != nil, allowsPureRoll: allowsPracticePureRoll)
        let body = candidate.body, dynamics = candidate.dynamics
        guard body.s == p.s, body.yaw == p.yaw,
              dynamics.frontFlex == d.frontFlex, dynamics.rearFlex == d.rearFlex
        else { throw GroundedPassError.invalidState }
        var next = state
        next.motion.x = body.x; next.motion.v = body.v; next.motion.vx = body.vx
        next.motion.heading = body.heading; next.motion.slip = body.slip
        next.motion.yawRate = dynamics.yawRate
        next.motion.longitudinal = dynamics.longitudinal; next.motion.lateral = dynamics.lateral
        next.suspension.rollRate = body.rollRate; next.suspension.pitchRate = body.pitchRate
        try validateIdentityAndGround(next)
        state = next
        rail = candidate
        return result
    }

    #endif
    #if HIGHWAY_NATIVE_PEARL_ROUTE
    mutating func resolveGroundedRail(_ handler: PearlRailContact, state rail: inout PassRailState,
                                      input: PassRailInput) throws -> PassRailResolution {
        guard configuration.resolvedRailHistory, handler.vehicleID == vehicleID, pendingCrest == nil else {
            throw GroundedPassError.unsupportedContact
        }
        try validateIdentityAndGround(state)
        let p = state.motion, r = rail.body, d = rail.dynamics, s = state.suspension
        guard r.s == p.s, r.x == p.x, r.v == p.v, r.vx == p.vx, r.yaw == p.yaw,
              r.heading == p.heading, r.slip == p.slip,
              r.rollRate == s.rollRate, r.pitchRate == s.pitchRate,
              r.airborne == (crest?.airborne ?? false), !r.prototype,
              r.bodyContact == (!r.airborne && (s.tumbleRoll != 0 || s.bankRate != 0)), r.tumbleRoll == s.tumbleRoll,
              r.tumblePitch == s.tumblePitch,
              d.yawRate == p.yawRate, d.longitudinal == p.longitudinal, d.lateral == p.lateral,
              d.frontFlex == state.scrub.frontFlex, d.rearFlex == state.scrub.rearFlex
        else { throw GroundedPassError.invalidState }
        var candidate = rail
        let result = try handler.resolve(state: &candidate, input: input, allowsUprightAirborne: crest != nil, allowsPureRoll: allowsPracticePureRoll)
        let body = candidate.body, dynamics = candidate.dynamics
        guard body.s == p.s, body.yaw == p.yaw,
              dynamics.frontFlex == d.frontFlex, dynamics.rearFlex == d.rearFlex
        else { throw GroundedPassError.invalidState }
        var next = state
        next.motion.x = body.x; next.motion.v = body.v; next.motion.vx = body.vx
        next.motion.heading = body.heading; next.motion.slip = body.slip
        next.motion.yawRate = dynamics.yawRate
        next.motion.longitudinal = dynamics.longitudinal; next.motion.lateral = dynamics.lateral
        next.suspension.rollRate = body.rollRate; next.suspension.pitchRate = body.pitchRate
        try validateIdentityAndGround(next)
        state = next
        rail = candidate
        return result
    }

    #endif
    #if HIGHWAY_NATIVE_VIOLET_ROUTE
    mutating func resolveGroundedRail(_ handler: VioletRailContact, state rail: inout PassRailState,
                                      input: PassRailInput) throws -> PassRailResolution {
        guard configuration.resolvedRailHistory, handler.vehicleID == vehicleID, pendingCrest == nil else {
            throw GroundedPassError.unsupportedContact
        }
        try validateIdentityAndGround(state)
        let p = state.motion, r = rail.body, d = rail.dynamics, s = state.suspension
        guard r.s == p.s, r.x == p.x, r.v == p.v, r.vx == p.vx, r.yaw == p.yaw,
              r.heading == p.heading, r.slip == p.slip,
              r.rollRate == s.rollRate, r.pitchRate == s.pitchRate,
              r.airborne == (crest?.airborne ?? false), !r.prototype,
              r.bodyContact == (!r.airborne && (s.tumbleRoll != 0 || s.bankRate != 0)), r.tumbleRoll == s.tumbleRoll,
              r.tumblePitch == s.tumblePitch,
              d.yawRate == p.yawRate, d.longitudinal == p.longitudinal, d.lateral == p.lateral,
              d.frontFlex == state.scrub.frontFlex, d.rearFlex == state.scrub.rearFlex
        else { throw GroundedPassError.invalidState }
        var candidate = rail
        let result = try handler.resolve(state: &candidate, input: input, allowsUprightAirborne: crest != nil, allowsPureRoll: allowsPracticePureRoll)
        let body = candidate.body, dynamics = candidate.dynamics
        guard body.s == p.s, body.yaw == p.yaw,
              dynamics.frontFlex == d.frontFlex, dynamics.rearFlex == d.rearFlex
        else { throw GroundedPassError.invalidState }
        var next = state
        next.motion.x = body.x; next.motion.v = body.v; next.motion.vx = body.vx
        next.motion.heading = body.heading; next.motion.slip = body.slip
        next.motion.yawRate = dynamics.yawRate
        next.motion.longitudinal = dynamics.longitudinal; next.motion.lateral = dynamics.lateral
        next.suspension.rollRate = body.rollRate; next.suspension.pitchRate = body.pitchRate
        try validateIdentityAndGround(next)
        state = next
        rail = candidate
        return result
    }

    #endif
    #if HIGHWAY_NATIVE_ORCHARD_ROUTE
    mutating func resolveGroundedRail(_ handler: OrchardRailContact, state rail: inout PassRailState,
                                      input: PassRailInput) throws -> PassRailResolution {
        guard configuration.resolvedRailHistory, handler.vehicleID == vehicleID, pendingCrest == nil else {
            throw GroundedPassError.unsupportedContact
        }
        try validateIdentityAndGround(state)
        let p = state.motion, r = rail.body, d = rail.dynamics, s = state.suspension
        guard r.s == p.s, r.x == p.x, r.v == p.v, r.vx == p.vx, r.yaw == p.yaw,
              r.heading == p.heading, r.slip == p.slip,
              r.rollRate == s.rollRate, r.pitchRate == s.pitchRate,
              r.airborne == (crest?.airborne ?? false), !r.prototype,
              r.bodyContact == (!r.airborne && (s.tumbleRoll != 0 || s.bankRate != 0)), r.tumbleRoll == s.tumbleRoll,
              r.tumblePitch == s.tumblePitch,
              d.yawRate == p.yawRate, d.longitudinal == p.longitudinal, d.lateral == p.lateral,
              d.frontFlex == state.scrub.frontFlex, d.rearFlex == state.scrub.rearFlex
        else { throw GroundedPassError.invalidState }
        var candidate = rail
        let result = try handler.resolve(state: &candidate, input: input, allowsUprightAirborne: crest != nil, allowsPureRoll: allowsPracticePureRoll)
        let body = candidate.body, dynamics = candidate.dynamics
        guard body.s == p.s, body.yaw == p.yaw,
              dynamics.frontFlex == d.frontFlex, dynamics.rearFlex == d.rearFlex
        else { throw GroundedPassError.invalidState }
        var next = state
        next.motion.x = body.x; next.motion.v = body.v; next.motion.vx = body.vx
        next.motion.heading = body.heading; next.motion.slip = body.slip
        next.motion.yawRate = dynamics.yawRate
        next.motion.longitudinal = dynamics.longitudinal; next.motion.lateral = dynamics.lateral
        next.suspension.rollRate = body.rollRate; next.suspension.pitchRate = body.pitchRate
        try validateIdentityAndGround(next)
        state = next
        rail = candidate
        return result
    }

    #endif
    #if HIGHWAY_NATIVE_AURORA_ROUTE
    mutating func resolveGroundedRail(_ handler: AuroraRailContact, state rail: inout PassRailState,
                                      input: PassRailInput) throws -> PassRailResolution {
        guard configuration.resolvedRailHistory, handler.vehicleID == vehicleID, pendingCrest == nil else {
            throw GroundedPassError.unsupportedContact
        }
        try validateIdentityAndGround(state)
        let p = state.motion, r = rail.body, d = rail.dynamics, s = state.suspension
        guard r.s == p.s, r.x == p.x, r.v == p.v, r.vx == p.vx, r.yaw == p.yaw,
              r.heading == p.heading, r.slip == p.slip,
              r.rollRate == s.rollRate, r.pitchRate == s.pitchRate,
              r.airborne == (crest?.airborne ?? false), !r.prototype,
              r.bodyContact == (!r.airborne && (s.tumbleRoll != 0 || s.bankRate != 0)), r.tumbleRoll == s.tumbleRoll,
              r.tumblePitch == s.tumblePitch,
              d.yawRate == p.yawRate, d.longitudinal == p.longitudinal, d.lateral == p.lateral,
              d.frontFlex == state.scrub.frontFlex, d.rearFlex == state.scrub.rearFlex
        else { throw GroundedPassError.invalidState }
        var candidate = rail
        let result = try handler.resolve(state: &candidate, input: input, allowsUprightAirborne: crest != nil, allowsPureRoll: allowsPracticePureRoll)
        let body = candidate.body, dynamics = candidate.dynamics
        guard body.s == p.s, body.yaw == p.yaw,
              dynamics.frontFlex == d.frontFlex, dynamics.rearFlex == d.rearFlex
        else { throw GroundedPassError.invalidState }
        var next = state
        next.motion.x = body.x; next.motion.v = body.v; next.motion.vx = body.vx
        next.motion.heading = body.heading; next.motion.slip = body.slip
        next.motion.yawRate = dynamics.yawRate
        next.motion.longitudinal = dynamics.longitudinal; next.motion.lateral = dynamics.lateral
        next.suspension.rollRate = body.rollRate; next.suspension.pitchRate = body.pitchRate
        try validateIdentityAndGround(next)
        state = next
        rail = candidate
        return result
    }

    #endif
    #if HIGHWAY_NATIVE_EMBER_ROUTE
    mutating func resolveGroundedRail(_ handler: EmberRailContact, state rail: inout PassRailState,
                                      input: PassRailInput) throws -> PassRailResolution {
        guard configuration.resolvedRailHistory, handler.vehicleID == vehicleID, pendingCrest == nil else {
            throw GroundedPassError.unsupportedContact
        }
        try validateIdentityAndGround(state)
        let p = state.motion, r = rail.body, d = rail.dynamics, s = state.suspension
        guard r.s == p.s, r.x == p.x, r.v == p.v, r.vx == p.vx, r.yaw == p.yaw,
              r.heading == p.heading, r.slip == p.slip,
              r.rollRate == s.rollRate, r.pitchRate == s.pitchRate,
              r.airborne == (crest?.airborne ?? false), !r.prototype,
              r.bodyContact == (!r.airborne && (s.tumbleRoll != 0 || s.bankRate != 0)), r.tumbleRoll == s.tumbleRoll,
              r.tumblePitch == s.tumblePitch,
              d.yawRate == p.yawRate, d.longitudinal == p.longitudinal, d.lateral == p.lateral,
              d.frontFlex == state.scrub.frontFlex, d.rearFlex == state.scrub.rearFlex
        else { throw GroundedPassError.invalidState }
        var candidate = rail
        let result = try handler.resolve(state: &candidate, input: input, allowsUprightAirborne: crest != nil, allowsPureRoll: allowsPracticePureRoll)
        let body = candidate.body, dynamics = candidate.dynamics
        guard body.s == p.s, body.yaw == p.yaw,
              dynamics.frontFlex == d.frontFlex, dynamics.rearFlex == d.rearFlex
        else { throw GroundedPassError.invalidState }
        var next = state
        next.motion.x = body.x; next.motion.v = body.v; next.motion.vx = body.vx
        next.motion.heading = body.heading; next.motion.slip = body.slip
        next.motion.yawRate = dynamics.yawRate
        next.motion.longitudinal = dynamics.longitudinal; next.motion.lateral = dynamics.lateral
        next.suspension.rollRate = body.rollRate; next.suspension.pitchRate = body.pitchRate
        try validateIdentityAndGround(next)
        state = next
        rail = candidate
        return result
    }

    #endif

    /// Exact pinned passCrest order, called once after stepVehicle and
    /// before the arrival guardrail. Upright-only mode still admits only
    /// height<=0 touchdown and refuses roll initiation. The separate pure
    /// roll capability follows actual continuous-support low-side contact;
    /// dual-axis/endwise contact remains unsupported.
    mutating func advancePracticeCrest(route: CanyonPassRoute) throws {
        guard var flight = crest, let pending = pendingCrest else { throw GroundedPassError.unsupportedContact }
        try validateIdentityAndGround(state)
        let from = pending.from, departure = try route.context(at: from), road = pending.road
        guard road.curvature == departure.curvature, road.slope == departure.grade,
              road.vertical == departure.vertical, road.crossSlope == departure.crossSlope else {
            throw GroundedPassError.invalidContext
        }
        var next = state
        let dt = TickClock.stepSeconds, gravity = PassSuspension.gravity
        let speed = next.motion.v
        let wouldLift = !flight.airborne && speed > 19 && departure.vertical * speed * speed < -1.08 * gravity && next.suspension.support < 0.3
        if wouldLift {
            guard !flight.airborne, allowsPracticePureRoll || next.suspension.rollRate == 0 else { throw GroundedPassError.unsupportedContact }
            flight.airborne = true
            flight.airV = next.motion.v * departure.grade + min(0.37, max(0, next.suspension.heaveRate))
            try springs.liftOff(state: &next.suspension, grade: referenceTrig.atan(departure.grade))
        }
        if flight.airborne {
            let grade = try route.grade(at: next.motion.s)
            flight.airY += try route.height(at: from) - route.height(at: next.motion.s) + (flight.airV - 0.5 * gravity * dt) * dt
            flight.airV -= gravity * dt
            try springs.airborneRotation(state: &next.suspension,
                input: .init(speed: next.motion.v, airV: flight.airV, grade: referenceTrig.atan(grade)), dt: dt)
            try validateIdentityAndGround(next)
            let closing = grade * next.motion.v - flight.airV
            let touches = allowsPracticePureRoll
                ? try springs.pureRollTouches(state:next.suspension,height:flight.airY,closing:closing)
                : flight.airY <= 0
            if touches {
                if next.suspension.airTime > 0.09 { flight.landings += 1 }
                let retain = 1 - (try springs.touchdown(state: &next.suspension,
                    input: .init(closing: closing, pitchError: next.suspension.airPitch, slip: next.motion.slip)))
                // Translation and body velocity history were already
                // integrated; original touchdown attenuates only v and vx.
                next.motion.v *= retain; next.motion.vx *= retain
                flight.airV = 0; flight.airY = 0; flight.airborne = false
            }
        } else {
            next.suspension.airPitch *= exp(-dt * 12)
        }
        guard flight.airY.isFinite, flight.airV.isFinite, flight.airY >= 0 else { throw GroundedPassError.invalidState }
        try validateIdentityAndGround(next)
        state = next; crest = flight; pendingCrest = nil
    }

    #if HIGHWAY_NATIVE_SAFFRON_ROUTE && HIGHWAY_NATIVE_SAFFRON_UPRIGHT
    mutating func advancePracticeCrest(route: SaffronPassRoute) throws {
        guard var flight = crest, let pending = pendingCrest else { throw GroundedPassError.unsupportedContact }
        try validateIdentityAndGround(state)
        let from = pending.from, departure = try route.context(at: from), road = pending.road
        guard road.curvature == departure.curvature, road.slope == departure.grade,
              road.vertical == departure.vertical, road.crossSlope == departure.crossSlope else {
            throw GroundedPassError.invalidContext
        }
        var next = state
        let dt = TickClock.stepSeconds, gravity = PassSuspension.gravity
        let speed = next.motion.v
        let wouldLift = !flight.airborne && speed > 19 && departure.vertical * speed * speed < -1.08 * gravity && next.suspension.support < 0.3
        if wouldLift {
            guard !flight.airborne, allowsPracticePureRoll || next.suspension.rollRate == 0 else { throw GroundedPassError.unsupportedContact }
            flight.airborne = true
            flight.airV = next.motion.v * departure.grade + min(0.37, max(0, next.suspension.heaveRate))
            try springs.liftOff(state: &next.suspension, grade: referenceTrig.atan(departure.grade))
        }
        if flight.airborne {
            let grade = try route.grade(at: next.motion.s)
            flight.airY += try route.height(at: from) - route.height(at: next.motion.s) + (flight.airV - 0.5 * gravity * dt) * dt
            flight.airV -= gravity * dt
            try springs.airborneRotation(state: &next.suspension,
                input: .init(speed: next.motion.v, airV: flight.airV, grade: referenceTrig.atan(grade)), dt: dt)
            try validateIdentityAndGround(next)
            let closing = grade * next.motion.v - flight.airV
            let touches = allowsPracticePureRoll
                ? try springs.pureRollTouches(state:next.suspension,height:flight.airY,closing:closing)
                : flight.airY <= 0
            if touches {
                if next.suspension.airTime > 0.09 { flight.landings += 1 }
                let retain = 1 - (try springs.touchdown(state: &next.suspension,
                    input: .init(closing: closing, pitchError: next.suspension.airPitch, slip: next.motion.slip)))
                // Translation and body velocity history were already
                // integrated; original touchdown attenuates only v and vx.
                next.motion.v *= retain; next.motion.vx *= retain
                flight.airV = 0; flight.airY = 0; flight.airborne = false
            }
        } else {
            next.suspension.airPitch *= exp(-dt * 12)
        }
        guard flight.airY.isFinite, flight.airV.isFinite, flight.airY >= 0 else { throw GroundedPassError.invalidState }
        try validateIdentityAndGround(next)
        state = next; crest = flight; pendingCrest = nil
    }

    #endif
    #if HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_FOXFIRE_UPRIGHT
    mutating func advancePracticeCrest(route: FoxfirePassRoute) throws {
        guard var flight = crest, let pending = pendingCrest else { throw GroundedPassError.unsupportedContact }
        try validateIdentityAndGround(state)
        let from = pending.from, departure = try route.context(at: from), road = pending.road
        guard road.curvature == departure.curvature, road.slope == departure.grade,
              road.vertical == departure.vertical, road.crossSlope == departure.crossSlope else {
            throw GroundedPassError.invalidContext
        }
        var next = state
        let dt = TickClock.stepSeconds, gravity = PassSuspension.gravity
        let speed = next.motion.v
        let wouldLift = !flight.airborne && speed > 19 && departure.vertical * speed * speed < -1.08 * gravity && next.suspension.support < 0.3
        if wouldLift {
            guard !flight.airborne, allowsPracticePureRoll || next.suspension.rollRate == 0 else { throw GroundedPassError.unsupportedContact }
            flight.airborne = true
            flight.airV = next.motion.v * departure.grade + min(0.37, max(0, next.suspension.heaveRate))
            try springs.liftOff(state: &next.suspension, grade: referenceTrig.atan(departure.grade))
        }
        if flight.airborne {
            let grade = try route.grade(at: next.motion.s)
            flight.airY += try route.height(at: from) - route.height(at: next.motion.s) + (flight.airV - 0.5 * gravity * dt) * dt
            flight.airV -= gravity * dt
            try springs.airborneRotation(state: &next.suspension,
                input: .init(speed: next.motion.v, airV: flight.airV, grade: referenceTrig.atan(grade)), dt: dt)
            try validateIdentityAndGround(next)
            let closing = grade * next.motion.v - flight.airV
            let touches = allowsPracticePureRoll
                ? try springs.pureRollTouches(state:next.suspension,height:flight.airY,closing:closing)
                : flight.airY <= 0
            if touches {
                if next.suspension.airTime > 0.09 { flight.landings += 1 }
                let retain = 1 - (try springs.touchdown(state: &next.suspension,
                    input: .init(closing: closing, pitchError: next.suspension.airPitch, slip: next.motion.slip)))
                // Translation and body velocity history were already
                // integrated; original touchdown attenuates only v and vx.
                next.motion.v *= retain; next.motion.vx *= retain
                flight.airV = 0; flight.airY = 0; flight.airborne = false
            }
        } else {
            next.suspension.airPitch *= exp(-dt * 12)
        }
        guard flight.airY.isFinite, flight.airV.isFinite, flight.airY >= 0 else { throw GroundedPassError.invalidState }
        try validateIdentityAndGround(next)
        state = next; crest = flight; pendingCrest = nil
    }

    #endif
    #if HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_PEARL_UPRIGHT
    mutating func advancePracticeCrest(route: PearlPassRoute) throws {
        guard var flight = crest, let pending = pendingCrest else { throw GroundedPassError.unsupportedContact }
        try validateIdentityAndGround(state)
        let from = pending.from, departure = try route.context(at: from), road = pending.road
        guard road.curvature == departure.curvature, road.slope == departure.grade,
              road.vertical == departure.vertical, road.crossSlope == departure.crossSlope else {
            throw GroundedPassError.invalidContext
        }
        var next = state
        let dt = TickClock.stepSeconds, gravity = PassSuspension.gravity
        let speed = next.motion.v
        let wouldLift = !flight.airborne && speed > 19 && departure.vertical * speed * speed < -1.08 * gravity && next.suspension.support < 0.3
        if wouldLift {
            guard !flight.airborne, allowsPracticePureRoll || next.suspension.rollRate == 0 else { throw GroundedPassError.unsupportedContact }
            flight.airborne = true
            flight.airV = next.motion.v * departure.grade + min(0.37, max(0, next.suspension.heaveRate))
            try springs.liftOff(state: &next.suspension, grade: referenceTrig.atan(departure.grade))
        }
        if flight.airborne {
            let grade = try route.grade(at: next.motion.s)
            flight.airY += try route.height(at: from) - route.height(at: next.motion.s) + (flight.airV - 0.5 * gravity * dt) * dt
            flight.airV -= gravity * dt
            try springs.airborneRotation(state: &next.suspension,
                input: .init(speed: next.motion.v, airV: flight.airV, grade: referenceTrig.atan(grade)), dt: dt)
            try validateIdentityAndGround(next)
            let closing = grade * next.motion.v - flight.airV
            let touches = allowsPracticePureRoll
                ? try springs.pureRollTouches(state:next.suspension,height:flight.airY,closing:closing)
                : flight.airY <= 0
            if touches {
                if next.suspension.airTime > 0.09 { flight.landings += 1 }
                let retain = 1 - (try springs.touchdown(state: &next.suspension,
                    input: .init(closing: closing, pitchError: next.suspension.airPitch, slip: next.motion.slip)))
                // Translation and body velocity history were already
                // integrated; original touchdown attenuates only v and vx.
                next.motion.v *= retain; next.motion.vx *= retain
                flight.airV = 0; flight.airY = 0; flight.airborne = false
            }
        } else {
            next.suspension.airPitch *= exp(-dt * 12)
        }
        guard flight.airY.isFinite, flight.airV.isFinite, flight.airY >= 0 else { throw GroundedPassError.invalidState }
        try validateIdentityAndGround(next)
        state = next; crest = flight; pendingCrest = nil
    }

    #endif
    #if HIGHWAY_NATIVE_VIOLET_ROUTE && HIGHWAY_NATIVE_VIOLET_UPRIGHT
    mutating func advancePracticeCrest(route: VioletPassRoute) throws {
        guard var flight = crest, let pending = pendingCrest else { throw GroundedPassError.unsupportedContact }
        try validateIdentityAndGround(state)
        let from = pending.from, departure = try route.context(at: from), road = pending.road
        guard road.curvature == departure.curvature, road.slope == departure.grade,
              road.vertical == departure.vertical, road.crossSlope == departure.crossSlope else {
            throw GroundedPassError.invalidContext
        }
        var next = state
        let dt = TickClock.stepSeconds, gravity = PassSuspension.gravity
        let speed = next.motion.v
        let wouldLift = !flight.airborne && speed > 19 && departure.vertical * speed * speed < -1.08 * gravity && next.suspension.support < 0.3
        if wouldLift {
            guard !flight.airborne, allowsPracticePureRoll || next.suspension.rollRate == 0 else { throw GroundedPassError.unsupportedContact }
            flight.airborne = true
            flight.airV = next.motion.v * departure.grade + min(0.37, max(0, next.suspension.heaveRate))
            try springs.liftOff(state: &next.suspension, grade: referenceTrig.atan(departure.grade))
        }
        if flight.airborne {
            let grade = try route.grade(at: next.motion.s)
            flight.airY += try route.height(at: from) - route.height(at: next.motion.s) + (flight.airV - 0.5 * gravity * dt) * dt
            flight.airV -= gravity * dt
            try springs.airborneRotation(state: &next.suspension,
                input: .init(speed: next.motion.v, airV: flight.airV, grade: referenceTrig.atan(grade)), dt: dt)
            try validateIdentityAndGround(next)
            let closing = grade * next.motion.v - flight.airV
            let touches = allowsPracticePureRoll
                ? try springs.pureRollTouches(state:next.suspension,height:flight.airY,closing:closing)
                : flight.airY <= 0
            if touches {
                if next.suspension.airTime > 0.09 { flight.landings += 1 }
                let retain = 1 - (try springs.touchdown(state: &next.suspension,
                    input: .init(closing: closing, pitchError: next.suspension.airPitch, slip: next.motion.slip)))
                // Translation and body velocity history were already
                // integrated; original touchdown attenuates only v and vx.
                next.motion.v *= retain; next.motion.vx *= retain
                flight.airV = 0; flight.airY = 0; flight.airborne = false
            }
        } else {
            next.suspension.airPitch *= exp(-dt * 12)
        }
        guard flight.airY.isFinite, flight.airV.isFinite, flight.airY >= 0 else { throw GroundedPassError.invalidState }
        try validateIdentityAndGround(next)
        state = next; crest = flight; pendingCrest = nil
    }

    #endif
    #if HIGHWAY_NATIVE_ORCHARD_ROUTE && HIGHWAY_NATIVE_ORCHARD_UPRIGHT
    mutating func advancePracticeCrest(route: OrchardPassRoute) throws {
        guard var flight = crest, let pending = pendingCrest else { throw GroundedPassError.unsupportedContact }
        try validateIdentityAndGround(state)
        let from = pending.from, departure = try route.context(at: from), road = pending.road
        guard road.curvature == departure.curvature, road.slope == departure.grade,
              road.vertical == departure.vertical, road.crossSlope == departure.crossSlope else {
            throw GroundedPassError.invalidContext
        }
        var next = state
        let dt = TickClock.stepSeconds, gravity = PassSuspension.gravity
        let speed = next.motion.v
        let wouldLift = !flight.airborne && speed > 19 && departure.vertical * speed * speed < -1.08 * gravity && next.suspension.support < 0.3
        if wouldLift {
            guard !flight.airborne, allowsPracticePureRoll || next.suspension.rollRate == 0 else { throw GroundedPassError.unsupportedContact }
            flight.airborne = true
            flight.airV = next.motion.v * departure.grade + min(0.37, max(0, next.suspension.heaveRate))
            try springs.liftOff(state: &next.suspension, grade: referenceTrig.atan(departure.grade))
        }
        if flight.airborne {
            let grade = try route.grade(at: next.motion.s)
            flight.airY += try route.height(at: from) - route.height(at: next.motion.s) + (flight.airV - 0.5 * gravity * dt) * dt
            flight.airV -= gravity * dt
            try springs.airborneRotation(state: &next.suspension,
                input: .init(speed: next.motion.v, airV: flight.airV, grade: referenceTrig.atan(grade)), dt: dt)
            try validateIdentityAndGround(next)
            let closing = grade * next.motion.v - flight.airV
            let touches = allowsPracticePureRoll
                ? try springs.pureRollTouches(state:next.suspension,height:flight.airY,closing:closing)
                : flight.airY <= 0
            if touches {
                if next.suspension.airTime > 0.09 { flight.landings += 1 }
                let retain = 1 - (try springs.touchdown(state: &next.suspension,
                    input: .init(closing: closing, pitchError: next.suspension.airPitch, slip: next.motion.slip)))
                // Translation and body velocity history were already
                // integrated; original touchdown attenuates only v and vx.
                next.motion.v *= retain; next.motion.vx *= retain
                flight.airV = 0; flight.airY = 0; flight.airborne = false
            }
        } else {
            next.suspension.airPitch *= exp(-dt * 12)
        }
        guard flight.airY.isFinite, flight.airV.isFinite, flight.airY >= 0 else { throw GroundedPassError.invalidState }
        try validateIdentityAndGround(next)
        state = next; crest = flight; pendingCrest = nil
    }

    #endif
    #if HIGHWAY_NATIVE_AURORA_ROUTE && HIGHWAY_NATIVE_AURORA_UPRIGHT
    mutating func advancePracticeCrest(route: AuroraPassRoute) throws {
        guard var flight = crest, let pending = pendingCrest else { throw GroundedPassError.unsupportedContact }
        try validateIdentityAndGround(state)
        let from = pending.from, departure = try route.context(at: from), road = pending.road
        guard road.curvature == departure.curvature, road.slope == departure.grade,
              road.vertical == departure.vertical, road.crossSlope == departure.crossSlope else {
            throw GroundedPassError.invalidContext
        }
        var next = state
        let dt = TickClock.stepSeconds, gravity = PassSuspension.gravity
        let speed = next.motion.v
        let wouldLift = !flight.airborne && speed > 19 && departure.vertical * speed * speed < -1.08 * gravity && next.suspension.support < 0.3
        if wouldLift {
            guard !flight.airborne, allowsPracticePureRoll || next.suspension.rollRate == 0 else { throw GroundedPassError.unsupportedContact }
            flight.airborne = true
            flight.airV = next.motion.v * departure.grade + min(0.37, max(0, next.suspension.heaveRate))
            try springs.liftOff(state: &next.suspension, grade: referenceTrig.atan(departure.grade))
        }
        if flight.airborne {
            let grade = try route.grade(at: next.motion.s)
            flight.airY += try route.height(at: from) - route.height(at: next.motion.s) + (flight.airV - 0.5 * gravity * dt) * dt
            flight.airV -= gravity * dt
            try springs.airborneRotation(state: &next.suspension,
                input: .init(speed: next.motion.v, airV: flight.airV, grade: referenceTrig.atan(grade)), dt: dt)
            try validateIdentityAndGround(next)
            let closing = grade * next.motion.v - flight.airV
            let touches = allowsPracticePureRoll
                ? try springs.pureRollTouches(state:next.suspension,height:flight.airY,closing:closing)
                : flight.airY <= 0
            if touches {
                if next.suspension.airTime > 0.09 { flight.landings += 1 }
                let retain = 1 - (try springs.touchdown(state: &next.suspension,
                    input: .init(closing: closing, pitchError: next.suspension.airPitch, slip: next.motion.slip)))
                // Translation and body velocity history were already
                // integrated; original touchdown attenuates only v and vx.
                next.motion.v *= retain; next.motion.vx *= retain
                flight.airV = 0; flight.airY = 0; flight.airborne = false
            }
        } else {
            next.suspension.airPitch *= exp(-dt * 12)
        }
        guard flight.airY.isFinite, flight.airV.isFinite, flight.airY >= 0 else { throw GroundedPassError.invalidState }
        try validateIdentityAndGround(next)
        state = next; crest = flight; pendingCrest = nil
    }

    #endif
    #if HIGHWAY_NATIVE_EMBER_ROUTE && HIGHWAY_NATIVE_EMBER_UPRIGHT
    mutating func advancePracticeCrest(route: EmberPassRoute) throws {
        guard var flight = crest, let pending = pendingCrest else { throw GroundedPassError.unsupportedContact }
        try validateIdentityAndGround(state)
        let from = pending.from, departure = try route.context(at: from), road = pending.road
        guard road.curvature == departure.curvature, road.slope == departure.grade,
              road.vertical == departure.vertical, road.crossSlope == departure.crossSlope else {
            throw GroundedPassError.invalidContext
        }
        var next = state
        let dt = TickClock.stepSeconds, gravity = PassSuspension.gravity
        let speed = next.motion.v
        let wouldLift = !flight.airborne && speed > 19 && departure.vertical * speed * speed < -1.08 * gravity && next.suspension.support < 0.3
        if wouldLift {
            guard !flight.airborne, allowsPracticePureRoll || next.suspension.rollRate == 0 else { throw GroundedPassError.unsupportedContact }
            flight.airborne = true
            flight.airV = next.motion.v * departure.grade + min(0.37, max(0, next.suspension.heaveRate))
            try springs.liftOff(state: &next.suspension, grade: referenceTrig.atan(departure.grade))
        }
        if flight.airborne {
            let grade = try route.grade(at: next.motion.s)
            flight.airY += try route.height(at: from) - route.height(at: next.motion.s) + (flight.airV - 0.5 * gravity * dt) * dt
            flight.airV -= gravity * dt
            try springs.airborneRotation(state: &next.suspension,
                input: .init(speed: next.motion.v, airV: flight.airV, grade: referenceTrig.atan(grade)), dt: dt)
            try validateIdentityAndGround(next)
            let closing = grade * next.motion.v - flight.airV
            let touches = allowsPracticePureRoll
                ? try springs.pureRollTouches(state:next.suspension,height:flight.airY,closing:closing)
                : flight.airY <= 0
            if touches {
                if next.suspension.airTime > 0.09 { flight.landings += 1 }
                let retain = 1 - (try springs.touchdown(state: &next.suspension,
                    input: .init(closing: closing, pitchError: next.suspension.airPitch, slip: next.motion.slip)))
                // Translation and body velocity history were already
                // integrated; original touchdown attenuates only v and vx.
                next.motion.v *= retain; next.motion.vx *= retain
                flight.airV = 0; flight.airY = 0; flight.airborne = false
            }
        } else {
            next.suspension.airPitch *= exp(-dt * 12)
        }
        guard flight.airY.isFinite, flight.airV.isFinite, flight.airY >= 0 else { throw GroundedPassError.invalidState }
        try validateIdentityAndGround(next)
        state = next; crest = flight; pendingCrest = nil
    }

    #endif

    mutating func step(command c: PassAssistCommand, road: GroundedPassRoad,
                       dt: Double = TickClock.stepSeconds) throws -> GroundedPassReceipt {
        try validateIdentityAndGround(state)
        guard pendingCrest == nil, road.airborne == (crest?.airborne ?? false), !road.railContact, !road.flightContact, !road.prototype,
              !road.reverse, !road.banked,
              configuration.resolvedRailHistory || (road.impact == 0 &&
                  (road.railGap.map({ $0 > 0 }) ?? true))
        else { throw GroundedPassError.unsupportedContact }
        guard dt == TickClock.stepSeconds, road.grip == 1, road.crossSlope == 0,
              sessionRange(road.curvature, -0.1...0.1), sessionRange(road.slope, -4...4),
              sessionRange(road.vertical, -20...20), sessionRange(road.impact, 0...1),
              road.railGap.map({ sessionRange($0, 0...1000) }) ?? true,
              sessionRange(c.steer, -1...1), sessionRange(c.throttle, 0...1),
              sessionRange(c.brake, 0...1), sessionRange(c.handbrake, 0...1)
        else { throw GroundedPassError.invalidContext }

        // Copy the whole state once. Every subsequent component mutates only
        // that local candidate; failure midway leaves the session untouched.
        var next = state
        let p = next.motion
        let cs = referenceTrig.cos(p.yaw), sn = referenceTrig.sin(p.yaw)
        let u = p.v * cs + p.vx * sn
        let w = p.vx * cs - p.v * sn
        let synced = abs(u - p.longitudinal) > 3
        let frontWheel = synced ? u : p.frontWheel
        let rearWheel = synced ? u : p.rearWheel
        let entry = GroundedBodyEntry(longitudinal: u, lateral: w, frontWheel: frontWheel,
                                      rearWheel: rearWheel, wheelSynchronized: synced)

        // Current original burnout.lineLock has positive output iff the
        // following pre-load condition is true, since (7-hypot(u,w))/3 > 0.
        // Do not filter away an actual held maneuver or pretend burn == 0.
        let lineLock = !road.airborne && !p.recovering && next.drivetrain.gear == 1 && !c.nitro &&
            c.handbrake < 0.08 && c.throttle >= 0.72 && c.brake >= 0.72 &&
            next.suspension.frontLoad > 0 && next.suspension.rearLoad > 0 && hypot(u, w) < 7
        guard !lineLock else { throw GroundedPassError.unsupportedLineLock }

        // controls() consumes PRIOR axle load and prior body acceleration.
        let observation = PassAssistObservation(v: p.v, heading: p.heading, slip: p.slip,
            yawRate: p.yawRate, longitudinal: u, lateral: w, ay: next.force.ay,
            rearLoad: next.suspension.rearLoad, airborne: road.airborne)
        try assist.step(state: &next.assists, command: c, observation: observation, dt: dt)

        // drivetrain() uses the just-filtered pedals and synchronized wheel
        // speeds, before the next load/tire stage.
        let drivetrainInput = PassDrivetrainInput(boost: next.assists.boost, nitro: next.assists.nitro,
            longitudinal: u, frontWheel: frontWheel, rearWheel: rearWheel, airborne: road.airborne)
        try transmission.step(state: &next.drivetrain, input: drivetrainInput, dt: dt)

        let loadInput = PassAxleLoadInput(speed: p.v, airV: crest?.airV ?? 0, ax: next.force.ax, ay: next.force.ay,
            airborne: road.airborne, road: .init(slope: road.slope, vertical: road.vertical))
        try springs.loadAxles(state: &next.suspension, input: loadInput, dt: dt)
        let load = next.suspension

        let tireInput = PassTireInput(longitudinal: u, lateral: w, yawRate: p.yawRate,
            wheelAngle: next.assists.wheelAngle, frontLoad: load.frontLoad, rearLoad: load.rearLoad,
            transfer: load.transfer, axleTorque: next.drivetrain.axleTorque, overrun: next.drivetrain.overrun,
            boost: next.assists.boost, brake: next.assists.brake, handbrake: next.assists.handbrake,
            steer: next.assists.steer, grip: road.grip, airborne: road.airborne)
        var tireMemory = next.scrub.tires(frontWheel: frontWheel, rearWheel: rearWheel)
        let forces = try tire.step(state: &tireMemory, input: tireInput, dt: dt)
        next.scrub = GroundedScrubMemory(tireMemory)
        next.force = GroundedForceHistory(forces)

        // This is the remaining original stepVehicle stage-seam update:
        // tire.step already supplied the exact combined moment. Preserve
        // old rate p.yawRate for the final trapezoidal turn.
        let newYawRate = p.yawRate + forces.yawMoment / setup.inertia * dt

        // Freeze the original body's entry predicate BEFORE suspend. An
        // airborne roll is not body contact. Even a roll that settles later
        // in this tick still takes the body branch for the original impulse.
        let body = !road.airborne && (next.suspension.tumbleRoll != 0 || next.suspension.bankRate != 0)
        if road.airborne {
            try springs.applyAirborneWheelImpulse(state: &next.suspension,
                radius: StockPassTireData.profiles[vehicleID].radius,
                before: frontWheel + rearWheel, after: tireMemory.front.wheel + tireMemory.rear.wheel)
        } else {
            try springs.suspend(state: &next.suspension, input: .init(ax: forces.ax, ay: forces.ay,
                                                                   bodyContact: body), dt: dt)
        }
        let after = PassMotionAfterForces(ax: forces.ax, ay: forces.ay, gradeForce: next.suspension.gradeForce,
            frontLoad: next.suspension.frontLoad, rearLoad: next.suspension.rearLoad, yawRate: newYawRate,
            frontWheel: tireMemory.front.wheel, rearWheel: tireMemory.rear.wheel, boost: next.assists.boost,
            brake: next.assists.brake, handbrake: next.assists.handbrake, curvature: road.curvature,
            crossSlope: road.crossSlope, impact: road.impact, railGap: road.railGap, airborne: road.airborne,
            modernDeflection: true, bodyContact: body, prototype: false,
            tumbleRoll: next.suspension.tumbleRoll, tumblePitch: next.suspension.tumblePitch, burn: 0)
        // Motion owns the original low-speed wheel reset; no copy of
        // tireMemory's pre-stop wheel values survives into the next tick.
        if allowsPracticePureRoll {
            var suspension = next.suspension
            try motion.stepPracticePureRoll(state:&next.motion, after:after, dt:dt) { u, w in
                try springs.pureRollBodyContact(state:&suspension, radius:StockPassTireData.profiles[vehicleID].radius,
                                                longitudinal:u, lateral:w, grip:road.grip,dt:dt)
            }
            next.suspension = suspension
        } else {
            try motion.step(state: &next.motion, after: after, dt: dt)
        }
        next.tick += 1
        try validateIdentityAndGround(next)
        let receipt = GroundedPassReceipt(body: entry, assists: next.assists, drivetrain: next.drivetrain,
            load: load, tire: forces, scrub: next.scrub, frontWheel: tireMemory.front.wheel,
            rearWheel: tireMemory.rear.wheel, newYawRate: newYawRate, suspension: next.suspension)
        state = next
        if crest != nil { pendingCrest = (from:p.s, road:road) }
        return receipt
    }
}

private func sessionRange(_ x: Double, _ r: ClosedRange<Double>) -> Bool { x.isFinite && r.contains(x) }
#if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
/// Exact existing modern Drift/Academy physical session. The source Switchback
/// leaves `course` nil, flat slope/vertical, and uses the legacy extent rail.
/// No mountain identity, replacement tyre solver, UI callback or save grant.
struct NativeSwitchbackRailOutcome: Equatable {let touched,newHit:Bool;let extent:Double}
extension GroundedPassSession {
    fileprivate mutating func resolveSwitchbackRail(history:inout GroundedRideHistory)throws->NativeSwitchbackRailOutcome {
        guard !configuration.practice,!configuration.resolvedRailHistory,configuration.handling == .sport,
              pendingCrest==nil,crest==nil,referenceTrig == .platform,history.started,history.ticks==state.tick,history.railGap==nil,
              history.hits>=0,history.cooldown.isFinite,history.cooldown>=0,history.impact.isFinite,history.impactPeak.isFinite,history.impactSpeed.isFinite
        else{throw GroundedPassError.invalidState}
        try validateIdentityAndGround(state)
        let p=state.motion,extent=abs(cos(p.yaw))+2.16*abs(sin(p.yaw)),limit=8.4-extent
        guard extent.isFinite && limit>0 else{throw GroundedPassError.invalidState}
        if abs(p.x)<limit{return .init(touched:false,newHit:false,extent:extent)}
        var next=state,h=history
        let side=p.x<0 ? -1.0:1.0,impact=max(0.26,min(1,(abs(p.vx)+0.09*p.v)/11)),counted=h.cooldown<=0
        next.motion.x=side*(limit-0.045)
        if counted {
            guard h.hits<Int.max else{throw GroundedPassError.invalidState}
            h.hits+=1;h.impactSpeed=p.v;h.impact=impact;h.impactPeak=impact;next.motion.v=max(0,p.v*(0.78-0.24*impact))
        }
        h.cooldown=0.62
        let heading = -side*(0.071+0.135*impact)
        next.motion.vx=next.motion.v*sin(heading)
        // Source settleImpact changes heading/slip/yaw/d.yawRate/flex only.
        let settled=atan2(next.motion.vx,max(1,next.motion.v))
        next.motion.heading=settled;next.motion.slip=0;next.motion.yaw=settled;next.motion.yawRate=0
        next.scrub.frontFlex=0;next.scrub.rearFlex=0
        try validateIdentityAndGround(next);state=next;history=h
        return .init(touched:true,newHit:counted,extent:extent)
    }
}
struct NativeSwitchbackRide {
    enum Fault:Error{case invalidCommand,invalidState,terminal}
    static let dt=TickClock.stepSeconds
    private var inner:GroundedPassSession
    private(set) var history=GroundedRideHistory()
    private(set) var judge:SoloDriftJudge
    var ground:GroundedPassState{inner.state}
    var snapshot:GroundedRideSnapshot{.init(ground:inner.state,history:history,crest:inner.crest)}
    var pose:SoloDriftPose{Self.pose(ground)}
    var curvature:Double{SoloAcademy.curvature(ground.motion.s)}
    private init(vehicleID:Int,station:Double,lateral:Double)throws{
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true,practice:false,resolvedRailHistory:false)
        var seed=try GroundedPassState.fresh(vehicleID:vehicleID,handling:"sport",v:22,x:lateral,s:station);seed.drivetrain.gear=3;seed.drivetrain.rpm=5700
        inner=try GroundedPassSession(vehicleID:vehicleID,configuration:cfg,initial:seed)
        judge=try SoloDriftJudge(start:Self.pose(inner.state))
    }
    fileprivate static func academyPlayer(index:Int)throws->Self{guard SoloAcademy.lessons.indices.contains(index)else{throw Fault.invalidState};return try .init(vehicleID:31,station:index==4 ? 96:0,lateral:0)}
    fileprivate static func academyPace()throws->Self{try .init(vehicleID:1,station:8,lateral:0.6)}
    private static func pose(_ s:GroundedPassState)->SoloDriftPose {let p=s.motion;return .init(s:p.s,x:p.x,slip:p.slip,v:p.v,vx:p.vx,heading:p.heading,yaw:p.yaw,yawRate:p.yawRate,rearSlip:s.force.rear.slip,rearLoad:s.suspension.rearLoad,longitudinal:p.longitudinal,alive:true,airborne:false,recovering:p.recovering)}
    struct Receipt:Equatable{let tick:Int;let departureCurvature,arrivalCurvature:Double;let rail:NativeSwitchbackRailOutcome;let preRail:GroundedPassState}
    /// Copy the owner and all retained state; commit once only after the actual
    /// core step, legacy rail update and source drift judge succeed.
    fileprivate mutating func step(_ c:PassAssistCommand)throws->Receipt {
        guard c.steer.isFinite,(-1...1).contains(c.steer),[c.throttle,c.brake,c.handbrake].allSatisfy({$0.isFinite && (0...1).contains($0)}),history.ticks==ground.tick,history.ticks<Int.max else{throw Fault.invalidCommand}
        var next=self;let old=ground,departure=curvature,dt=Self.dt
        next.history.started=true;next.history.ticks+=1;next.history.time+=dt
        next.history.cooldown=max(0,next.history.cooldown-dt);next.history.impact=max(0,next.history.impact-next.history.impactPeak*dt/0.32)
        _=try next.inner.step(command:c,road:.init(curvature:departure,slope:0,vertical:0))
        let pre=next.ground,arrival=next.curvature
        let rail=try next.inner.resolveSwitchbackRail(history:&next.history)
        let a=old.motion,b=next.ground.motion,j=next.judge,continuous=j.s==a.s && j.x==a.x && j.slip==a.slip
        var angular=false
        if continuous && !rail.touched && abs(b.slip-a.slip)>0.03+dt*6 && abs(b.slip)<=Double.pi && abs(a.slip)<=Double.pi && abs(atan2(a.vx,a.v)-a.heading)<0.012 && cos(a.yaw-a.heading-a.slip)>0.99992 {
            let error=b.yaw-a.yaw-0.5*(a.yawRate+b.yawRate)*dt+departure*(b.s-a.s);angular=abs(atan2(sin(error),cos(error)))<0.003
        }
        try next.judge.tick(.init(p:next.pose,time:next.history.time,dt:dt,curvature:arrival,cooldown:next.history.cooldown,width:8.4,corridor:nil,rail:rail.touched,angularProof:angular,catchRules:true,landing:nil,resetByContact:rail.newHit))
        guard next.history.ticks==next.ground.tick,next.ground.tick==ground.tick+1,next.history.railGap==nil,next.inner.crest==nil else{throw Fault.invalidState}
        self=next;return .init(tick:history.ticks,departureCurvature:departure,arrivalCurvature:arrival,rail:rail,preRail:pre)
    }
}
/// Exact source Academy session; it does not mint touch or menu authority.
/// Only accepted physical ticks can advance a lesson, and the actual separate
/// Kaido Pace uses the same component solver, not a synthesized pose.
struct NativeAcademySession {
    private(set) var player:NativeSwitchbackRide
    private(set) var pace:NativeSwitchbackRide?
    private(set) var lesson:AcademyLesson
    private(set) var lastObservation:AcademyObservation?
    init(index:Int)throws {lesson=try AcademyLesson(index:index);player=try .academyPlayer(index:index);pace=index==7 ? try .academyPace():nil}
    var cue:String?{lastObservation.map{lesson.cue($0,thumb:false)}}
    var completed:Bool{lesson.complete}
    var failed:Bool{lesson.failed}
    struct Receipt:Equatable{let physical:NativeSwitchbackRide.Receipt;let paceTick:Int?}
    @discardableResult mutating func step(_ c:PassAssistCommand)throws->Receipt? {
        // No post-terminal progression and no accidental activation by nitro.
        if completed || failed{return nil}
        var next=self;let input=AcademyInput(steer:c.steer,throttle:c.throttle,brake:c.brake,handbrake:c.handbrake)
        guard try next.lesson.activate(input)else{return nil}
        let physics=try next.player.step(c);let state=next.player.ground.motion,j=next.player.judge,h=next.player.history
        var paceObs:AcademyPace?,paceTick:Int?
        if var pacer=next.pace,h.hits==0,!state.recovering,!j.rejoin {
            let p=AcademyLesson.paceInput(time:pacer.history.time)
            let q=try pacer.step(.init(steer:p.steer,throttle:p.throttle,brake:p.brake,handbrake:p.handbrake,nitro:false))
            let m=pacer.ground.motion;paceObs = .init(drifting:pacer.judge.drifting,s:m.s,x:m.x,slip:m.slip,v:m.v);paceTick=q.tick;next.pace=pacer
        }
        let observation=AcademyObservation(p:next.player.pose,dt:NativeSwitchbackRide.dt,time:h.time,entry:j.entry,grace:j.grace,curvature:physics.arrivalCurvature,hits:h.hits,direction:j.direction,links:j.links,switches:j.switches,drifting:j.drifting,rejoin:j.rejoin,input:input,pace:paceObs)
        try next.lesson.tick(observation);next.lastObservation=observation;self=next
        return .init(physical:physics,paceTick:paceTick)
    }
}
#endif
