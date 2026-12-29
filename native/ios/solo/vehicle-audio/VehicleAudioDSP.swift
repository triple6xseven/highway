import Foundation

/// Immutable normalized, bandlimited, phase-locked table bank. Created once
/// when audio is prepared, not on drive tick, vehicle selection or render.
final class VehicleWaveBank {
    static let length = 1024
    static let limits = [1,8,16,32,64,96,128,180]
    let memory: [Float]
    let landingPCM: [Float]
    init() {
        let n=Self.length, levels=Self.limits
        var memory=[Float](); memory.reserveCapacity(VehicleVoice.all.count*2*levels.count*n)
        for car in VehicleVoice.all {
            for intake in [false,true]{
                let h=car.harmonics(intake:intake)
                var wave=[Double](repeating:0,count:n)
                var mip=[Float]();mip.reserveCapacity(n*levels.count)
                var cursor=0
                for k in 1...180{
                    let angle=2*Double.pi*Double(k)/Double(n),c=cos(angle),s=sin(angle)
                    let re=Double(h.real[k]),im=Double(h.imag[k])
                    var x=1.0,y=0.0
                    for i in 0..<n {
                        wave[i]+=re*x+im*y
                        let next=x*c-y*s;y=y*c+x*s;x=next
                    }
                    if k==levels[cursor]{for v in wave {mip.append(Float(v))};cursor+=1}
                }
                let peak=wave.reduce(0.000001){max($0,abs($1))}
                for v in mip{memory.append(Float(Double(v)/peak))}
            }
        }
        self.memory=memory; landingPCM=RoadAudio.impulse()
    }
    func sample(car:Int,intake:Bool,phase:Double,pitch:Double,rate:Double)->Double{
        let maxH=rate*0.475/max(1,pitch)
        var level=0
        if maxH>=180{level=7}else if maxH>=128{level=6}else if maxH>=96{level=5}else if maxH>=64{level=4}
        else if maxH>=32{level=3}else if maxH>=16{level=2}else if maxH>=8{level=1}
        let n=Self.length,pos=phase*Double(n)
        let i=Int(pos)&(n-1),fraction=pos-Double(Int(pos))
        let base=((car*2+(intake ? 1:0))*8+level)*n
        let a=Double(memory[base+i]),b=Double(memory[base+((i+1)&(n-1))])
        return a+(b-a)*fraction
    }
}

private struct Slew{
    var target=Double.nan,value=0.0,alpha=1.0
    mutating func follow(_ t:SoundTarget,rate:Double){
        if target==t.value || (target.isFinite && t.value != 0 && abs(target-t.value)<=t.tolerance){return}
        target=t.value;alpha=1-exp(-1/(rate*max(0.00001,t.decay)))
    }
    mutating func tick()->Double{ if target.isFinite{value+=(target-value)*alpha};return value }
}
private struct VoiceSlew {
    var pitch=Slew(),gain=Slew()
    mutating func follow(_ p:SoundTarget,_ g:SoundTarget,rate:Double){pitch.follow(p,rate:rate);gain.follow(g,rate:rate)}
}
private struct Biquad {
    var b0=1.0,b1=0.0,b2=0.0,a1=0.0,a2=0.0,z1=0.0,z2=0.0
    mutating func tune(_ hz:Double,_ q:Double,band:Bool,rate:Double){
        let w=2*Double.pi*max(1,min(rate*0.45,hz))/rate,cosw=cos(w)
        let alpha=sin(w)/(2*(band ? max(0.01,q):pow(10,q/20))),norm=1/(1+alpha)
        a1 = -2*cosw*norm;a2=(1-alpha)*norm
        if band{b0=alpha*norm;b1=0;b2 = -b0}else{b0=(1-cosw)*0.5*norm;b1=2*b0;b2=b0}
    }
    mutating func sample(_ x:Double)->Double{
        let y=b0*x+z1
        z1=b1*x-a1*y+z2;z2=b2*x-a2*y
        if abs(z1)<1e-20{z1=0};if abs(z2)<1e-20{z2=0}
        return y
    }
}
private struct ShotPlayer {
    var shot:SoundShot?,time=0.0,phase=0.0
    mutating func load(_ s:SoundShot?){if let s{shot=s;time = -s.delay;phase=0}}
    mutating func tick(rate:Double)->(Double,Double,Double){
        guard let s=shot else{return(0,0,0)}
        let t=time;time+=1/rate
        if t<0{return(0,0,s.startPitch)}
        if t>max(s.attack+s.decay*12,s.repeatDelay+s.repeatAttack+s.repeatDecay*12)+s.sweep{shot=nil;return(0,0,0)}
        func first(_ elapsed:Double)->Double{
            if elapsed<s.attack{return s.peak*(1-exp(-elapsed/(s.attack/3)))}
            return s.peak*(1-exp(-3))*exp(-(elapsed-s.attack)/s.decay)
        }
        var gain=first(t)
        if s.repeatDelay>0 && t>=s.repeatDelay{
            let d=t-s.repeatDelay,prior=first(s.repeatDelay)
            if d<s.repeatAttack{gain=s.repeatPeak+(prior-s.repeatPeak)*exp(-d/(s.repeatAttack/3))}
            else{gain=(s.repeatPeak+(prior-s.repeatPeak)*exp(-3))*exp(-(d-s.repeatAttack)/s.repeatDecay)}
        }
        let pitch=s.startPitch*pow(s.endPitch/s.startPitch,min(1,t/s.sweep))
        phase+=pitch/rate;phase-=floor(phase)
        return(gain,phase,pitch)
    }
}
private struct LandingPlayer{
    var active=false,position=0.0,gain=0.0,speed=1.0
    mutating func play(_ p:VehicleLanding){active=true;position=0;gain=p.gain;speed=p.playbackRate}
    mutating func sample(_ bank:VehicleWaveBank,rate:Double)->Double{
        guard active else{return 0}
        let i=Int(position);if i>=bank.landingPCM.count-1{active=false;return 0}
        let f=position-Double(i);position+=16000*speed/rate
        return gain*(Double(bank.landingPCM[i])*(1-f)+Double(bank.landingPCM[i+1])*f)
    }
}

/// Single render-thread owner. Source coefficients, controls, envelopes and
/// bus gain laws are preserved. Oscillator mip tables, shared xorshift noise
/// and IIR implementation replace WebAudio's browser-specific resampling.
final class VehicleAudioDSP {
    private let bank:VehicleWaveBank
    let rate:Double
    private var active=false,epoch:UInt64=0,car=0,env=VehicleAudioMix.original
    private var engine=VoiceSlew(),inlet=VoiceSlew(),rattle=VoiceSlew(),whine=VoiceSlew(),hiss=VoiceSlew()
    private var wind=VoiceSlew(),tyres=VoiceSlew(),jet=VoiceSlew(),spool=VoiceSlew()
    private var flutter=Slew(),mufflerFreq=Slew(),throatFreq=Slew(),waterFreq=Slew()
    private var muffler=Biquad(),throat=Biquad(),hissBand=Biquad(),flutterLP=Biquad(),windLP=Biquad(),tyreBand=Biquad(),jetBand=Biquad(),waterLP=Biquad()
    private var crackLP=Biquad(),gateBand=Biquad(),treadLP=Biquad(),splashBand=Biquad(),crashLP=Biquad()
    private var thud=ShotPlayer(),crack=ShotPlayer(),gate=ShotPlayer(),ignite=ShotPlayer(),splash=ShotPlayer(),tread=ShotPlayer()
    private var crash=ShotPlayer(),crunch=ShotPlayer(),landA=LandingPlayer(),landB=LandingPlayer()
    private var phase0=0.0,phase1=0.0,phase2=0.0,phase3=0.0,phase4=0.0
    private var random:UInt32=267911,counter=0
    init(bank:VehicleWaveBank,rate:Double=48000){ precondition(rate.isFinite && rate>=16000 && rate<=192000);self.bank=bank;self.rate=rate }
    func silence(){
        active=false
        engine=VoiceSlew();inlet=VoiceSlew();rattle=VoiceSlew();whine=VoiceSlew();hiss=VoiceSlew()
        wind=VoiceSlew();tyres=VoiceSlew();jet=VoiceSlew();spool=VoiceSlew()
        flutter=Slew();mufflerFreq=Slew();throatFreq=Slew();waterFreq=Slew()
        muffler=Biquad();throat=Biquad();hissBand=Biquad();flutterLP=Biquad();windLP=Biquad();tyreBand=Biquad();jetBand=Biquad();waterLP=Biquad()
        crackLP=Biquad();gateBand=Biquad();treadLP=Biquad();splashBand=Biquad();crashLP=Biquad()
        thud=ShotPlayer();crack=ShotPlayer();gate=ShotPlayer();ignite=ShotPlayer();splash=ShotPlayer();tread=ShotPlayer()
        crash=ShotPlayer();crunch=ShotPlayer();landA=LandingPlayer();landB=LandingPlayer()
        phase0=0;phase1=0;phase2=0;phase3=0;phase4=0;counter=0
    }
    func apply(_ update:VehicleAudioUpdate){
        let f=update.frame
        if !active || f.epoch != epoch || f.variant != car {
            silence();active=true;epoch=f.epoch;car=f.variant
            // Start signal routing only after fresh telemetry; pitch and
            // cutoff seed at the current vehicle instead of gliding from zero.
            engine.pitch.value=f.engine.enginePitch.value;inlet.pitch.value=f.engine.inletPitch.value
            mufflerFreq.value=f.engine.mufflerFrequency.value;throatFreq.value=f.engine.throatFrequency.value;waterFreq.value=f.road.waterFrequency.value
        }
        env=f.mix;let r=rate,e=f.engine,d=f.road
        engine.follow(e.enginePitch,e.engineVolume,rate:r);inlet.follow(e.inletPitch,e.inletVolume,rate:r)
        rattle.follow(e.rattlePitch,e.rattleVolume,rate:r);whine.follow(e.whinePitch,e.whineVolume,rate:r)
        hiss.follow(e.hissPitch,e.hissVolume,rate:r);flutter.follow(e.flutterVolume,rate:r)
        mufflerFreq.follow(e.mufflerFrequency,rate:r);throatFreq.follow(e.throatFrequency,rate:r);waterFreq.follow(d.waterFrequency,rate:r)
        wind.follow(d.windPitch,d.windVolume,rate:r);tyres.follow(d.tyrePitch,d.tyreVolume,rate:r)
        jet.follow(d.jetPitch,d.jetVolume,rate:r);spool.follow(d.spoolPitch,d.spoolVolume,rate:r)
        let m=update.moments
        if env.engine>0 {
            if let b=m.powertrain{thud.load(b.thud);crack.load(b.crack);gate.load(b.wastegate)}
        }else{thud=ShotPlayer();crack=ShotPlayer();gate=ShotPlayer()}
        if env.boost>0{ignite.load(m.ignite)}else{ignite=ShotPlayer()}
        if env.wind>0{splash.load(m.splash)}else{splash=ShotPlayer()}
        if env.impacts>0{
            tread.load(m.tread)
            if let l=m.land{tread.load(l.tread);if !landA.active{landA.play(l)}else{landB.play(l)}}
            if let c=m.crash{crash.load(c.0);crunch.load(c.1)}
        }else{tread=ShotPlayer();landA=LandingPlayer();landB=LandingPlayer();crash=ShotPlayer();crunch=ShotPlayer()}
    }
    private func advance(_ phase:inout Double,_ hz:Double)->Double{phase+=max(0,hz)/rate;phase-=floor(phase);return phase}
    private func harmonic(_ phase:Double,_ kind:Int)->Double{
        let p=phase*2*Double.pi
        if kind==0{return sin(p)}
        if kind==1{return (2/Double.pi)*asin(sin(p))}
        if kind==2{return (sin(p)+0.14*sin(2*p)+0.11*sin(3*p)+0.13*sin(4*p))/1.18}
        return (sin(p)+0.28*sin(2*p)+0.16*sin(3*p)+0.07*sin(4*p)+0.075*sin(5*p))/1.2
    }
    @inline(__always) func next()->Float{
        guard active else{return 0}
        random ^= random<<13;random ^= random>>17;random ^= random<<5
        let noise=Double(random)/2147483648-1
        let rp=rattle.pitch.tick(),rg=rattle.gain.tick(),fl=flutter.tick()
        if counter==0{flutterLP.tune(92,0.46,band:false,rate:rate)}
        let detune=harmonic(advance(&phase2,rp),0)*rg+flutterLP.sample(noise)*fl
        let ep=engine.pitch.tick()*pow(2,detune/1200),ip=inlet.pitch.tick()
        let eg=engine.gain.tick(),ig=inlet.gain.tick(),hp=hiss.pitch.tick(),hg=hiss.gain.tick()
        let mp=mufflerFreq.tick(),tp=throatFreq.tick(),wp=waterFreq.tick()
        let wip=wind.pitch.tick(),wig=wind.gain.tick(),trp=tyres.pitch.tick(),trg=tyres.gain.tick(),jp=jet.pitch.tick(),jg=jet.gain.tick()
        let whp=whine.pitch.tick(),whg=whine.gain.tick(),sp=spool.pitch.tick(),sg=spool.gain.tick()
        let th=thud.tick(rate:rate),cr=crack.tick(rate:rate),wg=gate.tick(rate:rate),bo=ignite.tick(rate:rate)
        let sw=splash.tick(rate:rate),te=tread.tick(rate:rate),hit=crash.tick(rate:rate),gr=crunch.tick(rate:rate)
        if counter==0{
            muffler.tune(mp,0.56,band:false,rate:rate);throat.tune(tp,0.79,band:true,rate:rate)
            hissBand.tune(hp,1.07,band:true,rate:rate);windLP.tune(wip,0.7,band:false,rate:rate)
            tyreBand.tune(trp,1.4,band:true,rate:rate);jetBand.tune(jp,0.64,band:true,rate:rate)
            waterLP.tune(wp,0.52,band:false,rate:rate)
            crackLP.tune(cr.2,0.6,band:false,rate:rate);gateBand.tune(wg.2,1.15,band:true,rate:rate)
            splashBand.tune(sw.2,0.65,band:true,rate:rate);treadLP.tune(te.2,0.75,band:false,rate:rate)
            crashLP.tune(gr.2,0.7,band:false,rate:rate)
        }
        counter=(counter+1)&31
        let motor=bank.sample(car:car,intake:false,phase:advance(&phase0,ep),pitch:ep,rate:rate)
        let air=bank.sample(car:car,intake:true,phase:advance(&phase1,ip),pitch:ip,rate:rate)
        let e=muffler.sample(motor*eg)+throat.sample(air*ig+hissBand.sample(noise)*hg)
          + harmonic(advance(&phase3,whp),0)*whg+harmonic(th.1,0)*th.0+crackLP.sample(noise)*cr.0+gateBand.sample(noise)*wg.0
        let w=windLP.sample(noise)*wig+splashBand.sample(noise)*sw.0
        let tyre=tyreBand.sample(noise)*trg
        let boost=jetBand.sample(noise)*jg+harmonic(advance(&phase4,sp),2)*sg+harmonic(bo.1,1)*bo.0
        let impact=treadLP.sample(noise)*te.0+landA.sample(bank,rate:rate)+landB.sample(bank,rate:rate)+harmonic(hit.1,3)*hit.0+crashLP.sample(noise)*gr.0
        // Original road effects speaker soft knee and water/master gain.
        let x=waterLP.sample(e*env.engine+w*env.wind+tyre*env.tyres+boost*env.boost+impact*env.impacts)*0.68
        let a=abs(x),out=a<=0.66 ? x : (x<0 ? -1:1)*(0.66+0.326*tanh((a-0.66)/0.326))
        return out.isFinite ? Float(out) : 0
    }
    func render(_ dest:UnsafeMutableBufferPointer<Float>){for i in dest.indices{dest[i]=next()}}
}
