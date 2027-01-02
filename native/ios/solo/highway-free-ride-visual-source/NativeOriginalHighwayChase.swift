import Foundation

/// Original single stock standalone Arcade Chase at a committed source tick.
/// Source world.js:750–798,960–1031,1102,1123–1125; chase-mount.js,
/// drive-camera.js, nitro-view.js, mountain-camera.js. Read-only presentation
/// owner; no input, physics, HUD authority, GPU queue or arbitrary camera mode.
struct NativeOriginalHighwayChase {
    enum Failure:Error,Equatable {case wrongOwner,invalidFrame,staleProposal,retired}
    struct Pose:Equatable {
        let position,quaternion,euler:[Double]
        let fov,horizon,sourceHorizon,sun,scale,grade,flow:Double
        let projection,viewInverse:[Double]
        let cameraAir,shock,kick,cue:Double
        let mount:MountPose
    }
    struct MountPose:Equatable {
        let yaw,lane,shoulder,distance,height,lens,horizon:Double
        let armed:Bool
    }
    struct Proposal {
        let pose:Pose
        fileprivate let owner:UUID,base:UInt64,next:State
    }
    fileprivate struct Spring {
        var value=0.0,target=0.0,rate=0.0
        mutating func set(_ x:Double){value=x;target=x;rate=0}
        mutating func step(_ to:Double,_ w:Double,_ dt:Double){
            let from=target,dy=value-from,v=rate
            if to==from&&dy==0&&v==0{return}
            let wd=w*dt,fall=exp(-wd),one = -expm1(-wd),speed=(to-from)/dt
            value=from+(dy+(v+w*dy)*dt)*fall+speed*(dt*(1+fall)-2*one/w)
            rate=(v-(v+w*dy)*wd)*fall+speed*(one-wd*fall)
            target=to
            if abs(value-to)<1e-8&&abs(rate)<1e-7{set(to)}
        }
    }
    fileprivate struct Mount {
        var aim=Spring(),rail=Spring(),pace=Spring(),load=Spring(),side=Spring(),bank=Spring()
        var ready=false,armed=false,recovering=false,inFlight=false
        var distance=0.0,height=0.0,lens=0.0,shoulder=0.0,horizon=0.0,yaw=0.0,lane=0.0
        var clock=0.0,s=0.0,x=0.0,speed=0.0,w=0,h=0
        mutating func off(){ready=false;armed=false}
        mutating func update(_ p:HighwayFreeRideSourceRide.Snapshot,dt:Double,heading:Double,lane:Double,w:Int,h:Int,reset initial:Bool){
            let m=p.ground.motion,q=p.ground.suspension,v=abs(m.v),velocity=smooth(4,64,v),ss=m.s,xx=m.x,now=p.events.time
            let air=p.crest.airborne||p.crest.airY>0.14||max(abs(q.tumbleRoll),abs(q.tumblePitch))>0.24
            var reset=initial || !ready || !dt.isFinite || dt<0 || dt>0.16 || now<clock || now-clock>0.28 || max(abs(ss-s),abs(xx-x))>max(14,dt*(v+18)*2)
            let resized=self.w != w || self.h != h,keepAirYaw = !reset && resized && air && inFlight
            reset=reset||resized
            if !reset&&dt==0{return}
            if reset{
                let takeoff=keepAirYaw ? yaw:heading
                recovering=air;yaw=angle(takeoff);aim.set(takeoff);rail.set(lane);pace.set(velocity);load.set(0);side.set(0);bank.set(0)
                ready=true;self.w=w;self.h=h
            }else{
                if air && !inFlight{aim.set(yaw)}
                let target=aim.target+(air ? 0:angle(heading-aim.target))
                aim.step(target,16-5*velocity,dt);rail.step(lane,23-6*velocity,dt);pace.step(velocity,6.6,dt)
                let moving=smooth(0.3,4,v)
                load.step(air ? 0:clamp(p.ground.force.ax/10,-1,1)*moving,8.5,dt)
                side.step(air ? 0:clamp(p.ground.force.ay/11,-1,1)*moving,7.5,dt)
                bank.step(air ? 0:clamp(q.roll,-0.17,0.17)*0.16,7,dt)
            }
            speed=v;clock=now;s=ss;x=xx;armed=true
            let railCap=w<h ? 0.52:1.04
            self.lane=lane+clamp(rail.value-lane,-railCap,railCap)
            let cap=0.31-0.15*velocity,a=air ? angle(aim.value):angle(heading+clamp(angle(aim.value-heading),-cap,cap))
            if air{recovering=true;yaw=a}
            else if !reset{
                let delta=angle(a-yaw),limit=(recovering ? 2.6:5.7-0.85*velocity)*dt
                yaw=angle(yaw+clamp(delta,-limit,limit));if recovering{recovering=abs(delta)>limit}
            }else{yaw=a}
            inFlight=air
            shoulder = -0.32*side.value;horizon=bank.value
            distance=0.90*pace.value+0.49*load.value;height=0.10*pace.value+0.12*max(0,-load.value);lens=2.8*pace.value+0.64*load.value
        }
        var pose:MountPose{.init(yaw:yaw,lane:lane,shoulder:shoulder,distance:distance,height:height,lens:lens,horizon:horizon,armed:armed)}
    }
    fileprivate struct RoadMount {
        var phase=0.0,displayInterval=1.0/60,energy=0.0
        var x=0.0,y=0.0,pitch=0.0,roll=0.0
        // In the exact Highway (city=false) source branch road load, lift,
        // sway/plunge/lean springs and roadPulse contact remain zero; source
        // Arcade has no roadPulse/roadKick and non-city does not add impact
        // impulses here. Actual world kick/shock are retained separately.
        static func hash(_ i:Int)->Double {
            var h=UInt32(truncatingIfNeeded:i)&*0x68e31da4
            h=(h^(h>>16))&*0x1b56c4e9
            return Double(Int32(bitPattern:h^(h>>15)))/2147483648
        }
        static func noise(_ t:Double)->Double {let n=Int(floor(t)),u=t-Double(n),a=hash(n);return a+(hash(n+1)-a)*(u*u*(3-2*u))}
        mutating func advance(_ p:HighwayFreeRideSourceRide.Snapshot,dt:Double,active:Bool,reset:Bool,visualBoost:Double){
            if reset || !active{displayInterval=1.0/60;energy=0;x=0;y=0;pitch=0;roll=0;if !active{return}}
            let v=abs(p.ground.motion.v),speed=smooth(12,68,v),airborne=p.crest.airborne||p.crest.airY>0.14,boost=clamp(visualBoost,0,1),step=clamp(dt,0,0.09)
            if step>0{displayInterval=follow(displayInterval,step,9,step)}
            let pressure=smooth(1.0/30,1.0/14,displayInterval)
            let power=airborne ? 0:min(1.28,speed*(1+0.12*boost))
            energy=follow(energy,power,airborne ? 14:power>energy ? 3.2:5.1,step)
            phase+=step*(0.62+0.49*speed+0.035*boost)
            let t=phase,e=energy
            let swell=Self.noise(t*3.1+27)*(1-0.30*pressure),tread=Self.noise(t*9.7+153)*(1-0.85*pressure),flutter=Self.noise(t*16.8+58)*(1-pressure)
            let side=Self.noise(t*5.7+17)*(1-0.65*pressure),lean=Self.noise(t*2.7+71)*(1-0.25*pressure),bob=e*(0.54*swell+0.38*tread+0.18*flutter)
            y=0.031*bob;x=0.012*e*(0.71*side+0.29*lean);pitch=e*(0.00185*swell+0.00115*tread+0.00036*flutter);roll=0.00195*e*(0.67*lean+0.33*side)
        }
    }
    fileprivate struct State {
        var mount=Mount(),road=RoadMount()
        var chaseX=0.0,land=0.0,yaw=0.0,tilt=0.0,elasticity=0.0,kick=0.0,kickRate=0.0,shock=0.0,shockRate=0.0,air=0.0,flow=0.0,cue=0.0
        var impacts=0,landings=0,lastTick:Int?,lastTime:Double?
        var lastSnapshot:HighwayFreeRideSourceRide.Snapshot?
    }
    private var state=State(),retired=false
    private let owner=UUID()
    private var epoch:UInt64=0
    let generation:UUID
    let reduced:Bool
    init(generation:UUID,reduced:Bool){self.generation=generation;self.reduced=reduced}
    mutating func retire(){retired=true}
    func prepare(_ p:HighwayFreeRideSourceRide.Snapshot,generation:UUID,displayDelta dt:Double,width w:Int,height h:Int)throws->Proposal {
        guard !retired,generation==self.generation,p.ground.vehicleID==31,p.ground.handling=="sport" else{throw Failure.wrongOwner}
        let m=p.ground.motion,q=p.ground.suspension,a=p.ground.assists,t=p.events.time,aspect=Double(w)/Double(h)
        guard epoch<UInt64.max,[dt,t,m.s,m.x,m.v,m.yaw,q.roll,q.pitch,q.deflection,a.nitro,p.crest.airY,p.events.impactSpeed,p.awards.comboTime].allSatisfy(\.isFinite),
              (0...0.1).contains(dt),(128...16384).contains(w),(128...16384).contains(h),(0.4...2.6).contains(aspect),m.s>=0,p.crest.airY>=0,
              q.tumblePitch==0,q.endRate==0,state.lastTick.map({p.ground.tick>=$0}) ?? true,state.lastTime.map({t>=$0}) ?? true,
              state.lastTick != p.ground.tick || state.lastSnapshot==p else{throw Failure.invalidFrame}
        var n=state;let changed=n.lastTick==nil,portrait=aspect<0.94,comfort=reduced ? 0.0:1.0
        let grade=atan((SoloHighwayRoute.height(m.s+1)-SoloHighwayRoute.height(m.s-1))*0.5)
        // Original main.js Arcade flow update; no match slipstream in scope.
        let target=min(1,Double(p.awards.combo)*0.2)*min(1,p.awards.comboTime)
        n.flow+=(target-n.flow)*(1-exp(-dt*3))
        if changed{n.chaseX=m.x;n.land=0;n.yaw=0;n.tilt=0;n.elasticity=0;n.kick=0;n.kickRate=0;n.shock=0;n.shockRate=0;n.impacts=p.events.hits;n.air=p.crest.airY;n.landings=p.crest.landings}
        if changed || reduced{n.cue=0}
        if !reduced{let target=clamp(a.nitro,0,1),rate=target>n.cue ? 10.5:8.25;n.cue+=(target-n.cue) * -expm1(-rate*clamp(dt,0,0.1))}
        if p.events.hits>n.impacts && !reduced{let power=clamp(p.events.impactSpeed/15,0.12,1);n.kickRate+=sign(m.x)*power*4.8;n.shockRate-=power*2.7};n.impacts=p.events.hits
        if p.crest.landings>n.landings && !reduced{n.shockRate-=q.touchSpeed != 0 ? clamp(0.245*q.touchSpeed,0.4,4.2):4.15};n.landings=p.crest.landings
        if reduced{n.kick=0;n.kickRate=0;n.shock=0;n.shockRate=0}
        let elapsed=min(dt,0.1),steps=Int(ceil(elapsed*120)),step=elapsed/Double(max(1,steps))
        for _ in 0..<steps{n.kickRate-=step*(16*n.kickRate+188*n.kick);n.shockRate-=step*(21*n.shockRate+363*n.shock);n.kick=clamp(n.kick+step*n.kickRate,-0.27,0.27);n.shock=clamp(n.shock+step*n.shockRate,-0.17,0.17)}
        n.land = -n.shock*6;n.air=damp(n.air,p.crest.airY,13,dt)
        let speed=clamp((m.v-25)/49,0,1)
        if changed{n.chaseX=m.x;n.yaw=0;n.tilt=0;n.elasticity=speed}
        n.elasticity=damp(n.elasticity,speed,3,dt);n.chaseX=damp(n.chaseX,m.x,14,dt)
        let nose=sin(m.yaw)*0.28,cinema = !reduced
        n.yaw=damp(n.yaw,nose,9,dt)
        if cinema{n.mount.update(p,dt:dt,heading:nose,lane:m.x,w:w,h:h,reset:changed)}else{n.mount.off()}
        let frameYaw=cinema ? n.mount.yaw:n.yaw
        n.tilt=damp(n.tilt,q.roll,5.5,dt)
        let span=portrait ? max(1.18,0.715/aspect):1,lensSpeed=cinema ? n.elasticity*0.46:n.elasticity
        let zoom=1+0.047+comfort*lensSpeed*0.082+comfort*(lensSpeed*0.137+n.cue*0.116+n.flow*0.032-n.land*0.07)
        let fov=2*atan(span*0.493*zoom)*180/Double.pi+(cinema ? n.mount.lens:0)
        let heave=comfort*(q.deflection*0.39+n.shock*0.75)
        let depth=(portrait ? 8.97:7.91)+comfort*(n.cue*0.58+n.air*0.27)+(cinema ? n.mount.distance:0),rail=cinema ? n.mount.lane+n.mount.shoulder:n.chaseX
        let lateral=clamp(rail-depth*sin(frameYaw)*0.49,-15.1,15.1),eye=min(3.84,2.79*span)
        var position=SIMD3(lateral+n.kick*0.74,eye+heave+n.air*0.94+(cinema ? n.mount.height:0)-depth*tan(grade)*0.89,depth)
        let horizon=(portrait ? 0.428:0.399)-n.air*0.012
        var euler=SIMD3(grade*0.81,-frameYaw,(cinema ? n.mount.horizon:n.tilt*0.43*comfort)+n.kick*0.064)
        var quat=Quaternion.eulerYXZ(euler)
        let sun=0.5+(0.082*sin(m.s*0.0047)+0.043*sin(m.s*0.0012)-frameYaw*0.83)/max(1,aspect)
        n.road.advance(p,dt:dt,active:!reduced,reset:changed,visualBoost:n.cue)
        if !reduced{position+=quat.rotate(SIMD3(0,n.road.y,0));position+=quat.rotate(SIMD3(n.road.x,0,0));quat=quat.mult(.init(x:sin(n.road.pitch/2),y:0,z:0,w:cos(n.road.pitch/2)));quat=quat.mult(.init(x:0,y:0,z:sin(n.road.roll/2),w:cos(n.road.roll/2)));euler=quat.eulerYXZ()}
        let scale=max(portrait ? 1.12:1.31,aspect*(1+abs(0.5-sun)*2.1)),sourceHorizon=1-horizon-tan(euler.x)*0.5/tan(fov*Double.pi/360)
        let near=0.1,far=520.0,baseTop=near*tan(Double.pi/180*0.5*fov),height=2*baseTop,width=aspect*height,left = -0.5*width,top=baseTop-height*(0.5-horizon),right=left+width,bottom=top-height
        let projection=[2*near/(right-left),0,0,0,0,2*near/(top-bottom),0,0,(right+left)/(right-left),(top+bottom)/(top-bottom),-(far+near)/(far-near),-1,0,0,-2*far*near/(far-near),0]
        let r=quat.rotate(.init(1,0,0)),u=quat.rotate(.init(0,1,0)),b=quat.rotate(.init(0,0,1))
        func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
        let view=[r.x,u.x,b.x,0,r.y,u.y,b.y,0,r.z,u.z,b.z,0,-dot(r,position),-dot(u,position),-dot(b,position),1]
        let pose=Pose(position:[position.x,position.y,position.z],quaternion:[quat.x,quat.y,quat.z,quat.w],euler:[euler.x,euler.y,euler.z],fov:fov,horizon:horizon,sourceHorizon:sourceHorizon,sun:sun,scale:scale,grade:grade,flow:n.flow,projection:projection,viewInverse:view,cameraAir:n.air,shock:n.shock,kick:n.kick,cue:n.cue,mount:n.mount.pose)
        let finiteGroups:[[Double]]=[pose.position,pose.quaternion,pose.euler,projection,view,[fov,sourceHorizon,sun,scale]]
        guard finiteGroups.allSatisfy({$0.allSatisfy(\.isFinite)}) else{throw Failure.invalidFrame}
        n.lastTick=p.ground.tick;n.lastTime=t;n.lastSnapshot=p
        return .init(pose:pose,owner:owner,base:epoch,next:n)
    }
    mutating func commit(_ p:Proposal)throws {guard !retired,p.owner==owner,p.base==epoch,epoch<UInt64.max else{throw Failure.staleProposal};epoch+=1;state=p.next}
    fileprivate struct Quaternion {
        let x,y,z,w:Double
        static func eulerYXZ(_ e:SIMD3<Double>)->Self {let c1=cos(e.x/2),c2=cos(e.y/2),c3=cos(e.z/2),s1=sin(e.x/2),s2=sin(e.y/2),s3=sin(e.z/2);return .init(x:s1*c2*c3+c1*s2*s3,y:c1*s2*c3-s1*c2*s3,z:c1*c2*s3-s1*s2*c3,w:c1*c2*c3+s1*s2*s3)}
        func mult(_ q:Self)->Self{.init(x:x*q.w+w*q.x+y*q.z-z*q.y,y:y*q.w+w*q.y+z*q.x-x*q.z,z:z*q.w+w*q.z+x*q.y-y*q.x,w:w*q.w-x*q.x-y*q.y-z*q.z)}
        func rotate(_ v:SIMD3<Double>)->SIMD3<Double>{let tx=2*(y*v.z-z*v.y),ty=2*(z*v.x-x*v.z),tz=2*(x*v.y-y*v.x);return .init(v.x+w*tx+y*tz-z*ty,v.y+w*ty+z*tx-x*tz,v.z+w*tz+x*ty-y*tx)}
        func eulerYXZ()->SIMD3<Double>{let m1=rotate(.init(1,0,0)),m2=rotate(.init(0,1,0)),m3=rotate(.init(0,0,1)),a=asin(-clamp(m3.y,-1,1));return abs(m3.y)<0.9999999 ? .init(a,atan2(m3.x,m3.z),atan2(m1.y,m2.y)):.init(a,atan2(-m1.z,m1.x),0)}
    }
}
private func clamp(_ x:Double,_ l:Double,_ h:Double)->Double{max(l,min(x,h))}
private func damp(_ a:Double,_ b:Double,_ k:Double,_ dt:Double)->Double{let t=1-exp(-k*dt);return (1-t)*a+t*b}
private func follow(_ a:Double,_ b:Double,_ k:Double,_ dt:Double)->Double{a+(b-a) * -expm1(-k*dt)}
private func smooth(_ a:Double,_ b:Double,_ x:Double)->Double{let u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)}
private func angle(_ a:Double)->Double{atan2(sin(a),cos(a))}
private func sign(_ x:Double)->Double{x>0 ? 1:x<0 ? -1:0}
