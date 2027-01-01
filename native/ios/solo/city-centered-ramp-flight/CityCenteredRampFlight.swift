import Foundation

/// Isolated centered stock City ramp vertical-phase oracle, not an active
/// simulation, City travel, collision or landing owner. External certified
/// motion and authentic ordered prior/next support are RECEIVED as values.
/// No flags, leases, propulsion, steering, wall or traffic are changed.
/// Runtime City must keep its unsupportedFlight/owner/ramp gates intact.
struct CityCenteredRampFlight {
    enum Failure:Error,Equatable {case invalidInput,unsupportedScope,unsupportedCrest,unsupportedOffset,unsupportedAxes,unsupportedDrop}
    struct Floor:Equatable {
        let y,gx,gz:Double
        let structureSerial,rampID:Int?
        let banked:Bool
        fileprivate func validate()throws{
            guard [y,gx,gz].allSatisfy(\.isFinite),(-100...500).contains(y),abs(gx)<=4,abs(gz)<=4,
                  structureSerial.map({(0..<1369).contains($0)}) ?? true,
                  rampID.map({CitySourceRampData.ramps.indices.contains($0)}) ?? true
            else{throw Failure.invalidInput}
            guard !banked else{throw Failure.unsupportedScope}
        }
    }
    struct Vertical:Equatable {
        var altitude,airV,grade,bank,airPitch,flight,landAt,flightLength,launchAt,downforce:Double
        var launchX,launchZ:Double?
        var launch:String
        var landings:Int
        var airborne:Bool
    }
    struct Motion:Equatable {
        let x,z,mx,mz,azimuth,distance,slip,time,surfaceLaunch,kerbLift:Double
        let ridge,prototype,adrenaline,reverse:Bool
        let loose:Double
    }
    struct Result:Equatable {
        let vertical:Vertical,suspension:PassSuspensionState
        let mx,mz,airY,strut,strutRate:Double
        let tookOff,touchedDown:Bool
        let impact,loss:Double?
    }
    private let suspension:PassSuspension
    private let trig=PassReferenceTrig.node24LinuxX64
    static let step=1.0/120.0
    // Exact pinned Node response(rate)(1/120), fixed step, no new damping.
    private static let followAir=Double(bitPattern:0x3fa7582a3ad772b0)
    private static let followGrade=Double(bitPattern:0x3fc81278456cb570)
    private static let followBank=Double(bitPattern:0x3fc2be6006ffba10)
    private static let followPitch=Double(bitPattern:0x3fbc30b5504cc4b0)
    // Only the three actually captured centered source departures. Other
    // ramps and terrain drops/crests/off-axis lip impulses are NOT qualified.
    private static let departures:Set<Int>=[0,1,4]
    init()throws{
        try CitySourceRampFloor.qualify()
        let mode=try StockPassMode(handling:"sport",ruleset:StockPassMode.supportedRuleset,scope:"standalone-pass",stock:true)
        // Reuse the already audited standalone math component in isolation;
        // this initializer does not grant City support/flight permission.
        suspension=try PassSuspension(vehicleID:31,mode:mode)
    }
    private func clamp(_ x:Double,_ lo:Double,_ hi:Double)->Double{max(lo,min(hi,x))}
    // Same bounded norm as existing CityVehicleSupportReference.travelSpeed
    // (V8 FastMathHypot, BSD attribution in native/ios/core/physics/math/V8-LICENSE.txt).
    private func norm(_ x:Double,_ z:Double)->Double{
        let a=abs(x),b=abs(z),m=max(a,b)
        if m==0{return 0}
        let u=a/m,v=b/m
        return sqrt(u*u+v*v)*m
    }
    private func valid(_ q:Vertical,_ p:Motion,_ s:PassSuspensionState)throws {
        guard [q.altitude,q.airV,q.grade,q.bank,q.airPitch,q.flight,q.landAt,q.flightLength,q.launchAt,q.downforce,
               p.x,p.z,p.mx,p.mz,p.azimuth,p.distance,p.slip,p.time,p.surfaceLaunch,p.kerbLift,p.loose,
               s.tumbleRoll,s.tumblePitch,s.endRate,s.airPitch].allSatisfy(\.isFinite),
              q.launchX.map({$0.isFinite && abs($0)<=CityTileGrid.maxCoordinate}) ?? true,
              q.launchZ.map({$0.isFinite && abs($0)<=CityTileGrid.maxCoordinate}) ?? true,
              abs(p.x)<=CityTileGrid.maxCoordinate,abs(p.z)<=CityTileGrid.maxCoordinate,
              (-100...500).contains(q.altitude),abs(q.airV)<=500,abs(q.grade)<=4,abs(q.bank)<=4,abs(q.airPitch)<=4,
              q.flight>=0,q.landings>=0,q.landings<1_000_000_000,q.flightLength>=0,q.launchAt>=0,
              abs(p.mx)<=200,abs(p.mz)<=200,abs(p.azimuth)<=Double.pi,abs(p.slip)<=Double.pi,
              p.distance>=0,p.time>=0,p.surfaceLaunch>=0,p.kerbLift==0,s.airPitch==q.airPitch else{throw Failure.invalidInput}
        guard [s.roll,s.rollRate,s.pitch,s.pitchRate,s.tumbleRoll,s.tumblePitch,s.airPitch,s.deflection,s.heaveRate,
               s.touchSpeed,s.airTime,s.flightAngle,s.flightRate,s.bankRate,s.endRate,s.wheelImpulse,s.preLanding,
               s.landing,s.gradeForce,s.support,s.frontLoad,s.rearLoad,s.transfer].allSatisfy(\.isFinite),
              (-0.131...0.081).contains(s.deflection),abs(s.heaveRate)<=1000,
              s.touchSpeed>=0,s.airTime>=0,s.preLanding>=0,s.frontLoad>=0,s.rearLoad>=0,
              (0...3).contains(s.support),abs(s.wheelImpulse)<=0.09
        else{throw Failure.invalidInput}
        guard !p.ridge,!p.prototype,!p.adrenaline,!p.reverse,p.loose==0,q.downforce==0 else{throw Failure.unsupportedScope}
        // Retain genuine tiny rigid roll (Sunrise at pi has a real floating
        // cross-axis residue); never clamp/snap it to zero. Reject end flips
        // or substantial roll absent from these captured centered approaches.
        guard abs(s.tumbleRoll)<=0.01,s.tumblePitch==0,s.endRate==0 else{throw Failure.unsupportedAxes}
        if q.airborne {
            guard q.launchX != nil,q.launchZ != nil,CitySourceRampData.ramps.contains(where:{Self.departures.contains($0.id)&&$0.name==q.launch})
            else{throw Failure.unsupportedDrop}
        }
    }
    private func centeredLip(_ r:CitySourceRampFloor.Ramp,_ p:Motion,vy:Double)throws {
        guard Self.departures.contains(r.id),vy>0,Double(r.direction)*p.mz<0
        else{throw Failure.unsupportedDrop}
        // This is the original rampRoll early-return predicate, not a
        // substitute zero impulse. All three source routes actually hit it.
        // No side/end contact torque is implied outside this no-op branch.
        let setup=PassSuspensionData.profiles[31],arm=0.5*setup.track
        let offset=CityTileGrid.wrap(p.x-r.x),projected=arm*trig.cos(p.azimuth),along=trig.sin(p.azimuth),half=r.width*0.5
        if abs(along)>0.035 {
            let front=setup.wheelbase*(1-setup.frontWeight),rear = -setup.wheelbase*setup.frontWeight
            guard abs(offset)+abs(projected)+max(front,-rear)*abs(along)<half-0.14 else{throw Failure.unsupportedOffset}
        }else{
            guard abs(projected)<0.12 || abs(offset)+abs(projected)<half-0.14 else{throw Failure.unsupportedOffset}
        }
    }
    /// Exact pre-wall phase only; no wall response or post-wheel lifecycle.
    /// Caller must separately authenticate motion, source support, lease,
    /// actual collision/swept geometry and source selection. A number returned
    /// here cannot authorize an active takeoff or touchdown.
    func advance(vertical input:Vertical,motion p:Motion,suspension before:PassSuspensionState,
                 prior:Floor,next:Floor,dt:Double=Self.step)throws->Result {
        guard dt==Self.step else{throw Failure.invalidInput}
        try prior.validate();try next.validate();try valid(input,p,before)
        var q=input,s=before,mx=p.mx,mz=p.mz,tookOff=false,touchedDown=false
        var touchdownImpact:Double?,touchdownLoss:Double?
        let edge=prior.rampID != nil && next.rampID==nil ||
                 prior.structureSerial != nil && prior.structureSerial != next.structureSerial && next.rampID==nil
        let vy=prior.gx*mx+prior.gz*mz
        let leaving=edge && q.altitude-next.y>0.12 || q.altitude+dt*vy-next.y>0.115
        let crest = !edge && p.surfaceLaunch != 0 && p.time-q.landAt>0.32 && next.structureSerial==nil && next.rampID==nil
        if !q.airborne && (leaving || crest){
            guard !crest else{throw Failure.unsupportedCrest}
            guard let id=prior.rampID else{throw Failure.unsupportedDrop}
            let r=CitySourceRampData.ramps[id];try centeredLip(r,p,vy:vy)
            q.airborne=true;q.airV=vy;q.launchX=p.x;q.launchZ=p.z;q.launchAt=p.distance
            q.launch=r.name;q.flight=0;q.downforce=0;tookOff=true
            try suspension.liftOff(state:&s,grade:0) // preserve actual angular momentum
        }
        let oldY=q.altitude,g=PassSuspension.gravity+q.downforce
        if q.airborne {
            q.flight += dt
            q.altitude += dt*(q.airV-0.5*g*dt)
            q.airV -= g*dt
            try suspension.airborneRotation(state:&s,input:.init(speed:norm(mx,mz),airV:q.airV,grade:0))
            q.airPitch=s.airPitch
            q.grade += (q.airPitch-q.grade)*Self.followAir
            let closing=next.gx*mx+next.gz*mz-q.airV
            if next.y<=oldY+0.34,try suspension.pureRollTouches(state:s,height:q.altitude-next.y,closing:closing){
                guard !tookOff else{throw Failure.unsupportedDrop}
                let impact=max(0,closing)
                if q.flight>0.085 || impact>2 || q.launch != "Crest"{q.landings+=1}
                guard let x=q.launchX,let z=q.launchZ else{throw Failure.invalidInput}
                q.landAt=p.time;q.flightLength=norm(CityTileGrid.wrap(p.x-x),CityTileGrid.wrap(p.z-z))
                q.airborne=false;q.airV=0;touchedDown=true
                let normal2=1+next.gx*next.gx+next.gz*next.gz
                let shock=impact/sqrt(normal2*g/PassSuspension.gravity)
                let impulse=min(impact/normal2,14)
                mx-=next.gx*impulse;mz-=next.gz*impulse
                let grade=trig.atan(next.gx*trig.sin(p.azimuth)-next.gz*trig.cos(p.azimuth))
                let loss=try suspension.touchdown(state:&s,input:.init(closing:shock,pitchError:q.airPitch-grade,slip:p.slip))
                let contactBank=trig.atan(next.gx*trig.cos(p.azimuth)+next.gz*trig.sin(p.azimuth))
                s.rollRate+=clamp((q.bank-contactBank)*shock*0.38,-0.55,0.55)
                mx*=1-loss;mz*=1-loss
                touchdownImpact=impact;touchdownLoss=loss
            }
        }
        if !q.airborne {
            q.altitude=next.y;q.airV=0
            let sn=trig.sin(p.azimuth),cs=trig.cos(p.azimuth)
            q.grade += (trig.atan(next.gx*sn-next.gz*cs)-q.grade)*Self.followGrade
            let contactBank=trig.atan(next.gx*cs+next.gz*sn)
            q.bank += (contactBank-q.bank)*Self.followBank
            q.airPitch += (q.grade-q.airPitch)*Self.followPitch
            s.airPitch=q.airPitch
        }
        // Never set roll/pitch/heave/deflection arbitrarily. Original
        // suspension survives, and next actual motion owns spring settling.
        guard [q.altitude,q.airV,q.grade,q.bank,q.airPitch,s.deflection,s.heaveRate,mx,mz].allSatisfy(\.isFinite)
        else{throw Failure.invalidInput}
        return .init(vertical:q,suspension:s,mx:mx,mz:mz,airY:max(0,q.altitude-next.y),
                     strut:s.deflection,strutRate:s.heaveRate,tookOff:tookOff,touchedDown:touchedDown,
                     impact:touchdownImpact,loss:touchdownLoss)
    }
}
