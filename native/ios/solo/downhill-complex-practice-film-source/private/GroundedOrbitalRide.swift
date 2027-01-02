#if HIGHWAY_NATIVE_ORBITAL_GROUNDED
import Foundation

/// Separate banked grounded-only source scope. Source airborne/roll has its
/// own actual witness; this owner refuses it before committing a tick.
struct OrbitalGroundedSnapshot:Equatable {
    let ride:GroundedRideSnapshot
    let sourceBank:Double?
}
struct OrbitalGroundedTakeoffWitness:Equatable {
    let speed,support,normalAccel,deckGravity,deckAttraction:Double
    let wouldLiftOff:Bool
}
struct OrbitalGroundedReceipt:Equatable {
    let disposition:GroundedRideDisposition
    let attemptedTick,committedTick:Int
    let departure:OrbitalDepartureDeck?
    let arrivingPreRail:OrbitalDeckSurface?
    let attitude:OrbitalBodyAttitude?
    let reverse:GroundedRideReverseWitness?
    let takeoff:OrbitalGroundedTakeoffWitness?
    let preRail:GroundedRideRailWitness?
    let rail:PassRailResolution?
    let component:String?
    let scoringAvailable:Bool
    #if HIGHWAY_PRIVATE_COMPLEX_PRACTICE_FILM
    fileprivate(set) var filmOwnerID:UUID?=nil
    #endif
}
struct GroundedOrbitalRide {
    let vehicleID:Int
    private let isPractice:Bool
    #if HIGHWAY_PRIVATE_COMPLEX_PRACTICE_FILM
    let filmOwnerID=UUID()
    var admitsPracticeFilm:Bool {isPractice}
    #endif
    private let route:OrbitalBankedRoute
    private let rail:NativeOrbitalRoundedRail
    private var session:GroundedPassSession
    private var history=GroundedRideHistory()
    private var sourceBank:Double?=nil
    private(set) var stopReceipt:OrbitalGroundedReceipt?
    var snapshot:OrbitalGroundedSnapshot {.init(ride:.init(ground:session.state,history:history,crest:session.crest),sourceBank:sourceBank)}
    var vehicleName:String {session.vehicleName}
    var routeID:String {route.id}
    func worldPoint()throws->OrbitalRoadPoint{try route.point(at:session.state.motion.s,lateral:session.state.motion.x)}
    init(vehicleID:Int,configuration:GroundedPassConfiguration,index:Int=14,layout:Int=2,direction:Int=1,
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
              referenceTrig == .platform,GroundedPassConfiguration.sourceRevision==OrbitalBankedRoute.sourceRevision,
              OrbitalBankedRoute.sourceRevision==NativeOrbitalRoundedRail.sourceRevision else{throw GroundedRideError.unsupportedMode}
        self.vehicleID=vehicleID;isPractice=configuration.practice
        route=try .init(mode:configuration.drivetrainMode,index:index,layout:layout,direction:direction)
        rail=try .init(vehicleID:vehicleID,mode:configuration.drivetrainMode,route:route)
        session=try .init(vehicleID:vehicleID,configuration:configuration,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:referenceTrig)
        guard rail.vehicleName==session.vehicleName,session.crest==nil else{throw GroundedRideError.unsupportedMode}
    }
    private func unit(_ v:Double)->Bool{v.isFinite&&(0...1).contains(v)}
    /// Existing original rounded rail's input shape. The sole mechanical session retains the full tyre/body state.
    private func project(_ ground:GroundedPassState,_ outer:GroundedRideHistory)->PassRailState {
        let p=ground.motion,q=ground.suspension,d=ground.scrub
        return .init(body:.init(s:p.s,x:p.x,v:p.v,vx:p.vx,yaw:p.yaw,heading:p.heading,slip:p.slip,
             rollRate:q.rollRate,pitchRate:q.pitchRate,impact:outer.impact,impactSpeed:outer.impactSpeed,
             railGap:outer.railGap,airborne:false,prototype:false,bodyContact:false,tumbleRoll:q.tumbleRoll,tumblePitch:q.tumblePitch),
             dynamics:.init(yawRate:p.yawRate,longitudinal:p.longitudinal,lateral:p.lateral,frontFlex:d.frontFlex,rearFlex:d.rearFlex),
             chain:.init(chain:0,comboTime:0,grace:0,entry:0,links:0,direction:0,multiplier:1,drifting:false),
             hits:outer.hits,cooldown:outer.cooldown,impactPeak:outer.impactPeak)
    }
    private func receipt(_ disposition:GroundedRideDisposition,attempted:Int,departure:OrbitalDepartureDeck?=nil,arrival:OrbitalDeckSurface?=nil,
                         attitude:OrbitalBodyAttitude?=nil,reverse:GroundedRideReverseWitness?=nil,
                         takeoff:OrbitalGroundedTakeoffWitness?=nil,preRail:GroundedRideRailWitness?=nil,
                         rail:PassRailResolution?=nil,component:String?=nil)->OrbitalGroundedReceipt {
        var result:OrbitalGroundedReceipt = .init(disposition:disposition,attemptedTick:attempted,committedTick:history.ticks,departure:departure,arrivingPreRail:arrival,attitude:attitude,
              reverse:reverse,takeoff:takeoff,preRail:preRail,rail:rail,component:component,scoringAvailable:false)
        #if HIGHWAY_PRIVATE_COMPLEX_PRACTICE_FILM
        result.filmOwnerID=filmOwnerID
        #endif
        return result
    }
    @discardableResult
    mutating func step(_ command:PassAssistCommand,dt:Double=TickClock.stepSeconds)->OrbitalGroundedReceipt {
        if let stop=stopReceipt{return stop}
        let attempted=history.ticks+1
        guard dt==TickClock.stepSeconds,command.steer.isFinite,(-1...1).contains(command.steer),unit(command.throttle),unit(command.brake),unit(command.handbrake) else {
            let stop=receipt(.invalidCommand,attempted:attempted);stopReceipt=stop;return stop
        }
        guard history.started || command.throttle>0.01 || command.nitro else{return receipt(.waiting,attempted:attempted)}
        var next=session,outer=history
        var departure:OrbitalDepartureDeck?,arrival:OrbitalDeckSurface?,attitude:OrbitalBodyAttitude?,reverse:GroundedRideReverseWitness?,takeoff:OrbitalGroundedTakeoffWitness?,preRail:GroundedRideRailWitness?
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
            // Typed admission computes the actual old banked normal/grade and all four magnetic-load scalars internally from the committed state.
            let solved=try next.stepOrbitalGrounded(command:command,route:route,impact:outer.impact,railGap:outer.railGap,dt:dt,qualifiedCompetitiveGrounded:!isPractice)
            let d=solved.departure;departure=d
            let p=next.state.motion,support=next.state.suspension.support
            // Actual orbitalAir predicate uses departure normal acceleration
            // and arriving pre-rail speed/support; no flat crest approximation.
            let wouldLift = p.v>19 && d.forces.normalAccel < -1.08*(d.forces.gravity+d.forces.attraction) && support<0.3
            takeoff = .init(speed:p.v,support:support,normalAccel:d.forces.normalAccel,deckGravity:d.forces.gravity,deckAttraction:d.forces.attraction,wouldLiftOff:wouldLift)
            if wouldLift {
                let stop=receipt(.unsupportedTakeoff,attempted:attempted,departure:departure,reverse:reverse,takeoff:takeoff);stopReceipt=stop;return stop
            }
            // No takeoff: actual orbitalAir samples the arrival deck in the
            // body-relative yaw frame BEFORE rounded rail correction. It does
            // not keep the old bank or sample the corrected rail x early.
            let here=try route.surface(at:p.s,lateral:p.x),body=try route.attitude(here,yaw:p.yaw)
            arrival=here;attitude=body
            let input=PassRailInput(fromX:before.x,curvature:try route.curvature(at:p.s))
            preRail = .init(motion:p,rollRate:next.state.suspension.rollRate,pitchRate:next.state.suspension.pitchRate,input:input)
            var state=project(next.state,outer)
            let result=try next.resolveOrbitalGroundedRail(rail,state:&state,input:input)
            outer.cooldown=state.cooldown;outer.impactPeak=state.impactPeak;outer.impact=state.body.impact;outer.impactSpeed=state.body.impactSpeed;outer.railGap=state.body.railGap;outer.hits=state.hits
            outer.ticks += 1
            guard outer.ticks==next.state.tick,next.crest==nil else{throw GroundedPassError.invalidState}
            // Exactly one atomic outer commit; source bank is the original
            // pre-rail p.bank field, not a second body pose authority.
            session=next;history=outer;sourceBank=body.roll
            return receipt(.advanced,attempted:attempted,departure:departure,arrival:arrival,attitude:attitude,reverse:reverse,takeoff:takeoff,preRail:preRail,rail:result)
        } catch {
            let stop=receipt(.unsupportedComponent,attempted:attempted,departure:departure,arrival:arrival,attitude:attitude,reverse:reverse,takeoff:takeoff,preRail:preRail,component:String(describing:error));stopReceipt=stop;return stop
        }
    }
}
#endif
