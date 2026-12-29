import Foundation

@main struct VehicleAudioRenderChecks{
    static func assert(_ test:Bool,_ message:String){if !test{fatalError(message)}}
    static func main()throws{
        let t0=Date(),bank=VehicleWaveBank(),loaded=Date()
        assert(bank.memory.count == 33*2*8*1024,"bank")
        for wave in stride(from:0,to:bank.memory.count,by:1024){assert(bank.memory[wave..<(wave+1024)].allSatisfy{$0.isFinite && abs($0)<=1.00001},"finite waveform")}
        let dsp=VehicleAudioDSP(bank:bank)
        var s=VehicleAudioSession()
        let n=24000
        var pcm=[Float](repeating:0,count:n)
        func render(_ memory: inout [Float]){memory.withUnsafeMutableBufferPointer{dsp.render($0)}}
        var unique=Set<UInt64>(),minimumRMS=Double.infinity,maxPeak=0.0,seconds=0.0
        for id in VehicleVoice.all.indices{
            let ticket=try s.begin(variant:id)
            let voice=VehicleVoice.all[id]
            let input=VehicleSoundInput(variant:id,rpm:voice.redline*0.68,v:42,boost:0.73,nitro:0.6,gear:3,slip:0.2)
            let u=try s.update(input,t:1,rain:0.2,water:0,mix:.original,ticket:ticket)
            dsp.apply(u)
            render(&pcm)
            let rms=sqrt(pcm.reduce(0){$0+Double($1*$1)}/Double(n)),peak=pcm.reduce(0){max($0,abs(Double($1)))}
            assert(rms>0.0007 && peak<0.987 && pcm.allSatisfy{$0.isFinite},"audio bounds/vehicle \(id): \(rms) \(peak)")
            minimumRMS=min(minimumRMS,rms);maxPeak=max(maxPeak,peak)
            var hash:UInt64=0xcbf29ce484222325
            for v in pcm{hash ^= UInt64(v.bitPattern);hash = hash &* 0x100000001b3}
            unique.insert(hash);seconds+=Double(n)/dsp.rate
            dsp.silence();render(&pcm);assert(pcm.allSatisfy{$0==0},"silence")
        }
        assert(unique.count==33,"distinct waveforms")
        let ticket=try s.begin(variant:31)
        var p=VehicleSoundInput(variant:31,rpm:6500,v:42,boost:0.8,nitro:0.9,gear:2,landings:10,roadPulse:8,roadSound:true,roadKick:0.8)
        let first=try s.update(p,t:100,rain:0,water:0,mix:.original,ticket:ticket)
        assert(first.moments.ignite==nil && first.moments.tread==nil && first.moments.land==nil,"no stale start")
        p.nitro=0;p.landings=11;p.roadPulse=9;p.dynamics = .init(touchSpeed:0.1)
        let weak=try s.update(p,t:100.03,rain:0,water:0,mix:.original,ticket:ticket)
        assert(weak.moments.land==nil && weak.moments.tread==nil,"no false landing or double hit")
        p.nitro=0.8;p.landings=12;p.roadPulse=10;p.gear=3;p.dynamics = .init(touchSpeed:7.5)
        let landed=try s.update(p,t:100.06,rain:0.3,water:0.5,mix:.original,ticket:ticket)
        assert(landed.moments.land != nil && landed.moments.ignite != nil && landed.moments.splash != nil,"fresh edges")
        dsp.apply(landed);render(&pcm);assert(pcm.contains{$0 != 0},"landing audible")
        s.stop();dsp.silence();render(&pcm);assert(pcm.allSatisfy{$0==0},"stop hard")
        do{_ = try s.update(p,t:101,rain:0,water:0,mix:.original,ticket:ticket);fatalError("accepted stale ticket")}catch VehicleSoundFailure.staleOwner{}
        let fresh=try s.begin(variant:31),zero=try VehicleAudioMix(engine:0,tyres:0,wind:0,boost:0,impacts:0)
        let resumed=try s.update(p,t:102,rain:0,water:0,mix:zero,ticket:fresh)
        assert(resumed.moments.ignite==nil && resumed.moments.land==nil,"resume no replay")
        dsp.apply(resumed);render(&pcm);assert(pcm.allSatisfy{$0==0},"zero mix")
        do{_ = try s.update(p,t:101,rain:0,water:0,mix:.original,ticket:fresh);fatalError("clock replay")}catch VehicleSoundFailure.invalidInput{}
        p.variant=32;do{_ = try s.update(p,t:103,rain:0,water:0,mix:.original,ticket:fresh);fatalError("foreign car")}catch VehicleSoundFailure.staleOwner{}
        p.variant=31;p.rpm = .nan
        do{_ = try s.update(p,t:103,rain:0,water:0,mix:.original,ticket:fresh);fatalError("nan")}catch VehicleSoundFailure.invalidInput{}
        do{_ = try VehicleAudioMix(engine: .infinity);fatalError("mix inf")}catch VehicleSoundFailure.invalidInput{}
        let elapsed=Date().timeIntervalSince(loaded)
        print("NATIVE_VEHICLE_AUDIO_DSP_PASS cars=33 distinctPCM=33 samples=\(33*n) minRMS=\(minimumRMS) maxPeak=\(maxPeak) bankBytes=\(bank.memory.count*4) landingBytes=\(bank.landingPCM.count*4) coldBankSec=\(loaded.timeIntervalSince(t0)) scriptedAudioSec=\(seconds) hostRenderSec=\(elapsed) physicalDevice=false")
    }
}
