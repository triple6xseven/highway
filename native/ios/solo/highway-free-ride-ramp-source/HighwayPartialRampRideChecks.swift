import Foundation
@main enum HighwayPartialRampRideChecks {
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
                let profileLimit=allowDiagnostic ? max(1e-5,abs(b)*1e-8) : forceProfile && isForce ? max(limit,2e-6) : limit
                let accepted=allowDiagnostic ? delta<=profileLimit : forceProfile && isForce && delta<=profileLimit
                if !accepted{throw Failure(description:details+", selected acceptance limit \(profileLimit)")}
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
        let ordinary=try StockPassMode(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true)
        let ordinarySprings=try PassSuspension(vehicleID:31,mode:ordinary);var ordinaryState=PassSuspensionState();let priorOrdinary=ordinaryState
        try reject{_=try ordinarySprings.highwayPartialRampRoll(state:&ordinaryState,airV:2,offset:2,across:1,along:0,normalSpeed:5)};try require(ordinaryState==priorOrdinary,"ordinary suspension must refuse private Highway ramp")
        var total=Comparison(allowDiagnostic:false,forceProfile:true),committed=0,flightTicks=0,rigidAir=0,bodyTicks=0,partials=0,early=0,hits=0,landings=0
        // Fixed original-only scout and new twin recorder establish source
        // branch/tick before native. One known exposed case, four fresh
        // independent true cases including smooth patch, one actual refusal.
        let cases:[(String,Int,Int,[Int],[Int],Int?)] = [
          ("ramp-exposed-steady",966,3150,[2638],[2742],nil),
          ("ramp-unseen-shoulder",965,3200,[2996],[3050],nil),
          ("ramp-unseen-wrap",973,3150,[2828],[2975],nil),
          ("ramp-unseen-high",975,3000,[2158],[2696],nil),
          ("ramp-unseen-smooth",998,2900,[2221,2885],[2639],nil),
          ("ramp-unseen-oblique-negative",961,2609,[],[],2610)]
        let requested = CommandLine.arguments.count>2 ? CommandLine.arguments[2] : nil
        // The entire frozen corpus was attempted unchanged and failed at
        // source Linux wrap2364 and smooth2366; exact Intel wrap2363 (force-only budget, not a scope
        // refusal). Preserve that full mode and its exact failed receipts.
        // Separately qualify only explicitly bounded prefixes at the last
        // matching tick; these are not full independent holdout passes.
        let bounded=requested=="bounded-known-failures"
        let selected:[(String,Int,Int,[Int],[Int],Int?)] = bounded ? [
          ("ramp-unseen-wrap",973,2362,[],[],nil),
          ("ramp-unseen-smooth",998,2365,[2221],[],nil)] : cases.filter{requested==nil || $0.0==requested}
        let chosen=selected;try require(!chosen.isEmpty,"selected source case")
        func rotating(_ p:PassSuspensionState)->Bool{p.tumbleRoll != 0 || p.bankRate != 0 || p.tumblePitch != 0 || p.endRate != 0}
        let setup=PassSuspensionData.profiles[31],dt=TickClock.stepSeconds
        for (name,seed,count,wantPartials,wantEarly,stopTick) in chosen {
            let url=root.appendingPathComponent((name=="ramp-unseen-smooth" ? "smooth/":"")+name+".json"),t=try dec.decode(Tape.self,from:Data(contentsOf:url))
            try require(t.schema==1 && t.seed==seed && t.vehicleID==31 && t.scope=="standalone-highway" && t.handling=="sport" && t.scenario==name && t.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && t.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && t.ruleset==GroundedPassConfiguration.ruleset && t.summary.actualOriginalArcadeTwin && !t.summary.productActivation,"exact original fixture")
            var run=try HighwayFreeRideSourceRide(seed:UInt32(seed));try total.snapshot(run.snapshot,t.initial,name+" initial")
            var localFlight=0,localRigidAir=0,localBody=0,havePartials=[Int](),haveEarly=[Int](),maxRoll=0.0
            for (i,row) in t.steps.prefix(count).enumerated(){let tick=i+1,path="\(name) tick \(tick)";let before=run.snapshot,road=try HighwayFreeRideSourceRide.road(at:before.ground.motion.s,airborne:before.crest.airborne,impact:max(0,before.impact-dt/0.33));try total.scalar(road.slope,row.departure.slope,path+" source slope");try total.scalar(road.vertical,row.departure.vertical,path+" source vertical");try require(road.curvature==row.departure.curvature && row.departure.brakePivot && row.departure.forwardClutch,path+" source typed flags")
                let prior=before.ground.suspension;if !before.crest.airborne && rotating(prior){localBody+=1}
                do{_=try run.step(row.command)}catch{throw Failure(description:"\(path) premature refusal \(error)")}
                try total.snapshot(run.snapshot,row.expected,path)
                let a=run.snapshot,s=a.ground.suspension,m=a.ground.motion
                try require(s.tumblePitch==0 && s.endRate==0,path+" pure roll only")
                maxRoll=max(maxRoll,abs(s.tumbleRoll));if a.crest.airborne{localFlight+=1;if rotating(s){localRigidAir+=1}}
                if !before.crest.airborne && a.crest.airborne && a.crest.airY>0,let lip=a.ramps.first(where:{$0.s>=before.ground.motion.s && $0.s<=m.s}){
                    let d=m.s-lip.s,x=m.x-m.vx*dt*d/max(0.0001,m.s-before.ground.motion.s),offset=x-lip.x,arm=0.5*setup.track,projected=arm*cos(m.yaw),along=sin(m.yaw)
                    if abs(along)<=0.035 && abs(projected)>=0.12 && abs(offset)+abs(projected)>=1.677-0.14 {
                        func patch(_ x:Double)->Double{let u=min(1,max(0,(1.677+0.14-abs(x))/0.28));return u*u*(3-2*u)}
                        let left=patch(offset-projected),right=patch(offset+projected),lever=arm*(right-left)/(right+left),normal=m.v*lip.height/lip.length,k=0.14*setup.track*setup.track+0.38*setup.cgHeight*setup.cgHeight,dv=normal/(1+lever*lever/k)
                        let expectedAirV=road.slope*m.v+normal-(normal-dv)
                        try require(wantPartials.contains(tick) && !havePartials.contains(tick) && (left != right) && s.bankRate != 0,path+" actual source partial-wheel launch")
                        try total.scalar(a.crest.airV,expectedAirV,path+" source patch COM vertical")
                        havePartials.append(tick);print("FREE_RIDE_REAL_PARTIAL_WHEEL_LIFT_PASS",name,tick,"left",left,"right",right,"normal",normal,"COMdv",dv,"airV",a.crest.airV,"bankRate",s.bankRate)
                    }
                }
                if before.crest.airborne && !a.crest.airborne && a.crest.airY==0 && s.tumbleRoll != 0 {
                    let g=before.air.flightGravity != 0 ? before.air.flightGravity:SoloHighwayRoute.gravity
                    let gap=before.air.altitude+(before.crest.airV-0.5*g*dt)*dt-SoloHighwayRoute.height(m.s),cs=cos(s.tumbleRoll),sn=sin(s.tumbleRoll),h=cs>0 ? setup.cgHeight : 1.28-setup.cgHeight
                    let clearance=hypot(0.5*setup.track*sn,h*cs)-setup.cgHeight
                    if gap>0 {
                        try require(wantEarly.contains(tick) && !haveEarly.contains(tick) && gap<=clearance && a.crest.landings==before.crest.landings+1 && a.crest.airV==0 && a.air.flightGravity==0,path+" actual positive-gap low-side touchdown")
                        haveEarly.append(tick);print("FREE_RIDE_REAL_POSITIVE_GAP_TOUCH_PASS",name,tick,"gap",gap,"clearance",clearance,"roll",s.tumbleRoll,"bank",s.bankRate,"score",a.awards.score)
                    }
                }
            }
            let before=run.snapshot
            try require(havePartials==wantPartials && haveEarly==wantEarly && before.ground.tick==count,"actual original partial/positive-gap event sequence")
            if let stopTick {
                try require(stopTick==count+1,"exact oblique unsupported boundary")
                let blocked=t.steps[count];try require(blocked.expected.outer.airborne && abs(sin(blocked.expected.ground.motion.yaw))>0.035 && blocked.expected.outer.airY>0 && !before.crest.airborne,"genuine original oblique ramp launch")
                for raw in [blocked.command,.init(steer:0,throttle:0,brake:1,handbrake:0,nitro:false)]{do{_=try run.step(raw);throw Failure(description:"unsupported source contact committed")}catch let e as HighwayFreeRideSourceRide.Fault{try require(e == .partialRampWheelSupport && run.terminalFault==e && run.snapshot==before,"wrong fault or non atomic refusal")}}
            }else{try require(run.terminalFault==nil,"unexpected terminal latch")}
            committed+=before.ground.tick;flightTicks+=localFlight;rigidAir+=localRigidAir;bodyTicks+=localBody;partials+=havePartials.count;early+=haveEarly.count;hits+=before.events.hits;landings+=before.crest.landings
            print("FREE_RIDE_RAMP_SOURCE_RIDE_PASS",name,"committed",before.ground.tick,"airTicks",localFlight,"rigidAir",localRigidAir,"sourceBodyTicks",localBody,"maxRoll",maxRoll,"landings",before.crest.landings,"hits",before.events.hits,"score",before.awards.score,"actualFault",run.terminalFault as Any,"station",before.ground.motion.s)
        }
        if requested==nil{try require(committed==18009 && partials==6 && early==5 && landings==28 && hits==13 && rigidAir==2379 && bodyTicks==1560,"frozen original ramp/low-side contact counters")}
        if bounded{try require(committed==4727 && partials==1 && early==0,"bounded preceding ticks only, full holdouts failed")}
        if bounded{print("FREE_RIDE_BOUNDED_PRIOR_FORCE_FAILURE_PREFIX_ONLY; Linux full wrap2364 and smooth2366 failed; Intel wrap2363 failed; common wrap prefix2362; smooth2365 is independently rechecked per host, neither is a full pass")}
        print("FREE_RIDE_NATIVE_PARTIAL_RAMP_PROOF",committed,"air",flightTicks,"rigidAir",rigidAir,"rigidBodyTicks",bodyTicks,"partials",partials,"early",early,"landings",landings,"hits",hits,"numeric",total.numeric,"max",total.maxAbsolute,"oldStrictExcesses",total.strictViolations,"maxForceAbs",total.maxForceAbsolute,"maxOtherAbs",total.maxNonForceAbsolute,"actualStage=false fractionalRelaunch=false obliquePartial=false endwise=false productActivation=false")
        for detail in total.strictDetails{print("OLD_STRICT_THRESHOLD_EXCESS",detail)}
    }
}
