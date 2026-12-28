import Foundation

/// Value-only seam around the original City force stages. These stages are
/// NOT the standalone Canyon solver: road.free, City Sport and street clutch
/// change controls, engine, tyres and load. A caller must supply the actual
/// completed City forces. This lab does not yet have that force owner.
enum CityMotionError:Error,Equatable {
    case unavailableOwner,stalePreparation,unsupportedScope,invalidState,invalidCommand
    case mismatchedPriorFloor,unsupportedForcePath,unsupportedRidge,unsupportedFlight,unsupportedWall
}
struct CityMotionPose:Equatable,Decodable {
    let body:CitySupportVehicleBody
    let time,s,heading,yaw,slip,grade,bank,airPitch,landAt:Double
    let gear:Int
    let recovering:Bool
    let rearWheel,frontWheel,longitudinal,lateral,yawRate:Double
    let reverse:Bool
    let backTimer,tumbleRoll,tumblePitch,bankRate,endRate:Double
}
struct CityMotionPedals:Equatable,Decodable {
    let backTimer:Double
    let reverse,overlap:Bool
    let command:PassAssistCommand
}
struct CityMotionSurface {
    let load:CityGroundLoadContext
    let slope,crossSlope:Double
    let free,citySport,streetClutch,practice,reverse:Bool
    // Fixed stock, clear, local, ordinary Orbital-stop road in this lab.
    let overdrive=0.0,extraSoloNitro=0.0
}
struct CityMotionPrepared {
    fileprivate let lease:CityTileLease
    fileprivate let revision:UInt64
    fileprivate let input:CityMotionPose
    fileprivate let stripped:CitySupportVehicleBody
    fileprivate let c,sn:Double
    let time:Double
    let body:PassMotionState
    let wheelResynchronized:Bool
    let pedals:CityMotionPedals
    let surface:CityMotionSurface
}
struct CityFreeMotion:Equatable {
    let frame:PassMotionState
    let stationary:Bool
    let x,z,s,mx,mz,azimuth:Double
}
struct CitySettledMotion:Equatable {
    let free:CityFreeMotion
    let ground:CityFloorSupport
    let altitude,airY,airV,grade,bank,airPitch,v,vx,heading,yaw,slip:Double
}

struct CityGroundedSupportChannels {
    let deflection,heaveRate,pitchRate,rollRate:Double
}
struct CityGroundedCommitCandidate {
    fileprivate let prepared:CityMotionPrepared
    let settled:CitySettledMotion
    let wheel:CityWheelSupportPreparation
}

/// The two boundaries share the same live City support/cache owner. There is
/// no secondary terrain, mutable simulation clock, scoring, drive state or
/// automatic admission. Returned candidates cannot commit wheel history.
@MainActor
final class CityVehicleMotionBridge {
    private let support:CityVehicleSupportOwner
    private let trig:PassReferenceTrig
    private let setup=PassMotionData.profiles[31]
    private var window:CityTileWindow?,lease:CityTileLease?
    init(archive:CityTileArchive,capacity:Int=4,scope:CityVehicleSupportScope = .stockZxcSportClear,
         referenceTrig:PassReferenceTrig = .platform)throws{
        guard scope == .stockZxcSportClear,setup.name == "ZXC mobile",setup.mass==1345,setup.drag==0.73,
              PassMotionData.ruleset==CityVehicleSupportReference.ruleset else{throw CityMotionError.unsupportedScope}
        support=try CityVehicleSupportOwner(archive:archive,capacity:capacity,scope:scope)
        trig=referenceTrig
    }
    @discardableResult func begin()->CityTileLease{
        let token=support.begin();lease=token;window=nil;return token
    }
    @discardableResult func admit(_ ids:[Int],lease token:CityTileLease)throws->CityTileWindow?{
        guard lease==token,let next=try support.admit(ids,lease:token)else{return nil}
        window=next;return next
    }
    @discardableResult func retire(_ token:CityTileLease)->Bool{
        guard lease==token,support.retire(token)else{return false}
        lease=nil;window=nil;return true
    }
    func supportSnapshot(lease token:CityTileLease)throws->CityWheelSupportSnapshot{try support.snapshot(lease:token)}
    private func live(_ token:CityTileLease)throws->CityTileWindow{
        guard token==lease,let current=window else{throw CityMotionError.unavailableOwner}
        _=try support.snapshot(lease:token);return current
    }
    private func live(_ prepared:CityMotionPrepared)throws->CityTileWindow{
        let current=try live(prepared.lease)
        guard current.revision==prepared.revision else{throw CityMotionError.stalePreparation}
        return current
    }
    /// Recovery queries cannot acquire another owner or admit terrain.
    func recoveryFloor(x:Double,z:Double,lease token:CityTileLease)throws->CityFloorSupport{
        _=try live(token);return try support.recoveryFloor(x:x,z:z,lease:token)
    }
    func recoveryInsideSolid(x:Double,y:Double,z:Double,lease token:CityTileLease)throws->Bool{
        _=try live(token);return try support.recoveryInsideSolid(x:x,y:y,z:z,lease:token)
    }
    /// Same owner and current source terrain. A game-level authenticated
    /// Recover receipt may select this pure reset, not a second bridge.
    func prepareRecovery(x:Double,z:Double,clock:Double,lease token:CityTileLease)throws->CityWheelRecoveryPreparation{
        _=try live(token);return try support.prepareRecovery(x:x,z:z,clock:clock,lease:token)
    }
    @discardableResult func commitRecovery(_ proposed:CityWheelRecoveryPreparation,lease token:CityTileLease)throws->CityWheelSupportSnapshot{
        _=try live(token);return try support.commitRecovery(proposed,lease:token)
    }
    private static let dt=1.0/120.0
    private func inRange(_ n:Double,_ range:ClosedRange<Double>)->Bool {n.isFinite&&range.contains(n)}
    private func unit(_ n:Double)->Bool{inRange(n,0...1)}
    private func angle(_ a:Double)->Double {trig.atan2(trig.sin(a),trig.cos(a))}
    private func wrapAngle(_ a:Double)->Double{a>Double.pi ? a-2*Double.pi:a < -Double.pi ? a+2*Double.pi:a}
    // Same finite two-argument V8 norm as the source support channel. The
    // exact operation order matters at the original 0.18/0.28 boundaries.
    // Copyright 2019 V8 project authors; core/physics/math/V8-LICENSE.txt.
    private func norm(_ x:Double,_ z:Double)->Double{
        let m=max(abs(x),abs(z));if m==0{return 0}
        let u=abs(x)/m,w=abs(z)/m
        return sqrt(u*u+w*w)*m
    }
    private func validate(_ p:CityMotionPose,_ command:PassAssistCommand,dt:Double)throws{
        guard dt==Self.dt,inRange(p.time,0...1_000_000_000),inRange(p.s,0...10_000_000),
              inRange(p.landAt,-12...p.time),inRange(p.backTimer,0...1_000_000_000),
              (1...6).contains(p.gear),
              [p.yaw,p.heading,p.slip,p.grade,p.bank,p.airPitch].allSatisfy({inRange($0,-Double.pi...Double.pi)}),
              [p.longitudinal,p.lateral,p.frontWheel,p.rearWheel].allSatisfy({inRange($0,-1000...1000)}),
              inRange(p.yawRate,-120...120) else{throw CityMotionError.invalidState}
        guard !p.body.airborne,!p.recovering,p.tumbleRoll==0,p.tumblePitch==0,p.bankRate==0,p.endRate==0 else{throw CityMotionError.unsupportedScope}
        guard unit(command.throttle),unit(command.brake),unit(command.handbrake),inRange(command.steer,-1...1)else{throw CityMotionError.invalidCommand}
    }
    /// Original drive.motion uses the cached *prior* floor, not the next
    /// floor. Existing support can resample only the uncorrected prior pose;
    /// reject disagreement instead of silently consuming wrong history.
    /// Orbital stop (not a climb), no stunt approaches, loose trails or
    /// extra solo nitro. twoPedals only decides the reverse input gate here;
    /// line-lock force effects are explicitly unsupported by finish().
    func prepare(_ p:CityMotionPose,prior:CityFloorSupport,command:PassAssistCommand,
                 lease token:CityTileLease,dt:Double=1.0/120.0,usesSelectedPriorFloor:Bool=false)throws->CityMotionPrepared{
        let current=try live(token)
        try validate(p,command,dt:dt)
        let b=try p.body.strippingPriorKerbLift()
        let load=try usesSelectedPriorFloor ? support.committedGroundLoad(b,prior:prior,time:p.time,lease:token):support.groundLoad(b,lease:token)
        guard load.ground==prior else{throw CityMotionError.mismatchedPriorFloor}
        let cs=trig.cos(b.azimuth),sn=trig.sin(b.azimuth)
        let overlap=command.brake>=0.72 && p.gear==1 && !command.nitro && command.handbrake<0.08 && command.throttle>=0.72
        let hold=command.brake>0.32 && b.v<0.36 && !overlap ? p.backTimer+dt:0
        var reverse=p.reverse
        if hold>0.38 {reverse=true}
        if reverse && b.v<0.4 && (command.brake<0.15 || overlap){reverse=false}
        let cmd=reverse ? PassAssistCommand(steer:command.steer,throttle:command.brake,
                                          brake:command.nitro ? 1:command.throttle,handbrake:command.handbrake,nitro:false):command
        let u=b.mx*sn-b.mz*cs,w=b.mx*cs+b.mz*sn
        let reset=abs(u-p.longitudinal)>3
        let frame=PassMotionState(v:u,vx:w,x:0,s:0,yaw:0,heading:0,slip:p.slip,longitudinal:u,lateral:w,
                                  frontWheel:reset ? u:p.frontWheel,rearWheel:reset ? u:p.rearWheel,
                                  yawRate:p.yawRate,recovering:false)
        let road=CityMotionSurface(load:load,slope:prior.gx*sn-prior.gz*cs,crossSlope:prior.gx*cs+prior.gz*sn,
                            free:true,citySport:true,streetClutch:prior.kind == .terrain,practice:false,reverse:reverse)
        return .init(lease:token,revision:current.revision,input:p,stripped:b,c:cs,sn:sn,time:p.time+dt,body:frame,
                     wheelResynchronized:reset,pedals:.init(backTimer:hold,reverse:reverse,overlap:overlap,command:cmd),surface:road)
    }
    /// The original free branch is *signed*, and the translation is in the
    /// heading at the beginning of the step. Do not reuse the Canyon
    /// path's nonnegative s/v clamps, curvature rotation or road heading.
    /// `after` is a completed force witness, NOT a source of player inputs.
    func finish(_ prepared:CityMotionPrepared,after:PassMotionAfterForces)throws->CityFreeMotion{
        let current=try live(prepared)
        guard after.modernDeflection,!after.prototype,!after.airborne,!after.bodyContact,after.burn==0,
              after.tumbleRoll==0,after.tumblePitch==0,after.curvature==0,
              after.crossSlope==prepared.surface.crossSlope else{throw CityMotionError.unsupportedForcePath}
        guard [after.ax,after.ay].allSatisfy({inRange($0,-1000...1000)}),inRange(after.gradeForce,-1e7...1e7),
              [after.frontLoad,after.rearLoad].allSatisfy({inRange($0,0...1e7)}),inRange(after.yawRate,-120...120),
              [after.frontWheel,after.rearWheel].allSatisfy({inRange($0,-1000...1000)}),
              unit(after.boost),unit(after.brake),unit(after.handbrake)else{throw CityMotionError.invalidState}
        let dt=Self.dt,v=prepared.body.v,vx=prepared.body.vx
        var p=prepared.body
        p.frontWheel=after.frontWheel;p.rearWheel=after.rearWheel;p.yawRate=after.yawRate
        let speed=sqrt(v*v+vx*vx)
        let stationary=speed<0.28 && after.boost<0.01 && (after.brake>0.03 || after.handbrake>0.03 || speed<0.05)
        if stationary{
            p.v=0;p.vx=0;p.heading=0;p.longitudinal=0;p.lateral=0;p.frontWheel=0;p.rearWheel=0;p.yawRate=0;p.slip=p.yaw
        }else{
            let resistance=(0.6125*setup.drag*speed*speed+0.014*(after.frontLoad+after.rearLoad))/setup.mass
            let keep=1-min(1,max(0,resistance*dt/max(0.001,speed)))
            // v/vx are signed in City. At entry yaw==0 and this is still the
            // exact original road-tangent arithmetic (including zero terms).
            let cs=trig.cos(p.yaw),sn=trig.sin(p.yaw)
            let forward=v*keep+dt*(after.ax*cs-after.ay*sn+after.gradeForce/setup.mass)
            let right=vx*keep+dt*(after.ay*cs+after.ax*sn-prepared.surface.crossSlope*9.81)
            p.yaw=wrapAngle(0.5*(prepared.body.yawRate+after.yawRate)*dt)
            p.v=forward;p.vx=right;p.x+=0.5*(vx+right)*dt;p.s+=0.5*(v+forward)*dt
            let c=trig.cos(p.yaw),s=trig.sin(p.yaw)
            p.longitudinal=forward*c+right*s;p.lateral=right*c-forward*s
        }
        let c=prepared.c,sn=prepared.sn,b=prepared.stripped
        let mx=p.v*sn+p.vx*c,mz=p.vx*sn-p.v*c,a=angle(b.azimuth+p.yaw)
        let dx=p.x*c+p.s*sn,dz=p.x*sn-p.s*c
        let x=CityTileGrid.wrap(b.x+dx),z=CityTileGrid.wrap(b.z+dz),station=prepared.input.s+norm(dx,dz)
        guard [mx,mz,p.v,p.vx].allSatisfy({inRange($0,-200...200)}),inRange(station,0...10_000_000),
              inRange(a,-Double.pi...Double.pi)else{throw CityMotionError.invalidState}
        _=try current.tile(CityTileGrid.owner(x,z)) // arrival residency, before any candidate escapes
        return .init(frame:p,stationary:stationary,x:x,z:z,s:station,mx:mx,mz:mz,azimuth:a)
    }
    /// Optional further boundary, only when source flight would stay
    /// grounded and no wall candidate or ridge mouth can own the next pose.
    /// Conservative broad-phase refusal is deliberate; no fake collision
    /// response or premature wheel-memory commit. The resulting readouts
    /// are BEFORE WheelContact, StreetState, traffic and game events.
    func settleGrounded(_ prepared:CityMotionPrepared,after:PassMotionAfterForces)throws->CitySettledMotion{
        try selectGrounded(prepared,after:after,towerCandidate:false).0
    }
    /// Original next support is selected before wall correction. Only the
    /// private authenticated tower transaction consumes its witness; the
    /// existing no-wall API retains its conservative broad-phase refusal.
    private func selectGrounded(_ prepared:CityMotionPrepared,after:PassMotionAfterForces,towerCandidate:Bool)throws->(CitySettledMotion,CitySelectedFloor?){
        let current=try live(prepared),p=try finish(prepared,after:after)
        let old=prepared.stripped,prior=prepared.surface.load.ground
        // The only actual ridge approach in the admitted four tiles is
        // ridge14 (60,225), dir -1, flare 16m, maximum half-width 8.48m.
        // Reject entire mouth envelope rather than emulate its join logic.
        if abs(CityTileGrid.wrap(p.x-60))<=8.48 && (209...225).contains(p.z){throw CityMotionError.unsupportedRidge}
        var probe=old;probe.x=p.x;probe.z=p.z;probe.mx=p.mx;probe.mz=p.mz
        probe.v=norm(p.mx,p.mz);probe.vx=p.mx*trig.cos(p.azimuth)+p.mz*trig.sin(p.azimuth);probe.azimuth=p.azimuth
        // Reuse the same authenticated support owner. This additionally
        // proves its bounded travel-direction query at arrival; a missing
        // sample is a refusal, never substitution with the departure floor.
        let next:CityFloorSupport,selection:CitySelectedFloor?
        if towerCandidate{
            let (load,witness)=try support.selectGroundLoad(probe,lease:prepared.lease)
            next=load.ground;selection=witness
        }else{
            next=try support.groundLoad(probe,lease:prepared.lease).ground;selection=nil
        }
        let edge=prior.kind != .terrain && prior.kind != next.kind
        let vy=prior.gx*p.mx+prior.gz*p.mz
        let leaving=(edge && old.altitude-next.y>0.12) || old.altitude+Self.dt*vy-next.y>0.115
        let crest = !edge && prepared.surface.load.launch != 0 && prepared.time-prepared.input.landAt>0.32 && next.kind == .terrain
        guard !leaving,!crest else{throw CityMotionError.unsupportedFlight}
        if !towerCandidate{guard try current.wallCandidateIDs(x:p.x,z:p.z).isEmpty else{throw CityMotionError.unsupportedWall}}
        let cs=trig.cos(p.azimuth),sn=trig.sin(p.azimuth)
        let input=prepared.input,dt=Self.dt
        let grade=input.grade+(trig.atan(next.gx*sn-next.gz*cs)-input.grade)*(1-exp(-25*dt))
        let bank=input.bank+(trig.atan(next.gx*cs+next.gz*sn)-input.bank)*(1-exp(-19*dt))
        let pitch=input.airPitch+(grade-input.airPitch)*(1-exp(-14*dt))
        let v=probe.v,heading=v>0.18 ? trig.atan2(p.mx,-p.mz):p.azimuth
        var slip=v>0.18 ? angle(p.azimuth-heading):0
        if prepared.pedals.reverse{slip=angle(slip-(slip==0 ? 0:slip<0 ? -1:1)*Double.pi)}
        return (.init(free:p,ground:next,altitude:next.y,airY:0,airV:0,grade:grade,bank:bank,airPitch:pitch,v:v,
                      vx:probe.vx,heading:heading,yaw:p.azimuth,slip:slip),selection)
    }
    /// Real initial floor, obtained from the same registered support owner.
    /// Only the surrounding session owns which validated source spawn to use.
    func initialGround(_ body:CitySupportVehicleBody,lease token:CityTileLease)throws->CityFloorSupport{
        _=try live(token)
        return try support.groundLoad(body,lease:token).ground
    }

    /// Complete grounded movement and calculate the authentic WheelContact
    /// effect without committing patch history. The caller must validate
    /// later street/traffic scope and the entire player candidate first.
    func prepareGroundedCommit(_ prepared:CityMotionPrepared,after:PassMotionAfterForces,
                               channels:CityGroundedSupportChannels)throws->CityGroundedCommitCandidate{
        let settled=try settleGrounded(prepared,after:after)
        return try wheelCandidate(prepared,settled:settled,channels:channels,selected:nil)
    }
    /// Explicit stock tower-face path. No untrusted corrected pose or
    /// `skipWalls` parameter is accepted. The real kernel runs on the one
    /// active support/cache owner before wheels/sample history is proposed.
    func prepareGroundedTowerCommit(_ prepared:CityMotionPrepared,after:PassMotionAfterForces,
                                    channels:CityGroundedSupportChannels,wall:CityGroundedWallResponseKernel,
                                    history:CityWallHistory)throws->(CityGroundedCommitCandidate,CityWallReceipt){
        guard trig == .node24LinuxX64,wall.referenceProfile==trig else{throw CityMotionError.unsupportedScope}
        let (before,witness)=try selectGrounded(prepared,after:after,towerCandidate:true)
        guard let witness else{throw CityMotionError.invalidState}
        let f=before.free
        let body=CityWallBody(x:f.x,z:f.z,altitude:before.altitude,mx:f.mx,mz:f.mz,azimuth:f.azimuth,s:f.s,
                             yawRate:f.frame.yawRate,rollRate:channels.rollRate,pitchRate:channels.pitchRate,airV:before.airV,
                             airborne:false,reverse:prepared.pedals.reverse,tumbleRoll:after.tumbleRoll,tumblePitch:after.tumblePitch,bankRate:0,endRate:0)
        let response=try wall.candidate(.init(body:body,history:history),previousY:prepared.stripped.altitude,selection:witness,support:support,lease:prepared.lease)
        let b=response.state.body,r=response.readout
        // Source walls change world velocity, position and yaw/spring
        // rates. Odometer, azimuth, floor and body-frame drivetrain memory
        // remain from free motion; do not reproject or resynchronize here.
        guard b.azimuth==f.azimuth,b.s==f.s,b.altitude==before.altitude,!b.airborne,b.airV==0 else{throw CityMotionError.invalidState}
        var frame=f.frame;frame.yawRate=b.yawRate
        let free=CityFreeMotion(frame:frame,stationary:f.stationary,x:b.x,z:b.z,s:f.s,mx:b.mx,mz:b.mz,azimuth:f.azimuth)
        let settled=CitySettledMotion(free:free,ground:before.ground,altitude:before.altitude,airY:0,airV:0,
                                     grade:before.grade,bank:before.bank,airPitch:before.airPitch,v:r.v,vx:r.vx,heading:r.heading,yaw:r.yaw,slip:r.slip)
        let corrected=CityGroundedSupportChannels(deflection:channels.deflection,heaveRate:channels.heaveRate,pitchRate:b.pitchRate,rollRate:b.rollRate)
        return (try wheelCandidate(prepared,settled:settled,channels:corrected,selected:witness),response)
    }
    private func wheelCandidate(_ prepared:CityMotionPrepared,settled:CitySettledMotion,channels:CityGroundedSupportChannels,
                                selected:CitySelectedFloor?)throws->CityGroundedCommitCandidate{
        var body=prepared.stripped
        let p=settled.free
        body.x=p.x;body.z=p.z;body.mx=p.mx;body.mz=p.mz;body.azimuth=p.azimuth
        body.v=settled.v;body.vx=settled.vx;body.altitude=settled.altitude
        body.deflection=channels.deflection;body.heaveRate=channels.heaveRate
        body.strut=channels.deflection;body.strutRate=channels.heaveRate
        body.pitchRate=channels.pitchRate;body.rollRate=channels.rollRate
        let wheel=try support.prepareWheelContact(body,time:prepared.time,lease:prepared.lease,expectedGround:settled.ground,selected:selected)
        return .init(prepared:prepared,settled:settled,wheel:wheel)
    }

    @discardableResult func commitGrounded(_ proposed:CityGroundedCommitCandidate)throws->CityWheelSupportReceipt{
        _=try live(proposed.prepared)
        return try support.commitWheelContact(proposed.wheel,lease:proposed.prepared.lease)
    }

}
