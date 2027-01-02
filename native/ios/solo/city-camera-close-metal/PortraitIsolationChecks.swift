import Foundation
@main @MainActor enum PortraitIsolationChecks {
    enum Failure:Error,CustomStringConvertible {case invalid(String);var description:String{switch self{case .invalid(let s):return s}}}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Failure.invalid(message)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.invalid(label)};return x}
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true),resources=try CityComposedVisualResources.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1"))
        let legacy=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        let domain=CityExpandedWorldDomain.observedWestOrchid147
        try require(domain.available && CityExpandedWorldDomain.product==domain && domain.tileIDs.count==147,"exact selected West147")
        let physical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:domain,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        // Genuine selected product Stage host entry point; no physical drawable.
        let crestRoot=root.appendingPathComponent("ZxcAppearanceStockV1/vehicles/zxc-mobile")
        let crest=try CityCrestVisualSupport.load(base:crestRoot.appendingPathComponent("geometry.json"),sidecar:crestRoot.appendingPathComponent("materials.json"),catalogRoot:crestRoot.deletingLastPathComponent().deletingLastPathComponent())
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let collision=try need(physical.matchedCollisionReceipt,"matched archive")
        let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot,matchedCollision:collision)
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings"))
        let facades=try CityHeliosFacadeSupplement.loadProductAsterion(base:base,bundleRoot:root)
        let palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),archive:archive)
        let skyline=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline"))
        let parked=try CityParkedTrafficArchive(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin")),registry:try CityTrafficRegistry(data:physical.registry))
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")))
        let glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        var population=CityAsterionPopulationAssets(facades:facades,skyline:skyline,palms:palms,parked:parked,decoration:CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt()))
        population.forest=try CityOriginalForestResources.load(root:root.appendingPathComponent(CityOriginalForestResources.directory),archive:archive)
        try require(CitySourceEcoResolution.extent(pointsWidth:414,pointsHeight:896,nativeScale:3)==nil,"portrait Eco surface refused")
        var facadeRefusals=0,brokenRefusals=0,positive=0
        // Each unsupported portrait starts with its own genuinely new physical
        // session; it must not poison another valid owner's test.
        for mode in [CityChaseMode.stockReducedNoOptics,.stockReducedCloseNoOptics] {
            let session=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
            let handlers=try need(session.handlers(),"actual owner")
            try require(session.confirmAttachment(true),"actual attached host");session.setFocused(true);session.certifyLayout(true)
            let before=session.readout.snapshot,owner=session.physicalOwnerForHost
            try require(before.ticks==0 && !session.presentationAvailable && handlers.currentLease()==nil,"fresh physical owner at source clock zero")
            func start()throws->CityStageRun {
                let run=try session.beginDrawablePreview()
                try require(try session.openAsterionSource(run:run,terrain:resources.terrain,obstacles:obstacles,population:population,crestSupport:crest,drivingMode:mode),"actual source mount")
                let zero=try need(session.initialDrawableInterval(run:run),"actual zero interval")
                try require(zero.committed==0 && zero.due==0 && session.readout.snapshot==before && session.physicalOwnerForHost==owner,"same physical snapshot and owner, no physics")
                return run
            }
            // Positive control before the terminal source miss, then explicit
            // valid pause retains physical source histories.
            let legal=try start(),frame=try need(try session.prepareAsterionSource(run:legal,width:986,height:455),"actual legal landscape frame")
            try require(frame.camera.view.drivingMode==mode && session.acceptsAsterionSource(frame),"actual selected mode")
            try require(try session.withAsterionScene(frame){p,_,_,current in _=try CityAdvancedSkyPacket.prepareAsterion(p);return current()}==true,"real Stage packet, no GPU")
            try require(session.pause(run:legal),"actual user Pause");positive+=1
            let unsupported=try start()
            do {
                _=try session.prepareAsterionSource(run:unsupported,width:455,height:986)
                throw Failure.invalid("portrait unexpectedly returned")
            }catch CityHeliosFacadeError.view {facadeRefusals+=1}
            try require(try session.prepareAsterionSource(run:unsupported,width:986,height:455)==nil,"failed run no reusable source")
            try require(try !session.openAsterionSource(run:unsupported,terrain:resources.terrain,obstacles:obstacles,population:population,crestSupport:crest,drivingMode:mode),"failed run cannot reopen source")
            try require(!session.acceptsAsterionSource(frame) && !session.presentationAvailable && handlers.currentLease()==nil && session.readout.snapshot==before,"portrait no authority/physics")
            try require(session.pause(run:unsupported),"pause after explicit refusal")
            // Exact counterexample to the old harness assumption: a new epoch
            // is NOT a fresh physical owner after a lost source interval.
            let poisoned=try start()
            do {
                _=try session.prepareAsterionSource(run:poisoned,width:986,height:455)
                throw Failure.invalid("broken physical source history reopened")
            }catch CityReefShoalError.scope {brokenRefusals+=1}
            try require(try session.prepareAsterionSource(run:poisoned,width:986,height:455)==nil,"poisoned owner no source receipt")
            try require(session.pause(run:poisoned) && !session.presentationAvailable && handlers.currentLease()==nil && session.readout.snapshot==before && session.physicalOwnerForHost==owner,"same physical owner stays refused atomically")
            try session.retire();try require(handlers.currentLease()==nil && !session.presentationAvailable,"owner retired")
        }
        try require(facadeRefusals==2 && brokenRefusals==2 && positive==2,"both mode controls independently reproduced")
        print("CITY_CLOSE_ACTUAL_STAGE_PORTRAIT_ISOLATION_PASS freshOwners=2 legalLandscapeSources=2 portraitFacadeRefusals=2 sameOwnerBrokenRefusals=2 actualGPU=false actualDrawable=false inputLease=false physicsTicks=0 physicalIPhone=false")
    }
}
