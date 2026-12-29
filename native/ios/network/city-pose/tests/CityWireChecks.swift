import Foundation
private struct Oracle:Decodable {
    struct Case:Decodable{let p:NativeCityWirePose,parked:Bool,words:[Int64],decoded:NativeCityWirePose}
    struct Row:Decodable{let packet:String?,now,dt:Double,pose:NativeCityWirePose,s,gap,fx:Double}
    struct Probe:Decodable{let kind:String,seat:Int?,t,clock:Double?,now,peer,motion,delay:Double;let quiet:Int}
    let cases:[Case],received:[Row],probes:[Probe],local:NativeCityWirePose
}
@main struct CityWireChecks {
    static func main()throws{
        let o=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        var errors=0.0,values=0
        func close(_ a:Double,_ b:Double){errors=max(errors,abs(a-b));precondition(abs(a-b)<max(1e-10,abs(b)*1e-11));values+=1}
        for c in o.cases {
            precondition(c.p.encode(parked:c.parked)==c.words && NativeCityWirePose.decode(c.words)==c.decoded)
        }
        var remote=NativeCityRemoteSeat(seat:1)
        for r in o.received {
            if let text=r.packet{
                let p=try NativeCityPosePacket.decode(text,rideID:567890,host:true,from:1,roster:[1])
                precondition(remote.receive(p,now:r.now,motionRTTms:91))
                precondition(!remote.receive(p,now:r.now,motionRTTms:91))
            }
            precondition(remote.step(dt:r.dt,now:r.now,local:o.local))
            for (a,b) in zip(remote.pose.fields,r.pose.fields){close(a,b)}
            close(remote.pose.tumbleRoll,r.pose.tumbleRoll);close(remote.pose.tumblePitch,r.pose.tumblePitch)
            close(remote.distanceTravelled,r.s);close(remote.gap!,r.gap);close(remote.recoveryFX(now:r.now),r.fx)
            precondition(remote.pose.adrenaline==r.pose.adrenaline)
        }
        var probes=NativeRoomProbes()
        for p in o.probes {
            switch p.kind {
            case "foreground":probes.foreground(now:p.now)
            case "issue":probes.issue(p.t!)
            case "reply":probes.reply(seat:p.seat!,t:p.t!,clock:p.clock!,now:p.now)
            case "drop":probes.drop(p.seat!)
            case "heard":probes.heard(seat:p.seat!,now:p.now)
            default:fatalError("unknown fixture")
            }
            close(probes.peerRTT(seat:p.seat ?? 0,host:true,now:p.now),p.peer)
            close(probes.motionRTT(seat:p.seat ?? 0,host:true,now:p.now),p.motion)
            close(probes.startDelay(at:p.now+1900,now:p.now),p.delay)
            precondition(probes.quiet(seats:[1,2,3],now:p.now)==p.quiet)
        }
        let good=o.received[0].packet!
        for bad in [good.replacingOccurrences(of:"cg4-a41",with:"cg4-a40"),good.replacingOccurrences(of:"567890",with:"1"),
                    good.replacingOccurrences(of:"\"seq\":1",with:"\"seq\":true"),String(repeating:"[",count:1000)]{
            do{_=try NativeCityPosePacket.decode(bad,rideID:567890,host:true,from:1,roster:[1]);fatalError("bad packet")}
            catch NativeCityPoseFailure.foreign{}catch NativeCityPoseFailure.malformed{}
        }
        do{_=try NativeCityPosePacket.decode(good,rideID:567890,host:false,from:1,roster:[0]);fatalError("foreign transport")}catch NativeCityPoseFailure.foreign{}
        let words=NativeCityWirePose().encode()!;precondition(NativeCityWirePose.decode(words+[1,999])==nil)
        print("NATIVE_CITY_NETWORK_PASS codec=\(o.cases.count) motion=\(o.received.count) rttOps=\(o.probes.count) numericValues=\(values) maxError=\(errors) liveServer=false")
    }
}
