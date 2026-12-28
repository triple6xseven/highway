import Foundation

/// Cumulative native state and rail seam compared with pinned actual JS.
/// No restored/checkpoint injection or replacement trajectory is used.
@main
@MainActor
enum CrestChecks {
    struct Failure: Error, CustomStringConvertible { let description: String; init(_ text: String) { description = text } }
    struct Oracle: Decodable { let pin, ruleset: String; let scenarios: [Scenario]; let long: [BoundaryRow] }
    struct BoundaryRow: Decodable { let command: PassAssistCommand; let expected: GroundedRideSnapshot }
    struct Scenario: Decodable { let name: String; let rows: [Row]; let lift, land, air: Int; let maxY: Double }
    struct Row: Decodable {
        let command: PassAssistCommand
        let expected, beforeRail: GroundedRideSnapshot
        let rail: PassRailResolution
    }
    nonisolated static func require(_ yes: @autoclosure () -> Bool, _ why: @autoclosure () -> String) throws { if !yes() { throw Failure(why()) } }
    /// Recursively compare every typed value, including exact enum/counter/
    /// boolean/optional-presence decisions. Same cumulative tolerance as the
    /// inner session parity gate, not a loose final-pose comparison.
    struct Comparison {
        var leaves = 0, maxAbsolute = 0.0, worst = ""
        mutating func all(_ actual: Any, _ expected: Any, _ whereAt: String) throws {
            try require(Swift.type(of: actual) == Swift.type(of: expected), "\(whereAt) type mismatch")
            if let a = actual as? GroundedRideDisposition, let e = expected as? GroundedRideDisposition {
                try require(a == e, "\(whereAt) disposition \(a) vs \(e)")
                return
            }
            if Swift.type(of: actual) == Double.self, let a = actual as? Double, let e = expected as? Double {
                let delta = abs(a - e), limit = max(1e-7, abs(e) * 2e-10)
                guard a.isFinite, e.isFinite, delta <= limit else {
                    throw Failure("\(whereAt): Swift \(a), JS \(e), delta \(delta), limit \(limit)")
                }
                leaves += 1
                if delta > maxAbsolute { maxAbsolute = delta; worst = whereAt }
                return
            }
            if Swift.type(of: actual) == Bool.self, let a = actual as? Bool, let e = expected as? Bool {
                try require(a == e, "\(whereAt) bool \(a) vs \(e)"); return
            }
            if Swift.type(of: actual) == Int.self, let a = actual as? Int, let e = expected as? Int {
                try require(a == e, "\(whereAt) int \(a) vs \(e)"); return
            }
            if Swift.type(of: actual) == String.self, let a = actual as? String, let e = expected as? String {
                try require(a == e, "\(whereAt) identity \(a) vs \(e)"); return
            }
            let a = Mirror(reflecting: actual), e = Mirror(reflecting: expected)
            if a.displayStyle == .optional || e.displayStyle == .optional {
                try require(a.displayStyle == e.displayStyle && a.children.count == e.children.count,
                            "\(whereAt) optional presence mismatch")
                if let x = a.children.first, let y = e.children.first { try all(x.value, y.value, whereAt + ".some") }
                return
            }
            try require(a.displayStyle == .struct && e.displayStyle == .struct && a.children.count == e.children.count,
                        "\(whereAt) unsupported state leaf")
            for (x,y) in zip(a.children,e.children) {
                try require(x.label == y.label && x.label != nil, "\(whereAt) field mismatch")
                try all(x.value, y.value, whereAt + "." + x.label!)
            }
        }
    }
    static func main() throws {
        let data = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
        let oracle = try JSONDecoder().decode(Oracle.self, from: data)
        try require(oracle.pin == GroundedPassConfiguration.sourceRevision && oracle.ruleset == GroundedPassConfiguration.ruleset, "source pin")
        try require(oracle.scenarios.map(\.name) == ["nitro", "brake", "coast", "air-steer", "rolled-refusal"], "scenario set")
        var cmp=Comparison(),commands=0,flightTicks=0,landings=0,brakedFlight=0,afterLanding=0
        for trace in oracle.scenarios {
            var ride=try GroundedCanyonRide(vehicleID:31,configuration:GroundedZxcSportLab.configuration(),allowsPracticeBacking:true,allowsPracticeFlight:true)
            for row in trace.rows {
                let before=ride.snapshot, result=ride.step(row.command), label="\(trace.name)/\(row.expected.ground.tick)"
                if trace.name=="rolled-refusal" && row.expected.ground.tick==trace.lift {
                    let retry=ride.step(.init(steer:0,throttle:1,brake:0,handbrake:0,nitro:true))
                    try require(result.disposition == .unsupportedTakeoff && result==retry && ride.snapshot==before &&
                        row.expected.ground.suspension.tumbleRoll != 0 && result.takeoff?.wouldLiftOff==true,"\(label): unsupported tilted flight committed")
                    break
                }
                try require(result.disposition == .advanced && result.committedTick==row.expected.ground.tick,
                    "\(label): expected committed practice tick, got \(result.disposition) \(result.component ?? "")")
                let snap=ride.snapshot
                try require(!result.scoringAvailable,"\(label): mechanical receipt gained authority")
                try cmp.all(snap,row.expected,label+" state")
                guard let preRail=result.preRail, let rail=result.rail else { throw Failure(label + " missing rail seam") }; try cmp.all(preRail.motion,row.beforeRail.ground.motion,label+" pre-rail motion")
                try cmp.all(rail,row.rail,label+" rail result")
                if snap.crest?.airborne==true {
                    flightTicks+=1
                    if before.crest?.airborne==true {
                        try require(snap.ground.suspension.frontLoad==0 && snap.ground.suspension.rearLoad==0 &&
                                    snap.ground.suspension.support==0 && snap.ground.suspension.gradeForce==0,
                                    "\(label): tyre contact/load in free flight")
                        if row.command.brake==1 { brakedFlight+=1 }
                    }
                }
                if before.crest?.airborne==true && snap.crest?.airborne==false {
                    landings+=1
                    try require(snap.ground.suspension.preLanding>2 && snap.crest?.airY==0 && snap.crest?.airV==0 &&
                        snap.ground.motion.longitudinal != snap.ground.motion.v,
                        "\(label): landing attenuation/history ordering")
                }
                if trace.land>0 && snap.ground.tick>trace.land { afterLanding+=1 }
                commands+=1
            }
        }
        try require(flightTicks==200 && landings==4 && brakedFlight>40 && afterLanding>500,"flight/landing coverage")
        // Default legacy ride refuses the exact first takeoff with prior state intact.
        var legacy=try GroundedCanyonRide(vehicleID:31,configuration:GroundedZxcSportLab.configuration())
        for row in oracle.scenarios[0].rows.prefix(oracle.scenarios[0].lift) {
            let before=legacy.snapshot, receipt=legacy.step(row.command)
            if row.expected.ground.tick==321 {
                try require(receipt.disposition == .unsupportedTakeoff && legacy.snapshot==before &&
                            legacy.snapshot.crest==nil && legacy.step(row.command)==receipt,"legacy takeoff refusal changed")
            }
        }
        do {
            _=try GroundedCanyonRide(vehicleID:1,configuration:GroundedZxcSportLab.configuration(),allowsPracticeFlight:true)
            throw Failure("foreign vehicle admitted for flight")
        } catch GroundedRideError.unsupportedMode {}
        let custom=try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,
            scope:"standalone-pass",stock:true,speedAssist:0.5,resolvedRailHistory:true)
        do {
            _=try GroundedCanyonRide(vehicleID:31,configuration:custom,allowsPracticeFlight:true)
            throw Failure("custom assist admitted for flight")
        } catch GroundedRideError.unsupportedMode {}
        do {
            _=try GroundedPassSession(vehicleID:31,configuration:GroundedZxcSportLab.configuration(),
                initial:GroundedPassState.fresh(vehicleID:31,handling:"sport"),allowsPracticeFlight:true)
            throw Failure("arbitrary initial state admitted for flight")
        } catch GroundedPassError.unsupportedMode {}
        try authorityChecks()
        try longBoundary(oracle.long)
        try bindingCheck(oracle.scenarios[0])
        try railCheck()
        print("NATIVE_CREST_PARITY_PASS commands=\(commands) fields=\(cmp.leaves) flightTicks=\(flightTicks) landings=\(landings) brakedFlight=\(brakedFlight) afterLanding=\(afterLanding) maxAbs=\(cmp.maxAbsolute)")
    }
    static func authorityChecks() throws {
        let config=try GroundedZxcSportLab.configuration(), route=try CanyonPassRoute(mode:config.drivetrainMode)
        var inner=try GroundedPassSession(vehicleID:31,configuration:config,allowsPracticeFlight:true)
        let rest=inner.state
        do { try inner.advancePracticeCrest(route:route); throw Failure("crest without actual previous motion admitted") }
        catch GroundedPassError.unsupportedContact {try require(inner.state==rest && inner.crest==CanyonCrestState(),"arbitrary crest attempt mutated state")}
        let sample=try route.context(at:0)
        let road=GroundedPassRoad(curvature:sample.curvature,slope:sample.grade,vertical:sample.vertical)
        let drive=PassAssistCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:false)
        _=try inner.step(command:drive,road:road)
        let pending=inner.state
        do {_=try inner.step(command:drive,road:road);throw Failure("skipping pending crest admitted")}
        catch GroundedPassError.unsupportedContact {try require(inner.state==pending,"skipped crest mutated state")}
        try inner.advancePracticeCrest(route:route);let settled=inner.state
        do {try inner.advancePracticeCrest(route:route);throw Failure("repeated crest admitted")}
        catch GroundedPassError.unsupportedContact {try require(inner.state==settled,"repeated crest mutated state")}
        var ride=try GroundedCanyonRide(vehicleID:31,configuration:config,allowsPracticeBacking:true,allowsPracticeFlight:true)
        let both=PassAssistCommand(steer:0,throttle:1,brake:1,handbrake:0,nitro:false)
        try require(ride.step(both).disposition == .advanced,"prior support must be established before line-lock")
        let before=ride.snapshot,stop=ride.step(both)
        try require(stop.disposition == .unsupportedComponent && stop.component=="unsupportedLineLock" &&
                    stop==ride.step(drive) && ride.snapshot==before,"unported loaded line-lock bypassed under flight option")
    }
    static func longBoundary(_ rows: [BoundaryRow]) throws {
        try require(rows.count==2184,"actual later crest input set")
        var ride=try GroundedCanyonRide(vehicleID:31,configuration:GroundedZxcSportLab.configuration(),allowsPracticeBacking:true,allowsPracticeFlight:true)
        for row in rows {
            let before=ride.snapshot, result=ride.step(row.command), n=row.expected.ground.tick
            if n==2184 {
                try require(row.expected.crest?.airborne==true && row.expected.ground.suspension.tumbleRoll != 0 &&
                    result.disposition == .unsupportedTakeoff && result.takeoff?.wouldLiftOff==true && result==ride.step(row.command) &&
                    ride.snapshot==before && before.crest?.landings==1,"later actual cliff/rail-assisted tilted lift must stop atomically")
            } else {
                let a=ride.snapshot,b=row.expected
                try require(result.disposition == .advanced && a.ground.tick==n && a.history.hits==b.history.hits &&
                    a.crest?.airborne==b.crest?.airborne && a.crest?.landings==b.crest?.landings,
                    "long boundary discrete state at \(n): \(result.disposition) \(result.component ?? "")")
                // Scope test only, not a full-route numerical qualification.
                // The four short flight traces compare *all* stored leaves.
                try require(abs(a.ground.motion.s-b.ground.motion.s)<1e-6 && abs(a.ground.motion.x-b.ground.motion.x)<1e-6 &&
                    abs(a.ground.motion.v-b.ground.motion.v)<1e-6,"long boundary pose drift at \(n)")
            }
        }
        print("NATIVE_CREST_LATER_TILTED_REFUSAL_PASS committed=2183 attempted=2184")
    }
    static func railCheck() throws {
        let config=try GroundedZxcSportLab.configuration()
        let handler=try CanyonRailContact(vehicleID:31,mode:config.drivetrainMode)
        var input=PassRailState(body:.init(s:50,x:0,v:35,vx:0,yaw:0,heading:0,slip:0,rollRate:0,pitchRate:0,
            impact:0,impactSpeed:0,airborne:true,prototype:false,bodyContact:false,tumbleRoll:0,tumblePitch:0),
            dynamics:.init(yawRate:0,longitudinal:35,lateral:0,frontFlex:0,rearFlex:0),
            chain:.init(chain:0,comboTime:0,grace:0,entry:0,links:0,direction:0,multiplier:1,drifting:false),
            hits:0,cooldown:0,impactPeak:0)
        let before=input
        do { _=try handler.resolve(state:&input,input:.init(fromX:0,curvature:0));throw Failure("legacy rail accepted airborne") }
        catch PassRailError.unsupportedBody {try require(input==before,"legacy airborne rejection mutated state")}
        let free=try handler.resolve(state:&input,input:.init(fromX:0,curvature:0),allowsUprightAirborne:true)
        try require(!free.touched && input.body.railGap==6.4-(0.36+0.90),"free flight rail gap")
        input.body.x=6.4;let touching=input
        do { _=try handler.resolve(state:&input,input:.init(fromX:0,curvature:0),allowsUprightAirborne:true);throw Failure("airborne rail contact admitted") }
        catch PassRailError.unsupportedBody {try require(input==touching,"airborne rail contact rejection mutated state")}
    }
    static func bindingCheck(_ trace: Scenario) throws {
        let binding=try ZxcSportTouchBinding(allowsPracticeBacking:true,allowsPracticeFlight:true)
        guard let h=binding.attachForHostTest() else { throw Failure("host attach") }
        binding.foregrounded();binding.focusGained()
        let title=CGRect(x:56,y:8,width:214,height:46)
        try require(binding.certifyLayoutForHostTest(viewport:CGRect(x:0,y:0,width:896,height:414),
                    safe:CGRect(x:56,y:8,width:784,height:377),
                    occupied:[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),
                              CGRect(x:656,y:341,width:184,height:44)],heading:title),"host layout")
        try require(binding.resume(),"host binding resume")
        guard let lease=binding.frameLease else { throw Failure("no frame lease") }
        let pad=NativeInputPoint(x:120,y:120)
        var router=NativeArrowTouchDispatch<Int,GroundedFrameLease>(handlers:h)
        router.begin(1,control:.gas,point:pad);router.begin(2,control:.nitro,point:pad)
        _=binding.frame(at:0,lease:lease)
        for row in trace.rows.prefix(350) {
            let frame=binding.frame(at:Double(row.expected.ground.tick)/120,lease:lease)
            try require(frame.committedTicks==1 && frame.state.phase == .driving && frame.command?.nitro==true &&
                        abs(frame.state.pose.s-row.expected.ground.motion.s)<1e-7 &&
                        frame.state.pose.airborne==row.expected.crest?.airborne &&
                        abs(frame.state.pose.airY-(row.expected.crest?.airY ?? 0))<1e-7 &&
                        abs(frame.state.pose.airPitch-row.expected.ground.suspension.airPitch)<1e-7 &&
                        frame.state.pose.y==frame.state.pose.groundY+frame.state.pose.airY,
                        "actual binding committed airborne pose at tick \(row.expected.ground.tick)")
        }
        let frozen=binding.snapshot
        try require(frozen.pose.airborne && frozen.pose.airY>0.1,"binding did not lift")
        h.interrupted(.captureLost)
        try require(binding.frame(at:9,lease:lease).disposition == .ignored && binding.snapshot.ride==frozen.ride &&
                    binding.snapshot.pose==frozen.pose && binding.frameLease==nil,"capture loss advanced or discarded flight")
        binding.focusGained();try require(binding.resume(),"resumed airborne ride")
        guard let fresh=binding.frameLease else { throw Failure("no resumed lease") }
        try require(fresh != lease && binding.frame(at:10,lease:fresh).disposition == .baseline,"stale frame debt")
        let next=binding.frame(at:10+1.0/120,lease:fresh)
        try require(next.command == .neutral && next.state.pose.airborne && next.state.ride.ground.tick==351,
                    "resume resurrected throttle/nitro or skipped air time")
        try binding.reset()
        try require(binding.snapshot.ride.crest == CanyonCrestState() && binding.snapshot.pose.airY==0 &&
            !binding.snapshot.pose.airborne && binding.snapshot.ride.history.ticks==0 &&
            binding.frame(at:11,lease:fresh).disposition == .ignored,"grid reset retained flight or stale callback")
        binding.leave()
    }
}
