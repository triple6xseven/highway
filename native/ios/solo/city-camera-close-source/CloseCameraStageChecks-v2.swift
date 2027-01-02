import Foundation
@main @MainActor enum CloseCameraChecks {
    enum Failure:Error{case invalid(String)}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Failure.invalid(message)}}
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true),resources=try CityComposedVisualResources.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1"))
        let world=try CityAdvancedChaseWorld.load(terrain:resources.terrain,obstacleBytes:Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json")))
        for (w,h) in [(986,455),(455,986)] {
            let normal=try CityAdvancedChaseMath.project(world:world,x:0,z:127,bearing:0,base:0,grade:0,dt:0,reset:true,priorBoom:nil,width:w,height:h,reach:305.76,tick:0)
            let close=try CityAdvancedChaseMath.project(world:world,x:0,z:127,bearing:0,base:0,grade:0,dt:0,reset:true,priorBoom:nil,width:w,height:h,reach:305.76,tick:0,mode:.stockReducedCloseNoOptics)
            let want=(w<h ? 7.53:6.14)*0.84
            try require(close.boom<=want+1e-8 && close.view.fov==(w<h ? 64:53) && close.view.near==0.23 && close.view.far==915,"original close lens/boom contract")
            try require(normal.view.eye != close.view.eye,"actual separate close camera pose")
            try require(close.terrainInput.eye==[close.view.eye.x,close.view.eye.y,close.view.eye.z],"same camera identity for terrain")
            print("ACTUAL_CITY_CLOSE_SOURCE_SMOKE_PASS",w,h,"chase",normal.boom,"close",close.boom,"eye",close.view.eye,"FOV",close.view.fov)
        }


        let legacy=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        let domain=CityExpandedWorldDomain.observedWestOrchid147
        let physical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:domain,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
        _=session.handlers()
        try require(session.confirmAttachment(true),"actual single Stage attachment")
        session.setFocused(true);session.certifyLayout(true)
        let crestRoot=root.appendingPathComponent("ZxcAppearanceStockV1/vehicles/zxc-mobile")
        let crest=try CityCrestVisualSupport.load(base:crestRoot.appendingPathComponent("geometry.json"),sidecar:crestRoot.appendingPathComponent("materials.json"),catalogRoot:crestRoot.deletingLastPathComponent().deletingLastPathComponent())
        let before=session.readout.snapshot,obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))

        guard let collision=physical.matchedCollisionReceipt else{throw Failure.invalid("matched collision absent")}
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
        var old:CityAsterionSourceFrame?,oldRun:CityStageRun?
        for (mode,fov) in [(CityChaseMode.stockReducedNoOptics,68.0),(.stockReducedCloseNoOptics,53.0),(.stockReducedNoOptics,68.0)] {
            let run=try session.resume()
            if let oldRun{try require(run != oldRun,"fresh Stage run")}
            if let old{try require(!session.acceptsAsterionSource(old),"old frame cannot certify new mount")}
            do{_=try session.openAsterionSource(run:run,terrain:resources.terrain,obstacles:obstacles,population:population,crestSupport:crest,drivingMode:.cockpitOrBonnet);throw Failure.invalid("unsupported Stage mount accepted")}catch CityChaseError.unsupportedMode{}
            try require(try session.openAsterionSource(run:run,terrain:resources.terrain,obstacles:obstacles,population:population,crestSupport:crest,drivingMode:mode),"actual selected Stage mount admitted")
            try require(try !session.openAsterionSource(run:run,terrain:resources.terrain,obstacles:obstacles,crestSupport:crest,drivingMode:mode),"duplicate source denied")
            guard let baseline=session.advance(at:1000,run:run) else{throw Failure.invalid("no Stage baseline")}
            try require(baseline.committed==0 && baseline.readout.snapshot==before,"switch renders without physics advancement")
            guard let frame=try session.prepareAsterionSource(run:run,width:986,height:455) else{throw Failure.invalid("no actual camera receipt")}
            try require(frame.camera.view.drivingMode==mode && frame.camera.view.fov==fov && frame.camera.resetView && session.acceptsAsterionSource(frame),"actual typed mount and real reset")
            try require(!session.presentationAvailable,"CPU source does not fake presentation")
            let mat=try CityStockTerrainUniforms.asterionSceneCandidate(frame)
            _=try CitySkylineDrawPacket.prepareAsterion(view:frame.camera.view,input:frame.camera.terrainInput,material:mat)
            let accepted=try session.withAsterionScene(frame){packet,_,_,current in
                try require(current(),"same actual Stage scene")
                _=try CityAdvancedSkyPacket.prepareAsterion(packet)
                return true
            }
            try require(accepted==true,"actual typed sky and skyline scene")
            try require(try session.withAsterionScene(frame){_,_,_,_ in true}==nil,"one current source submission")
            if let old{try require(frame.camera.id != old.camera.id && frame.camera.view.eye != old.camera.view.eye,"different actual view and ID")}
            try require(session.pause(run:run),"actual Stage pause")
            try require(session.readout.snapshot==before && !session.acceptsAsterionSource(frame),"pause retires camera without rewriting physics")
            old=frame;oldRun=run
            print("CITY_CLOSE_STAGE_SWITCH_PASS",mode,fov,frame.camera.view.eye)
        }
        try session.retire()
        if let file=ProcessInfo.processInfo.environment["CLOSE_CAMERA_ORACLE"] {
            let raw=try JSONSerialization.jsonObject(with:Data(contentsOf:URL(fileURLWithPath:file))) as! [String:Any]
            let cases=raw["cases"] as! [[String:Any]]
            var count=0,comparisons=0,failures=0,maxDelta=0.0,shortened=0,second=0,resets=0
            func vec(_ p:SIMD3<Double>)->[Double]{[p.x,p.y,p.z]}
            func flat(_ p:[SIMD4<Double>])->[Double]{p.flatMap{[$0.x,$0.y,$0.z,$0.w]}}
            for c in cases {
                let id=c["id"] as! String
                for r in c["rows"] as! [[String:Any]] {
                    let tick=r["tick"] as! Int,physical=r["physical"] as! [String:Any],p=physical["pose"] as! [String:Any]
                    for f in r["frames"] as! [[String:Any]] where f["viewID"] as! String == "close" {
                        let w=f["width"] as! Int,h=Int((Double(w)/(f["aspect"] as! Double)).rounded())
                        do {
                            try require((physical["brokenShelters"] as! [Int]).isEmpty,"source shelter ledger must be intact")
                            let sourceLedger=CityShelterLedger()
                            let a=try CityAdvancedChaseMath.project(world:world,x:p["x"] as! Double,z:p["z"] as! Double,bearing:f["sceneBearing"] as! Double,base:f["verticalBase"] as! Double,grade:f["grade"] as! Double,dt:f["dt"] as! Double,reset:f["reset"] as! Bool,priorBoom:f["priorBoom"] as? Double,width:w,height:h,reach:305.76,tick:tick,shelters:sourceLedger,mode:.stockReducedCloseNoOptics)
                            let rays=f["rays"] as! [[String:Any]]
                            var okay=true
                            func check(_ name:String,_ actual:[Double],_ expected:[Double],_ tolerance:Double=2e-7) {
                                if actual.count != expected.count{okay=false;return}
                                for (x,y) in zip(actual,expected){comparisons+=1;let d=abs(x-y);maxDelta=max(maxDelta,d);if !d.isFinite || d>tolerance {if okay && failures<12{print("MISMATCH",id,tick,name,x,y,d)};okay=false}}
                            }
                            check("scalars",[a.boom,a.squeezed,a.terrainHeight,a.view.fov,a.view.near,a.view.far,a.view.aspect],[f["boom"] as! Double,f["squeezed"] as! Double,f["terrainHeight"] as! Double,f["fov"] as! Double,f["near"] as! Double,f["far"] as! Double,f["aspect"] as! Double])
                            check("eye",vec(a.view.eye),f["eye"] as! [Double]);check("target",vec(a.view.target),f["target"] as! [Double])
                            check("view",flat(a.view.view),f["view"] as! [Double]);check("projection",flat(a.view.projection),f["projection"] as! [Double]);check("clip",flat(a.view.clip),f["clip"] as! [Double]);check("planes",a.view.planes.flatMap{$0},(f["planes"] as! [[Double]]).flatMap{$0})
                            check("first ray",[a.first.allowed],[rays[0]["allowed"] as! Double])
                            if rays.count==2,let b=a.second{second+=1;check("second ray",[b.allowed],[rays[1]["allowed"] as! Double])}else if (a.second != nil) != (rays.count==2){okay=false}
                            if a.first.allowed+1e-10<a.first.ray.length{shortened+=1};if f["reset"] as! Bool{resets+=1}
                            if !okay{failures+=1};count+=1
                        }catch{if failures<12{print("REFUSED",id,tick,error)};failures+=1}
                    }
                }
            }
            print("CITY_CLOSE_SOURCE_COMPARISON",count,comparisons,maxDelta,"failures",failures,"shortened",shortened,"second",second,"resets",resets)
            try require(count>6900 && failures==0 && shortened>0 && second>0,"original independent close camera parity")
        }
        do { _=try CityAdvancedChaseMath.project(world:world,x:0,z:127,bearing:0,base:0,grade:0,dt:0,reset:true,priorBoom:nil,width:986,height:455,reach:305.76,tick:0,mode:.cockpitOrBonnet);throw Failure.invalid("other camera accepted") }catch CityChaseError.unsupportedMode{}
    }
}
