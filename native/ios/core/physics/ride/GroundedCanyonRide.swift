import Foundation

enum GroundedRideError: Error, Equatable { case unsupportedMode }

enum GroundedRideDisposition: String, Codable, Equatable {
    case waiting
    case advanced
    case invalidCommand
    case unsupportedReverse
    case unsupportedTakeoff
    case unsupportedComponent
}

/// Practice-only outer state. The GroundedPassSession remains the sole
/// owner of filtered controls, tires, transmission, forces and motion.
/// No score, leaderboard, checkpoint replay, reward or network authority.
struct GroundedRideHistory: Codable, Equatable {
    var started = false
    var ticks = 0
    var time = 0.0
    var reverseHold = 0.0, reverseSpeed = 0.0
    var hits = 0
    var cooldown = 0.0, impactPeak = 0.0, impact = 0.0, impactSpeed = 0.0
    var railGap: Double? = nil
}

struct GroundedRideSnapshot: Codable, Equatable {
    let ground: GroundedPassState
    let history: GroundedRideHistory
    var crest: CanyonCrestState? = nil
}

/// Original passCrest predicate evaluated after the vehicle step, before
/// any rail correction. The departure vertical derivative is intentional;
/// recomputing it at the arriving station changes the takeoff decision.
struct GroundedRideTakeoffWitness: Codable, Equatable {
    let speed, departureVertical, support: Double
    let wouldLiftOff: Bool
}

/// The exact reverse branch gate in driveCourse, before stepVehicle.
struct GroundedRideReverseWitness: Codable, Equatable {
    let hold, speed, station: Double
    let wouldReverse: Bool
}

/// Actual pre-rail state. A terminal rail projection must not hide an
/// earlier incorrect motion step or a changed arrival curvature.
struct GroundedRideRailWitness: Codable, Equatable {
    let motion: PassMotionState
    let rollRate, pitchRate: Double
    let input: PassRailInput
}

/// A blocked attempt never commits its candidate physics, time, hit state
/// or pass activation. Further commands on that ride return the same stop
/// receipt. Inspect it in development or start an entirely fresh ride.
struct GroundedRideReceipt: Codable, Equatable {
    let disposition: GroundedRideDisposition
    let attemptedTick, committedTick: Int
    let departure: CanyonRoadContext?
    let reverse: GroundedRideReverseWitness?
    let takeoff: GroundedRideTakeoffWitness?
    let preRail: GroundedRideRailWitness?
    let rail: PassRailResolution?
    let component: String?
    // Explicit, not an outcome that may be used for scoring/ranking.
    let scoringAvailable: Bool
}

/// Development-only composition of the original standalone practice order.
/// No UI/runtime activation, no partial tick across unsupported dynamics.
struct GroundedCanyonRide {
    let vehicleID: Int
    private let allowsPracticeBacking: Bool
    private let allowsPracticeFlight: Bool
    private let allowsPracticePureRoll: Bool
    private let route: CanyonPassRoute
    private let rail: CanyonRailContact
    private var session: GroundedPassSession
    private var history = GroundedRideHistory()
    private(set) var stopReceipt: GroundedRideReceipt?
    var snapshot: GroundedRideSnapshot { .init(ground: session.state, history: history, crest: session.crest) }
    var vehicleName: String { session.vehicleName }

    init(vehicleID: Int, configuration: GroundedPassConfiguration,
         event: String = "practice", forecast: String = "clear", online: Bool = false,
         allowsPracticeBacking: Bool = false, allowsPracticeFlight: Bool = false,
         allowsPracticePureRoll: Bool = false, referenceTrig: PassReferenceTrig = .platform) throws {
        guard referenceTrig == .platform || allowsPracticePureRoll else { throw GroundedRideError.unsupportedMode }
        guard !allowsPracticePureRoll || allowsPracticeFlight else { throw GroundedRideError.unsupportedMode }
        guard !(allowsPracticeBacking || allowsPracticeFlight) || (vehicleID == 31 && configuration.handling == .sport
              && configuration.assistMode.speedAssist == 1 && configuration.assistMode.lockAssist == 1
              && configuration.assistMode.counterAssist == 1),
              configuration.practice, configuration.resolvedRailHistory,
              event == "practice", forecast == "clear", !online,
              GroundedPassConfiguration.sourceRevision == CanyonPassRoute.sourceRevision,
              GroundedPassConfiguration.sourceRevision == CanyonRailContact.sourceRevision
        else { throw GroundedRideError.unsupportedMode }
        self.allowsPracticeBacking = allowsPracticeBacking
        self.allowsPracticeFlight = allowsPracticeFlight
        self.allowsPracticePureRoll = allowsPracticePureRoll
        self.vehicleID = vehicleID
        route = try CanyonPassRoute(mode: configuration.drivetrainMode, referenceTrig: referenceTrig)
        rail = try CanyonRailContact(vehicleID: vehicleID, mode: configuration.drivetrainMode)
        session = try GroundedPassSession(vehicleID: vehicleID, configuration: configuration, allowsPracticeFlight: allowsPracticeFlight, allowsPracticePureRoll: allowsPracticePureRoll, referenceTrig: referenceTrig)
        guard session.vehicleName == rail.vehicleName else { throw GroundedRideError.unsupportedMode }
    }

    private func unit(_ value: Double) -> Bool { value.isFinite && (0...1).contains(value) }

    /// Mechanical rail-state projection with an inert chain placeholder.
    /// Original scoring/judge fields are outside this adapter, and neither
    /// rail force nor any physical state depends on the chain. newHit is
    /// an observable chain-reset request, not a drift score or judge state.
    private func project(_ ground: GroundedPassState, _ outer: GroundedRideHistory, airborne: Bool = false) -> PassRailState {
        let p = ground.motion, q = ground.suspension, d = ground.scrub
        return .init(body: .init(s: p.s, x: p.x, v: p.v, vx: p.vx, yaw: p.yaw, heading: p.heading, slip: p.slip,
                     rollRate: q.rollRate, pitchRate: q.pitchRate, impact: outer.impact, impactSpeed: outer.impactSpeed,
                     railGap: outer.railGap, airborne: airborne, prototype: false,
                     bodyContact: !airborne && (q.tumbleRoll != 0 || q.bankRate != 0), tumbleRoll: q.tumbleRoll, tumblePitch: q.tumblePitch),
                     dynamics: .init(yawRate: p.yawRate, longitudinal: p.longitudinal, lateral: p.lateral,
                                     frontFlex: d.frontFlex, rearFlex: d.rearFlex),
                     chain: .init(chain: 0, comboTime: 0, grace: 0, entry: 0, links: 0, direction: 0, multiplier: 1, drifting: false),
                     hits: outer.hits, cooldown: outer.cooldown, impactPeak: outer.impactPeak)
    }

    private func receipt(_ disposition: GroundedRideDisposition, attempted: Int,
                         departure: CanyonRoadContext? = nil, reverse: GroundedRideReverseWitness? = nil,
                         takeoff: GroundedRideTakeoffWitness? = nil, preRail: GroundedRideRailWitness? = nil,
                         rail: PassRailResolution? = nil, component: String? = nil) -> GroundedRideReceipt {
        .init(disposition: disposition, attemptedTick: attempted, committedTick: history.ticks,
              departure: departure, reverse: reverse, takeoff: takeoff, preRail: preRail, rail: rail,
              component: component, scoringAvailable: false)
    }

    /// Exact activatePass/Drift.step/driveCourse/guardrail/stepPass order
    /// inside the admitted clear grounded stock practice scope. No whole
    /// game score, finish authority, leaderboard or online actions exist.
    @discardableResult
    mutating func step(_ command: PassAssistCommand, dt: Double = TickClock.stepSeconds) -> GroundedRideReceipt {
        if let stop = stopReceipt { return stop }
        let attempted = history.ticks + 1
        guard dt == TickClock.stepSeconds, command.steer.isFinite, (-1...1).contains(command.steer),
              unit(command.throttle), unit(command.brake), unit(command.handbrake) else {
            let stopped = receipt(.invalidCommand, attempted: attempted)
            stopReceipt = stopped; return stopped
        }
        // Original activatePass does not step the paused starting grid.
        guard history.started || command.throttle > 0.01 || command.nitro else {
            return receipt(.waiting, attempted: attempted)
        }
        var next = session, outer = history
        var departure: CanyonRoadContext?, reverse: GroundedRideReverseWitness?, takeoff: GroundedRideTakeoffWitness?
        var preRail: GroundedRideRailWitness?
        do {
            outer.started = true
            outer.time += dt
            // Drift.step fades hit cooldown / impact before invoking the
            // actual pre-motion vehicle physics. Weather is clear grip=1.
            let airborne = next.crest?.airborne ?? false
            var clock = project(next.state, outer, airborne: airborne)
            try rail.advanceImpactClock(state: &clock, dt: dt, allowsUprightAirborne: allowsPracticeFlight, allowsPureRoll: allowsPracticePureRoll)
            outer.cooldown = clock.cooldown; outer.impact = clock.body.impact

            let before = next.state.motion
            let roadContext = try route.context(at: before.s)
            departure = roadContext
            // driveCourse's exact hold/decay is independent of the forward
            // wheel solver; the witness records speed BEFORE a start-line clip.
            let backing = before.v < 0.25 && !airborne && command.brake > 0.55 && command.throttle == 0 && command.handbrake == 0
            outer.reverseHold = backing ? outer.reverseHold + dt : 0
            let target = outer.reverseHold > 0.38 ? 5 * command.brake : 0
            let last = outer.reverseSpeed
            outer.reverseSpeed = max(0, last + max(-10 * dt, min(4 * dt, target - last)))
            let wouldReverse = outer.reverseSpeed > 0 && before.s > 0
            if !wouldReverse && before.s == 0 { outer.reverseSpeed = 0 }
            let reversing = GroundedRideReverseWitness(hold: outer.reverseHold, speed: outer.reverseSpeed,
                                                        station: before.s, wouldReverse: wouldReverse)
            reverse = reversing
            if wouldReverse && !allowsPracticeBacking {
                let stopped = receipt(.unsupportedReverse, attempted: attempted, departure: departure, reverse: reverse)
                stopReceipt = stopped; return stopped
            }
            if wouldReverse {
                try next.stepPracticeBacking(speed: outer.reverseSpeed, steer: command.steer,
                                             curvature: roadContext.curvature)
                if next.state.motion.s == 0 { outer.reverseSpeed = 0 }
            } else {
                // Pass the actual previous resolved rail gap and decayed impact;
                // never lie to the grounded recovery/controlledRecovery gate.
                let road = GroundedPassRoad(curvature: roadContext.curvature, slope: roadContext.grade,
                                           vertical: roadContext.vertical, grip: 1, crossSlope: roadContext.crossSlope,
                                           impact: outer.impact, railGap: outer.railGap, airborne: airborne)
                _ = try next.step(command: command, road: road, dt: dt)
                // Current source passCrest() predicate uses post-motion v and
                // departure derivative/load state. The original upright-only
                // capability still refuses roll initiation; the separate
                // pure-roll capability admits it without clearing momentum.
                let speed = next.state.motion.v, support = next.state.suspension.support
                let wouldLift = !airborne && speed > 19 && roadContext.vertical * speed * speed < -1.08 * PassSuspension.gravity && support < 0.3
                let lifting = GroundedRideTakeoffWitness(speed: speed, departureVertical: roadContext.vertical,
                                                          support: support, wouldLiftOff: wouldLift)
                takeoff = lifting
                if wouldLift && (!allowsPracticeFlight || (!allowsPracticePureRoll && next.state.suspension.rollRate != 0)) {
                    let stopped = receipt(.unsupportedTakeoff, attempted: attempted, departure: departure,
                                          reverse: reverse, takeoff: takeoff)
                    stopReceipt = stopped; return stopped
                }
                if allowsPracticeFlight {
                    try next.advancePracticeCrest(route: route)
                }
            }
            let candidate = next.state
            // Drift.step recomputes curvature AFTER motion and crest,
            // then resolves
            // its guardrail with the prior lateral position.
            let newCurvature = try route.curvature(at: candidate.motion.s)
            let railInput = PassRailInput(fromX: before.x, curvature: newCurvature)
            preRail = GroundedRideRailWitness(motion: candidate.motion, rollRate: candidate.suspension.rollRate,
                                              pitchRate: candidate.suspension.pitchRate, input: railInput)
            var railState = project(candidate, outer, airborne: next.crest?.airborne ?? false)
            let resolution = try next.resolveGroundedRail(rail, state: &railState, input: railInput)
            outer.cooldown = railState.cooldown; outer.impactPeak = railState.impactPeak
            outer.impact = railState.body.impact; outer.impactSpeed = railState.body.impactSpeed
            outer.railGap = railState.body.railGap; outer.hits = railState.hits
            // Practice stepPass increments ticks, has no target or finish.
            // scoreDrift is deliberately excluded: it never changes the
            // physics-owned state; this ride cannot produce points/results.
            outer.ticks += 1
            guard outer.ticks == next.state.tick else { throw GroundedPassError.invalidState }
            session = next; history = outer
            return receipt(.advanced, attempted: attempted, departure: departure, reverse: reverse, takeoff: takeoff, preRail: preRail, rail: resolution)
        } catch {
            let stopped = receipt(.unsupportedComponent, attempted: attempted, departure: departure,
                                  reverse: reverse, takeoff: takeoff, preRail: preRail, component: String(describing: error))
            stopReceipt = stopped; return stopped
        }
    }
}
