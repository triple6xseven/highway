#if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
import Foundation

/// One source-aligned, local, non-practice event on an actual fixed-stock
/// existing route. This observer never writes physical pose or controls.
/// Grounded scope only: unsupported flight/body contact must remain refused.
struct NativeDownhillTrialResult: Equatable {
    let objective:NativeSoloObjective
    let scope:NativeSoloTougeScope
    let ticks,hits,score,bestChain:Int
    let valid:Bool
    var correctedTicks:Int {ticks + (objective == .attack ? 240*hits:0)}
    var clock:String {Self.format(correctedTicks)}
    static func format(_ ticks:Int)->String {
        let ms=Int(floor(Double(ticks)*1000/120+0.5))
        return String(format:"%d:%02d.%03d",ms/60000,ms/1000%60,ms%1000)
    }
}
struct NativeDownhillTrialRun {
    enum Fault:Error {case scope,sequence,unsupported,encoding}
    let objective:NativeSoloObjective,route:NativeDownhillPracticeRoute,scope:NativeSoloTougeScope
    private var judge:SoloDriftJudge
    private var priorPose:SoloDriftPose
    private var inputs=Data(),lastTick=0,invalid=false
    private(set) var result:NativeDownhillTrialResult?
    var score:Int {judge.score}
    var chain:Int {judge.chain}
    var multiplier:Int {judge.multiplier}
    var lockout:Double {judge.lockout}
    var rejoin:Bool {judge.rejoin}
    var ticks:Int {lastTick}
    var valid:Bool {!invalid}
    var hits:Int {lastHits}
    private var lastHits=0
    init(route:NativeDownhillPracticeRoute,objective:NativeSoloObjective,initial:GroundedRideSnapshot)throws {
        guard objective != .practice, initial.ground.vehicleID==31,initial.ground.handling=="sport",initial.ground.tick==0,initial.history.ticks==0,!initial.history.started,initial.ground.motion.s==0,initial.ground.motion.x==0,initial.crest==nil else{throw Fault.scope}
        self.route=route;self.objective=objective;scope=try .init(index:route.index,direction:.downhill)
        priorPose=Self.pose(initial);judge=try .init(start:priorPose);if objective == .attack{inputs.reserveCapacity(5*NativeSoloAttackTape.maxTicks)}
    }
    private static func pose(_ s:GroundedRideSnapshot)->SoloDriftPose {
        let p=s.ground.motion,q=s.ground
        return .init(s:p.s,x:p.x,slip:p.slip,v:p.v,vx:p.vx,heading:p.heading,yaw:p.yaw,yawRate:p.yawRate,rearSlip:q.force.rear.slip,rearLoad:q.suspension.rearLoad,longitudinal:p.longitudinal,alive:true,airborne:s.crest?.airborne ?? false,recovering:p.recovering)
    }
    static func packed(_ c:PassAssistCommand)throws->[UInt8] {
        guard c.steer.isFinite,(-1...1).contains(c.steer),[c.throttle,c.brake,c.handbrake].allSatisfy({$0.isFinite&&(0...1).contains($0)}) else{throw Fault.encoding}
        func q(_ x:Double,_ scale:Double)->UInt8{UInt8(Int(floor(x*scale+0.5)))}
        let steer=UInt8(Int(floor(c.steer*127+0.5))+127)
        return [steer,q(c.throttle,255),q(c.brake,255),q(c.handbrake,255),c.nitro ? 1:0]
    }
    static func quantize(_ c:PassAssistCommand)throws->PassAssistCommand {
        let b=try packed(c)
        return .init(steer:Double(Int(b[0])-127)/127,throttle:Double(b[1])/255,brake:Double(b[2])/255,handbrake:Double(b[3])/255,nitro:b[4]==1)
    }
    func consumed(_ raw:PassAssistCommand,started:Bool)throws->PassAssistCommand {
        // Original activatePass evaluates the raw command before passCommand.
        guard objective == .attack,started || raw.throttle>0.01 || raw.nitro else{return raw}
        return try Self.quantize(raw)
    }
    mutating func observe(_ s:GroundedRideSnapshot,receipt:GroundedRideReceipt,command:PassAssistCommand,halfWidth:Double)throws {
        guard result==nil,s.ground.vehicleID==31,s.ground.handling=="sport",s.crest==nil,s.history.started,s.history.reverseSpeed==0,s.ground.tick==lastTick+1,s.history.ticks==lastTick+1,receipt.disposition == .advanced,receipt.committedTick==s.ground.tick,let rail=receipt.rail,let curvature=receipt.preRail?.input.curvature,s.history.hits>=lastHits else{throw Fault.sequence}
        let next=lastTick+1
        var acceptedBytes:[UInt8]?
        if objective == .attack,next<=NativeSoloAttackTape.maxTicks {
            let b=try Self.packed(command),q=try Self.quantize(command)
            guard q.steer==command.steer,q.throttle==command.throttle,q.brake==command.brake,q.handbrake==command.handbrake,q.nitro==command.nitro else{throw Fault.encoding}
            acceptedBytes=b
        }
        // Original Drift.step's independent actual integrator continuity
        // witness: previous observed pose/rate, exact departure tangent,
        // and current accepted post-rail pose. No proof on a rail impulse.
        let current=Self.pose(s),old=priorPose,dt=TickClock.stepSeconds
        let continuous=judge.s==old.s && judge.x==old.x && judge.slip==old.slip
        var angular=false
        if continuous && !rail.touched && abs(current.slip-old.slip)>0.03+dt*6 && abs(current.slip)<=Double.pi && abs(old.slip)<=Double.pi && abs(atan2(old.vx,old.v)-old.heading)<0.012 && cos(old.yaw-old.heading-old.slip)>0.99992 {
            guard let departure=receipt.departure else{throw Fault.sequence}
            let error=current.yaw-old.yaw-0.5*(old.yawRate+current.yawRate)*dt+departure.curvature*(current.s-old.s)
            angular=abs(atan2(sin(error),cos(error)))<0.003
        }
        var nextJudge=judge
        try nextJudge.tick(.init(p:current,time:s.history.time,dt:dt,curvature:curvature,cooldown:s.history.cooldown,width:halfWidth,corridor:nil,rail:rail.touched,angularProof:angular,catchRules:true,landing:nil,resetByContact:rail.newHit))
        // All validations passed: append to the one preallocated tape only
        // now; no full Data copy on each 120 Hz committed step.
        judge=nextJudge;priorPose=current
        if let acceptedBytes{inputs.append(contentsOf:acceptedBytes)}
        lastTick=next;lastHits=s.history.hits
        if judge.lockout>0 || judge.rejoin || next>NativeSoloAttackTape.maxTicks{invalid=true}
        if s.ground.motion.s>=Double(NativeSoloRecordCatalog.courseLength) || next>NativeSoloAttackTape.maxTicks {
            result = .init(objective:objective,scope:scope,ticks:next,hits:lastHits,score:judge.score,bestChain:judge.bestChain,valid:!invalid && s.ground.motion.s>=Double(NativeSoloRecordCatalog.courseLength))
        }
    }
    mutating func invalidate(){invalid=true}
    func attackTape()throws->NativeSoloAttackTape {
        guard objective == .attack,let r=result,r.valid,inputs.count==5*r.ticks else{throw Fault.encoding}
        let profile=NativeSoloAttackTape.Profile(variant:31,paint:0,rim:0,stripe:false)
        struct Wire:Encodable {let format,course:Int;let index,layout:Int?;let ruleset:String;let direction,ticks,hits:Int;let profile:NativeSoloAttackTape.Profile;let check:UInt32;let inputs:String}
        let old=scope.layout==1 && NativeSoloRecordCatalog.route(scope.index)?.shared==true
        let hash=inputs.reduce(UInt32(2166136261)){($0^UInt32($1)) &* 16777619}
        let w=Wire(format:1,course:NativeSoloRecordCatalog.tapeCourseVersion,index:old ? nil:scope.index,layout:old ? nil:scope.layout,ruleset:GroundedPassConfiguration.ruleset,direction:scope.direction.rawValue,ticks:r.ticks,hits:r.hits,profile:profile,check:hash,inputs:inputs.base64EncodedString())
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys,.withoutEscapingSlashes]
        return try NativeSoloAttackTape.decode(encoder.encode(w),scope:scope)
    }
}

/// Separate verified replay of captured source-format attack commands; never
/// a second live player, renderer or physics lease. Bound batches permit
/// the controller to yield and abandon stale finish generations.
struct NativeDownhillTrialReplay {
    private var ride:NativeGroundedPracticeRide,trial:NativeDownhillTrialRun,audit:NativeSoloAttackReplayAudit
    private let width:Double
    private(set) var qualified:NativeSoloAttackReplayAudit.Qualified?
    init(tape:NativeSoloAttackTape)throws {
        let route=try NativeDownhillPracticeRoute(index:tape.scope.index,layout:tape.scope.layout,direction:tape.scope.direction.rawValue)
        guard tape.profile.variant==31,tape.ruleset==GroundedPassConfiguration.ruleset else{throw NativeDownhillTrialRun.Fault.scope}
        let config=try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,scope:"standalone-pass",stock:true,practice:false,resolvedRailHistory:true)
        ride=try .init(route,vehicleID:31,configuration:config,allowsPracticeBacking:false,allowsPracticeFlight:false,allowsPracticePureRoll:false,referenceTrig:.platform,objective:.attack)
        width=try NativeGroundedRoad(route,configuration:config,referenceTrig:.platform).trialHalfWidth
        trial=try .init(route:route,objective:.attack,initial:ride.snapshot)
        audit=try .init(tape:tape,actualScope:tape.scope,actualRuleset:GroundedPassConfiguration.ruleset,actualVehicleID:31,actualHandling:.sport,qualifiedStockSportFixedAssists:true)
    }
    /// true only after actual accepted replay terminal; false means more work.
    mutating func advance(maximum:Int=128)throws->Bool {
        guard (1...512).contains(maximum) else{throw NativeDownhillTrialRun.Fault.sequence}
        if qualified != nil{return true}
        for _ in 0..<maximum {
            guard let step=audit.nextStep() else{throw NativeDownhillTrialRun.Fault.sequence}
            let c=step.command,command=PassAssistCommand(steer:c.steer,throttle:c.throttle,brake:c.brake,handbrake:c.handbrake,nitro:c.nitro)
            let receipt=ride.step(command)
            try trial.observe(ride.snapshot,receipt:receipt,command:command,halfWidth:width)
            if let q=try audit.observe(step,actualConsumed:c,.init(station:ride.snapshot.ground.motion.s,hits:ride.snapshot.history.hits,rejoin:trial.rejoin,lockout:trial.lockout>0 || !trial.valid)){
                guard let r=trial.result,r.valid,r.correctedTicks==q.penalizedTicks else{throw NativeDownhillTrialRun.Fault.sequence}
                qualified=q;return true
            }
        }
        return false
    }
}
#endif
