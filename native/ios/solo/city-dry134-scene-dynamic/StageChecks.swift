import Foundation
@main @MainActor enum DryDynamicStageChecks {
    struct Witness:Decodable {
        struct State:Decodable {let x,z,y,a,mx,mz,yaw,s:Double,owner:Int}
        struct Row:Decodable {let command:PassAssistCommand,state:State;let sourceFootprint:[Int]}
        let sourceRevision,sourceTree,label:String,sourceNoTravel:Bool,rows:[Row]
    }
    enum Failure:Error {case check(String)}
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.check(label)};return x}
    static func reject(_ body:()throws->Void)throws{do{try body()}catch{if error is Failure{throw error};return};throw Failure.check("unexpected success")}
    static func main()throws {
        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),tape=URL(fileURLWithPath:args[2]),evidence=URL(fileURLWithPath:args[3]),physicalProof=URL(fileURLWithPath:args[4]),out=URL(fileURLWithPath:args[5]);let next=CityExpandedWorldDomain.observed134,old=CityExpandedWorldDomain.extended48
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
        let physicalBytes=try Data(contentsOf:physicalProof),physicalPine=try CityDry134PinePhysicalSeal.load(physicalBytes,pine:pine)
        let assets=CityDry134DynamicAssets(facades:facades,skyline:skyline,appearance:appearance,decoration:CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt()),palmBytes:palms,parkedBytes:parked,pine:pine,physicalPine:physicalPine,traffic:composed.traffic)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        try reject{_=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:physical,domain:next,streamDigest:stream,digest:digest)}
        let b=try Data(contentsOf:tape);try require(digest(b)=="c404306eff6dc6103703f73430c8b4934ee5a33599203fd47c10c4a5751228e2","exact literal original tape")
        let w=try JSONDecoder().decode(Witness.self,from:b)
        try require(w.sourceRevision==CityTileGrid.sourceRevision&&w.sourceTree==CityTileGrid.sourceTree&&w.sourceNoTravel&&w.label=="alt223"&&w.rows.count==5935,"source tape")
        // Independent source guard at dry wall threshold, no coordinate/tick
        // whitelist can qualify the visible wall strip or unsupported water.
        try CityDry134SceneGate.requirePosition(x:-230,z:587);try CityDry134SceneGate.requirePosition(x:-230,z:588)
        try reject{try CityDry134SceneGate.requirePosition(x:-230,z:588.001)}
        try reject{try CityDry134SceneGate.requirePosition(x:-230,z:599)}
        try reject{try CityDry134SceneGate.requirePosition(x:Double.nan,z:580)}
        var bad=[Float](repeating:0,count:16);try reject{try CityDry134SceneGate.requirePalette(bad,rawDepth:Double.leastNonzeroMagnitude)};bad[12]=0.123;try reject{try CityDry134SceneGate.requirePalette(bad,rawDepth:0)}
        try require(try CityDry134DynamicRegion.role(x:-228,z:410,owner:223,prior:old.tileIDs) == .additionalDry,"geometric new223 source")
        try require(try CityDry134DynamicRegion.role(x:-228,z:587.999,owner:241,prior:old.tileIDs) == .additionalDry,"geometric dry wall-side241 source")
        try reject{_=try CityDry134DynamicRegion.role(x:-228,z:588.001,owner:241,prior:old.tileIDs)}
        try reject{_=try CityDry134DynamicRegion.role(x:-240.1,z:500,owner:240,prior:old.tileIDs)}
        try reject{_=try CityDry134DynamicRegion.role(x:-119,z:500,owner:242,prior:old.tileIDs)}
        try reject{_=try CityDry134DynamicRegion.role(x:-228,z:410,owner:241,prior:old.tileIDs)}
        try physicalPine.requireClearFootprint([223,241],sourceCandidates:[10,99])
        try reject{try physicalPine.requireClearFootprint([222,223],sourceCandidates:[])}
        try reject{try physicalPine.requireClearFootprint([241,258],sourceCandidates:[])}
        try reject{try physicalPine.requireClearFootprint([241],sourceCandidates:[6614])}
        try reject{_=try CityDry134PinePhysicalSeal.load(physicalBytes.dropLast(),pine:pine)}
        let s=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:next,streamDigest:stream,digest:digest)
        let handlers=try need(s.handlers(),"real source handlers");try require(s.confirmAttachment(true),"surface ownership")
        s.setFocused(true);s.certifyLayout(true);let run=try s.resume(),owner=s.physicalOwnerForHost,point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        try require(try s.openDynamicDry134SceneSource(run:run,terrain:composed.terrain,obstacles:obstacles,assets:assets),"private scene source open")
        try require(try !s.openDynamicDry134SceneSource(run:run,terrain:composed.terrain,obstacles:obstacles,assets:assets),"duplicate source denied")
        let selector=try CityX44StreetSelector(pack:CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements")),mesh:composed.street)
        var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0,frames=0,observed=0,newFacades=Set<Int>(),pineRows=0,maxResidual=0.0,prior:CityAsterionSourceFrame?,newOwners=Set<Int>(),captures=[[String:Any]](),staleLook=false,maxRecipient=0,actualFootprints=0
        let sampleTicks:Set<Int>=[0,3801,3891,3892,4000,4500,5000,5087,5500,5935]
        try require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual dual pedals")
        touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
        @MainActor func capture(_ tick:Int,required:[Int])throws {
            let before=s.readout,cache=try need(s.matchedStageCollisionWitness,"actual matched current cache")
            try require(cache.enabled&&cache.heightIDs==s.readout.physicsTileIDs&&cache.collisionIDs==cache.heightIDs&&required.allSatisfy(cache.heightIDs.contains),"actual current original footprint resident")
            actualFootprints+=1
            if let prior{try require(!s.acceptsAsterionSource(prior),"previous receipt stale");try require(try s.withDynamicDry134SceneSource(prior){_ in true}==nil,"stale private scene denied")}
            if sampleTicks.contains(tick) {
                let width=tick==4500 ? 844:986,height=tick==4500 ? 390:455
                let f=try need(try s.prepareAsterionSource(run:run,width:width,height:height),"actual dynamic private source frame")
                try require(s.acceptsAsterionSource(f)&&f.camera.pose.physicalOwner==owner&&f.population==nil&&f.dry134DynamicSourceQualified,"same actual dynamic camera owner")
                try require(try s.withAsterionScene(f){_,_,_,_ in true}==nil,"cannot reuse private source in ordinary renderer")
                try require(try s.withDry134SceneSource(f){_ in true}==nil,"dynamic source cannot reuse recorded qualification wrapper")
                if [223,241].contains(f.palette.owner){try reject{_=try CityStockTerrainUniforms.asterionSceneCandidate(f)};try reject{_=try CityHeliosFacadeHostPlan(pack:facades,input:f.camera.terrainInput,clip:f.camera.view.glClip,asterion:true)}}
                let ok=try s.withDynamicDry134SceneSource(f){packet in
                    let p=packet.core,b=packet.proof.footprint,proof=packet.proof
                    try require(p.tick==tick&&p.owner==f.palette.owner&&p.sourceID==f.sourceID&&p.cameraID==f.camera.id && !p.productionAvailable && !p.canEncode && !p.canPresent,"actual dynamic typed source core")
                    try require(!p.terrain.batches.isEmpty && !p.population.facades.rows.isEmpty&&p.sky.fragmentUniforms.count==8&&p.parked.count==9&&p.moving.vectors.count==14&&p.player.snapshot==f.sourceReadout.snapshot,"actual dynamic core/population")
                    try require(b.physicalOwner==owner&&b.snapshot==before.snapshot&&b.required==required&&b.resident==cache.heightIDs&&b.revision==cache.revision&&b.heightSeekReads==cache.heightSeekReads&&b.collisionSeekReads==cache.collisionSeekReads,"same actual source physical required footprint and matched cache")
                    let street=try selector.selectReduced(eye:f.camera.view.eye,planes:f.camera.terrainInput.planes,snapshot:s.readout.snapshot,reach:f.camera.terrainInput.reach)
                    let rows=p.population.facades.rows,added=rows.map(\.mesh.id).filter{[275,276,277,278,279,280,293,294,295,296,297].contains($0)}
                    if [223,241].contains(p.owner){
                        try require(proof.role == .additionalDry&&b.allOwnerPineFree && !b.candidates.contains(where:CityDry134PineSource.pineIDs.contains) && !p.pine.rows.isEmpty&&p.requiresPineShaderAndPhysicalQualification,"dynamic actual pine source without physical admission")
                        newOwners.insert(p.owner)
                    }else{try require(proof.role == .prior48,"old selected source policy")}
                    newFacades.formUnion(added);pineRows+=p.pine.rows.count;maxRecipient=max(maxRecipient,b.candidates.count)
                    let v=f.camera.view,i=f.camera.terrainInput
                    captures.append(["tick":tick,"owner":p.owner,"x":i.x,"z":i.z,"width":i.width,"height":i.height,"eye":i.eye,"planes":i.planes,"clip":v.glClip.map{[$0.x,$0.y,$0.z,$0.w]},"palette":f.palette.words,"pineIDs":p.pine.rows.map(\.id),"pineWords":p.pine.rows.map(\.words),"facades":rows.map{[$0.mesh.id,$0.start,$0.count]},"required":b.required,"candidateIDs":b.candidates,"air":f.biomeAir != nil,"sameActualOwner":true,"sourceOnly":true])
                    print("DRY134_DYNAMIC_SAMPLE",tick,p.owner,"extent",width,height,"facades",rows.count,"new",added,"pines",p.pine.rows.count,"required",b.required,"candidate",b.candidates.count,"street",street.batches.flatMap(\.ids).count)
                    if tick==3892 {
                        let request=try appearance.request(descriptor,store:store,finish:factory),prepared=try need(try appearance.prepare(request,projectedPixels:512),"new stock logical preparation")
                        _=try need(try appearance.commit(prepared),"new source generation")
                        try require(!appearance.accepts(p.look),"old source appearance invalidated within fixture")
                    }
                    return true
                }
                if tick==3892{try require(ok==nil,"stale appearance generation rejected after actual source attempt");staleLook=true}else{try require(ok==true,"dynamic source packet accepted")}
                try require(s.readout==before && !s.presentationAvailable&&s.matchedStageCollisionWitness==cache,"source packet cannot change physics/cache/IO or show a frame")
                try require(try s.withDynamicDry134SceneSource(f){_ in true}==nil,"duplicate source packet denied")
                prior=f;frames+=1
            }else{
                let e=try need(try s.dryCameraEvidence(run:run,width:986,height:455),"actual observed camera interval")
                try require(e.tick==tick&&e.owner==(try CityTileGrid.owner(e.x,e.z))&&e.sourceOnly,"same actual camera observation")
                observed+=1;prior=nil
            }
        }
        let baseline=try need(s.advance(at:1000,run:run),"actual baseline");try require(baseline.committed==0,"zero baseline");try capture(0,required:[170,171,188,189])
        for (i,row) in w.rows.enumerated(){
            let r=row.command,q=row.state
            try require([0.0,0.4].contains(r.throttle)&&[0.0,0.4].contains(r.brake)&&[-1.0,0.0,1.0].contains(r.steer)&&r.handbrake==0 && !r.nitro,"original digital controls")
            touch.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
            if steer != r.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if r.steer != 0{try require(touch.begin(902,control:r.steer<0 ? .left:.right,point:point),"real arrow")};steer=r.steer}
            let step=try need(s.advance(at:1000+Double(i+1)*dt,run:run),"actual source step"),v=step.readout.snapshot,p=v.pose.body
            try require(step.committed==1&&step.discarded==0&&v.ticks==i+1&&q.owner==(try CityTileGrid.owner(p.x,p.z)),"real continuous source tick")
            for (n,o) in zip([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,v.pose.yawRate,v.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){let residual=abs(n-o);try require(residual<=max(2e-12,abs(o)*2e-13),"actual original source physics");maxResidual=max(maxResidual,residual)}
            try capture(i+1,required:row.sourceFootprint)
        }
        try require(frames==sampleTicks.count&&frames+observed==5936&&actualFootprints==5936&&newOwners==Set([223,241])&&newFacades.contains(277)&&pineRows>0&&staleLook,"dynamic actual source coverage")
        let before=s.readout,cache=s.matchedStageCollisionWitness
        try reject{_=try s.recover(run:run)}
        try require(s.readout==before&&s.matchedStageCollisionWitness==cache&&s.activeRun==run&&handlers.currentLease()==run && !s.presentationAvailable,"actual source Recover missing halo refused atomically")
        try JSONSerialization.data(withJSONObject:captures,options:[.sortedKeys,.withoutEscapingSlashes]).write(to:out)
        print("DRY134_DYNAMIC_SOURCE_PASS ticks=5935 coreAttempts=\(frames) accepted=\(frames-1) observe=\(observed) matchedFootprints=\(actualFootprints) newOwners=\(newOwners.sorted()) newFacades=\(newFacades.sorted()) pineRows=\(pineRows) maxCandidates=\(maxRecipient) staleLookDenied=\(staleLook) recoverRefused=true maxResidual=\(maxResidual) goldenLedger=false alternateExtent=true noDrawable=true product48=true physicalPine=false apple=false")
    }
}
