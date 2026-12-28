import Foundation

/// Actual pinned web input sequences and exact source contact controls.
/// The cumulative native owner starts a new grid; no checkpoint injection.
@main
@MainActor
enum TiltedChecks {
    struct Failure: Error, CustomStringConvertible { let description: String; init(_ text: String) { description = text } }
    struct Oracle: Decodable {
        let pin, ruleset, mathRuntime: String; let scenarios: [Scenario]; let contacts: [Contact]; let bodies: [Body]
        let mathProbes: [MathProbe]
    }
    struct MathProbe: Decodable { let op,a,b,expected:String }
    struct Scenario: Decodable {
        let name: String; let rows: [Row]; let landings, air, airRail, body, early, firstLift, firstLanding: Int; let maxRoll: Double
    }
    struct Row: Decodable {
        let command: PassAssistCommand
        let expected, beforeRail: GroundedRideSnapshot
        let rail: PassRailResolution
        let bodyEntry: Bool
        let rawLanding: Landing?
    }
    struct Landing: Decodable { let height: Double; let proof: Proof }
    struct Proof: Decodable { let v,vx,s,x:Double }
    struct Contact: Decodable { let a,height,closing: Double; let touches: Bool }
    struct Body: Decodable { let a,rate,u,w,support,grip,expectedU,expectedW,expectedRoll,expectedRate: Double }
    nonisolated static func require(_ yes: @autoclosure () -> Bool, _ why: @autoclosure () -> String) throws { if !yes() { throw Failure(why()) } }
    nonisolated static func diagnosticLine(_ line:String) {
        // Unlike buffered print, preserve the first witnesses even if the
        // subsequent unchanged strict assertion terminates the process.
        FileHandle.standardError.write(Data((line+"\n").utf8))
    }
    /// Recursively compare every typed value, including exact enum/counter/
    /// boolean/optional-presence decisions. Same cumulative tolerance as the
    /// inner session parity gate, not a loose final-pose comparison.
    struct Comparison {
        var leaves = 0, maxAbsolute = 0.0, worst = ""
        var traceDivergence = false
        private var firstDifference = Set<String>(), firstMaterialDifference = Set<String>()
        init(traceDivergence: Bool = false) { self.traceDivergence = traceDivergence }
        // Bounded provenance for platform differences *before* a real gate
        // failure. Values can differ in low bits without failing tolerance.
        // These are observations only, never permission to skip a leaf.
        private mutating func witness(_ a:Double,_ e:Double,_ whereAt:String) {
            guard traceDivergence, whereAt.hasPrefix("guided-full/"),a.isFinite,e.isFinite,a != e,
                  let label=whereAt.split(separator:" ").dropFirst().first else { return }
            let parts=label.split(separator:".")
            let channel=parts.prefix(parts.count>2 && parts[1]=="ground" ? 3:2).joined(separator:".")
            let kind:String
            if firstDifference.insert(channel).inserted { kind="first-bit" }
            else if abs(a-e)>max(1e-12,abs(e)*1e-13),firstMaterialDifference.insert(channel).inserted {kind="first-growth"}
            else {return}
            TiltedChecks.diagnosticLine("NATIVE_TILTED_DRIFT \(kind) \(whereAt) swift=\(a) js=\(e) swiftWord=\(String(a.bitPattern,radix:16)) jsWord=\(String(e.bitPattern,radix:16))")
        }
        mutating func all(_ actual: Any, _ expected: Any, _ whereAt: String) throws {
            try require(Swift.type(of: actual) == Swift.type(of: expected), "\(whereAt) type mismatch")
            if let a = actual as? GroundedRideDisposition, let e = expected as? GroundedRideDisposition {
                try require(a == e, "\(whereAt) disposition \(a) vs \(e)")
                return
            }
            if Swift.type(of: actual) == Double.self, let a = actual as? Double, let e = expected as? Double {
                let delta = abs(a - e), limit = max(1e-7, abs(e) * 2e-10)
                witness(a,e,whereAt)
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
    // Fixed qualification boundary: 2,750 actual long-route input ticks
    // cover the third (positive-height) touchdown and 135 ground ticks
    // afterward. Beyond that, a separate diagnostic retains the SAME
    // numeric tolerance on the ported roll/flight/rail/translation fields,
    // not every force, drivetrain or tyre channel on the whole route.
    // HIGHWAY_TILTED_FULL_STRICT=1 requests the broader all-state gate.
    // It is intentionally not called a pass when any original field fails.
    static let longStrictTicks = 2750
    static func motionProjection(_ cmp: inout Comparison, _ a:PassMotionState, _ b:PassMotionState,_ at:String) throws {
        let pairs = [(a.v,b.v),(a.vx,b.vx),(a.x,b.x),(a.s,b.s),(a.yaw,b.yaw),
                     (a.heading,b.heading),(a.slip,b.slip),(a.longitudinal,b.longitudinal),
                     (a.lateral,b.lateral),(a.yawRate,b.yawRate)]
        for (i,p) in pairs.enumerated(){try cmp.all(p.0,p.1,at+" motion field \(i)")}
        try require(a.recovering==b.recovering,at+" recovering latch")
    }
    static func suspensionProjection(_ cmp: inout Comparison, _ a:PassSuspensionState, _ b:PassSuspensionState,_ at:String) throws {
        let pairs = [(a.roll,b.roll),(a.rollRate,b.rollRate),(a.pitch,b.pitch),(a.pitchRate,b.pitchRate),
                     (a.tumbleRoll,b.tumbleRoll),(a.tumblePitch,b.tumblePitch),(a.airPitch,b.airPitch),
                     (a.deflection,b.deflection),(a.heaveRate,b.heaveRate),(a.touchSpeed,b.touchSpeed),
                     (a.airTime,b.airTime),(a.flightAngle,b.flightAngle),(a.flightRate,b.flightRate),
                     (a.bankRate,b.bankRate),(a.endRate,b.endRate),(a.wheelImpulse,b.wheelImpulse),
                     (a.preLanding,b.preLanding),(a.landing,b.landing),(a.support,b.support)]
        for (i,p) in pairs.enumerated(){try cmp.all(p.0,p.1,at+" suspension field \(i)")}
    }
    // Explicit test-only choice; the current app/other callers remain on
    // platform semantics. Never switch profiles by detecting the host OS.
    nonisolated static var referenceTrig: PassReferenceTrig {
        ProcessInfo.processInfo.environment["HIGHWAY_TILTED_PINNED_REFERENCE"] == "1"
            ? .node24LinuxX64 : .platform
    }
    static func make(reference: PassReferenceTrig = referenceTrig) throws -> GroundedCanyonRide {
        try GroundedCanyonRide(vehicleID:31,configuration:GroundedZxcSportLab.configuration(),
                               allowsPracticeBacking:true,allowsPracticeFlight:true,allowsPracticePureRoll:true,
                               referenceTrig:reference)
    }
    static func mathDiagnostic(_ oracle:Oracle) throws {
        diagnosticLine("NATIVE_TILTED_JS_RUNTIME \(oracle.mathRuntime)")
        let reference=PassReferenceTrig.node24LinuxX64
        var counts=[String:Int](),platformMismatch=[String:Int](),referenceMismatch=[String:Int]()
        func word(_ s:String)throws->Double {
            guard let b=UInt64(s,radix:16) else {throw Failure("invalid diagnostic IEEE word")}
            return Double(bitPattern:b)
        }
        for p in oracle.mathProbes {
            let a=try word(p.a),b=try word(p.b),e=try word(p.expected)
            let platform:Double,pinned:Double?
            switch p.op {
            case "sin": platform=Foundation.sin(a);pinned=reference.sin(a)
            case "cos": platform=Foundation.cos(a);pinned=reference.cos(a)
            case "atan": platform=Foundation.atan(a);pinned=reference.atan(a)
            case "atan2": platform=Foundation.atan2(a,b);pinned=reference.atan2(a,b)
            case "exp": platform=Foundation.exp(a);pinned=nil
            case "hypot": platform=Foundation.hypot(a,b);pinned=nil
            case "cube": platform=Foundation.pow(a,3);pinned=nil
            default: throw Failure("invalid diagnostic operation")
            }
            counts[p.op,default:0]+=1
            if platform.bitPattern != e.bitPattern {
                platformMismatch[p.op,default:0]+=1
                if platformMismatch[p.op]==1 {diagnosticLine("NATIVE_TILTED_MATH platform first \(p.op) input=\(p.a),\(p.b) swift=\(String(platform.bitPattern,radix:16)) js=\(p.expected)")}
            }
            if let pinned=pinned,pinned.bitPattern != e.bitPattern {
                referenceMismatch[p.op,default:0]+=1
                if referenceMismatch[p.op]==1 {diagnosticLine("NATIVE_TILTED_MATH pinned first \(p.op) input=\(p.a),\(p.b) swift=\(String(pinned.bitPattern,radix:16)) js=\(p.expected)")}
            }
        }
        try require(counts.keys.count==7&&counts.values.reduce(0,+)>3500,"diagnostic primitive corpus missing")
        for op in counts.keys.sorted() {diagnosticLine("NATIVE_TILTED_MATH \(op) samples=\(counts[op]!) platformMismatch=\(platformMismatch[op,default:0]) pinnedMismatch=\(["sin","cos","atan","atan2"].contains(op) ? String(referenceMismatch[op,default:0]):"unported")")}
    }
    static func main() throws {
        let data=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]))
        let oracle=try JSONDecoder().decode(Oracle.self,from:data)
        try require(oracle.pin==GroundedPassConfiguration.sourceRevision&&oracle.ruleset==GroundedPassConfiguration.ruleset,"source pin")
        try require(oracle.scenarios.map(\.name)==["straight","left-soft","right-soft","left-hard","right-hard","left-physical","right-physical","guided-full"],"scenario set")
        try componentChecks(oracle)
        try lowSpeedBodyGuard()
        try railScopeGuard()
        let fullStrict=ProcessInfo.processInfo.environment["HIGHWAY_TILTED_FULL_STRICT"]=="1"
        try require(referenceTrig == .platform || fullStrict,"pinned reference requires full strict gate")
        try referenceScope()
        if fullStrict {try mathDiagnostic(oracle)}
        print("NATIVE_TILTED_REFERENCE \(referenceTrig)")
        var cmp=Comparison(traceDivergence:fullStrict),diagnostic=Comparison(),commands=0,strictTicks=0,diagnosticTicks=0,strictAirRail=0,strictBody=0,strictEarly=0,allAirRail=0,allBody=0,allEarly=0
        for trace in oracle.scenarios {
            var ride=try make(),air=0,airRail=0,body=0,early=0,landings=0,maxRoll=0.0
            for row in trace.rows {
                let before=ride.snapshot,result=ride.step(row.command),snap=ride.snapshot,n=row.expected.ground.tick,label="\(trace.name)/\(n)"
                try require(result.disposition == .advanced && result.committedTick==n,"\(label): expected committed tick, got \(result.disposition) \(result.component ?? "")")
                try require(!result.scoringAvailable && snap.ground.suspension.tumblePitch==0 && snap.ground.suspension.endRate==0,"\(label): unported axis/authority")
                let strict = fullStrict || trace.name != "guided-full" || n <= longStrictTicks
                guard let preRail=result.preRail,let rail=result.rail else {throw Failure(label+" missing rail seam")}
                if strict {
                    try cmp.all(snap,row.expected,label+" state")
                    try cmp.all(preRail.motion,row.beforeRail.ground.motion,label+" pre-rail motion")
                    strictTicks+=1
                } else {
                    try motionProjection(&diagnostic,snap.ground.motion,row.expected.ground.motion,label+" diagnostic")
                    try motionProjection(&diagnostic,preRail.motion,row.beforeRail.ground.motion,label+" diagnostic pre-rail")
                    try suspensionProjection(&diagnostic,snap.ground.suspension,row.expected.ground.suspension,label+" diagnostic")
                    try diagnostic.all(snap.crest as Any,row.expected.crest as Any,label+" diagnostic crest")
                    try diagnostic.all(snap.history,row.expected.history,label+" diagnostic rail history")
                    try require(snap.ground.tick==n&&snap.ground.vehicleID==31&&snap.ground.handling=="sport",label+" scope identity")
                    diagnosticTicks+=1
                }
                if strict {
                    try cmp.all(preRail.rollRate,row.beforeRail.ground.suspension.rollRate,label+" pre-rail rollRate")
                    try cmp.all(preRail.pitchRate,row.beforeRail.ground.suspension.pitchRate,label+" pre-rail pitchRate")
                    try cmp.all(rail,row.rail,label+" rail result")
                } else {
                    try diagnostic.all(preRail.rollRate,row.beforeRail.ground.suspension.rollRate,label+" diagnostic pre-rail rollRate")
                    try diagnostic.all(preRail.pitchRate,row.beforeRail.ground.suspension.pitchRate,label+" diagnostic pre-rail pitchRate")
                    try diagnostic.all(rail,row.rail,label+" diagnostic rail result")
                }
                let entryBody=before.crest?.airborne==false && (before.ground.suspension.tumbleRoll != 0 || before.ground.suspension.bankRate != 0)
                try require(entryBody==row.bodyEntry,"\(label): frozen body entry predicate")
                if entryBody {body+=1;if strict{strictBody+=1}}
                if snap.crest?.airborne==true {air+=1}
                if snap.crest?.airborne==true && rail.touched {airRail+=1;if strict{strictAirRail+=1}}
                if let landing=row.rawLanding {
                    landings+=1
                    try require(before.crest?.airborne==true && snap.crest?.airborne==false && snap.crest?.airY==0 && snap.crest?.airV==0,
                                "\(label): genuine landing phase")
                    if landing.height>0 {
                        early+=1;if strict{strictEarly+=1}
                        try require(snap.ground.suspension.tumbleRoll != 0 && snap.ground.suspension.preLanding>0,
                                    "\(label): positive-height low-side contact history missing")
                        if strict {try cmp.all(snap.ground.motion.s,landing.proof.s,label+" touchdown station")}
                        else {try diagnostic.all(snap.ground.motion.s,landing.proof.s,label+" diagnostic touchdown station")}
                        try require(abs(snap.ground.motion.v-landing.proof.v)>0.01,"\(label): touchdown failed to attenuate forward velocity")
                    }
                }
                maxRoll=max(maxRoll,abs(snap.ground.suspension.tumbleRoll));commands+=1
            }
            try require(air==trace.air&&airRail==trace.airRail&&body==trace.body&&early==trace.early&&landings==trace.landings,
                        "\(trace.name) exact branch counts")
            if trace.name=="guided-full" && !fullStrict {try diagnostic.all(maxRoll,trace.maxRoll,trace.name+" diagnostic max roll")}
            else {try cmp.all(maxRoll,trace.maxRoll,trace.name+" max roll")}
            if trace.name=="guided-full" {
                try require(ride.snapshot.ground.motion.s>2400 && landings==5 && airRail==93 && body==639 && early==1,
                            "guided full actual Canyon coverage")
            }
            allAirRail+=airRail;allBody+=body;allEarly+=early
            if trace.name=="guided-full" && !fullStrict {
                print("NATIVE_TILTED_GUIDED_SCOPE_PASS strictPrefix=\(longStrictTicks) diagnosticSuffix=\(trace.rows.count-longStrictTicks) totalObservedLandings=\(landings) airRail=\(airRail) body=\(body) early=\(early)")
            } else {
                print("NATIVE_TILTED_TRACE_PASS \(trace.name) commands=\(trace.rows.count) landings=\(landings) airRail=\(airRail) body=\(body) early=\(early)")
            }
        }
        try hostBinding(oracle.scenarios[6])
        try restrictedScope(oracle.scenarios[1])
        print("NATIVE_TILTED_STRICT_PASS strictTicks=\(strictTicks) strictFields=\(cmp.leaves) strictAirRail=\(strictAirRail) strictBody=\(strictBody) strictEarly=\(strictEarly) maxAbs=\(cmp.maxAbsolute)")
        if diagnosticTicks > 0 { print("NATIVE_TILTED_LONG_SCOPE_DIAGNOSTIC commands=\(commands) diagnosticTicks=\(diagnosticTicks) diagnosticFields=\(diagnostic.leaves) airRail=\(allAirRail) body=\(allBody) early=\(allEarly) maxAbs=\(diagnostic.maxAbsolute); not a full-route all-state claim") }
        if referenceTrig == .node24LinuxX64 { try profile(oracle.scenarios.last!) }
    }
    static func referenceScope() throws {
        let config=try GroundedZxcSportLab.configuration(), ref=PassReferenceTrig.node24LinuxX64
        do {_=try GroundedCanyonRide(vehicleID:31,configuration:config,referenceTrig:ref);throw Failure("pinned without pure-roll admitted")}
        catch GroundedRideError.unsupportedMode {}
        do {_=try GroundedCanyonRide(vehicleID:31,configuration:config,online:true,allowsPracticeFlight:true,allowsPracticePureRoll:true,referenceTrig:ref);throw Failure("pinned online admitted")}
        catch GroundedRideError.unsupportedMode {}
        do {_=try GroundedCanyonRide(vehicleID:31,configuration:config,event:"race",allowsPracticeFlight:true,allowsPracticePureRoll:true,referenceTrig:ref);throw Failure("pinned race admitted")}
        catch GroundedRideError.unsupportedMode {}
        do {_=try GroundedCanyonRide(vehicleID:1,configuration:config,allowsPracticeFlight:true,allowsPracticePureRoll:true,referenceTrig:ref);throw Failure("pinned foreign car admitted")}
        catch GroundedRideError.unsupportedMode {}
        let foreign=try GroundedPassConfiguration(handling:"pro",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        do {_=try GroundedCanyonRide(vehicleID:31,configuration:foreign,allowsPracticeFlight:true,allowsPracticePureRoll:true,referenceTrig:ref);throw Failure("pinned Pro admitted")}
        catch GroundedRideError.unsupportedMode {}
        let restored=try GroundedPassState.fresh(vehicleID:31,handling:"sport")
        do {_=try GroundedPassSession(vehicleID:31,configuration:config,initial:restored,allowsPracticeFlight:true,allowsPracticePureRoll:true,referenceTrig:ref);throw Failure("pinned restored state admitted")}
        catch GroundedPassError.unsupportedMode {}
    }
    // Same command stream, fresh ride, no reflection or file I/O in timings.
    // Interleaved order reduces systematic warmup effects. Host CPU wall time
    // only: no iPhone/GPU/frame rate claim or performance gate.
    static func profile(_ trace:Scenario) throws {
        guard ProcessInfo.processInfo.environment["HIGHWAY_TILTED_PROFILE"] == "1" else { return }
        let commands=trace.rows.map(\.command)
        func run(_ reference: PassReferenceTrig) throws -> Double {
            var ride=try make(reference:reference)
            let start=ProcessInfo.processInfo.systemUptime
            for cmd in commands {
                let r=ride.step(cmd)
                try require(r.disposition == .advanced,"profile incomplete")
            }
            let elapsed=ProcessInfo.processInfo.systemUptime-start
            try require(ride.snapshot.ground.motion.s > 2400,"profile finish")
            return elapsed*1000
        }
        _=try run(.platform);_=try run(.node24LinuxX64)
        var p=[Double](),r=[Double]()
        for sample in 0..<20 {
            if sample.isMultiple(of:2) { p.append(try run(.platform));r.append(try run(.node24LinuxX64)) }
            else { r.append(try run(.node24LinuxX64));p.append(try run(.platform)) }
        }
        for (name,values) in [("platform",p),("node24LinuxX64",r)] {
            let sorted=values.sorted(),median=(sorted[9]+sorted[10])/2
            print("NATIVE_TILTED_PROFILE \(name) samples=20 commands=\(commands.count) p50ms=\(median) p95ms=\(sorted[18])")
        }
    }
    static func componentChecks(_ oracle: Oracle) throws {
        let config=try GroundedZxcSportLab.configuration(), springs=try PassSuspension(vehicleID:31,mode:config.drivetrainMode)
        let radius=StockPassTireData.profiles[31].radius
        var cmp=Comparison()
        for c in oracle.contacts {
            var p=PassSuspensionState();p.tumbleRoll=c.a
            let touches=try springs.pureRollTouches(state:p,height:c.height,closing:c.closing)
            try require(touches==c.touches,"endTouches boundary a=\(c.a) H=\(c.height) closing=\(c.closing)")
        }
        for c in oracle.bodies {
            var p=PassSuspensionState();p.tumbleRoll=c.a;p.bankRate=c.rate;p.support=c.support
            let body=try springs.pureRollBodyContact(state:&p,radius:radius,longitudinal:c.u,lateral:c.w,grip:c.grip)
            try cmp.all(body.u,c.expectedU,"body contact u");try cmp.all(body.w,c.expectedW,"body contact w")
            try cmp.all(p.tumbleRoll,c.expectedRoll,"body contact roll");try cmp.all(p.bankRate,c.expectedRate,"body contact bankRate")
            try require(p.support==c.support&&p.tumblePitch==0&&p.endRate==0,"contact rewrote unowned state")
        }
        var endwise=PassSuspensionState();endwise.tumbleRoll=0.1;endwise.tumblePitch=0.1
        let saved=endwise
        do { _=try springs.pureRollTouches(state:endwise,height:0,closing:1);throw Failure("dual-axis touchdown admitted") }
        catch PassSuspensionError.invalidState {}
        do { _=try springs.pureRollBodyContact(state:&endwise,radius:radius,longitudinal:10,lateral:0,grip:1);throw Failure("dual-axis body contact admitted") }
        catch PassSuspensionError.invalidState {try require(endwise==saved,"dual-axis body changed state")}
        var bad=PassSuspensionState();bad.tumbleRoll = .nan
        do {_=try springs.pureRollTouches(state:bad,height:0,closing:1);throw Failure("NaN roll admitted")}
        catch PassSuspensionError.invalidState {}
        print("NATIVE_PURE_ROLL_CONTACT_COMPONENT_PASS contacts=\(oracle.contacts.count) bodyCases=\(oracle.bodies.count) compared=\(cmp.leaves)")
    }
    static func lowSpeedBodyGuard() throws {
        let config=try GroundedZxcSportLab.configuration(), motion=try PassMotion(vehicleID:31,mode:config.motionMode)
        let springs=try PassSuspension(vehicleID:31,mode:config.drivetrainMode)
        // Negative control for the ORIGINAL stationary and recovery-clear
        // early returns: a true body-entry flag must bypass both, even if a
        // bank-only contact has no body-friction normal fraction today.
        for (speed,load) in [(0.05,0.0),(6.0,1000.0)] {
            var m=PassMotionState(v:speed,longitudinal:speed,frontWheel:speed,rearWheel:speed,recovering:true)
            var q=PassSuspensionState();q.bankRate=2;q.support=1;q.frontLoad=load;q.rearLoad=load
            let after=PassMotionAfterForces(ax:0,ay:0,gradeForce:0,frontLoad:load,rearLoad:load,yawRate:0,
                frontWheel:speed,rearWheel:speed,boost:0,brake:1,handbrake:0,curvature:0,crossSlope:0,impact:0,railGap:5,
                airborne:false,modernDeflection:true,bodyContact:true,prototype:false,tumbleRoll:0,tumblePitch:0,burn:0)
            let before=m
            do {try motion.step(state:&m,after:after);throw Failure("legacy motion admitted body")}
            catch PassMotionError.unsupportedMode {try require(m==before,"legacy body mutated motion")}
            var calls=0
            try motion.stepPracticePureRoll(state:&m,after:after){u,w in
                calls+=1;return try springs.pureRollBodyContact(state:&q,radius:StockPassTireData.profiles[31].radius,longitudinal:u,lateral:w,grip:1)
            }
            try require(calls==1&&m.recovering&&m.v>0&&q.tumbleRoll != 0,"body lost original contact stage or stale recovery latch at speed \(speed)")
        }
    }
    static func railScopeGuard() throws {
        let config=try GroundedZxcSportLab.configuration(),rail=try CanyonRailContact(vehicleID:31,mode:config.drivetrainMode)
        var state=PassRailState(body:.init(s:50,x:6.4,v:35,vx:1,yaw:0,heading:0,slip:0,rollRate:0,pitchRate:0,
            impact:0,impactSpeed:0,airborne:true,prototype:false,bodyContact:false,tumbleRoll:0.1,tumblePitch:0.1),
            dynamics:.init(yawRate:0,longitudinal:35,lateral:1,frontFlex:0,rearFlex:0),
            chain:.init(chain:0,comboTime:0,grace:0,entry:0,links:0,direction:0,multiplier:1,drifting:false),
            hits:0,cooldown:0,impactPeak:0)
        let input=PassRailInput(fromX:5,curvature:0)
        for invalid in [state.body,{var b=state.body;b.tumblePitch=0;b.bodyContact=true;return b}()] {
            state.body=invalid;let before=state
            do {_=try rail.resolve(state:&state,input:input,allowsUprightAirborne:true,allowsPureRoll:true);throw Failure("unsupported dual-axis/air body rail admitted")}
            catch PassRailError.unsupportedBody {try require(state==before,"invalid rail body mutated state")}
        }
        state.body.tumblePitch=0;state.body.bodyContact=false;let before=state
        do {_=try rail.resolve(state:&state,input:input,allowsUprightAirborne:true);throw Failure("upright rail admitted tilted contact")}
        catch PassRailError.unsupportedBody {try require(state==before,"upright rail refusal mutated state")}
    }
    static func restrictedScope(_ trace: Scenario) throws {
        let config=try GroundedZxcSportLab.configuration()
        var legacy=try GroundedCanyonRide(vehicleID:31,configuration:config,allowsPracticeFlight:true)
        for row in trace.rows.prefix(trace.firstLift) {
            let before=legacy.snapshot,stop=legacy.step(row.command)
            if row.expected.ground.tick==trace.firstLift {
                try require(stop.disposition == .unsupportedTakeoff && stop==legacy.step(row.command) && legacy.snapshot==before,
                            "upright-only scope accepted actual tilted jump")
            }
        }
        do {_=try GroundedCanyonRide(vehicleID:31,configuration:config,allowsPracticePureRoll:true);throw Failure("tilt without flight admitted")}
        catch GroundedRideError.unsupportedMode {}
        do {_=try GroundedCanyonRide(vehicleID:1,configuration:config,allowsPracticeFlight:true,allowsPracticePureRoll:true);throw Failure("foreign car admitted")}
        catch GroundedRideError.unsupportedMode {}
        var forged=try GroundedPassState.fresh(vehicleID:31,handling:"sport");forged.suspension.tumbleRoll=0.1
        do {_=try GroundedPassSession(vehicleID:31,configuration:config,initial:forged,allowsPracticeFlight:true,allowsPracticePureRoll:true);throw Failure("forged restored roll admitted")}
        catch GroundedPassError.unsupportedMode {}
        // Loaded line-lock remains unsupported, even with both new options.
        var ride=try make()
        let both=PassAssistCommand(steer:0,throttle:1,brake:1,handbrake:0,nitro:false)
        try require(ride.step(both).disposition == .advanced,"establish prior support")
        let before=ride.snapshot,stop=ride.step(both)
        try require(stop.disposition == .unsupportedComponent && stop.component=="unsupportedLineLock" && stop==ride.step(trace.rows[0].command) && ride.snapshot==before,
                    "unsupported line-lock mutated pure-roll owner")
    }
    static func hostBinding(_ trace: Scenario) throws {
        let binding=try ZxcSportTouchBinding(allowsPracticeBacking:true,allowsPracticeFlight:true,allowsPracticePureRoll:true)
        guard let h=binding.attachForHostTest() else {throw Failure("host attach")}
        binding.foregrounded();binding.focusGained()
        let title=CGRect(x:56,y:8,width:214,height:46),pad=NativeInputPoint(x:120,y:120)
        try require(binding.certifyLayoutForHostTest(viewport:CGRect(x:0,y:0,width:896,height:414),safe:CGRect(x:56,y:8,width:784,height:377),
            occupied:[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)],heading:title),"host layout")
        try require(binding.resume(),"host binding resume")
        guard let lease=binding.frameLease else {throw Failure("host lease")}
        var router=NativeArrowTouchDispatch<Int,GroundedFrameLease>(handlers:h)
        router.begin(1,control:.nitro,point:pad);_=binding.frame(at:0,lease:lease)
        var cmp=Comparison()
        for row in trace.rows.prefix(350) {
            let n=row.expected.ground.tick
            if n==311 {router.begin(2,control:.right,point:pad)}
            let f=binding.frame(at:Double(n)/120,lease:lease)
            try require(f.state.phase == .driving && f.committedTicks==1 && f.command?.nitro==true,"real physical tilt touch tick \(n)")
            try cmp.all(f.state.ride,row.expected,"physical binding/\(n)")
            try cmp.all(f.state.pose.rigidRoll,row.expected.ground.suspension.tumbleRoll,"actual rigid roll pose")
        }
        let frozen=binding.snapshot
        try require(frozen.pose.airborne && frozen.pose.rigidRoll != 0,"actual steering did not roll chassis")
        h.interrupted(.captureLost)
        try require(binding.frame(at:9,lease:lease).disposition == .ignored && binding.snapshot.pose==frozen.pose && binding.snapshot.ride==frozen.ride,
                    "capture loss advanced or cleared true roll")
        binding.focusGained();try require(binding.resume(),"explicit rolled resume")
        guard let fresh=binding.frameLease else {throw Failure("fresh lease")}
        try require(fresh != lease && binding.frame(at:10,lease:fresh).disposition == .baseline,"stale frame debt")
        let resumed=binding.frame(at:10+1.0/120,lease:fresh)
        try require(resumed.command == .neutral && resumed.state.pose.rigidRoll != 0 && resumed.state.ride.ground.tick==351,"resume lost actual angular momentum or resurrected touch")
        try binding.reset();try require(binding.snapshot.pose.rigidRoll==0 && binding.snapshot.ride.crest==CanyonCrestState() && binding.frame(at:11,lease:fresh).disposition == .ignored,
                                   "fresh grid retained rolled history")
        binding.leave()
    }
}
