import Foundation

/// The exact existing exclusive gate + actual touch binding; only the
/// non-UIKit host attachment / retirement seam is synthetic. No pose injection.
@MainActor enum VioletBundleDrive {
    struct Failure:Error,CustomStringConvertible {let description:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Failure(description:message)}}
    struct Summary:Codable {let ticks:Int;let station,maxSpeed:Double;let captured:[String]}
    static let pad=NativeInputPoint(x:120,y:120),viewport=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377),title=CGRect(x:56,y:8,width:214,height:46)
    static let chrome=[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)]
    static func clamp(_ n:Double,_ lo:Double,_ hi:Double)->Double{max(lo,min(hi,n))}
    static func run(build:NativeEditionBuild,resourceReady:Bool,prepare:(ZxcSportTouchBinding)throws->Void,capture:(String,ZxcSportTouchBinding)throws->Void,retire:()throws->Void)throws->Summary {
        try require(resourceReady,"Violet package preflight")
        let owner=NativeModeSwitchOwner(),cfg=try GroundedZxcSportLab.configuration(),choice=try NativeSoloLaunchCatalog.lookup(stableID:"downhill/4/layout1/1")
        var pub=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true,violetResourcesReady:resourceReady)
        var admitted:NativeDownhillPreparation?
        let gate=NativeSoloLaunchGate(owner:pub.ownerID,currentSnapshot:{pub.current(eligible:true,owner:owner)},admit:{request in
            let effects=pub.admit(request,eligible:true,owner:owner)
            guard effects.count==1,case .prepare(let l)=effects[0],let exact=NativeDownhillPreparation(lease:l,request:request)else{return .refused}
            admitted=exact;return .acceptedForPreparation
        })
        try require(pub.publish(eligible:true,owner:owner),"menu publication")
        guard let shown=gate.present()else{throw Failure(description:"menu absent")}
        try require(OriginalNativeMenuPolicy.admittedPasses(shown,.downhill).map(\.index)==[0,1,2,3,4],"five exact visible menu rows")
        try require(try gate.request(choice,from:shown) == .acceptedForPreparation,"actual route request")
        guard let exact=admitted else{throw Failure(description:"no actual stage lease")}
        try require(exact.route == .violet && owner.permitsPreparation(exact.lease),"one exact lease")
        let b=try ZxcSportTouchBinding(foregroundGapPolicy:.discardForegroundInterval,practiceRoute:exact.route)
        try prepare(b);try capture("grid0",b)
        guard let handlers=b.attachForHostTest()else{throw Failure(description:"actual host attachment")}
        b.foregrounded();b.focusGained();try require(b.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"actual input layout")
        try require(b.frameLease==nil && b.resume(),"explicit resume")
        try require(owner.prepared(exact.lease,result:.installed).isEmpty && owner.acceptsInteraction(exact.lease),"mode install host seam")
        guard let epoch=b.frameLease else{throw Failure(description:"no input lease")}
        handlers.newPrimary(epoch);guard let gas=handlers.begin(.gas,pad,epoch),let brake=handlers.begin(.brake,pad,epoch)else{throw Failure(description:"pedals")}
        handlers.move(brake,.init(x:120,y:60),nil,epoch);_=b.frame(at:0,lease:epoch)
        let road=try VioletPassRoute(mode:cfg.drivetrainMode),profile=PassAssistData.profiles[31]
        var last:NativeArrowControl?,hand:NativeTouchReceipt?,pulse=0.0,ticks=0,top=0.0,labels=["grid0"],thresholds=[500.0,1000,1700,2400,2500]
        for n in 1...18000 {
            let p=b.snapshot.ride.ground.motion,s=p.s,v=max(0,p.v),speed=max(9,v),c=try road.curvature(at:s+5),ahead=max(abs(c),abs(try road.curvature(at:s+15)),abs(try road.curvature(at:s+30)))
            let rate=(c*speed*speed-1.6*p.x-2.85*p.vx)/speed,angle=rate*(profile.wheelbase/speed+0.067)+0.115*(rate-p.yawRate)-0.16*p.slip,rack=profile.lock*0.86*(1-0.91*speed*speed/(135+speed*speed))
            pulse += s<87 ? 0:clamp(angle/rack,-1,1)
            let want:NativeArrowControl?;if pulse>=0.5{want = .right;pulse-=1}else if pulse<=(-0.5){want = .left;pulse+=1}else{want=nil}
            if want != last {if let hand{handlers.end(hand,.ended,nil,epoch)};hand=want.flatMap{handlers.begin($0,pad,epoch)};last=want}
            let target=min(28,sqrt(7.5/max(0.010,ahead))),t=clamp(0.12+0.4*(target-v),0,1),br=clamp(0.3*(v-target-0.5),0,0.65)
            handlers.move(gas,.init(x:120,y:60+60*t),nil,epoch);handlers.move(brake,.init(x:120,y:60+60*br),nil,epoch)
            let frame=b.frame(at:Double(n)/120,lease:epoch),pose=frame.state.pose
            try require(frame.committedTicks==1 && frame.state.phase == .driving && pose.practiceRoute == .violet && !pose.airborne,"actual input drive stopped \(n) s=\(pose.s) \(String(describing:frame.state.terminal))")
            ticks+=1;top=max(top,pose.speed)
            if n==1 || n==443{let label="tick\(n)";try capture(label,b);labels.append(label)}
            if let next=thresholds.first,pose.s>=next{let label="station\(Int(next))";try capture(label,b);labels.append(label);thresholds.removeFirst()}
            if pose.s>=2500{break}
        }
        let station=b.snapshot.pose.s;try require(station>=2500 && top>20 && thresholds.isEmpty,"actual complete touch route \(station)")
        b.pause();let paused=b.snapshot;_=b.frame(at:Double(ticks+1)/120,lease:epoch);try require(b.snapshot==paused,"paused callback refused")
        try capture("paused",b);labels.append("paused")
        try b.reset();let reset=b.snapshot;try require(reset.pose.practiceRoute == .violet && reset.ride.history.ticks==0,"actual same-route reset")
        handlers.move(gas,pad,nil,epoch);_=b.frame(at:Double(ticks+2)/120,lease:epoch);try require(b.snapshot==reset,"stale touch and frame after reset")
        b.leave();try require(b.frameLease==nil && b.snapshot.phase == .inactive,"actual owner retired")
        let effects=owner.returnToMenu(exact.lease);guard effects.count==1,case .retire(let ticket,false)=effects[0]else{throw Failure(description:"retirement effect")}
        try retire();let evidence=NativeEditionDrainEvidence(preparationSettled:true,callbacksRetired:true,inputRetired:true,submittedWorkDrained:true,ownedResourcesReleased:true)
        try require(owner.retired(ticket,result:.drained(evidence)) == [.showMenu] && owner.heldLease==nil,"exclusive lease returned")
        gate.invalidatePresentation();try require(pub.publish(eligible:true,owner:owner),"fresh Home publication")
        try require(gate.present()?.scope != shown.scope,"old Home offer not reused")
        return .init(ticks:ticks,station:station,maxSpeed:top,captured:labels)
    }
}
