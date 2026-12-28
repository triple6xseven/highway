import Foundation

/// Value-only stock City force-input owner. The prior body frame and loads
/// come from the actual motion bridge/previous contact state. The result
/// does not change wheel speeds, tyre forces, suspension, pose or lease.
enum CityControlsError:Error,Equatable {case unsupportedScope,invalidState,invalidInput,unsupportedLineLock}
struct CityControlsState:Codable,Equatable {
    var assists=PassAssistState()
    var drivetrain=PassDrivetrainState()
}
struct CityControlsRoad:Decodable,Equatable {
    let free,citySport,streetClutch,practice,reverse,driverSport:Bool
    let speedAssist,lockAssist,counterAssist,overdrive,extraSoloNitro:Double
}
struct CityControlsObservation:Decodable,Equatable {
    let body:PassMotionState
    let axPrevious,ayPrevious,frontLoad,rearLoad:Double
    let airborne:Bool
}
struct CityControlsInput:Decodable,Equatable {
    let observation:CityControlsObservation
    let command:PassAssistCommand
    let road:CityControlsRoad
    init(observation:CityControlsObservation,command:PassAssistCommand,road:CityControlsRoad){
        self.observation=observation;self.command=command;self.road=road
    }
    // The existing motion preparation provides actual signed body frame,
    // remapped reverse command and street-clutch identity. No stale lease
    // is accepted here as authority: these are PURE force candidates; only
    // the outer motion/cache owner may later finish a step.
    init(prepared:CityMotionPrepared,axPrevious:Double,ayPrevious:Double,frontLoad:Double,rearLoad:Double){
        observation = .init(body:prepared.body,axPrevious:axPrevious,ayPrevious:ayPrevious,frontLoad:frontLoad,rearLoad:rearLoad,airborne:false)
        command=prepared.pedals.command
        let r=prepared.surface
        road = .init(free:r.free,citySport:r.citySport,streetClutch:r.streetClutch,practice:r.practice,reverse:r.reverse,
                     driverSport:true,speedAssist:1,lockAssist:1,counterAssist:1,overdrive:r.overdrive,extraSoloNitro:r.extraSoloNitro)
    }
}
struct CityControlsReceipt:Equatable {
    let state:CityControlsState
    let target,request,rescue,streetCorrection,rackStep,sprint:Double
}

/// The stock ZXC31 split-drift rack uses driftCaster, not the generic
/// cityCaster. City-specific correction, filtered pedals and transmission
/// power delivery are retained even on that split rack. No other profiles.
struct CityVehicleControls {
    private let rack=PassAssistData.profiles[31]
    private let setup=StockPassData.profiles[31]
    private let referenceTrig:PassReferenceTrig
    static let stepSeconds=1.0/120.0
    init(scope:CityVehicleSupportScope = .stockZxcSportClear,referenceTrig:PassReferenceTrig = .platform)throws{
        guard scope == .stockZxcSportClear,rack.name=="ZXC mobile",setup.name==rack.name,rack.splitDrift,!rack.driftPack,
              setup.driveFront==0,setup.turbo==0,PassAssistData.ruleset==CityVehicleSupportReference.ruleset,
              StockPassData.ruleset==CityVehicleSupportReference.ruleset else{throw CityControlsError.unsupportedScope}
        self.referenceTrig=referenceTrig
    }
    private func range(_ x:Double,_ r:ClosedRange<Double>)->Bool{x.isFinite&&r.contains(x)}
    private func unit(_ x:Double)->Double{min(1,max(0,x))}
    private func clamp(_ x:Double,_ lo:Double,_ hi:Double)->Double{min(hi,max(lo,x))}
    private func mix(_ x:Double,_ target:Double,_ gain:Double)->Double{x+(target-x)*gain}
    private func sign(_ x:Double)->Double{x==0 ? 0:x<0 ? -1:1}
    // Bounded finite V8 Math.hypot, same operation as City support and free
    // motion. Copyright 2019 V8 authors; core/physics/math/V8-LICENSE.txt.
    private func norm(_ a:Double,_ b:Double)->Double{
        let m=max(abs(a),abs(b));if m==0{return 0}
        let x=abs(a)/m,y=abs(b)/m;return sqrt(x*x+y*y)*m
    }
    private func gain(_ rate:Double,_ bits:UInt64)->Double{
        referenceTrig == .node24LinuxX64 ? Double(bitPattern:bits):1-exp(-rate*Self.stepSeconds)
    }
    private func valid(_ p:CityControlsState)->Bool{
        let a=p.assists,d=p.drivetrain
        return range(a.wheelAngle,-rack.lock...rack.lock) && range(a.steer,-1...1) &&
            [a.boost,a.brake,a.handbrake,a.nitro,a.tank,d.turbo].allSatisfy{range($0,0...1)} &&
            (1...setup.gears.count).contains(d.gear) && range(d.rpm,0...60_000) && range(d.shift,0...setup.shiftTime) &&
            range(d.torque,-1e7...1e7) && range(d.axleTorque,-1e8...1e8) && range(d.overrun,0...1e8)
    }
    /// A positive source line-lock requires a separate held-axle torque
    /// path and brake moment. Refuse it before controls/engine can advance.
    func candidate(state old:CityControlsState,input:CityControlsInput,dt:Double=1.0/120.0)throws->CityControlsReceipt{
        guard valid(old)else{throw CityControlsError.invalidState}
        let o=input.observation,b=o.body,r=input.road,c=input.command
        guard r.free,r.citySport,!r.practice,r.driverSport,r.speedAssist==1,r.lockAssist==1,r.counterAssist==1,r.overdrive==0,r.extraSoloNitro==0,
              !o.airborne,!b.recovering,(!r.reverse || !c.nitro)else{throw CityControlsError.unsupportedScope}
        guard dt==Self.stepSeconds,b.x==0,b.s==0,b.yaw==0,b.heading==0,b.longitudinal==b.v,b.lateral==b.vx,
              [b.v,b.vx,b.longitudinal,b.lateral,b.frontWheel,b.rearWheel].allSatisfy({range($0,-500...500)}),
              range(b.slip,-Double.pi...Double.pi),range(b.yawRate,-120...120),range(o.axPrevious,-1000...1000),range(o.ayPrevious,-1000...1000),
              [o.frontLoad,o.rearLoad].allSatisfy({range($0,0...1e7)}),range(c.steer,-1...1),
              [c.throttle,c.brake,c.handbrake].allSatisfy({range($0,0...1)})else{throw CityControlsError.invalidInput}
        let lineLock = !r.reverse && old.drivetrain.gear==1 && !c.nitro && c.handbrake<0.08 && c.throttle>=0.72 && c.brake>=0.72 && o.frontLoad>0 && o.rearLoad>0
            ? unit((7-norm(b.longitudinal,b.lateral))/3):0
        guard lineLock==0 else{throw CityControlsError.unsupportedLineLock}
        var next=old,a=old.assists,d=old.drivetrain
        let street = !r.reverse,steer=c.steer
        let speed=street ? 0.83:0.91,lock=0.14,counter=0.74
        let travel=b.v*b.v
        let limit=rack.lock*(1-lock)*(1-speed*travel/(travel+135))
        let catchAngle=steer*b.slip<0 ? unit(abs(b.slip)*2.5):0
        let request=steer*(limit+(rack.lock-limit)*catchAngle)
        let unwind=clamp(0.42*b.heading,-0.075,0.075)*unit(1-4*abs(steer))
        let reaction=(b.slip+0.13*b.yawRate+unwind)*counter*unit((b.v-2)/6)
        let rescue=street ? unit((abs(b.slip)-0.105)*4)*unit((b.v-5)/9)*(1-unit(c.handbrake)):0
        let correcting=street && r.streetClutch ? unit(rescue*(1-steer*sign(b.slip))):0
        let streetCorrection=street ? 1-(0.37-0.24*correcting)*unit(abs(b.slip)*3.2):1
        let recovery=rescue*(0.18*b.slip+0.043*b.yawRate)*(1-0.55*catchAngle)
        var target=clamp(request-recovery-reaction*streetCorrection*(1-0.65*abs(steer)),-rack.lock,rack.lock)
        // Actual stock splitDrift Sport branch. Reverse disables caster.
        if !r.reverse && b.longitudinal>=3 && o.rearLoad != 0 {
            let u=b.longitudinal,slip=abs(b.slip)
            let align=unit((slip-0.026)*8.4+abs(b.yawRate)*0.24)*unit((u-3)/7)
            let front=rack.wheelbase*(1-rack.frontWeight)
            let flow=referenceTrig.atan2(b.lateral+front*b.yawRate,u),rate=b.yawRate-o.ayPrevious/max(6,u)
            let effort=steer*0.173*(1+0.26*(1-abs(steer)))*(1-0.077*unit((u-25)*0.033))
            let caster=flow+effort-0.106*rate-b.slip*(0.01+0.13*unit((slip-0.36)*4.5))
            target=clamp(target+(caster-target)*align,-rack.lock,rack.lock)
        }
        if !r.reverse && o.rearLoad>0 && b.longitudinal>3 && abs(b.slip)>0.035{
            let slide=unit((abs(b.slip)-0.035)*5.5)*unit((b.longitudinal-3)/7)
            target+=0.14*slide*(request-target)
        }
        let rackStep=rack.steeringRate*dt*(1+0.19*rescue)*1.46
        // citySport stays true even in reverse: rack STEP is still 1.46,
        // but the source `street` boolean selects 29 instead of 36 here.
        a.wheelAngle+=clamp((target-a.wheelAngle)*min(1,dt*(street ? 36:29)),-rackStep,rackStep)
        a.steer=clamp(a.wheelAngle/rack.lock,-1,1)
        let brake=unit(c.brake),gas=c.nitro && brake==0 ? 1:unit(c.throttle)
        a.boost=mix(a.boost,gas*(1-brake)*(1-0.14*rescue),gain(36,0x3fd0966f2c7907f6))
        a.brake=mix(a.brake,brake,gain(32,0x3fcdf60f69d27588))
        a.handbrake=mix(a.handbrake,unit(c.handbrake),gain(26,0x3fc8ef42e5c6312c))
        if !c.nitro || brake != 0{a.empty=false;a.tank=min(1,a.tank+dt/15)}
        let burning=c.nitro && brake==0 && !a.empty && a.tank>0
        if burning {a.tank=max(0,a.tank-dt/3.3);if a.tank<1e-8{a.tank=0;a.empty=true}}
        a.nitro=mix(a.nitro,burning ? 1:0,gain(18,0x3fc1d4522eec8c80))

        // Source drivetrain consumes the filtered channels and actual
        // previous equivalent wheel speeds (including x10 wheel rebase).
        let scale=30/Double.pi*setup.finalDrive/setup.radius
        let base=max(0,b.longitudinal)*scale
        let driven=max(0,b.frontWheel*setup.driveFront+b.rearWheel*(1-setup.driveFront))
        var gear=d.gear
        d.shift=max(0,d.shift-dt)
        if d.shift==0 {
            while gear<setup.gears.count && setup.gears[gear-1]*base>setup.redline*0.954{gear+=1}
            while gear>1 && setup.gears[gear-2]*base<setup.redline*0.77{gear-=1}
            if gear != d.gear{d.shift=setup.shiftTime};d.gear=gear
        }
        let ratio=setup.gears[gear-1],clutch=setup.idle+a.boost*(0.34*setup.redline-setup.idle)
        let revs=max(clutch,driven*scale*ratio)
        d.rpm+=(clamp(revs,setup.idle,setup.redline)-d.rpm)*gain(30,0x3fcc5041854df7d4)
        let limiter=clamp((setup.redline-revs)/(0.035*setup.redline),0,1)
        d.turbo+=(a.boost-d.turbo) // stock ZXC turbo=0, source multiplies by 1
        let throttle=setup.torque*PassDrivetrain.torqueFraction(setup.curve,rpm:d.rpm)*1*a.boost
        let spin=(driven-b.longitudinal)/max(4,abs(b.longitudinal)),traction=1-0.70*clamp((spin-0.095)*4,0,1)
        let sprint=1.72+0.21*clamp((abs(b.longitudinal)-18)/27,0,1)
        d.torque=throttle*limiter*traction*(d.shift != 0 ? 0.09:1)*sprint*(1+0.93*a.nitro+0*0)
        d.axleTorque=d.torque*ratio*setup.finalDrive*setup.efficiency
        if r.reverse{
            let backing=max(0,-b.longitudinal)
            d.torque = -0.47*throttle*clamp((10-backing)*0.6,0,1)
            d.axleTorque=d.torque*ratio*setup.finalDrive*setup.efficiency
            d.rpm+=((setup.idle+backing*265)-d.rpm)*min(1,dt*24)
        }
        d.overrun=setup.engineBrake*ratio*setup.finalDrive*(1-a.boost)*clamp((d.rpm-setup.idle)/(setup.redline-setup.idle),0,1)*(d.shift != 0 ? 0.1:1)/setup.radius
        next.assists=a;next.drivetrain=d
        guard valid(next)else{throw CityControlsError.invalidState}
        return .init(state:next,target:target,request:request,rescue:rescue,streetCorrection:streetCorrection,rackStep:rackStep,sprint:sprint)
    }
}
