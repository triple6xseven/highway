import Foundation
@main @MainActor enum StageChecks {
    struct Witness:Decodable {
        struct State:Decodable {
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double
        }
        struct Row:Decodable {let command:PassAssistCommand,state:State}
        struct Point:Decodable {let x,z,azimuth,s:Double?}
        let spawn:Point,owners:[Int],firstEntry,returnTick:Int,recovery:Point,rows:[Row]
    }
    static func require(_ value:Bool,_ message:String){if !value{fatalError(message)}}
    static func need<T>(_ value:T?,_ label:String)->T{guard let x=value else{fatalError(label)};return x}
    static func ground(_ h:CityFloorSupport)->String{
        switch h.kind{case .terrain:return "terrain";case .pool(let n):return "pool:"+String(n);case .solid(let n):return "solid:"+String(n);case .mouthRail(let n):return "rail:"+String(n)}
    }
    static func main()throws {
        let a=CommandLine.arguments
        require(a.count==7,"app asset root/old/new archive/height root/physical root/route")
        let root=URL(fileURLWithPath:a[1],isDirectory:true)
        let oldBytes=try Data(contentsOf:URL(fileURLWithPath:a[2])),newBytes=try Data(contentsOf:URL(fileURLWithPath:a[3]))
        let heightRoot=URL(fileURLWithPath:a[4]),physicalRoot=URL(fileURLWithPath:a[5])
        let registry=try Data(contentsOf:physicalRoot.appendingPathComponent("traffic-registry.json"))
        let reg=try CityTrafficRegistry(data:registry)
        let npc=try CityTrafficOnlyTerrain.load(from:physicalRoot.appendingPathComponent("traffic-only-elevation.bin"))
        let w=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:URL(fileURLWithPath:a[6])))
        require(w.rows.count==1695 && w.owners==[133,115,133] && w.firstEntry==466 && w.returnTick==1440,"wrong original route")
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let composedRoot=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true)
        let legacy=try CityPracticeResourceBundle.load(root:composedRoot.appendingPathComponent("CityPracticeAssets"))
        let composed=try CityComposedVisualResources.load(root:composedRoot)
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings"))
        let facades=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:root.appendingPathComponent("CityAsterionFacadePrior"),asterionRoot:root.appendingPathComponent("CityAsterionFacades"))
        let skyline=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline"))
        let parked=try CityParkedTrafficArchive(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin")),registry:reg)
        let placements=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements"))
        require(placements.districts.count==324 && placements.districts[115].count==23,"new original visual placement inventory")
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        // Actual visual stock resources, no mocked appearance object in
        // frame. Core vehicle GPU and drawable remain explicitly untested.
        let landmarkSource=root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:landmarkSource))
        let glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let decor=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        let old=CityHeliosProductAssets(terrain:oldBytes,registry:registry,npcGround:npc,scope:.qualifiedAsterionDamageX45,heightRoot:heightRoot)
        let candidate=CityHeliosProductAssets(terrain:newBytes,registry:registry,npcGround:npc,scope:.hostNorth115,heightRoot:heightRoot)
        let point=NativeInputPoint(x:100,y:100)
        let dt=TickClock.stepSeconds
        var maxResidual:Double=0
        for physical in [old,candidate]{
            let isNew=physical.scope == .hostNorth115
            let session=try CityHeliosProductSession.qualificationForNorthRoadHost(legacy.stageAssets,physical:physical,streamDigest:stream,digest:digest)
            let handlers=need(session.handlers(),"actual handlers")
            require(session.handlers()==nil && session.confirmAttachment(true),"single attached input consumer")
            session.setFocused(true);session.certifyLayout(true)
            require(session.activeRun==nil && handlers.currentLease()==nil && !session.presentationAvailable,"no implicit resume")
            let run=try session.resume(),owner=session.physicalOwnerForHost
            require(handlers.currentLease()==run && !session.presentationAvailable,"physical host only")
            let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:heightRoot)
            let palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),archive:archive)
            let pop=CityAsterionPopulationAssets(facades:facades,skyline:skyline,palms:palms,parked:parked,decoration:decor)
            require(try session.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacles,population:pop),"real source owner")
            require(try !session.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacles,population:pop),"duplicate source owner")
            let selector=try CityX44StreetSelector(pack:placements,mesh:composed.street)
            var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers)
            require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual two pedals")
            touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
            let baseline=need(session.advance(at:1000,run:run),"baseline");require(baseline.committed==0,"baseline advanced")
            var frameCount=0,observeCount=0,visual115=Set<Int>(),visualNewProps=Set<Int>(),visibleOwners=Set<Int>()
            func frame(_ id:Int)throws {
                let f=need(try session.prepareAsterionSource(run:run,width:986,height:455),"source frame")
                let scene=try session.withAsterionScene(f){p,traffic,trafficRun,current in
                    require(current() && p.source.sourceReadout.snapshot==session.readout.snapshot && !p.terrain.batches.isEmpty && !p.facadeRows.isEmpty,"current source terrain/facades")
                    require(f.palette.owner==id && p.source.camera.pose.physicalOwner==owner,"exact same physical camera/material owner")
                    require(p.source.population?.parked != nil && p.source.population?.decoration != nil,"actual parked/decor source owners")
                    let street=try selector.selectReduced(eye:p.source.camera.view.eye,planes:p.source.camera.terrainInput.planes,
                                                          snapshot:session.readout.snapshot,reach:p.source.camera.terrainInput.reach)
                    let newIDs=Set(street.batches.flatMap(\.ids)).intersection([1905,1906,1907,1908,1909,1910,1911,1912,5838,5839,5840,5841,9292,9293,9294,9295,9296,9297,9298,9299,9300,9301,9302])
                    if id==115 {visual115.formUnion(newIDs)}
                    visualNewProps.formUnion(newIDs)
                    return true
                }
                let stale=try session.withAsterionScene(f){_,_,_,_ in true}
                require(scene==true && stale==nil,"one current source scene only")
                visibleOwners.insert(id);frameCount+=1
                require(!session.presentationAvailable,"source packet cannot fake display")
            }
            try frame(133)
            var owners=[133],peak=1,changes=0,firstEntry=0,returned=0,reverseTicks=0,oldWindow=session.readout.physicsTileIDs,streetTicks=0,stop:Int?=nil
            for (i,row) in w.rows.enumerated(){
                let prev=session.readout.snapshot
                require(row.command.steer==0 && [0.0,0.4].contains(row.command.throttle) && [0.0,0.4].contains(row.command.brake),"literal Stage-representable tape")
                touch.move(900,point:.init(x:100,y:row.command.throttle==0 ? 40:64),over:.gas)
                touch.move(901,point:.init(x:100,y:row.command.brake==0 ? 40:64),over:.brake)
                let step=need(session.advance(at:1000+Double(i+1)*dt,run:run),"real Stage callback")
                if step.committed==0 {
                    require(!isNew && step.readout.snapshot==prev && session.activeRun==nil && handlers.currentLease()==nil,"old boundary not atomic")
                    stop=i+1;break
                }
                require(step.committed==1 && step.due==1 && step.discarded==0 && step.readout.phase == .running,"unexpected Stage refusal")
                let s=step.readout.snapshot,p=s.pose.body,q=row.state,id=try CityTileGrid.owner(p.x,p.z)
                let changed=owners.last != id,swap=step.readout.physicsTileIDs != oldWindow
                if changed{owners.append(id)}
                if swap{changes+=1;oldWindow=step.readout.physicsTileIDs}
                if id==115 && firstEntry==0{firstEntry=i+1}
                if firstEntry>0 && id==133 && returned==0{returned=i+1}
                if s.pose.reverse{reverseTicks+=1}
                if q.roadDistance<8{streetTicks+=1}
                require(s.ticks==i+1 && id==q.owner && ground(s.ground)==q.ground && s.wallHistory.gameHits==q.hits &&
                        s.pose.reverse==q.reverse && p.airborne==q.airborne && s.pose.gear==q.gear &&
                        s.streetHistory.total==q.streetTotal && s.streetHistory.active.map(\.id)==q.streetActive &&
                        s.trafficHistory?.destroyed==q.trafficDestroyed && s.closePasses==q.closePasses,"source discrete mismatch")
                for (v,w) in zip([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,s.pose.yawRate,s.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){
                    let err=abs(v-w)
                    require(err<=max(2e-12,abs(w)*2e-13),"original continuous mismatch tick \(i+1): \(err)")
                    maxResidual=max(maxResidual,err)
                }
                peak=max(peak,oldWindow.count)
                require(peak<=4 && step.readout.physicsHeightBytes==oldWindow.count*6724 && session.physicalOwnerForHost==owner,"single actual Stage with bounded cache")
                for dx in [-9.0,9.0]{for dz in [-9.0,9.0]{
                    let q=try CityTileGrid.owner(p.x+dx,p.z+dz)
                    require(![114,116].contains(q),"unsupported corner exposed")
                }}
                if changed || swap || i%60==59 || i==w.rows.count-1{try frame(id)}
                else{
                    require(try session.observeNorthRoadSourceHost(run:run,width:986,height:455),"actual source observe interval")
                    observeCount+=1
                }
            }
            if isNew{
                require(owners==w.owners && firstEntry==w.firstEntry && returned==w.returnTick && session.readout.snapshot.ticks==w.rows.count && streetTicks==1532 && reverseTicks==872 && stop==nil,"route incomplete")
                require(visibleOwners==[133,115] && !visual115.isEmpty,"no actual new-owner street geometry selected")
                // Explicit stock Recover only AFTER complete continuous
                // drive. It must choose the original cached road point in
                // 115 and pause/revoke input on the SAME owner.
                let before=session.readout.snapshot,oldOwner=session.physicalOwnerForHost
                let recovered=try session.recover(run:run)
                let body=recovered.snapshot.pose.body
                require(recovered.phase == .paused(.recovered) && recovered.snapshot.ticks==before.ticks &&
                        recovered.snapshot.pose.time==before.pose.time && recovered.snapshot.pose.s==before.pose.s &&
                        session.physicalOwnerForHost==oldOwner && session.activeRun==nil && handlers.currentLease()==nil &&
                        body.v==0 && abs(body.x-(w.recovery.x ?? .nan))<1e-10 && abs(body.z-(w.recovery.z ?? .nan))<1e-10 &&
                        abs(body.azimuth-(w.recovery.azimuth ?? .nan))<1e-10 && recovered.snapshot.recoveryWarp==before.recoveryWarp.map{$0+1},"source Recover mismatch")
                require(session.advance(at:2000,run:run)==nil && session.readout.snapshot==recovered.snapshot,"stale run after recover")
                print("NORTH115_STAGE_RECOVERY_PASS target=\(body.x),\(body.z) ticks=\(recovered.snapshot.ticks) sameOwner=true sourceCheckpoint=true noTraversalTeleport=true")
            }else{
                require(stop != nil && owners==[133] && session.readout.snapshot.ticks==(stop!-1),"baseline gate missing")
            }
            print("NORTH115_STAGE_\(isNew ? "CANDIDATE" : "BASELINE") committed=\(session.readout.snapshot.ticks) refusal=\(stop ?? -1) owners=\(owners) firstEntry=\(firstEntry) returnTick=\(returned) peak=\(peak) windows=\(changes) streetTicks=\(streetTicks) frames=\(frameCount) observes=\(observeCount) visibleNewOwnerProps=\(visual115.sorted()) maxResidual=\(maxResidual) actualDisplay=false")
            try session.retire()
            require(session.readout.phase == .retired && session.readout.physicsHeightBytes==0 && !session.presentationAvailable,"complete retired owner")
        }
        print("NORTH115_STAGE_HOST_PASS realInput=true realSourcePackets=true roadSeam=true previousGateRetained=true unsupported114And116Excluded=true drawable=false physicalDevice=false")
    }
}
