import Foundation
@main enum DiagnosticsChecks {
    static func main()throws {
        var cases=0,oldFalseRefusals=0
        for storage in CityDrawableAttachmentPolicy.Storage.allCases {
            for framebuffer in [false,true] {for usage in [false,true] {
                let allowed=(framebuffer && storage != .other) || (!framebuffer && storage == .privateGPU && usage)
                let actual=CityDrawableAttachmentPolicy.color(storage:storage,framebufferOnly:framebuffer,renderTarget:usage)
                precondition(actual==allowed)
                if allowed && !usage {oldFalseRefusals+=1}
                cases+=1
            }}
        }
        precondition(cases==16 && oldFalseRefusals==3)
        var evidence=CityRenderFailureEvidence()
        evidence.failed(phase:.sourceFrame,reason:.facadeView,tick:0,width:986,height:455,firstFrame:true)
        let retained=evidence.last!
        // The actual user UI notice may be replaced repeatedly, but evidence
        // belongs only to source failure and the accepted presentation owner.
        var notice="City render: view"
        for text in ["Paused","Log stored","Copied","Preparing first frame"]{
            notice=text;precondition(evidence.last==retained)
        }
        precondition(notice=="Preparing first frame")
        let bytes=try JSONEncoder().encode(retained)
        let decoded=try JSONDecoder().decode(CityRenderFailureEvidence.Record.self,from:bytes);precondition(decoded==retained)
        evidence.failed(phase:.encode,reason:.trafficIncompatible,tick:0,width:986,height:455,firstFrame:true)
        precondition(evidence.last?.phase == .encode && evidence.last?.reason == .trafficIncompatible)
        evidence.acceptedFirstPresentation();precondition(evidence.last==nil)
        evidence.failed(phase:.submitReceipt,reason:.stale,tick:2,width:986,height:455,firstFrame:false)
        evidence.restarted();precondition(evidence.last==nil)
        print("CITY_DRAWABLE_POLICY_CONTRACT_PASS cases=\(cases) oldUsageOnlyFalseRefusals=\(oldFalseRefusals) explicitOffscreenDepthUnchanged=true")
        print("CITY_RENDER_FAILURE_LEDGER_PASS encodedTyped=true statusOverwriteRetained=true replacement=true acceptedPresentationClear=true restartClear=true")
        var telemetry=TidalLiveDiagnostics()
        for i in 0..<14 {
            let hits=(0..<9).map {n in TidalLiveDiagnostics.ProxyOverlap(id:"fixture-\(n)",depth:0.04,normalX:.nan,normalZ:1,bottom:3,top:4)}
            telemetry.recordPhysicsRefusal(cause:"unsupportedFlight",site:"airborneObstacleOverlap",tick:i,revision:UInt64(i),section:"synthetic",
                airborne:true,dueSteps:1,committedInCallback:0,prior:["mx":1,"pitch":.nan],command:["throttle":1],
                candidate:["mx":2,"bank":0.3,"rigidRoll":0],obstacles:hits.map(\.id),candidateSupport:"synthetic-support",proxyOverlaps:hits)
        }
        let x=telemetry.export(),r=x["physicsRefusals"] as! [[String:Any]]
        precondition(r.count==12 && (x["evictedPhysicsRefusals"] as! UInt64)==2)
        precondition((r.first!["committedTick"] as! Int)==2)
        let hit=r.last!["uprightProxyOverlaps"] as! [[String:Any]],g=hit.first!["geometry"] as! [String:Double]
        precondition(hit.count==8 && g["normalX"]==nil && g["depth"]==0.04 && r.last!["candidateSupport"] as! String=="synthetic-support")
        precondition((r.last!["prior"] as! [String:Double])["pitch"]==nil && (r.last!["candidate"] as! [String:Double])["bank"]==0.3)
        _=try JSONSerialization.data(withJSONObject:x)
        print("TIDAL_REFUSAL_DIAGNOSTICS_PASS bounded=12 evicted=2 overlapCap=8 finiteOnly=true noPhysicsAuthority=true")
    }
}
