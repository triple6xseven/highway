import Foundation

/// Host-only cumulative assembly parity. Never part of the application.
@main
enum SessionChecks {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }
    struct Vectors: Decodable {
        let schemaVersion: Int
        let sourceRevision, ruleset: String
        let coverage: [String: Int]
        let scenarios: [Scenario]
        let lineLockCases: [LineLockCase]
    }
    struct Scenario: Decodable {
        let vehicleID: Int
        let vehicleName, handling, type: String
        let initial: GroundedPassState
        let steps: [Step]
    }
    struct Step: Decodable {
        let command: PassAssistCommand
        let road: GroundedPassRoad
        let expected: GroundedPassState
        let receipt: GroundedPassReceipt
    }
    struct LineLockCase: Decodable {
        let vehicleID: Int
        let handling, label: String
        let initial: GroundedPassState
        let command: PassAssistCommand
        let road: GroundedPassRoad
        let expectBurn: Bool
        let expected: GroundedPassState?
        let receipt: GroundedPassReceipt?
    }

    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws {
        if !yes() { throw Failure(why) }
    }

    /// Every declared leaf is compared; matching only final velocity could
    /// hide lost scrub/steering/axle memory. Exact discrete values and strong
    /// cumulative floating tolerances. The component suites independently
    /// enforce their narrower single-stage limits.
    struct Comparison {
        var maxState = 0.0, maxReceipt = 0.0, maxRoad = 0.0
        var stateNumbers = 0, receiptNumbers = 0
        var maxStateField = "", maxReceiptField = ""

        mutating func all(_ actual: Any, _ expected: Any,
                          label: String, path: String, receipt: Bool) throws {
            // Compare exact stored type before casting; integer/Bool cannot
            // accidentally become a permissively-toleranced floating field.
            try require(Swift.type(of: actual) == Swift.type(of: expected),
                        "\(label) \(path) type mismatch")
            if Swift.type(of: actual) == Double.self, let a = actual as? Double, let e = expected as? Double {
                let delta = abs(a - e)
                let limit = max(1e-7, abs(e) * 2e-10)
                try require(a.isFinite && e.isFinite && delta <= limit,
                    "\(label) \(path): native \(a), JS \(e), delta \(delta), limit \(limit)")
                if receipt {
                    receiptNumbers += 1
                    if delta > maxReceipt { maxReceipt = delta; maxReceiptField = label + " " + path }
                } else {
                    stateNumbers += 1
                    if delta > maxState { maxState = delta; maxStateField = label + " " + path }
                }
                return
            }
            if Swift.type(of: actual) == Bool.self, let a = actual as? Bool, let e = expected as? Bool {
                try require(a == e, "\(label) \(path): native \(a), JS \(e)")
                return
            }
            if Swift.type(of: actual) == Int.self, let a = actual as? Int, let e = expected as? Int {
                try require(a == e, "\(label) \(path): native \(a), JS \(e)")
                return
            }
            if let a = actual as? String, let e = expected as? String {
                try require(a == e, "\(label) \(path): identity mismatch")
                return
            }
            let a = Mirror(reflecting: actual), e = Mirror(reflecting: expected)
            try require(a.displayStyle == .struct && e.displayStyle == .struct &&
                        a.children.count == e.children.count, "\(label) \(path) unsupported state leaf")
            for (x,y) in zip(a.children,e.children) {
                try require(x.label == y.label && x.label != nil, "\(label) \(path) field mismatch")
                try all(x.value,y.value,label: label,path: path+"."+x.label!,receipt:receipt)
            }
        }

        mutating func road(_ actual: CanyonRoadContext, _ expected: GroundedPassRoad, label: String) throws {
            for (channel,a,e) in [("curvature",actual.curvature,expected.curvature),
                                  ("grade",actual.grade,expected.slope),
                                  ("vertical",actual.vertical,expected.vertical)] {
                let delta = abs(a-e)
                try require(delta <= 1e-9, "\(label) native route \(channel) delta \(delta)")
                maxRoad = max(maxRoad,delta)
            }
            try require(actual.crossSlope == 0 && actual.bank == 0, "\(label) Canyon bank")
        }
    }

    static func configuration(_ handling: String = "sport", _ ruleset: String = GroundedPassConfiguration.ruleset,
                              scope: String = "standalone-pass", stock: Bool = true, reverse: Bool = false,
                              free: Bool = false, citySport: Bool = false, brakePivot: Bool = false,
                              forwardClutch: Bool = false, extra: Double = 0, overdrive: Double = 0,
                              burn: Double = 0) throws -> GroundedPassConfiguration {
        try .init(handling: handling, ruleset: ruleset, scope: scope, stock: stock, reverse: reverse,
                  free: free, citySport: citySport, brakePivot: brakePivot, forwardClutch: forwardClutch,
                  extraSoloNitro: extra, overdrive: overdrive, burn: burn)
    }

    static func reject(_ reason: GroundedPassError, _ label: String, _ run: () throws -> Void) throws {
        do { try run() }
        catch let e as GroundedPassError {
            try require(e == reason, "\(label): incorrect rejection \(e)")
            return
        }
        throw Failure("Expected rejection: " + label)
    }

    static func main() throws {
        try require(CommandLine.arguments.count == 2, "usage: session-checks oracle.json")
        let path = URL(fileURLWithPath: CommandLine.arguments[1])
        let byteCount = try path.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        try require(byteCount > 0 && byteCount <= 55_000_000, "oracle bound")
        let v = try JSONDecoder().decode(Vectors.self, from: Data(contentsOf: path))
        try require(v.schemaVersion == 1 && v.sourceRevision == GroundedPassConfiguration.sourceRevision &&
                    v.ruleset == GroundedPassConfiguration.ruleset, "oracle revision")
        try require(v.coverage.count == 21 && v.coverage.values.allSatisfy({ $0 > 0 }), "missing positive coverage")
        var cmp = Comparison(), count = 0, seen = Set<String>(), fleet = Set<Int>()
        for scenario in v.scenarios {
            let label = "\(scenario.vehicleID)/\(scenario.handling)/\(scenario.type)"
            try require(seen.insert(label).inserted, "duplicate scenario " + label)
            fleet.insert(scenario.vehicleID)
            let config = try configuration(scenario.handling, v.ruleset)
            var native = try GroundedPassSession(vehicleID: scenario.vehicleID, configuration: config,
                                                 initial: scenario.initial)
            try require(native.vehicleName == scenario.vehicleName && native.state == scenario.initial, "initial identity")
            if scenario.type == "full-bottle" {
                let fresh = try GroundedPassState.fresh(vehicleID: scenario.vehicleID, handling: scenario.handling)
                try cmp.all(fresh,scenario.initial,label:label,path:"fresh",receipt:false)
            }
            for (i,tick) in scenario.steps.enumerated() {
                let here = label + " tick \(i)"
                let receipt = try native.step(command: tick.command, road: tick.road)
                // Never reset native state to the next oracle checkpoint.
                try cmp.all(native.state,tick.expected,label:here,path:"state",receipt:false)
                try cmp.all(receipt,tick.receipt,label:here,path:"receipt",receipt:true)
                count += 1
            }
        }
        try require(count == 9580 && seen.count == 43 && fleet == Set([0,1,3,28,31,32]), "missing fixture rows")
        print("PASS \(count) cumulative stock full-step native/JS ticks through all seams")

        // Independently feed the existing native Canyon analytic sampler
        // from the native car's own current station for the two primary
        // vehicle families. The original source rail-gap receipt remains
        // external; no rail or flight solver is being smuggled in here.
        var routeTicks = 0
        for sc in v.scenarios where sc.vehicleID == 1 || sc.vehicleID == 31 {
            let cfg = try configuration(sc.handling, v.ruleset)
            let route = try CanyonPassRoute(mode: cfg.drivetrainMode)
            var native = try GroundedPassSession(vehicleID: sc.vehicleID, configuration: cfg, initial: sc.initial)
            for (i,tick) in sc.steps.enumerated() {
                let label = "native-route/\(sc.vehicleID)/\(sc.handling)/\(sc.type)/\(i)"
                let context = try route.context(at: native.state.motion.s)
                try cmp.road(context,tick.road,label:label)
                let road = GroundedPassRoad(curvature: context.curvature,slope: context.grade,vertical: context.vertical,
                                           railGap: tick.road.railGap)
                let receipt = try native.step(command: tick.command, road: road)
                try cmp.all(native.state,tick.expected,label:label,path:"state",receipt:false)
                try cmp.all(receipt,tick.receipt,label:label,path:"receipt",receipt:true)
                routeTicks += 1
            }
        }
        try require(routeTicks == 4_060, "primary native route coverage")
        print("PASS \(routeTicks) cumulative primary-car ticks with native Canyon derivatives")
        var lineRejects = 0, lineAccepted = 0
        for test in v.lineLockCases {
            let cfg = try configuration(test.handling)
            var native = try GroundedPassSession(vehicleID: test.vehicleID, configuration: cfg, initial: test.initial)
            if test.expectBurn {
                try reject(.unsupportedLineLock, test.label) { _ = try native.step(command: test.command, road: test.road) }
                try require(native.state == test.initial, "line-lock rejection mutated state")
                lineRejects += 1
            } else {
                guard let expect = test.expected, let seam = test.receipt else { throw Failure("line-lock neighbor incomplete") }
                let actual = try native.step(command: test.command, road: test.road)
                try cmp.all(native.state,expect,label:test.label,path:"state",receipt:false)
                try cmp.all(actual,seam,label:test.label,path:"receipt",receipt:true)
                lineAccepted += 1
            }
        }
        try require(lineRejects == 2 && lineAccepted == 8, "original line-lock boundary coverage")
        print("PASS supported simultaneous-pedal neighbors and positive line-lock rejection")

        for handling in ["classic","adrenaline","downhill","personal","zxc-raw","SPORT"] {
            try reject(.unsupportedMode,handling) { _ = try configuration(handling) }
        }
        try reject(.unsupportedMode,"history") { _ = try configuration("sport","3.1.1.1.2.1.2") }
        try reject(.unsupportedMode,"future") { _ = try configuration("sport",v.ruleset+"-new") }
        try reject(.unsupportedMode,"connected pass") { _ = try configuration(scope:"city-pass") }
        try reject(.unsupportedMode,"tuned") { _ = try configuration(stock:false) }
        try reject(.unsupportedMode,"reverse") { _ = try configuration(reverse:true) }
        try reject(.unsupportedMode,"free") { _ = try configuration(free:true) }
        try reject(.unsupportedMode,"city") { _ = try configuration(citySport:true) }
        try reject(.unsupportedMode,"pivot") { _ = try configuration(brakePivot:true) }
        try reject(.unsupportedMode,"clutch") { _ = try configuration(forwardClutch:true) }
        try reject(.unsupportedMode,"extra") { _ = try configuration(extra:0.1) }
        try reject(.unsupportedMode,"overdrive") { _ = try configuration(overdrive:0.1) }
        try reject(.unsupportedMode,"burn") { _ = try configuration(burn:0.1) }

        let cfg = try configuration()
        try reject(.unknownStockVehicle,"unknown car") { _ = try GroundedPassSession(vehicleID:33,configuration:cfg) }
        let wrong = try GroundedPassState.fresh(vehicleID:1,handling:"sport")
        try reject(.invalidState,"wrong checkpoint identity") {
            _ = try GroundedPassSession(vehicleID:31,configuration:cfg,initial:wrong)
        }
        var flight = try GroundedPassState.fresh(vehicleID:31,handling:"sport")
        flight.suspension.flightRate = 0.01
        try reject(.unsupportedContact,"prior air") {
            _ = try GroundedPassSession(vehicleID:31,configuration:cfg,initial:flight)
        }
        var native = try GroundedPassSession(vehicleID:31,configuration:cfg)
        let before = native.state
        let input = PassAssistCommand(steer:0,throttle:0.6,brake:0,handbrake:0,nitro:false)
        let plain = GroundedPassRoad(curvature:0,slope:0,vertical:0)
        var contacts: [GroundedPassRoad] = []
        var road = plain; road.airborne = true; contacts.append(road)
        road = plain; road.railContact = true; contacts.append(road)
        road = plain; road.flightContact = true; contacts.append(road)
        road = plain; road.banked = true; contacts.append(road)
        road = plain; road.prototype = true; contacts.append(road)
        road = plain; road.reverse = true; contacts.append(road)
        road = plain; road.impact = 0.01; contacts.append(road)
        road = plain; road.railGap = 0; contacts.append(road)
        for bad in contacts {
            try reject(.unsupportedContact,"outer event") { _ = try native.step(command:input,road:bad) }
            try require(native.state == before,"outer-event rejection mutated state")
        }
        // A separate rail-aware practice adapter may provide resolved
        // contact history, but the default session gate above is unchanged.
        let railCfg = try GroundedPassConfiguration(handling:"sport",ruleset:v.ruleset,
            scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        var railNative = try GroundedPassSession(vehicleID:31,configuration:railCfg)
        var resolved = plain
        resolved.impact = 0.1; resolved.railGap = 0
        _ = try railNative.step(command:input,road:resolved)
        let afterHistory = railNative.state
        resolved.railContact = true
        try reject(.unsupportedContact,"unresolved rail") { _ = try railNative.step(command:input,road:resolved) }
        try require(railNative.state == afterHistory,"unresolved rail mutated session")
        resolved.railContact = false; resolved.impact = 1.1
        try reject(.invalidContext,"invalid impact") { _ = try railNative.step(command:input,road:resolved) }
        try require(railNative.state == afterHistory,"invalid rail history mutated session")

        let initialRail = try GroundedPassState.fresh(vehicleID:31,handling:"sport",v:8,vx:2,x:5.7,s:10,yaw:0)
        var railSession = try GroundedPassSession(vehicleID:31,configuration:railCfg,initial:initialRail)
        let pm = railSession.state.motion, ps = railSession.state.suspension, sc = railSession.state.scrub
        var contact = PassRailState(body:.init(s:pm.s,x:pm.x,v:pm.v,vx:pm.vx,yaw:pm.yaw,
            heading:pm.heading,slip:pm.slip,rollRate:ps.rollRate,pitchRate:ps.pitchRate,
            impact:0,impactSpeed:0,railGap:nil,airborne:false,prototype:false,bodyContact:false,
            tumbleRoll:ps.tumbleRoll,tumblePitch:ps.tumblePitch),
            dynamics:.init(yawRate:pm.yawRate,longitudinal:pm.longitudinal,lateral:pm.lateral,
                           frontFlex:sc.frontFlex,rearFlex:sc.rearFlex),
            chain:.init(chain:0,comboTime:0,grace:0,entry:0,links:0,direction:0,multiplier:1,drifting:false),
            hits:0,cooldown:0,impactPeak:0)
        let handler = try CanyonRailContact(vehicleID:31,mode:railCfg.drivetrainMode)
        let contactBefore = contact
        var mismatched = contact; mismatched.body.x += 0.1
        try reject(.invalidState,"mismatched rail projection") {
            _ = try railSession.resolveGroundedRail(handler,state:&mismatched,input:.init(fromX:5.6,curvature:0))
        }
        try require(railSession.state == initialRail && contact == contactBefore,"rejected rail mutation")
        let receipt = try railSession.resolveGroundedRail(handler,state:&contact,input:.init(fromX:5.6,curvature:0))
        try require(receipt.touched && receipt.newHit && contact.hits == 1 &&
                    railSession.state.motion.x == contact.body.x && railSession.state.motion.v == contact.body.v &&
                    railSession.state.motion.frontWheel == initialRail.motion.frontWheel &&
                    railSession.state.motion.yaw == initialRail.motion.yaw &&
                    railSession.state.assists == initialRail.assists && railSession.state.scrub == initialRail.scrub &&
                    railSession.state.drivetrain == initialRail.drivetrain,
                    "exact rail response adoption without resets")
        var malformed = [GroundedPassRoad(curvature:.nan,slope:0,vertical:0),
                         GroundedPassRoad(curvature:0,slope:5,vertical:0)]
        road = plain; road.grip = 0.9; malformed.append(road)
        road = plain; road.crossSlope = 0.1; malformed.append(road)
        for bad in malformed {
            try reject(.invalidContext,"malformed road") { _ = try native.step(command:input,road:bad) }
            try require(native.state == before,"road rejection mutated state")
        }
        for dt in [0.0,1.0/60,Double.nan,Double.infinity] {
            try reject(.invalidContext,"wrong tick") { _ = try native.step(command:input,road:plain,dt:dt) }
            try require(native.state == before,"tick rejection mutated state")
        }

        // Late component rejection must undo earlier controls/drivetrain
        // changes; no partially advanced state after bad tyre memory.
        var badMemory = before; badMemory.scrub.rearFlex = 2
        var late = try GroundedPassSession(vehicleID:31,configuration:cfg,initial:badMemory)
        do {
            _ = try late.step(command:input,road:plain)
            throw Failure("Expected late tyre rejection")
        } catch let e as PassTireError { try require(e == .invalidState,"wrong late rejection") }
        try require(late.state == badMemory,"late tyre rejection partially committed session")

        print("PASS explicit unsupported contexts and atomic late-stage rejection")
        print("Compared \(cmp.stateNumbers) state and \(cmp.receiptNumbers) seam scalar values")
        print("Maximum state delta \(cmp.maxState) at \(cmp.maxStateField)")
        print("Maximum receipt delta \(cmp.maxReceipt) at \(cmp.maxReceiptField)")
        print("Maximum native route delta \(cmp.maxRoad)")
    }
}
