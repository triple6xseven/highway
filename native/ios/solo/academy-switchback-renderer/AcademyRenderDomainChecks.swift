import Foundation
@main struct AcademyRenderDomainChecks {
    struct Fail:Error,CustomStringConvertible {let description:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ reason:String)throws{if try !yes(){throw Fail(description:reason)}}
    struct Oracle:Decodable {
        struct Run:Decodable {
            struct Sample:Decodable {
                struct Pace:Decodable {let tick:Int;let station,lateral,speed,yaw:Double;let location:[Double];let visible:Bool;let coverage:Double}
                let tick:Int;let station,carX,carYaw,time:Double;let pace:Pace?;let roadEvery7:[Float];let sea,magic:Double;let district:Int;let distanceM,run,lapPosition,dustStation,nitro:Double;let reverse:Bool
            }
            let name:String,lesson:Int,samples:[Sample]
        }
        let sourceRevision,sourceTree:String,runs:[Run]
    }
    struct Fixture:Decodable{struct Step:Decodable{let command:PassAssistCommand};let rows:[Step],lesson:Int}
    static func main()throws {
        let base=URL(fileURLWithPath:CommandLine.arguments[1]),oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2])))
        var physics=0,frames=0,paceFrames=0,roadFields=0,refusals=0,visiblePace=0,maximum=0.0,metalPoolCoverage=Set<String>()
        func fail(_ action:()throws->Void)throws{do{try action();throw Fail(description:"accepted invalid request")}catch let e as NativeAcademyRenderDomain.Failure{_ = e;refusals+=1}}
        for r in oracle.runs {
            let input=try JSONDecoder().decode(Fixture.self,from:Data(contentsOf:base.appendingPathComponent(r.name+".json")))
            try require(input.lesson==r.lesson,"fixture identity")
            let owner=UUID(),domain=try NativeAcademyRenderDomain(generation:owner,lesson:r.lesson,seed:668,start:SoloHighwayDistrict(rawValue:r.lesson%3)!)
            var session=try NativeAcademySession(index:r.lesson),serial:UInt64=0
            let samples=Dictionary(uniqueKeysWithValues:r.samples.map{($0.tick,$0)})
            let metalDomains=try SoloHighwayDistrict.allCases.map{try NativeAcademyRenderDomain(generation:UUID(),lesson:r.lesson,seed:668,start:$0)}
            let metalTicks:Set<Int>=[0,1909,3464,4776,6280,8354,9317,12131,12428]
            for i in 0...input.rows.count {
                if i>0{try require(try session.step(input.rows[i-1].command) != nil,"actual physical tick");physics+=1}
                if r.name=="lesson6-success" && metalTicks.contains(i){for d in metalDomains{
                    let v=NativeAcademyRenderDomain.Presentation(clock:Double(i)/120,dream:Double(i)/120,flow:0,detail:2.4,factor:0.69,aspect:2,reverse:false,eco:false,reduced:true,paused:i==0)
                    try d.withFrame(generation:d.generation,serial:UInt64(i)+1,session:session,presentation:v){p in
                        metalPoolCoverage.formUnion(p.batches.filter{!$0.value.isEmpty}.keys)
                        if p.motes>0{metalPoolCoverage.insert("coast.motes")};if p.wraithDust>0{metalPoolCoverage.insert("wraith.dust")}
                    }
                }}
                guard let f=samples[i]else{continue};serial+=1
                let clock=Double(i)/120,settings=NativeAcademyRenderDomain.Presentation(clock:clock,dream:clock,flow:0,detail:1,factor:0.69,aspect:2,reverse:f.reverse,eco:false,reduced:true,paused:i==0)
                let before=session.player.snapshot,paceBefore=session.pace?.snapshot
                let packet=try domain.withFrame(generation:owner,serial:serial,session:session,presentation:settings){p in
                    try domain.validateForEncoding(p)
                    try require(p.tick==i && p.player.vehicleID==31 && p.player.tick==i && p.lesson==r.lesson,"committed source identity")
                    try require(abs(p.player.station-f.station)<1e-7 && abs(p.player.lateral-f.carX)<1e-7 && abs(p.player.yaw-f.carYaw)<1e-7 && abs(p.time-f.time)<1e-7,"actual source physical projection")
                    try require(p.player.location==SIMD3(p.player.lateral,0,0),"local player origin")
                    try require(abs(p.distanceM-f.distanceM)<1e-7 && abs(p.run-f.run)<1e-7 && abs(p.lapPosition-f.lapPosition)<1e-7 && abs(p.dustStation-f.dustStation)<1e-7 && abs(p.nitro-f.nitro)<1e-7,"source texture/lap coordinate")
                    try require(p.atmosphere.district.rawValue==f.district && abs(p.atmosphere.sea-f.sea)<1e-7 && abs(p.atmosphere.magic-f.magic)<1e-7,"source atmosphere")
                    try require(p.frozen==(i==0 || session.completed || session.failed),"frozen actual phase")
                    let fields=stride(from:0,to:p.road.count,by:7).map{p.road[$0]};try require(fields.count==f.roadEvery7.count,"road sample length")
                    for(a,b)in zip(fields,f.roadEvery7){let e=abs(Double(a)-Double(b));maximum=max(maximum,e);try require(e<3e-5,"source road projection from actual physical tick \(r.name):\(i):\(e)");roadFields+=1}
                    try require(p.batches.allSatisfy{NativeAcademyRenderDomain.activeInstances.contains($0.key)||$0.value.isEmpty},"inactive Arcade pool")
                    if let q=f.pace {guard let n=p.pace else{throw Fail(description:"missing actual Kaido pace")};try require(n.vehicleID==1&&n.tick==q.tick&&n.visible==q.visible,"pace tick/display admission");try require(abs(n.station-q.station)<1e-7&&abs(n.lateral-q.lateral)<1e-7&&abs(n.speed-q.speed)<1e-7&&abs(n.yaw-q.yaw)<2e-6&&abs(n.coverage-q.coverage)<1e-7,"actual Pace source pose/chord");for j in 0..<3{try require(abs(n.location[j]-q.location[j])<2e-6,"actual Pace source road-space position")};paceFrames+=1;if n.visible{visiblePace+=1}}else{try require(p.pace==nil,"invented Pace")}
                    if i==0{try fail{_=try domain.withFrame(generation:owner,serial:serial+1,session:session,presentation:settings){_ in ()}}}
                    return p
                }
                try fail{try domain.validateForEncoding(packet)}
                try require(session.player.snapshot==before && session.pace?.snapshot==paceBefore,"render no physical mutation")
                if i==0{try fail{_=try domain.withFrame(generation:UUID(),serial:serial+1,session:session,presentation:settings){_ in ()}};try fail{_=try domain.withFrame(generation:owner,serial:serial,session:session,presentation:settings){_ in ()}}}
                frames+=1
            }
            domain.retire()
            let f=NativeAcademyRenderDomain.Presentation(clock:1000,dream:1000,flow:0,detail:1,factor:0.69,aspect:2,reverse:false,eco:false,reduced:true,paused:true)
            try fail{_=try domain.withFrame(generation:owner,serial:serial+1,session:session,presentation:f){_ in ()}}
        }
        try require(metalPoolCoverage==NativeAcademyRenderDomain.activeInstances.union(["coast.motes","wraith.dust"]),"Apple fixture missing source pools \(NativeAcademyRenderDomain.activeInstances.subtracting(metalPoolCoverage))")
        print("ACADEMY_ACTUAL_METAL_WITNESS_INPUT_COVERAGE",metalPoolCoverage.count,"pools, portable only")
        try require(physics==13525 && frames==305 && paceFrames==269 && visiblePace>0,"oracle coverage \(physics) \(frames) \(paceFrames) \(visiblePace)")
        print("ACADEMY_ACTUAL_COMMITTED_VISUAL_DOMAIN_PASS physics=\(physics) sampledFrames=\(frames) actualPace=\(paceFrames) visiblePace=\(visiblePace) roadFields=\(roadFields) maxRoadResidual=\(maximum) negativeScopedRefusals=\(refusals) actualIntegratedStage=false metal=false")
    }
}
