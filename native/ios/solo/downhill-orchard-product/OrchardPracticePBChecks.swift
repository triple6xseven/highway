import Foundation
@main @MainActor enum PBChecks {
    struct Failure:Error,CustomStringConvertible {let description:String}
    struct OriginalReceipt:Decodable {let index,direction,time,drift:Int;let valid:Bool;let handling,car,forecast:String}
    struct Expected:Decodable {let tick,elapsed,score,slide,links:Int;let multiplier:Double;let valid:Bool}
    struct Case:Decodable {let index:Int;let kind:String;let commands:[PassAssistCommand];let checks:[Expected];let receipt:OriginalReceipt;let finalStation:Double;let hits:Int}
    struct Oracle:Decodable {let cases:[Case],sourceRevision,sourceTree:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws{if try !yes(){throw Failure(description:what)}}
    static func main()throws {
        let d=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        try require(d.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && d.cases.count==10,"exact original route corpus")
        let cfg=try GroundedZxcSportLab.configuration();let folder=URL(fileURLWithPath:CommandLine.arguments[2]);let store=NativeSoloRecordStore(directory:folder)
        var comparisons=0
        var oldChecks=[()throws->Bool]()
        var priorBytes:[String:Data]?
        func oldFiles()throws->[String:Data] {var out:[String:Data]=[:];for u in try FileManager.default.contentsOfDirectory(at:folder.appendingPathComponent("Highway.SoloRecords.v1"),includingPropertiesForKeys:nil) {if u.pathExtension=="hgsr"{out[u.lastPathComponent]=try Data(contentsOf:u)}};try require(out.count==5,"exact five prior record files");return out}
        for c in d.cases {
            if c.index==5 && priorBytes==nil{priorBytes=try oldFiles()}
            let route=try NativeDownhillPracticeRoute(index:c.index,layout:1,direction:1)
            let upright=route != .pearl && route != .violet && route != .orchard,pure=upright && route != .canyon
            var ride=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:cfg,allowsPracticeBacking:upright,allowsPracticeFlight:upright,allowsPracticePureRoll:pure,referenceTrig:.platform)
            var pb=try NativePracticePBOwner(route:route,initial:ride.snapshot),result:NativeSoloPassReceipt?
            let checks=Dictionary(uniqueKeysWithValues:c.checks.map{($0.tick,$0)})
            for (i,command) in c.commands.enumerated(){let frame=ride.step(command);try require(frame.disposition == .advanced && frame.committedTick==i+1,"actual native route terminal \(c.index) \(c.kind) tick \(i+1) \(frame.disposition)")
                let r=try pb.observe(route:route,committed:ride.snapshot);if let r{try require(result==nil,"duplicate finish");result=r}
                if let e=checks[i+1]{let p=pb.presentation;try require(p.time==e.elapsed && p.score==e.score && p.slide.rawValue==e.slide && p.links==e.links && abs(p.multiplier-e.multiplier)<1e-12 && p.valid==e.valid,"native/original PB tick \(c.index) \(c.kind) \(i+1) actual \(p) expected \(e)");comparisons+=6}
            }
            guard let r=result else{throw Failure(description:"native no finish \(c.index) \(c.kind)")}
            try require(r.time==c.receipt.time && r.drift==c.receipt.drift && r.valid==c.receipt.valid && r.board.index==c.index && r.board.direction == .downhill && r.handling.rawValue==c.receipt.handling && r.weather.rawValue==c.receipt.forecast,"actual source finish mismatch \(c.index) \(c.kind) \(r.time)/\(r.drift) expected \(c.receipt.time)/\(c.receipt.drift)")
            try require(abs(ride.snapshot.ground.motion.s-c.finalStation)<1e-6 && ride.snapshot.history.hits==c.hits,"actual source finish position/hits")
            let save=try store.finish(r,nickname:"Driver",isCurrentLocalRun:{true});try require((c.kind=="rail" || !save.personalBests.isEmpty) && !save.filmStored,"bounded real PB persistence")
            let persisted=try store.pass(r.board);try require(persisted==save.snapshot,"disk roundtrip")
            try require(save.personalBests == (c.kind=="rail" ? [] : c.kind=="drift" ? [.drift]:[.time]),"strict independent PB improvement")
            do{_=try store.finish(r,nickname:"Driver",isCurrentLocalRun:{false});throw Failure(description:"stale write accepted")}catch let e as Failure{throw e}catch{}
            try require(try store.pass(r.board)==persisted,"stale write must not change actual stored PB")
            try require((try pb.observe(route:route,committed:ride.snapshot))==nil,"finish must not be reemitted")
            if c.index<4 && c.kind=="clean" && c.index != 3 {oldChecks.append{try store.pass(r.board)==persisted}}
            if c.index==3 && c.kind=="drift" {oldChecks.append{try store.pass(r.board)==persisted}}
            if c.index==4 || c.index==5 {for check in oldChecks{try require(try check(),"Violet PB cannot alter prior route boards")}}
            if c.index==5 {for (n,raw) in priorBytes!{try require((try Data(contentsOf:folder.appendingPathComponent("Highway.SoloRecords.v1").appendingPathComponent(n)))==raw,"old PB file bytes changed")}}
            print("ACTUAL_NATIVE_PRACTICE_PB_PASS",c.index,c.kind,c.commands.count,r.time,r.drift,"PB",save.personalBests.map(\.rawValue))
        }
        // The same actual snapshot cannot become a new run at a moving station,
        // receive a duplicate input tick, or change route/contact provenance.
        let route=NativeDownhillPracticeRoute.orchard
        var ride=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)
        var pb=try NativePracticePBOwner(route:route,initial:ride.snapshot);_=ride.step(d.cases[7].commands[0]);_=try pb.observe(route:route,committed:ride.snapshot)
        do{_=try pb.observe(route:route,committed:ride.snapshot);throw Failure(description:"duplicate accepted")}catch let e as Failure{throw e}catch{}
        try require(pb.phase == .invalid,"duplicate must close")
        do{_=try NativePracticePBOwner(route:route,initial:ride.snapshot);throw Failure(description:"moving grid armed")}catch let e as Failure{throw e}catch{}
        let fresh=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform).snapshot
        var missing=try NativePracticePBOwner(route:route,initial:fresh),h=ride.snapshot.history;h.railGap=nil
        do{_=try missing.observe(route:route,committed:.init(ground:ride.snapshot.ground,history:h,crest:ride.snapshot.crest));throw Failure(description:"missing committed gap accepted")}catch let e as Failure{throw e}catch{}
        try require(missing.phase == .invalid,"unknown contact must invalidate")
        var wrong=try NativePracticePBOwner(route:route,initial:fresh)
        do{_=try wrong.observe(route:.pearl,committed:ride.snapshot);throw Failure(description:"foreign route accepted")}catch let e as Failure{throw e}catch{}
        try require(wrong.phase == .invalid,"foreign route no PB")
        var skipped=try NativePracticePBOwner(route:route,initial:fresh);_=ride.step(d.cases[7].commands[1])
        do{_=try skipped.observe(route:route,committed:ride.snapshot);throw Failure(description:"skipped tick accepted")}catch let e as Failure{throw e}catch{}
        try require(skipped.phase == .invalid,"missing committed tick no PB")
        // Negative synthetic observation: the HUD speed hypot(v,vx) crosses
        // 10m/s, but the ORIGINAL judge reads longitudinal world v=9.9 only.
        var slow=try NativePracticePBOwner(route:route,initial:fresh)
        var q=fresh.ground;var hist=fresh.history
        for i in 1...150 {q.tick=i;q.motion.s=Double(i)*0.083;q.motion.v=9.9;q.motion.vx=3;q.motion.slip=0.37;q.motion.longitudinal=10;q.suspension.rearLoad=2500;q.force.rear.slip = -0.25;hist.ticks=i;hist.time=Double(i)/120;hist.started=true;hist.railGap=4;_=try slow.observe(route:route,committed:.init(ground:q,history:hist,crest:nil))}
        try require(hypot(q.motion.v,q.motion.vx)>10 && slow.presentation.score==0 && slow.presentation.slide == .speed,"must use original p.v not HUD speed")
        print("PRACTICE_PB_BOUNDARY_REFUSALS_PASS duplicate, midride, missing rail gap, wrong route, skipped, HUD speed, stale store")
        struct Neg:Decodable{struct Flight:Decodable{let commands:[PassAssistCommand]};let flight:Flight}
        let neg=try JSONDecoder().decode(Neg.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[3])))
        var flight=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:cfg,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform)
        var guarded=try NativePracticePBOwner(route:route,initial:flight.snapshot)
        for (i,c) in neg.flight.commands.enumerated(){let prior=flight.snapshot,r=flight.step(c);if i<320{try require(r.disposition == .advanced && r.committedTick==i+1,"flight prefix");try require((try guarded.observe(route:route,committed:flight.snapshot))==nil,"premature record") }else{try require(i==320 && r.disposition != .advanced && flight.snapshot==prior,"atomic unsupported flight");try require(guarded.presentation.valid,"prior PB remains incomplete, no record")}}
        print("ORCHARD_FLIGHT_PB_REFUSAL_PASS 320 committed no finish")
        print("PRACTICE_PB_ORIGINAL_PARITY_PASS",d.cases.count,"numeric/category checks",comparisons,"no ghost/no network")
    }
}
