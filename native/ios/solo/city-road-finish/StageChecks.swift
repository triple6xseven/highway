import Foundation
@main @MainActor enum StageProductChecks {
    struct Witness:Decodable {
        struct State:Decodable {
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double
        }
        struct Row:Decodable {let command:PassAssistCommand,state:State}
        let owners:[Int],first133:Int,rows:[Row],sourceNoTravel:Bool
    }
    struct Recovery:Decodable {let ticks,owner:Int;let x,z,azimuth:Double;let sourceNoTravel:Bool}
    static func need<T>(_ value:T?,_ label:String)->T{guard let x=value else{fatalError(label)};return x}
    static func require(_ yes:Bool,_ what:String){if !yes{fatalError(what)}}
    static func main()throws{
        let a=CommandLine.arguments;require(a.count==4,"bundle resource root, original input tape and source recover")
        let root=URL(fileURLWithPath:a[1],isDirectory:true)
        let physicalRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true)
        let height=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let routeBytes=try Data(contentsOf:URL(fileURLWithPath:a[2]))
        require(CityArchiveDigest.hex(routeBytes)=="99a700d1d134503bc79a11b6d0ce64affddce667418eca03305583f680a1caaf","exact original default input tape")
        let ref=try JSONDecoder().decode(Witness.self,from:routeBytes)
        let recoveryBytes=try Data(contentsOf:URL(fileURLWithPath:a[3]))
        require(CityArchiveDigest.hex(recoveryBytes)=="07b53c1bf7ee3ae51aee1f717d9d41cd53d5c081a63b4113ec555758f63a2d9e","exact original Recover source receipt")
        let recovery=try JSONDecoder().decode(Recovery.self,from:recoveryBytes)
        require(ref.rows.count==10134 && ref.sourceNoTravel && ref.owners==[189,188,170,169,151,133,115] && ref.first133==7722 &&
            recovery.ticks==10134 && recovery.sourceNoTravel && recovery.owner==133,"exact route ownership and source recovery")
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let composedRoot=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true)
        let legacy=try CityPracticeResourceBundle.load(root:composedRoot.appendingPathComponent("CityPracticeAssets"))
        let composed=try CityComposedVisualResources.load(root:composedRoot)
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings"))
        let facades=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:root.appendingPathComponent("CityAsterionFacadePrior"),asterionRoot:root.appendingPathComponent("CityAsterionFacades"))
        let skyline=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline"))
        let placements=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements"))
        require(placements.districts[115].count==23,"actual new owner placement catalogue")
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")))
        let glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let selected=CityExpandedWorldDomain.extended41
        require(selected.available && CityExpandedWorldDomain.product == .extended41,"actual Build56 selected domain")
        let actual=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:selected,heightRoot:height)
        let atlas=try NativeCityMapAtlas.load()
        let fm=FileManager.default,saveRoot=fm.temporaryDirectory.appendingPathComponent(UUID().uuidString,isDirectory:true)
        try fm.createDirectory(at:saveRoot,withIntermediateDirectories:false);defer{try? fm.removeItem(at:saveRoot)}
        let store=NativeCityRelicAtomicStorage(directory:saveRoot)
        func bits(_ n:Int,_ set:Set<Int>)->String{String((0..<n).map{set.contains($0) ? "1" as Character:"0" as Character})}
        let oldBits=bits(50,[0,1]),fullBits=bits(78,[0,1,75,77])
        try store.write(oldBits,key:NativeRelicHunt.originalKey);try store.write(fullBits,key:NativeRelicHunt.ledgerKey)
        let progress=NativeCityRelicProgress(storage:store)
        let normal=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:actual,domain:selected,streamDigest:stream,digest:digest)
        require(normal.gate == .asterionDrawablePreview && normal.readout.phase == .paused(.initial) &&
            normal.readout.snapshot.pose.body.x==0 && normal.readout.snapshot.pose.body.z==127 &&
            normal.readout.physicsTileIDs==CityTileGrid.scopeIDs && !normal.presentationAvailable,"same actual selected paused product Stage")
        require(normal.installExpandedRelicProgress(progress) && !normal.installExpandedRelicProgress(progress) && progress.status.found==2,"same existing persistent pickup owner")
        let initialHandlers=need(normal.handlers(),"actual selected product handlers")
        require(normal.confirmAttachment(true),"one attached product surface")
        normal.setFocused(true);normal.certifyLayout(true)
        let initial=try normal.beginDrawablePreview(),interval=need(normal.initialDrawableInterval(run:initial),"actual first zero interval")
        require(interval.committed==0 && initialHandlers.currentLease()==nil && !normal.presentationAvailable && !normal.inputStatus.accepting,"no fake first-frame input grant")
        require(normal.advance(at:900,run:initial)==nil && normal.readout.snapshot.ticks==0 && progress.commits==0,"cannot drive before actual displayed permit")
        require(try store.read(NativeRelicHunt.originalKey)==oldBits && store.read(NativeRelicHunt.ledgerKey)==fullBits,"pre-existing and future save bits unchanged")
        try normal.retire()
        print("ASHLEY_CITY_SCOPE41_ACTUAL_INITIAL_HOST_PASS originalOrbital=true zeroTicks=true noFakePermit=true oldSaveBits=true")
        // The following independent host-only physical gate uses EXACT
        // same graph/loader/Stage, but never claims product input/presentation.
        let point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        for domain in [selected] {
            let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:domain,heightRoot:height)
            let isNew=domain==selected
            let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
            let handlers=need(session.handlers(),"qualification handlers")
            require(session.confirmAttachment(true),"same host attachment")
            session.setFocused(true);session.certifyLayout(true)
            let run=try session.resume(),owner=session.physicalOwnerForHost
            require(handlers.currentLease()==run && !session.presentationAvailable,"physical host only")
            let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:height)
            let palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),archive:archive)
            let parked=try CityParkedTrafficArchive(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin")),registry:try CityTrafficRegistry(data:physical.registry))
            let decor=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
            let pop=CityAsterionPopulationAssets(facades:facades,skyline:skyline,palms:palms,parked:parked,decoration:decor)
            require(try session.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacles,population:pop),"real source owner")
            let selector=try CityX44StreetSelector(pack:placements,mesh:composed.street)
            var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0
            require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual two pedals")
            touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
            let zero=need(session.advance(at:1000,run:run),"base callback")
            require(zero.committed==0 && zero.readout.snapshot.ticks==0,"original initial source")
            var owners=[189],peak=4,window=session.readout.physicsTileIDs,swaps=0,stopped:Int?,first115=0
            var maxResidual=0.0,frames=0,observed=0,newProps=Set<Int>(),visibleOwners=Set<Int>()
            @MainActor func frame(_ id:Int)throws{
                let f=need(try session.prepareAsterionSource(run:run,width:986,height:455),"actual source frame")
                let ok=try session.withAsterionScene(f){p,_,_,current in
                    require(current() && p.source.sourceReadout.snapshot==session.readout.snapshot && !p.terrain.batches.isEmpty && !p.facadeRows.isEmpty,"current exact terrain/facades")
                    require(f.palette.owner==id && p.source.camera.pose.physicalOwner==owner && p.source.population?.parked != nil && p.source.population?.decoration != nil,"actual palette/camera/parking/decor")
                    let street=try selector.selectReduced(eye:p.source.camera.view.eye,planes:p.source.camera.terrainInput.planes,snapshot:session.readout.snapshot,reach:p.source.camera.terrainInput.reach)
                    if id==115{
                        newProps.formUnion(Set(street.batches.flatMap(\.ids)).intersection([1905,1906,1907,1908,1909,1910,1911,1912,5838,5839,5840,5841,9292,9293,9294,9295,9296,9297,9298,9299,9300,9301,9302]))
                    }
                    let b=session.readout.snapshot.pose.body
                    let vectors=p.material.vectors,clip=p.clip,eye=p.source.camera.view.eye
                    require(vectors.count==16&&clip.count==4&&vectors[0].x==Float(eye.x)&&vectors[0].y==Float(eye.y)&&vectors[0].z==Float(eye.z),"same actual source material and camera")
                    let packet:[String:Any]=["tick":session.readout.snapshot.ticks,"owner":id,"position":[b.x,b.altitude,b.z],"azimuth":b.azimuth,"eye":[eye.x,eye.y,eye.z],"material":vectors.map{[$0.x,$0.y,$0.z,$0.w]},"clip":clip.map{[$0.x,$0.y,$0.z,$0.w]},"palette":f.palette.words,"extent":[p.input.width,p.input.height],"batches":p.terrain.batches.map{q in ["bin":q.bin,"vertexOffset":q.vertexOffset,"indexOffset":q.indexOffset,"indexCount":q.indexCount,"vertexCount":q.vertexCount,"origins":q.origins.map{[$0.x,$0.y]}] as [String:Any]}]
                    let json=try JSONSerialization.data(withJSONObject:packet,options:[.sortedKeys,.withoutEscapingSlashes])
                    print("ROAD_SOURCE_PACKET "+String(decoding:json,as:UTF8.self))
                    let map=try NativeCityMapSnapshot(x:b.x,z:b.z,azimuth:b.azimuth,tick:session.readout.snapshot.ticks,sealed:domain.tileIDs,resident:session.readout.physicsTileIDs,atlas:atlas)
                    require(map.tile==id && map.sealed.count==(isNew ? 41:38),"actual current map")
                    return true
                }
                let stale=try session.withAsterionScene(f){_,_,_,_ in true}
                require(ok==true && stale==nil,"one current source packet")
                visibleOwners.insert(id);frames+=1
                require(!session.presentationAvailable,"no fake display")
            }
            try frame(189)
            let warp=session.readout.snapshot.recoveryWarp
            for (i,row) in ref.rows.enumerated(){
                let prev=session.readout.snapshot,r=row.command
                require([0.0,0.4].contains(r.throttle)&&[0.0,0.4].contains(r.brake)&&[-1.0,0.0,1.0].contains(r.steer)&&r.handbrake==0 && !r.nitro,"actual discrete input tape")
                touch.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas)
                touch.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
                if steer != r.steer{
                    if steer != 0{touch.end(902,terminal:.ended,point:point)}
                    if r.steer != 0{require(touch.begin(902,control:r.steer<0 ? .left:.right,point:point),"real steering touch")}
                    steer=r.steer
                }
                let step=need(session.advance(at:1000+Double(i+1)*dt,run:run),"actual Stage callback")
                if step.committed==0{
                    require(!isNew && step.readout.snapshot==prev && session.activeRun==nil && handlers.currentLease()==nil,"old boundary atomically refused")
                    stopped=i+1;break
                }
                require(step.committed==1 && step.discarded==0 && step.readout.phase == .running,"actual Stage one tick")
                let s=step.readout.snapshot,b=s.pose.body,q=row.state,id=try CityTileGrid.owner(b.x,b.z)
                let changed=owners.last != id,swap=step.readout.physicsTileIDs != window
                if changed{owners.append(id)};if swap{swaps+=1;window=step.readout.physicsTileIDs}
                if id==115 && first115==0{first115=i+1}
                peak=max(peak,window.count)
                require(peak<=4 && s.recoveryWarp==warp && s.ticks==i+1 && s.ground.kind == .terrain && q.ground=="terrain" && id==q.owner &&
                    s.wallHistory.gameHits==q.hits && s.streetHistory.total==q.streetTotal && s.streetHistory.active.map(\.id)==q.streetActive &&
                    s.trafficHistory?.destroyed==q.trafficDestroyed && s.closePasses==q.closePasses && s.pose.reverse==q.reverse &&
                    s.pose.gear==q.gear && b.airborne==q.airborne && session.physicalOwnerForHost==owner &&
                    step.readout.physicsHeightBytes==window.count*6724,"exact discrete and bounded same Stage")
                for (v,w) in zip([b.x,b.z,b.altitude,b.azimuth,b.mx,b.mz,s.pose.yawRate,s.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){
                    let e=abs(v-w);require(e<=max(2e-12,abs(w)*2e-13),"actual original continuous mismatch");maxResidual=max(maxResidual,e)
                }
                if changed || swap || i%120==119 || i==ref.rows.count-1{try frame(id)}
                else{require(try session.observeSelectedOrbitalHost(run:run,width:986,height:455),"actual source interval observed");observed+=1}
            }
            if isNew{
                require(owners==ref.owners && first115==9707 && session.readout.snapshot.ticks==10134 && visibleOwners==Set(ref.owners) && !newProps.isEmpty && stopped==nil,"full new default route actual visible source")
                let pre=session.readout.snapshot
                let recovered=try session.recover(run:run),b=recovered.snapshot.pose.body
                require(recovered.phase == .paused(.recovered) && recovered.snapshot.ticks==pre.ticks &&
                    recovered.snapshot.pose.time==pre.pose.time && recovered.snapshot.pose.s==pre.pose.s &&
                    recovered.snapshot.recoveryWarp==pre.recoveryWarp.map{$0+1} && session.physicalOwnerForHost==owner &&
                    session.activeRun==nil && handlers.currentLease()==nil && b.v==0 &&
                    abs(b.x-recovery.x)<1e-10 && abs(b.z-recovery.z)<1e-10 && abs(b.azimuth-recovery.azimuth)<1e-10,"exact original explicit Recover")
                let map=try NativeCityMapSnapshot(x:b.x,z:b.z,azimuth:b.azimuth,tick:recovered.snapshot.ticks,sealed:domain.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas)
                require(map.tile==recovery.owner && map.sealed.count==41 && session.advance(at:2000,run:run)==nil,"recovery map/stale run")
                print("ASHLEY_CITY_SCOPE41_RECOVER_PASS target=\(b.x),\(b.z) owner=\(map.tile) ticks=\(recovered.snapshot.ticks) sameOwner=true sourceCheckpoint=true mileagePreserved=true")
            }else{
                require(stopped==9554 && session.readout.snapshot.ticks==9553 && owners==Array(ref.owners.dropLast()),"old scope refusal unchanged")
            }
            print("ASHLEY_CITY_SCOPE41_STAGE_\(isNew ? "CANDIDATE":"BASELINE") committed=\(session.readout.snapshot.ticks) refusal=\(stopped ?? -1) owners=\(owners) first115=\(first115) peak=\(peak) windows=\(swaps) frames=\(frames) observed=\(observed) visibleNewProps=\(newProps.sorted()) maxResidual=\(maxResidual) actualDisplay=false")
            try session.retire();require(session.readout.phase == .retired && session.readout.physicsHeightBytes==0,"retired actual Stage")
        }
        print("ASHLEY_CITY_SCOPE41_STAGE_HOST_PASS realInput=true realSourcePackets=true map41=true defaultOrbital=true recover=true prior39SourceAlreadyQualified=true noFakeDrawable=true physicalDevice=false")
    }
}
