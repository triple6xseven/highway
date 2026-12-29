import Foundation

/// Fictional sound-design tables keyed by original road-car ID. Immutable,
/// generated from actual JS with a source-oracle check; no music material.
struct VehicleVoice {
    let id: Int
    let name, voice: String
    let bank, spacing: [Double]
    let idle, redline, torque, mass: Double
    let delay, pipe, throat, cutoff, volume, blow, whine, flare, ratio: Double
    let body, intake, edge, air, transients, cruise: Double

    // Exactly the original coefficient recurrence up to Float32 quantization.
    func harmonics(intake isIntake: Bool) -> (real: [Float], imag: [Float]) {
        let n = bank.count, dn = Double(n), tau = 2 * Double.pi
        let width = isIntake ? 0.155 / intake : 0.31 * pipe * body
        let travel = (isIntake ? 1.45 * intake : 2.1 * body) * pipe
        let reflection = 0.46 * (isIntake ? intake : body)
        var turns = [Double](repeating: 0, count: 4 * n)
        for i in 0..<n {
            let level = bank[i], offset = delay * (1 - level) + 0.009 * sin(Double(i + 1) * 3.81)
            let phase = tau / dn * (Double(i) + spacing[i] + (isIntake ? -0.26 - offset * 0.57 : offset))
            let c = cos(phase), s = sin(phase), w = isIntake ? 1.09 - level * 0.57 : level
            turns[4*i] = c; turns[4*i+1] = s; turns[4*i+2] = w*c; turns[4*i+3] = w*s
        }
        var real = [Float](repeating: 0, count: 181), imag = real
        for k in 1..<181 {
            let order = Double(k) / dn
            let pulse = 1 / (1 + pow(width * order, 2))
            let ring = isIntake ? 0.14 + 0.9 * order / (order + 1.12) : 0.92 + 0.19 * cos(Double(k) * 0.47)
            var x = 0.0, y = 0.0
            for i in stride(from: 0, to: turns.count, by: 4) {
                let c = turns[i], s = turns[i+1], re = turns[i+2], im = turns[i+3]
                x += re; y += im; turns[i+2] = re*c-im*s; turns[i+3] = re*s+im*c
            }
            let a = ring * pulse * (1 + (edge - 1) * order / (2 + order)) / dn
            let d = order * travel, u = 1 - reflection * cos(d), v = reflection * sin(d)
            real[k] = Float(a * (x*u-y*v)); imag[k] = Float(a * (x*v+y*u))
        }
        return (real,imag)
    }
}

struct VehicleSoundInput: Decodable, Equatable {
    struct Dynamics: Decodable, Equatable {
        var turbo: Double? = nil, torque: Double? = nil, frontLoad: Double? = nil, rearLoad: Double? = nil
        var frontLongSlip: Double? = nil, rearLongSlip: Double? = nil, longitudinal: Double? = nil
        var touchSpeed: Double? = nil
        var valid: Bool {
            validAudioNumber(turbo) && validAudioNumber(torque) && validAudioNumber(frontLoad) && validAudioNumber(rearLoad) && validAudioNumber(frontLongSlip) && validAudioNumber(rearLongSlip) && validAudioNumber(longitudinal) && validAudioNumber(touchSpeed)
        }
    }
    var variant: Int
    var rpm: Double = 0, v: Double = 0, boost: Double? = nil, nitro: Double = 0
    var brake: Double = 0, gear: Int = 0, shift: Double = 0, adrenaline: Bool = false
    var airborne: Bool = false, airY: Double = 0, steer: Double = 0, handbrake: Double = 0
    var slip: Double? = nil, tumbleRoll: Double = 0, tumblePitch: Double = 0
    var x: Double = 0, z: Double = 0, loose: Double = 0, ridge: Bool = false
    var dynamics: Dynamics? = nil, throttle: Double? = nil
    // Supplied by drive owner; not inferred from renderer or gameplay.
    var landings: UInt64? = nil, roadPulse: UInt64? = nil, roadSound: Bool? = nil, roadKick: Double? = nil
    var flight: Double? = nil
    var valid: Bool {
        guard VehicleVoice.all.indices.contains(variant), (-64...64).contains(gear) else { return false }
        return validAudioNumber(rpm) && validAudioNumber(v) && validAudioNumber(nitro) && validAudioNumber(brake) && validAudioNumber(shift) && validAudioNumber(airY) && validAudioNumber(steer) && validAudioNumber(handbrake) && validAudioNumber(tumbleRoll) && validAudioNumber(tumblePitch) && validAudioNumber(x) && validAudioNumber(z) && validAudioNumber(loose) && validAudioNumber(boost) && validAudioNumber(slip) && validAudioNumber(throttle) && validAudioNumber(roadKick) && validAudioNumber(flight) && (dynamics?.valid ?? true) && v >= 0
    }
}
@inline(__always) private func validAudioNumber(_ x: Double?) -> Bool { guard let x else { return true }; return x.isFinite && abs(x) <= 100_000_000 }
enum VehicleSoundFailure: Error { case invalidInput, staleOwner, inactive }
@inline(__always) func audioUnit(_ v: Double)->Double { max(0,min(1,v)) }
struct SoundTarget: Equatable {
    var value: Double = 0, decay: Double = 0.025, tolerance: Double = 0.0001
    init(_ value: Double = 0,_ decay: Double = 0.025,_ tolerance: Double = 0.0001){self.value=value;self.decay=decay;self.tolerance=tolerance}
}
struct EngineSoundTargets: Equatable {
    var enginePitch=SoundTarget(),inletPitch=SoundTarget(),rattlePitch=SoundTarget(),rattleVolume=SoundTarget(),flutterVolume=SoundTarget()
    var mufflerFrequency=SoundTarget(),throatFrequency=SoundTarget(),engineVolume=SoundTarget(),inletVolume=SoundTarget()
    var hissPitch=SoundTarget(),hissVolume=SoundTarget(),whinePitch=SoundTarget(),whineVolume=SoundTarget()
}
struct SoundShot: Equatable {
    var delay: Double = 0, startPitch: Double = 0, endPitch: Double = 0, sweep: Double = 0
    var peak: Double = 0, attack: Double = 0, decay: Double = 0
    // A repeat uses source envelope values and keeps the previous pitch sweep.
    var repeatDelay: Double = 0, repeatPeak: Double = 0, repeatAttack: Double = 0, repeatDecay: Double = 0
}
struct EngineSoundBurst: Equatable { var wastegate: SoundShot?; var thud,crack: SoundShot }
struct EngineSoundFrame: Equatable { var targets: EngineSoundTargets; var burst: EngineSoundBurst? }

struct EngineSoundModel {
    private var selected = -1, previousGear = -1
    private var armed = false, shifting = false
    private var previousLoad=0.0,pressure=0.0,last=0.0,nextBurst=0.0
    mutating func reset(){selected = -1; previousGear = -1;armed=false;shifting=false;previousLoad=0;pressure=0;last=0;nextBurst=0}
    mutating func update(_ p: VehicleSoundInput, audioTime t: Double) throws -> EngineSoundFrame {
        guard p.valid,t.isFinite,t>=0,(selected == -1 || t>=last) else {throw VehicleSoundFailure.invalidInput}
        if selected != p.variant {reset();selected=p.variant}
        let s=VehicleVoice.all[p.variant]
        let rpm=max(500,min(11200,p.rpm == 0 ? s.idle : p.rpm)),cycle=rpm/120
        let rev=audioUnit((rpm-s.idle)/(s.redline-s.idle))
        let load=audioUnit(p.boost ?? p.throttle ?? (p.v>7 ? 0.44 : 0))*(1-audioUnit(p.brake))
        let gearChange=previousGear>0 && p.gear>previousGear,cut=p.shift>0 || gearChange
        if load>0.54 {armed=true}
        let lifting=armed && load<0.31 && rev>0.33
        if load<0.31 {armed=false}
        let inGear=gearChange || (cut && !shifting)
        let dt=max(0.001,min(0.11,t-last))
        let spool=s.blow != 0 ? audioUnit(max(load*0.55,p.dynamics?.turbo ?? load)) : 0
        pressure += (spool-pressure)*(1-exp(-dt*7))
        var burst: EngineSoundBurst?=nil
        if t>=nextBurst && !p.airborne && ((inGear && max(previousLoad,load)>0.38) || lifting) {
            let air=s.blow*max(pressure,previousLoad)*(0.25+0.75*rev), snap=s.transients
            var waste: SoundShot?=nil
            if air>0.09 {
                let breath=min(1,s.air),pitch=min(4400,(1800+air*2950)*(0.88+0.12*breath))
                var w=SoundShot(startPitch:pitch,endPitch:495,sweep:0.19/snap,peak:0.31*air*breath,attack:0.009,decay:(0.088+0.05*air)/snap)
                if lifting { w.repeatDelay=0.083;w.repeatPeak=0.14*air*breath;w.repeatAttack=0.006;w.repeatDecay=0.095/snap }
                waste=w
            }
            let amp=s.flare*(0.29+0.57*rev)*(p.adrenaline ? 1.19 : 1)
            let delay=lifting ? 0.024 : 0
            let thud=SoundShot(delay:delay,startPitch:(lifting ? 195 : 123)*(0.6+0.4*snap),endPitch:47,sweep:0.071/snap,peak:0.132*amp,attack:0.004,decay:0.039/snap)
            var crack=SoundShot(delay:delay,startPitch:(lifting ? 3100 : 1470)*(0.65+0.35*snap),endPitch:260,sweep:0.065/snap,peak:0.34*amp,attack:0.002,decay:0.029/snap)
            if lifting && amp>0.66 {crack.repeatDelay=0.106;crack.repeatPeak=0.13*amp;crack.repeatAttack=0.004;crack.repeatDecay=0.033}
            burst=EngineSoundBurst(wastegate:waste,thud:thud,crack:crack)
            nextBurst=t+(p.adrenaline ? 0.083 : 0.16)
        }
        shifting=cut;previousLoad=load;previousGear=p.gear;last=t
        let limit=rpm>=s.redline*0.996 && load>0.65 && sin(t*84)<(-0.08)
        let drive=cut ? 0.15 : limit ? 0.32 : 1
        let torque=(0.66+0.34*audioUnit((p.dynamics?.torque ?? s.torque)/s.torque))*load
        let power=drive*(0.44*load+0.56*torque)
        let idle=pow(1-rev,4),boost=audioUnit(p.nitro)
        let gain=s.volume*(p.adrenaline ? 1.09 : 1)
        let valve=power*power*(2-power),light=(1-power)*(1-power)
        let shade=1-light*(0.34+0.42*(1-s.cruise))
        let cutoff=(340+s.cutoff*(0.17+0.18*rev+power*(0.35+0.47*rev)))*shade
        let inletLevel=0.035+0.13*rev+valve*(0.22+0.46*rev)
        let breath=min(1.05,s.air)*(0.78+0.18*power)*shade
        let whine=s.whine*power*(0.003+0.021*rev)+s.blow*pressure*rev*0.013
        let result=EngineSoundTargets(enginePitch:.init(cycle,0.014,0.025),inletPitch:.init(cycle,0.019,0.028),
          rattlePitch:.init(3.8+1.1/s.pipe+1.3*rev,0.072,0.15),
          rattleVolume:.init(3+idle*(9+s.delay*180)+power*4,0.075,0.22),flutterVolume:.init(62+idle*128+48*power,0.043,0.9),
          mufflerFrequency:.init(min(4900,cutoff),0.048,4),throatFrequency:.init(s.throat*(0.78+0.29*rev+0.34*valve)*s.intake,0.034,3),
          engineVolume:.init(gain*(0.28+0.18*rev+power*(0.41+0.34*rev)+boost*0.14),cut ? 0.009 : 0.026,0.001),
          inletVolume:.init(gain*inletLevel*shade,cut ? 0.012 : 0.073*s.body/s.intake,0.001),
          hissPitch:.init((560+rev*1840+valve*520)*shade,0.048,5),
          hissVolume:.init((0.028+rev*0.047+valve*(0.115+0.084*rev))*breath,0.038,0.002),
          whinePitch:.init(s.whine != 0 ? cycle*s.ratio : 550+pressure*rev*2170,s.whine != 0 ? 0.035 : 0.114,2),
          whineVolume:.init(min(0.030,whine)*(0.77+0.17*power)*shade,0.067,0.0002))
        return .init(targets:result,burst:burst)
    }
}
