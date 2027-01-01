import Foundation

/// New typed OFFLINE source-tape qualification owner. Its token cannot be
/// used as a CityTileLease, CitySelectedFloor, drive/display or product grant.
/// Uses the existing TidalSignedMotion free-motion math and previously
/// qualified centered vertical/suspension phase. Completed source FORCE and
/// floor witnesses are inputs, not newly executed native tyre/engine/world.
/// No active City graph, start enum, archive, safety gate or Stage changed.
@MainActor final class CityAuthoredRampFlightCandidate {
    typealias Flight=CityCenteredRampFlight
    enum Failure:Error,Equatable {case invalidSpawn,inactive,stale,sequence,input,unsupportedForce,sourceMismatch}
    enum Start:String,Equatable {
        case sunrise,glass,roofs
        fileprivate var authored:(x:Double,z:Double,a:Double,cap:Double?) {
            switch self{
            case .sunrise:return (6,-189,Double.pi,nil)
            case .glass:return (480,225,0,39)
            case .roofs:return (600,225,0,41)
            }
        }
        fileprivate var tapeSHA256:String{
            switch self {
            case .sunrise:return "da49e819c2537b6c727c0f176eb818d1943255a4bdb17768ced8238131761996"
            case .glass:return "4b77f1df774a5460bbffb6b7be8f3789f5f562db62986ec966fe29cc82379ea6"
            case .roofs:return "bc6bdc2b6bbffbe40f370db1ab6b564e4d2afd5682b19dae1230316c677a5b1c"
            }
        }
    }
    struct SpawnProof {
        let start:Start
        let sourceRevision,sourceTree,tapeSHA256,preset,weather:String
        let seed,vehicleID:Int
        let x,z,altitude,azimuth,distance,v,mx,mz:Double
        let ground:Flight.Floor
    }
    struct Pose:Equatable {
        let x,z,azimuth,s,mx,mz,v,vx,heading,slip:Double
        let longitudinal,lateral,frontWheel,rearWheel,yawRate:Double
    }
    struct Snapshot:Equatable {
        let tick:Int,time:Double
        let pose:Pose,vertical:Flight.Vertical,suspension:PassSuspensionState,ground:Flight.Floor
        let takeoff,touchdown:Bool
    }
    struct Token:Equatable {fileprivate let id:UUID}
    struct ForceWitness {
        /// Actual source stepVehicle entry frame and post-force channels.
        let initial:PassMotionState,after:PassMotionAfterForces
        let beforeSuspension,afterSuspension:PassSuspensionState
        let bodyScrub:Double
        let free,citySport,streetClutch,driverSport:Bool
    }
    struct Input {
        let tick:Int
        let time:Double
        let command:PassAssistCommand
        let force:ForceWitness
        let prior,next:Flight.Floor
        let surfaceLaunch:Double
    }
    struct HorizontalReceipt {
        let local:PassMotionState,world:Flight.Motion,yawRate,bankRate:Double
    }
    struct Prepared {
        fileprivate let token:Token,revision:UInt64
        let next:Snapshot
        let horizontal:HorizontalReceipt
    }
    let token=Token(id:UUID())
    let start:Start
    private var active=true,revision:UInt64=0
    private let motion=TidalSignedMotion(trig:.node24LinuxX64)
    private let vertical:Flight
    private let trig=PassReferenceTrig.node24LinuxX64
    private(set) var snapshot:Snapshot

    init(spawn proof:SpawnProof)throws{
        let authored=proof.start.authored
        // Explicit authored source spawn, not a generic pose setter, not
        // a caller-supplied "closest native spawn". Numerical authorization
        // is restricted to this immutable captured source test domain.
        let expectedGround=Flight.Floor(y:0,gx:0,gz:0,structureSerial:nil,rampID:nil,banked:false)
        guard proof.sourceRevision==CitySourceRampData.sourceRevision,proof.sourceTree==CitySourceRampData.sourceTree,
              proof.tapeSHA256==proof.start.tapeSHA256,proof.seed==668,proof.vehicleID==31,
              proof.preset=="sport",proof.weather=="clear",
              proof.x.bitPattern==authored.x.bitPattern,proof.z.bitPattern==authored.z.bitPattern,
              proof.azimuth.bitPattern==authored.a.bitPattern,proof.altitude.bitPattern==0,
              proof.distance.bitPattern==0,proof.v.bitPattern==0,proof.mx.bitPattern==0,proof.mz.bitPattern==0,
              proof.ground==expectedGround,proof.ground.y.bitPattern==0,
              proof.ground.gx.bitPattern==0,proof.ground.gz.bitPattern==0 else{throw Failure.invalidSpawn}
        start=proof.start;vertical=try Flight()
        snapshot = .init(tick:0,time:0,pose:.init(x:proof.x,z:proof.z,azimuth:proof.azimuth,s:0,mx:0,mz:0,v:0,vx:0,
                         heading:proof.azimuth,slip:0,longitudinal:0,lateral:0,frontWheel:0,rearWheel:0,yawRate:0),
                         vertical:.init(altitude:0,airV:0,grade:0,bank:0,airPitch:0,flight:0,landAt:-12,flightLength:0,
                                        launchAt:0,downforce:0,launchX:nil,launchZ:nil,launch:"",landings:0,airborne:false),
                         suspension:.init(),ground:expectedGround,takeoff:false,touchdown:false)
    }
    func retire(_ requested:Token)->Bool{
        guard active,requested==token else{return false}
        active=false;return true
    }
    private func live(_ requested:Token)throws{
        guard active,requested==token else{throw Failure.inactive}
    }
    private func near(_ a:Double,_ b:Double)->Bool{
        a.isFinite && b.isFinite && abs(a-b)<=3e-12*max(1,abs(b))
    }
    private func scalarNorm(_ x:Double,_ z:Double)->Double{
        let a=abs(x),b=abs(z),m=max(a,b)
        if m==0{return 0}
        let u=a/m,v=b/m
        return sqrt(u*u+v*v)*m
    }
    private func angle(_ a:Double)->Double{trig.atan2(trig.sin(a),trig.cos(a))}
    func prepare(_ i:Input,token requested:Token)throws->Prepared {
        try live(requested)
        let old=snapshot,pose=old.pose,dt=Flight.step,f=i.force,a=f.after,wasAir=old.vertical.airborne
        guard revision<UInt64.max,old.tick<Int.max,i.tick==old.tick+1,i.time==old.time+dt,i.prior==old.ground
        else{throw Failure.sequence}
        let expectedGas=(start.authored.cap.map({pose.v<$0}) ?? true) ? 1.0:0.0
        guard i.command==PassAssistCommand(steer:0,throttle:expectedGas,brake:0,handbrake:0,nitro:false)
        else{throw Failure.input}
        guard f.free,!f.initial.recovering,a.modernDeflection,!a.prototype,!a.bodyContact,a.burn==0,f.bodyScrub==0,
              a.airborne==wasAir,a.curvature==0,
              a.crossSlope==(i.prior.gx*trig.cos(pose.azimuth)+i.prior.gz*trig.sin(pose.azimuth)),
              a.tumbleRoll==f.afterSuspension.tumbleRoll,a.tumblePitch==f.afterSuspension.tumblePitch,
              a.frontLoad==f.afterSuspension.frontLoad,a.rearLoad==f.afterSuspension.rearLoad,
              a.gradeForce==f.afterSuspension.gradeForce,
              !wasAir || (a.frontLoad==0 && a.rearLoad==0),
              f.initial.x==0,f.initial.s==0,f.initial.yaw==0,f.initial.heading==0
        else{throw Failure.unsupportedForce}
        // Actual native-committed horizontal pose feeds the source free
        // tangent. Do not copy the recorded source frame's velocity/pose.
        let cs=trig.cos(pose.azimuth),sn=trig.sin(pose.azimuth)
        let u=pose.mx*sn-pose.mz*cs,w=pose.mx*cs+pose.mz*sn
        guard near(u,f.initial.v),near(w,f.initial.vx),near(pose.slip,f.initial.slip),
              near(pose.yawRate,f.initial.yawRate),near(pose.longitudinal,f.initial.longitudinal),
              near(pose.lateral,f.initial.lateral),near(pose.frontWheel,f.initial.frontWheel),near(pose.rearWheel,f.initial.rearWheel),
              near(old.vertical.airPitch,f.beforeSuspension.airPitch)
        else{throw Failure.sourceMismatch}
        let frame=PassMotionState(v:u,vx:w,x:0,s:0,yaw:0,heading:0,slip:pose.slip,
                                  longitudinal:pose.longitudinal,lateral:pose.lateral,frontWheel:pose.frontWheel,
                                  rearWheel:pose.rearWheel,yawRate:pose.yawRate,recovering:false)
        let signed=try motion.finish(initial:frame,source:.init(x:pose.x,z:pose.z,azimuth:pose.azimuth),
                                    stationBefore:pose.s,crossSlope:a.crossSlope,after:a)
        // The actual source after-stepVehicle wind damps rigid yaw and adds
        // a bank-rate contribution. It does NOT turn flight path or invent
        // lift. Existing physics force callback remains the supplied witness.
        var s=f.afterSuspension,yawRate=signed.frame.yawRate
        s.airPitch=old.vertical.airPitch
        if wasAir {
            let previous=old.suspension,source=f.beforeSuspension
            s.flightAngle=previous.flightAngle+(s.flightAngle-source.flightAngle)
            s.flightRate=previous.flightRate+(s.flightRate-source.flightRate)
            s.bankRate=previous.bankRate+(s.bankRate-source.bankRate)
            s.tumbleRoll=previous.tumbleRoll+(s.tumbleRoll-source.tumbleRoll)
            let wind=min(1.8,max(0,signed.frame.v*signed.frame.v/2500))
            yawRate*=1-dt*(0.09+0.16*wind)
            s.bankRate+=dt*0.23*wind*trig.sin(signed.frame.slip)
        }
        let x=CityTileGrid.wrap(signed.x),z=CityTileGrid.wrap(signed.z)
        let fInput=Flight.Motion(x:x,z:z,mx:signed.mx,mz:signed.mz,azimuth:signed.azimuth,distance:signed.s,
                        slip:signed.frame.slip,time:i.time,surfaceLaunch:i.surfaceLaunch,kerbLift:0,ridge:false,
                        prototype:false,adrenaline:false,reverse:false,loose:0)
        let settled=try vertical.advance(vertical:old.vertical,motion:fInput,suspension:s,prior:i.prior,next:i.next)
        // Original post-flight world pose, clean tape only, no wall
        // responder, recovery or collision ownership. Neither vertical nor
        // horizontal state may be committed into an active City by this type.
        let v=scalarNorm(settled.mx,settled.mz),head=v>0.18 ? trig.atan2(settled.mx,-settled.mz):signed.azimuth
        let slip=v>0.18 ? angle(signed.azimuth-head):0
        let vx=settled.mx*trig.cos(signed.azimuth)+settled.mz*trig.sin(signed.azimuth)
        let nextPose=Pose(x:x,z:z,azimuth:signed.azimuth,s:signed.s,mx:settled.mx,mz:settled.mz,v:v,vx:vx,
                          heading:head,slip:slip,longitudinal:signed.frame.longitudinal,lateral:signed.frame.lateral,
                          frontWheel:signed.frame.frontWheel,rearWheel:signed.frame.rearWheel,yawRate:yawRate)
        let candidate=Snapshot(tick:i.tick,time:i.time,pose:nextPose,vertical:settled.vertical,
                               suspension:settled.suspension,ground:i.next,takeoff:settled.tookOff,touchdown:settled.touchedDown)
        let horizontal=HorizontalReceipt(local:signed.frame,world:fInput,yawRate:yawRate,bankRate:s.bankRate)
        return .init(token:token,revision:revision,next:candidate,horizontal:horizontal)
    }
    @discardableResult func commit(_ candidate:Prepared,token requested:Token)throws->Snapshot{
        try live(requested)
        guard candidate.token==token,candidate.revision==revision,candidate.next.tick==snapshot.tick+1,
              candidate.next.time==snapshot.time+Flight.step,revision<UInt64.max else{throw Failure.stale}
        snapshot=candidate.next;revision+=1
        return snapshot
    }
}
