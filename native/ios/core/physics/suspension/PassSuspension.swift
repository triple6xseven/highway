import Foundation

enum PassSuspensionError: Error, Equatable {
    case unsupportedMode
    case unknownStockVehicle
    case invalidState
    case invalidInput
}

// Generated, immutable stock setup subset. The caller never supplies
// arbitrary profiles or tuned stiffness, mass or centre of gravity.
struct PassSuspensionProfile {
    let name: String
    let mass, wheelbase, track, cgHeight, frontWeight, stiffness, damping: Double
}

// Original p and p.dynamics suspension-owned scalars. External vehicle
// components own acceleration, velocity, contact decisions, lateral slip,
// and wheel impulse exchange while airborne; this component does not
// advance the vehicle through the world.
struct PassSuspensionState: Codable, Equatable {
    var roll = 0.0, rollRate = 0.0
    var pitch = 0.0, pitchRate = 0.0
    var tumbleRoll = 0.0, tumblePitch = 0.0
    var airPitch = 0.0
    var deflection = 0.0, heaveRate = 0.0
    var touchSpeed = 0.0, airTime = 0.0
    var flightAngle = 0.0, flightRate = 0.0
    var bankRate = 0.0, endRate = 0.0
    var wheelImpulse = 0.0
    var preLanding = 0.0, landing = 0.0
    var gradeForce = 0.0, support = 0.0
    var frontLoad = 0.0, rearLoad = 0.0, transfer = 0.0
}

// Orbital's caller derives these four scalars from its real deck sample.
// All or none are supplied. Do not silently substitute ordinary road
// gravity or create magnetic load for an unbanked route.
struct PassDeckForces: Codable, Equatable {
    let grade, gravity, attraction, normalAccel: Double
}
struct PassSuspensionRoad: Codable, Equatable {
    let slope, vertical: Double
    var deck: PassDeckForces? = nil
}
struct PassAxleLoadInput: Codable, Equatable {
    let speed, airV, ax, ay: Double
    let airborne: Bool
    let road: PassSuspensionRoad
}
struct PassAttitudeInput: Codable, Equatable {
    let ax, ay: Double
    let bodyContact: Bool
}
struct PassFlightRotationInput: Codable, Equatable {
    let speed, airV, grade: Double
}
struct PassTouchdownInput: Codable, Equatable {
    let closing, pitchError, slip: Double
}

// Current modern stock standalone-pass suspension only. Use the same
// validated StockPassMode as the drivetrain (Sport/Pro/Noobies, current
// exact ruleset, no reverse, non-stock parts, City, extra solo nitro,
// prototype or Adrenaline). Flight/landing contacts are RECEIVED from
// the outer solver; never create a jump or change score from this layer.
struct PassSuspension {
    static let gravity = 9.81
    let vehicleID: Int
    var vehicleName: String { setup.name }
    private let setup: PassSuspensionProfile
    private let mode: StockPassMode

    init(vehicleID: Int, mode: StockPassMode) throws {
        guard PassSuspensionData.sourceRevision == StockPassData.sourceRevision,
              PassSuspensionData.ruleset == StockPassMode.supportedRuleset else {
            throw PassSuspensionError.unsupportedMode
        }
        guard PassSuspensionData.profiles.indices.contains(vehicleID) else {
            throw PassSuspensionError.unknownStockVehicle
        }
        self.vehicleID = vehicleID
        setup = PassSuspensionData.profiles[vehicleID]
        self.mode = mode
    }

    private func inRange(_ x: Double, _ lo: Double, _ hi: Double) -> Bool {
        x.isFinite && x >= lo && x <= hi
    }
    private func bounded(_ x: Double, _ limit: Double) -> Bool { inRange(x, -limit, limit) }
    private func valid(_ p: PassSuspensionState) -> Bool {
        // Conservative finite boundary around existing game values, not a
        // new physics clamp. Bad input/checkpoint leaves state unmodified.
        bounded(p.roll, 100) && bounded(p.rollRate, 1000) &&
        bounded(p.pitch, 100) && bounded(p.pitchRate, 1000) &&
        bounded(p.tumbleRoll, Double.pi) && bounded(p.tumblePitch, Double.pi) &&
        bounded(p.airPitch, 4) &&
        inRange(p.deflection, -0.131, 0.081) && bounded(p.heaveRate, 1000) &&
        inRange(p.touchSpeed, 0, 2500) && inRange(p.airTime, 0, 86400) &&
        bounded(p.flightAngle, 6) && bounded(p.flightRate, 100) &&
        bounded(p.bankRate, 100) && bounded(p.endRate, 100) &&
        bounded(p.wheelImpulse, 0.09) &&
        inRange(p.preLanding, 0, 2500) &&
        inRange(p.landing, 0, 1.3 * Self.gravity) &&
        bounded(p.gradeForce, 1e7) && inRange(p.support, 0, 3) &&
        inRange(p.frontLoad, 0, 1e7) && inRange(p.rearLoad, 0, 1e7) &&
        bounded(p.transfer, 1e7)
    }
    private func validTick(_ dt: Double) -> Bool { dt == TickClock.stepSeconds }
    private func validRoad(_ r: PassSuspensionRoad) -> Bool {
        guard bounded(r.slope, 4), bounded(r.vertical, 20) else { return false }
        if let deck = r.deck {
            return bounded(deck.grade, 1) && inRange(deck.gravity, 0, Self.gravity) &&
                   inRange(deck.attraction, 0, Self.gravity) && bounded(deck.normalAccel, 1e7)
        }
        return true
    }
    private func clamp(_ value: Double, _ lo: Double, _ hi: Double) -> Double {
        min(hi, max(lo, value))
    }
    private func sign(_ value: Double) -> Double {
        value > 0 ? 1 : value < 0 ? -1 : value
    }
    private func wrap(_ a: Double) -> Double {
        a > Double.pi ? a - 2 * Double.pi : a < -Double.pi ? a + 2 * Double.pi : a
    }
    private var sprungRollInertia: Double {
        0.21 * (setup.track * setup.track) + setup.cgHeight * setup.cgHeight
    }
    private var sprungPitchInertia: Double {
        0.10 * (setup.wheelbase * setup.wheelbase) + setup.cgHeight * setup.cgHeight
    }
    private var rollRadius2: Double {
        0.14 * setup.track * setup.track + 0.38 * setup.cgHeight * setup.cgHeight
    }
    private var pitchRadius2: Double {
        0.17 * (setup.wheelbase * setup.wheelbase) + setup.cgHeight * setup.cgHeight
    }

    private func commit(_ candidate: PassSuspensionState, to state: inout PassSuspensionState) throws {
        guard valid(candidate) else { throw PassSuspensionError.invalidState }
        state = candidate
    }
    private func heave(_ p: inout PassSuspensionState, dt: Double, accel: Double, flying: Bool) -> Double {
        let w = setup.stiffness * 1.22
        let stop = flying ? 0.055 : 0
        let spring = w * w * (stop - p.deflection)
        let damper = 2 * setup.damping * w * (p.heaveRate > 0 ? 1.06 : 0.83)
        let force = spring - damper * p.heaveRate
        p.heaveRate += dt * (force - accel)
        p.deflection += dt * p.heaveRate
        if p.deflection < -0.131 {
            p.deflection = -0.131; p.heaveRate = max(0, p.heaveRate)
        }
        if p.deflection > 0.081 {
            p.deflection = 0.081; p.heaveRate = min(0, p.heaveRate)
        }
        return force
    }

    // src/physics/suspension.js loadAxles, modern branch. Prior contact
    // ax/ay (not gravity on a slope) drives load transfer.
    func loadAxles(state: inout PassSuspensionState, input: PassAxleLoadInput,
                  dt: Double = TickClock.stepSeconds) throws {
        guard valid(state) else { throw PassSuspensionError.invalidState }
        guard validTick(dt), inRange(input.speed, 0, 500), bounded(input.airV, 500),
              bounded(input.ax, 1000), bounded(input.ay, 1000), validRoad(input.road) else {
            throw PassSuspensionError.invalidInput
        }
        var p = state
        let slope = input.road.slope, cosine = 1 / sqrt(1 + slope * slope)
        p.gradeForce = input.road.deck.map { -setup.mass * Self.gravity * $0.grade }
            ?? (-setup.mass * Self.gravity * slope * cosine)
        if input.airborne {
            p.gradeForce = 0; p.support = 0
            p.airTime += dt
            _ = heave(&p, dt: dt, accel: 0, flying: true)
            p.preLanding = max(0, input.speed * slope - input.airV)
            p.landing = 0; p.frontLoad = 0; p.rearLoad = 0; p.transfer = 0
            try commit(p, to: &state)
            return
        }
        if p.preLanding > 0 {
            p.landing = min(1.3 * Self.gravity, p.preLanding * 2)
            p.heaveRate -= min(3.35, p.preLanding * 0.26)
            p.touchSpeed = p.preLanding
            p.preLanding = 0
        }
        p.airTime = 0
        var accel = input.road.deck?.normalAccel
            ?? (input.road.vertical * input.speed * input.speed * pow(cosine, 3))
        accel = clamp(accel, -Self.gravity * 1.8, Self.gravity * 2.35)
        let sensed = heave(&p, dt: dt, accel: clamp(accel, -Self.gravity, Self.gravity * 1.72), flying: false)
        accel = 0.70 * accel + 0.30 * sensed
        let resting = input.road.deck.map { $0.gravity + $0.attraction } ?? Self.gravity * cosine
        let normal = clamp(resting + accel + p.landing, 0, 3 * Self.gravity)
        p.support = normal / Self.gravity
        if p.landing != 0 { p.landing *= exp(-dt * setup.stiffness) }
        let spring = setup.stiffness * setup.stiffness
        let damper = 2 * setup.stiffness * setup.damping
        let pitch = 0.62 * input.ax * setup.cgHeight
            + 0.38 * sprungPitchInertia * (spring * p.pitch + damper * p.pitchRate)
        let roll = 0.62 * input.ay * setup.cgHeight
            + 0.38 * sprungRollInertia * (spring * p.roll + damper * p.rollRate)
        // The current three supported pass presets share lever=1; the
        // City-Adrenaline anti-squat branch is explicitly out of scope.
        let front = clamp(setup.frontWeight * normal - pitch / setup.wheelbase,
                          0.055 * normal, 0.945 * normal)
        let grip = (p.tumbleRoll != 0 || p.tumblePitch != 0) ? tyreSupport(p) : 1
        p.frontLoad = setup.mass * front * grip
        p.rearLoad = setup.mass * (normal - front) * grip
        let limit = 0.48 * setup.mass * normal
        p.transfer = clamp(setup.mass * roll / setup.track, -limit, limit) * grip
        try commit(p, to: &state)
    }

    // src/physics/suspension.js suspend, called AFTER today's tyre forces
    // produce ax/ay. The outer modern solver does not call it in free flight.
    func suspend(state: inout PassSuspensionState, input: PassAttitudeInput,
                 dt: Double = TickClock.stepSeconds) throws {
        guard valid(state) else { throw PassSuspensionError.invalidState }
        guard validTick(dt), bounded(input.ax, 1000), bounded(input.ay, 1000) else {
            throw PassSuspensionError.invalidInput
        }
        var p = state
        if p.tumbleRoll != 0 || p.bankRate != 0 || p.tumblePitch != 0 || p.endRate != 0 {
            if bothAxes(p) { settleBoth(&p, dt: dt) }
            else {
                if !input.bodyContact && (p.tumbleRoll != 0 || p.bankRate != 0) { settleRoll(&p, dt: dt) }
                if p.tumblePitch != 0 || p.endRate != 0 { settleEnd(&p, dt: dt) }
            }
        }
        let w = setup.stiffness, damper = 2 * w * setup.damping
        let roll = input.ay * setup.cgHeight / sprungRollInertia
        let pitch = input.ax * setup.cgHeight / sprungPitchInertia
        p.rollRate += (roll - w * w * p.roll - damper * p.rollRate) * dt
        p.pitchRate += (pitch - w * w * p.pitch - damper * p.pitchRate) * dt
        p.roll += p.rollRate * dt
        p.pitch += p.pitchRate * dt
        try commit(p, to: &state)
    }

    // Explicit confirmed lift-off callback. Current setup/nonprototype
    // branch carries existing contact rates into free-body angular momentum.
    func liftOff(state: inout PassSuspensionState, grade: Double) throws {
        guard valid(state) else { throw PassSuspensionError.invalidState }
        guard bounded(grade, Double.pi / 2) else { throw PassSuspensionError.invalidInput }
        var p = state
        p.flightAngle = p.airPitch + grade
        p.flightRate = clamp(p.pitchRate, -2.4, 2.4)
        p.bankRate = clamp((p.tumbleRoll != 0 ? p.bankRate : 0) + p.rollRate, -8, 8)
        p.pitchRate = 0; p.rollRate = 0; p.wheelImpulse = 0
        try commit(p, to: &state)
    }

    /// Original stepVehicle torque exchange with the two equivalent free
    /// wheels, before the subsequent airborneRotation callback. No tyre
    /// contact force is invented or grounded spring damping applied.
    func applyAirborneWheelImpulse(state: inout PassSuspensionState,
                                   radius: Double, before: Double, after: Double) throws {
        guard valid(state) else { throw PassSuspensionError.invalidState }
        guard inRange(radius, 0.1, 1), bounded(before, 2000), bounded(after, 2000),
              state.frontLoad == 0, state.rearLoad == 0 else { throw PassSuspensionError.invalidInput }
        var p = state
        p.wheelImpulse = clamp(0.024 * radius * (after - before) / pitchRadius2, -0.09, 0.09)
        p.flightRate += p.wheelImpulse
        try commit(p, to: &state)
    }

    func airborneRotation(state: inout PassSuspensionState, input: PassFlightRotationInput,
                          dt: Double = TickClock.stepSeconds) throws {
        guard valid(state) else { throw PassSuspensionError.invalidState }
        guard validTick(dt), inRange(input.speed, 0, 500), bounded(input.airV, 500),
              bounded(input.grade, Double.pi / 2) else { throw PassSuspensionError.invalidInput }
        var p = state
        let path = atan2(input.airV, max(9, input.speed))
        let wind = clamp(input.speed * input.speed / 1600, 0, 2.4)
        freeRoll(&p, dt: dt, wind: wind)
        p.flightRate += dt * wind * (0.92 * clamp(path - (p.flightAngle + p.pitch), -0.72, 0.72) - 0.56 * p.flightRate)
        p.flightAngle = clamp(p.flightAngle + dt * p.flightRate, -0.68, 0.64)
        p.airPitch = p.flightAngle - input.grade
        try commit(p, to: &state)
    }

    // Returns the original velocity-loss fraction. The approved contact
    // event and application to v/vx belong to the outer pass solver.
    func touchdown(state: inout PassSuspensionState, input: PassTouchdownInput) throws -> Double {
        guard valid(state) else { throw PassSuspensionError.invalidState }
        guard bounded(input.closing, 5000), bounded(input.pitchError, 6),
              bounded(input.slip, Double.pi) else { throw PassSuspensionError.invalidInput }
        var p = state
        let shock = clamp(input.closing, 0, 32)
        p.preLanding = shock; p.touchSpeed = shock
        let kick = min(1, shock / 8)
        p.pitchRate += clamp(p.flightRate * 0.64 - (input.pitchError + p.pitch) * shock * 0.17, -1.05, 1.05) * kick
        if bothAxes(p) { landBoth(&p, shock: shock) }
        else {
            if p.tumbleRoll != 0 { landRoll(&p, shock: shock) }
            else { p.bankRate = 0 }
            landEnd(&p, shock: shock, gradeError: input.pitchError)
        }
        p.rollRate += clamp(shock * 0.052 * sin(input.slip), -0.76, 0.76)
        let loss = min(0.13, shock * (0.0011 + 0.003 * abs(sin(input.slip)) + 0.00022 * shock))
        try commit(p, to: &state)
        return loss
    }

    /// Current continuous-support endTouches for the actual pure-roll
    /// Canyon branch (tumblePitch exists and is zero). The low side can
    /// reach the road before the centreline vertical gap reaches zero.
    func pureRollTouches(state p: PassSuspensionState, height: Double, closing: Double) throws -> Bool {
        guard vehicleID == 31, mode.handling == .sport else { throw PassSuspensionError.unsupportedMode }
        guard valid(p), p.tumblePitch == 0, p.endRate == 0 else { throw PassSuspensionError.invalidState }
        guard height.isFinite, closing.isFinite else { throw PassSuspensionError.invalidInput }
        if height <= 0 { return true }
        if closing < 0 || p.tumbleRoll == 0 { return false }
        return height + setup.cgHeight <= combinedLever(p).y
    }

    /// Pinned roll-contact.js: the smooth tyre/sill/shoulder/roof envelope.
    /// A shared height and derivative are blended, not independently clamped.
    private func bodySupport(angle a: Double, radius: Double) -> (height: Double, arm: Double) {
        let sn = sin(a), cs = cos(a), extent = hypot(sn, 0.028), across = sn * cs / extent
        let round = 0.072, half = 0.5 * setup.track
        let tyre = half + 0.31 * radius - round, below = setup.cgHeight - round
        let upper = setup.cgHeight - 2 * radius + round
        let shoulder = half + 0.071 - round, shoulderY = setup.cgHeight - 0.76 + round
        let roof = half * 0.74 - round, roofY = setup.cgHeight - 1.28 + round
        var face = (height: tyre * extent + below * cs + round, arm: tyre * across - below * sn)
        func contact(_ height: Double, _ arm: Double) {
            let delta = height - face.height, band = 0.045
            if delta <= -band { return }
            if delta >= band { face = (height, arm); return }
            let weight = (delta + band) / (2 * band)
            face.height += band * weight * weight
            face.arm += (arm - face.arm) * weight
        }
        contact(tyre * extent + upper * cs + round, tyre * across - upper * sn)
        contact(shoulder * extent + shoulderY * cs + round, shoulder * across - shoulderY * sn)
        contact(roof * extent + roofY * cs + round, roof * across - roofY * sn)
        return face
    }

    /// Exact pure-roll ground contact AFTER sprung forces, but BEFORE road
    /// tangent integration. The contact-point impulse changes both COM
    /// body velocity and rigid roll rate. No new force, auto-righting,
    /// visual roll or pose reset is introduced. Actual old/new support state
    /// is retained by the existing suspension owner.
    func pureRollBodyContact(state: inout PassSuspensionState, radius: Double,
                             longitudinal u: Double, lateral w: Double, grip: Double,
                             dt: Double = TickClock.stepSeconds) throws -> (u: Double, w: Double) {
        guard vehicleID == 31, mode.handling == .sport else { throw PassSuspensionError.unsupportedMode }
        guard valid(state), state.tumblePitch == 0, state.endRate == 0,
              state.tumbleRoll != 0 || state.bankRate != 0 else { throw PassSuspensionError.invalidState }
        guard validTick(dt), inRange(radius, 0.1, 1), bounded(u, 1000), bounded(w, 1000),
              inRange(grip, 0, 1) else { throw PassSuspensionError.invalidInput }
        var p = state
        let a = p.tumbleRoll, face = bodySupport(angle:a, radius:radius)
        let k = rollRadius2 + setup.cgHeight * setup.cgHeight + setup.track * setup.track * 0.25
        let normal = Self.gravity * p.support, normalPart = 1 - tyreSupport(p)
        let mu = 0.62 * (0.74 + 0.26 * clamp(grip, 0, 1))
        let impulse = normal * normalPart * mu * dt
        let slide = (w + face.height * p.bankRate) / (1 + face.height * face.height / k)
        let speed = hypot(u, slide), keep = speed > 0 ? min(1, impulse / speed) : 0
        let side = -keep * slide
        let result = (u: u - keep * u, w: w + side)
        let rateAfterFriction = p.bankRate + face.height * side / k
        let facePace = a * (abs(a) < Double.pi / 2 ? rateAfterFriction : -rateAfterFriction)
        let faceDamping = facePace <= 0 ? clamp((0.47 - min(abs(a), Double.pi - abs(a))) / 0.44, 0, 1) : 0
        let damping = 0.55 + 1.15 * (1 - normalPart) + 6.7 * faceDamping
        let rate = clamp((rateAfterFriction - normal * face.arm * dt / k) * max(0, 1 - dt * damping), -9, 9)
        p.tumbleRoll = wrap(a + rate * dt); p.bankRate = rate
        if abs(p.tumbleRoll) < 0.0015 && abs(rate) < 0.008 { p.tumbleRoll = 0; p.bankRate = 0 }
        guard result.u.isFinite, result.w.isFinite else { throw PassSuspensionError.invalidState }
        try commit(p, to: &state)
        return result
    }

    // Pure helpers used by the current path from air-chassis.js and
    // endwise.js; archived discontinuous support formulas are excluded.
    private func tyreSupport(_ p: PassSuspensionState) -> Double {
        if p.tumblePitch != 0 {
            return clamp((min(cos(p.tumbleRoll), cos(p.tumblePitch)) - 0.33) / 0.60, 0, 1)
        }
        return p.tumbleRoll == 0 ? 1 : clamp((cos(p.tumbleRoll) - 0.33) / 0.60, 0, 1)
    }
    private func bothAxes(_ p: PassSuspensionState) -> Bool {
        abs(p.tumblePitch) > 0.03 && abs(p.tumbleRoll) > 0.03
    }
    private func freeRoll(_ p: inout PassSuspensionState, dt: Double, wind: Double) {
        p.bankRate = clamp(p.bankRate + p.rollRate, -9, 9) * (1 - dt * (0.045 + 0.075 * wind))
        p.flightRate = clamp(p.flightRate + p.pitchRate, -3.3, 3.3)
        p.rollRate = 0; p.pitchRate = 0
        p.tumbleRoll = wrap(p.tumbleRoll + p.bankRate * dt)
        if p.endRate != 0 {
            p.endRate *= 1 - dt * (0.06 + 0.10 * wind)
            p.tumblePitch = wrap(p.tumblePitch + p.endRate * dt)
        }
    }
    private func settleRoll(_ p: inout PassSuspensionState, dt: Double) {
        guard p.tumbleRoll != 0 || p.bankRate != 0 else { return }
        let a = p.tumbleRoll, c = cos(a), s = sin(a)
        let h = c >= 0 ? setup.cgHeight : 1.28 - setup.cgHeight
        var face = c >= 0 ? a : wrap(a - sign(a) * Double.pi)
        let side = abs(abs(a) - Double.pi / 2) < 0.13
        if side { face = a - sign(a) * Double.pi / 2 }
        let half = 0.5 * setup.track
        let k = rollRadius2 + h * h + half * half
        let arm = half * sign(s) * c - h * sign(c) * s
        let edge = 0.14
        let torque = abs(face) < edge
            ? -Self.gravity * (side ? h : half) * face / (edge * k)
            : -Self.gravity * arm / k
        p.bankRate += (torque - (abs(face) < edge ? 9.8 : 1.2) * p.bankRate) * dt
        p.tumbleRoll = wrap(a + p.bankRate * dt)
        if abs(face) < 0.0015 && abs(p.bankRate) < 0.008 {
            p.tumbleRoll = side ? sign(a) * Double.pi / 2 : (c >= 0 ? 0 : sign(a) * Double.pi)
            p.bankRate = 0
        }
    }
    private func landRoll(_ p: inout PassSuspensionState, shock: Double) {
        guard p.tumbleRoll != 0 else { return }
        let a = p.tumbleRoll, c = cos(a), s = sin(a)
        let h = c >= 0 ? setup.cgHeight : 1.28 - setup.cgHeight
        let half = 0.5 * setup.track
        let arm = -half * clamp(s / 0.36, -1, 1) * c + h * sign(c) * s
        let normal = max(0, shock - p.bankRate * arm)
        p.bankRate = clamp(p.bankRate + normal * arm / (rollRadius2 + arm * arm), -8, 8) * 0.72
    }
    private func endLength(_ s: Double) -> Double {
        setup.wheelbase * (s < 0 ? 1 - setup.frontWeight : setup.frontWeight)
    }
    private func contactArm(_ a: Double) -> Double {
        let s = sin(a), c = cos(a)
        let h = c >= 0 ? setup.cgHeight : 1.28 - setup.cgHeight, l = endLength(s)
        return -(l * l - h * h) * s * c / hypot(l * s, h * c)
    }
    private func landEnd(_ p: inout PassSuspensionState, shock: Double, gradeError: Double) {
        guard p.tumblePitch != 0 || p.endRate != 0 else { return }
        let arm = contactArm(p.tumblePitch + gradeError), k = pitchRadius2
        let j = max(0, shock - arm * p.endRate) / (1 + arm * arm / k)
        p.endRate = clamp((p.endRate + j * arm / k) * 0.73, -7, 7)
    }
    private func settleEnd(_ p: inout PassSuspensionState, dt: Double) {
        let a = p.tumblePitch
        let arm = contactArm(a), upright = abs(a) < Double.pi / 2
        let target = upright ? 0 : sign(a) * Double.pi
        let near = wrap(a - target), h = upright ? setup.cgHeight : 1.28 - setup.cgHeight
        let half = 0.5 * setup.wheelbase
        let k = pitchRadius2 + h * h + half * half
        let damping = abs(near) < 0.18 ? 4.8 : 0.35
        p.endRate = clamp(p.endRate + (Self.gravity * arm / k - damping * p.endRate) * dt, -7, 7)
        p.tumblePitch = wrap(a + p.endRate * dt)
        if abs(near) < 0.0015 && abs(p.endRate) < 0.008 {
            p.tumblePitch = target; p.endRate = 0
        }
    }
    private func combinedLever(_ p: PassSuspensionState) -> (roll: Double, end: Double, y: Double) {
        let sr = sin(p.tumbleRoll), cr = cos(p.tumbleRoll)
        let se = sin(p.tumblePitch), ce = cos(p.tumblePitch)
        let h = cr * ce > 0 ? setup.cgHeight : 1.28 - setup.cgHeight
        let w = 0.5 * setup.track, l = endLength(se)
        let cross = w * w * sr * sr + h * h * cr * cr
        let y = sqrt(cross * ce * ce + l * l * se * se)
        return (-(w * w - h * h) * sr * cr * ce * ce / y,
                -(l * l - cross) * se * ce / y, y)
    }
    private func landBoth(_ p: inout PassSuspensionState, shock: Double) {
        let c = combinedLever(p), k = rollRadius2, j = pitchRadius2
        let relative = shock - c.roll * p.bankRate - c.end * p.endRate
        let dv = max(0, relative) / (1 + c.roll * c.roll / k + c.end * c.end / j)
        p.bankRate = clamp(0.72 * (p.bankRate + dv * c.roll / k), -8, 8)
        p.endRate = clamp(0.73 * (p.endRate + dv * c.end / j), -7, 7)
    }
    private func settleBoth(_ p: inout PassSuspensionState, dt: Double) {
        let c = combinedLever(p), h2 = c.y * c.y
        p.bankRate = clamp(p.bankRate +
            (Self.gravity * c.roll / (rollRadius2 + h2 + c.roll * c.roll) - 1.4 * p.bankRate) * dt, -9, 9)
        p.endRate = clamp(p.endRate +
            (Self.gravity * c.end / (pitchRadius2 + h2 + c.end * c.end) - 1.4 * p.endRate) * dt, -7, 7)
        p.tumbleRoll = wrap(p.tumbleRoll + p.bankRate * dt)
        p.tumblePitch = wrap(p.tumblePitch + p.endRate * dt)
        if abs(abs(p.tumblePitch) - Double.pi) < 0.0015 && abs(p.endRate) < 0.008 {
            p.tumblePitch = sign(p.tumblePitch) * Double.pi; p.endRate = 0
        }
        if abs(abs(p.tumbleRoll) - Double.pi) < 0.0015 && abs(p.bankRate) < 0.008 {
            p.tumbleRoll = sign(p.tumbleRoll) * Double.pi; p.bankRate = 0
        }
    }
}
