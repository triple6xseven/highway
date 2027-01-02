import Foundation

@MainActor enum TrialTouchChecks {
    enum Fault:Error{case failed(String)}
    static func require(_ yes:@autoclosure ()throws->Bool,_ msg:String)throws{if try !yes(){throw Fault.failed(msg)}}
    static func clamp(_ n:Double,_ lo:Double,_ hi:Double)->Double{max(lo,min(hi,n))}
    static func run()throws {
        let rev="36f770f121ae965b79af23f076882e91cd5ef241",build=NativeEditionBuild(version:"0.1.36",build:"67",canyonSource:rev,citySource:rev)!
        let owner=NativeModeSwitchOwner();var pub=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true,violetResourcesReady:true),exact:NativeDownhillPreparation?
        let gate=NativeSoloLaunchGate(owner:pub.ownerID,currentSnapshot:{pub.current(eligible:true,owner:owner)},admit:{request in
            let effects=pub.admit(request,eligible:true,owner:owner)
            guard effects.count==1,case .prepare(let l)=effects[0],let p=NativeDownhillPreparation(lease:l,request:request)else{return .refused};exact=p;return .acceptedForPreparation
        })
        try require(pub.publish(eligible:true,owner:owner),"real publication")
        let shown=gate.present()!
        for i in 0..<5{let p=try NativeSoloPassChoice(index:i,layout:1,direction:1),back=try NativeSoloPassChoice(index:i,layout:1,direction:-1);for o in NativeSoloObjective.allCases{try require(shown.offers[.mountainTrials(p,o)] == .restrictedMountainTrial && shown.offers[.mountainTrials(back,o)]==nil,"exact current trial routes")}}
        let missing=NativeModeSwitchOwner();var noViolet=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true)
        try require(noViolet.publish(eligible:true,owner:missing),"missing bundle owner")
        let p=try NativeSoloPassChoice(index:4,layout:1,direction:1),choice=NativeSoloChoice.mountainTrials(p,.attack)
        try require(noViolet.current(eligible:true,owner:missing)?.offers[choice]==nil,"no missing resource grant")
        try require(try gate.request(choice,from:shown) == .acceptedForPreparation && exact?.route == .violet && exact?.objective == .attack,"actual objective carried into existing exclusive owner")
        let ex=exact!,b=try ZxcSportTouchBinding(foregroundGapPolicy:.interrupt,practiceRoute:ex.route,objective:ex.objective)
        let pad=NativeInputPoint(x:120,y:120),title=CGRect(x:56,y:8,width:214,height:46),viewport=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377),chrome=[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)]
        guard let handlers=b.attachForHostTest()else{throw Fault.failed("touch attachment")};b.foregrounded();b.focusGained();try require(b.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"real host layout certificate")
        try require(b.frameLease==nil && b.resume(),"explicit resume")
        try require(owner.prepared(ex.lease,result:.installed).isEmpty && owner.acceptsInteraction(ex.lease),"actual installed lease seam")
        guard let epoch=b.frameLease else{throw Fault.failed("missing input epoch")};handlers.newPrimary(epoch)
        guard let gas=handlers.begin(.gas,pad,epoch),let brake=handlers.begin(.brake,pad,epoch)else{throw Fault.failed("pedals")}
        handlers.move(brake,.init(x:120,y:60),nil,epoch);_=b.frame(at:0,lease:epoch)
        let cfg=try GroundedZxcSportLab.configuration(objective:.attack),road=try VioletPassRoute(mode:cfg.drivetrainMode),profile=PassAssistData.profiles[31]
        var last:NativeArrowControl?,hand:NativeTouchReceipt?,pulse=0.0,timeTicks=0,commits=0,groupedFinish=false
        while timeTicks<18000 {
            let p=b.snapshot.ride.ground.motion,s=p.s,v=max(0,p.v),speed=max(9,v),c=try road.curvature(at:s+5),ahead=max(abs(c),abs(try road.curvature(at:s+15)),abs(try road.curvature(at:s+30)))
            let rate=(c*speed*speed-1.6*p.x-2.85*p.vx)/speed,angle=rate*(profile.wheelbase/speed+0.067)+0.115*(rate-p.yawRate)-0.16*p.slip,rack=profile.lock*0.86*(1-0.91*speed*speed/(135+speed*speed))
            pulse += s<87 ? 0:clamp(angle/rack,-1,1)
            let want:NativeArrowControl?;if pulse>=0.5{want = .right;pulse-=1}else if pulse<=(-0.5){want = .left;pulse+=1}else{want=nil}
            if want != last {if let hand{handlers.end(hand,.ended,nil,epoch)};hand=want.flatMap{handlers.begin($0,pad,epoch)};last=want}
            let target=min(28,sqrt(7.5/max(0.010,ahead))),t=clamp(0.12+0.4*(target-v),0,1),br=clamp(0.3*(v-target-0.5),0,0.65)
            handlers.move(gas,.init(x:120,y:60+60*t),nil,epoch);handlers.move(brake,.init(x:120,y:60+60*br),nil,epoch)
            timeTicks += s>2398 ? 20:1
            let frame=b.frame(at:Double(timeTicks)/120,lease:epoch);commits+=frame.committedTicks
            if frame.state.terminal == .trialFinished {groupedFinish=frame.committedTicks<frame.scheduledTicks;break}
            try require(frame.state.phase == .driving && frame.committedTicks>0,"actual touch run refused at \(commits) station \(s) \(String(describing:frame.state.terminal))")
        }
        guard let trial=b.trial,let result=trial.result else{throw Fault.failed("no actual trial finish")}
        try require(result.valid && result.ticks==commits && b.snapshot.pose.s>=2400 && groupedFinish && b.frameLease==nil && !b.resume(),"stop allocated batch at committed finish")
        var replay=try NativeDownhillTrialReplay(tape:trial.attackTape());while try !replay.advance(maximum:512){}
        try require(replay.qualified?.penalizedTicks==result.correctedTicks,"real touch attack tape replays")
        let frozen=b.snapshot;_=b.frame(at:Double(timeTicks+1)/120,lease:epoch);try require(b.snapshot==frozen,"stale frame after finish")
        try b.reset();let restart=b.snapshot;try require(restart.ride.history.ticks==0 && restart.pose.s==0 && b.trial?.result==nil,"fresh retry grid")
        handlers.move(gas,pad,nil,epoch);_=b.frame(at:Double(timeTicks+2)/120,lease:epoch);try require(b.snapshot==restart,"stale touch after retry")
        b.leave();try require(b.snapshot.phase == .inactive,"owner retirement")
        print("ACTUAL_TRIAL_TOUCH_FINISH",result.ticks,result.hits,result.clock,"groupedFinish",groupedFinish,"all10 choices tested")
    }
}
