import Foundation
@main @MainActor enum StageChecks {
    struct Witness:Decodable {
        struct State:Decodable {
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double,district:String,zone:Int
        }
        struct Row:Decodable {let command:PassAssistCommand,state:State}
        struct Point:Decodable {let x,z,azimuth,s:Double?}
        let spawn:Point,owners:[Int],first205,recovery205,road205,oldRefusal:Int,recovery:Point,rows:[Row]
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
        require(w.rows.count==2067 && w.owners==[189,188,187,205] && w.first205==1769 && w.recovery205==1887 && w.road205==299 && w.oldRefusal==1664,"wrong original route")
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
        require(placements.districts.count==324 && placements.districts[205].count==37,"new original visual placement inventory")
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        // Actual visual stock resources, no mocked appearance object in
        // frame. Core vehicle GPU and drawable remain explicitly untested.
        let landmarkSource=root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:landmarkSource))
        let glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let decor=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        let old=CityHeliosProductAssets(terrain:oldBytes,registry:registry,npcGround:npc,scope:.qualifiedAsterionDamageX45,heightRoot:heightRoot)
        let candidate=CityHeliosProductAssets(terrain:newBytes,registry:registry,npcGround:npc,scope:.hostSW205,heightRoot:heightRoot)
        let point=NativeInputPoint(x:100,y:100)
        let dt=TickClock.stepSeconds
        let atlas=try NativeCityMapAtlas.load()
        var baselineEdges=0
        var maxResidual:Double=0
        for physical in [old,candidate]{
            let isNew=physical.scope == .hostSW205
            let session=try CityHeliosProductSession.qualificationForSW205RoadHost(legacy.stageAssets,physical:physical,streamDigest:stream,digest:digest)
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
            var mapChecks=0, facade205=false, frameCount=0,observeCount=0,visual205=Set<Int>(),visualNewProps=Set<Int>(),visibleOwners=Set<Int>()
            func frame(_ id:Int)throws {
                let f=need(try session.prepareAsterionSource(run:run,width:986,height:455),"source frame")
                let scene=try session.withAsterionScene(f){p,traffic,trafficRun,current in
                    require(current() && p.source.sourceReadout.snapshot==session.readout.snapshot && !p.terrain.batches.isEmpty && !p.facadeRows.isEmpty,"current source terrain/facades")
                    require(f.palette.owner==id && p.source.camera.pose.physicalOwner==owner,"exact same physical camera/material owner")
                    require(p.source.population?.parked != nil && p.source.population?.decoration != nil,"actual parked/decor source owners")
                    let street=try selector.selectReduced(eye:p.source.camera.view.eye,planes:p.source.camera.terrainInput.planes,
                                                          snapshot:session.readout.snapshot,reach:p.source.camera.terrainInput.reach)
                    let newIDs:Set<Int>=Set(street.batches.flatMap(\.ids)).intersection([3859,3860,3861,3862,3863,3864,3865,3866,3867,3868,3869,3870,3871,3872,3873,3874,3875,3876,3877,3878,3879,3880,3881,3882,6163,6164,6165,6166,10155,10156,10157,10158,10159,10160,10161,10162,11223])
                    if id==205 {visual205.formUnion(newIDs);facade205 = facade205 || p.facadeRows.contains{ $0.mesh.id==205 }}
                    visualNewProps.formUnion(newIDs)
                    return true
                }
                let stale=try session.withAsterionScene(f){_,_,_,_ in true}
                require(scene==true && stale==nil,"one current source scene only")
                visibleOwners.insert(id);frameCount+=1
                require(!session.presentationAvailable,"source packet cannot fake display")
            }
            try frame(189)
            var steerHeld:Double=0
            var owners=[189],peak=1,changes=0,firstEntry=0,returned=0,reverseTicks=0,oldWindow=session.readout.physicsTileIDs,streetTicks=0,stop:Int?=nil
            for (i,row) in w.rows.enumerated(){
                let prev=session.readout.snapshot
                require([-1.0,0.0,1.0].contains(row.command.steer) && [0.0,0.4].contains(row.command.throttle) && [0.0,0.4].contains(row.command.brake),"literal Stage-representable tape")
                if steerHeld != row.command.steer {
                    if steerHeld != 0 { touch.end(902,terminal:.ended,point:point) }
                    steerHeld=row.command.steer
                    if steerHeld != 0 {require(touch.begin(902,control:steerHeld<0 ? .left:.right,point:point),"actual digital arrow")}
                }
                touch.move(900,point:.init(x:100,y:row.command.throttle==0 ? 40:64),over:.gas)
                touch.move(901,point:.init(x:100,y:row.command.brake==0 ? 40:64),over:.brake)
                let step=need(session.advance(at:1000+Double(i+1)*dt,run:run),"real Stage callback")
                if step.committed==0 {
                    print("SW205_STAGE_REFUSAL isNew=\(isNew) tick=\(i+1) phase=\(step.readout.phase) evidence=\(String(describing:session.routeStopEvidence))")
                    require(!isNew && step.readout.snapshot==prev && session.activeRun==nil && handlers.currentLease()==nil,"old boundary not atomic")
                    stop=i+1;break
                }
                require(step.committed==1 && step.due==1 && step.discarded==0 && step.readout.phase == .running,"unexpected Stage refusal")
                let s=step.readout.snapshot,p=s.pose.body,q=row.state,id=try CityTileGrid.owner(p.x,p.z)
                let changed=owners.last != id,swap=step.readout.physicsTileIDs != oldWindow
                if changed{owners.append(id)}
                if swap{changes+=1;oldWindow=step.readout.physicsTileIDs}
                if id==205 && firstEntry==0{firstEntry=i+1}
                if firstEntry>0 && q.roadDistance<8 && id==205 { returned+=1 }
                if s.pose.reverse{reverseTicks+=1}
                if id==205 && q.roadDistance<8{streetTicks+=1}
                require(s.ticks==i+1 && id==q.owner && ground(s.ground)==q.ground && s.wallHistory.gameHits==q.hits &&
                        s.pose.reverse==q.reverse && p.airborne==q.airborne && s.pose.gear==q.gear &&
                        s.streetHistory.total==q.streetTotal && s.streetHistory.active.map(\.id)==q.streetActive &&
                        s.trafficHistory?.destroyed==q.trafficDestroyed && s.closePasses==q.closePasses,"source discrete mismatch")
                for (v,w) in zip([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,s.pose.yawRate,s.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){
                    let err=abs(v-w)
                    require(err<=max(2e-12,abs(w)*2e-13),"original continuous mismatch tick \(i+1): \(err)")
                    maxResidual=max(maxResidual,err)
                }
                let map=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:s.ticks,sealed:archive.tileIDs,resident:step.readout.physicsTileIDs,atlas:atlas)
                require(map.tile==q.owner && map.district==q.district && atlas.zone(p.x,p.z)==q.zone && map.point == NativeCityMapPoint(p.x+1080,p.z+1080),"exact original map")
                if i==0 {
                    let seam=(NativeCityMapPoint(840,1320),NativeCityMapPoint(960,1320))
                    let edge=map.scopeEdges.contains{ $0.0==seam.0 && $0.1==seam.1 }
                    if isNew{require(!edge && map.scopeEdges.count==baselineEdges+2,"real 205 scope outline")}
                    else{require(edge,"old 187 scope edge");baselineEdges=map.scopeEdges.count}
                }
                mapChecks+=1
                peak=max(peak,oldWindow.count)
                require(peak<=4 && step.readout.physicsHeightBytes==oldWindow.count*6724 && session.physicalOwnerForHost==owner,"single actual Stage with bounded cache")
                for dx in [-9.0,9.0]{for dz in [-9.0,9.0]{
                    let q=try CityTileGrid.owner(prev.pose.body.x+dx,prev.pose.body.z+dz)
                    require(archive.tileIDs.contains(q),"unsupported corner exposed")
                }}
                if changed || swap || i%60==59 || i==w.rows.count-1{try frame(id)}
                else{
                    require(try session.observeSW205RoadSourceHost(run:run,width:986,height:455),"actual source observe interval")
                    observeCount+=1
                }
            }
            if isNew{
                require(owners==w.owners && firstEntry==w.first205 && returned==w.road205 && session.readout.snapshot.ticks==w.rows.count && streetTicks==w.road205 && reverseTicks==0 && stop==nil,"route incomplete")
                require(visibleOwners==[189,188,187,205] && !visual205.isEmpty && facade205,"no actual new-owner street geometry selected")
                // Explicit stock Recover only AFTER complete continuous
                // drive. It must choose the original cached road point in
                // 205 and pause/revoke input on the SAME owner.
                let before=session.readout.snapshot,oldOwner=session.physicalOwnerForHost
                let recovered=try session.recover(run:run)
                let body=recovered.snapshot.pose.body
                require(recovered.phase == .paused(.recovered) && recovered.snapshot.ticks==before.ticks &&
                        recovered.snapshot.pose.time==before.pose.time && recovered.snapshot.pose.s==before.pose.s &&
                        session.physicalOwnerForHost==oldOwner && session.activeRun==nil && handlers.currentLease()==nil &&
                        body.v==0 && abs(body.x-(w.recovery.x ?? .nan))<1e-10 && abs(body.z-(w.recovery.z ?? .nan))<1e-10 &&
                        abs(body.azimuth-(w.recovery.azimuth ?? .nan))<1e-10 && recovered.snapshot.recoveryWarp==before.recoveryWarp.map{$0+1},"source Recover mismatch")
                require(session.advance(at:2000,run:run)==nil && session.readout.snapshot==recovered.snapshot,"stale run after recover")
                print("SW205_STAGE_RECOVERY_PASS target=\(body.x),\(body.z) ticks=\(recovered.snapshot.ticks) sameOwner=true sourceCheckpoint=true noTraversalTeleport=true")
            }else{
                require(stop != nil && owners==[189,188,187] && stop==w.oldRefusal && session.readout.snapshot.ticks==(stop!-1),"baseline gate missing")
            }
            print("SW205_STAGE_\(isNew ? "CANDIDATE" : "BASELINE") committed=\(session.readout.snapshot.ticks) refusal=\(stop ?? -1) owners=\(owners) firstEntry=\(firstEntry) returnTick=\(returned) peak=\(peak) windows=\(changes) streetTicks=\(streetTicks) frames=\(frameCount) observes=\(observeCount) visibleNewOwnerProps=\(visual205.sorted()) maxResidual=\(maxResidual) mapChecks=\(mapChecks) facade205=\(facade205) actualDisplay=false")
            try session.retire()
            require(session.readout.phase == .retired && session.readout.physicsHeightBytes==0 && !session.presentationAvailable,"complete retired owner")
        }
        print("SW205_STAGE_HOST_PASS realInput=true realSourcePackets=true roadSeam=true previousGateRetained=true unqualifiedFootprintsExcluded=true drawable=false physicalDevice=false")
    }
}
