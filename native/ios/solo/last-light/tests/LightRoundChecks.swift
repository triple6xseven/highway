import Foundation
private struct Site:Decodable{let id:Int;let x,z:Double;let site:LightArcSite}
private struct Row:Decodable{
    let observation:LightDriverObservation,honk:Bool,sites:[Site],refill:Double,release,retired:Bool,phase:String,active:Bool
    let cue:NativeLightCue?,nav:LightNavigation?,readout:LightHeatReadout?,result:LightRoundResult?
}
private struct Trial:Decodable{let seed:UInt32;let bots:Bool;let kind:String;let start:LightDriverObservation;let rows:[Row]}
private struct Fixture:Decodable{let trials:[Trial]}
@main struct LightRoundChecks{
    static func main()throws{
        let f=try JSONDecoder().decode(Fixture.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        var ticks=0,queries=0,cues=0,releaseCount=0,refills=0,retired=0
        var context=""
        func check(_ b:Bool,_ what:String){if !b{fatalError("\(context): \(what)")}}
        func equal(_ x:Double,_ y:Double)->Bool{abs(x-y)<1e-8*max(1,abs(y))}
        var kinds=Set<String>()
        for t in f.trials{
            let owner=UUID(),course=try NativeLightCourse(),session=NativeLightRound(owner:owner,course:course)
            let before=LightDriverObservation(point:.init(x:0,z:0),azimuth:0,altitude:0,groundHeight:0,warp:t.start.warp-1,ridge:false,prototype:false,away:false)
            let token=try session.request(bots:t.bots,seed:t.seed,current:before,ordinaryCity:true,practice:false,streetDuel:false)
            let ids=Set(course.nodes.map(\.id))
            do{try session.admit(.init(ticket:token,tick:0,driver:t.start,coveredNodes:[]));fatalError("partial world admitted")}catch LightRoundFailure.missingWorld{}
            do{try session.admit(.init(ticket:token,tick:0,driver:before,coveredNodes:ids));fatalError("uncommitted travel admitted")}catch LightRoundFailure.invalidTravel{}
            try session.admit(.init(ticket:token,tick:0,driver:t.start,coveredNodes:ids))
            do{try session.admit(.init(ticket:token,tick:0,driver:t.start,coveredNodes:ids));fatalError("replay admitted")}catch LightRoundFailure.staleReceipt{}
            do{_ = try session.committed(owner:UUID(),tick:1,driver:t.start,geometry:{_,_,_ in nil});fatalError("wrong owner admitted")}catch LightRoundFailure.wrongOwner{}
            do{_ = try session.committed(owner:owner,tick:2,driver:t.start,geometry:{_,_,_ in nil});fatalError("gap admitted")}catch LightRoundFailure.tickOrder{}
            for (i,row) in t.rows.enumerated(){
                let tick=i+1
                context="\(t.kind) seed \(t.seed) tick \(tick)"
                if row.honk{_ = session.honk(owner:owner)}
                var index=0
                let effect=try session.committed(owner:owner,tick:tick,driver:row.observation,geometry:{id,x,z in
                    check(index<row.sites.count,"unexpected geometry");let s=row.sites[index];index+=1;queries+=1
                    check(id==s.id && equal(x,s.x) && equal(z,s.z),"geometry mismatch");return s.site
                })
                check(index==row.sites.count,"missing geometry \(index)/\(row.sites.count)")
                check(equal(effect.refill,row.refill) && effect.release==row.release && effect.retired==row.retired,"effect mismatch \(effect) vs \(row.refill),\(row.release),\(row.retired)")
                if effect.refill>0{refills+=1};if effect.release{releaseCount+=1};if effect.retired{retired+=1}
                check(session.phase==row.phase && session.isActive==row.active,"phase mismatch \(session.phase) vs \(row.phase)")
                if let result=row.result,let actual=session.result{
                    check(actual.place==result.place && actual.out==result.out && actual.wins==result.wins && equal(actual.time,result.time) && equal(actual.until,result.until),"result mismatch")
                }else{check(session.result==nil && row.result==nil,"missing result")}
                if let original=row.cue{
                    guard let native=session.cue(driver:row.observation)else{fatalError("missing cue")}
                    kinds.insert(native.kind);cues+=1
                    check(native.kind==original.kind && native.field==original.field && native.unit==original.unit && native.stage==original.stage && native.title==original.title && native.info==original.info && native.remaining==original.remaining && native.total==original.total && native.opponent==original.opponent && native.incoming==original.incoming,
                          "cue mismatch \(native) vs \(original)")
                    if let a=native.charge,let b=original.charge{check(equal(a,b),"charge")}else{check(native.charge==original.charge,"charge optional")}
                    let n=session.navigation(row.observation.point)
                    if let n,let o=row.nav{check(n.kind==o.kind && n.id==o.id && equal(n.point.x,o.point.x) && equal(n.point.z,o.point.z),"navigation")}else{check(n==nil && row.nav==nil,"navigation presence")}
                    if let a=session.readout,let b=row.readout{check(a.phase==b.phase && a.revision==b.revision && a.alive==b.alive && a.cells==b.cells && a.finish==b.finish,"heat snapshot")}
                }
                ticks+=1
            }
            check(session.leave(owner:owner)==LightRoundEffect(),"retired session emitted duplicate release")
        }
        // A cancelled or retired entry cannot be replayed into a later
        // physical stage. Explicit leave is a one-shot release.
        let lease=UUID(),course=try NativeLightCourse(),session=NativeLightRound(owner:lease,course:course)
        let before=LightDriverObservation(point:.init(x:0,z:0),azimuth:0,altitude:0,groundHeight:0,warp:7,ridge:false,prototype:false,away:false)
        let after=LightDriverObservation(point:.init(x:-3,z:-104),azimuth:0,altitude:0,groundHeight:0,warp:8,ridge:false,prototype:false,away:false)
        let ids=Set(course.nodes.map(\.id))
        do{_ = try session.request(bots:true,seed:1,current:before,ordinaryCity:true,practice:true,streetDuel:false);fatalError("practice admitted")}catch LightRoundFailure.notEligible{}
        do{_ = try session.request(bots:true,seed:1,current:before,ordinaryCity:true,practice:false,streetDuel:true);fatalError("duel admitted")}catch LightRoundFailure.notEligible{}
        let t1=try session.request(bots:true,seed:1,current:before,ordinaryCity:true,practice:false,streetDuel:false)
        check(session.cancel(t1) && !session.cancel(t1),"cancel replay")
        let t2=try session.request(bots:false,seed:2,current:before,ordinaryCity:true,practice:false,streetDuel:false)
        do{try session.admit(.init(ticket:t1,tick:0,driver:after,coveredNodes:ids));fatalError("cancelled travel admitted")}catch LightRoundFailure.staleReceipt{}
        try session.admit(.init(ticket:t2,tick:0,driver:after,coveredNodes:ids))
        check(session.leave(owner:UUID())==LightRoundEffect() && session.isActive,"wrong owner leave")
        check(session.leave(owner:lease)==LightRoundEffect(refill:0,release:true,retired:true) && session.leave(owner:lease)==LightRoundEffect(),"release replay")
        check(releaseCount==f.trials.count && retired==f.trials.count && refills>=3 && kinds.contains("out") && kinds.contains("victory") && kinds.contains("final") && kinds.contains("danger") && kinds.contains("edge"),"coverage")
        print("NATIVE_LIGHT_ROUND_PASS ticks=\(ticks) cueSamples=\(cues) geometry=\(queries) refills=\(refills) releases=\(releaseCount) retires=\(retired) kinds=\(kinds.sorted()) liveCity=false")
    }
}
