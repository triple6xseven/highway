import Foundation

/// Diagnostic ONLY. It deliberately does not convert the independent
/// strict ride gate into a passing test. Source-seeded component steps are
/// independent of the cumulative trace and distinguish local arithmetic
/// from amplification of previously accumulated errors.
@main
enum RidePrecisionProbe {
    struct Failure: Error, CustomStringConvertible { let description: String; init(_ text: String) { description = text } }
    struct Vectors: Decodable { let scenarios: [Scenario] }
    struct Scenario: Decodable {
        let vehicleID: Int
        let handling, kind: String
        let initial: GroundedRideSnapshot
        let steps: [Step]
    }
    struct Step: Decodable { let command: PassAssistCommand; let expected: GroundedRideSnapshot; let receipt: GroundedRideReceipt }
    struct Delta {
        let tick: Int, path: String, actual: Double, expected: Double
        var magnitude: Double { abs(actual - expected) }
        private func ordered(_ x: Double) -> UInt64 {
            let bits = x.bitPattern, sign: UInt64 = 1 << 63
            return bits & sign != 0 ? ~bits : (bits | sign)
        }
        var ulps: UInt64 { let a = ordered(actual), b = ordered(expected); return a > b ? a - b : b - a }
        var text: String { "tick=\(tick) \(path) Swift=\(actual) JS=\(expected) delta=\(actual - expected) ulps=\(ulps)" }
    }
    struct Analyzer {
        let name: String
        var first: [String: Delta] = [:], maximum: [String: Delta] = [:]
        var firstThreshold: [String: Delta] = [:]
        var firstDiscrete: String?
        var breaches = 0, discrete = 0, samples = 0
        var tickMaximum: Delta?
        mutating func compare(_ actual: Any, _ expected: Any, tick: Int, path: String) {
            if Swift.type(of: actual) != Swift.type(of: expected) {
                recordDiscrete("tick=\(tick) \(path) type mismatch")
                return
            }
            if Swift.type(of: actual) == Double.self, let a = actual as? Double, let e = expected as? Double {
                samples += 1
                let d = Delta(tick: tick, path: path, actual: a, expected: e)
                guard a.isFinite, e.isFinite else { recordDiscrete(d.text + " nonfinite"); return }
                if d.magnitude > 0 {
                    if first[path] == nil { first[path] = d }
                    if d.magnitude > (maximum[path]?.magnitude ?? 0) { maximum[path] = d }
                    if d.magnitude > (tickMaximum?.magnitude ?? 0) { tickMaximum = d }
                    for (label,threshold) in [("nonzero",0.0),("1e-14",1e-14),("1e-12",1e-12),("1e-10",1e-10),("1e-8",1e-8),("1e-7",1e-7)] {
                        if d.magnitude > threshold && firstThreshold[label] == nil { firstThreshold[label] = d }
                    }
                    let gate = max(1e-7, abs(e) * 2e-10)
                    if d.magnitude > gate {
                        breaches += 1
                        if firstThreshold["strict gate"] == nil { firstThreshold["strict gate"] = d }
                    }
                }
                return
            }
            if Swift.type(of: actual) == Bool.self, let a = actual as? Bool, let e = expected as? Bool {
                if a != e { recordDiscrete("tick=\(tick) \(path): \(a) vs \(e)") }; return
            }
            if Swift.type(of: actual) == Int.self, let a = actual as? Int, let e = expected as? Int {
                if a != e { recordDiscrete("tick=\(tick) \(path): \(a) vs \(e)") }; return
            }
            if Swift.type(of: actual) == String.self, let a = actual as? String, let e = expected as? String {
                if a != e { recordDiscrete("tick=\(tick) \(path): \(a) vs \(e)") }; return
            }
            if let a = actual as? GroundedRideDisposition, let e = expected as? GroundedRideDisposition {
                if a != e { recordDiscrete("tick=\(tick) \(path): \(a) vs \(e)") }; return
            }
            let a = Mirror(reflecting: actual), e = Mirror(reflecting: expected)
            if a.displayStyle == .optional || e.displayStyle == .optional {
                if a.displayStyle != e.displayStyle || a.children.count != e.children.count {
                    recordDiscrete("tick=\(tick) \(path) optional mismatch"); return
                }
                if let x = a.children.first, let y = e.children.first { compare(x.value, y.value, tick: tick, path: path+".some") }
                return
            }
            if a.displayStyle != .struct || e.displayStyle != .struct || a.children.count != e.children.count {
                recordDiscrete("tick=\(tick) \(path) unrecognized leaf"); return
            }
            for (x,y) in zip(a.children,e.children) {
                if x.label != y.label { recordDiscrete("tick=\(tick) \(path) label mismatch"); continue }
                compare(x.value,y.value,tick:tick,path:path+"."+(x.label ?? "?"))
            }
        }
        mutating func recordDiscrete(_ text: String) { discrete += 1; if firstDiscrete == nil { firstDiscrete = text } }
        func summary() {
            print("PRECISION \(name) samples=\(samples) strict-numeric-breaches=\(breaches) discrete=\(discrete)")
            if let mismatch = firstDiscrete { print("FIRST DISCRETE \(name) \(mismatch)") }
            for threshold in ["nonzero","1e-14","1e-12","1e-10","1e-8","1e-7","strict gate"] {
                if let d = firstThreshold[threshold] { print("FIRST \(name) \(threshold) \(d.text)") }
            }
            var groups: [String: Delta] = [:]
            for d in first.values.sorted(by: { $0.tick == $1.tick ? $0.path < $1.path : $0.tick < $1.tick }) {
                let group = d.path.split(separator: ".").prefix(3).joined(separator: ".")
                if groups[group] == nil { groups[group] = d }
            }
            for group in groups.keys.sorted() { if let d = groups[group] { print("FIRST GROUP \(name) \(group) \(d.text)") } }
            for d in maximum.values.sorted(by: { $0.magnitude > $1.magnitude }).prefix(12) { print("MAX \(name) \(d.text)") }
        }
    }

    static func project(_ ground: GroundedPassState, _ outer: GroundedRideHistory) -> PassRailState {
        let p = ground.motion, q = ground.suspension, d = ground.scrub
        return .init(body: .init(s:p.s,x:p.x,v:p.v,vx:p.vx,yaw:p.yaw,heading:p.heading,slip:p.slip,
                     rollRate:q.rollRate,pitchRate:q.pitchRate,impact:outer.impact,impactSpeed:outer.impactSpeed,
                     railGap:outer.railGap,airborne:false,prototype:false,bodyContact:false,tumbleRoll:q.tumbleRoll,tumblePitch:q.tumblePitch),
                     dynamics:.init(yawRate:p.yawRate,longitudinal:p.longitudinal,lateral:p.lateral,frontFlex:d.frontFlex,rearFlex:d.rearFlex),
                     chain:.init(chain:0,comboTime:0,grace:0,entry:0,links:0,direction:0,multiplier:1,drifting:false),
                     hits:outer.hits,cooldown:outer.cooldown,impactPeak:outer.impactPeak)
    }

    static func seeded(_ previous: GroundedRideSnapshot, _ step: Step, _ configuration: GroundedPassConfiguration,
                       _ route: CanyonPassRoute, _ rail: CanyonRailContact, index: Int, nativeRoad: Bool,
                       inner: inout Analyzer, final: inout Analyzer) throws {
        guard step.receipt.disposition == .advanced, let departure = step.receipt.departure,
              let witness = step.receipt.preRail, let expectedRail = step.receipt.rail else { return }
        var innerStep = try GroundedPassSession(vehicleID: previous.ground.vehicleID, configuration: configuration, initial: previous.ground)
        var clock = project(previous.ground, previous.history)
        try rail.advanceImpactClock(state: &clock)
        let context = nativeRoad ? try route.context(at: previous.ground.motion.s) : departure
        let road = GroundedPassRoad(curvature:context.curvature,slope:context.grade,vertical:context.vertical,
                                    grip:1,crossSlope:context.crossSlope,impact:clock.body.impact,railGap:clock.body.railGap)
        _ = try innerStep.step(command:step.command,road:road)
        // Original pre-rail witness supplies motion/rates. Other component
        // fields are unchanged by source rail/award (checked by generator).
        var expectedInner = step.expected.ground
        expectedInner.motion = witness.motion
        expectedInner.suspension.rollRate = witness.rollRate
        expectedInner.suspension.pitchRate = witness.pitchRate
        inner.compare(innerStep.state, expectedInner, tick:index, path:"inner.ground")
        var outer = previous.history
        outer.impact = clock.body.impact; outer.cooldown = clock.cooldown
        var projected = project(innerStep.state,outer)
        let railCurvature = nativeRoad ? try route.curvature(at:innerStep.state.motion.s) : witness.input.curvature
        let result = try innerStep.resolveGroundedRail(rail,state:&projected,input:.init(fromX:previous.ground.motion.x,curvature:railCurvature))
        final.compare(result,expectedRail,tick:index,path:"final.rail")
        final.compare(innerStep.state,step.expected.ground,tick:index,path:"final.ground")
        final.compare(projected.body.impact,step.expected.history.impact,tick:index,path:"final.impact")
        final.compare(projected.body.impactSpeed,step.expected.history.impactSpeed,tick:index,path:"final.impactSpeed")
        final.compare(projected.body.railGap as Any,step.expected.history.railGap as Any,tick:index,path:"final.railGap")
        final.compare(projected.hits,step.expected.history.hits,tick:index,path:"final.hits")
    }

    static func main() throws {
        guard CommandLine.arguments.count == 2 else { throw Failure("usage: ride-precision oracle.json") }
        let vectors = try JSONDecoder().decode(Vectors.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        guard let trace = vectors.scenarios.first(where: { $0.vehicleID == 1 && $0.handling == "pro" && $0.kind == "rail-scrapes" }) else {
            throw Failure("missing original failed trace")
        }
        let configuration = try GroundedPassConfiguration(handling:trace.handling,ruleset:GroundedPassConfiguration.ruleset,
                                                            scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        let route = try CanyonPassRoute(mode:configuration.drivetrainMode)
        let rail = try CanyonRailContact(vehicleID:trace.vehicleID,mode:configuration.drivetrainMode)
        var ride = try GroundedCanyonRide(vehicleID:trace.vehicleID,configuration:configuration)
        var cumulative = Analyzer(name:"cumulative"), sourceInner = Analyzer(name:"source-seeded-inner"), sourceFinal = Analyzer(name:"source-seeded-final")
        var roadInner = Analyzer(name:"native-road-seeded-inner"), roadFinal = Analyzer(name:"native-road-seeded-final")
        var previous = trace.initial
        let checkpoints: Set<Int> = [0,1,2,3,4,10,25,100,130,200,278,300,346,356,357,358,359,360,375,391,500,700,962]
        for (i,test) in trace.steps.enumerated() {
            cumulative.tickMaximum = nil
            let receipt = ride.step(test.command)
            cumulative.compare(receipt,test.receipt,tick:i,path:"receipt")
            cumulative.compare(ride.snapshot,test.expected,tick:i,path:"state")
            if checkpoints.contains(i) {
                let a = ride.snapshot.ground, e = test.expected.ground
                print("CHECKPOINT command=\(i) disposition=\(receipt.disposition) torqueDelta=\(a.drivetrain.torque-e.drivetrain.torque) rpmDelta=\(a.drivetrain.rpm-e.drivetrain.rpm) rearWheelDelta=\(a.motion.rearWheel-e.motion.rearWheel) yawDelta=\(a.motion.yaw-e.motion.yaw) vxDelta=\(a.motion.vx-e.motion.vx) sDelta=\(a.motion.s-e.motion.s) max=\(cumulative.tickMaximum?.text ?? "exact")")
            }
            if receipt.disposition != test.receipt.disposition {
                print("CUMULATIVE STOP command=\(i) component=\(receipt.component ?? "none")")
                break
            }
            if test.receipt.disposition == .advanced {
                do {
                    try seeded(previous,test,configuration,route,rail,index:i,nativeRoad:false,inner:&sourceInner,final:&sourceFinal)
                    try seeded(previous,test,configuration,route,rail,index:i,nativeRoad:true,inner:&roadInner,final:&roadFinal)
                } catch { print("SEEDED STOP command=\(i) \(error)"); break }
            }
            previous = test.expected
        }
        for analyzer in [cumulative, sourceInner, sourceFinal, roadInner, roadFinal] { analyzer.summary() }
        print("DIAGNOSTIC ONLY: strict verify-ride.sh unchanged. A numeric/discrete breach is not a parity pass.")
    }
}
