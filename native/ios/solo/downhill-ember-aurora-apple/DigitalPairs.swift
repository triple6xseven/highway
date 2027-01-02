import Foundation
/// Exact frozen original Arrows pressure groups, native ghost-on/off physical twin. No production source changes.
@MainActor enum EightRouteDigitalPairs {
    enum Fault:Error{case refused(String)}
    struct Event:Decodable{let tick:Int;let playerStation,ghostStation,gap:Double}
    struct Race:Decodable{let id:String;let groups,tick,sourceTwinExactTicks,finalCommits,hits,corrected,score,bestChain,tailTicks,air:Int;let s:Double;let firstHit,firstTail:Int?;let FNV:UInt32;let visible:[Event];let seamBefore,seamAfter:Event?;let beatByCorrected,beatByRaw,finish,invalid:Bool}
    struct Route:Decodable{let name:String;let index,targetRaw,targetHits,targetCorrected:Int;let cases:[Race]}
    struct Plan:Decodable{let sourceRevision,sourceTree:String;let sourceOnly:Bool;let routes:[Route]}
    struct Result {let tape:NativeSoloAttackTape;let count:Int;let visible,seamBefore,seamAfter:Bool}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws {if try !yes(){throw Fault.refused(message)}}
    static func plan(_ directory:URL)throws->Plan{
        let p=try JSONDecoder().decode(Plan.self,from:Data(contentsOf:directory.appendingPathComponent("MANIFEST.json")))
        try require(p.sourceRevision=="2bb35b1ea71b80acae63d5effbf8e616adc08274" && p.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && p.sourceOnly && p.routes.map(\.index)==[6,7] && p.routes.flatMap(\.cases).map(\.tick)==[12320,12086,12406,12112],"source frozen dual groups")
        return p
    }
    static func target(_ plan:Route,root:URL)throws->NativeSoloAttackTape{
        let scope=try NativeSoloTougeScope(index:plan.index,direction:.downhill)
        return try NativeSoloAttackTape.decode(Data(contentsOf:root.appendingPathComponent("route\(plan.index)-attack-clean-pulse100.attack.json")),scope:scope)
    }
    static func qualify(_ tape:NativeSoloAttackTape)throws->(NativeSoloAttackReplayAudit.Qualified,NativeDownhillGhostTrace){
        var a=try NativeDownhillTrialReplay(tape:tape,captureGhost:true);while try !a.advance(maximum:128){try require(a.ghost==nil && a.qualified==nil,"partial target authority")};guard let q=a.qualified,let trace=a.ghost,trace.matches(tape) else{throw Fault.refused("verified original target")};return(q,trace)
    }
    // Real Apple GPU observer prepares existing stock/ghost renderer before binding; host-only seam explicitly reports no actual GPU.
    static func drive(route plan:Route,race:Race,tape:NativeSoloAttackTape,directory:URL,prepare:((ZxcSportTouchBinding)throws->Void)?=nil,observe:((ZxcSportTouchBinding,String,Bool)throws->Bool)?=nil)throws->Result {
        try require(race.sourceTwinExactTicks==race.tick && race.air==0 && race.finish && !race.invalid && race.corrected==race.tick+240*race.hits,"original grounded exact source twin")
        let scope=try NativeSoloTougeScope(index:plan.index,direction:.downhill),route=try NativeDownhillPracticeRoute(index:plan.index,layout:1,direction:1)
        let (target,trace)=try qualify(tape);try require(target.penalizedTicks==plan.targetCorrected && trace.rawTicks==plan.targetRaw,"exact original target replay")
        let bytes=[UInt8](try Data(contentsOf:directory.appendingPathComponent(race.id+".bin")));try require(bytes.count==race.groups*5 && bytes.allSatisfy{_ in true},"frozen digital groups")
        let b=try ZxcSportTouchBinding(practiceRoute:route,objective:.attack),control=try ZxcSportTouchBinding(practiceRoute:route,objective:.attack),pair=[b,control]
        if let prepare {try prepare(b)} else {b.setGhostRenderingAvailable(true)}
        let title=CGRect(x:56,y:8,width:214,height:46),viewport=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377),chrome=[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)],pad=NativeInputPoint(x:120,y:120)
        var handles:[NativeArrowSurfaceHandlers<GroundedFrameLease>]=[]
        for item in pair{guard let h=item.attachForHostTest()else{throw Fault.refused("actual binding attach")};handles.append(h);item.foregrounded();item.focusGained();try require(item.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"actual input layout")}
        try require(b.installAttackGhost(trace,tape:tape),"verified original ghost install")
        if let observe {try require(try !observe(b,"grid",false),"hidden target grid")}
        var leases:[GroundedFrameLease]=[],gas:[NativeTouchReceipt]=[],brake:[NativeTouchReceipt]=[],steer:[NativeTouchReceipt?]=[nil,nil],last=127
        func resume(at t:Double)throws{
            leases=[];gas=[];brake=[];steer=[nil,nil];last=127
            for (i,item) in pair.enumerated(){try require(item.resume(),"actual owner Resume");guard let e=item.frameLease else{throw Fault.refused("fresh input lease")};leases.append(e);_=item.frame(at:t,lease:e);let h=handles[i];h.newPrimary(e);guard let g=h.begin(.gas,pad,e),let br=h.begin(.brake,pad,e)else{throw Fault.refused("actual pedals")};gas.append(g);brake.append(br)}
        }
        try resume(at:0);var count=0,time=0.0,firstHit:Int?,finalCommits=0,frozen:NativeDownhillGhostPose?,tail=0,checkedEvents=0;var expected=Data();expected.reserveCapacity(race.tick*5)
        var visible=false,seamBefore=false,seamAfter=false,attempts=0
        let allEvents=Dictionary(uniqueKeysWithValues:race.visible.map{($0.tick,$0)})
        let candidateTicks=Set(race.visible.filter{$0.gap>=9 && $0.gap<=30}.prefix(8).map(\.tick)+race.visible.prefix(3).map(\.tick))
        func event(_ e:Event,_ actual:GroundedRideFrameState,_ pose:NativeDownhillGhostPose)throws{
            try require(e.tick==count && abs(actual.pose.s-e.playerStation)<1e-6 && abs(pose.station-e.ghostStation)<1e-6 && abs((pose.station-actual.pose.s)-e.gap)<2e-6,"independent original event \(race.id) \(count)");checkedEvents+=1
        }
        for group in 0..<race.groups {
            let i=group*5,g=Array(bytes[i..<(i+5)]),s=Int(g[0]);try require([0,127,254].contains(s) && g[3]==0 && g[4]==0,"actual Arrows pressure only")
            if count==6000 {
                let old=leases,cached=b.ghostSample(for:b.snapshot);for item in pair{item.pause()};let state=b.snapshot
                for (j,item) in pair.enumerated(){_=item.frame(at:time+10,lease:old[j])}
                try require(b.snapshot==state && control.snapshot==state && b.ghostSample(for:b.snapshot)==cached,"actual pause freeze")
                time+=10;try resume(at:time);try require(leases[0] != old[0] && leases[1] != old[1] && !b.installAttackGhost(trace,tape:tape),"actual stale lease and midrace target refusal")
            }
            for j in 0..<2 {
                let h=handles[j],e=leases[j];if s != last{if let r=steer[j]{h.end(r,.ended,nil,e)};steer[j]=s<127 ? h.begin(.left,pad,e):s>127 ? h.begin(.right,pad,e):nil}
                h.move(gas[j],.init(x:120,y:120+60*(Double(g[1])/255-1)),nil,e);h.move(brake[j],.init(x:120,y:120+60*(Double(g[2])/255-1)),nil,e)
            }
            last=s;time+=4.0/120;var aRows:[GroundedRideSnapshot]=[],zRows:[GroundedRideSnapshot]=[],aPoses:[GroundedRidePose]=[],zPoses:[GroundedRidePose]=[]
            let a=b.frame(at:time,lease:leases[0],onCommitted:{state,pose in aRows.append(state);aPoses.append(pose)}),z=control.frame(at:time,lease:leases[1],onCommitted:{state,pose in zRows.append(state);zPoses.append(pose)})
            try require(a==z && aRows==zRows && aPoses==zPoses && aRows.count==a.committedTicks && a.state.pose.practiceRoute==route && !a.state.pose.airborne,"ghost changed actual physical frame or callback \(race.id) \(group)")
            try require(a.committedTicks==(group==race.groups-1 ? race.finalCommits:4),"actual group tick")
            for _ in 0..<a.committedTicks{expected.append(contentsOf:g)};let before=count;count+=a.committedTicks;finalCommits=a.committedTicks
            if firstHit==nil,let hit=aRows.first(where:{$0.history.hits>0}){firstHit=hit.history.ticks}
            guard let pose=b.ghostSample(for:a.state)else{throw Fault.refused("actual verified ghost sample")}
            try require(pose==trace.sample(committedTick:count,scope:scope),"ghost raw tick")
            if count>=plan.targetRaw{if frozen==nil{frozen=trace.sample(committedTick:plan.targetRaw,scope:scope)};try require(pose==frozen,"actual post-target freeze");tail+=max(0,count-max(before,plan.targetRaw))}
            if let e=allEvents[count]{try event(e,a.state,pose);if let observe,!visible,attempts<4,candidateTicks.contains(count){attempts+=1;visible=try observe(b,"visible-\(count)",true)}}
            if let e=race.seamBefore,e.tick==count{try event(e,a.state,pose);try require(a.state.pose.s<2400 && pose.station<2400,"original pre-seam pair");if let observe{seamBefore=try observe(b,"seam-before",true)}}
            if let e=race.seamAfter,e.tick==count{try event(e,a.state,pose);try require(a.state.pose.s<2400 && pose.station>=2400,"original cross-seam pair");if let observe{seamAfter=try observe(b,"seam-after",true)}}
        }
        guard let t=b.trial,let result=t.result else{throw Fault.refused("actual terminal")}
        try require(count==race.tick && finalCommits==race.finalCommits && result.valid && result.hits==race.hits && result.correctedTicks==race.corrected && result.score==race.score && result.bestChain==race.bestChain,"actual original result \(race.id)")
        try require(abs(b.snapshot.pose.s-race.s)<1e-6 && firstHit==race.firstHit && tail==race.tailTicks && checkedEvents==race.visible.count+(race.seamBefore==nil ? 0:1)+(race.seamAfter==nil ? 0:1),"actual original terminal, tail and source landmarks")
        let final=try t.attackTape(),wire=try JSONSerialization.jsonObject(with:final.originalJSON) as! [String:Any],original=try NativeSoloAttackTape.decode(Data(contentsOf:directory.appendingPathComponent(race.id+".attack.json")),scope:scope)
        try require(Data(base64Encoded:wire["inputs"] as! String)==expected && (wire["check"] as! NSNumber).uint32Value==race.FNV,"actual consumed original pressure bytes")
        try require((try JSONSerialization.jsonObject(with:final.originalJSON) as! NSDictionary)==(try JSONSerialization.jsonObject(with:original.originalJSON) as! NSDictionary),"actual original tape wire")
        var verify=try NativeDownhillTrialReplay(tape:final);while try !verify.advance(maximum:128){};try require(verify.qualified?.penalizedTicks==race.corrected,"actual native generated tape requalification")
        if let observe{try require(visible && (seamBefore || seamAfter),"actual GPU visibility and source seam");try require(try !observe(b,"terminal",false),"terminal target hidden")}
        let old=b.snapshot;_=b.frame(at:time+1,lease:leases[0]);try require(b.snapshot==old,"old terminal lease");try b.reset();try require(b.ghostSample(for:b.snapshot)==nil,"fresh retry ghost clear");b.leave();control.leave()
        print("EIGHT_ROUTE_REAL_DIGITAL_PAIR_PASS",race.id,count,race.hits,race.corrected,tail,checkedEvents,"actualGPU",observe != nil)
        return Result(tape:final,count:count,visible:visible,seamBefore:seamBefore,seamAfter:seamAfter)
    }
}
