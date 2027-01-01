import Foundation
@main @MainActor enum DrySceneStageChecks {
    struct Witness:Decodable {
        struct State:Decodable {let x,z,y,a,mx,mz,yaw,s:Double,owner:Int}
        struct Row:Decodable {let command:PassAssistCommand,state:State}
        let sourceRevision,sourceTree,label:String,sourceNoTravel:Bool,rows:[Row]
    }
    enum Failure:Error {case check(String)}
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.check(label)};return x}
    static func reject(_ body:()throws->Void)throws{do{try body()}catch{if error is Failure{throw error};return};throw Failure.check("unexpected success")}
    static func main()throws {
        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),tape=URL(fileURLWithPath:args[2]),evidence=URL(fileURLWithPath:args[3]);let next=CityExpandedWorldDomain.observed134,old=CityExpandedWorldDomain.extended48
        try require(next.available&&CityExpandedWorldDomain.product==old&&CityTileGrid.asterionSceneIDs==old.tileIDs,"old selected product unchanged")
        let physical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:next,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        let composedRoot=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true),composed=try CityComposedVisualResources.load(root:composedRoot),legacy=try CityPracticeResourceBundle.load(root:composedRoot.appendingPathComponent("CityPracticeAssets"))
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings"))
        let oldFacades=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:root.appendingPathComponent("CityAsterionFacadePrior"),asterionRoot:root.appendingPathComponent("CityAsterionFacades"))
        let facades=try CityHeliosFacadeSupplement.loadDry134(base:base,priorRoot:root.appendingPathComponent("CityAsterionFacadePrior"),asterionRoot:root.appendingPathComponent("CityAsterionFacades"),dryRoot:evidence.appendingPathComponent("facade-assets"))
        try require(oldFacades.ranges.count==177 && facades.ranges.count==188 && !oldFacades.dry134SourceAvailable && facades.dry134SourceAvailable && Set(oldFacades.ranges.map(\.id)).isSubset(of:Set(facades.ranges.map(\.id))),"old and new exact facade resource")
        for r in oldFacades.ranges{try require(facades.ranges.first(where:{$0.id==r.id})==r,"old facade offsets preserved")}
        let skyline=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline"))
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json")),palms=try Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),parked=try Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin"))
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json"))),glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let catalog=try Data(contentsOf:root.appendingPathComponent("ZxcAppearanceStockV1/catalog.json"))
        try require(CityArchiveDigest.hex(catalog)=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81","actual stock appearance catalog")
        let store=ZxcAccessoryKitStore(CityArchiveDigest.hex(catalog)),descriptor=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),factory=try NativeVehicleFinish.stock(vehicleID:31)
        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:descriptor,projectedPixels:512,finish:factory)
        func bytes(_ n:String)throws->Data{try Data(contentsOf:evidence.appendingPathComponent(n))}
        let pine=try CityDry134PineSource.load(catalogue:bytes("CityOriginalPinePlacements.generated.json"),geometry:bytes("DrySouthOriginalPine.native-source.bin"))
        let ledger=try CityDry134CameraLedger.load(camera:bytes("actual-camera.json"),coverage:bytes("DrySouthActualCameraCoverage.generated.json"),pineRows:bytes("DrySouthActualPineSelections.generated.json"))
        let assets=CityDry134SceneAssets(facades:facades,skyline:skyline,appearance:appearance,decoration:CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt()),palmBytes:palms,parkedBytes:parked,pine:pine,ledger:ledger,traffic:composed.traffic)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        try reject{_=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:physical,domain:next,streamDigest:stream,digest:digest)}
        let b=try Data(contentsOf:tape);try require(digest(b)=="7c2e1bf055226ac361e4890ce5e23ebb4fadf38bb7324f9875b408348cdb3499","exact literal original tape")
        let w=try JSONDecoder().decode(Witness.self,from:b)
        try require(w.sourceRevision==CityTileGrid.sourceRevision&&w.sourceTree==CityTileGrid.sourceTree&&w.sourceNoTravel&&w.label=="tape-south"&&w.rows.count==12193,"source tape")
        // Independent source guard at dry wall threshold, no coordinate/tick
        // whitelist can qualify the visible wall strip or unsupported water.
        try CityDry134SceneGate.requirePosition(x:-230,z:587);try CityDry134SceneGate.requirePosition(x:-230,z:588)
        try reject{try CityDry134SceneGate.requirePosition(x:-230,z:588.001)}
        try reject{try CityDry134SceneGate.requirePosition(x:-230,z:599)}
        try reject{try CityDry134SceneGate.requirePosition(x:Double.nan,z:580)}
        var bad=[Float](repeating:0,count:16);try reject{try CityDry134SceneGate.requirePalette(bad,rawDepth:Double.leastNonzeroMagnitude)};bad[12]=0.123;try reject{try CityDry134SceneGate.requirePalette(bad,rawDepth:0)}
        try reject{_=try CityDry134CameraLedger.load(camera:bytes("actual-camera.json").dropLast(),coverage:bytes("DrySouthActualCameraCoverage.generated.json"),pineRows:bytes("DrySouthActualPineSelections.generated.json"))}
        let s=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:next,streamDigest:stream,digest:digest)
        let handlers=try need(s.handlers(),"real source handlers");try require(s.confirmAttachment(true),"surface ownership")
        s.setFocused(true);s.certifyLayout(true);let run=try s.resume(),owner=s.physicalOwnerForHost,point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        try require(try s.openDry134SceneSource(run:run,terrain:composed.terrain,obstacles:obstacles,assets:assets),"private scene source open")
        try require(try !s.openDry134SceneSource(run:run,terrain:composed.terrain,obstacles:obstacles,assets:assets),"duplicate source denied")
        let selector=try CityX44StreetSelector(pack:CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements")),mesh:composed.street)
        var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0,frames=0,observed=0,newFacades=Set<Int>(),pineRows=0,maxResidual=0.0,prior:CityAsterionSourceFrame?,newOwners=Set<Int>()
        let sampleTicks:Set<Int>=[0,4056,4163,4531,5010,5491,5598,6200,6889]
        try require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual dual pedals")
        touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
        @MainActor func capture(_ tick:Int)throws {
            let before=s.readout
            if let prior{try require(!s.acceptsAsterionSource(prior),"previous receipt stale");try require(try s.withDry134SceneSource(prior){_ in true}==nil,"stale private scene denied")}
            if sampleTicks.contains(tick) {
                let f=try need(try s.prepareAsterionSource(run:run,width:986,height:455),"actual private source frame")
                try require(s.acceptsAsterionSource(f)&&f.camera.pose.physicalOwner==owner&&f.population==nil&&f.dry134CameraSourceQualified,"same actual camera owner")
                try require(try s.withAsterionScene(f){_,_,_,_ in true}==nil,"cannot reuse private source in ordinary renderer")
                if [223,241].contains(f.palette.owner){try reject{_=try CityStockTerrainUniforms.asterionSceneCandidate(f)};try reject{_=try CityHeliosFacadeHostPlan(pack:facades,input:f.camera.terrainInput,clip:f.camera.view.glClip,asterion:true)}}
                let ok=try s.withDry134SceneSource(f){p in
                    try require(p.tick==tick&&p.owner==f.palette.owner&&p.sourceID==f.sourceID&&p.cameraID==f.camera.id && !p.productionAvailable && !p.canEncode && !p.canPresent && !p.terrain.batches.isEmpty && !p.population.facades.rows.isEmpty&&p.sky.fragmentUniforms.count==8&&p.parked.count==9&&p.moving.vectors.count==14&&p.player.snapshot==f.sourceReadout.snapshot,"actual typed source core/pop")
                    let street=try selector.selectReduced(eye:f.camera.view.eye,planes:f.camera.terrainInput.planes,snapshot:s.readout.snapshot,reach:f.camera.terrainInput.reach)
                    let rows=p.population.facades.rows,added=rows.map(\.mesh.id).filter{[275,276,277,278,279,280,293,294,295,296,297].contains($0)}
                    if tick>=4056{try require(!p.pine.rows.isEmpty&&p.requiresPineShaderAndPhysicalQualification&&p.population.palms.batch.count==0,"original pine rows retained instead of fake absence")}
                    newFacades.formUnion(added);pineRows+=p.pine.rows.count;if [223,241].contains(p.owner){newOwners.insert(p.owner)}
                    print("DRY134_SCENE_SAMPLE",tick,p.owner,"facades",rows.count,"new",added,"pines",p.pine.rows.count,"terrain",p.terrain.batches.count,"moving",p.population.traffic.sedanIDs.count+p.population.traffic.truckIDs.count,"parked",p.population.parked!.selection.batches.reduce(0,{$0+$1.ids.count}),"street",street.batches.flatMap(\.ids).count,"rail",p.population.decoration!.rail.count)
                    return true
                }
                try require(ok==true&&s.readout==before && !s.presentationAvailable,"private source packet no physics change/no display")
                try require(try s.withDry134SceneSource(f){_ in true}==nil,"duplicate source packet denied")
                prior=f;frames+=1
            }else{
                let e=try need(try s.dryCameraEvidence(run:run,width:986,height:455),"actual observed camera interval")
                try require(e.tick==tick&&e.owner==(try CityTileGrid.owner(e.x,e.z))&&e.sourceOnly,"same actual camera observation")
                observed+=1;prior=nil
            }
        }
        let baseline=try need(s.advance(at:1000,run:run),"actual baseline");try require(baseline.committed==0,"zero baseline");try capture(0)
        for (i,row) in w.rows.prefix(6890).enumerated(){
            let r=row.command,q=row.state
            try require([0.0,0.4].contains(r.throttle)&&[0.0,0.4].contains(r.brake)&&[-1.0,0.0,1.0].contains(r.steer)&&r.handbrake==0 && !r.nitro,"original digital controls")
            touch.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
            if steer != r.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if r.steer != 0{try require(touch.begin(902,control:r.steer<0 ? .left:.right,point:point),"real arrow")};steer=r.steer}
            let step=try need(s.advance(at:1000+Double(i+1)*dt,run:run),"actual source step"),v=step.readout.snapshot,p=v.pose.body
            try require(step.committed==1&&step.discarded==0&&v.ticks==i+1&&q.owner==(try CityTileGrid.owner(p.x,p.z)),"real continuous source tick")
            for (n,o) in zip([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,v.pose.yawRate,v.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){let residual=abs(n-o);try require(residual<=max(2e-12,abs(o)*2e-13),"actual original source physics");maxResidual=max(maxResidual,residual)}
            if i+1==6890 {
                do{_=try s.prepareAsterionSource(run:run,width:986,height:455);throw Failure.check("visible pressure wall accepted")}
                catch CityDry134SceneGate.Failure.pressureWall {try require(v.ticks==6890&&s.readout==step.readout && !s.presentationAvailable,"refused first visible wall atomically")}
            }else {try capture(i+1)}
        }
        try require(frames==sampleTicks.count&&frames+observed==6890&&newOwners==Set([223,241])&&newFacades.contains(277)&&pineRows>0,"actual private dry proof totals")
        print("DRY134_SCENE_SOURCE_PASS ticks=6890 coreFrames=\(frames) observe=\(observed) newOwners=\(newOwners.sorted()) newFacades=\(newFacades.sorted()) pineRows=\(pineRows) wallRefusedTick=6890 maxResidual=\(maxResidual) noDrawable=true product48=true physicalPine=false apple=false")
    }
}
