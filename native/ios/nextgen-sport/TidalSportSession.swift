import Foundation

/// One local 120Hz owner over one authored, immutable district. Reuses the
/// original stock ZXC31 Sport control/drive, tyre, suspension and signed
/// movement force stages. These are native free-world coordinates, not
/// the old periodic City tile archive or a scripted path follower.
@MainActor final class TidalSportSession {
    enum Failure:Error,Equatable {case unavailable,paused,stale,invalidInput,missingGround,unsupportedFlight,unsupportedCrest,unsupportedDrop,unresolvedWall}
    struct Lease:Equatable {fileprivate let epoch:UUID}
    struct Wheel:Equatable {
        let x,z,y:Double,section:String
    }
    /// Four fixed-size values, no array allocation in the simulation tick.
    struct WheelSet:Equatable {
        let frontLeft,frontRight,rearLeft,rearRight:Wheel
        var count:Int{4}
        subscript(i:Int)->Wheel {
            switch i{case 0:return frontLeft;case 1:return frontRight;case 2:return rearLeft;case 3:return rearRight;default:preconditionFailure("invalid wheel")}
        }
    }
    struct Flight:Equatable {
        var airborne=false,crest=false
        var velocity=0.0,downforce=0.0,elapsed=0.0,lastLanding = -12.0
        var launches=0,landings=0
        var lastClosing=0.0
    }
    struct Snapshot:Equatable {
        let ticks:Int,time,distance:Double
        let x,z,y,azimuth,mx,mz,slip,yawRate,grade,bank,pitch:Double
        let wheel:WheelSet,contacts:[String]
        let controls:CityControlsState,tyres:CityTyreState
        let longitudinal,lateral,ax,ay,impact,backTimer:Double
        let reverse:Bool
        let section:String
        let flight:Flight
        var speed:Double{hypot(mx,mz)}
    }
    let lease=Lease(epoch:UUID())
    private let mesh:TidalDistrictMesh,field:TidalWorldSurface,obstacles:TidalObstacleField
    private let controls:CityVehicleControls,tyres:CityVehicleTyres,motion:TidalSignedMotion
    private let airControls:TidalAirControls,flightTyres:TidalFlightTyres,suspension:PassSuspension
    private let obstacleRecords:[String:TidalDistrictMesh.Obstacle]
    private var active=true,reading=false
    private(set) var revision:UInt64=0
    private(set) var paused=true
    private(set) var snapshot:Snapshot
    private var hitBuffer=[TidalObstacleField.Hit]()
    private var recovery:(x:Double,z:Double,a:Double)
    static let step=1.0/120.0
    private static let wheelbase=2.705,track=1.75,frontWeight=0.465
    init(road:String="tidal-quay",fraction:Double=0.13)throws {
        let m=try TidalDistrictCompiler.compile(),f=try TidalWorldSurface(mesh:m),o=try TidalObstacleField(mesh:m)
        let map=try HAWorldTopology(HATidalSwitchyard.district())
        guard let r=m.roadSurfaces[road],fraction.isFinite,(0...1).contains(fraction),
              let p=map.pose(on:.init(road:road,reverse:false),meters:r.start+(r.end-r.start)*fraction)else{throw Failure.invalidInput}
        let a=atan2(p.forward.x,-p.forward.z)
        mesh=m;field=f;obstacles=o;obstacleRecords=Dictionary(uniqueKeysWithValues:m.obstacles.map{($0.id,$0)});controls=try CityVehicleControls();tyres=try CityVehicleTyres();motion=TidalSignedMotion(trig:.platform)
        airControls=try TidalAirControls();flightTyres=try TidalFlightTyres()
        suspension=try PassSuspension(vehicleID:31,mode:.init(handling:"sport",ruleset:StockPassMode.supportedRuleset,scope:"standalone-pass",stock:true))
        recovery=(p.point.x,p.point.z,a)
        snapshot=try Self.spawn(x:p.point.x,z:p.point.z,a:a,field:f,obstacles:o,ticks:0,time:0,distance:0,controls:.init())
        hitBuffer.reserveCapacity(16)
    }
    private func live(_ token:Lease)throws{guard active,!reading,token==lease else{throw Failure.unavailable}}
    func resume(_ token:Lease)throws{try live(token);paused=false}
    func pause(_ token:Lease)throws{try live(token);paused=true}
    func retire(_ token:Lease)throws{try live(token);paused=true;active=false;hitBuffer.removeAll()}
    /// Renderer can only read the exact world that owns this pose, at the
    /// active lease. No parallel legacy City cache is admitted.
    func withFrame<T>(_ token:Lease,tick:Int,revision expected:UInt64,_ read:(TidalDistrictMesh,Snapshot)throws->T)throws->T {
        try live(token);guard tick==snapshot.ticks,expected==revision else{throw Failure.stale}
        reading=true;defer{reading=false}
        return try read(mesh,snapshot)
    }
    private static func angle(_ a:Double)->Double{atan2(sin(a),cos(a))}
    private static func ground(_ field:TidalWorldSurface,_ obstacles:TidalObstacleField,_ x:Double,_ z:Double,_ altitude:Double)throws->(y:Double,gx:Double,gz:Double,kind:TidalWorldSurface.Kind,section:String) {
        guard let q=field.contact(x:x,z:z),q.normal.y>0.001 else{throw Failure.missingGround}
        if let p=obstacles.platformSupport(x:x,z:z,altitude:altitude),p.y>q.height{return (p.y,0,0,.pedestrian,p.id)}
        return(q.height,-q.normal.x/q.normal.y,-q.normal.z/q.normal.y,q.kind,q.sectionID)
    }
    private static func wheelSamples(x:Double,z:Double,y:Double,a:Double,field:TidalWorldSurface,obstacles:TidalObstacleField)throws->WheelSet {
        let sn=sin(a),cs=cos(a)
        func sample(_ i:Int)throws->Wheel{
            let side=i&1 != 0 ? 1.0:-1.0
            let longitudinal=wheelbase*((i<2 ? 1.0:0)-frontWeight),lateral=side*track*0.5
            let wx=x+cs*lateral+sn*longitudinal,wz=z+sn*lateral-cs*longitudinal
            let g=try ground(field,obstacles,wx,wz,y)
            return .init(x:wx,z:wz,y:g.y,section:g.section)
        }
        return try .init(frontLeft:sample(0),frontRight:sample(1),rearLeft:sample(2),rearRight:sample(3))
    }
    private static func body(_ x:Double,_ z:Double,_ y:Double,_ a:Double)->TidalObstacleField.Body{
        .init(center:.init(x,y,z),right:.init(cos(a),sin(a)),forward:.init(sin(a),-cos(a)),halfWidth:1.14,halfLength:2.38,height:1.35)
    }
    private static func spawn(x:Double,z:Double,a:Double,field:TidalWorldSurface,obstacles:TidalObstacleField,ticks:Int,time:Double,distance:Double,controls:CityControlsState,flight:Flight = .init())throws->Snapshot{
        let g=try ground(field,obstacles,x,z,-100)
        guard g.kind == .road else{throw Failure.missingGround}
        var hits=[TidalObstacleField.Hit]();obstacles.overlaps(body(x,z,g.y,a),into:&hits);guard hits.isEmpty else{throw Failure.unresolvedWall}
        let wheels=try wheelSamples(x:x,z:z,y:g.y,a:a,field:field,obstacles:obstacles)
        var clean=CityControlsState();clean.assists.tank=controls.assists.tank;clean.assists.empty=controls.assists.empty
        return .init(ticks:ticks,time:time,distance:distance,x:x,z:z,y:g.y,azimuth:a,mx:0,mz:0,slip:0,yawRate:0,grade:0,bank:0,pitch:0,wheel:wheels,contacts:[],controls:clean,tyres:.init(),longitudinal:0,lateral:0,ax:0,ay:0,impact:0,backTimer:0,reverse:false,section:g.section,flight:flight)
    }
    /// Explicit same-owner recovery; preserves distance, fuel and clock.
    /// No progression or teleport triggered by renderer or failed tick.
    func recover(_ token:Lease)throws->Snapshot{
        try live(token)
        var reset=Flight();reset.launches=snapshot.flight.launches;reset.landings=snapshot.flight.landings
        let n=try Self.spawn(x:recovery.x,z:recovery.z,a:recovery.a,field:field,obstacles:obstacles,ticks:snapshot.ticks,time:snapshot.time,distance:snapshot.distance,controls:snapshot.controls,flight:reset)
        guard revision<UInt64.max else{throw Failure.stale}
        revision+=1;snapshot=n;return n
    }
    func advance(_ command:PassAssistCommand,lease token:Lease)throws->Snapshot{
        try live(token);guard !paused else{throw Failure.paused}
        guard command.steer.isFinite,(-1...1).contains(command.steer),[command.throttle,command.brake,command.handbrake].allSatisfy({$0.isFinite&&(0...1).contains($0)})else{throw Failure.invalidInput}
        let old=snapshot,dt=Self.step
        guard old.ticks<Int.max,revision<UInt64.max else{throw Failure.invalidInput}
        let g=try Self.ground(field,obstacles,old.x,old.z,old.y)
        let cs=cos(old.azimuth),sn=sin(old.azimuth)
        let slope=g.gx*sn-g.gz*cs,cross=g.gx*cs+g.gz*sn
        let speed=old.speed
        var normal=0.0,launchGravity=0.0
        if !old.flight.airborne && speed>=4 {
            let span=min(9,max(4.5,0.104*speed)),dx=old.mx*span/speed,dz=old.mz*span/speed
            let f=try Self.ground(field,obstacles,old.x+dx,old.z+dz,old.y),b=try Self.ground(field,obstacles,old.x-dx,old.z-dz,old.y)
            let grade=(f.y-b.y)/(2*span),q=speed/span
            normal=(f.y+b.y-2*g.y)*q*q/pow(1+grade*grade,1.5)
            if speed>14 && normal < -(9.81+0.00028*speed*speed)*0.985{launchGravity=9.81+0.00028*speed*speed}
        }
        let overlap=command.brake>=0.72 && old.controls.drivetrain.gear==1 && !command.nitro && command.handbrake<0.08 && command.throttle>=0.72
        let hold=command.brake>0.32 && speed<0.36 && !overlap ? old.backTimer+dt:0
        var reverse=old.reverse
        if hold>0.38{reverse=true}
        if reverse && speed<0.4 && (command.brake<0.15 || overlap){reverse=false}
        let cmd=reverse ? PassAssistCommand(steer:command.steer,throttle:command.brake,brake:command.nitro ? 1:command.throttle,handbrake:command.handbrake,nitro:false):command
        let u=old.mx*sn-old.mz*cs,w=old.mx*cs+old.mz*sn,rebase=abs(u-old.longitudinal)>3
        let frame=PassMotionState(v:u,vx:w,x:0,s:0,yaw:0,heading:0,slip:old.slip,longitudinal:u,lateral:w,frontWheel:rebase ? u:old.tyres.tyres.front.wheel,rearWheel:rebase ? u:old.tyres.tyres.rear.wheel,yawRate:old.yawRate,recovering:false)
        let prior=old.tyres.suspension,impact=max(0,old.impact-2.6*dt),street=g.kind != .soil
        let controlInput=CityControlsInput(observation:.init(body:frame,axPrevious:old.ax,ayPrevious:old.ay,frontLoad:prior.frontLoad,rearLoad:prior.rearLoad,airborne:old.flight.airborne),command:cmd,road:.init(free:true,citySport:true,streetClutch:street,practice:false,reverse:reverse,driverSport:true,speedAssist:1,lockAssist:1,counterAssist:1,overdrive:0,extraSoloNitro:0))
        let control=try old.flight.airborne ? airControls.candidate(state:old.controls,input:controlInput):controls.candidate(state:old.controls,input:controlInput)
        let tyreInput=CityTyreInput(body:frame,controls:control.state,road:.init(free:true,citySport:true,streetClutch:street,reverse:reverse,practice:false,airborne:old.flight.airborne,slope:slope,crossSlope:cross,normalAccel:normal,grip:street ? 1:0.86),axPrevious:old.ax,ayPrevious:old.ay,impact:impact)
        let extended=old.flight.airborne || prior.tumbleRoll != 0 || prior.bankRate != 0
        let force=try extended ? flightTyres.candidate(state:old.tyres,input:tyreInput,airV:old.flight.velocity,suspension:suspension):tyres.candidate(state:old.tyres,input:tyreInput)
        var nextTyres=force.state
        let moved=try motion.finish(initial:frame,source:.init(x:old.x,z:old.z,azimuth:old.azimuth),stationBefore:old.distance,crossSlope:cross,after:force.motion){u,w in
            try self.suspension.pureRollBodyContact(state:&nextTyres.suspension,radius:StockPassData.profiles[31].radius,longitudinal:u,lateral:w,grip:street ? 1:0.86)
        }
        var x=moved.x,z=moved.z,mx=moved.mx,mz=moved.mz,rate=moved.frame.yawRate,hitImpact=impact
        var selected=try Self.ground(field,obstacles,x,z,old.y)
        var flight=old.flight,y=old.y,grade=old.grade,bank=old.bank,pitch=old.pitch
        let now=old.time+dt,vy=g.gx*mx+g.gz*mz
        // Actual City free-motion wind exchange, after the signed displacement
        // and before the vertical solver. No tyre can steer the COM in air.
        if old.flight.airborne {
            let wind=min(1.8,max(0,(moved.frame.v*moved.frame.v)/2500))
            rate*=1-dt*(0.09+0.16*wind)
            nextTyres.suspension.bankRate+=dt*0.23*wind*sin(old.slip)
        }
        // Authored platforms are the only raised structure in this pilot.
        // Ordinary sidewalk/soil transitions use the original drop gate.
        let edge=g.section.hasSuffix(".platform") && g.section != selected.section
        let leaving=(edge && old.y-selected.y>0.12) || old.y+dt*vy-selected.y>0.115
        let crest = !edge && launchGravity>0 && now-flight.lastLanding>0.32 && !selected.section.hasSuffix(".platform")
        if !flight.airborne && (leaving || crest) {
            flight.airborne=true;flight.crest=crest;flight.launches+=1;flight.elapsed=0
            flight.velocity=crest ? max(vy,(selected.y-old.y)/dt)+min(0.45,max(0,nextTyres.suspension.heaveRate)):vy
            flight.downforce=crest ? launchGravity-9.81:0
            try suspension.liftOff(state:&nextTyres.suspension,grade:0)
        }
        if flight.airborne {
            flight.elapsed+=dt
            let gravity=9.81+flight.downforce
            y+=dt*(flight.velocity-0.5*gravity*dt);flight.velocity-=gravity*dt
            try suspension.airborneRotation(state:&nextTyres.suspension,input:.init(speed:hypot(mx,mz),airV:flight.velocity,grade:0))
            pitch=nextTyres.suspension.airPitch
            grade+=(pitch-grade)*(1-exp(-5.6*dt))
            // A low corner can land before the car's center; use the actual
            // source continuous pure-roll contact test, not a snap tolerance.
            let closing=selected.gx*mx+selected.gz*mz-flight.velocity
            if try selected.y<=old.y+0.34 && (suspension.pureRollTouches(state:nextTyres.suspension,height:y-selected.y,closing:closing)) {
                let impact=max(0,closing)
                if flight.elapsed>0.085 || impact>2 || !flight.crest{flight.landings+=1}
                flight.lastLanding=now;flight.lastClosing=impact;flight.airborne=false;flight.velocity=0
                let normal2=1+selected.gx*selected.gx+selected.gz*selected.gz
                let shock=impact/sqrt(normal2*gravity/9.81),impulse=min(impact/normal2,14)
                mx-=selected.gx*impulse;mz-=selected.gz*impulse
                let a=moved.azimuth,arrivalGrade=atan(selected.gx*sin(a)-selected.gz*cos(a))
                let loss=try suspension.touchdown(state:&nextTyres.suspension,input:.init(closing:shock,pitchError:pitch-arrivalGrade,slip:old.slip))
                let arrivalBank=atan(selected.gx*cos(a)+selected.gz*sin(a))
                nextTyres.suspension.rollRate+=min(0.55,max(-0.55,(bank-arrivalBank)*shock*0.38))
                mx*=1-loss;mz*=1-loss
            }
        }
        if !flight.airborne{y=selected.y;flight.velocity=0}
        var contacts=[String]()
        // Airborne wall/roof contacts require a qualified 3D hull/impulse;
        // never apply the upright wall solver to a rotated airborne body.
        if flight.airborne {
            guard y>=selected.y-0.1 else{throw Failure.unsupportedFlight}
            obstacles.overlaps(Self.body(x,z,y,moved.azimuth),into:&hitBuffer)
            guard hitBuffer.isEmpty else{throw Failure.unsupportedFlight}
        }
        // Requery corrected pose rather than applying stale overlaps. The
        // new hull's contact law is explicitly distinct from old tower SAT;
        // source mass and low speed restitution are retained.
        if !flight.airborne {
        for _ in 0..<8{
            obstacles.overlaps(Self.body(x,z,selected.y,moved.azimuth),into:&hitBuffer)
            guard let h=hitBuffer.first else{break}
            guard let object=obstacleRecords[h.id] else{throw Failure.unresolvedWall}
            let response=try TidalGroundedImpact.resolve(hit:h,obstacle:object,x:x,z:z,y:selected.y,a:moved.azimuth,mx:mx,mz:mz,rate:rate,roll:nextTyres.suspension.rollRate,pitch:nextTyres.suspension.pitchRate)
            x+=h.normal.x*(h.depth+1e-6);z+=h.normal.y*(h.depth+1e-6)
            mx=response.mx;mz=response.mz;rate=response.rate
            nextTyres.suspension.rollRate=response.rollRate;nextTyres.suspension.pitchRate=response.pitchRate
            if response.speed>0{hitImpact=max(hitImpact,min(1,max(0.22,response.speed/17)))}
            contacts.append(h.id)
            selected=try Self.ground(field,obstacles,x,z,selected.y)
        }
        obstacles.overlaps(Self.body(x,z,selected.y,moved.azimuth),into:&hitBuffer)
        guard hitBuffer.isEmpty else{throw Failure.unresolvedWall}
        y=selected.y
        }
        let wheels=try Self.wheelSamples(x:x,z:z,y:y,a:moved.azimuth,field:field,obstacles:obstacles)
        // Wheel plane only determines visual grade/bank in this pilot; the
        // real original suspension load remains the center-curvature solver.
        let front=(wheels[0].y+wheels[1].y)/2,rear=(wheels[2].y+wheels[3].y)/2
        let left=(wheels[0].y+wheels[2].y)/2,right=(wheels[1].y+wheels[3].y)/2
        if !flight.airborne {
            grade+=(atan((front-rear)/Self.wheelbase)-grade)*(1-exp(-25*dt))
            bank+=(atan((right-left)/Self.track)-bank)*(1-exp(-19*dt))
            pitch+=(grade-pitch)*(1-exp(-14*dt))
        }
        let v=hypot(mx,mz),heading=v>0.18 ? atan2(mx,-mz):moved.azimuth
        var slip=v>0.18 ? Self.angle(moved.azimuth-heading):0
        if reverse{slip=Self.angle(slip-(slip==0 ? 0:slip<0 ? -1:1)*Double.pi)}
        nextTyres.tyres.front.wheel=moved.frame.frontWheel;nextTyres.tyres.rear.wheel=moved.frame.rearWheel
        nextTyres.suspension.airPitch=pitch
        let next=Snapshot(ticks:old.ticks+1,time:old.time+dt,distance:moved.s,x:x,z:z,y:y,azimuth:moved.azimuth,mx:mx,mz:mz,slip:slip,yawRate:rate,grade:grade,bank:bank,pitch:pitch,wheel:wheels,contacts:contacts,controls:control.state,tyres:nextTyres,longitudinal:moved.frame.longitudinal,lateral:moved.frame.lateral,ax:force.forces.ax,ay:force.forces.ay,impact:hitImpact,backTimer:hold,reverse:reverse,section:selected.section,flight:flight)
        guard [next.x,next.z,next.y,next.speed,next.grade,next.bank].allSatisfy(\.isFinite) else{throw Failure.invalidInput}
        revision+=1;snapshot=next;return next
    }
}
