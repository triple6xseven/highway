import Foundation
@MainActor enum PracticeEightChecks {
    enum Fault:Error{case refused(String)}
    struct OriginalReceipt:Decodable{let index,direction,time,drift:Int;let valid:Bool;let handling,car,forecast:String}
    struct Expected:Decodable{let tick,elapsed,score,slide,links:Int;let multiplier:Double;let valid:Bool}
    struct Case:Decodable{let index:Int;let kind:String;let commands:[PassAssistCommand];let checks:[Expected];let receipt:OriginalReceipt;let finalStation:Double;let hits:Int}
    struct Change:Decodable{let index:Int;let kind:String;let changed:[String];let bestTime,bestDrift:Int?}
    struct Oracle:Decodable{let cases:[Case],sourceRevision,sourceTree:String;let changes:[Change]?}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Fault.refused(message)}}
    static func main()throws {
        let dec=JSONDecoder(),args=CommandLine.arguments
        let old=try dec.decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[1]))),new=try dec.decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[2])))
        try require(old.sourceRevision==new.sourceRevision && old.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && old.sourceTree==new.sourceTree && old.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && old.cases.count==10 && new.cases.count==6 && new.changes?.count==6,"frozen original fixture identity")
        let cfg=try GroundedZxcSportLab.configuration(),folder=URL(fileURLWithPath:args[3]),store=NativeSoloRecordStore(directory:folder),recordRoot=folder.appendingPathComponent("Highway.SoloRecords.v1")
        func bytes()throws->[String:Data]{try Dictionary(uniqueKeysWithValues:FileManager.default.contentsOfDirectory(at:recordRoot,includingPropertiesForKeys:nil).filter{$0.pathExtension=="hgsr"}.map{($0.lastPathComponent,try Data(contentsOf:$0))})}
        var prior:[String:Data]=[:],firstNew:[String:Data]=[:],comparisons=0,ticks=0
        for (k,c) in (old.cases+new.cases).enumerated(){
            if k==10{prior=try bytes();try require(prior.count==6,"six old route practice records")}
            if k==13{firstNew=try bytes();try require(firstNew.count==7,"Ember prior practice record retained")}
            let route=try NativeDownhillPracticeRoute(index:c.index,layout:1,direction:1),upright=c.index<=2,pure=upright && c.index != 0
            var ride=try NativeGroundedPracticeRide(route,vehicleID:31,configuration:cfg,allowsPracticeBacking:upright,allowsPracticeFlight:upright,allowsPracticePureRoll:pure,referenceTrig:.platform)
            var pb=try NativePracticePBOwner(route:route,initial:ride.snapshot),result:NativeSoloPassReceipt?
            let checks=Dictionary(uniqueKeysWithValues:c.checks.map{($0.tick,$0)})
            for (i,command) in c.commands.enumerated(){let frame=ride.step(command);try require(frame.disposition == .advanced && frame.committedTick==i+1,"actual native route terminal \(c.index) \(c.kind) tick \(i+1) \(frame.disposition)")
                let r=try pb.observe(route:route,committed:ride.snapshot);if let r{try require(result==nil,"duplicate finish");result=r}
                if let e=checks[i+1]{let p=pb.presentation;try require(p.time==e.elapsed && p.score==e.score && p.slide.rawValue==e.slide && p.links==e.links && abs(p.multiplier-e.multiplier)<1e-12 && p.valid==e.valid,"native/original PB tick \(c.index) \(c.kind) \(i+1) actual \(p) expected \(e)");comparisons+=6}
            }
            guard let r=result else{throw Fault.refused("native no finish \(c.index) \(c.kind)")}
            try require(r.time==c.receipt.time && r.drift==c.receipt.drift && r.valid==c.receipt.valid && r.board.index==c.index && r.board.direction == .downhill && r.handling.rawValue==c.receipt.handling && r.weather.rawValue==c.receipt.forecast,"actual source finish mismatch \(c.index) \(c.kind) \(r.time)/\(r.drift)")
            try require(abs(ride.snapshot.ground.motion.s-c.finalStation)<1e-6 && ride.snapshot.history.hits==c.hits,"actual source finish position/hits")
            let save=try store.finish(r,nickname:"Driver",isCurrentLocalRun:{true}),persisted=try store.pass(r.board)
            let expected=k<10 ? (c.kind=="rail" ? [] : c.kind=="drift" ? ["drift"]:["time"]):new.changes![k-10].changed
            try require(save.personalBests.map(\.rawValue)==expected && !save.filmStored && persisted==save.snapshot,"source PB categories and actual disk roundtrip")
            if k>=10{let ch=new.changes![k-10];try require(ch.index==c.index && ch.kind==c.kind,"source category identity");for (name,value) in prior{try require(try Data(contentsOf:recordRoot.appendingPathComponent(name))==value,"old six record bytes changed")}}
            if k>=13{for (name,value) in firstNew{try require(try Data(contentsOf:recordRoot.appendingPathComponent(name))==value,"Ember record changed by Aurora")}}
            var stale=false;do{_=try store.finish(r,nickname:"Driver",isCurrentLocalRun:{false})}catch{stale=true};try require(stale && (try store.pass(r.board))==persisted && (try pb.observe(route:route,committed:ride.snapshot))==nil,"stale/duplicate PB refusal")
            ticks+=c.commands.count;print("EIGHT_ROUTE_PRACTICE_PB_PASS",c.index,c.kind,c.commands.count,r.time,r.drift,"PB",save.personalBests.map(\.rawValue))
        }
        try require(try bytes().count==8,"eight independent practice boards");print("EIGHT_ROUTE_ACTUAL_PRACTICE_PB_PASS",old.cases.count,new.cases.count,ticks,"numeric/category checks",comparisons,"six prior and Ember record bytes unchanged")
    }
}
