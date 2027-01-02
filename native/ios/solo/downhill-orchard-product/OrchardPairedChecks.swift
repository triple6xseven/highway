import Foundation
@main @MainActor enum OrchardPairedChecks {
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
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1]),fresh=URL(fileURLWithPath:CommandLine.arguments[2]),store=NativeSoloRecordStore(directory:URL(fileURLWithPath:CommandLine.arguments[3]))
        let scope=try NativeSoloTougeScope(index:5,direction:.downhill),other=try NativeSoloTougeScope(index:4,direction:.downhill)
        let tape=try NativeSoloAttackTape.decode(Data(contentsOf:root.appendingPathComponent("route5-attack-clean-pulse100.attack.json")),scope:scope)
        try failed(try NativeSoloAttackTape.decode(tape.originalJSON,scope:other))
        let oldRoot=URL(fileURLWithPath:CommandLine.arguments[4]),oldTape=try NativeSoloAttackTape.decode(Data(contentsOf:oldRoot.appendingPathComponent("route4-attack-clean.attack.json")),scope:other)
        try failed(try NativeSoloAttackTape.decode(oldTape.originalJSON,scope:scope))
        var oldReplay=try NativeDownhillTrialReplay(tape:oldTape,captureGhost:true);while try !oldReplay.advance(maximum:128){}
        guard let oldQualified=oldReplay.qualified else{throw Fault(detail:"old route replay")}
        try require(try store.saveAttack(oldQualified,incumbent:nil,isCurrent:{true}),"old verified Violet PB")
        let oldPath=URL(fileURLWithPath:CommandLine.arguments[3]).appendingPathComponent("Highway.SoloRecords.v1").appendingPathComponent(other.keyStem+"_attack.hgsr"),oldBytes=try Data(contentsOf:oldPath)

        var audit=try NativeDownhillTrialReplay(tape:tape,captureGhost:true);while try !audit.advance(maximum:128){}
        guard let q=audit.qualified else{throw Fault(detail:"incumbent verification")}
        try require(q.penalizedTicks==11191 && (try store.saveAttack(q,incumbent:nil,isCurrent:{true})),"seed qualified incumbent")
        let cases:[(String,Int,Int,Int,Int,Int,Int,Int?,Double,UInt32,Bool)]=[
            ("orchard-grouped-penalty",2855,11418,2,1,11658,51,9251,2400.091361672955,3702051025,false),
            ("orchard-grouped-corrected-pb",2754,11013,1,0,11013,0,nil,2400.1046359190855,2025655111,true)]
        for (id,groups,total,terminal,hits,corrected,score,expectedHit,station,fnv,saves) in cases {
            let bytes=[UInt8](try Data(contentsOf:fresh.appendingPathComponent(id+".bin")));try require(bytes.count==groups*5,"frozen group file")
            let generated=try drive(tape:tape,bytes:bytes,groups:groups,total:total,terminal:terminal,hits:hits,corrected:corrected,score:score,expectedHit:expectedHit,station:station,fnv:fnv)
            let original=try NativeSoloAttackTape.decode(Data(contentsOf:fresh.appendingPathComponent(id+".attack.json")),scope:scope)
            try require((try JSONSerialization.jsonObject(with:generated.originalJSON) as! NSDictionary)==(try JSONSerialization.jsonObject(with:original.originalJSON) as! NSDictionary),"actual original source tape equal")
            var verify=try NativeDownhillTrialReplay(tape:generated,captureGhost:true);while try !verify.advance(maximum:128){}
            guard let checked=verify.qualified else{throw Fault(detail:"verified generated replay")}
            try require((try store.saveAttack(checked,incumbent:q,isCurrent:{true}))==saves,"PB corrected comparison")
            try require((try Data(contentsOf:oldPath))==oldBytes,"existing Violet record bytes preserved")
            let incumbent=try store.attackCandidate(scope);try require(incumbent?.originalJSON==(saves ? generated.originalJSON:tape.originalJSON),"PB retains exact winning original bytes")
        }
        var stale=false;do{_=try store.saveAttack(q,incumbent:q,isCurrent:{true})}catch{stale=true};try require(stale,"old incumbent cannot overwrite renewed record")
        print("ORCHARD_PAIRED_PRODUCT_PASS 22431 11418 11658 11013 11013 correctedPB=true")
    }
    static func drive(tape:NativeSoloAttackTape,bytes:[UInt8],groups:Int,total:Int,terminal:Int,hits:Int,corrected:Int,score:Int,expectedHit:Int?,station:Double,fnv:UInt32)throws->NativeSoloAttackTape {
        let scope=try NativeSoloTougeScope(index:5,direction:.downhill)
        var replay=try NativeDownhillTrialReplay(tape:tape,captureGhost:true)
        while try !replay.advance(maximum:128){}
        guard let trace=replay.ghost else{throw Fault(detail:"missing checked ghost")}
        let b=try ZxcSportTouchBinding(practiceRoute:.orchard,objective:.attack),control=try ZxcSportTouchBinding(practiceRoute:.orchard,objective:.attack),pair=[b,control]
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
        var expected=Data();expected.reserveCapacity(total*5)
        for group in 0..<groups {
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
            try require(a.committedTicks==(group==groups-1 ? terminal:4),"committed ticks at group \(group): \(a.committedTicks)")
            for _ in 0..<a.committedTicks{expected.append(contentsOf:g)}
            count+=a.committedTicks;finalCommits=a.committedTicks
            if firstHit==nil,let hit=aRows.first(where:{$0.history.hits>0}){firstHit=hit.history.ticks}
            guard let pose=b.ghostSample(for:a.state)else{throw Fault(detail:"missing live qualified ghost at \(count)")}
            try require(pose==trace.sample(committedTick:count,scope:scope),"ghost sample raw tick")
            if count>=10951 && frozen==nil {frozen=trace.sample(committedTick:10951,scope:scope)}
            if count>=10951 {try require(pose==frozen,"post-target motion")}
        }
        guard let t=b.trial,let result=t.result else{throw Fault(detail:"finish")}
        try require(count==total && finalCommits==terminal && result.valid && result.hits==hits && result.correctedTicks==corrected && result.score==score && result.bestChain==score,"full actual result")
        try require(abs(b.snapshot.pose.s-station)<1e-6 && firstHit==expectedHit,"terminal position and actual hit group")
        let final=try t.attackTape(),wire2=try JSONSerialization.jsonObject(with:final.originalJSON) as! [String:Any]
        try require(Data(base64Encoded:wire2["inputs"] as! String)==expected && (wire2["check"] as! NSNumber).uint32Value==fnv,"actual consumed input bytes")
        let old=b.snapshot;_=b.frame(at:time+1,lease:leases[0]);try require(b.snapshot==old,"terminal old lease")
        try b.reset();try require(b.ghostSample(for:b.snapshot)==nil,"fresh retry clears trace")
        b.leave();control.leave()
        return final
    }
}
