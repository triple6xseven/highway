import Foundation

/// Host-only oracle executable; never include in iOS app bundle.
@main
enum RailChecks {
    struct Failure: Error, CustomStringConvertible { let description: String; init(_ text: String) { description = text } }
    struct Vectors: Decodable {
        let schemaVersion: Int
        let sourceRevision, ruleset: String
        let coverage: [String: Int]
        let scenarios: [Scenario]
        let settleCases: [SettleCase]
        let clockCases: [ClockCase]
    }
    struct Scenario: Decodable { let vehicleID: Int; let vehicleName, handling: String; let cases: [RailCase] }
    struct RailCase: Decodable {
        let kind: String
        let initial: PassRailState
        let input: PassRailInput
        let expected: PassRailState
        let resolution: PassRailResolution
    }
    struct SettleCase: Decodable { let vehicleID: Int; let handling: String; let initial, expected: PassRailState }
    struct ClockCase: Decodable { let vehicleID: Int; let handling: String; let initial: PassRailState; let rows: [PassRailState] }

    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws { if !yes() { throw Failure(why) } }
    static func mode(_ handling: String = "sport", ruleset: String = StockPassMode.supportedRuleset,
                     scope: String = "standalone-pass", stock: Bool = true, reverse: Bool = false,
                     burn: Double = 0, extra: Double = 0, overdrive: Double = 0) throws -> StockPassMode {
        try StockPassMode(handling: handling, ruleset: ruleset, scope: scope, stock: stock,
                          reverse: reverse, burn: burn, extraSoloNitro: extra, overdrive: overdrive)
    }
    static func rejectMode(_ label: String, _ body: () throws -> Void) throws {
        do { try body() } catch let error as PassDrivetrainError {
            try require(error == .unsupportedMode, "wrong mode rejection: \(label)"); return
        }
        throw Failure("accepted unsupported mode: " + label)
    }
    static func reject(_ reason: PassRailError, _ label: String, _ body: () throws -> Void) throws {
        do { try body() } catch let error as PassRailError {
            try require(error == reason, "wrong rail rejection: \(label) \(error)"); return
        }
        throw Failure("accepted invalid data: " + label)
    }
    static func bits(_ state: PassRailState) -> [UInt64] {
        let p=state.body, d=state.dynamics, c=state.chain
        let numbers = [p.s,p.x,p.v,p.vx,p.yaw,p.heading,p.slip,p.rollRate,p.pitchRate,p.impact,p.impactSpeed,
                       p.railGap ?? 0,p.tumbleRoll,p.tumblePitch,d.yawRate,d.longitudinal,d.lateral,d.frontFlex,d.rearFlex,
                       c.chain,c.comboTime,c.grace,c.entry,c.multiplier,state.cooldown,state.impactPeak].map(\.bitPattern)
        let integers = [state.hits,c.links,c.direction].map { UInt64(bitPattern: Int64($0)) }
        let flags = [p.railGap != nil,p.airborne,p.prototype,p.bodyContact,c.drifting].map { $0 ? UInt64(1) : UInt64(0) }
        return numbers + integers + flags
    }
    struct Errors {
        var maximum: [String: Double] = [:]
        mutating func check(_ actual: Double, _ expected: Double, _ field: String, _ label: String) throws {
            let delta = abs(actual - expected)
            let tolerance = max(1e-8, abs(expected) * 2e-12)
            guard actual.isFinite, expected.isFinite, delta <= tolerance else {
                throw Failure("\(label) \(field): Swift \(actual), JS \(expected), delta \(delta), tolerance \(tolerance)")
            }
            maximum[field] = max(maximum[field] ?? 0, delta)
        }
        mutating func state(_ a: PassRailState, _ b: PassRailState, _ label: String) throws {
            let p=a.body, q=b.body, d=a.dynamics, e=b.dynamics, c=a.chain, f=b.chain
            for (name,actual,expected) in [
                ("s",p.s,q.s),("x",p.x,q.x),("v",p.v,q.v),("vx",p.vx,q.vx),("yaw",p.yaw,q.yaw),("heading",p.heading,q.heading),
                ("slip",p.slip,q.slip),("rollRate",p.rollRate,q.rollRate),("pitchRate",p.pitchRate,q.pitchRate),
                ("impact",p.impact,q.impact),("impactSpeed",p.impactSpeed,q.impactSpeed),("yawRate",d.yawRate,e.yawRate),
                ("longitudinal",d.longitudinal,e.longitudinal),("lateral",d.lateral,e.lateral),
                ("frontFlex",d.frontFlex,e.frontFlex),("rearFlex",d.rearFlex,e.rearFlex),
                ("cooldown",a.cooldown,b.cooldown),("impactPeak",a.impactPeak,b.impactPeak),
                ("chain",c.chain,f.chain),("comboTime",c.comboTime,f.comboTime),("grace",c.grace,f.grace),
                ("entry",c.entry,f.entry),("multiplier",c.multiplier,f.multiplier)] {
                try check(actual,expected,name,label)
            }
            if let actual=p.railGap, let expected=q.railGap { try check(actual,expected,"railGap",label) }
            else { try require(p.railGap==nil && q.railGap==nil, "gap presence: \(label)") }
            try require(a.hits==b.hits && c.links==f.links && c.direction==f.direction && c.drifting==f.drifting,
                        "counter/chain decision: \(label)")
            try require(p.airborne==q.airborne && p.tumbleRoll==q.tumbleRoll && p.tumblePitch==q.tumblePitch &&
                        p.prototype==q.prototype && p.bodyContact==q.bodyContact, "body flags: \(label)")
        }
    }

    static func main() throws {
        try require(CommandLine.arguments.count == 2, "usage: rail-checks oracle.json")
        let path=URL(fileURLWithPath:CommandLine.arguments[1])
        let byteCount=try path.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
        try require(byteCount>0 && byteCount<=15_000_000,"oracle size")
        let v=try JSONDecoder().decode(Vectors.self,from:Data(contentsOf:path))
        try require(v.schemaVersion==1 && v.sourceRevision==StockRailData.sourceRevision && v.ruleset==StockRailData.ruleset &&
                    v.ruleset==StockPassMode.supportedRuleset,"oracle revision")
        try require(v.scenarios.count==99 && StockRailData.profiles.count==33 && v.settleCases.count==18 && v.clockCases.count==3,"oracle coverage")
        let keys=["touched","clear","left","right","newHit","cooldownContact","stationaryReset","approachPositive","inwardGlance","oldPositionInvariant","negativeCooldown","settle","clockTicks","clockExpired"]
        try require(Set(v.coverage.keys)==Set(keys) && v.coverage.values.allSatisfy{$0>0},"oracle case families")
        var errors=Errors(), observed=Set<String>(), cases=0, contacts=0, hits=0, clear=0
        for scenario in v.scenarios {
            let key="\(scenario.vehicleID)/\(scenario.handling)"
            try require(observed.insert(key).inserted,"duplicate scenario \(key)")
            let rail=try CanyonRailContact(vehicleID:scenario.vehicleID,mode:mode(scenario.handling))
            try require(rail.vehicleName==scenario.vehicleName && scenario.cases.count==62,"registry/fixture mismatch")
            var priorScrape: PassRailState?
            for (i,test) in scenario.cases.enumerated() {
                let label="\(key) \(i) \(test.kind)"
                var actual=test.initial
                let resolution=try rail.resolve(state:&actual,input:test.input)
                try require(resolution==test.resolution,"contact/hit decision \(label)")
                try errors.state(actual,test.expected,label)
                try require(actual.body.s==test.initial.body.s && actual.body.yaw==test.initial.body.yaw &&
                            actual.dynamics.frontFlex==test.initial.dynamics.frontFlex && actual.dynamics.rearFlex==test.initial.dynamics.rearFlex,
                            "rail unexpectedly settled yaw/flex or changed station \(label)")
                if resolution.touched {
                    contacts+=1
                    try require(actual.body.railGap==0 && actual.cooldown==0.62,"contact gap/cooldown \(label)")
                    if resolution.newHit {
                        hits+=1
                        try require(actual.hits==test.initial.hits+1 && actual.chain.chain==0 && actual.chain.comboTime==0 &&
                                    actual.chain.direction==0 && actual.chain.links==0 && actual.chain.multiplier==1 &&
                                    actual.chain.grace==0 && actual.chain.entry==0 && !actual.chain.drifting,"resetChain \(label)")
                    } else {
                        try require(actual.hits==test.initial.hits && actual.chain==test.initial.chain &&
                                    actual.body.impact==test.initial.body.impact && actual.body.impactSpeed==test.initial.body.impactSpeed &&
                                    actual.impactPeak==test.initial.impactPeak,"cooldown repeated hit or reset \(label)")
                    }
                } else {
                    clear+=1
                    let oldGap=actual.body.railGap
                    try require(oldGap != nil && (oldGap ?? 0)>0,"clear gap \(label)")
                    actual.body.railGap=test.initial.body.railGap
                    try require(bits(actual)==bits(test.initial),"clear path altered more than gap \(label)")
                    actual.body.railGap=oldGap
                }
                if test.kind=="inward-glance" || test.kind=="stationary-contact" {
                    try require(actual.body.v==test.initial.body.v && actual.body.vx==test.initial.body.vx &&
                                actual.body.impactSpeed==0,"invented impulse \(label)")
                }
                if test.kind=="cooldown-scrape" { priorScrape=actual }
                if test.kind=="old-other-side" { try require(priorScrape==actual,"previous position changed Canyon rail \(label)") }
                cases+=1
            }
        }
        try require(cases==6_138 && contacts==v.coverage["touched", default:0] && hits==v.coverage["newHit",default:0] &&
                    clear==v.coverage["clear",default:0],"actual branch coverage")
        for (i,test) in v.settleCases.enumerated() {
            let rail=try CanyonRailContact(vehicleID:test.vehicleID,mode:mode(test.handling))
            var actual=test.initial
            try rail.settleImpact(state:&actual)
            try errors.state(actual,test.expected,"explicit settle \(i)")
            try require(actual.body.slip==0 && actual.dynamics.yawRate==0 && actual.dynamics.frontFlex==0 && actual.dynamics.rearFlex==0 &&
                        actual.body.x==test.initial.body.x && actual.body.s==test.initial.body.s && actual.hits==test.initial.hits &&
                        actual.chain==test.initial.chain,"explicit settle side effect")
        }
        var clockTicks=0
        for test in v.clockCases {
            let rail=try CanyonRailContact(vehicleID:test.vehicleID,mode:mode(test.handling))
            var actual=test.initial
            for (i,want) in test.rows.enumerated() {
                try rail.advanceImpactClock(state:&actual)
                try errors.state(actual,want,"pre-tick clock \(i)")
                if i==73 { try require(actual.cooldown>0,"cooldown expired early") }
                if i==74 { try require(actual.cooldown==0,"cooldown not expired") }
                clockTicks+=1
            }
        }
        try require(clockTicks==240,"clock coverage")

        for name in ["classic","adrenaline","downhill","SPORT",""] {
            try rejectMode(name){_=try CanyonRailContact(vehicleID:31,mode:mode(name))}
        }
        try rejectMode("city"){_=try CanyonRailContact(vehicleID:31,mode:mode(scope:"city"))}
        try rejectMode("tuned"){_=try CanyonRailContact(vehicleID:31,mode:mode(stock:false))}
        try rejectMode("reverse"){_=try CanyonRailContact(vehicleID:31,mode:mode(reverse:true))}
        try rejectMode("legacy"){_=try CanyonRailContact(vehicleID:31,mode:mode(ruleset:"3.1.1.1.2.1.2"))}
        try rejectMode("burn"){_=try CanyonRailContact(vehicleID:31,mode:mode(burn:0.1))}
        try rejectMode("extra"){_=try CanyonRailContact(vehicleID:31,mode:mode(extra:0.1))}
        try rejectMode("overdrive"){_=try CanyonRailContact(vehicleID:31,mode:mode(overdrive:0.1))}
        for id in [-1,33,Int.max] { try reject(.unknownStockVehicle,"vehicle ID"){_=try CanyonRailContact(vehicleID:id,mode:mode())} }
        for index in [-1,1,14,15,Int.max] { try reject(.unsupportedMode,"course index"){_=try CanyonRailContact(vehicleID:31,mode:mode(),index:index)} }
        try reject(.unsupportedMode,"layout"){_=try CanyonRailContact(vehicleID:31,mode:mode(),layout:2)}
        try reject(.unsupportedMode,"uphill"){_=try CanyonRailContact(vehicleID:31,mode:mode(),direction:-1)}
        try reject(.unsupportedMode,"course version"){_=try CanyonRailContact(vehicleID:31,mode:mode(),courseVersion:3)}
        let rail=try CanyonRailContact(vehicleID:31,mode:mode())
        guard let example=v.scenarios.first(where:{$0.vehicleID==31})?.cases.first(where:{$0.kind=="hard-diagonal"}) else { throw Failure("missing ZXC probe") }
        let input=example.input
        func invalidBody(_ label: String, _ mutate: (inout PassRailBody)->Void) throws {
            var state=example.initial;mutate(&state.body)
            let before=bits(state)
            try reject(.unsupportedBody,label){_=try rail.resolve(state:&state,input:input)}
            try require(bits(state)==before,"unsupported body mutated state")
        }
        try invalidBody("airborne"){$0.airborne=true}
        try invalidBody("tumble roll"){$0.tumbleRoll=0.01}
        try invalidBody("tumble pitch"){$0.tumblePitch=0.01}
        try invalidBody("prototype"){$0.prototype=true}
        try invalidBody("body contact"){$0.bodyContact=true}
        func invalidState(_ label: String, _ mutate: (inout PassRailState)->Void) throws {
            var state=example.initial;mutate(&state)
            let before=bits(state)
            try reject(.invalidState,label){_=try rail.resolve(state:&state,input:input)}
            try require(bits(state)==before,"invalid state mutated")
        }
        try invalidState("NaN x"){$0.body.x = .nan}
        try invalidState("NaN flex"){$0.dynamics.frontFlex = .nan}
        try invalidState("negative speed"){$0.body.v = -1}
        try invalidState("station reversal"){$0.body.s = -1}
        try invalidState("out-of-domain yaw"){$0.body.yaw = 4}
        try invalidState("negative gap"){$0.body.railGap = -0.1}
        try invalidState("counter overflow"){$0.hits = Int.max}
        try invalidState("invalid impact"){$0.body.impact = 1.5}
        var state=example.initial
        let before=bits(state)
        try reject(.invalidInput,"NaN curvature"){_=try rail.resolve(state:&state,input:PassRailInput(fromX:0,curvature:.nan))}
        try reject(.invalidInput,"infinite old x"){_=try rail.resolve(state:&state,input:PassRailInput(fromX:.infinity,curvature:0))}
        try reject(.invalidInput,"variable impact clock"){try rail.advanceImpactClock(state:&state,dt:1/60)}
        try require(bits(state)==before,"invalid input mutated state")
        // Force a validly typed input whose contact output exceeds the
        // admitted roll-rate envelope. No partial correction may commit.
        var out=example.initial
        out.body.rollRate=out.body.x>0 ? 100 : -100
        let outputBefore=bits(out)
        try reject(.invalidState,"contact output domain"){_=try rail.resolve(state:&out,input:input)}
        try require(bits(out)==outputBefore,"invalid output committed partial rail state")
        print("PASS \(cases) rail cases (\(contacts) contact / \(clear) clear / \(hits) counted hits), 18 explicit settles, \(clockTicks) decay ticks")
        print("Max absolute errors: \(errors.maximum.sorted{$0.key<$1.key})")
    }
}
