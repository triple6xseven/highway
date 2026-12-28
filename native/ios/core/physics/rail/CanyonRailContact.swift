import Foundation

enum PassRailError: Error, Equatable {
    case unsupportedMode
    case unknownStockVehicle
    case unsupportedBody
    case invalidInput
    case invalidState
}

/// The stock registry supplies only mass/inertia. railReach deliberately
/// shares one rounded body footprint across the fleet and cosmetic kits.
struct StockRailProfile {
    let name: String
    let mass, inertia: Double
}

struct PassRailBody: Codable, Equatable {
    var s, x, v, vx, yaw, heading, slip, rollRate, pitchRate: Double
    var impact, impactSpeed: Double
    var railGap: Double?
    // Current scope intentionally excludes unsupported body dynamics. The
    // outer solver must supply the actual flags, never clear them to fit.
    var airborne, prototype, bodyContact: Bool
    var tumbleRoll, tumblePitch: Double
}

struct PassRailDynamics: Codable, Equatable {
    var yawRate, longitudinal, lateral, frontFlex, rearFlex: Double
}

/// Exact fields touched by Drift.resetChain(), not the scoring judge or
/// points, best score, per-sector proof or record submission.
struct PassRailChain: Codable, Equatable {
    var chain, comboTime, grace, entry: Double
    var links, direction: Int
    var multiplier: Double
    var drifting: Bool

    mutating func reset() {
        chain = 0; comboTime = 0; grace = 0; entry = 0
        links = 0; direction = 0
        multiplier = 1; drifting = false
    }
}

struct PassRailState: Codable, Equatable {
    var body: PassRailBody
    var dynamics: PassRailDynamics
    var chain: PassRailChain
    var hits: Int
    var cooldown, impactPeak: Double
}

/// Curvature after motion integration, at the new station s; fromX is the
/// previous lateral position. On this single undivided route the original
/// guardrail receives fromX but does not consult it to select a corridor.
struct PassRailInput: Codable, Equatable {
    var fromX, curvature: Double
}

struct PassRailResolution: Codable, Equatable {
    let touched, newHit: Bool
}

/// Current stock standalone Canyon/Midnight Touge only. The guardrail is an
/// end-of-motion contact stage. It never advances station, overwrites yaw,
/// rewrites wheel velocities, or awards points. This is not a swept hull.
struct CanyonRailContact {
    static let sourceRevision = StockRailData.sourceRevision
    static let halfWidth = 6.4
    private static let radius = 0.36
    private static let width = 0.90
    private static let length = 2.17
    private static let maxCounter = 9_007_199_254_740_991 // JS safe integer
    let vehicleID: Int
    private let setup: StockRailProfile
    private let allowsPureRollScope: Bool
    var vehicleName: String { setup.name }

    init(vehicleID: Int, mode: StockPassMode, index: Int = 0, layout: Int = 1,
         direction: Int = 1, courseVersion: Int = 4) throws {
        guard StockPassMode.supportedRuleset == StockRailData.ruleset,
              [PassHandling.sport, .pro, .noobies].contains(mode.handling),
              index == 0, layout == 1, direction == 1, courseVersion == 4 else { throw PassRailError.unsupportedMode }
        guard StockRailData.profiles.indices.contains(vehicleID) else { throw PassRailError.unknownStockVehicle }
        self.vehicleID = vehicleID
        self.setup = StockRailData.profiles[vehicleID]
        allowsPureRollScope = vehicleID == 31 && mode.handling == .sport
    }

    private func checkGround(_ p: PassRailBody, allowsUprightAirborne: Bool = false,
                             allowsPureRoll: Bool = false) throws {
        if allowsPureRoll {
            guard allowsPureRollScope, allowsUprightAirborne, !p.prototype, p.tumblePitch == 0,
                  railRange(p.tumbleRoll, -Double.pi...Double.pi),
                  !p.airborne || !p.bodyContact,
                  p.airborne || p.bodyContact || p.tumbleRoll == 0 else { throw PassRailError.unsupportedBody }
        } else {
            guard (!p.airborne || allowsUprightAirborne), !p.prototype, !p.bodyContact,
                  p.tumbleRoll == 0, p.tumblePitch == 0 else { throw PassRailError.unsupportedBody }
        }
    }

    private func valid(_ state: PassRailState) -> Bool {
        let p = state.body, d = state.dynamics, c = state.chain
        let angle = (-Double.pi)...Double.pi
        let body = railRange(p.s, 0...10_000_000) && railRange(p.x, -10_000...10_000) &&
            railRange(p.v, 0...500) && railRange(p.vx, -500...500) &&
            railRange(p.yaw, angle) && railRange(p.heading, angle) && railRange(p.slip, angle) &&
            railRange(p.rollRate, -100...100) && railRange(p.pitchRate, -100...100)
        let impact = railRange(p.impact, 0...1) && railRange(p.impactSpeed, 0...100_000) &&
            (p.railGap.map { railRange($0, 0...Self.halfWidth) } ?? true) &&
            (0..<Self.maxCounter).contains(state.hits) && railRange(state.cooldown, -1...0.62) &&
            railRange(state.impactPeak, 0...1)
        let dynamics = railRange(d.yawRate, -100...100) && railRange(d.longitudinal, -1_000...1_000) &&
            railRange(d.lateral, -1_000...1_000) && railRange(d.frontFlex, (-Double.pi / 2)...(Double.pi / 2)) &&
            railRange(d.rearFlex, (-Double.pi / 2)...(Double.pi / 2))
        let chain = railRange(c.chain, 0...1e15) && railRange(c.comboTime, 0...1e9) &&
            railRange(c.grace, -1e9...1e9) && railRange(c.entry, 0...1e9) &&
            (0..<Self.maxCounter).contains(c.links) && (-1...1).contains(c.direction) && railRange(c.multiplier, 1...5)
        return body && impact && dynamics && chain
    }

    private func validate(_ state: PassRailState, allowsUprightAirborne: Bool = false, allowsPureRoll: Bool = false) throws {
        try checkGround(state.body, allowsUprightAirborne: allowsUprightAirborne, allowsPureRoll: allowsPureRoll)
        guard valid(state) else { throw PassRailError.invalidState }
    }

    private static func railReach(_ c: Double, _ s: Double) -> Double {
        radius + width * abs(c) + length * abs(s)
    }

    /// Original Drift.step's pre-motion cooldown/visual impact fade. This
    /// is deliberately a separate stage: call once BEFORE motion, then
    /// resolve() after motion and recomputing route curvature.
    func advanceImpactClock(state: inout PassRailState, dt: Double = TickClock.stepSeconds, allowsUprightAirborne: Bool = false, allowsPureRoll: Bool = false) throws {
        guard dt == TickClock.stepSeconds else { throw PassRailError.invalidInput }
        try validate(state, allowsUprightAirborne: allowsUprightAirborne, allowsPureRoll: allowsPureRoll)
        var next = state
        next.cooldown = max(0, next.cooldown - dt)
        next.body.impact = max(0, next.body.impact - next.impactPeak * dt / 0.32)
        try validate(next, allowsUprightAirborne: allowsUprightAirborne, allowsPureRoll: allowsPureRoll)
        state = next
    }

    /// The modern branch of Drift.guardrail -> railContact, with the
    /// divided/sloped rail branches consciously omitted for Canyon. Exact
    /// tangency is contact. An inward-moving scrape still corrects geometry
    /// and resets cooldown, but has no invented impulse or second bounce.
    func resolve(state: inout PassRailState, input: PassRailInput, allowsUprightAirborne: Bool = false, allowsPureRoll: Bool = false) throws -> PassRailResolution {
        guard railRange(input.fromX, -10_000...10_000), railRange(input.curvature, -1...1) else {
            throw PassRailError.invalidInput
        }
        try validate(state, allowsUprightAirborne: allowsUprightAirborne, allowsPureRoll: allowsPureRoll)
        var next = state, p = state.body, d = state.dynamics
        let side = p.x > 0 ? 1.0 : p.x < 0 ? -1.0 : p.x
        let c = cos(p.yaw), s = sin(p.yaw)
        let extent = Self.railReach(c, s)
        let depth = abs(p.x) + extent - Self.halfWidth
        p.railGap = max(0, -depth)
        if depth < 0 {
            next.body = p
            try validate(next, allowsUprightAirborne: allowsUprightAirborne, allowsPureRoll: allowsPureRoll)
            state = next
            return PassRailResolution(touched: false, newHit: false)
        }
        // Upright-only flight still refuses an actual airborne rail impulse.
        // The separate pure-roll capability preserves these real spring
        // roll/pitch rates; the subsequent freeRoll consumes them once.
        guard !p.airborne || allowsPureRoll else { throw PassRailError.unsupportedBody }
        let inv = 1 / setup.mass
        let front = Self.length * side * s / sqrt(s * s + 0.0019)
        let across = Self.width * side * c / sqrt(c * c + 0.0019)
        let arm = front * c - across * s
        let reach = side * extent
        let omega = d.yawRate - input.curvature * p.v / max(0.5, 1 - input.curvature * p.x)
        let approach = max(0, side * (p.vx + arm * omega))
        let bounce = 0.055 + 0.19 * approach / (approach + 7)
        let j = (1 + bounce) * approach / (inv + arm * arm / setup.inertia)
        p.vx -= side * j * inv
        d.yawRate -= side * arm * j / setup.inertia
        let glide = p.v - reach * d.yawRate
        let limit = j * 0.22
        let drag = railClamp(glide / (inv + reach * reach / setup.inertia), -limit, limit)
        p.v = max(0, p.v - drag * inv)
        d.yawRate += reach * drag / setup.inertia
        p.x -= side * depth
        p.heading = atan2(p.vx, p.v)
        p.slip = atan2(sin(p.yaw - p.heading), cos(p.yaw - p.heading))
        d.longitudinal = p.v * c + p.vx * s
        d.lateral = p.vx * c - p.v * s
        let newHit = next.cooldown <= 0
        if newHit {
            next.hits += 1
            p.impactSpeed = approach
            p.impact = min(1, 0.08 + approach * 0.074)
            next.impactPeak = p.impact
            next.chain.reset()
        }
        p.rollRate += side * min(0.92, j * inv * 0.072)
        p.pitchRate -= railClamp(drag * inv * 0.11, -0.62, 0.62)
        next.cooldown = 0.62
        next.body = p; next.dynamics = d
        try validate(next, allowsUprightAirborne: allowsUprightAirborne, allowsPureRoll: allowsPureRoll)
        state = next
        return PassRailResolution(touched: true, newHit: newHit)
    }

    /// Exact modern subset of settleImpact(p), for an explicit downstream
    /// policy that calls it. DO NOT call this after the Canyon rail response:
    /// the current course+handling branch returns from railContact directly,
    /// so its yaw and tread flex must remain untouched. No score/reset here.
    func settleImpact(state: inout PassRailState) throws {
        try validate(state)
        var next = state
        let heading = atan2(next.body.vx, max(1, next.body.v))
        next.body.heading = heading
        next.body.slip = 0
        next.body.yaw = heading
        next.dynamics.yawRate = 0
        next.dynamics.frontFlex = 0
        next.dynamics.rearFlex = 0
        try validate(next)
        state = next
    }
}

private func railRange(_ x: Double, _ limits: ClosedRange<Double>) -> Bool { x.isFinite && limits.contains(x) }
private func railClamp(_ x: Double, _ lo: Double, _ hi: Double) -> Double { max(lo, min(hi, x)) }
