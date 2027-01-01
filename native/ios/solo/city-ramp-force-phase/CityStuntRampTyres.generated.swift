// Isolated source-stunt qualification derivative. No active Tidal/City modification.
import Foundation
struct CityStuntRampTyres {
    private static let dt=1.0/120.0,g=9.81
    private let setup=StockPassTireData.profiles[31]
    private let springs=PassSuspensionData.profiles[31]
    private let inertia=PassSessionData.profiles[31].inertia
    private let trig:PassReferenceTrig
    init(scope:CityVehicleSupportScope = .stockZxcSportClear,referenceTrig:PassReferenceTrig = .platform)throws{
        guard scope == .stockZxcSportClear,setup.name=="ZXC mobile",springs.name==setup.name,
              setup.mass==springs.mass,setup.wheelbase==springs.wheelbase,setup.frontWeight==springs.frontWeight,
              setup.splitDrift,!setup.driftPack,setup.rearDriveGrip==1.61,setup.driveFront==0,setup.launchBite==0,
              [StockPassTireData.ruleset,PassSuspensionData.ruleset,PassSessionData.ruleset].allSatisfy({$0==CityVehicleSupportReference.ruleset})else{throw CityTyreError.unsupportedScope}
        trig=referenceTrig
    }
    private func clamp(_ x:Double,_ lo:Double,_ hi:Double)->Double{min(hi,max(lo,x))}
    private func range(_ x:Double,_ r:ClosedRange<Double>)->Bool{x.isFinite&&r.contains(x)}
    private var sprungRollInertia:Double{0.21*(springs.track*springs.track)+springs.cgHeight*springs.cgHeight}
    private var sprungPitchInertia:Double{0.10*(springs.wheelbase*springs.wheelbase)+springs.cgHeight*springs.cgHeight}
    private func valid(_ t:PassAxleMemory)->Bool{range(t.wheel,-500...500)&&range(t.flex,(-Double.pi/2)...(Double.pi/2))&&range(t.slide,0...1)}
    private func valid(_ q:PassSuspensionState)->Bool{
        [q.roll,q.pitch,q.rollRate,q.pitchRate,q.heaveRate,q.flightAngle,q.flightRate].allSatisfy{range($0,-1000...1000)} &&
        range(q.airPitch,-4...4) && range(q.deflection,-0.131...0.081) && range(q.touchSpeed,0...2500) && range(q.airTime,0...86400) &&
        range(q.wheelImpulse,-0.09...0.09) && range(q.preLanding,0...2500) && range(q.landing,0...(1.3*Self.g)) &&
        range(q.gradeForce,-1e7...1e7)&&range(q.support,0...3)&&range(q.frontLoad,0...1e7)&&range(q.rearLoad,0...1e7)&&range(q.transfer,-1e7...1e7)
    }
    private func validate(_ prior:CityTyreState,_ i:CityTyreInput,dt:Double)throws{
        let p=prior.suspension,b=i.body,c=i.controls.assists,d=i.controls.drivetrain,r=i.road
        guard valid(p),valid(prior.tyres.front),valid(prior.tyres.rear) else{throw CityTyreError.invalidState}
        guard r.free,!r.citySport,!r.practice,!r.reverse,i.burn==0,!b.recovering,p.tumblePitch==0,p.endRate==0,
              r.grip==1 || r.grip==0.86,(r.reverse ? d.axleTorque<=0:d.axleTorque>=0) else{throw CityTyreError.unsupportedScope}
        guard dt==Self.dt,b.x==0,b.s==0,b.yaw==0,b.heading==0,b.longitudinal==b.v,b.lateral==b.vx,
              [b.v,b.vx,b.frontWheel,b.rearWheel].allSatisfy({range($0,-500...500)}),range(b.slip,-Double.pi...Double.pi),range(b.yawRate,-100...100),
              range(r.slope,-4...4),range(r.crossSlope,-4...4),range(r.normalAccel,-1e7...1e7),
              range(i.axPrevious,-1000...1000),range(i.ayPrevious,-1000...1000),range(i.impact,0...1),
              range(c.wheelAngle,-PassAssistData.profiles[31].lock...PassAssistData.profiles[31].lock),range(c.steer,-1...1),
              [c.boost,c.brake,c.handbrake,c.nitro,c.tank].allSatisfy({range($0,0...1)}),range(d.axleTorque,-1e8...1e8),range(d.overrun,0...1e8)else{throw CityTyreError.invalidInput}
    }
    private func loadAxles(_ p:inout PassSuspensionState,_ input:CityTyreInput){
        let dt=Self.dt,g=Self.g,r=input.road,s=springs
        let slope=r.slope,cosine=1/sqrt(1+slope*slope)
        // Real source grade force and explicitly sampled City normalAccel,
        // NOT Pass vertical*speed² or a fabricated banked deck gravity.
        p.gradeForce = -s.mass*g*slope*cosine
        if p.preLanding>0{
            p.landing=min(1.3*g,p.preLanding*2)
            p.heaveRate-=min(3.35,p.preLanding*0.26);p.touchSpeed=p.preLanding;p.preLanding=0
        }
        p.airTime=0
        var accel=clamp(r.normalAccel,-g*1.8,g*2.35)
        let w=s.stiffness*1.22
        let spring=w*w*(0-p.deflection)
        let damper=2*s.damping*w*(p.heaveRate>0 ? 1.06:0.83)
        let sensed=spring-damper*p.heaveRate
        p.heaveRate+=dt*(sensed-clamp(accel,-g,g*1.72));p.deflection+=dt*p.heaveRate
        if p.deflection < -0.131{p.deflection = -0.131;p.heaveRate=max(0,p.heaveRate)}
        if p.deflection>0.081{p.deflection=0.081;p.heaveRate=min(0,p.heaveRate)}
        accel=0.70*accel+0.30*sensed
        let normal=clamp(g*cosine+accel+p.landing,0,3*g)
        p.support=normal/g
        if p.landing != 0 {p.landing *= trig == .node24LinuxX64 ? Double(bitPattern:0x3fed54cb029c9ff4):exp(-dt*s.stiffness)}
        let k=s.stiffness*s.stiffness,c=2*s.stiffness*s.damping
        let pitch=0.62*input.axPrevious*s.cgHeight+0.38*sprungPitchInertia*(k*p.pitch+c*p.pitchRate)
        let roll=0.62*input.ayPrevious*s.cgHeight+0.38*sprungRollInertia*(k*p.roll+c*p.rollRate)
        let front=clamp(s.frontWeight*normal-pitch/s.wheelbase,0.055*normal,0.945*normal)
        let support=p.tumbleRoll == 0 ? 1:clamp((cos(p.tumbleRoll)-0.33)/0.60,0,1)
        p.frontLoad=s.mass*front*support;p.rearLoad=s.mass*(normal-front)*support
        p.transfer=clamp(s.mass*roll/s.track,-0.48*s.mass*normal,0.48*s.mass*normal)*support
    }
    private func tyre(_ m:inout PassAxleMemory,_ q:PassSuspensionState,_ input:CityTyreInput,front:Bool,u:Double,v:Double)->PassAxleForces{
        let dt=Self.dt,g=Self.g,s=setup,p=input.controls.assists,d=input.controls.drivetrain,street = input.road.citySport && !input.road.reverse
        let load=front ? q.frontLoad:q.rearLoad
        let rest=s.mass*g*(front ? s.frontWeight:1-s.frontWeight)
        let fraction=front ? s.driveFront:1-s.driveFront,bias=front ? s.brakeBias:1-s.brakeBias,balance=front ? 1+s.balance:1-s.balance
        let total=q.frontLoad+q.rearLoad,skew=2*abs(q.transfer)/max(1,total)
        let loadFactor=clamp(1+0.10*(1-load/rest)-0.10*skew*skew,0.7,1.10)
        let wheel=m.wheel,scale=sqrt(u*u+12)
        let spinning=clamp((abs(wheel-u)/scale-0.14)*2,0,1)
        let lateralWork=v != 0,alpha=lateralWork ? trig.atan2(v,scale):v
        var response=0.0,recovery=1.0
        if lateralWork {
            let length=(front ? 0.46:0.68)*(0.67+0.33*s.mass/1460)
            let exponent = -dt*max(11,abs(u))/length
            let relaxation = trig == .node24LinuxX64 ? Node24RelaxationExp.evaluate(exponent) : exp(exponent)
            let k=1-relaxation,stored=m.flex
            response=(alpha*stored>0 ? stored:0)*(1-k)+k*alpha
        }
        let before=m.slide;var sliding=0.0
        if before != 0 || (abs(alpha)>0.087 && abs(u)>2){
            let scrub=clamp((abs(alpha)-0.087)*4.3,0,1)*clamp((abs(u)-2)/8,0,1)
            let gain:Double
            if trig == .node24LinuxX64{gain=Double(bitPattern:scrub>before ? 0x3fb85c933156a630:0x3fa3aa6b47d5f090)}
            else{gain=1-exp(-(scrub>before ? 12:4.7)*dt)}
            sliding=before+(scrub-before)*gain
            recovery-=sliding*(street ? (front ? 0.048:0.105):(front ? 0.063:0.086))
        }
        m.flex=load>0 ? response:0;m.slide=sliding
        let contact=load*s.grip*recovery*clamp(input.road.grip,0,2)*balance*loadFactor*(1-0.12*spinning)
        let bite = !front && !input.road.reverse ? (s.rearDriveGrip-1)*p.boost*(1-p.handbrake)*clamp(1-abs(alpha)*4,0,1):0
        let limit=bite != 0 ? contact*(1+bite):contact
        var corner=contact
        corner*=1+(front ? 0.075:-0.075)/balance // stock splitDrift Sport, even in reverse
        let stiffness=street ? (front ? 10.3:10.15):(front ? 9.5:10.4),shape=street ? 1.35:1.43
        let side=lateralWork ? -trig.sin(shape*trig.atan(stiffness*response)):-response
        let hand=front ? 0:p.handbrake
        var torque=d.axleTorque*fraction*(1-hand)*(1-(1-s.diff)*skew)
        // Actual rear-drive splitDrift clutch has priority over the generic
        // streetClutch branch. Reverse disables it, even when streetClutch
        // remains true in the original City road context.
        if !front && !input.road.reverse && torque>0 && total>0{
            let bend=clamp(abs(side)*1.8,0,1)
            let cap=limit*s.radius*(1.012-0.42*side*side+0.105*hand)
            let slip=clamp((wheel-u)/scale*5.7,0,1)
            let clutch=1-bend+bend*slip
            torque-=max(0,torque-cap)*clutch
        }
        let hydraulic=s.mass*g*1.63*bias*p.brake
        let service=hydraulic+d.overrun*fraction
        let brake=(input.road.airborne ? service:min(service,limit*(0.96-0.39*side*side)))+s.mass*g*hand
        let mass=0.024*s.mass,spring=10*limit/scale
        let free=wheel+dt*torque/(mass*s.radius)
        let stopping = -clamp(u*spring,-limit,limit)*dt/mass
        let braked=free+clamp(stopping-free,-brake*dt/mass,brake*dt/mass)
        let demand=spring*(braked-u)/(1+dt*spring/mass)
        let lateral=side*corner,sideDemand=side*limit
        let combined=demand*demand+sideDemand*sideDemand,share=combined>limit*limit ? limit/sqrt(combined):1
        let fx=demand*share,fy=lateral*share
        var next=braked-fx*dt/mass
        if brake>0 && next*free<0{next=0}
        m.wheel=next
        return .init(fx:fx,fy:fy,limit:limit,slip:alpha,longSlip:(next-u)/scale)
    }
    /// Original upright load -> both equivalent tyres -> yaw moment ->
    /// upright suspension. The final typed result is the actual input seam
    /// for x10 signed motion. It must not be applied if any stage refuses.
    func candidate(state old:CityTyreState,input:CityTyreInput,airV:Double,suspension:PassSuspension,dt:Double=1.0/120.0)throws->CityTyreReceipt{
        try validate(old,input,dt:dt)
        var next=old
        if input.road.airborne {
            try suspension.loadAxles(state:&next.suspension,input:.init(speed:abs(input.body.v),airV:airV,ax:input.axPrevious,ay:input.ayPrevious,airborne:true,road:.init(slope:input.road.slope,vertical:0)))
            next.suspension.preLanding=max(0,input.body.v*input.road.slope-airV)
        }else{loadAxles(&next.suspension,input)}
        let load=next.suspension,b=input.body,r=input.road,c=input.controls.assists
        // x10 is the authority for source stepVehicle's >3 wheel rebase;
        // overwrite only temporary equivalent wheel speeds, not flex/slide.
        next.tyres.front.wheel=b.frontWheel;next.tyres.rear.wheel=b.rearWheel
        let rearDistance=setup.wheelbase*setup.frontWeight,frontDistance=setup.wheelbase-rearDistance
        let cs=trig.cos(c.wheelAngle),sn=trig.sin(c.wheelAngle),u=b.longitudinal,w=b.lateral
        let spin=next.tyres.front.wheel+next.tyres.rear.wheel
        let side=w+frontDistance*b.yawRate
        let f=tyre(&next.tyres.front,load,input,front:true,u:u*cs+side*sn,v:side*cs-u*sn)
        let rear=tyre(&next.tyres.rear,load,input,front:false,u:u,v:w-rearDistance*b.yawRate)
        let frontY=f.fy*cs+f.fx*sn
        let ax=(f.fx*cs-f.fy*sn+rear.fx)/setup.mass,ay=(frontY+rear.fy)/setup.mass
        let moment=frontDistance*frontY-rearDistance*rear.fy
        let yawRate=b.yawRate+moment/inertia*dt
        let body = !r.airborne && (next.suspension.tumbleRoll != 0 || next.suspension.bankRate != 0)
        if r.airborne {
            try suspension.applyAirborneWheelImpulse(state:&next.suspension,radius:setup.radius,before:spin,after:next.tyres.front.wheel+next.tyres.rear.wheel)
        }else{
            try suspension.suspend(state:&next.suspension,input:.init(ax:ax,ay:ay,bodyContact:body))
        }
        guard valid(next.suspension),valid(next.tyres.front),valid(next.tyres.rear),range(yawRate,-120...120),
              [f.fx,f.fy,f.limit,f.slip,f.longSlip,rear.fx,rear.fy,rear.limit,rear.slip,rear.longSlip,ax,ay,moment].allSatisfy({$0.isFinite}),f.limit>=0,rear.limit>=0 else{throw CityTyreError.invalidState}
        let after=PassMotionAfterForces(ax:ax,ay:ay,gradeForce:load.gradeForce,frontLoad:load.frontLoad,rearLoad:load.rearLoad,yawRate:yawRate,
            frontWheel:next.tyres.front.wheel,rearWheel:next.tyres.rear.wheel,boost:c.boost,brake:c.brake,handbrake:c.handbrake,
            curvature:0,crossSlope:r.crossSlope,impact:input.impact,railGap:nil,airborne:r.airborne,modernDeflection:true,bodyContact:body,prototype:false,tumbleRoll:next.suspension.tumbleRoll,tumblePitch:0,burn:0)
        return .init(load:load,forces:.init(front:f,rear:rear,ax:ax,ay:ay,yawMoment:moment),state:next,motion:after)
    }
}
