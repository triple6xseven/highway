#if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
import Foundation

/// Actual grounded original Switchback camera input. The original source
/// excludes every lesson from LocalFlightPose; no speculative body remainder,
/// road pulse, jump, grade, banking, tall-wing (shape 28) or City impact mount.
struct NativeAcademyCameraSample:Equatable {
    let station,lateral,speed,heading,slip,yaw,roll,pitch,deflection,ax,ay:Double
    let gear,hits:Int
    let impactSpeed,nitro:Double
    init(_ snapshot:GroundedRideSnapshot)throws {
        let q=snapshot.ground,m=q.motion,s=q.suspension,h=snapshot.history
        guard q.vehicleID==31,q.handling=="sport",q.tick==h.ticks,snapshot.crest==nil,h.railGap==nil,
              s.airPitch==0,s.tumbleRoll==0,s.tumblePitch==0,s.airTime==0,
              h.hits>=0,[m.s,m.x,m.v,m.heading,m.slip,m.yaw,s.roll,s.pitch,s.deflection,q.force.ax,q.force.ay,h.impactSpeed,q.assists.nitro].allSatisfy(\.isFinite),
              m.s>=0,abs(m.x)<=8.4,m.v>=0,(0...1).contains(q.assists.nitro)else{throw NativeAcademySourceCamera.Failure.invalidSample}
        station=m.s;lateral=m.x;speed=m.v;heading=m.heading;slip=m.slip;yaw=m.yaw;roll=s.roll;pitch=s.pitch;deflection=s.deflection;ax=q.force.ax;ay=q.force.ay;gear=q.drivetrain.gear;hits=h.hits;impactSpeed=h.impactSpeed;nitro=q.assists.nitro
    }
}
/// Exact source main.js flow expression. One physical adapter calls once per
/// accepted original-style scheduler batch (not once per fixed tyre tick or
/// per drawable). Source terminal path returns before this expression.
struct NativeAcademySourceFlow {
    private(set) var value=0.0
    mutating func reset(){value=0}
    mutating func advance(dt:Double,started:Bool,terminal:Bool,drifting:Bool,multiplier:Int){
        guard started,!terminal,dt.isFinite,dt>=0,(1...5).contains(multiplier)else{return}
        value+=((drifting ? min(1,0.22+0.17*Double(multiplier)):0)-value)*(1-exp(-dt*3))
    }
}
/// One presentation state for the real Stage renderer. No physics or input
/// authority, timer, display link, new drawable, Camera layer or second queue.
/// Source files: world.js, chase-mount.js, drive-camera.js, nitro-view.js,
/// drift-track.js. Explicitly stock ZXC31 and original optics off.
struct NativeAcademySourceCamera {
    enum Failure:Error,Equatable {case invalidSample,invalidFrame,staleFrame}
    enum View:String,Codable {case chase,close,bonnet,cockpit} // actual Stage uses Chase only; geometry controls tested separately
    struct Look:Codable,Equatable {let yaw,pitch:Double}
    struct Pose:Equatable {
        let eye,right,up,back:SIMD3<Double>
        let fov,screenHorizon,shaderHorizon,sun,scale:Double
        let glProjection:[Double]
        let frameYaw,sourceDt:Double
        let changed:Bool
        let railBase,cue,nitro,flow,kick,shock,sourceNoisePhase:Double
    }
    private struct Spring {
        var value=0.0,target=0.0,rate=0.0
        mutating func set(_ x:Double){value=x;target=x;rate=0}
        mutating func step(_ to:Double,_ w:Double,_ dt:Double){
            let from=target,dy=value-from,v=rate
            if to==from && dy==0 && v==0{return}
            let wd=w*dt,fall=exp(-wd),one = -expm1(-wd),speed=(to-from)/dt
            value=from+(dy+(v+w*dy)*dt)*fall+speed*(dt*(1+fall)-2*one/w)
            rate=(v-(v+w*dy)*wd)*fall+speed*(one-wd*fall);target=to
            if abs(value-to)<1e-8 && abs(rate)<1e-7{set(to)}
        }
    }
    private struct Mount {
        var aim=Spring(),rail=Spring(),pace=Spring(),load=Spring(),side=Spring(),bank=Spring()
        var generation:UUID?,ready=false,armed=false
        var width=0,height=0,clock=0.0,station=0.0,lateral=0.0
        var lane=0.0,yaw=0.0,shoulder=0.0,horizon=0.0,distance=0.0,heightOffset=0.0,lens=0.0
        mutating func off(){ready=false;armed=false;generation=nil}
        mutating func update(_ p:NativeAcademyCameraSample,generation:UUID,time:Double,dt:Double,heading:Double,width:Int,height:Int,changed:Bool){
            let v=abs(p.speed),paceValue=smooth(4,64,v),s=p.station,x=p.lateral
            let reset=changed || !ready || self.generation != generation || dt<0 || dt>0.16 || time<clock || time-clock>0.28 || max(abs(s-station),abs(x-lateral))>max(14,dt*(v+18)*2) || self.width != width || self.height != height
            if !reset && dt==0{return}
            if reset {
                yaw=angle(heading);aim.set(heading);rail.set(x);pace.set(paceValue);load.set(0);side.set(0);bank.set(0)
                ready=true;self.generation=generation;self.width=width;self.height=height
            }else{
                let target=aim.target+angle(heading-aim.target)
                aim.step(target,16-5*paceValue,dt);rail.step(x,23-6*paceValue,dt);pace.step(paceValue,6.6,dt)
                let moving=smooth(0.3,4,v)
                load.step(clamp(p.ax/10,-1,1)*moving,8.5,dt);side.step(clamp(p.ay/11,-1,1)*moving,7.5,dt)
                bank.step(clamp(p.roll,-0.17,0.17)*0.16,7,dt)
            }
            clock=time;station=s;lateral=x;armed=true
            let railCap=width<height ? 0.52:1.04
            lane=x+clamp(rail.value-x,-railCap,railCap)
            let cap=0.31-0.15*paceValue,desired=angle(heading+clamp(angle(aim.value-heading),-cap,cap))
            if !reset {let delta=angle(desired-yaw),limit=(5.7-0.85*paceValue)*dt;yaw=angle(yaw+clamp(delta,-limit,limit))}else{yaw=desired}
            shoulder = -0.32*side.value;horizon=bank.value
            distance=0.90*pace.value+0.49*load.value;heightOffset=0.10*pace.value+0.12*max(0,-load.value);lens=2.8*pace.value+0.64*load.value
        }
    }
    // Exact DriveCamera branch for Academy: source road=false, city=false,
    // and no roadPulse/landings/airborne. The non-City load and contact
    // springs remain zero; source noise phase deliberately spans same-world
    // game Retry, while energy/cadence reset on changed game/view or inactive.
    private struct RoadNoise {
        var phase=0.0,displayInterval=1.0/60,energy=0.0
        var x=0.0,y=0.0,pitch=0.0,roll=0.0
        static func hash(_ i:Int)->Double {
            var h=Int32(truncatingIfNeeded:i) &* Int32(bitPattern:0x68e31da4)
            h=(h ^ Int32(bitPattern:UInt32(bitPattern:h)>>16)) &* Int32(bitPattern:0x1b56c4e9)
            return Double(h ^ Int32(bitPattern:UInt32(bitPattern:h)>>15))/2147483648
        }
        static func noise(_ t:Double)->Double {let n=Int(floor(t)),a=hash(n);return a+(hash(n+1)-a)*ease(t-Double(n))}
        mutating func advance(speed:Double,dt:Double,boost:Double,active:Bool,reset:Bool){
            if reset || !active{displayInterval=1/60;energy=0;x=0;y=0;pitch=0;roll=0;if !active{return}}
            let speed=ease(clamp((abs(speed)-12)/56,0,1)),boost=clamp(boost,0,1),step=clamp(dt,0,0.09)
            if step>0{displayInterval+=(step-displayInterval) * -expm1(-9*step)}
            let pressure=ease(clamp((displayInterval-1.0/30)/(1.0/14-1.0/30),0,1)),power=min(1.28,speed*(1+0.12*boost))
            energy+=(power-energy) * -expm1(-(power>energy ? 3.2:5.1)*step)
            phase+=step*(0.62+0.49*speed+0.035*boost)
            let t=phase,e=energy
            let swell=Self.noise(t*3.1+27)*(1-0.30*pressure),tread=Self.noise(t*9.7+153)*(1-0.85*pressure),flutter=Self.noise(t*16.8+58)*(1-pressure)
            let side=Self.noise(t*5.7+17)*(1-0.65*pressure),lean=Self.noise(t*2.7+71)*(1-0.25*pressure)
            y=0.031*e*(0.54*swell+0.38*tread+0.18*flutter)
            x=0.012*e*(0.71*side+0.29*lean)
            pitch=e*(0.00185*swell+0.00115*tread+0.00036*flutter)
            roll=0.00195*e*(0.67*lean+0.33*side)
        }
    }
    private struct Basis {
        var right,up,back:SIMD3<Double>
        init(pitch x:Double,yaw y:Double,roll z:Double){
            let a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z)
            // Three.Matrix4.makeRotationFromEuler, order YXZ.
            right=SIMD3(c*e+d*b*f,a*f,c*b*f-d*e)
            up=SIMD3(d*b*e-c*f,a*e,d*f+c*b*e)
            back=SIMD3(a*d,-b,a*c)
        }
        mutating func rotateX(_ r:Double){let a=up,b=back;up=a*cos(r)+b*sin(r);back=b*cos(r)-a*sin(r)}
        mutating func rotateZ(_ r:Double){let a=right,b=up;right=a*cos(r)+b*sin(r);up=b*cos(r)-a*sin(r)}
    }
    private var generation:UUID?,lastView:String?,lastTick:Int?,lastTime:Double?
    private var chaseX = -1.9,yaw=0.0,tilt=0.0,elasticity=0.0,cue=0.0
    private var kick=0.0,kickRate=0.0,shock=0.0,shockRate=0.0,impacts=0
    private var mount=Mount(),roadNoise=RoadNoise()
    private static func clamp(_ v:Double,_ a:Double,_ b:Double)->Double{max(a,min(b,v))}
    private static func ease(_ x:Double)->Double{x*x*(3-2*x)}
    private static func smooth(_ a:Double,_ b:Double,_ v:Double)->Double{ease(clamp((v-a)/(b-a),0,1))}
    private static func angle(_ x:Double)->Double{atan2(sin(x),cos(x))}
    private static func damp(_ x:Double,_ y:Double,_ k:Double,_ dt:Double)->Double{let t=1-exp(-k*dt);return (1-t)*x+t*y}
    mutating func advance(_ p:NativeAcademyCameraSample,generation:UUID,tick:Int,time:Double,dt:Double,flow:Double,view:View,width:Int,height:Int,reduced:Bool,shake:Bool,look:Look?=nil,rear:Bool=false)throws->Pose {
        guard tick>=0,time.isFinite,time>=0,dt.isFinite,(0...0.1).contains(dt),flow.isFinite,(0...1).contains(flow),width>0,height>0,
              look.map({$0.yaw.isFinite && $0.pitch.isFinite}) ?? true else{throw Failure.invalidFrame}
        let aspect=Double(width)/Double(height);guard (0.4...2.4).contains(aspect)else{throw Failure.invalidFrame}
        let gameChanged=self.generation != generation,nextView=rear ? "rear":view.rawValue,changed=gameChanged || lastView != nextView
        guard gameChanged || ((lastTick ?? tick)<=tick && (lastTime ?? time)<=time)else{throw Failure.staleFrame}
        if gameChanged{chaseX=p.lateral;yaw=0;tilt=0;elasticity=0;kick=0;kickRate=0;shock=0;shockRate=0;impacts=p.hits}
        self.generation=generation;lastView=nextView;lastTick=tick;lastTime=time
        // The original global NitroView is reset only by new game/warp or
        // reduced/inactive, not an ordinary view switch.
        if gameChanged || reduced{cue=0}
        if !reduced {let rate=p.nitro>cue ? 10.5:8.25;cue+=(p.nitro-cue) * -expm1(-rate*dt)}
        if p.hits>impacts && !reduced {let power=Self.clamp(p.impactSpeed/15,0.12,1),sign=p.lateral==0 ? 0:p.lateral>0 ? 1.0:-1.0;kickRate+=sign*power*4.8;shockRate-=power*2.7}
        impacts=p.hits
        if reduced{kick=0;kickRate=0;shock=0;shockRate=0}
        let n=Int(ceil(dt*120)),step=dt/Double(max(1,n))
        for _ in 0..<n {kickRate-=step*(16*kickRate+188*kick);shockRate-=step*(21*shockRate+363*shock);kick=Self.clamp(kick+step*kickRate,-0.27,0.27);shock=Self.clamp(shock+step*shockRate,-0.17,0.17)}
        let land = -shock*6,comfort=reduced ? 0.0:1.0,portrait=aspect<0.94
        let boost=Self.clamp((p.speed-25)/49,0,1)
        if changed{chaseX=p.lateral;yaw=0;tilt=0;elasticity=boost}
        elasticity=Self.damp(elasticity,boost,3,dt);chaseX=Self.damp(chaseX,p.lateral,11,dt)
        let bonnet=view == .bonnet && !rear,close=view == .close && !rear,fp=view == .cockpit && !rear
        let roadLook=(SoloAcademy.heading(p.station+20)-SoloAcademy.heading(p.station))*0.41
        let nose=(fp ? sin(p.yaw)*0.45:p.heading*0.28+sin(p.slip)*0.075)+roadLook
        let cinema=view == .chase && !reduced && look==nil && !rear
        yaw=Self.damp(yaw,nose,11,dt)
        if cinema{mount.update(p,generation:generation,time:time,dt:dt,heading:nose,width:width,height:height,changed:changed)}else{mount.off()}
        let frameYaw=cinema ? mount.yaw:yaw;tilt=Self.damp(tilt,p.roll,5.5,dt)
        let span=portrait ? max(1.18,0.715/aspect):1
        let lensSpeed=cinema ? elasticity*0.46:elasticity
        let zoom=1+0.086+abs(p.slip)*0.08+comfort*(lensSpeed*0.137+cue*0.116+flow*0.032-land*0.07)
        let fov=2*atan(span*(fp ? 0.571:0.493)*zoom)*180/Double.pi+(cinema ? mount.lens:0)
        let heave=comfort*(p.deflection*0.39+(shake ? shock*0.75:0))
        var eye:SIMD3<Double>,screen:Double
        if fp || bonnet {
            eye=SIMD3(p.lateral,(bonnet ? 0.86:1.116)+heave*0.43,bonnet ? -1.61:-0.38);screen=0.432+p.pitch*0.51*comfort
        }else if rear{
            let depth=portrait ? 8.7:7.6,lateral=Self.clamp(chaseX+depth*sin(yaw)*0.5,-15.1,15.1),height=min(4.4,3.15*span)+heave
            eye=SIMD3(lateral,height,-depth);screen=portrait ? 0.414:0.363
        }else{
            let depth=(close ? (portrait ? 6.1:5.15):(portrait ? 8.97:7.91))+comfort*cue*0.58+(cinema ? mount.distance:0)
            let rail=cinema ? mount.lane+mount.shoulder:chaseX,lateral=Self.clamp(rail-depth*sin(frameYaw)*0.82,-7.12,7.12)
            eye=SIMD3(lateral,min(3.84,2.74*span)+heave+(cinema ? mount.heightOffset:0),depth);screen=portrait ? 0.428:0.399
        }
        var eulerX=0.0,eulerY=rear ? Double.pi-yaw:-frameYaw,eulerZ=rear ? -tilt*0.38*comfort:cinema ? mount.horizon:tilt*(fp ? 0.51:0.43)*comfort
        if shake{eye.x+=kick*(fp ? 0.24:0.74);eulerZ+=kick*(fp ? 0.046:0.064)}
        var sun=0.5+(-0.22*SoloAcademy.heading(p.station)+0.082*sin(p.station*0.0047)+0.043*sin(p.station*0.0012)-frameYaw*0.83)/max(1,aspect)
        if let look {
            let turn=fp || bonnet ? tanh(look.yaw*0.82)*1.17:look.yaw,pitch=look.pitch*(fp || bonnet ? 0.58:0.76)
            if !fp && !bonnet{let x=eye.x,z=eye.z,sn=sin(turn),cs=cos(turn),depth=z*cos(pitch);eye.x=p.lateral+(x-p.lateral)*cs-depth*sn;eye.z=(x-p.lateral)*sn+depth*cs;eye.y=max(0.85,eye.y+abs(z)*sin(pitch));eulerX*=cs}
            eulerY-=turn;eulerX-=pitch;sun-=sin(turn)*0.7/max(1,aspect)
        }
        var basis=Basis(pitch:eulerX,yaw:eulerY,roll:eulerZ)
        let active=shake && !reduced && !rear
        roadNoise.advance(speed:p.speed,dt:dt,boost:cue,active:active,reset:changed)
        if active {let gain=fp || bonnet ? 0.54:1;eye+=basis.up*(roadNoise.y*gain)+basis.right*(roadNoise.x*gain);basis.rotateX(roadNoise.pitch*gain);basis.rotateZ(roadNoise.roll*gain)}
        // Actual Three YXZ Euler extraction after the local mount rotation.
        let pitch=asin(Self.clamp(-basis.back.y,-1,1)),halfTan=tan(fov*Double.pi/360)
        let shaderHorizon=1-screen-tan(pitch)*0.5/halfTan,scale=max(portrait ? 1.12:1.31,aspect*(1+abs(0.5-sun)*2.1))
        let near=0.1,far=520.0,projection=[1/(aspect*halfTan),1/halfTan,0,2*screen-1,-(far+near)/(far-near),-2*far*near/(far-near)]
        return .init(eye:eye,right:basis.right,up:basis.up,back:basis.back,fov:fov,screenHorizon:screen,shaderHorizon:shaderHorizon,sun:sun,scale:scale,glProjection:projection,frameYaw:frameYaw,sourceDt:dt,changed:changed,railBase:mount.armed ? mount.lane+mount.shoulder:chaseX,cue:cue,nitro:p.nitro,flow:flow,kick:kick,shock:shock,sourceNoisePhase:roadNoise.phase)
    }
}
#endif
