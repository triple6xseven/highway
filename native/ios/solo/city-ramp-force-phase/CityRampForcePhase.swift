import Foundation

/// Actively recomputed STOCK source force step for centered authored test
/// lanes only. Input genuine source floor/terrain samples, not source
/// post-force numbers. No authority to acquire live City tiles or enable
/// product controls/flight. Candidate transaction below remains isolated.
@MainActor struct CityRampForcePhase {
    typealias Transaction=CityAuthoredRampFlightCandidate
    enum Failure:Error,Equatable {case invalidInput,staleTerrain,unsupportedPath,inconsistentMemory,sequence}
    struct Memory:Equatable {
        let controls:CityControlsState,tyres:CityTyreState
        let ax,ay:Double
        static let fresh=Self(controls:.init(),tyres:.init(),ax:0,ay:0)
    }
    struct TerrainProbe:Equatable {let fx,fz,bx,bz,forward,back:Double}
    struct RoadWitness:Equatable {
        /// Apparently source-certified query coordinates and real external
        /// terrain data. No guessed flat height and no after-force receipt.
        let x,z,street,gameGrip,weatherGrip:Double
        let terrain:TerrainProbe?
    }
    struct Road:Equatable {
        let citySport,streetClutch:Bool
        let slope,crossSlope,normalAccel,launch,grip:Double
    }
    struct Candidate {
        let road:Road
        let state:Memory
        let control:CityControlsReceipt,tyre:CityTyreReceipt
        let force:Transaction.ForceWitness
    }
    private let trig=PassReferenceTrig.node24LinuxX64
    private let ordinaryControls:CityVehicleControls
    private let ordinaryTyres:CityVehicleTyres
    private let airControls:TidalAirControls
    private let airTyres:TidalFlightTyres
    private let stuntControls:CityStuntRampControls
    private let stuntTyres:CityStuntRampTyres
    private let suspension:PassSuspension
    init()throws{
        try CitySourceRampFloor.qualify()
        ordinaryControls=try .init(referenceTrig:.node24LinuxX64)
        ordinaryTyres=try .init(referenceTrig:.node24LinuxX64)
        airControls=try .init(referenceTrig:.node24LinuxX64)
        airTyres=try .init(referenceTrig:.node24LinuxX64)
        stuntControls=try .init(referenceTrig:.node24LinuxX64)
        stuntTyres=try .init(referenceTrig:.node24LinuxX64)
        let m=try StockPassMode(handling:"sport",ruleset:StockPassMode.supportedRuleset,scope:"standalone-pass",stock:true)
        suspension=try PassSuspension(vehicleID:31,mode:m)
    }
    private func near(_ a:Double,_ b:Double)->Bool{a.isFinite&&b.isFinite&&abs(a-b)<=3e-12*max(1,abs(b))}
    private func clamp(_ a:Double,_ b:Double,_ c:Double)->Double{max(b,min(c,a))}
    private func norm(_ x:Double,_ z:Double)->Double{
        let a=abs(x),b=abs(z),m=max(a,b);if m==0{return 0}
        let u=a/m,v=b/m;return sqrt(u*u+v*v)*m
    }
    /// Exact source pre-force City motion road values for the three
    /// characterized authored stops. All actual support coordinates are
    /// independently supplied; never convert absent terrain to zero.
    private func road(_ s:Transaction.Snapshot,_ w:RoadWitness)throws->Road{
        let p=s.pose,g=s.ground
        guard near(p.x,w.x),near(p.z,w.z),w.street.isFinite,(0...60).contains(w.street),w.gameGrip==1,w.weatherGrip==1,
              [g.y,g.gx,g.gz,p.mx,p.mz,p.azimuth].allSatisfy(\.isFinite), !g.banked else{throw Failure.staleTerrain}
        let cs=trig.cos(p.azimuth),sn=trig.sin(p.azimuth)
        // Actual City stunt calibration is spatial, not selected from a
        // destination name or a guessed whole-world sport-only rack.
        let stunt=p.z<240 && p.z > -272 &&
          (abs(CityTileGrid.wrap(p.x-480))<13 || abs(CityTileGrid.wrap(p.x-600))<13)
        let citySport = !stunt,streetClutch=citySport && g.rampID==nil && g.structureSerial==nil
        let slope=g.gx*sn-g.gz*cs,cross=g.gx*cs+g.gz*sn
        let verges=g.rampID==nil && g.structureSerial==nil ? w.street:0
        let grip=(verges<13 ? 1.0:0.86)*w.gameGrip*w.weatherGrip
        let speed=norm(p.mx,p.mz)
        var normal=0.0,launch=0.0
        if s.vertical.airborne || speed<4 || (g.structureSerial != nil && g.rampID==nil){
            guard w.terrain==nil else{throw Failure.staleTerrain}
        }else if let id=g.rampID {
            guard CitySourceRampData.ramps.indices.contains(id),w.terrain==nil else{throw Failure.staleTerrain}
            let r=CitySourceRampData.ramps[id],q=p.mz/r.length
            normal=r.height*1.72*(q*q)
        }else{
            guard let t=w.terrain,[t.fx,t.fz,t.bx,t.bz,t.forward,t.back].allSatisfy(\.isFinite) else{throw Failure.staleTerrain}
            let span=clamp(0.104*speed,4.5,9),dx=p.mx*span/speed,dz=p.mz*span/speed
            guard near(t.fx,p.x+dx),near(t.fz,p.z+dz),near(t.bx,p.x-dx),near(t.bz,p.z-dz)else{throw Failure.staleTerrain}
            let grade=(t.forward-t.back)/(2*span),q=speed/span
            normal=(t.forward+t.back-2*g.y)*(q*q)/pow(1+grade*grade,1.5)
            let gravity=9.81+0.00028*speed*speed
            if speed>14 && normal < -gravity*0.985 {launch=gravity}
        }
        guard normal.isFinite,launch.isFinite else{throw Failure.invalidInput}
        return .init(citySport:citySport,streetClutch:streetClutch,slope:slope,crossSlope:cross,normalAccel:normal,launch:launch,grip:grip)
    }
    func recompute(_ snapshot:Transaction.Snapshot,memory old:Memory,command:PassAssistCommand,road witness:RoadWitness)throws->Candidate{
        guard old.tyres.suspension==snapshot.suspension,old.ax.isFinite,old.ay.isFinite,
              command.steer==0,command.brake==0,command.handbrake==0,!command.nitro,
              command.throttle==0 || command.throttle==1 else{throw Failure.inconsistentMemory}
        let p=snapshot.pose,r=try road(snapshot,witness),air=snapshot.vertical.airborne
        let sn=trig.sin(p.azimuth),cs=trig.cos(p.azimuth)
        let v=p.mx*sn-p.mz*cs,vx=p.mx*cs+p.mz*sn
        // Original stepVehicle entry local yaw=0; d.longitudinal and wheel
        // rebase are recomputed from actual current native state before forces.
        let u=v*1+vx*0,w=vx*1-v*0
        let rebase=abs(u-p.longitudinal)>3
        let initial=PassMotionState(v:v,vx:vx,x:0,s:0,yaw:0,heading:0,slip:p.slip,
                                    longitudinal:p.longitudinal,lateral:p.lateral,frontWheel:p.frontWheel,
                                    rearWheel:p.rearWheel,yawRate:p.yawRate,recovering:false)
        let body=PassMotionState(v:v,vx:vx,x:0,s:0,yaw:0,heading:0,slip:p.slip,longitudinal:u,lateral:w,
                                 frontWheel:rebase ? u:p.frontWheel,rearWheel:rebase ? u:p.rearWheel,
                                 yawRate:p.yawRate,recovering:false)
        let s=old.tyres.suspension
        let controlInput=CityControlsInput(observation:.init(body:body,axPrevious:old.ax,ayPrevious:old.ay,
                             frontLoad:s.frontLoad,rearLoad:s.rearLoad,airborne:air),command:command,
                             road:.init(free:true,citySport:r.citySport,streetClutch:r.streetClutch,practice:false,
                                        reverse:false,driverSport:true,speedAssist:1,lockAssist:1,counterAssist:1,overdrive:0,extraSoloNitro:0))
        let control:CityControlsReceipt
        if r.citySport {
            control=try air ? airControls.candidate(state:old.controls,input:controlInput):ordinaryControls.candidate(state:old.controls,input:controlInput)
        }else{control=try stuntControls.candidate(state:old.controls,input:controlInput)}
        let tyreInput=CityTyreInput(body:body,controls:control.state,
                     road:.init(free:true,citySport:r.citySport,streetClutch:r.streetClutch,reverse:false,practice:false,airborne:air,
                                slope:r.slope,crossSlope:r.crossSlope,normalAccel:r.normalAccel,grip:r.grip),
                     axPrevious:old.ax,ayPrevious:old.ay,impact:0)
        let tyre:CityTyreReceipt
        if r.citySport{
            tyre=try air ? airTyres.candidate(state:old.tyres,input:tyreInput,airV:snapshot.vertical.airV,suspension:suspension)
                         :ordinaryTyres.candidate(state:old.tyres,input:tyreInput)
        }else{tyre=try stuntTyres.candidate(state:old.tyres,input:tyreInput,airV:snapshot.vertical.airV,suspension:suspension)}
        guard !tyre.motion.bodyContact,tyre.motion.burn==0 else{throw Failure.unsupportedPath}
        let force=Transaction.ForceWitness(initial:initial,after:tyre.motion,beforeSuspension:s,afterSuspension:tyre.state.suspension,
                          bodyScrub:0,free:true,citySport:r.citySport,streetClutch:r.streetClutch,driverSport:true)
        return .init(road:r,state:.init(controls:control.state,tyres:tyre.state,ax:tyre.forces.ax,ay:tyre.forces.ay),
                     control:control,tyre:tyre,force:force)
    }
}

/// Isolated carry of actual recomputed controls/tyre memory and previously
/// qualified typed horizontal/vertical transaction. Force witness is minted
/// only by recompute; caller has no post-force numeric input. Source floor
/// and terrain witnesses still external; this is NOT product admission.
@MainActor final class CityAuthoredRampForceTransaction {
    typealias Inner=CityAuthoredRampFlightCandidate
    struct Token:Equatable{fileprivate let id:UUID}
    struct Prepared {
        fileprivate let token:Token,revision:UInt64,inner:Inner.Prepared
        let forces:CityRampForcePhase.Candidate
        let next:Inner.Snapshot
        let horizontal:Inner.HorizontalReceipt
    }
    let token=Token(id:UUID())
    private let inner:Inner,phase:CityRampForcePhase
    private var active=true,revision:UInt64=0
    private(set) var memory=CityRampForcePhase.Memory.fresh
    var snapshot:Inner.Snapshot{inner.snapshot}
    init(spawn:Inner.SpawnProof)throws{inner=try .init(spawn:spawn);phase=try .init()}
    func prepare(tick:Int,time:Double,command:PassAssistCommand,external:CityRampForcePhase.RoadWitness,next:CityCenteredRampFlight.Floor,
                 token requested:Token)throws->Prepared{
        guard active,requested==token,revision<UInt64.max else{throw CityRampForcePhase.Failure.sequence}
        let before=inner.snapshot
        guard before.tick<Int.max,tick==before.tick+1,time==before.time+CityCenteredRampFlight.step else{throw CityRampForcePhase.Failure.sequence}
        let force=try phase.recompute(before,memory:memory,command:command,road:external)
        let i=Inner.Input(tick:tick,time:time,command:command,force:force.force,prior:before.ground,next:next,surfaceLaunch:force.road.launch)
        let result=try inner.prepare(i,token:inner.token)
        return .init(token:token,revision:revision,inner:result,forces:force,next:result.next,horizontal:result.horizontal)
    }
    @discardableResult func commit(_ candidate:Prepared,token requested:Token)throws->Inner.Snapshot{
        guard active,requested==token,candidate.token==token,candidate.revision==revision,revision<UInt64.max
        else{throw CityRampForcePhase.Failure.sequence}
        // No fallible work after inner commit. Carry actual computed tyre
        // histories and committed spring/wheel values, not source expected
        // after-force states.
        let result=try inner.commit(candidate.inner,token:inner.token)
        var t=candidate.forces.state.tyres
        t.suspension=result.suspension
        t.tyres.front.wheel=result.pose.frontWheel;t.tyres.rear.wheel=result.pose.rearWheel
        memory = .init(controls:candidate.forces.state.controls,tyres:t,ax:candidate.forces.state.ax,ay:candidate.forces.state.ay)
        revision+=1;return result
    }
    func retire(_ requested:Token)->Bool{
        guard active,requested==token,inner.retire(inner.token)else{return false}
        active=false;return true
    }
}
