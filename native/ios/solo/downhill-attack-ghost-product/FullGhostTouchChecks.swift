import Foundation
@main @MainActor enum FullGhostTouchChecks {
    struct Fault:Error{let detail:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws {if try !yes(){throw Fault(detail:what)} }
    static func failed(_ tape:NativeSoloAttackTape)throws{
        var v=try NativeDownhillTrialReplay(tape:tape,captureGhost:true)
        var rejected=false
        do{while try !v.advance(maximum:128){try require(v.ghost==nil && v.qualified==nil,"partial authority")}}catch{rejected=true}
        try require(rejected && v.ghost==nil && v.qualified==nil,"tainted tape accepted")
        var again=false;do{_=try v.advance(maximum:1)}catch{again=true}
        try require(again && v.ghost==nil && v.qualified==nil,"failed verifier resurrected")
    }
    static func main()throws{
        let root=URL(fileURLWithPath:CommandLine.arguments[1]),bytes=[UInt8](try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2])))
        try require(bytes.count==3207*5,"frozen source group count")
        let scope=try NativeSoloTougeScope(index:4,direction:.downhill),other=try NativeSoloTougeScope(index:3,direction:.downhill)
        let tape=try NativeSoloAttackTape.decode(Data(contentsOf:root.appendingPathComponent("route4-attack-clean-pulse65.attack.json")),scope:scope)
        // Format-valid legacy route mismatch and two genuine damage controls.
        try failed(try NativeSoloAttackTape.decode(Data(contentsOf:root.appendingPathComponent("route3-attack-clean.attack.json")),scope:scope))
        try failed(try NativeSoloAttackTape.decode(Data(contentsOf:root.appendingPathComponent("route4-attack-clean.attack.json")),scope:other))
        var wire=try JSONSerialization.jsonObject(with:tape.originalJSON) as! [String:Any]
        wire["hits"]=tape.hits+1
        try failed(try NativeSoloAttackTape.decode(JSONSerialization.data(withJSONObject:wire),scope:scope))
        let neutral=Data(Array(repeating:[UInt8(127),0,0,0,0],count:tape.ticks).flatMap{$0})
        wire["hits"]=0;wire["inputs"]=neutral.base64EncodedString();wire["check"]=neutral.reduce(UInt32(2166136261)){($0^UInt32($1)) &* 16777619}
        try failed(try NativeSoloAttackTape.decode(JSONSerialization.data(withJSONObject:wire),scope:scope))
        var replay=try NativeDownhillTrialReplay(tape:tape,captureGhost:true)
        while try !replay.advance(maximum:128){}
        guard let trace=replay.ghost else{throw Fault(detail:"missing checked ghost")}
        let b=try ZxcSportTouchBinding(practiceRoute:.violet,objective:.attack),control=try ZxcSportTouchBinding(practiceRoute:.violet,objective:.attack),pair=[b,control]
        let title=CGRect(x:56,y:8,width:214,height:46),viewport=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377),chrome=[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)],pad=NativeInputPoint(x:120,y:120)
        var handles:[NativeArrowSurfaceHandlers<GroundedFrameLease>]=[]
        for item in pair{guard let h=item.attachForHostTest()else{throw Fault(detail:"attach")};handles.append(h);item.foregrounded();item.focusGained();try require(item.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"actual host layout")}
        b.setGhostRenderingAvailable(true)
        try require(b.installAttackGhost(trace,tape:tape),"actual verified trace install")
        var leases:[GroundedFrameLease]=[],gas:[NativeTouchReceipt]=[],brake:[NativeTouchReceipt]=[],steer:[NativeTouchReceipt?]=[nil,nil],last:Int=127
        func resume(at t:Double)throws{
            leases=[];gas=[];brake=[];steer=[nil,nil];last=127
            for (i,item) in pair.enumerated(){
                try require(item.resume(),"actual resume")
                guard let e=item.frameLease else{throw Fault(detail:"input lease")};leases.append(e)
                _=item.frame(at:t,lease:e)
                let h=handles[i];h.newPrimary(e)
                guard let g=h.begin(.gas,pad,e),let br=h.begin(.brake,pad,e)else{throw Fault(detail:"pedals")}
                gas.append(g);brake.append(br)
            }
        }
        try resume(at:0)
        var count=0,time=0.0,firstHit:Int?,finalCommits=0,frozen:NativeDownhillGhostPose?
        var expected=Data();expected.reserveCapacity(12827*5)
        for group in 0..<3207 {
            let i=group*5,g=Array(bytes[i..<(i+5)]),s=Int(g[0])
            if count==6000 {
                let oldLeases=leases;let cached=b.ghostSample(for:b.snapshot)
                for item in pair{item.pause()};let old=b.snapshot
                for (j,item) in pair.enumerated(){_=item.frame(at:time+10,lease:oldLeases[j])}
                try require(b.snapshot==old && b.snapshot==control.snapshot && b.ghostSample(for:b.snapshot)==cached,"pause moved ghost or ride")
                time+=10;try resume(at:time)
                try require(leases[0] != oldLeases[0] && leases[1] != oldLeases[1],"resume stale lease")
                try require(!b.installAttackGhost(trace,tape:tape) && b.ghostSample(for:b.snapshot)==cached,"midrace reinstallation")
            }
            for j in 0..<2 {
                let h=handles[j],e=leases[j]
                if s != last {
                    if let rd=steer[j]{h.end(rd,.ended,nil,e)}
                    steer[j]=s<127 ? h.begin(.left,pad,e):s>127 ? h.begin(.right,pad,e):nil
                }
                h.move(gas[j],.init(x:120,y:120+60*(Double(g[1])/255-1)),nil,e)
                h.move(brake[j],.init(x:120,y:120+60*(Double(g[2])/255-1)),nil,e)
            }
            last=s;time+=4.0/120
            var aRows:[GroundedRideSnapshot]=[],zRows:[GroundedRideSnapshot]=[],aPoses:[GroundedRidePose]=[],zPoses:[GroundedRidePose]=[]
            let a=b.frame(at:time,lease:leases[0],onCommitted:{state,pose in aRows.append(state);aPoses.append(pose)})
            let z=control.frame(at:time,lease:leases[1],onCommitted:{state,pose in zRows.append(state);zPoses.append(pose)})
            try require(a==z && aRows==zRows && aPoses==zPoses && aRows.count==a.committedTicks,"ghost changed physical frame or committed callback at \(group)")
            try require(a.committedTicks==(group==3206 ? 3:4),"committed ticks at group \(group): \(a.committedTicks)")
            for _ in 0..<a.committedTicks{expected.append(contentsOf:g)}
            count+=a.committedTicks;finalCommits=a.committedTicks
            if firstHit==nil,let hit=aRows.first(where:{$0.history.hits>0}){firstHit=hit.history.ticks}
            guard let pose=b.ghostSample(for:a.state)else{throw Fault(detail:"missing live qualified ghost at \(count)")}
            try require(pose==trace.sample(committedTick:count,scope:scope),"ghost sample raw tick")
            if count==12444 {frozen=pose}
            if count>12444 {try require(pose==frozen,"post-target motion")}
        }
        guard let t=b.trial,let result=t.result else{throw Fault(detail:"finish")}
        try require(count==12827 && finalCommits==3 && result.valid && result.hits==1 && result.correctedTicks==13067 && result.score==2 && result.bestChain==2,"full actual result")
        try require(abs(b.snapshot.pose.s-2400.154882302375)<1e-6 && firstHit==10453,"terminal position and actual hit group")
        let final=try t.attackTape(),wire2=try JSONSerialization.jsonObject(with:final.originalJSON) as! [String:Any]
        try require(Data(base64Encoded:wire2["inputs"] as! String)==expected && (wire2["check"] as! NSNumber).uint32Value==3138247696,"actual consumed input bytes")
        let old=b.snapshot;_=b.frame(at:time+1,lease:leases[0]);try require(b.snapshot==old,"terminal old lease")
        try b.reset();try require(b.ghostSample(for:b.snapshot)==nil,"fresh retry clears trace")
        b.leave();control.leave()
        print("BUILD68_FULL_GHOST_TOUCH_PASS 12827 1 13067 383 3 four native negative replays")
    }
}
