import Foundation
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ value:Bool,_ what:String)throws {if !value{throw Failure(what)}}
private func nonnil<T>(_ x:T?,_ what:String)throws->T{guard let x else{throw Failure(what)};return x}
@main @MainActor enum PausedSourceChecks {
    static func main()throws {
        let cwd=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let composedURL=cwd.appendingPathComponent("CityComposedVisualAssetsV1")
        let legacy=try CityPracticeResourceBundle.load(root:composedURL.appendingPathComponent("CityPracticeAssets"))
        let advanced=try CityPracticeAdvancedResourcesV1.load(root:cwd.appendingPathComponent("CityPracticeAdvancedAssetsV1"))
        let composed=try CityComposedVisualResources.load(root:composedURL)
        let obstacles=try Data(contentsOf:cwd.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        func open()throws->CityPracticeStage{
            try CityPracticeStage.openQualifiedLocalRecoveryForHost(legacy.stageAssets,recoveryAssets:physical,start:.orbital,streamDigest:stream,digest:digest)
        }
        let stage=try open(),baseline=try open(),other=try open()
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let kit=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.signatureKit())
        let store=ZxcAccessoryKitStore("ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81")
        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:512)
        let otherAppearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:512)
        let controlAppearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:512)
        func start(_ stage:CityPracticeStage,_ appearance:ZxcAppearanceSelectionOwner)throws->CityStageRun{
            let run=try stage.resume()
            let cache=CityTerrainVisualSelectionCache(composed.terrain.selection)
            try require(try stage.openAdvancedQualificationForHost(run:run,resources:composed,obstacles:obstacles,appearance:appearance,cache:cache),"actual source owners open")
            _=try nonnil(stage.advancedQualificationFrame(run:run,dt:0,width:896,height:414),"first live source")
            return run
        }
        var run=try start(stage,appearance),controlRun=try start(baseline,controlAppearance)
        let otherRun=try start(other,otherAppearance)
        try require(stage.openPausedGarageForHost()==nil,"running garage forbidden")
        for _ in 0..<4{
            _=try nonnil(stage.advance(seconds:TickClock.stepSeconds,run:run),"actual stage tick")
            _=try nonnil(baseline.advance(seconds:TickClock.stepSeconds,run:controlRun),"actual baseline tick")
            _=try nonnil(stage.advancedQualificationFrame(run:run,dt:TickClock.stepSeconds,width:896,height:414),"live frame")
            _=try nonnil(baseline.advancedQualificationFrame(run:controlRun,dt:TickClock.stepSeconds,width:896,height:414),"baseline live frame")
        }
        try require(stage.pause(run:run) && baseline.pause(run:controlRun) && other.pause(run:otherRun),"explicit pause")
        let frozen=stage.readout,sourceClock=stage.x33SourceClockForHost
        try require(frozen==baseline.readout,"identical frozen physical states")
        let scope=try nonnil(stage.openPausedGarageForHost(),"fresh paused scope")
        let foreign=try nonnil(other.openPausedGarageForHost(),"foreign scope")
        try require(stage.openPausedGarageForHost()==nil,"exclusive preview")
        do{_ = try stage.resume();throw Failure("preview admitted drive")}catch CityStageError.invalidTransition{}
        do{try stage.restart();throw Failure("preview admitted restart")}catch CityStageError.invalidTransition{}
        let g=try nonnil(appearance.capture(),"actual effective stock generation").generation
        try require(try stage.pausedGarageFrame(foreign,generation:g,yaw:0,width:896,height:414)==nil,"foreign scope denied")
        let initial=try nonnil(stage.pausedGarageFrame(scope,generation:g,yaw:0,width:896,height:414),"first real frozen garage source")
        try require(initial.look.generation==g && initial.stamp.snapshot==frozen.snapshot && initial.camera.displaySeconds==0,"exact same tick/owner")
        let pivot=initial.camera.view.target
        let request=try appearance.request(kit,store:store)
        let prepared=try nonnil(appearance.prepare(request,projectedPixels:512),"actual appearance preparation fixture")
        let fitted=try nonnil(appearance.commit(prepared),"effective non-stock generation")
        try require(try stage.pausedGarageFrame(scope,generation:g,yaw:0,width:896,height:414)==nil,"stale generations refused")
        try require(try stage.withAdvancedQualificationForHost(initial){_,_ in true}==nil,"old frame invalidated by appearance")
        let body=try nonnil(stage.pausedGarageFrame(scope,generation:fitted.generation,yaw:1.2,width:896,height:414),"body/orbit preview")
        try require(body.camera.view.target==pivot && body.camera.view.eye != initial.camera.view.eye,"real orbit around frozen car")
        let paint=try NativeVehicleFinish.stock(vehicleID:31).custom(0xA14AFF)
        let colorRequest=try appearance.request(kit,store:store,finish:paint)
        let color=try nonnil(appearance.commit(nonnil(appearance.prepare(colorRequest,projectedPixels:512),"paint preparation")),"color generation")
        let colored=try nonnil(stage.pausedGarageFrame(scope,generation:color.generation,yaw:1.2,width:896,height:414),"body+finish")
        try require(colored.camera.view.eye==body.camera.view.eye && colored.camera.view.target==body.camera.view.target && colored.look.finish==paint,"cosmetic edit preserves manual yaw")
        let proof=try stage.withAdvancedQualificationForHost(colored){binding,accepted in
            try require(binding.current(accepted.frame) && accepted.stamp.snapshot==frozen.snapshot,"actual paused composed terrain/traffic/street receipt")
            try require(stage.advance(seconds:TickClock.stepSeconds,run:run)==nil,"no hidden drive")
            let terrain=try CityTerrainContextDrawPlan(accepted.frame.terrain.bins,mesh:composed.terrain)
            let traffic=try nonnil(binding.withAcceptedTraffic(accepted.frame){authority,r,moving in
                try CityTrafficComposedPlan(authority:authority,run:r,query:moving.query,frame:moving,glClipColumns:accepted.glClipColumns,material:accepted.material,width:896,height:414,archive:composed.traffic)
            },"actual paused traffic plan")
            try require(!terrain.batches.isEmpty && traffic.isCurrent(),"actual CPU plans current")
            return true
        }
        try require(proof==true && !stage.x33CanAttemptForHost(colored),"one-shot stage candidate")
        try require(stage.readout==frozen && stage.x33SourceClockForHost==sourceClock,"no physical/time change across previews")
        let revert=try appearance.request(stock,store:store,finish:NativeVehicleFinish.stock(vehicleID:31))
        let rollback=try nonnil(appearance.commit(nonnil(appearance.prepare(revert,projectedPixels:512),"rollback prep")),"rollback")
        let restored=try nonnil(stage.pausedGarageFrame(scope,generation:rollback.generation,yaw:1.2,width:896,height:414),"rollback same view")
        try require(restored.look.prepared.descriptor==stock && restored.look.finish==initial.look.finish && restored.camera.view.eye==colored.camera.view.eye,"rollback exact body, orbit retained")
        try require(stage.closePausedGarage(scope) && !stage.closePausedGarage(scope),"one-shot close")
        try require(try stage.withAdvancedQualificationForHost(restored){_,_ in true}==nil,"closed candidate refused")
        run=try stage.resume();controlRun=try baseline.resume()
        try require(try stage.pausedGarageFrame(scope,generation:rollback.generation,yaw:1.2,width:896,height:414)==nil,"retired paused scope cannot resume")
        let a=try nonnil(stage.advancedQualificationFrame(run:run,dt:0,width:896,height:414),"real drive returns")
        let b=try nonnil(baseline.advancedQualificationFrame(run:controlRun,dt:0,width:896,height:414),"baseline drive returns")
        try require(a.camera.view.eye==b.camera.view.eye && a.camera.view.target==b.camera.view.target,"garage does not change driving camera history")
        _=try nonnil(stage.advance(seconds:TickClock.stepSeconds,run:run),"actual next drive")
        _=try nonnil(baseline.advance(seconds:TickClock.stepSeconds,run:controlRun),"control next drive")
        try require(stage.readout==baseline.readout,"physics exact after preview")
        try stage.retire();try baseline.retire();try other.retire()
        print("ASHLEY_PAUSED_GARAGE_SOURCE_PASS actualStage=true posesEqual=true sourceClockEqual=true currentFrameOneShot=true ownerRefusals=12 noGPU=true runtime=false")
    }
}
