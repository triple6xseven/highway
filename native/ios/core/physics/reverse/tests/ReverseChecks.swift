import Foundation

// Real pinned JS practice ticks compared with the Swift outer/session/rail path.
// No synthetic speeds or arbitrary restored ride state are fed to the native ride.
@main
@MainActor
enum ReverseChecks {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }
    struct Oracle: Decodable { let pin, ruleset: String; let scenarios: [Scenario] }
    struct Scenario: Decodable { let name: String; let rows: [Row] }
    struct Row: Decodable {
        let command: PassAssistCommand
        let backing, stationary: Bool
        let s, x, yaw, v, vx, speed, hold, reverse, steer, heading, slip: Double
        let longitudinal, lateral, yawRate, frontWheel, rearWheel, cooldown, impact, rpm, roll, pitch: Double
        let hits, gear, tick: Int
    }
    static func require(_ value: Bool, _ why: @autoclosure () -> String) throws {
        if !value { throw Failure(why()) }
    }
    // Actual app binding, leases, reducer and pose publication, driven by the
    // same physical-identity dispatch as UIKit (not a physical phone test).
    static func bindingCheck(_ rows: [Row]) throws {
        let binding=try ZxcSportTouchBinding(allowsPracticeBacking:true)
        guard let h=binding.attachForHostTest() else { throw Failure("host attach") }
        binding.foregrounded();binding.focusGained()
        let title=CGRect(x:56,y:8,width:214,height:46)
        try require(binding.certifyLayoutForHostTest(viewport:CGRect(x:0,y:0,width:896,height:414),
                    safe:CGRect(x:56,y:8,width:784,height:377),
                    occupied:[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),
                              CGRect(x:656,y:341,width:184,height:44)],heading:title),"host layout")
        try require(binding.resume(),"eligible binding did not resume")
        guard let lease=binding.frameLease else { throw Failure("no frame lease") }
        let pad=NativeInputPoint(x:120,y:120)
        var router=NativeArrowTouchDispatch<Int,GroundedFrameLease>(handlers:h)
        router.begin(1,control:.gas,point:pad)
        _=binding.frame(at:0,lease:lease)
        for row in rows {
            if row.tick==201 { router.move(1,point:pad,over:.brake) }
            let frame=binding.frame(at:Double(row.tick)/120,lease:lease)
            try require(frame.committedTicks==1 && frame.state.phase == .driving &&
                        abs(frame.state.pose.s-row.s)<1e-7 && abs(frame.state.pose.speed-row.speed)<1e-7,
                        "binding/telemetry station or speed at \(row.tick)")
            if row.tick==580 { break }
        }
        let before=binding.snapshot
        try require(before.pose.speed>0 && before.ride.ground.motion.v==0,"reverse telemetry lost")
        h.interrupted(.captureLost)
        try require(binding.frame(at:9,lease:lease).disposition == .ignored &&
                    binding.snapshot.ride==before.ride && binding.frameLease==nil &&
                    binding.snapshot.input.liveCount==0,"capture cancellation retained touch/advanced ride")
        binding.focusGained()
        try require(binding.resume(),"return to practice")
        guard let fresh=binding.frameLease else { throw Failure("resume lease") }
        try require(fresh != lease && binding.frame(at:10,lease:fresh).disposition == .baseline,"stale time debt")
        let released=binding.frame(at:10+1.0/120,lease:fresh)
        try require(released.command == .neutral && released.state.pose.s<before.pose.s &&
                    released.state.pose.speed<before.pose.speed && released.state.pose.speed>0,
                    "release must decay residual speed, not resurrect brake or snap to rest")
        try binding.reset()
        try require(binding.snapshot.ride.history.reverseHold==0 && binding.snapshot.pose.speed==0 &&
                    binding.snapshot.ride.history.ticks==0 && binding.frame(at:11,lease:fresh).disposition == .ignored,
                    "fresh reset leaked reverse history or old frame")
        binding.leave()
    }

    static func main() throws {
        let data = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
        let vectors = try JSONDecoder().decode(Oracle.self, from: data)
        try require(vectors.pin == GroundedPassConfiguration.sourceRevision &&
                    vectors.ruleset == GroundedPassConfiguration.ruleset, "source pin")
        try require(vectors.scenarios.map(\.name) == ["straight", "left", "right", "release", "angled-clip"], "scenario set")
        var comparisons=0,reverseTicks=0,railTicks=0,clipped=0
        for trace in vectors.scenarios {
            var ride=try GroundedCanyonRide(vehicleID:31,configuration:GroundedZxcSportLab.configuration(), allowsPracticeBacking:true)
            for row in trace.rows {
                let prior=ride.snapshot
                let result=ride.step(row.command)
                let label="\(trace.name)/\(row.tick)"
                try require(result.disposition == .advanced && result.committedTick==row.tick,
                            "\(label): expected committed practice tick, got \(result.disposition)")
                let snap=ride.snapshot,m=snap.ground.motion,h=snap.history
                try require((m.s<prior.ground.motion.s)==row.backing && (m.s==0)==row.stationary &&
                            snap.ground.drivetrain.gear==row.gear && h.hits==row.hits &&
                            h.ticks==row.tick && snap.ground.tick==row.tick && !result.scoringAvailable,
                            "\(label): discrete mismatch")
                let pairs=[(m.s,row.s),(m.x,row.x),(m.yaw,row.yaw),(m.v,row.v),(m.vx,row.vx),
                    (h.reverseSpeed,row.reverse),(h.reverseHold,row.hold),(snap.ground.assists.steer,row.steer),
                    (m.heading,row.heading),(m.slip,row.slip),(m.longitudinal,row.longitudinal),
                    (m.lateral,row.lateral),(m.yawRate,row.yawRate),(m.frontWheel,row.frontWheel),
                    (m.rearWheel,row.rearWheel),(h.cooldown,row.cooldown),(h.impact,row.impact),
                    (snap.ground.drivetrain.rpm,row.rpm),(snap.ground.suspension.roll,row.roll),
                    (snap.ground.suspension.pitch,row.pitch)]
                for (field,p) in pairs.enumerated() {
                    try require(p.0.isFinite && p.1.isFinite && abs(p.0-p.1)<=max(1e-7,abs(p.1)*2e-10),
                                "\(label) field \(field): Swift \(p.0), JS \(p.1)")
                    comparisons+=1
                }
                if row.backing {
                    reverseTicks+=1
                    try require(result.reverse?.wouldReverse==true && result.takeoff==nil && result.rail != nil,
                                "\(label): driveCourse reverse must still run external guardrail but not passCrest")
                    // Wheel solver is NOT invoked in reverse. Preserve the actual last
                    // wheel, tire force, spring and powertrain states, including nonzero values.
                    try require(prior.ground.drivetrain==snap.ground.drivetrain &&
                                prior.ground.force==snap.ground.force && prior.ground.scrub==snap.ground.scrub &&
                                prior.ground.motion.frontWheel==m.frontWheel && prior.ground.motion.rearWheel==m.rearWheel,
                                "\(label): unowned component changed")
                    if result.rail?.touched==true {railTicks+=1}
                    if row.stationary {clipped+=1}
                }
            }
            if trace.name=="release" {try require(ride.snapshot.ground.motion.v>1.5,"release did not return to forward drive")}
        }
        try require(reverseTicks>2000 && railTicks>100 && clipped==4,"coverage: reverse \(reverseTicks), rail \(railTicks), clipped \(clipped)")
        let straight=vectors.scenarios[0].rows
        try bindingCheck(straight)
        // The default contract still fails closed, atomically, on the same
        // unsupported attempted tick. An unrelated car cannot opt into this slice.
        var legacy=try GroundedCanyonRide(vehicleID:31,configuration:GroundedZxcSportLab.configuration())
        for row in straight {
            let before=legacy.snapshot, result=legacy.step(row.command)
            if row.backing {
                let retry=legacy.step(row.command)
                try require(row.tick==508 && result.disposition == .unsupportedReverse &&
                            result==retry && before==legacy.snapshot,"legacy refusal changed")
                break
            }
        }
        do {
            _=try GroundedCanyonRide(vehicleID:1,configuration:GroundedZxcSportLab.configuration(),allowsPracticeBacking:true)
            throw Failure("foreign vehicle admitted for backing")
        } catch GroundedRideError.unsupportedMode { }
        let custom = try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,
            scope:"standalone-pass",stock:true,speedAssist:0.5,resolvedRailHistory:true)
        do {
            _=try GroundedCanyonRide(vehicleID:31,configuration:custom,allowsPracticeBacking:true)
            throw Failure("unqualified assist admitted for backing")
        } catch GroundedRideError.unsupportedMode { }
        var invalid=try GroundedCanyonRide(vehicleID:31,configuration:GroundedZxcSportLab.configuration(),allowsPracticeBacking:true)
        let before=invalid.snapshot
        let rejected=invalid.step(.init(steer:.nan,throttle:1,brake:0,handbrake:0,nitro:false))
        let retry=invalid.step(straight[0].command)
        try require(rejected.disposition == .invalidCommand && retry==rejected && invalid.snapshot==before,
                    "invalid input gained mutation/authority in opt-in mode")
        print("NATIVE_REVERSE_PARITY_PASS scenarios=\(vectors.scenarios.count) fields=\(comparisons) reverseTicks=\(reverseTicks) railTicks=\(railTicks) clipped=\(clipped)")
    }
}
