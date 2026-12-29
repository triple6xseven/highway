import Foundation

struct VehicleAudioMix: Equatable {
    let engine,tyres,wind,boost,impacts:Double
    init(engine:Double=1,tyres:Double=1,wind:Double=1,boost:Double=1,impacts:Double=1) throws {
        func valid(_ x:Double)->Bool{x.isFinite && (0...2).contains(x)}
        guard valid(engine),valid(tyres),valid(wind),valid(boost),valid(impacts) else{throw VehicleSoundFailure.invalidInput}
        self.engine=engine;self.tyres=tyres;self.wind=wind;self.boost=boost;self.impacts=impacts
    }
    static let original = try! VehicleAudioMix()
}
struct VehicleAudioFrame {
    let epoch:UInt64,variant:Int
    let engine:EngineSoundTargets,road:RoadSoundTargets,mix:VehicleAudioMix
    let drive:Bool
}
enum AudioMoment{
    case engine(EngineSoundBurst),ignite(SoundShot),splash(SoundShot),landing(VehicleLanding),tread(SoundShot)
    case crash(SoundShot,SoundShot)
}
/// Fixed-size events accompanying the latest control update, with no heap queue.
struct AudioMoments{
    var powertrain:EngineSoundBurst?
    var ignite:SoundShot?,splash:SoundShot?,land:VehicleLanding?,tread:SoundShot?
    var crash:(SoundShot,SoundShot)?
}
struct VehicleAudioUpdate{let frame:VehicleAudioFrame;let moments:AudioMoments}

/// Only read solver telemetry from the current drive session. Epoch scopes every
/// sample and collision. Stop/foreground/switch cannot replay a queued effect.
struct VehicleAudioSession{
    struct Ticket:Equatable{fileprivate let token:UUID;fileprivate let epoch:UInt64;fileprivate let variant:Int}
    private var engine=EngineSoundModel(),epoch:UInt64=0,ticket:Ticket?
    private var lastTime:Double?,landings:UInt64?,roadPulse:UInt64?,burning=false,underwater=false,landingUntil = -Double.infinity,quietUntil = -Double.infinity
    mutating func begin(variant:Int)throws->Ticket{
        guard VehicleVoice.all.indices.contains(variant),epoch<UInt64.max else {throw VehicleSoundFailure.invalidInput}
        epoch+=1;let t=Ticket(token:UUID(),epoch:epoch,variant:variant);ticket=t
        engine.reset();lastTime=nil;landings=nil;roadPulse=nil;burning=false;underwater=false
        landingUntil = -.infinity;quietUntil = -.infinity;return t
    }
    mutating func stop(){ticket=nil;engine.reset();lastTime=nil;landings=nil;roadPulse=nil}
    mutating func update(_ p:VehicleSoundInput,t:Double,rain:Double,water:Double,mix:VehicleAudioMix,ticket:Ticket,driving:Bool=true)throws->VehicleAudioUpdate {
        guard self.ticket==ticket,p.variant==ticket.variant else{throw VehicleSoundFailure.staleOwner}
        guard p.valid,t.isFinite,t>=0,(lastTime.map{t>$0} ?? true),
              rain.isFinite,water.isFinite,(0...1).contains(rain),(0...1).contains(water) else{throw VehicleSoundFailure.invalidInput}
        let first=lastTime==nil,lastLanding=landings,lastRoad=roadPulse
        if let n=lastLanding,let m=p.landings,m<n {throw VehicleSoundFailure.invalidInput}
        if first{burning=p.nitro>=0.07;underwater=water>0.38}
        let boostStart=p.nitro>0.2 && !burning,enteredWater=water>0.38 && !underwater
        if boostStart{burning=true}else if p.nitro<0.07{burning=false}
        if enteredWater{underwater=true}else if water<0.15{underwater=false}
        let frame=try engine.update(p,audioTime:t)
        lastTime=t;landings=p.landings;roadPulse=p.roadPulse
        var moments=AudioMoments(powertrain:frame.burst)
        if driving {
            if boostStart{moments.ignite = .init(startPitch:p.adrenaline ? 113:94,endPitch:p.adrenaline ? 186:154,sweep:0.085,
                                                peak:p.adrenaline ? 0.158:0.125,attack:0.024,decay:p.adrenaline ? 0.087:0.073)}
            if enteredWater{moments.splash = .init(startPitch:3100,endPitch:220,sweep:0.6,peak:0.48,attack:0.025,decay:0.38)}
            let landed=(lastLanding.flatMap{old in p.landings.map{$0>old}} ?? false)
            if landed && t>=landingUntil && mix.impacts>0,let land=RoadAudio.landing(p,rain:rain) {
                moments.land=land;landingUntil=t+0.16;quietUntil=t+0.085
            }
            if !first && !landed && p.roadSound==true && p.roadPulse != lastRoad && t>=quietUntil {
                moments.tread = .init(startPitch:460,endPitch:102,sweep:0.085,peak:min(0.33,abs(p.roadKick ?? 0)*0.28),attack:0.003,decay:0.056)
            }
        }
        let road=driving ? RoadAudio.targets(p,rain:rain,water:water) : RoadSoundTargets(waterFrequency:.init(18000,0.02,1))
        return .init(frame:.init(epoch:ticket.epoch,variant:p.variant,engine:frame.targets,road:road,mix:mix,drive:driving),moments:moments)
    }
    func crash(_ force:Double,ticket:Ticket)throws->(SoundShot,SoundShot){
        guard self.ticket==ticket else{throw VehicleSoundFailure.staleOwner}
        guard force.isFinite else{throw VehicleSoundFailure.invalidInput}
        let power=max(0.06,min(1,force))
        return (.init(startPitch:84+45*power,endPitch:35,sweep:0.18+power*0.13,peak:0.48*power,attack:0.004,decay:0.13+0.08*power),
                .init(startPitch:1280+1330*power,endPitch:227,sweep:0.4,peak:0.31*power,attack:0.009,decay:0.16+0.10*power))
    }
}
