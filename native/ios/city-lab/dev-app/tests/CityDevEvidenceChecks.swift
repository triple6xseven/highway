import Foundation

@main enum CityDevEvidenceChecks {
    static func main() throws {
        var e = CityDevRuntimeEvidence()
        let stage=UUID(),owner=UUID(),epoch=UUID()
        let pose=CityDevPoseEvidence(x:1,z:2,altitude:3,azimuth:0,v:0,steer:0,boost:0)
        func key(_ tick:Int)->CityDevFrameKey {
            .init(command:UUID(),stage:stage,owner:owner,epoch:epoch,tick:tick,view:UUID(),material:UUID(),presentationRequested:true)
        }
        let frames=(0..<3).map(key)
        e.beginRun()
        for k in frames {e.submitted(k);e.sample(tick:k.tick,pose:pose,running:true)}
        // An early/foreign/invalid presentation cannot manufacture a cold shown frame.
        e.presented(frames[0],at:99)
        precondition(e.first[0].presentedTime==nil)
        e.terminal(key(0),success:true)
        precondition(e.first[0].completed==nil)
        e.terminal(frames[0],success:true)
        e.presented(frames[0],at:0)
        precondition(!e.first[0].genuinelyShown)
        e.terminal(frames[1],success:true);e.presented(frames[1],at:101)
        e.terminal(frames[2],success:true);e.presented(frames[2],at:102)
        for t in 3..<100 {
            let k=key(t);e.submitted(k);e.terminal(k,success:true);e.presented(k,at:Double(100+t))
        }
        precondition(e.first.count==3 && e.submissions==100 && !e.coldPrefixShown,"Warm substitution allowed")
        e.presented(frames[0],at:100)
        precondition(e.coldPrefixShown)
        let encode=try JSONEncoder().encode(e),decoded=try JSONDecoder().decode(CityDevRuntimeEvidence.self,from:encode)
        precondition(decoded.first==e.first && decoded.process==e.process && decoded.processID==e.processID)
        e.beginRun()
        precondition(e.first.isEmpty && e.latestShownTick==nil && e.submissions==0)
        let a=key(0);e.submitted(a);e.sample(tick:0,pose:pose,running:true);e.terminal(a,success:false);e.presented(a,at:1000)
        precondition(!e.first[0].genuinelyShown)
        let motion=CityDevPoseEvidence(x:2,z:3,altitude:3,azimuth:0,v:0.2,steer:0.1,boost:0.3)
        e.sample(tick:2,pose:motion,running:true)
        precondition(e.firstBoostTick==2 && e.firstSteerTick==2)
        e.clearFrames();precondition(e.firstBoostTick==nil && e.firstSteerTick==nil)
        print("CITY_DEV_OBSERVATION_HOST_PASS bounded cold ordinal prefix; rejects early/foreign/zero-time/failure/warm substitution; decode exact; synthetic model only")
    }
}
