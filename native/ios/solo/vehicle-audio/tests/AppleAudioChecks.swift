#if canImport(AVFoundation)
import Foundation
import AVFoundation

@main @MainActor struct AppleAudioChecks{
    static func main()throws{
        let engine=AVAudioEngine(),bank=VehicleWaveBank()
        let source=try NativeVehicleAudioSource(engine:engine,output:engine.mainMixerNode,waveBank:bank)
        guard let format=AVAudioFormat(standardFormatWithSampleRate:48000,channels:1),
              let pcm=AVAudioPCMBuffer(pcmFormat:format,frameCapacity:512) else{fatalError("format")}
        try engine.enableManualRenderingMode(.offline,format:format,maximumFrameCount:512)
        try engine.start()
        defer{source.disconnect();engine.stop();engine.disableManualRenderingMode()}
        func measure(blocks:Int)throws->(peak:Double,rms:Double,samples:Int){
            var peak=0.0, sum=0.0,count=0
            for _ in 0..<blocks{
                let result=try engine.renderOffline(512,to:pcm)
                guard result == .success,pcm.frameLength==512,let ch=pcm.floatChannelData else{fatalError("offline block \(result)")}
                for i in 0..<Int(pcm.frameLength){
                    let v=Double(ch[0][i]);guard v.isFinite else{fatalError("nonfinite signal")}
                    sum+=v*v;peak=max(peak,abs(v));count+=1
                }
            }
            return(peak,sqrt(sum/Double(count)),count)
        }
        let ticket=try source.begin(variant:31)
        let zxc=VehicleSoundInput(variant:31,rpm:6200,v:42,boost:0.72,nitro:0.8,gear:3,slip:0.18)
        try source.submit(zxc,t:1,rain:0.2,mix:.original,ticket:ticket)
        let driving=try measure(blocks:32)
        guard driving.rms>0.005 && driving.peak<0.987 else{fatalError("Apple driving source quiet/clipped: \(driving)")}
        source.stop()
        _ = try measure(blocks:4)
        let quiet=try measure(blocks:8);guard quiet.peak==0 else{fatalError("stop was audible: \(quiet)")}
        do{try source.submit(zxc,t:2,ticket:ticket);fatalError("old ticket accepted")}catch VehicleSoundFailure.staleOwner{}
        let fresh=try source.begin(variant:1)
        let kaido=VehicleSoundInput(variant:1,rpm:4500,v:39,boost:0.61,gear:2,slip:0.15)
        try source.submit(kaido,t:3,ticket:fresh)
        let second=try measure(blocks:32);guard second.rms>0.005 && second.peak<0.987 && abs(driving.rms-second.rms)>0.001 else{fatalError("new owner \(second)")}
        source.stop()
        _ = try measure(blocks:4);let final=try measure(blocks:8)
        guard final.peak==0 else{fatalError("second stop")}
        print("VEHICLE_AUDIO_APPLE_OFFLINE_PASS samples=\(driving.samples+second.samples) zxcRMS=\(driving.rms) kaidoRMS=\(second.rms) maxPeak=\(max(driving.peak,second.peak)) afterStopZero=\(quiet.samples+final.samples) realPhone=false")
    }
}
#endif
