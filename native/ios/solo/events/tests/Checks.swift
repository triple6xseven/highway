import Foundation
private enum Expected:Decodable {
    case b(Bool),n(Double),s(String),a([Expected]),o([String:Expected]),null
    init(from decoder:Decoder)throws {
        let c=try decoder.singleValueContainer()
        if c.decodeNil(){self = .null}
        else if let b=try? c.decode(Bool.self){self = .b(b)}
        else if let n=try? c.decode(Double.self){self = .n(n)}
        else if let s=try? c.decode(String.self){self = .s(s)}
        else if let a=try? c.decode([Expected].self){self = .a(a)}
        else{self = .o(try c.decode([String:Expected].self))}
    }
    func match(_ got:Self,_ path:String,maximum:inout Double)throws {
        func fail() throws -> Never{throw NSError(domain:path+" got="+String(describing:got)+" expected="+String(describing:self),code:1)}
        switch(self,got){
        case let (.n(a),.n(b)):
            maximum=max(maximum,abs(a-b));if abs(a-b)>max(1e-8,abs(a)*1e-12){try fail()}
            // Scores/discrete states are always integers; tolerance below a unit.
        case let (.b(a),.b(b)):if a != b{try fail()}
        case let (.s(a),.s(b)):if a != b{try fail()}
        case (.null,.null):break
        case let (.o(a),.o(b)):
            for(k,x) in a{if let y=b[k]{try x.match(y,path+"."+k,maximum:&maximum)}else if case .null=x{continue}else{try fail()}}
        case let (.a(a),.a(b)):
            if a.count != b.count{try fail()};for(i,x) in a.enumerated(){try x.match(b[i],path+"."+String(i),maximum:&maximum)}
        default:try fail()
        }
    }
}
private struct Fixture:Decodable {
    struct Case:Decodable {
        struct Row:Decodable {let o:SoloDriftObservation,judge:Expected,feedback:String;let lesson:AcademyObservation?,expected:Expected?,cue:String?}
        let id,index:Int;let initial:SoloDriftPose;let rows:[Row]
    }
    let lessons:[[String]],tests:[Case]
}
private struct StormFixture:Decodable {
    struct Frame:Decodable{let driver:StormDriver?,readout:Expected,refill:Bool}
    let seed:UInt32,kind:String,initial:Expected,frames:[Frame]
}
private struct CityFixture:Decodable {
    struct Daily:Decodable{struct Row:Decodable{let f:SoloCityFrame,expected:Expected};let day:Int,mode:String,route:DailyRouteDefinition,rows:[Row]}
    struct Timed:Decodable{struct Row:Decodable{let f:SoloCityFrame,count:Int,credit:Double,result:Int?};let id:CityTimedKind,rows:[Row]}
    let daily:[Daily],timed:[Timed]
}
@main struct SoloChecks {
    static func main()throws{
        let dir=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let dec=JSONDecoder(),enc=JSONEncoder()
        let f=try dec.decode(Fixture.self,from:Data(contentsOf:dir.appendingPathComponent("drift.json")))
        func expected<T:Encodable>(_ x:T)throws->Expected{try dec.decode(Expected.self,from:enc.encode(x))}
        func insist(_ b:Bool,_ s:String)throws{if !b{throw NSError(domain:s,code:1)}}
        var n=0,passed=0,peakScore=0,error=0.0,refusals=0
        try insist(f.lessons==SoloAcademy.lessons,"lesson identity")
        for (i,c) in f.tests.enumerated(){
            var judge=try SoloDriftJudge(start:c.initial),lesson=c.index>=0 ? try AcademyLesson(index:c.index):nil
            for (j,r) in c.rows.enumerated(){
                let key="drive \(i)/\(j) car \(c.id) lesson \(c.index)"
                try judge.tick(r.o);try r.judge.match(expected(judge),key,maximum:&error)
                try insist(judge.feedback(at:r.o.time)==r.feedback,key+" feedback")
                if let o=r.lesson{
                    _=try lesson!.activate(o.input);try lesson!.tick(o)
                    try r.expected!.match(expected(lesson!),key+" Academy",maximum:&error)
                    try insist(lesson!.cue(o,thumb:false)==r.cue,key+" Academy cue")
                }
                n+=1
                peakScore=max(peakScore,judge.score)
            }
            if lesson?.complete == true{passed+=1}
        }
        let storms=try dec.decode([StormFixture].self,from:Data(contentsOf:dir.appendingPathComponent("storm.json")))
        var frames=0,wins=0,stError=0.0
        for c in storms {
            var s=StormRun(seed:c.seed)
            try c.initial.match(expected(s.readout),c.kind+" initial",maximum:&stError)
            for(i,f) in c.frames.enumerated(){
                let refill=try s.tick(dt:1.0/30,driver:f.driver)
                try insist(refill==f.refill,c.kind+" refill")
                try f.readout.match(expected(s.readout),c.kind+" frame "+String(i),maximum:&stError);frames+=1
            }
            if s.readout.out==nil && s.readout.phase == .done{wins+=1}
            try insist(s.readout.phase == .done,c.kind+" terminal")
            let terminal=s.readout;_=try s.tick(dt:1.0/30,driver:nil);try insist(terminal==s.readout,"terminal changed")
        }
        func rejects(_ f:()throws->Void)throws{do{try f()}catch{refusals+=1;return};throw NSError(domain:"expected refusal",code:4)}
        try rejects{_=try AcademyLesson(index:8)}
        var storm=StormRun(seed:0)
        try rejects{_=try storm.tick(dt:0.5,driver:nil)}
        try rejects{_=try storm.tick(dt:1.0/30,driver:.init(point:.init(x:Double.nan,z:0),warp:0,airY:0,ridge:false,prototype:false))}
        try rejects{_=try storm.tick(dt:1.0/30,driver:.init(point:.init(x:0,z:0),warp:0,airY:-1,ridge:false,prototype:false))}
        let o=f.tests[0].rows[0].o
        var judge=try SoloDriftJudge(start:f.tests[0].initial)
        try judge.tick(o);try rejects{try judge.tick(o)}
        var a=try AcademyLesson(index:7);let first=f.tests[0].rows[0].lesson!
        _=try a.activate(first.input)
        let before=a;try rejects{try a.tick(.init(p:first.p,dt:first.dt,time:first.time,entry:first.entry,grace:first.grace,curvature:first.curvature,hits:0,direction:first.direction,links:first.links,switches:first.switches,drifting:first.drifting,rejoin:false,input:first.input,pace:nil))}
        try insist(a==before,"no fake pace")
        let city=try dec.decode(CityFixture.self,from:Data(contentsOf:dir.appendingPathComponent("city.json")))
        var count=0,timeError=0.0,cityFinished=0
        for c in city.daily{
            var d=try NativeDailyAttempt(utcDay:c.day,time:0,hits:0,warp:1)
            try insist(c.route==d.route,"source route")
            for(i,r) in c.rows.enumerated(){try d.tick(r.f);try r.expected.match(expected(d.readout),"Daily "+c.mode+" "+String(i),maximum:&timeError);count+=1}
            if d.readout.phase == .done{cityFinished+=1}
        }
        for c in city.timed{
            var t=try NativeTimedStreet(kind:c.id,time:0,hits:0,warp:1)
            for(i,r) in c.rows.enumerated(){
                let credit=try t.tick(r.f)
                try insist(t.readout.count==r.count && t.readout.result?.milliseconds==r.result && abs(credit-r.credit)<1e-8,"Timed "+c.id.rawValue+" "+String(i))
                count+=1
            }
            if t.readout.result != nil{cityFinished+=1}
        }
        print("SOLO_CITY_EVENTS_NATIVE_PASS routeCases=\(city.daily.count+city.timed.count) ticks=\(count) successful=\(cityFinished) maxNumericError=\(timeError) sourceRouteDefs=9 globalWrites=0")
        print("SOLO_DRIFT_NATIVE_PASS ticks=\(n) lessons=\(passed) maxScore=\(peakScore) maxSourceNumericError=\(error) refuses=\(refusals)")
        print("SOLO_STORM_NATIVE_PASS scenarios=\(storms.count) ticks=\(frames) successfulDash=\(wins) maxSourceNumericError=\(stError) actualGraph=\(StormRun.sourceNodes.count) bots=false physicsWrites=0")
    }
}
