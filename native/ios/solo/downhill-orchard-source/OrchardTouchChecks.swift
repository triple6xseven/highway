import Foundation
@MainActor enum OrchardTouchChecks {
    struct Fault:Error{let detail:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ what:String)throws {if try !yes(){throw Fault(detail:what)}}
    static func clamp(_ n:Double,_ lo:Double,_ hi:Double)->Double{max(lo,min(hi,n))}
    static func run(root:URL)throws {
        let scope=try NativeSoloTougeScope(index:5,direction:.downhill)
        let tape=try NativeSoloAttackTape.decode(Data(contentsOf:root.appendingPathComponent("route5-attack-clean.attack.json")),scope:scope)
        var replay=try NativeDownhillTrialReplay(tape:tape,captureGhost:true)
        while try !replay.advance(maximum:128){}
        guard let trace=replay.ghost else{throw Fault(detail:"actual Orchard checked ghost")}
        let b=try ZxcSportTouchBinding(foregroundGapPolicy:.interrupt,practiceRoute:.orchard,objective:.attack)
        let title=CGRect(x:56,y:8,width:214,height:46),viewport=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377),chrome=[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)],pad=NativeInputPoint(x:120,y:120)
        guard let handlers=b.attachForHostTest()else{throw Fault(detail:"actual host touch attachment")}
        b.foregrounded();b.focusGained();try require(b.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"actual host layout")
        b.setGhostRenderingAvailable(true) // Host-only readiness seam, actual GPU separate.
        try require(b.installAttackGhost(trace,tape:tape) && b.resume(),"actual fresh route5 ghost and owner")
        guard let epoch=b.frameLease else{throw Fault(detail:"no actual input lease")}
        handlers.newPrimary(epoch);guard let gas=handlers.begin(.gas,pad,epoch),let brake=handlers.begin(.brake,pad,epoch)else{throw Fault(detail:"actual pedal handles")}
        handlers.move(brake,.init(x:120,y:60),nil,epoch);_=b.frame(at:0,lease:epoch)
        let cfg=try GroundedZxcSportLab.configuration(objective:.attack),road=try OrchardPassRoute(mode:cfg.drivetrainMode),profile=PassAssistData.profiles[31]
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
            try require(frame.state.pose.practiceRoute == .orchard && !frame.state.pose.airborne,"actual route5 grounded input")
            if frame.state.terminal == .trialFinished {groupedFinish=frame.committedTicks<frame.scheduledTicks;break}
            try require(frame.state.phase == .driving && frame.committedTicks>0 && b.ghostSample(for:frame.state)==trace.sample(committedTick:commits,scope:scope),"actual touch ghost sequence")
        }
        guard let t=b.trial,let r=t.result else{throw Fault(detail:"actual finish")}
        try require(r.valid && r.ticks==commits && b.snapshot.pose.s>=2400 && groupedFinish && b.frameLease==nil,"actual route5 terminal")
        var checked=try NativeDownhillTrialReplay(tape:t.attackTape());while try !checked.advance(maximum:512){}
        try require(checked.qualified?.penalizedTicks==r.correctedTicks,"actual route5 touch tape rechecked")
        let frozen=b.snapshot;_=b.frame(at:Double(timeTicks+1)/120,lease:epoch);try require(b.snapshot==frozen,"stale terminal frame")
        try b.reset();try require(b.ghostSample(for:b.snapshot)==nil && b.snapshot.ride.history.ticks==0,"actual fresh route5 Retry")
        b.leave();print("ORCHARD_ACTUAL_TOUCH_PASS",r.ticks,r.hits,r.correctedTicks,r.clock,"grouped",groupedFinish)
    }
}
