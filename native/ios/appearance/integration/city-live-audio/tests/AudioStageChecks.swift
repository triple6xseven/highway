import Foundation
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ value:Bool,_ what:String)throws {if !value{throw Failure(what)}}
private func need<T>(_ value:T?,_ what:String)throws->T {guard let value else{throw Failure(what)};return value}
@main @MainActor enum AudioStageChecks {
    static func main()throws {
        let assets=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let composedURL=assets.appendingPathComponent("CityComposedVisualAssetsV1")
        let legacy=try CityPracticeResourceBundle.load(root:composedURL.appendingPathComponent("CityPracticeAssets"))
        let advanced=try CityPracticeAdvancedResourcesV1.load(root:assets.appendingPathComponent("CityPracticeAdvancedAssetsV1"))
        let composed=try CityComposedVisualResources.load(root:composedURL)
        let obstacles=try Data(contentsOf:assets.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        func open()throws->CityPracticeStage{
            try CityPracticeStage.openQualifiedLocalRecoveryForHost(legacy.stageAssets,recoveryAssets:physical,start:.orbital,streamDigest:stream,digest:digest)
        }
        let stage=try open(),baseline=try open(),look=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let store=ZxcAccessoryKitStore("ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81")
        let a=try ZxcAppearanceSelectionOwner(store:store,initial:look,projectedPixels:512)
        let b=try ZxcAppearanceSelectionOwner(store:store,initial:look,projectedPixels:512)
        var sequence=[Int](),reentries=0,rejected=0,admission=NativeDriveAudioAdmission(),session=VehicleAudioSession()
        let audio=admission.begin(.city),ticket=try session.begin(variant:31)
        // Observe the actual committed solver owner; no simulated input or
        // capture from a render callback. Reentry into the real Stage fails.
        let run=try stage.resume(),control=try baseline.resume()
        stage.onAudioTick={state in
            let s=NativeDriveAudioProjection.city(state)
            precondition(s.tick==state.ticks && s.input.valid && s.input.rpm==state.controls.drivetrain.rpm)
            precondition(stage.advance(seconds:0,run:run)==nil);reentries+=1
            precondition(admission.accept(s,lease:audio) != nil)
            precondition(admission.accept(s,lease:audio)==nil);rejected+=1
            _=try! session.update(s.input,t:Double(s.tick)/120,rain:0,water:0,mix:.original,ticket:ticket)
            sequence.append(s.tick)
        }
        func prepare(_ stage:CityPracticeStage,_ run:CityStageRun,_ look:ZxcAppearanceSelectionOwner)throws {
            let cache=CityTerrainVisualSelectionCache(composed.terrain.selection)
            try require(try stage.openAdvancedQualificationForHost(run:run,resources:composed,obstacles:obstacles,appearance:look,cache:cache),"actual source open")
            _=try need(stage.advancedQualificationFrame(run:run,dt:0,width:896,height:414),"initial real source")
        }
        try prepare(stage,run,a);try prepare(baseline,control,b);try require(sequence.isEmpty,"no audio at initialization or first view")
        _=try need(stage.advance(seconds:0,run:run),"zero callback");try require(sequence.isEmpty,"zero time no sample")
        for i in 0..<120 {
            let command=PassAssistCommand(steer:sin(Double(i)*0.02)*0.2,throttle:0.8,brake:0,handbrake:0,nitro:false)
            _=try need(stage.advance(seconds:TickClock.stepSeconds,run:run,sampleInput:{command}),"actual audible physics")
            _=try need(baseline.advance(seconds:TickClock.stepSeconds,run:control,sampleInput:{command}),"actual silent physics")
            try require(stage.readout==baseline.readout,"audio changes no physics")
            try require(try stage.observeAdvancedInterval(run:run,dt:TickClock.stepSeconds,width:896,height:414),"source interval")
            try require(try baseline.observeAdvancedInterval(run:control,dt:TickClock.stepSeconds,width:896,height:414),"silent source interval")
        }
        try require(sequence==Array(1...120) && reentries==120 && rejected==120,"one sample and refused reentry/duplicate per committed tick")
        try require(stage.pause(run:run) && baseline.pause(run:control),"actual pause")
        try require(admission.stop(audio) && stage.advance(seconds:TickClock.stepSeconds,run:run)==nil,"old drive refused")
        let scope=try need(stage.openPausedGarageForHost(),"paused garage scope")
        let generation=try need(a.capture(),"appearance").generation
        for yaw in [0.0,0.2,1.0,-0.5] {_=try need(stage.pausedGarageFrame(scope,generation:generation,yaw:yaw,width:896,height:414),"real frozen garage source")}
        try require(sequence.count==120,"garage orbit emits no audio tick")
        try require(stage.closePausedGarage(scope),"garage closed");stage.onAudioTick=nil
        try stage.retire();try baseline.retire()
        print("ASHLEY_X44_LIVE_AUDIO_STAGE_PASS exactPhysicsTicks=120 actualCommittedSamples=120 reentryRefused=120 duplicateRefused=120 zeroStartupSamples=true zeroGarageSamples=true noGPU=true noPlayback=true")
    }
}
