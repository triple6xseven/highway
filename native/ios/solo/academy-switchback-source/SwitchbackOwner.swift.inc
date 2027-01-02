#if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
/// Exact existing modern Drift/Academy physical session. The source Switchback
/// leaves `course` nil, flat slope/vertical, and uses the legacy extent rail.
/// No mountain identity, replacement tyre solver, UI callback or save grant.
struct NativeSwitchbackRailOutcome: Equatable {let touched,newHit:Bool;let extent:Double}
extension GroundedPassSession {
    fileprivate mutating func resolveSwitchbackRail(history:inout GroundedRideHistory)throws->NativeSwitchbackRailOutcome {
        guard !configuration.practice,!configuration.resolvedRailHistory,configuration.handling == .sport,
              pendingCrest==nil,crest==nil,referenceTrig == .platform,history.started,history.ticks==state.tick,history.railGap==nil,
              history.hits>=0,history.cooldown.isFinite,history.cooldown>=0,history.impact.isFinite,history.impactPeak.isFinite,history.impactSpeed.isFinite
        else{throw GroundedPassError.invalidState}
        try validateIdentityAndGround(state)
        let p=state.motion,extent=abs(cos(p.yaw))+2.16*abs(sin(p.yaw)),limit=8.4-extent
        guard extent.isFinite && limit>0 else{throw GroundedPassError.invalidState}
        if abs(p.x)<limit{return .init(touched:false,newHit:false,extent:extent)}
        var next=state,h=history
        let side=p.x<0 ? -1.0:1.0,impact=max(0.26,min(1,(abs(p.vx)+0.09*p.v)/11)),counted=h.cooldown<=0
        next.motion.x=side*(limit-0.045)
        if counted {
            guard h.hits<Int.max else{throw GroundedPassError.invalidState}
            h.hits+=1;h.impactSpeed=p.v;h.impact=impact;h.impactPeak=impact;next.motion.v=max(0,p.v*(0.78-0.24*impact))
        }
        h.cooldown=0.62
        let heading = -side*(0.071+0.135*impact)
        next.motion.vx=next.motion.v*sin(heading)
        // Source settleImpact changes heading/slip/yaw/d.yawRate/flex only.
        let settled=atan2(next.motion.vx,max(1,next.motion.v))
        next.motion.heading=settled;next.motion.slip=0;next.motion.yaw=settled;next.motion.yawRate=0
        next.scrub.frontFlex=0;next.scrub.rearFlex=0
        try validateIdentityAndGround(next);state=next;history=h
        return .init(touched:true,newHit:counted,extent:extent)
    }
}
struct NativeSwitchbackRide {
    enum Fault:Error{case invalidCommand,invalidState,terminal}
    static let dt=TickClock.stepSeconds
    private var inner:GroundedPassSession
    private(set) var history=GroundedRideHistory()
    private(set) var judge:SoloDriftJudge
    var ground:GroundedPassState{inner.state}
    var snapshot:GroundedRideSnapshot{.init(ground:inner.state,history:history,crest:inner.crest)}
    var pose:SoloDriftPose{Self.pose(ground)}
    var curvature:Double{SoloAcademy.curvature(ground.motion.s)}
    private init(vehicleID:Int,station:Double,lateral:Double)throws{
        let cfg=try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true,practice:false,resolvedRailHistory:false)
        var seed=try GroundedPassState.fresh(vehicleID:vehicleID,handling:"sport",v:22,x:lateral,s:station);seed.drivetrain.gear=3;seed.drivetrain.rpm=5700
        inner=try GroundedPassSession(vehicleID:vehicleID,configuration:cfg,initial:seed)
        judge=try SoloDriftJudge(start:Self.pose(inner.state))
    }
    fileprivate static func academyPlayer(index:Int)throws->Self{guard SoloAcademy.lessons.indices.contains(index)else{throw Fault.invalidState};return try .init(vehicleID:31,station:index==4 ? 96:0,lateral:0)}
    fileprivate static func academyPace()throws->Self{try .init(vehicleID:1,station:8,lateral:0.6)}
    private static func pose(_ s:GroundedPassState)->SoloDriftPose {let p=s.motion;return .init(s:p.s,x:p.x,slip:p.slip,v:p.v,vx:p.vx,heading:p.heading,yaw:p.yaw,yawRate:p.yawRate,rearSlip:s.force.rear.slip,rearLoad:s.suspension.rearLoad,longitudinal:p.longitudinal,alive:true,airborne:false,recovering:p.recovering)}
    struct Receipt:Equatable{let tick:Int;let departureCurvature,arrivalCurvature:Double;let rail:NativeSwitchbackRailOutcome;let preRail:GroundedPassState}
    /// Copy the owner and all retained state; commit once only after the actual
    /// core step, legacy rail update and source drift judge succeed.
    fileprivate mutating func step(_ c:PassAssistCommand)throws->Receipt {
        guard c.steer.isFinite,(-1...1).contains(c.steer),[c.throttle,c.brake,c.handbrake].allSatisfy({$0.isFinite && (0...1).contains($0)}),history.ticks==ground.tick,history.ticks<Int.max else{throw Fault.invalidCommand}
        var next=self;let old=ground,departure=curvature,dt=Self.dt
        next.history.started=true;next.history.ticks+=1;next.history.time+=dt
        next.history.cooldown=max(0,next.history.cooldown-dt);next.history.impact=max(0,next.history.impact-next.history.impactPeak*dt/0.32)
        _=try next.inner.step(command:c,road:.init(curvature:departure,slope:0,vertical:0))
        let pre=next.ground,arrival=next.curvature
        let rail=try next.inner.resolveSwitchbackRail(history:&next.history)
        let a=old.motion,b=next.ground.motion,j=next.judge,continuous=j.s==a.s && j.x==a.x && j.slip==a.slip
        var angular=false
        if continuous && !rail.touched && abs(b.slip-a.slip)>0.03+dt*6 && abs(b.slip)<=Double.pi && abs(a.slip)<=Double.pi && abs(atan2(a.vx,a.v)-a.heading)<0.012 && cos(a.yaw-a.heading-a.slip)>0.99992 {
            let error=b.yaw-a.yaw-0.5*(a.yawRate+b.yawRate)*dt+departure*(b.s-a.s);angular=abs(atan2(sin(error),cos(error)))<0.003
        }
        try next.judge.tick(.init(p:next.pose,time:next.history.time,dt:dt,curvature:arrival,cooldown:next.history.cooldown,width:8.4,corridor:nil,rail:rail.touched,angularProof:angular,catchRules:true,landing:nil,resetByContact:rail.newHit))
        guard next.history.ticks==next.ground.tick,next.ground.tick==ground.tick+1,next.history.railGap==nil,next.inner.crest==nil else{throw Fault.invalidState}
        self=next;return .init(tick:history.ticks,departureCurvature:departure,arrivalCurvature:arrival,rail:rail,preRail:pre)
    }
}
/// Exact source Academy session; it does not mint touch or menu authority.
/// Only accepted physical ticks can advance a lesson, and the actual separate
/// Kaido Pace uses the same component solver, not a synthesized pose.
struct NativeAcademySession {
    private(set) var player:NativeSwitchbackRide
    private(set) var pace:NativeSwitchbackRide?
    private(set) var lesson:AcademyLesson
    private(set) var lastObservation:AcademyObservation?
    init(index:Int)throws {lesson=try AcademyLesson(index:index);player=try .academyPlayer(index:index);pace=index==7 ? try .academyPace():nil}
    var cue:String?{lastObservation.map{lesson.cue($0,thumb:false)}}
    var completed:Bool{lesson.complete}
    var failed:Bool{lesson.failed}
    struct Receipt:Equatable{let physical:NativeSwitchbackRide.Receipt;let paceTick:Int?}
    @discardableResult mutating func step(_ c:PassAssistCommand)throws->Receipt? {
        // No post-terminal progression and no accidental activation by nitro.
        if completed || failed{return nil}
        var next=self;let input=AcademyInput(steer:c.steer,throttle:c.throttle,brake:c.brake,handbrake:c.handbrake)
        guard try next.lesson.activate(input)else{return nil}
        let physics=try next.player.step(c);let state=next.player.ground.motion,j=next.player.judge,h=next.player.history
        var paceObs:AcademyPace?,paceTick:Int?
        if var pacer=next.pace,h.hits==0,!state.recovering,!j.rejoin {
            let p=AcademyLesson.paceInput(time:pacer.history.time)
            let q=try pacer.step(.init(steer:p.steer,throttle:p.throttle,brake:p.brake,handbrake:p.handbrake,nitro:false))
            let m=pacer.ground.motion;paceObs = .init(drifting:pacer.judge.drifting,s:m.s,x:m.x,slip:m.slip,v:m.v);paceTick=q.tick;next.pace=pacer
        }
        let observation=AcademyObservation(p:next.player.pose,dt:NativeSwitchbackRide.dt,time:h.time,entry:j.entry,grace:j.grace,curvature:physics.arrivalCurvature,hits:h.hits,direction:j.direction,links:j.links,switches:j.switches,drifting:j.drifting,rejoin:j.rejoin,input:input,pace:paceObs)
        try next.lesson.tick(observation);next.lastObservation=observation;self=next
        return .init(physical:physics,paceTick:paceTick)
    }
}
#endif
