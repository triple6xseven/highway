import Foundation
@main @MainActor enum Layout2TrialChecks {
    struct Failure:Error,CustomStringConvertible {let description:String}
    struct Artifact:Decodable{let file:String}
    struct Manifest:Decodable{struct Row:Decodable{let id:String,index:Int,event,kind:String,artifact:Artifact,tape:Artifact?};let sourceRevision,sourceTree:String;let trialCases,negativeCases:[Row]}
    struct Expected:Decodable{let ground:GroundedPassState,history:GroundedRideHistory;struct Crest:Decodable{let airborne:Bool;let airY,airV:Double;let landings:Int};struct Scoring:Decodable{let chain,multiplier,score,bestChain:Int};struct Observe:Decodable{let station:Double;let hits:Int,rejoin,lockout:Bool;let curvature:Double};struct Pass:Decodable{let started,finished,invalid:Bool;let ticks:Int};let crest:Crest,scoring:Scoring,observation:Observe,pass:Pass}
    struct World:Decodable{let x,y,z:Double}
    struct Step:Decodable{let rawCommand,command:PassAssistCommand,expected:Expected,world:World}
    struct Source:Decodable{struct Route:Decodable{let index,layout,direction,length:Int;let halfWidth:Double};struct Summary:Decodable{let ticks,hits,score,bestChain:Int;let penalizedTicks:Int?;let firstInvalid,firstAir:Int?;let timeLabel:String?;let finished,invalid:Bool;let air:Int};let sourceRevision,sourceTree,ruleset:String;let route:Route,steps:[Step],summary:Summary}
    struct Ghost:Decodable{struct Pose:Decodable{let station,lateral,x,y,z,heading,yaw,grade,roll,pitch,wheelAngle,brake,speed:Double;let hits:Int};struct Row:Decodable{let tick:Int;let player,target:Pose;let lead:Double;let finished,invalid,targetRawComplete,targetPenalizedTimeReached:Bool};struct Summary:Decodable{let incumbentRawTicks,incumbentHits,incumbentPenalizedTicks,candidateRawTicks,candidateHits,candidatePenalizedTicks,freezeRows:Int};let summary:Summary,rows:[Row]}
    static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws {if try !yes(){throw Failure(description:what)}}
    @MainActor struct Comparison {
        var numeric=0,maxAbsolute=0.0
        mutating func all(_ actual:Any,_ expected:Any,_ path:String)throws {
            try require(Swift.type(of:actual)==Swift.type(of:expected),"\(path) type mismatch")
            if Swift.type(of:actual)==Double.self,let a=actual as? Double,let e=expected as? Double {let delta=abs(a-e),limit=max(1e-7,abs(e)*2e-10);try require(a.isFinite&&e.isFinite&&delta<=limit,"\(path) native \(a) vs source \(e) delta \(delta) limit \(limit)");numeric+=1;maxAbsolute=max(maxAbsolute,delta);return}
            if Swift.type(of:actual)==Bool.self,let a=actual as? Bool,let e=expected as? Bool{try require(a==e,path);return}
            if Swift.type(of:actual)==Int.self,let a=actual as? Int,let e=expected as? Int{try require(a==e,"\(path) \(a) vs \(e)");return}
            if Swift.type(of:actual)==String.self,let a=actual as? String,let e=expected as? String{try require(a==e,path);return}
            let a=Mirror(reflecting:actual),e=Mirror(reflecting:expected)
            if a.displayStyle == .optional || e.displayStyle == .optional {try require(a.displayStyle==e.displayStyle && a.children.count==e.children.count,path);if let x=a.children.first,let y=e.children.first{try all(x.value,y.value,path+".some")};return}
            try require(a.displayStyle == .struct && e.displayStyle == .struct && a.children.count==e.children.count,path)
            for (x,y) in zip(a.children,e.children){try require(x.label==y.label && x.label != nil,path);try all(x.value,y.value,path+"."+x.label!)}
        }
    }
    struct PBReceipt:Decodable{let index,direction,time,drift:Int;let valid:Bool;let handling,car,forecast:String}
    struct PBCheck:Decodable{let tick,elapsed,score,slide,links:Int;let multiplier:Double;let valid:Bool}
    struct PBCase:Decodable{let index:Int;let kind:String;let commands:[PassAssistCommand];let checks:[PBCheck];let receipt:PBReceipt;let finalStation:Double;let hits:Int}
    struct PBChange:Decodable{let index:Int,kind:String,changed:[String],bestTime,bestDrift:Int?}
    struct PBOracle:Decodable{let cases:[PBCase],changes:[PBChange],sourceRevision,sourceTree:String}
    struct PBAll:Decodable {let fields:[String],rows:[[PBValue]]}
    enum PBValue:Decodable {case n(Double),b(Bool);init(from decoder:Decoder)throws{let c=try decoder.singleValueContainer();if let b=try? c.decode(Bool.self){self = .b(b)}else{self = .n(try c.decode(Double.self))}};var number:Double {if case .n(let n)=self{return n};return .nan};var bool:Bool?{if case .b(let b)=self{return b};return nil}}
    static let sourceREV="2bb35b1ea71b80acae63d5effbf8e616adc08274",sourceTree="bdbde5d7dbbece7035d350a02891de8e59e17daf"
    static func config(_ practice:Bool)throws->GroundedPassConfiguration {try .init(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true,practice:practice,resolvedRailHistory:true)}
    static func ride(_ route:NativeDownhillPracticeRoute,_ obj:NativeSoloObjective)throws->NativeGroundedPracticeRide {try .init(route,vehicleID:31,configuration:config(obj == .practice),allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform,objective:obj)}
    static func trialCase(_ root:URL,_ row:Manifest.Row,_ store:NativeSoloRecordStore)throws->(Int,Int,Double,NativeDownhillGhostTrace?) {
        let dec=JSONDecoder(),src=try dec.decode(Source.self,from:Data(contentsOf:root.appendingPathComponent(row.artifact.file))),objective=NativeSoloObjective(rawValue:row.event)!,route=try NativeDownhillPracticeRoute(index:row.index,layout:src.route.layout,direction:src.route.direction)
        try require(src.sourceRevision==sourceREV && src.sourceTree==sourceTree && src.ruleset==GroundedPassConfiguration.ruleset && src.route.index==row.index && src.route.length==2400,"source identity")
        let road=try NativeGroundedRoad(route,configuration:config(false),referenceTrig:.platform);try require(road.trialHalfWidth==src.route.halfWidth,"source width")
        var ride=try ride(route,objective),trial=try NativeDownhillTrialRun(route:route,objective:objective,initial:ride.snapshot),cmp=Comparison()
        for (z,s) in src.steps.enumerated(){let tick=z+1,cmd=try trial.consumed(s.rawCommand,started:ride.snapshot.history.started);try cmp.all(cmd,s.command,"command \(tick)");let prior=ride.snapshot,r=ride.step(cmd)
            if row.kind=="flight" && tick==src.summary.firstAir {
                try require(r.disposition == .unsupportedTakeoff && r.attemptedTick==tick && r.committedTick==tick-1 && ride.snapshot==prior && trial.result==nil,"flight atomic \(r.disposition) tick \(r.committedTick)")
                let again=ride.step(.init(steer:0,throttle:0,brake:1,handbrake:0,nitro:false));try require(again==r && ride.snapshot==prior,"flight terminal replay")
                guard let f=row.tape else{throw Failure(description:"missing excluded original attack tape")};let scope=try NativeSoloTougeScope(index:row.index,direction:.downhill),a=try NativeSoloAttackTape.decode(Data(contentsOf:root.appendingPathComponent(f.file)),scope:scope);var replay=try NativeDownhillTrialReplay(tape:a,captureGhost:true);var refused=false;do{while try !replay.advance(maximum:512){}}catch{refused=true};try require(refused && replay.qualified==nil && replay.ghost==nil,"flight replay incorrectly authorized")
                print("LAYOUT2_TRIAL_ACTUAL_FLIGHT_ATOMIC_REFUSAL route=\(row.index) tick=\(tick) committed=\(r.committedTick) numeric=\(cmp.numeric) max=\(cmp.maxAbsolute) noGhost=true noScore=true");return (tick-1,cmp.numeric,cmp.maxAbsolute,nil)
            }
            try require(r.disposition == .advanced && r.committedTick==tick,"physical refusal tick \(tick) disposition \(r.disposition) component \(r.component ?? "")")
            try cmp.all(ride.snapshot.ground,s.expected.ground,"ground \(tick)");try cmp.all(ride.snapshot.history,s.expected.history,"history \(tick)");try require(ride.snapshot.crest==nil && !s.expected.crest.airborne && s.expected.crest.landings==0,"crest boundary \(tick)")
            try trial.observe(ride.snapshot,receipt:r,command:cmd,halfWidth:road.trialHalfWidth)
            let e=s.expected.scoring
            try require(trial.score==e.score && trial.chain==e.chain && trial.multiplier==e.multiplier && trial.rejoin==s.expected.observation.rejoin && (trial.lockout>0)==s.expected.observation.lockout,"judge \(tick) score \(trial.score)/\(e.score) chain \(trial.chain)/\(e.chain) multi \(trial.multiplier)/\(e.multiplier) rejoin \(trial.rejoin)/\(s.expected.observation.rejoin) lock \(trial.lockout)/\(s.expected.observation.lockout)")
            try require(trial.valid == !s.expected.pass.invalid,"valid \(tick) source \(s.expected.pass.invalid)");try require((trial.result != nil)==s.expected.pass.finished,"terminal \(tick)")
        }
        if row.kind=="invalid"{try require(!trial.valid && trial.result==nil && src.summary.firstInvalid != nil,"real invalid prefix");var denied=false;do{_=try trial.attackTape()}catch{denied=true};try require(denied,"invalid tape encoding");print("LAYOUT2_TRIAL_ACTUAL_REJOIN_REFUSAL route=\(row.index) at=\(src.summary.firstInvalid!) ticks=\(src.steps.count) numeric=\(cmp.numeric) max=\(cmp.maxAbsolute)");return (src.steps.count,cmp.numeric,cmp.maxAbsolute,nil)}
        guard let result=trial.result else{throw Failure(description:"missing terminal result")};let e=src.summary
        try require(result.valid && !e.invalid && e.finished && result.ticks==e.ticks && result.hits==e.hits && result.score==e.score && result.bestChain==e.bestChain && NativeDownhillTrialResult.format(result.ticks+240*result.hits)==e.timeLabel,"terminal receipt")
        var trace:NativeDownhillGhostTrace?=nil
        if let source=row.tape {
            let generated=try trial.attackTape(),actual=try NativeSoloAttackTape.decode(Data(contentsOf:root.appendingPathComponent(source.file)),scope: result.scope)
            let a=try JSONSerialization.jsonObject(with:generated.originalJSON) as! NSDictionary,b=try JSONSerialization.jsonObject(with:actual.originalJSON) as! NSDictionary;try require(a==b,"original exact attack wire fields")
            var replay=try NativeDownhillTrialReplay(tape:actual,captureGhost:true);while try !replay.advance(maximum:512){}
            guard let q=replay.qualified,let g=replay.ghost else{throw Failure(description:"qualified original replay/trace missing")};trace=g;try require(g.matches(actual) && q.penalizedTicks==e.penalizedTicks && g.rawTicks==e.ticks && g.hits==e.hits,"qualifying exact original source replay")
            try require(g.sample(committedTick:e.ticks+240*e.hits+1,scope:result.scope)==g.sample(committedTick:e.ticks,scope:result.scope),"ghost pose freezes raw")
            let foreign=try NativeSoloTougeScope(index:row.index==8 ? 9:8,direction:.downhill);try require(g.sample(committedTick:1,scope:foreign)==nil && g.sample(committedTick:-1,scope:result.scope)==nil,"foreign/negative ghost sample")
            for (i,s) in src.steps.enumerated(){guard let p=g.sample(committedTick:i+1,scope:result.scope) else{throw Failure(description:"missing pose")};let m=s.expected.ground.motion,z=s.expected.ground.suspension,a=s.expected.ground.assists
                for (u,v) in [(p.station,m.s),(p.lateral,m.x),(p.speed,hypot(m.v,m.vx)),(p.roll,z.roll),(p.pitch,z.pitch),(p.travel,z.deflection),(p.wheelRack,a.wheelAngle),(p.brake,a.brake),(p.position.x,s.world.x),(p.position.y,s.world.y),(p.position.z,s.world.z)] {try cmp.all(u,v,"source ghost pose \(i+1)")}
            }
            var incumbent:NativeSoloAttackReplayAudit.Qualified?=nil;if let old=try store.attackCandidate(result.scope){var v=try NativeDownhillTrialReplay(tape:old);while try !v.advance(maximum:512){};incumbent=v.qualified};let saved=try store.saveAttack(q,incumbent:incumbent,isCurrent:{true});try require(saved==(incumbent==nil || q.penalizedTicks<incumbent!.penalizedTicks),"attack store PB")
        }else{
            let r=try NativeSoloSlideReceipt(scope:result.scope,actualScore:result.score,actualTicks:result.ticks,finished:true,invalid:!result.valid,qualifiedStockSportFixedAssists:true);try require(try store.saveSlide(r,isCurrent:{true}),"slide save")
        }
        print("LAYOUT2_ACTUAL_TRIAL_PASS \(row.id) ticks=\(result.ticks) hits=\(result.hits) score=\(result.score) best=\(result.bestChain) corrected=\(result.correctedTicks) numeric=\(cmp.numeric) max=\(cmp.maxAbsolute)")
        return (src.steps.count,cmp.numeric,cmp.maxAbsolute,trace)
    }
    static func actualGhostPlayer(_ root:URL,_ routeIndex:Int,_ trace:NativeDownhillGhostTrace)throws {
        let dec=JSONDecoder(),route=try NativeDownhillPracticeRoute(index:routeIndex,layout:2,direction:1),s=try dec.decode(Source.self,from:Data(contentsOf:root.appendingPathComponent("route\(routeIndex)-attack-drift.json"))),g=try dec.decode(Ghost.self,from:Data(contentsOf:root.appendingPathComponent("route\(routeIndex)-attack-ghost-playback.json"))),scope=try NativeSoloTougeScope(index:routeIndex,direction:.downhill),road=try NativeGroundedRoad(route,configuration:config(false),referenceTrig:.platform)
        try require(g.rows.count==s.steps.count && trace.rawTicks==g.summary.incumbentRawTicks && trace.hits==g.summary.incumbentHits && trace.penalizedTicks==g.summary.incumbentPenalizedTicks,"ghost scope")
        var a=try ride(route,.attack),b=try ride(route,.attack),ta=try NativeDownhillTrialRun(route:route,objective:.attack,initial:a.snapshot),tb=try NativeDownhillTrialRun(route:route,objective:.attack,initial:b.snapshot),cmp=Comparison();var frozen:NativeDownhillGhostPose?=nil
        for i in s.steps.indices {let e=s.steps[i],z=g.rows[i],tick=i+1,c=try ta.consumed(e.rawCommand,started:a.snapshot.history.started),ra=a.step(c),rb=b.step(c);try require(ra==rb && a.snapshot==b.snapshot && ra.disposition == .advanced,"pair physics \(tick)");try ta.observe(a.snapshot,receipt:ra,command:c,halfWidth:road.trialHalfWidth);try tb.observe(b.snapshot,receipt:rb,command:c,halfWidth:road.trialHalfWidth);try require(ta.score==tb.score && ta.chain==tb.chain && ta.result==tb.result,"pair score/terminal \(tick)");guard let p=trace.sample(committedTick:tick,scope:scope)else{throw Failure(description:"missing verified cache")}
            for (u,v) in [(p.station,z.target.station),(p.lateral,z.target.lateral),(p.position.x,z.target.x),(p.position.y,z.target.y),(p.position.z,z.target.z),(p.roadGrade,z.target.grade),(p.roll,z.target.roll),(p.pitch,z.target.pitch),(p.wheelRack,z.target.wheelAngle),(p.brake,z.target.brake),(a.snapshot.ground.motion.s-p.station,z.lead)] {try cmp.all(u,v,"source pair ghost \(tick)")};if tick==trace.rawTicks{frozen=p};if tick>trace.rawTicks{try require(p==frozen,"raw target frozen \(tick)")}
        }
        try require(ta.result==tb.result && ta.result?.valid==true && ta.result?.ticks==g.summary.candidateRawTicks && ta.result?.correctedTicks==g.summary.candidatePenalizedTicks,"paired terminal")
        try require(try NativeSoloAttackTape.decode(ta.attackTape().originalJSON,scope:scope).originalJSON==tb.attackTape().originalJSON,"paired actual wire")
        print("LAYOUT2_ACTUAL_GHOST_PAIR_PASS route=\(routeIndex) ticks=\(g.rows.count) rawFreeze=\(g.summary.freezeRows) raw=\(trace.rawTicks) corrected=\(trace.penalizedTicks) numeric=\(cmp.numeric) max=\(cmp.maxAbsolute)")
    }
    static func actualPB(_ root:URL,_ index:Int,_ store:NativeSoloRecordStore)throws {
        let dec=JSONDecoder(),d=try dec.decode(PBOracle.self,from:Data(contentsOf:root.appendingPathComponent("practice-pb.json")));try require(d.sourceRevision==sourceREV && d.sourceTree==sourceTree && d.cases.count==3 && d.changes.count==3,"source PB identity")
        let route=try NativeDownhillPracticeRoute(index:index,layout:2,direction:1)
        for (caseNo,c) in d.cases.enumerated(){do{var ride=try ride(route,.practice),owner=try NativePracticePBOwner(route:route,initial:ride.snapshot),receipt:NativeSoloPassReceipt?=nil;let full=try dec.decode(PBAll.self,from:Data(contentsOf:root.appendingPathComponent("route\(index)-practice-\(c.kind)-all-ticks.json")));try require(full.fields==["tick","elapsed","score","slide","links","multiplier","valid"] && full.rows.count==c.commands.count,"source PB checks")
            for (i,cmd) in c.commands.enumerated(){let t=i+1,r=ride.step(cmd);try require(r.disposition == .advanced && r.committedTick==t,"PB physical \(t) \(r.disposition) component \(r.component ?? "")");let got=try owner.observe(route:route,committed:ride.snapshot);if let q=got {try require(receipt==nil && t==c.commands.count,"PB terminal sequence");receipt=q}
                if t<c.commands.count {let x=owner.presentation,e=full.rows[i];try require(e[0].number==Double(t)&&e[1].number==Double(x.time)&&e[2].number==Double(x.score)&&e[3].number==Double(x.slide.rawValue)&&e[4].number==Double(x.links)&&abs(e[5].number-x.multiplier)<1e-12&&e[6].bool==x.valid,"PB source tick \(t) native \(x) expected \(e.map{$0.number}) \(String(describing:e[6].bool))")}
            }
            guard let r=receipt else{throw Failure(description:"no PB finish")};let e=c.receipt;try require(r.time==e.time && r.drift==e.drift && r.valid==e.valid && r.board.index==index && r.board.layout==2 && r.board.direction == .downhill && r.handling.rawValue==e.handling && r.weather.rawValue==e.forecast && abs(ride.snapshot.ground.motion.s-c.finalStation)<1e-6 && ride.snapshot.history.hits==c.hits,"actual PB terminal \(r.time)/\(r.drift) source \(e.time)/\(e.drift)")
            let film=try Data(contentsOf:root.appendingPathComponent("route\(index)-practice-\(c.kind).hwg1")),expectedLocal=try Data(contentsOf:root.appendingPathComponent("route\(index)-practice-\(c.kind)-local.hwg1")),row=try r.finish(nickname:"Driver");let localized=try NativeSoloPassFilm.localize(film,board:r.board,row:row,weather:r.weather);try require(localized==expectedLocal,"source original film exact native localization (not recorded by native)")
            let change=d.changes[caseNo],save=try store.finish(r,nickname:"Driver",film:film,isCurrentLocalRun:{true}),disk=try store.pass(r.board);try require(change.index==index && change.kind==c.kind && save.personalBests.map(\.rawValue)==change.changed && save.filmStored == !change.changed.isEmpty && disk==save.snapshot,"source PB categories/native disk roundtrip")
            try require(disk.board.time.first?.time==change.bestTime && disk.board.drift.first?.drift==change.bestDrift,"record best rows")
            try require(try owner.observe(route:route,committed:ride.snapshot)==nil,"duplicate result");var stale=false;do{_=try store.finish(r,nickname:"Driver",film:film,isCurrentLocalRun:{false})}catch{stale=true};try require(stale && (try store.pass(r.board))==disk,"stale save refuses")
            print("LAYOUT2_ACTUAL_PRACTICE_PB_PASS route=\(index) \(c.kind) ticks=\(c.commands.count) time=\(r.time) drift=\(r.drift) hits=\(c.hits) changed=\(change.changed) filmImported=\(save.filmStored) sourceCounterChecks=\((c.commands.count-1)*6)")
        }catch{print("LAYOUT2_ACTUAL_PRACTICE_PB_FAIL route=\(index) \(c.kind) \(error)")}}
    }
    static func main()throws {
        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),out=URL(fileURLWithPath:args[2]),store=NativeSoloRecordStore(directory:out),dec=JSONDecoder(),indices=args.count>3 ? args[3...].compactMap(Int.init):[8,9,10,11,12,13,16]
        for i in indices {let p=root.appendingPathComponent("route\(i)"),m=try dec.decode(Manifest.self,from:Data(contentsOf:p.appendingPathComponent("MANIFEST.json")));try require(m.sourceRevision==sourceREV && m.sourceTree==sourceTree && m.trialCases.count==4,"manifest")
            var railTrace:NativeDownhillGhostTrace?=nil
            for row in m.trialCases+m.negativeCases {do{let result=try trialCase(p,row,store);if row.kind=="rail"{railTrace=result.3}}catch{print("LAYOUT2_ACTUAL_TRIAL_FAIL \(row.id) \(error)")}}
            if let trace=railTrace{do{try actualGhostPlayer(p,i,trace)}catch{print("LAYOUT2_ACTUAL_GHOST_PAIR_FAIL route=\(i) \(error)")}}else{print("LAYOUT2_ACTUAL_GHOST_PAIR_BLOCKED route=\(i) rail not qualified")}
            do{try actualPB(p,i,store)}catch{print("LAYOUT2_ACTUAL_PRACTICE_PB_BLOCKED route=\(i) \(error)")}
        }
    }
}
