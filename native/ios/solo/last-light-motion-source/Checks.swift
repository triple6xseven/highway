import Foundation
private struct Site:Decodable{let id:Int;let x,z:Double;let site:LightArcSite}
private struct Row:Decodable {
    let observation,after:LightDriverObservation
    let honk:Bool,sites:[Site],rank:Int,overdrive:Double,refill:Double,active:Bool
    let readout:LightHeatReadout?
    var effects:LightPreMotionEffects {
        .init(rank:rank,overdrive:overdrive,active:active,suppressFreeDriveNitroRule:active,
              event:.init(refill:refill,release:false,retired:false))
    }
}
private struct Trial:Decodable {
    let seed:UInt32,bots:Bool,before,entry,final:LightDriverObservation,rows:[Row]
}
private struct Fixture:Decodable{let trials:[Trial]}
private enum ProbeError:Error {case stopped}
@main @MainActor private struct Checks {
    static func check(_ ok:Bool,_ what:String) {if !ok{fatalError(what)}}
    static func mustThrow(_ error:LightMotionGuard,_ body:()throws->Void) {
        do{try body();fatalError("guard accepted \(error)")}catch let result as LightMotionGuard{check(result==error,"wrong guard \(result) vs \(error)")}catch{fatalError("wrong error \(error)")}
    }
    static func opened(_ trial:Trial,_ owner:UUID,_ tick:Int=0)throws->NativeLightMotionCoordinator {
        let c=try NativeLightCourse(),s=NativeLightMotionCoordinator(owner:owner,course:c)
        let t=try s.request(owner:owner,bots:trial.bots,seed:trial.seed,current:trial.before,ordinaryCity:true,practice:false,streetDuel:false)
        try s.admit(owner:owner,.init(ticket:t,tick:tick,driver:trial.entry,coveredNodes:Set(c.nodes.map(\.id))))
        return s
    }
    static func receipt(_ p:LightPreMotionPlan,_ owner:UUID,_ row:Row,_ i:Int)->LightMotionReceipt{
        // TEST ONLY acknowledgement uses separately observed original JS
        // motion/effects, not an actual native City commit. No product proof.
        .init(plan:p,actualOwner:owner,actualPredecessorTick:i-1,actualCommittedTick:i,effectObservation:row.effects,actualPostMotion:row.after,disposition:.committedExact)
    }
    static func main()throws{
        let fixture=try JSONDecoder().decode(Fixture.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        var ticks=0,probes=0,comparisons=0,refills=0,honks=0,maxResidual=0.0,exact=0,heatSteps=0
        var context=""
        func n(_ a:Double,_ b:Double,_ name:String) {
            comparisons+=1
            if a.bitPattern==b.bitPattern{exact+=1}
            maxResidual=max(maxResidual,abs(a-b))
            check(abs(a-b)<=1e-8*max(1,abs(b)),"\(context) \(name) \(a) vs \(b)")
        }
        func compare(_ a:LightHeatReadout,_ b:LightHeatReadout){
            check(a.phase==b.phase&&a.alive==b.alive&&a.revision==b.revision&&a.finish==b.finish&&a.cells==b.cells&&a.cars.count==b.cars.count,"\(context) heat identity/cells")
            n(a.elapsed,b.elapsed,"elapsed");n(a.ringX,b.ringX,"ring x");n(a.ringZ,b.ringZ,"ring z");n(a.radius,b.radius,"ring radius")
            for (p,q) in zip(a.cars,b.cars){
                check(p.id==q.id&&p.rank==q.rank&&p.place==q.place&&p.pickups==q.pickups&&p.wins==q.wins&&p.out==q.out&&p.pairTarget==q.pairTarget,"\(context) car \(p.id) identity/rank")
                n(p.x,q.x,"x");n(p.z,q.z,"z");n(atan2(sin(p.azimuth-q.azimuth),cos(p.azimuth-q.azimuth)),0,"wrapped yaw");n(p.v,q.v,"speed");n(p.charge,q.charge,"charge")
            }
        }
        for trial in fixture.trials{
            let owner=UUID(),s=try opened(trial,owner)
            for (j,row) in trial.rows.enumerated(){
                let i=j+1;context="bots=\(trial.bots) tick=\(i)"
                if row.honk{check(try s.honk(owner:owner),"actual source honk rejected");honks+=1}
                var index=0,called=0
                let result=try s.tick(owner:owner,predecessorTick:i-1,targetTick:i,previous:row.observation,geometry:{id,x,z in
                    check(index<row.sites.count,"\(context) unexpected query");let p=row.sites[index];index+=1;probes+=1
                    check(p.id==id,"\(context) query owner");n(x,p.x,"site x");n(z,p.z,"site z");return p.site
                },motion:{p in
                    called+=1
                    check(s.readout==nil&&s.publishedPhase==nil&&s.confirmedPhysicalTick==nil&&s.publishedActive==nil,"\(context) pending heat escaped")
                    check(p.predecessorTick==i-1&&p.targetTick==i&&p.effects==row.effects,"\(context) pre-motion effect")
                    return receipt(p,owner,row,i)
                })
                check(result == .committed(row.effects)&&called==1&&index==row.sites.count,"\(context) sampled motion outcome")
                check(s.confirmedPhysicalTick==i&&s.publishedActive==row.active,"\(context) committed tick")
                if let original=row.readout{guard let native=s.readout else{fatalError("missing readout")};compare(native,original);heatSteps+=1}
                if row.refill>0{refills+=1}
                ticks+=1
            }
            check(try s.stop(owner:owner) == .stopped(.init(refill:0,release:true,retired:true)),"leave")
            check(try s.stop(owner:owner) == .stopped(.init()),"no duplicate release")
        }
        check(ticks==2304&&probes==99&&refills==3&&heatSteps==576&&honks==1,"source coverage")
        print("LIGHT_MOTION_SOURCE_REPLAY_PASS ticks=\(ticks) heatSteps=\(heatSteps) geometry=\(probes) comparisons=\(comparisons) exact=\(exact) maxResidual=\(maxResidual) preMotionRefill=\(refills) honk=\(honks) actualSwift=true actualNativeCity=false")

        let trial=fixture.trials[0], row=trial.rows[0],other=UUID(),owner=UUID()
        let course=try NativeLightCourse(), ids=Set(course.nodes.map(\.id)), start=NativeLightMotionCoordinator(owner:owner,course:course)
        mustThrow(.noRound) {_ = try start.tick(owner:owner,predecessorTick:0,targetTick:1,previous:row.observation,geometry:{_,_,_ in nil},motion:{_ in fatalError("no round executed")})}
        let first=try start.request(owner:owner,bots:false,seed:trial.seed,current:trial.before,ordinaryCity:true,practice:false,streetDuel:false)
        do{try start.admit(owner:owner,.init(ticket:first,tick:0,driver:trial.entry,coveredNodes:[]));fatalError("partial world admitted")}catch LightRoundFailure.missingWorld{}
        check(try start.cancelEntry(owner:owner,first),"cancelled pending entry")
        let second=try start.request(owner:owner,bots:false,seed:trial.seed,current:trial.before,ordinaryCity:true,practice:false,streetDuel:false)
        do{try start.admit(owner:owner,.init(ticket:first,tick:0,driver:trial.entry,coveredNodes:ids));fatalError("cancelled travel admitted")}catch LightRoundFailure.staleReceipt{}
        try start.admit(owner:owner,.init(ticket:second,tick:0,driver:trial.entry,coveredNodes:ids))
        mustThrow(.wrongOwner) {_ = try start.tick(owner:other,predecessorTick:0,targetTick:1,previous:row.observation,geometry:{_,_,_ in nil},motion:{_ in fatalError("wrong owner motion")})}
        mustThrow(.staleTick) {_ = try start.tick(owner:owner,predecessorTick:0,targetTick:2,previous:row.observation,geometry:{_,_,_ in nil},motion:{_ in fatalError("skipped tick motion")})}
        mustThrow(.staleObservation) {_ = try start.tick(owner:owner,predecessorTick:0,targetTick:1,previous:nil,geometry:{_,_,_ in nil},motion:{_ in fatalError("nil pose motion")})}
        // A genuine source post-motion pose is deliberately stale for this
        // pre-motion permit; same numeric target tick cannot substitute it.
        mustThrow(.staleObservation) {_ = try start.tick(owner:owner,predecessorTick:0,targetTick:1,previous:row.after,geometry:{_,_,_ in nil},motion:{_ in fatalError("post pose motion")})}
        check(start.confirmedPhysicalTick==0&&start.publishedActive==true,"guards mutated state")

        var stored:LightMotionReceipt?
        let firstResult=try start.tick(owner:owner,predecessorTick:0,targetTick:1,previous:row.observation,geometry:{_,_,_ in nil},motion:{p in
            mustThrow(.busy) {_ = try start.honk(owner:owner)}
            mustThrow(.busy) {_ = try start.tick(owner:owner,predecessorTick:0,targetTick:1,previous:row.observation,geometry:{_,_,_ in nil},motion:{_ in fatalError("nested motion")})}
            stored=receipt(p,owner,row,1);return stored!
        })
        check(firstResult == .committed(row.effects),"first actual source fixture acknowledgement")
        let r2=trial.rows[1]
        mustThrow(.staleTick) {_ = try start.tick(owner:owner,predecessorTick:0,targetTick:1,previous:row.observation,geometry:{_,_,_ in nil},motion:{_ in fatalError("duplicate motion")})}
        let replay=try start.tick(owner:owner,predecessorTick:1,targetTick:2,previous:r2.observation,geometry:{_,_,_ in nil},motion:{_ in stored!})
        check(replay == .retired(.init(fault:.unmatchedReceipt,lastVerifiedPhysicalTick:1,disposition:.uncertain,requiresStageReconciliation:true)),"stale receipt must retire")
        check(start.readout==nil&&start.confirmedPhysicalTick==nil,"retired stale receipt published")
        mustThrow(.noRound) {_ = try start.tick(owner:owner,predecessorTick:1,targetTick:2,previous:r2.observation,geometry:{_,_,_ in nil},motion:{_ in fatalError("retired retry")})}
        check(try start.stop(owner:owner) == .stopped(.init()),"stale cleanup duplicated")
        for kind in 0..<5{
            let s=try opened(trial,owner)
            let result=try s.tick(owner:owner,predecessorTick:0,targetTick:1,previous:row.observation,geometry:{_,_,_ in nil},motion:{p in
                switch kind{
                case 0:throw ProbeError.stopped
                case 1:return .init(plan:p,actualOwner:other,actualPredecessorTick:0,actualCommittedTick:1,effectObservation:row.effects,actualPostMotion:row.after,disposition:.committedExact)
                case 2:return .init(plan:p,actualOwner:owner,actualPredecessorTick:0,actualCommittedTick:2,effectObservation:row.effects,actualPostMotion:row.after,disposition:.committedExact)
                case 3:return .init(plan:p,actualOwner:owner,actualPredecessorTick:0,actualCommittedTick:1,effectObservation:nil,actualPostMotion:row.after,disposition:.committedExact)
                default:return .init(plan:p,actualOwner:owner,actualPredecessorTick:0,actualCommittedTick:1,effectObservation:row.effects,actualPostMotion:nil,disposition:.committedExact)
                }
            })
            check(result == .retired(.init(fault:kind==0 ? .motionThrew:.unmatchedReceipt,lastVerifiedPhysicalTick:0,disposition:.uncertain,requiresStageReconciliation:true)),"invalid receipt \(kind)")
            check(s.readout==nil&&s.confirmedPhysicalTick==nil,"invalid receipt published")
        }
        // Cancel inside the real-owner motion handoff. Preserve a matching
        // already committed motion as a real fact; do not retry its heat.
        for accepted in [false,true]{
            let s=try opened(trial,owner)
            let result=try s.tick(owner:owner,predecessorTick:0,targetTick:1,previous:row.observation,geometry:{_,_,_ in nil},motion:{p in
                check(try s.stop(owner:owner) == .pendingMotion,"nested stop")
                if accepted{return receipt(p,owner,row,1)}
                return .init(plan:p,actualOwner:owner,actualPredecessorTick:0,actualCommittedTick:0,effectObservation:nil,actualPostMotion:nil,disposition:.refusedNoEffect)
            })
            check(result == .retired(.init(fault:.cancelledDuringMotion,lastVerifiedPhysicalTick:accepted ? 1:0,disposition:accepted ? .committedExact:.refusedNoEffect,requiresStageReconciliation:true)),"cancelled handoff")
            check(try s.stop(owner:owner) == .stopped(.init()),"duplicate cancellation")
        }
        // Refuse the exact original charge-pickup tick with no physical effect.
        // A prepared .55 refill/rank2 was not published and cannot be retried.
        let charge=try opened(trial,owner)
        for i in 1...532 {
            let r=trial.rows[i-1]
            let a=try charge.tick(owner:owner,predecessorTick:i-1,targetTick:i,previous:r.observation,geometry:{_,_,_ in nil},motion:{p in
                if i==532{
                    check(p.effects.rank==2&&p.effects.overdrive==0.063&&p.effects.event.refill==0.55,"actual charge precursor")
                    return .init(plan:p,actualOwner:owner,actualPredecessorTick:i-1,actualCommittedTick:i-1,effectObservation:nil,actualPostMotion:nil,disposition:.refusedNoEffect)
                }
                return receipt(p,owner,r,i)
            })
            if i==532{check(a == .retired(.init(fault:.motionRefused,lastVerifiedPhysicalTick:531,disposition:.refusedNoEffect,requiresStageReconciliation:true)),"charge refusal")}
            else{check(a == .committed(r.effects),"source prefix")}
        }
        check(charge.readout==nil&&charge.confirmedPhysicalTick==nil,"refused charge became published")
        mustThrow(.noRound) {_ = try charge.tick(owner:owner,predecessorTick:531,targetTick:532,previous:trial.rows[531].observation,geometry:{_,_,_ in nil},motion:{_ in fatalError("double refill")})}

        // Stop during actual source corner queries *before* any motion. The
        // source accepted corner tick464 does not grant a physical command.
        let bot=fixture.trials[1],cut=try opened(bot,owner)
        var cancelCalls=0
        for i in 1...464 {
            let r=bot.rows[i-1];if r.honk{_ = try cut.honk(owner:owner)}
            var j=0
            let a=try cut.tick(owner:owner,predecessorTick:i-1,targetTick:i,previous:r.observation,geometry:{id,x,z in
                let site=r.sites[j];j+=1
                check(id==site.id&&abs(site.x-x)<1e-8&&abs(site.z-z)<1e-8,"actual source corner")
                if i==464{
                    check(cut.readout==nil,"corner speculation visible")
                    if cancelCalls==0{let a=try! cut.stop(owner:owner);check(a == .pendingMotion,"stop in geometry");cancelCalls+=1}
                }
                return site.site
            },motion:{p in
                check(i != 464,"cancel before motion still invoked physical handoff")
                return receipt(p,owner,r,i)
            })
            check(j==r.sites.count,"actual source corner query count")
            if i==464{check(a == .retired(.init(fault:.cancelledBeforeMotion,lastVerifiedPhysicalTick:463,disposition:.refusedNoEffect,requiresStageReconciliation:true)),"cancelled before motion")}
            else{check(a == .committed(r.effects),"corner prefix")}
        }
        check(cancelCalls==1&&cut.readout==nil,"corner cancellation")
        print("LIGHT_MOTION_NEGATIVES_PASS partialWorld=true cancelledEntry=true staleTravel=true wrongOwner=true staleTick=true staleObservation=true nested=true duplicateTick=true staleReceipt=true badReceipt=5 stopBeforeMotion=true stopDuringMotion=2 refusedChargeNoRetry=true actualPhysicalRollbackClaim=false")
    }
}
