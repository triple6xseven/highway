#if HIGHWAY_NATIVE_ECLIPSE_GROUNDED
import Foundation

/// Distinct original divided-grounded layout3 practice source scope.
struct EclipseGroundedReceipt:Equatable {
    let disposition:GroundedRideDisposition
    let attemptedTick,committedTick:Int
    let departure:EclipseRoadContext?
    let actualOwner:EclipseCorridor?
    let reverse:GroundedRideReverseWitness?
    let takeoff:GroundedRideTakeoffWitness?
    let preRail:GroundedRideRailWitness?
    let rail:PassRailResolution?
    let component:String?
    let scoringAvailable:Bool
    #if HIGHWAY_PRIVATE_COMPLEX_PRACTICE_FILM
    fileprivate(set) var filmOwnerID:UUID?=nil
    #endif
}
struct GroundedEclipseRide {
    let vehicleID:Int
    private let isPractice:Bool
    #if HIGHWAY_PRIVATE_COMPLEX_PRACTICE_FILM
    let filmOwnerID=UUID()
    var admitsPracticeFilm:Bool {isPractice}
    #endif
    private let route:EclipseDividedRoute
    private let rail:NativeEclipseDividedRail
    private var session:GroundedPassSession
    private var history=GroundedRideHistory()
    private(set) var stopReceipt:EclipseGroundedReceipt?
    var snapshot:GroundedRideSnapshot {.init(ground:session.state,history:history,crest:session.crest)}
    var vehicleName:String {session.vehicleName}
    var routeID:String {route.id}
    func worldPoint()throws->EclipseRoadPoint{try route.point(at:session.state.motion.s,lateral:session.state.motion.x)}
    init(vehicleID:Int,configuration:GroundedPassConfiguration,index:Int=15,layout:Int=3,direction:Int=1,
         event:String="practice",forecast:String="clear",online:Bool=false,
         allowsPracticeBacking:Bool=false,allowsPracticeFlight:Bool=false,allowsPracticePureRoll:Bool=false,
         referenceTrig:PassReferenceTrig = .platform)throws {
        var admittedEvent=configuration.practice && event=="practice"
        #if HIGHWAY_PRIVATE_COMPLEX_TRIAL_QUALIFICATION
        if !configuration.practice && (event=="attack" || event=="slide") {admittedEvent=true}
        #endif
        guard vehicleID==31,configuration.handling == .sport,admittedEvent,configuration.resolvedRailHistory,
              configuration.assistMode.speedAssist==1,configuration.assistMode.lockAssist==1,configuration.assistMode.counterAssist==1,
              forecast=="clear",!online,!allowsPracticeBacking,!allowsPracticeFlight,!allowsPracticePureRoll,
              referenceTrig == .platform,GroundedPassConfiguration.sourceRevision==EclipseDividedRoute.sourceRevision,
              EclipseDividedRoute.sourceRevision==NativeEclipseDividedRail.sourceRevision else{throw GroundedRideError.unsupportedMode}
        self.vehicleID=vehicleID;isPractice=configuration.practice
        route=try .init(mode:configuration.drivetrainMode,index:index,layout:layout,direction:direction)
        rail=try .init(vehicleID:vehicleID,mode:configuration.drivetrainMode,route:route)
        session=try .init(vehicleID:vehicleID,configuration:configuration,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:referenceTrig)
        guard rail.vehicleName==session.vehicleName,session.crest==nil else{throw GroundedRideError.unsupportedMode}
    }
    private func unit(_ v:Double)->Bool{v.isFinite&&(0...1).contains(v)}
    /// Existing rail state input. The sole mechanical session retains full tyre/body state.
    private func project(_ ground:GroundedPassState,_ outer:GroundedRideHistory)->PassRailState {
        let p=ground.motion,q=ground.suspension,d=ground.scrub
        return .init(body:.init(s:p.s,x:p.x,v:p.v,vx:p.vx,yaw:p.yaw,heading:p.heading,slip:p.slip,
             rollRate:q.rollRate,pitchRate:q.pitchRate,impact:outer.impact,impactSpeed:outer.impactSpeed,
             railGap:outer.railGap,airborne:false,prototype:false,bodyContact:false,tumbleRoll:q.tumbleRoll,tumblePitch:q.tumblePitch),
             dynamics:.init(yawRate:p.yawRate,longitudinal:p.longitudinal,lateral:p.lateral,frontFlex:d.frontFlex,rearFlex:d.rearFlex),
             chain:.init(chain:0,comboTime:0,grace:0,entry:0,links:0,direction:0,multiplier:1,drifting:false),
             hits:outer.hits,cooldown:outer.cooldown,impactPeak:outer.impactPeak)
    }
    private func receipt(_ disposition:GroundedRideDisposition,attempted:Int,departure:EclipseRoadContext?=nil,owner:EclipseCorridor?=nil,
                         reverse:GroundedRideReverseWitness?=nil,
                         takeoff:GroundedRideTakeoffWitness?=nil,preRail:GroundedRideRailWitness?=nil,
                         rail:PassRailResolution?=nil,component:String?=nil)->EclipseGroundedReceipt {
        var result:EclipseGroundedReceipt = .init(disposition:disposition,attemptedTick:attempted,committedTick:history.ticks,departure:departure,actualOwner:owner,
              reverse:reverse,takeoff:takeoff,preRail:preRail,rail:rail,component:component,scoringAvailable:false)
        #if HIGHWAY_PRIVATE_COMPLEX_PRACTICE_FILM
        result.filmOwnerID=filmOwnerID
        #endif
        return result
    }
    @discardableResult
    mutating func step(_ command:PassAssistCommand,dt:Double=TickClock.stepSeconds)->EclipseGroundedReceipt {
        if let stop=stopReceipt{return stop}
        let attempted=history.ticks+1
        guard dt==TickClock.stepSeconds,command.steer.isFinite,(-1...1).contains(command.steer),unit(command.throttle),unit(command.brake),unit(command.handbrake) else {
            let stop=receipt(.invalidCommand,attempted:attempted);stopReceipt=stop;return stop
        }
        guard history.started || command.throttle>0.01 || command.nitro else{return receipt(.waiting,attempted:attempted)}
        var next=session,outer=history
        var departure:EclipseRoadContext?,owner:EclipseCorridor?,reverse:GroundedRideReverseWitness?,takeoff:GroundedRideTakeoffWitness?,preRail:GroundedRideRailWitness?
        do {
            // Exact source Drift.step clock before the actual shared vehicle step.
            outer.started=true;outer.time += dt
            var clock=project(next.state,outer);try rail.advanceImpactClock(state:&clock,dt:dt);outer.cooldown=clock.cooldown;outer.impact=clock.body.impact
            let before=next.state.motion
            if isPractice {
                let backing=before.v<0.25 && command.brake>0.55 && command.throttle==0 && command.handbrake==0
                outer.reverseHold=backing ? outer.reverseHold+dt:0
                let target=outer.reverseHold>0.38 ? 5*command.brake:0,last=outer.reverseSpeed
                outer.reverseSpeed=max(0,last+max(-10*dt,min(4*dt,target-last)))
                let wouldReverse=outer.reverseSpeed>0 && before.s>0
                if !wouldReverse && before.s==0{outer.reverseSpeed=0}
                reverse = .init(hold:outer.reverseHold,speed:outer.reverseSpeed,station:before.s,wouldReverse:wouldReverse)
                if wouldReverse{let stop=receipt(.unsupportedReverse,attempted:attempted,reverse:reverse);stopReceipt=stop;return stop}
            }
            // The original layout3 is unbanked, so it enters the existing
            // flat mechanical solver without invented lane-dependent forces.
            let d=try route.context(at:before.s);departure=d
            _=try next.step(command:command,road:.init(curvature:d.curvature,slope:d.grade,vertical:d.vertical,impact:outer.impact,railGap:outer.railGap),dt:dt)
            let p=next.state.motion,support=next.state.suspension.support
            let wouldLift = p.v>19 && d.vertical*p.v*p.v < -1.08*PassSuspension.gravity && support<0.3
            takeoff = .init(speed:p.v,departureVertical:d.vertical,support:support,wouldLiftOff:wouldLift)
            if wouldLift {
                let stop=receipt(.unsupportedTakeoff,attempted:attempted,departure:departure,reverse:reverse,takeoff:takeoff);stopReceipt=stop;return stop
            }
            // Actual previous lateral owner at ARRIVING station before any
            // rail correction. Do NOT infer lane from the post-integration x.
            owner=try rail.owner(station:p.s,previousX:before.x)
            let input=PassRailInput(fromX:before.x,curvature:try route.curvature(at:p.s))
            preRail = .init(motion:p,rollRate:next.state.suspension.rollRate,pitchRate:next.state.suspension.pitchRate,input:input)
            var state=project(next.state,outer)
            let result=try next.resolveEclipseGroundedRail(rail,state:&state,input:input)
            outer.cooldown=state.cooldown;outer.impactPeak=state.impactPeak;outer.impact=state.body.impact;outer.impactSpeed=state.body.impactSpeed;outer.railGap=state.body.railGap;outer.hits=state.hits
            outer.ticks += 1
            guard outer.ticks==next.state.tick,next.crest==nil else{throw GroundedPassError.invalidState}
            // Exactly one atomic outer commit, no independent lane state or
            // teleport authority. Owner derives only from prior committed x.
            session=next;history=outer
            return receipt(.advanced,attempted:attempted,departure:departure,owner:owner,reverse:reverse,takeoff:takeoff,preRail:preRail,rail:result)
        } catch {
            let stop=receipt(.unsupportedComponent,attempted:attempted,departure:departure,owner:owner,reverse:reverse,takeoff:takeoff,preRail:preRail,component:String(describing:error));stopReceipt=stop;return stop
        }
    }
}
#endif
