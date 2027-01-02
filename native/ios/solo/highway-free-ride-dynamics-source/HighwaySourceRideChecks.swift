import Foundation
@main enum HighwaySourceRideChecks {
    struct Failure:Error,CustomStringConvertible {let description:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ context:String)throws{if try !yes(){throw Failure(description:context)}}
    struct Outer:Decodable{let time,airY,airV,altitude,flight,flightGravity,recovery,crestLoad,impact,impactSpeed,invulnerable,comboTime,nextRamp:Double;let airborne:Bool;let landings,hits,passes,closePasses,score,lastAward,combo,bestCombo,multiplier,prisms,triples,collectedInSet,rampId:Int;let cause:String?,lastMove:String;let ramps:[SoloHighwayRamp],traffic:[SoloHighwayNPC]?}
    struct Expected:Decodable {let ground:GroundedPassState,outer:Outer}
    struct Departure:Decodable {let s,v,slope,vertical,curvature,pivotAmount:Double;let brakePivot,forwardClutch:Bool}
    struct Step:Decodable {let command:PassAssistCommand,departure:Departure,expected:Expected}
    struct Event:Decodable {let tick:Int,s:Double}
    struct Summary:Decodable {let ticks,pivotPositive:Int;let firstDeck,firstFlight,firstHit,firstAward:Event?;let actualOriginalArcadeTwin,productActivation:Bool}
    struct Tape:Decodable {let schema,seed,vehicleID:Int;let sourceRevision,sourceTree,ruleset,scope,handling,scenario:String;let initial:Expected,steps:[Step],summary:Summary}
    struct Comparison {
        var numeric=0,maxAbsolute=0.0,strictViolations=0,maxStrictRatio=0.0
        var firstStrictViolation:String?
        var strictDetails=[String](),maxForceAbsolute=0.0,maxNonForceAbsolute=0.0
        let allowDiagnostic:Bool,forceProfile:Bool
        mutating func scalar(_ a:Double,_ b:Double,_ path:String)throws {
            let delta=abs(a-b),limit=max(1e-7,abs(b)*2e-10)
            let forceFields=[".ground.force.front.fx",".ground.force.front.fy",".ground.force.front.limit",".ground.force.rear.fx",".ground.force.rear.fy",".ground.force.rear.limit",".ground.drivetrain.torque",".ground.drivetrain.axleTorque",".ground.drivetrain.overrun",".ground.suspension.frontLoad",".ground.suspension.rearLoad",".ground.suspension.gradeForce",".ground.suspension.transfer"]
            // Mirror labels are 'name tick n ground.force...': normalize the
            // single space before ground. No other numeric class receives
            // the predeclared independent two-micro-unit absolute floor.
            let normalized=path.replacingOccurrences(of:" ground.",with:".ground.")
            let isForce=forceFields.contains{normalized.hasSuffix($0)}
            guard a.isFinite,b.isFinite else{throw Failure(description:path+" nonfinite")}
            if isForce{maxForceAbsolute=max(maxForceAbsolute,delta)}else{maxNonForceAbsolute=max(maxNonForceAbsolute,delta)}
            if delta>limit {
                let details="\(path): native \(a) vs source \(b), delta \(delta), limit \(limit)"
                let accepted=allowDiagnostic ? delta<=max(1e-5,abs(b)*1e-8):forceProfile && isForce && delta<=max(limit,2e-6)
                if !accepted{throw Failure(description:details)}
                strictViolations+=1;firstStrictViolation=firstStrictViolation ?? details;maxStrictRatio=max(maxStrictRatio,delta/limit);strictDetails.append(details)
            }
            numeric+=1; maxAbsolute=max(maxAbsolute,delta)
        }
        mutating func all(_ actual:Any,_ expected:Any,_ path:String)throws {
            try require(Swift.type(of:actual)==Swift.type(of:expected),"\(path) type mismatch")
            if Swift.type(of:actual)==Double.self,let a=actual as? Double,let e=expected as? Double{try scalar(a,e,path);return}
            if Swift.type(of:actual)==Bool.self,let a=actual as? Bool,let e=expected as? Bool{try require(a==e,path+" bool mismatch");return}
            if Swift.type(of:actual)==Int.self,let a=actual as? Int,let e=expected as? Int{try require(a==e,path+" int mismatch");return}
            if Swift.type(of:actual)==String.self,let a=actual as? String,let e=expected as? String{try require(a==e,path+" identity mismatch");return}
            let a=Mirror(reflecting:actual),b=Mirror(reflecting:expected)
            if a.displayStyle == .optional{try require(a.children.count==b.children.count,path+" optional mismatch");if let x=a.children.first,let y=b.children.first {try all(x.value,y.value,path+".some")};return}
            if a.displayStyle == .collection {try require(a.children.count==b.children.count,path+" array count mismatch");for (i,pair) in zip(a.children,b.children).enumerated(){try all(pair.0.value,pair.1.value,path+"[\(i)]")};return}
            try require(a.displayStyle == .struct && b.displayStyle == .struct && a.children.count==b.children.count,path+" unsupported state")
            for(x,y) in zip(a.children,b.children){try require(x.label==y.label && x.label != nil,path+" field mismatch");try all(x.value,y.value,path+"."+x.label!)}
        }
        mutating func snapshot(_ a:HighwayFreeRideSourceRide.Snapshot,_ e:Expected,_ path:String)throws {
            try all(a.ground,e.ground,path+" ground")
            let t=e.outer
            try require(a.crest.airborne==t.airborne && a.crest.landings==t.landings && a.events.hits==t.hits && a.events.cause==t.cause && a.events.passes==t.passes && a.events.closePasses==t.closePasses,path+" actual source event state")
            for (name,native,source) in [("airY",a.crest.airY,t.airY),("airV",a.crest.airV,t.airV),("altitude",a.air.altitude,t.altitude),("flight",a.air.flight,t.flight),("flightGravity",a.air.flightGravity,t.flightGravity),("recovery",a.air.recovery,t.recovery),("crestLoad",a.air.crestLoad,t.crestLoad),("time",a.events.time,t.time),("impact",a.impact,t.impact),("impactSpeed",a.events.impactSpeed,t.impactSpeed),("invulnerable",a.events.invulnerable,t.invulnerable),("nextRamp",a.nextRamp,t.nextRamp)] {try scalar(native,source,path+" "+name)}
            try require(a.rampID==t.rampId,path+" rampId")
            try all(a.ramps,t.ramps,path+" real ramps");try all(a.traffic,t.traffic!,path+" all40 NPCs")
            try require(a.awards.score==t.score && a.awards.lastAward==t.lastAward && a.awards.lastMove==t.lastMove && a.awards.combo==t.combo && a.awards.bestCombo==t.bestCombo && a.awards.multiplier==t.multiplier && a.awards.prisms==t.prisms && a.awards.triples==t.triples && a.awards.collectedInSet==t.collectedInSet,path+" source award history")
            try scalar(a.awards.comboTime,t.comboTime,path+" comboTime")
        }
    }
    static func reject(_ action:()throws->Void)throws{do{try action()}catch{return};throw Failure(description:"accepted unsupported scope or state")}
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1]),dec=JSONDecoder()
        let mode=CommandLine.arguments.count>2 ? CommandLine.arguments[2]:"strict"
        try require(["strict","diagnostic","reference","force-profile","holdout","holdout-bounded"].contains(mode),"comparison mode")
        let typed=try GroundedPassConfiguration(highway:.original)
        try require(typed.domain == .highwayFreeRide && !typed.practice && typed.handling == .sport,"typed original road domain")
        try reject{_=try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-highway",stock:true,brakePivot:true,forwardClutch:true)}
        try reject{_=try PassAssistMode(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true,practice:false,brakePivot:true)}
        try reject{_=try PassMotionMode(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true,brakePivot:true,forwardClutch:true)}
        try reject{_=try GroundedPassSession(vehicleID:1,configuration:typed)}
        try reject{_=try GroundedPassSession(vehicleID:31,configuration:typed,initial:try GroundedPassState.fresh(vehicleID:31,handling:"sport"))}
        try reject{_=try GroundedPassSession(vehicleID:31,configuration:typed,allowsPracticeFlight:true)}
        var wrongRoad=try GroundedPassSession(vehicleID:31,configuration:typed);let priorWrong=wrongRoad.state
        try reject{_=try wrongRoad.step(command:.init(steer:0,throttle:1,brake:0,handbrake:0,nitro:false),road:.init(curvature:0,slope:0,vertical:0))};try require(wrongRoad.state==priorWrong,"wrong source road mutated owner")
        var total=Comparison(allowDiagnostic:mode=="diagnostic",forceProfile:mode=="force-profile" || mode=="holdout" || mode=="holdout-bounded"),committed=0,flightTicks=0,deckTicks=0,landings=0,hits=0,pivotCount=0
        let isHoldout=mode=="holdout" || mode=="holdout-bounded"
        let cases=isHoldout ? [("holdout-throttle",mode=="holdout-bounded" ? 1581:2231),("holdout-left",1500)]:[("straight",mode=="strict" ? 2057:2064),("pivot",1200),("rail",mode=="strict" ? 894:1200)]
        for (name,count) in cases {
            let url=isHoldout ? root.appendingPathComponent("advance-holdout-r2/"+name+".json"):name=="straight" ? root.appendingPathComponent("advance-source-r2/straight.json"):root.appendingPathComponent(name+".json")
            let t=try dec.decode(Tape.self,from:Data(contentsOf:url))
            try require(t.schema==1 && t.seed==(isHoldout ? 964:963) && t.vehicleID==31 && t.scope=="standalone-highway" && t.handling=="sport" && t.scenario==name && t.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && t.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && t.ruleset==GroundedPassConfiguration.ruleset && t.summary.actualOriginalArcadeTwin && !t.summary.productActivation,"exact original fixture")
            var run=try HighwayFreeRideSourceRide(seed:UInt32(t.seed),referenceTrig:mode=="reference" ? .node24LinuxX64:.platform);try total.snapshot(run.snapshot,t.initial,name+" initial")
            let beforeBad=run.snapshot;try reject{_=try run.step(.init(steer:.nan,throttle:1,brake:0,handbrake:0,nitro:false))};try require(run.snapshot==beforeBad && run.terminalFault==nil,"bad raw command changed source owner")
            var localFlight=0,localDeck=0,localPivot=0,firstFlight:Int?,firstLanding:Int?,firstHit:Int?
            for (i,row) in t.steps.prefix(count).enumerated(){let tick=i+1,path="\(name) tick \(tick)";let before=run.snapshot,road=try HighwayFreeRideSourceRide.road(at:before.ground.motion.s,airborne:before.crest.airborne,impact:max(0,before.impact-TickClock.stepSeconds/0.33));try total.scalar(road.slope,row.departure.slope,path+" source slope");try total.scalar(road.vertical,row.departure.vertical,path+" source vertical");try require(road.curvature==row.departure.curvature && row.departure.brakePivot && row.departure.forwardClutch,path+" source typed flags")
                do{_=try run.step(row.command)}catch{throw Failure(description:"\(path) premature refusal \(error)")}
                try total.snapshot(run.snapshot,row.expected,path)
                if run.snapshot.crest.airborne{localFlight+=1;firstFlight=firstFlight ?? tick}else if run.snapshot.crest.airY>0{localDeck+=1}
                if run.snapshot.crest.landings>before.crest.landings{firstLanding=firstLanding ?? tick};if run.snapshot.events.hits>before.events.hits{firstHit=firstHit ?? tick};if row.departure.pivotAmount>0{localPivot+=1}
            }
            let before=run.snapshot
            if name=="straight" || name=="holdout-throttle" {
                try require(firstFlight==(isHoldout ? 636:581) && firstLanding==(isHoldout ? 754:703) && firstHit==(mode=="holdout-bounded" ? nil:isHoldout ? 1887:1835),"real original first flight/landing/impact")
                if mode != "strict" {
                let blocked=t.steps[count]
                let expectedFault:HighwayFreeRideSourceRide.Fault
                if mode=="holdout-bounded" {
                    // Independently calculated source swept contact: source
                    // deck2 at 529.5821, actual +.0251756 -> −.1651629 gap.
                    try require(before.ground.tick==1581 && before.crest.airborne && !blocked.expected.outer.airborne && blocked.expected.outer.airY>0 && blocked.expected.outer.landings==before.crest.landings && blocked.expected.outer.flight==0 && blocked.expected.outer.ramps.contains(where:{$0.id==2 && $0.s>blocked.expected.ground.motion.s}),"original actual swept-ramp deck touchdown")
                    expectedFault = .sweptRampLanding
                } else {
                    try require(blocked.expected.ground.suspension.bankRate != 0 && blocked.expected.outer.airborne && before.ground.tick==(isHoldout ? 2231:2064),"actual unresolved rigid-body launch")
                    expectedFault = .rigidBodyRotation
                }
                for raw in [blocked.command,.init(steer:0,throttle:0,brake:1,handbrake:0,nitro:false)]{do{_=try run.step(raw);throw Failure(description:"unsupported source contact committed")}catch let e as HighwayFreeRideSourceRide.Fault{try require(e==expectedFault && run.terminalFault==e && run.snapshot==before,"wrong fault or non atomic refusal")}}
                }
            } else {try require(run.terminalFault==nil,"real rail sequence was refused");try require(firstHit==(name=="holdout-left" ? 377:name=="pivot" ? 567:352),"genuine first rail impact")}
            committed+=before.ground.tick;flightTicks+=localFlight;deckTicks+=localDeck;landings+=before.crest.landings;hits+=before.events.hits;pivotCount+=localPivot
            print("FREE_RIDE_ORIGINAL_NATIVE_SOURCE_RIDE_PASS",name,"committed",before.ground.tick,"airTicks",localFlight,"deckTicks",localDeck,"landings",before.crest.landings,"hits",before.events.hits,"score",before.awards.score,"prisms",before.awards.prisms,"passes",before.events.passes,"firstHit",firstHit as Any,"actualFault",run.terminalFault as Any,"station",before.ground.motion.s)
        }
        try require(committed==(mode=="holdout-bounded" ? 3081:mode=="holdout" ? 3731:mode=="strict" ? 4151:4464) && hits >= (mode=="holdout-bounded" ? 4:5) && landings>=1 && flightTicks>100,"frozen independent extended proof counters")
        print("FREE_RIDE_NATIVE_SOURCE_RIDE_PROOF",mode,committed,"air",flightTicks,"deck",deckTicks,"landings",landings,"hits",hits,"pivot",pivotCount,"numeric",total.numeric,"max",total.maxAbsolute,"strictViolations",total.strictViolations,"maxForceAbs",total.maxForceAbsolute,"maxOtherAbs",total.maxNonForceAbsolute,"maxStrictRatio",total.maxStrictRatio,"firstStrictViolation",total.firstStrictViolation as Any,"actualStage=false rigidBodyRotation=false productActivation=false")
        for detail in total.strictDetails{print("OLD_STRICT_THRESHOLD_EXCESS",detail)}

    }
}
