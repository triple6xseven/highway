import Foundation
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ value:Bool,_ what:String)throws {if !value{throw Failure(what)}}
private func need<T>(_ value:T?,_ what:String)throws->T {guard let value else{throw Failure(what)};return value}
@main @MainActor enum StartupStageChecks {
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
        let directory=FileManager.default.temporaryDirectory.appendingPathComponent("highway-start-stage-"+UUID().uuidString,isDirectory:true)
        defer{try? FileManager.default.removeItem(at:directory)}
        let body=NativeGarageKitFileStore(directory:directory),finish=NativeFinishFileStore(directory:directory)
        let kit=NativeBodyKitCode.stock.signatureKit()
        let custom=try NativeVehicleFinish(paint:4,rim:2,coat:0xA14AFF,stripe:false)
        _=try body.save(.init(equipped:kit),replacing:body.load(vehicleID:31))
        _=try finish.save(custom,replacing:finish.load(vehicleID:31))
        // New owner/same actual durable records, identical initial construction
        // to the product loader, no preliminary stock preparation.
        let initial=try NativeGarageInitialAppearance.read(directory:directory)
        let factory=try NativeGarageInitialAppearance.factory()
        let store=ZxcAccessoryKitStore("ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81")
        let stockStore=ZxcAccessoryKitStore(store.catalogSHA256)
        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:initial.descriptor,projectedPixels:512,finish:initial.finish)
        let stock=try ZxcAppearanceSelectionOwner(store:stockStore,initial:factory.descriptor,projectedPixels:512,finish:factory.finish)
        let stage=try open(),baseline=try open()
        func start(_ stage:CityPracticeStage,_ look:ZxcAppearanceSelectionOwner)throws->CityStageRun {
            let run=try stage.resume()
            let cache=CityTerrainVisualSelectionCache(composed.terrain.selection)
            try require(try stage.openAdvancedQualificationForHost(run:run,resources:composed,obstacles:obstacles,appearance:look,cache:cache),"actual source open")
            return run
        }
        let run=try start(stage,appearance),control=try start(baseline,stock)
        let f=try need(stage.advancedQualificationFrame(run:run,dt:0,width:896,height:414),"initial native source")
        let b=try need(baseline.advancedQualificationFrame(run:control,dt:0,width:896,height:414),"baseline source")
        try require(f.look.generation==0 && f.look.prepared.descriptor.equipped==kit && f.look.finish==custom,"initial real tuned source")
        try require(b.look.prepared.descriptor.equipped == .stock && f.stamp.snapshot.ticks==0 && f.stamp.snapshot==b.stamp.snapshot,"zero tick and exact stock physics")
        try require(try stage.withAdvancedQualificationForHost(f){_,accepted in accepted.look.finish==custom && accepted.look.prepared.descriptor.equipped==kit}==true,"real accepted initial appearance")
        try require(store.prepareCount==1 && stockStore.prepareCount==1,"one initial preparation per store")
        for _ in 0..<120 {
            _=try need(stage.advance(seconds:TickClock.stepSeconds,run:run),"actual tuned physics")
            _=try need(baseline.advance(seconds:TickClock.stepSeconds,run:control),"actual stock physics")
            try require(stage.readout==baseline.readout,"no physics mutation from startup appearance")
        }
        try require(store.prepareCount==1,"no per-tick appearance preparation")
        try stage.retire();try baseline.retire()
        print("ASHLEY_GARAGE_STARTUP_STAGE_PASS initialTick=0 exactPhysicsTicks=120 actualStage=true prepareCalls=1 hostAssetFixture=true noGPU=true")
    }
}
