import Foundation
@main struct LiveAudioChecks {
    @MainActor static func main() throws {
        let config=try GroundedZxcSportLab.configuration()
        let a=try GroundedRideFrameAdapter(vehicleID:31,configuration:config)
        let b=try GroundedRideFrameAdapter(vehicleID:31,configuration:config)
        let la=a.frameLease!,lb=b.frameLease!
        let point=NativeInputPoint(x:42,y:42)
        precondition(a.begin(.gas,at:point,lease:la) != nil && b.begin(.gas,at:point,lease:lb) != nil)
        var admission=NativeDriveAudioAdmission(),session=VehicleAudioSession()
        let soundTicket=try session.begin(variant:31),token=admission.begin(.downhill)
        var samples=0
        for n in 0...180 {
            let at=10+Double(n)/60
            let r=a.frame(at:at,lease:la,onCommitted:{snap,pose in
                let s=NativeDriveAudioProjection.downhill(snap,pose:pose)
                precondition(s.input.valid && s.input.rpm==snap.ground.drivetrain.rpm && s.input.v==pose.speed && s.input.nitro==snap.ground.assists.nitro)
                precondition(admission.accept(s,lease:token) != nil)
                precondition(admission.accept(s,lease:token) == nil)
                _=try! session.update(s.input,t:Double(s.tick)/120,rain:0,water:0,mix:.original,ticket:soundTicket)
                samples+=1
            })
            let silent=b.frame(at:at,lease:lb)
            precondition(r==silent)
            if r.state.phase != .driving {break}
        }
        precondition(samples>60)
        let oldSamples=samples
        a.pause()
        _=a.frame(at:999,lease:la,onCommitted:{_,_ in samples+=1})
        precondition(samples==oldSamples && admission.stop(token))
        let archive=try CityTileArchive.load(from:URL(fileURLWithPath:CommandLine.arguments[1]))
        let city=try CityVehicleSession(archive:archive),silent=try CityVehicleSession(archive:archive)
        let ct=admission.begin(.city);let st=try session.begin(variant:31)
        precondition(!admission.stop(token))
        let command=PassAssistCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:false)
        var cityTicks=0
        for _ in 0..<120 {
            let s=try city.step(command,lease:city.lease)
            let x=try silent.step(command,lease:silent.lease)
            let q=NativeDriveAudioProjection.city(s)
            precondition(s==x && q.input.valid && q.input.rpm==s.controls.drivetrain.rpm && q.input.slip==s.pose.slip && q.input.dynamics?.frontLoad==s.tyres.suspension.frontLoad)
            precondition(admission.accept(q,lease:token)==nil)
            precondition(admission.accept(q,lease:ct) != nil)
            _=try session.update(q.input,t:Double(q.tick)/120,rain:0,water:0,mix:.original,ticket:st)
            cityTicks+=1
        }
        var input=VehicleSoundInput(variant:31)
        let t=admission.begin(.city)
        func sample(_ tick:Int,_ hits:Int)->NativeDriveAudioSample{.init(mode:.city,tick:tick,input:input,countedHits:hits,impact:0.4)}
        precondition(admission.accept(sample(1,5),lease:t)?.collision==nil)
        precondition(admission.accept(sample(2,6),lease:t)?.collision==0.4)
        precondition(admission.accept(sample(3,6),lease:t)?.collision==nil)
        precondition(admission.accept(sample(2,7),lease:t)==nil)
        precondition(admission.accept(sample(4,2),lease:t)==nil)
        input.rpm = .nan
        precondition(admission.accept(sample(4,6),lease:t)==nil)
        input.rpm=1000
        precondition(admission.stop(t) && admission.accept(sample(4,6),lease:t)==nil)
        print("LIVE_NATIVE_AUDIO_HOST_PASS canyonCommitted=\(samples) cityCommitted=\(cityTicks) exactStateWithAndWithoutAudio=true staleAndDuplicateRefused=true physicalDevice=false")
    }
}
