import Foundation
@main enum HighwaySweptRideChecks {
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
        static let forceFields=["ground.force.front.fx","ground.force.front.fy","ground.force.front.limit","ground.force.rear.fx","ground.force.rear.fy","ground.force.rear.limit","ground.drivetrain.torque","ground.drivetrain.axleTorque","ground.drivetrain.overrun","ground.suspension.frontLoad","ground.suspension.rearLoad","ground.suspension.gradeForce","ground.suspension.transfer"]
        mutating func scalar(_ a:Double,_ b:Double,_ path:String)throws {
            let delta=abs(a-b),limit=max(1e-7,abs(b)*2e-10)
            let isForce=Self.forceFields.contains{path.hasSuffix($0)}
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
        var total=Comparison(allowDiagnostic:false,forceProfile:true),committed=0,swept=0,flightTicks=0,rigidAir=0,rigidLandings=0,bodyTicks=0,settled=0,hits=0,landings=0
        // Bound and expectations are frozen from genuine original raw source
        // before evaluating native r4. The fifth case includes a later true
        // one-sided ramp launch which still remains explicitly unsupported.
        let cases:[(String,Int,Int,Int,Int,Int?,Int?)] = [
          ("exposed-throttle-extended",964,2900,2232,2603,2702,nil),
          ("exposed-swept-extended",964,2900,2229,2603,2703,nil),
          ("exposed-source-negative-extended",1014,2900,2216,2621,2742,nil),
          ("rigid-fresh-steady",966,2637,2165,2590,nil,2638),
          ("rigid-fresh-steer",1027,2900,2151,2492,2609,nil)]
        let requested = CommandLine.arguments.count>2 ? CommandLine.arguments[2] : nil
        let chosen=cases.filter{requested==nil || $0.0==requested}
        try require(!chosen.isEmpty,"selected source case")
        func rotating(_ p:PassSuspensionState)->Bool{p.tumbleRoll != 0 || p.bankRate != 0 || p.tumblePitch != 0 || p.endRate != 0}
        for (name,seed,count,launchTick,landTick,settleTick,stopTick) in chosen {
            let url=root.appendingPathComponent(name+".json"),t=try dec.decode(Tape.self,from:Data(contentsOf:url))
            try require(t.schema==1 && t.seed==seed && t.vehicleID==31 && t.scope=="standalone-highway" && t.handling=="sport" && t.scenario==name && t.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && t.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && t.ruleset==GroundedPassConfiguration.ruleset && t.summary.actualOriginalArcadeTwin && !t.summary.productActivation,"exact original fixture")
            var run=try HighwayFreeRideSourceRide(seed:UInt32(seed));try total.snapshot(run.snapshot,t.initial,name+" initial")
            var localFlight=0,localSwept=0,localRigidAir=0,localBody=0,actualLaunch:Int?,actualLanding:Int?,actualSettle:Int?,maxRoll=0.0
            for (i,row) in t.steps.prefix(count).enumerated(){let tick=i+1,path="\(name) tick \(tick)";let before=run.snapshot,road=try HighwayFreeRideSourceRide.road(at:before.ground.motion.s,airborne:before.crest.airborne,impact:max(0,before.impact-TickClock.stepSeconds/0.33));try total.scalar(road.slope,row.departure.slope,path+" source slope");try total.scalar(road.vertical,row.departure.vertical,path+" source vertical");try require(road.curvature==row.departure.curvature && row.departure.brakePivot && row.departure.forwardClutch,path+" source typed flags")
                let prior=before.ground.suspension;if !before.crest.airborne && rotating(prior){localBody+=1}
                do{_=try run.step(row.command)}catch{throw Failure(description:"\(path) premature refusal \(error)")}
                try total.snapshot(run.snapshot,row.expected,path)
                let a=run.snapshot,s=a.ground.suspension
                try require(s.tumblePitch==0 && s.endRate==0,path+" pure roll only")
                maxRoll=max(maxRoll,abs(s.tumbleRoll));if a.crest.airborne{localFlight+=1;if rotating(s){localRigidAir+=1}}
                if !before.crest.airborne && a.crest.airborne && rotating(s){
                    try require(actualLaunch==nil && tick==launchTick && a.crest.airY==0 && a.air.flightGravity>PassSuspension.gravity && s.bankRate != 0 && prior.rollRate != 0 && s.rollRate==0,path+" real natural rigid launch")
                    actualLaunch=tick;print("FREE_RIDE_NATURAL_RIGID_LIFT_PASS",name,tick,"sourceBankRate",row.expected.ground.suspension.bankRate,"sourceGravity",row.expected.outer.flightGravity)
                }
                if before.crest.airborne && !a.crest.airborne && a.crest.airY>0{localSwept+=1;try require(a.crest.landings==before.crest.landings && a.air.flight==0,path+" actual source swept landing")}
                if before.crest.airborne && !a.crest.airborne && rotating(prior){
                    try require(tick==landTick && actualLanding==nil && a.crest.landings==before.crest.landings+1 && s.tumbleRoll != 0 && s.bankRate != 0 && a.crest.airY==0 && a.crest.airV==0 && a.air.flightGravity==0,path+" genuine rotating landing")
                    actualLanding=tick;print("FREE_RIDE_NATURAL_RIGID_LANDING_PASS",name,tick,"sourceRoll",row.expected.ground.suspension.tumbleRoll,"sourceLandingRate",row.expected.ground.suspension.bankRate,"sourceScore",row.expected.outer.score)
                }
                if !a.crest.airborne && rotating(prior) && !rotating(s){try require(actualSettle==nil && tick==settleTick,path+" actual body-contact settling");actualSettle=tick}
            }
            let before=run.snapshot
            try require(actualLaunch==launchTick && actualLanding==landTick && actualSettle==settleTick && maxRoll>0 && localRigidAir>0 && localBody>0 && before.ground.tick==count,"actual original pure roll proof")
            if let stopTick {
                try require(stopTick==count+1,"exact unsupported boundary")
                let blocked=t.steps[count];try require(blocked.expected.outer.airborne && blocked.expected.ground.suspension.bankRate>2 && blocked.expected.outer.airY>0 && !before.crest.airborne,"genuine original one-sided ramp launch")
                for raw in [blocked.command,.init(steer:0,throttle:0,brake:1,handbrake:0,nitro:false)]{do{_=try run.step(raw);throw Failure(description:"unsupported source contact committed")}catch let e as HighwayFreeRideSourceRide.Fault{try require(e == .partialRampWheelSupport && run.terminalFault==e && run.snapshot==before,"wrong fault or non atomic refusal")}}
            }else{try require(run.terminalFault==nil,"unexpected terminal latch")}
            committed+=before.ground.tick;flightTicks+=localFlight;rigidAir+=localRigidAir;swept+=localSwept;rigidLandings+=1;bodyTicks+=localBody;if actualSettle != nil{settled+=1};hits+=before.events.hits;landings+=before.crest.landings
            print("FREE_RIDE_RIGID_SOURCE_RIDE_PASS",name,"committed",before.ground.tick,"airTicks",localFlight,"rigidAir",localRigidAir,"sourceBodyTicks",localBody,"sourceSettled",actualSettle as Any,"maxRoll",maxRoll,"landings",before.crest.landings,"hits",before.events.hits,"score",before.awards.score,"actualFault",run.terminalFault as Any,"station",before.ground.motion.s)
        }
        if requested==nil{try require(committed==14237 && rigidLandings==5 && settled==4 && swept==3 && landings==17 && rigidAir==1916 && bodyTicks==484,"frozen original repeated natural roll/contact counters")}
        print("FREE_RIDE_NATIVE_RIGID_PROOF",committed,"air",flightTicks,"rigidAir",rigidAir,"rigidLandings",rigidLandings,"rigidBodyTicks",bodyTicks,"settled",settled,"swept",swept,"landings",landings,"hits",hits,"numeric",total.numeric,"max",total.maxAbsolute,"oldStrictExcesses",total.strictViolations,"maxForceAbs",total.maxForceAbsolute,"maxOtherAbs",total.maxNonForceAbsolute,"actualStage=false fractionalRelaunch=false partialRamp=false endwise=false productActivation=false")
        for detail in total.strictDetails{print("OLD_STRICT_THRESHOLD_EXCESS",detail)}
    }
}
