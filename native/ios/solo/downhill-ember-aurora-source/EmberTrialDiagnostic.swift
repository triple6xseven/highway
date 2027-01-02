import Foundation
@main @MainActor enum EmberTrialChecks {
    struct Failure:Error,CustomStringConvertible {let description:String}
    struct CaseArtifact:Decodable{let file:String}
    struct Manifest:Decodable{struct Row:Decodable{let id:String,index:Int,event:String,artifact:CaseArtifact,tape:CaseArtifact?};let sourceRevision,sourceTree:String;let cases:[Row]}
    struct Expected:Decodable {let ground:GroundedPassState,history:GroundedRideHistory;struct Scoring:Decodable{let chain,multiplier,score,bestChain:Int};struct Observe:Decodable{let station:Double;let hits:Int,rejoin,lockout:Bool;let curvature:Double};let scoring:Scoring,observation:Observe}
    struct Step:Decodable{let rawCommand,command:PassAssistCommand,expected:Expected}
    struct Source:Decodable{struct Route:Decodable{let index,layout,direction,length:Int;let halfWidth:Double};struct Summary:Decodable{let ticks,hits,score,bestChain,penalizedTicks:Int;let timeLabel:String;let finished,invalid:Bool};let sourceRevision,sourceTree,ruleset:String;let route:Route,steps:[Step],summary:Summary}
    static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws {if try !yes() {throw Failure(description:what)}}
    @MainActor struct Comparison {
        var numeric=0,maxAbsolute=0.0,violations=0,maximumRatio=0.0;var badPaths:[String:Int]=[:]
        mutating func all(_ actual:Any,_ expected:Any,_ path:String)throws {
            try require(Swift.type(of:actual)==Swift.type(of:expected),"\(path) type mismatch")
            if Swift.type(of:actual)==Double.self,let a=actual as? Double,let e=expected as? Double {let delta=abs(a-e),limit=max(1e-7,abs(e)*2e-10);try require(a.isFinite && e.isFinite,"nonfinite \(path)");if delta>limit{violations+=1;maximumRatio=max(maximumRatio,delta/limit);let key=path.split(separator:".").dropFirst().joined(separator:".");try require(key=="force.rear.fy" && delta<=2e-7,"unexpected non-target numerical mismatch \(path)");badPaths[key,default:0]+=1;if violations<=12{print("DIAG_OVER_LIMIT",path,a,e,delta,limit)}};numeric+=1;maxAbsolute=max(maxAbsolute,delta);return}
            if Swift.type(of:actual)==Bool.self,let a=actual as? Bool,let e=expected as? Bool{try require(a==e,path);return}
            if Swift.type(of:actual)==Int.self,let a=actual as? Int,let e=expected as? Int{try require(a==e,"\(path) \(a) vs \(e)");return}
            if Swift.type(of:actual)==String.self,let a=actual as? String,let e=expected as? String{try require(a==e,path);return}
            let a=Mirror(reflecting:actual),e=Mirror(reflecting:expected)
            if a.displayStyle == .optional || e.displayStyle == .optional {try require(a.displayStyle==e.displayStyle && a.children.count==e.children.count,path);if let x=a.children.first,let y=e.children.first{try all(x.value,y.value,path+".some")};return}
            try require(a.displayStyle == .struct && e.displayStyle == .struct && a.children.count==e.children.count,path)
            for (x,y) in zip(a.children,e.children){try require(x.label==y.label && x.label != nil,path);try all(x.value,y.value,path+"."+x.label!)}
        }
    }
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1]),out=URL(fileURLWithPath:CommandLine.arguments[2]),dec=JSONDecoder()
        let only=ProcessInfo.processInfo.environment["TRIAL_CASE"]
        let manifest=try dec.decode(Manifest.self,from:Data(contentsOf:root.appendingPathComponent("MANIFEST.json")))
        try require(manifest.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && manifest.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && manifest.cases.count==4,"source manifest")
        let cfg=try GroundedZxcSportLab.configuration(objective:.attack),store=NativeSoloRecordStore(directory:out)
        var compare=Comparison(),ticks=0,replays=0,slides=0
        for row in manifest.cases where only==nil || row.id==only {
            let file=root.appendingPathComponent(row.artifact.file),d=try dec.decode(Source.self,from:Data(contentsOf:file))
            let route=try NativeDownhillPracticeRoute(index:row.index,layout:d.route.layout,direction:d.route.direction),objective=NativeSoloObjective(rawValue:row.event)!
            try require(d.sourceRevision==manifest.sourceRevision && d.sourceTree==manifest.sourceTree && d.ruleset==GroundedPassConfiguration.ruleset && d.route.index==row.index && d.route.length==2400,"exact case \(row.id)")
            let road=try NativeGroundedRoad(route,configuration:cfg,referenceTrig:.platform)
            try require(road.trialHalfWidth==d.route.halfWidth,"width")
            var ride=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform,objective:objective)
            var trial=try NativeDownhillTrialRun(route:route,objective:objective,initial:ride.snapshot)
            for (i,s) in d.steps.enumerated(){
                let c=try trial.consumed(s.rawCommand,started:ride.snapshot.history.started)
                try compare.all(c,s.command,"\(row.id) command \(i+1)")
                let r=ride.step(c);try require(r.disposition == .advanced && r.committedTick==i+1,"\(row.id) native decline \(i+1) \(r.disposition) \(r.component ?? "")")
                try compare.all(ride.snapshot.ground,s.expected.ground,"\(row.id) ground \(i+1)")
                try compare.all(ride.snapshot.history,s.expected.history,"\(row.id) history \(i+1)")
                try trial.observe(ride.snapshot,receipt:r,command:c,halfWidth:road.trialHalfWidth)
                let e=s.expected.scoring
                try require(trial.score==e.score && trial.chain==e.chain && trial.multiplier==e.multiplier && trial.rejoin==s.expected.observation.rejoin && (trial.lockout>0)==s.expected.observation.lockout,"\(row.id) drift judge \(i+1) \(trial.score)/\(trial.chain) vs \(e.score)/\(e.chain)")
                try require((trial.result != nil)==(i+1==d.steps.count),"\(row.id) terminal boundary")
            }
            guard let result=trial.result else{throw Failure(description:"no result")}
            let e=d.summary;try require(result.valid && !e.invalid && e.finished && result.ticks==e.ticks && result.hits==e.hits && result.score==e.score && result.bestChain==e.bestChain && NativeDownhillTrialResult.format(result.ticks+240*result.hits)==e.timeLabel,"finish \(row.id)")
            if let source=row.tape {
                let generated=try trial.attackTape(),actual=try NativeSoloAttackTape.decode(Data(contentsOf:root.appendingPathComponent(source.file)),scope:result.scope)
                let a=try JSONSerialization.jsonObject(with:generated.originalJSON) as! NSDictionary,b=try JSONSerialization.jsonObject(with:actual.originalJSON) as! NSDictionary
                try require(a==b,"actual exact attack wire fields \(row.id)")
                var replay=try NativeDownhillTrialReplay(tape:generated,captureGhost:true);while try !replay.advance(maximum:512){}
                let q=replay.qualified!;try require(replay.ghost?.rawTicks==e.ticks && replay.ghost?.sample(committedTick:e.ticks+240*e.hits+1,scope:result.scope)==replay.ghost?.sample(committedTick:e.ticks,scope:result.scope),"actual Ember ghost raw freeze");try require(q.penalizedTicks==e.penalizedTicks,"actual replay \(row.id)")
                guard let trace=replay.ghost,trace.matches(generated) else{throw Failure(description:"missing verified original Ember ghost")}
                for (i,step) in d.steps.enumerated(){
                    guard let pose=trace.sample(committedTick:i+1,scope:result.scope)else{throw Failure(description:"missing Ember ghost sample")}
                    let g=step.expected.ground,m=g.motion,z=g.suspension,a=g.assists
                    for (x,y) in [(pose.station,m.s),(pose.lateral,m.x),(pose.speed,hypot(m.v,m.vx)),(pose.roll,z.roll),(pose.pitch,z.pitch),(pose.travel,z.deflection),(pose.brake,a.brake),(pose.wheelRack,a.wheelAngle)] {try compare.all(x,y,"ghost "+row.id)}
                }
                var incumbent:NativeSoloAttackReplayAudit.Qualified?
                if let old=try store.attackCandidate(result.scope){var v=try NativeDownhillTrialReplay(tape:old);while try !v.advance(maximum:512){};incumbent=v.qualified}
                let saved=try store.saveAttack(q,incumbent:incumbent,isCurrent:{true})
                try require(saved==(incumbent==nil || q.penalizedTicks<incumbent!.penalizedTicks),"PB transaction")
                replays+=1
            }else{
                let receipt=try NativeSoloSlideReceipt(scope:result.scope,actualScore:result.score,actualTicks:result.ticks,finished:true,invalid:!result.valid,qualifiedStockSportFixedAssists:true)
                try require(try store.saveSlide(receipt,isCurrent:{true}),"slide save");slides+=1
            }
            ticks+=result.ticks
            FileHandle.standardOutput.write(Data("ACTUAL_ORIGINAL_TRIAL_PASS \(row.id) \(result.ticks) \(result.hits) \(result.score) \(result.bestChain) \(result.correctedTicks) \(result.clock)\n".utf8))
        }
        if only==nil{try require(ticks==48597 && replays==3 && slides==1,"full frozen actual Ember corpus");try EmberTouchChecks.run(root:root)}
        try require(ticks==12017 && replays==1 && slides==0 && compare.violations<=8,"exact bounded force-only diagnostic")
        print("EMBER_TRIAL_DIAGNOSTIC_ONLY",ticks,replays,slides,"numeric",compare.numeric,"max",compare.maxAbsolute,"violations",compare.violations,"ratio",compare.maximumRatio,"paths",compare.badPaths)
    }
}
