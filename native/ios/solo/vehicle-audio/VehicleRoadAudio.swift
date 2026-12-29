import Foundation

struct RoadSoundTargets: Equatable {
    var jetPitch=SoundTarget(),jetVolume=SoundTarget(),spoolPitch=SoundTarget(),spoolVolume=SoundTarget()
    var windPitch=SoundTarget(),windVolume=SoundTarget(),tyrePitch=SoundTarget(),tyreVolume=SoundTarget(),waterFrequency=SoundTarget()
}
struct VehicleLanding: Equatable {
    var playbackRate,gain:Double
    var tread:SoundShot
}
enum RoadAudio {
    static func grounded(_ p:VehicleSoundInput)->Bool {
        if p.airborne || p.airY>0.14{return false}
        if let f=p.dynamics?.frontLoad,let r=p.dynamics?.rearLoad {return f>0 || r>0}
        return (p.tumbleRoll==0 && p.tumblePitch==0) || cos(p.tumbleRoll)*cos(p.tumblePitch)>0.33
    }
    static func burnout(_ p: VehicleSoundInput)->Double {
        guard let d=p.dynamics,!p.airborne,p.brake>0.48,(p.boost ?? 0)>0.45,abs(d.longitudinal ?? .infinity)<=8 else{return 0}
        func axle(_ load:Double?,_ slip:Double?)->Double{
            guard let l=load,let s=slip,l>0,s>0.4 else{return 0}
            return audioUnit((s-0.4)/2)*audioUnit(l/300)
        }
        let f=axle(d.frontLoad,d.frontLongSlip),r=axle(d.rearLoad,d.rearLongSlip)
        return f>r ? -f : r
    }
    static func trail(_ p: VehicleSoundInput, pitch:Double,volume:Double)->(Double,Double) {
        guard p.loose>0,p.v>4,!p.airborne,p.airY<=0.14,!p.ridge else{return(pitch,volume)}
        let tx,tz,length,level,base,wind,spacing,pulse:Double
        if p.x < -800{(tx,tz,length,level,base,wind,spacing,pulse)=(-1020,1080,720,0.079,729,11,0.72,0.23)}
        else if p.x < 0{(tx,tz,length,level,base,wind,spacing,pulse)=(-540,-360,720,0.052,472,7,0.48,0.12)}
        else {(tx,tz,length,level,base,wind,spacing,pulse)=(180,720,360,0.060,1094,10,0.29,0.036)}
        guard abs(p.x-tx)<=32,p.z<=tz,p.z>=tz-length else{return(pitch,volume)}
        let tread=min(1,p.loose)*min(1,(p.v-4)/18)
        let chatter=1+pulse*sin((tz-p.z)*spacing)
        let roll=level*tread*chatter*(1-0.64*audioUnit(max(0,volume)/0.15))
        let blend=roll/(roll+max(0,volume)*1.5+0.001)
        return(pitch+(base+wind*min(37,p.v)-pitch)*blend,volume+roll)
    }

    static func targets(_ p: VehicleSoundInput,rain:Double,water:Double)->RoadSoundTargets {
        let speed=min(1,p.v/81),nitro=audioUnit(p.nitro),rainLevel=audioUnit(rain)*(1-0.82*audioUnit(water))
        // Keep the numeric grouping of the original road law. Explicit
        // Double intermediates avoid SDK-wide overload search in Apple Swift.
        let slip: Double
        if let observedSlip = p.slip {
            let weightedSlip: Double = 2.9 * abs(observedSlip)
            let weightedBrake: Double = 0.48 * p.handbrake
            let speedFactor: Double = min(1.0, p.v / 17.0)
            slip = min(1.65, (weightedSlip + weightedBrake) * speedFactor)
        } else {
            slip = p.airborne ? 0.0 : p.steer * p.steer * speed + p.brake
        }
        let contact=grounded(p),tyre=contact ? max(slip,abs(burnout(p))) : 0
        let pitch=1250+(p.slip != nil ? 780 : 500)*tyre,vol=0.095*tyre
        let gravel=contact ? trail(p,pitch:pitch,volume:vol):(pitch,vol)
        return .init(jetPitch:.init(520+speed*1040,0.085,1),jetVolume:.init((p.adrenaline ? 0.245:0.195)*nitro,0.068),
                     spoolPitch:.init(156+(p.adrenaline ? 630:442)*speed+126*nitro,p.adrenaline ? 0.075:0.16,0.15),spoolVolume:.init(0.046*nitro,0.062),
                     windPitch:.init(240+1130*speed+220*nitro+2450*rainLevel,0.15,0.5),windVolume:.init(0.093*rainLevel+0.18*speed+(p.airborne ? 0.12:0),0.13),
                     tyrePitch:.init(gravel.0,0.09,0.5),tyreVolume:.init(gravel.1,0.07),waterFrequency:.init(18000*pow(0.078,audioUnit(water)),0.085,1))
    }
    // Actual landing source, one 16 kHz 300ms pulse, cached at initialization.
    static func impulse()->[Float]{
        let rate=16000.0
        var pcm=[Float](repeating:0,count:4800)
        func mode(_ start:Double,_ hz:Double,_ decay:Double,_ gain:Double,_ attack:Double){
            let w=2*Double.pi*hz/rate,r=exp(-1/(rate*decay)),a=2*r*cos(w),b=r*r,step=1/(rate*attack)
            var prev=0.0,y=sin(w),ramp=0.0
            for i in Int((start*rate).rounded())..<pcm.count {
                ramp=min(1,ramp+step);pcm[i]=Float(Double(pcm[i])+y*gain*ramp*ramp*(3-2*ramp))
                let next=a*y-b*prev;prev=y;y=next
            }
        }
        mode(0,164,0.023,0.34,0.0028);mode(0.003,278,0.015,0.15,0.002)
        mode(0.009,93,0.054,0.48,0.008);mode(0.015,187,0.039,0.25,0.005)
        mode(0.027,126,0.042,0.28,0.009);mode(0.047,69,0.063,0.45,0.014)
        mode(0.055,213,0.035,0.16,0.012);mode(0.079,104,0.048,0.19,0.012)
        for i in 4480..<4800 {pcm[i]=Float(Double(pcm[i])*Double(4799-i)/320)}
        return pcm
    }
    static func landing(_ p:VehicleSoundInput,rain:Double)->VehicleLanding? {
        let closing=p.dynamics?.touchSpeed ?? min(11,2+(p.flight ?? 0)*4)
        guard closing>=0.65 else{return nil}
        let strength=min(1,(closing-0.55)/12)
        let mass=max(0.78,min(1.25,VehicleVoice.all[p.variant].mass/1450)),gravel=audioUnit(p.loose),wet=audioUnit(rain)
        return .init(playbackRate:(1.03-0.095*strength)*(1.12-0.12*mass)*(1-0.06*gravel),
                     gain:(0.012+0.46*strength)*sqrt(mass)*(1-0.16*gravel),
                     tread:.init(startPitch:(780+640*strength)*(1-0.42*gravel+0.12*wet),endPitch:190+105*gravel,sweep:0.067,
                                  peak:(0.065+0.58*strength)*(1-0.36*gravel+0.12*wet),attack:0.0045,decay:0.014+0.012*strength+0.008*wet))
    }
}
