import Foundation
@main enum HighwayGroundPrefixChecks {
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
        var numeric=0,maxAbsolute=0.0
        mutating func scalar(_ a:Double,_ b:Double,_ path:String)throws {let delta=abs(a-b),limit=max(1e-7,abs(b)*2e-10);guard a.isFinite,b.isFinite,delta<=limit else{throw Failure(description:"\(path): native \(a) vs source \(b), delta \(delta), limit \(limit)")};numeric+=1;maxAbsolute=max(maxAbsolute,delta)}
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
        mutating func snapshot(_ a:HighwayFreeRideGroundPrefix.Snapshot,_ e:Expected,_ path:String)throws {
            try all(a.ground,e.ground,path+" ground")
            let t=e.outer
            try require(!t.airborne && t.airV==0 && t.flight==0 && t.flightGravity==0 && t.altitude==0 && t.recovery==0 && t.landings==0 && t.hits==0 && t.impact==0 && t.invulnerable==0 && t.cause==nil && t.passes==0 && t.closePasses==0,path+" unsupported actual source transition")
            try scalar(a.time,t.time,path+" time");try scalar(a.airY,t.airY,path+" deckY");try scalar(a.crestLoad,t.crestLoad,path+" crestLoad");try scalar(a.nextRamp,t.nextRamp,path+" nextRamp");try require(a.rampID==t.rampId,path+" rampId")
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
        var total=Comparison(),committed=0,pivotCount=0,deckCount=0
        for (name,expectedTick,expectedFault) in [("straight",581,HighwayFreeRideGroundPrefix.Fault.rampLip),("pivot",567,.railImpact),("rail",352,.railImpact)]{
            let t=try dec.decode(Tape.self,from:Data(contentsOf:root.appendingPathComponent(name+".json")))
            try require(t.schema==1 && t.seed==963 && t.vehicleID==31 && t.scope=="standalone-highway" && t.handling=="sport" && t.scenario==name && t.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && t.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && t.ruleset==GroundedPassConfiguration.ruleset && t.summary.actualOriginalArcadeTwin && !t.summary.productActivation,"exact original fixture")
            var run=try HighwayFreeRideGroundPrefix(seed:963);try total.snapshot(run.snapshot,t.initial,name+" initial")
            let beforeBad=run.snapshot;try reject{_=try run.step(.init(steer:.nan,throttle:1,brake:0,handbrake:0,nitro:false))};try require(run.snapshot==beforeBad && run.terminalFault==nil,"bad raw command changed source owner")
            var actualDeck=0,actualPivot=0
            for (i,row) in t.steps.prefix(expectedTick-1).enumerated(){let tick=i+1,path="\(name) tick \(tick)";let road=try HighwayFreeRideGroundPrefix.road(at:run.snapshot.ground.motion.s);try total.scalar(road.slope,row.departure.slope,path+" source slope");try total.scalar(road.vertical,row.departure.vertical,path+" source vertical");try require(road.curvature==row.departure.curvature && row.departure.brakePivot && row.departure.forwardClutch,path+" source typed flags")
                do{_=try run.step(row.command)}catch{throw Failure(description:"\(path) premature refusal \(error)")}
                try total.snapshot(run.snapshot,row.expected,path)
                if run.snapshot.airY>0{actualDeck+=1};if row.departure.pivotAmount>0{actualPivot+=1}
            }
            let blocked=t.steps[expectedTick-1],before=run.snapshot
            if expectedFault == .rampLip{try require(blocked.expected.outer.airborne && t.summary.firstFlight?.tick==expectedTick && t.summary.firstDeck?.tick==556 && actualDeck==25,"actual original deck then ramp lip")}
            else{try require(blocked.expected.outer.hits>0 && blocked.expected.outer.cause=="rail" && t.summary.firstHit?.tick==expectedTick,"actual original first rail")}
            for raw in [blocked.command,.init(steer:0,throttle:0,brake:1,handbrake:0,nitro:false)]{do{_=try run.step(raw);throw Failure(description:"unsupported transition committed") }catch let e as HighwayFreeRideGroundPrefix.Fault{try require(e==expectedFault && run.terminalFault==e && run.snapshot==before,"wrong fault or non atomic refusal")}}
            try require(before.ground.tick==expectedTick-1,"wrong prefix length");committed+=before.ground.tick;deckCount+=actualDeck;pivotCount+=actualPivot
            print("FREE_RIDE_ORIGINAL_NATIVE_PREFIX_PASS",name,"committed",before.ground.tick,"sourceRefused",expectedTick,"fault",expectedFault,"deckTicks",actualDeck,"pivotTicks",actualPivot,"station",before.ground.motion.s)
        }
        try require(committed==1497 && deckCount==25 && pivotCount==59,"frozen independent source proof counters")
        print("FREE_RIDE_NATIVE_PREFIX_PROOF",committed,"actualDeck",deckCount,"actualPivot",pivotCount,"numeric",total.numeric,"max",total.maxAbsolute,"atomic=true actualStage=false flight=false railImpact=false productActivation=false")
    }
}
