import Foundation
@main @MainActor enum StageChecks {
    struct Witness:Decodable {
        struct State:Decodable {
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double
        }
        struct Row:Decodable {let command:PassAssistCommand,state:State}
        struct Point:Decodable {let x,z,azimuth,s:Double?}
        let owners:[Int],firstEntry,firstNewHalo,roadTicks:Int,recovery:Point,rows:[Row],sourceNoTravel:Bool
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
        require(w.rows.count==1939 && w.owners==[189,171,172] && w.firstEntry==1341 && w.firstNewHalo==1251 && w.roadTicks==1939 && w.sourceNoTravel,"wrong original route")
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
        require(placements.districts.count==324 && placements.districts[172].count==44,"new original visual placement inventory")
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        // Actual visual stock resources, no mocked appearance object in
        // frame. Core vehicle GPU and drawable remain explicitly untested.
        let landmarkSource=root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:landmarkSource))
        let glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let decor=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        let old=CityHeliosProductAssets(terrain:oldBytes,registry:registry,npcGround:npc,scope:.qualifiedAsterionDamageX45,heightRoot:heightRoot)
        let candidate=CityHeliosProductAssets(terrain:newBytes,registry:registry,npcGround:npc,scope:.hostEast172,heightRoot:heightRoot)
        let point=NativeInputPoint(x:100,y:100)
        let dt=TickClock.stepSeconds
        var maxResidual:Double=0
        for physical in [old,candidate]{
            let isNew=physical.scope == .hostEast172
            let session=try CityHeliosProductSession.qualificationForEast172Host(legacy.stageAssets,physical:physical,streamDigest:stream,digest:digest)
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
            let eastIDs:Set<Int>=[3125,3126,3127,3128,3129,3130,3131,3132,3133,3134,3135,3136,3137,3138,3139,3140,3141,3142,3143,3144,3145,3146,3147,3148,3149,6039,6040,6041,6042,9825,9826,9827,9828,9829,9830,9831,9832,9833,9834,9835,9836,9837,11246,11263]
            var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers)
            require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual two pedals")
            touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
            let baseline=need(session.advance(at:1000,run:run),"baseline");require(baseline.committed==0,"baseline advanced")
            var frameCount=0,observeCount=0,visual172=Set<Int>(),visualNewGround=false,visualNewFacade=false,visualNewProps=Set<Int>(),visibleOwners=Set<Int>()
            func frame(_ id:Int)throws {
                let f=need(try session.prepareAsterionSource(run:run,width:986,height:455),"source frame")
                let scene=try session.withAsterionScene(f){p,traffic,trafficRun,current in
                    require(current() && p.source.sourceReadout.snapshot==session.readout.snapshot && !p.terrain.batches.isEmpty && !p.facadeRows.isEmpty,"current source terrain/facades")
                    require(f.palette.owner==id && p.source.camera.pose.physicalOwner==owner,"exact same physical camera/material owner")
                    require(p.source.population?.parked != nil && p.source.population?.decoration != nil,"actual parked/decor source owners")
                    let street=try selector.selectReduced(eye:p.source.camera.view.eye,planes:p.source.camera.terrainInput.planes,
                                                          snapshot:session.readout.snapshot,reach:p.source.camera.terrainInput.reach)
                    let newIDs=Set(street.batches.flatMap(\.ids)).intersection(eastIDs)
                    if id==172 {
                        visual172.formUnion(newIDs)
                        let terrainOwners = f.terrain.flatMap(\.rows).map(\.owner)
                        visualNewGround = visualNewGround || terrainOwners.contains(172)
                        visualNewFacade = visualNewFacade || p.facadeRows.contains{$0.mesh.id==172}
                    }
                    visualNewProps.formUnion(newIDs)
                    return true
                }
                let stale=try session.withAsterionScene(f){_,_,_,_ in true}
                require(scene==true && stale==nil,"one current source scene only")
                visibleOwners.insert(id);frameCount+=1
                require(!session.presentationAvailable,"source packet cannot fake display")
            }
            try frame(189)
            var owners=[189],peak=1,changes=0,firstEntry=0,reverseTicks=0,oldWindow=session.readout.physicsTileIDs,streetTicks=0,stop:Int?=nil,lastSteer=0.0
            let atlas=need(NativeCityMapAtlas.shared,"authored map")
            var mapGrant=NativeCityMapAdmission()
            require(mapGrant.begin(focused:true,paused:false)==nil,"map may not grant driving authority")
            for (i,row) in w.rows.enumerated(){
                let prev=session.readout.snapshot
                require([-1.0,0.0,1.0].contains(row.command.steer) && [0.0,0.4].contains(row.command.throttle) && [0.0,0.4].contains(row.command.brake) && row.command.handbrake==0 && !row.command.nitro,"literal Stage-representable tape")
                touch.move(900,point:.init(x:100,y:row.command.throttle==0 ? 40:64),over:.gas)
                touch.move(901,point:.init(x:100,y:row.command.brake==0 ? 40:64),over:.brake)
                if lastSteer != row.command.steer {
                    if lastSteer != 0 {touch.end(902,terminal:.ended,point:point)}
                    if row.command.steer != 0 {require(touch.begin(902,control:row.command.steer<0 ? .left:.right,point:point),"actual arrow")}
                    lastSteer=row.command.steer
                }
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
                if id==172 && firstEntry==0{firstEntry=i+1}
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
                // Admission runs on the prior committed pose BEFORE the
                // next step. Old38's terminal step may approach the new
                // footprint; it may never admit/step that footprint.
                var arrivalHalo=Set<Int>()
                for dx in [-9.0,9.0]{for dz in [-9.0,9.0]{
                    arrivalHalo.insert(try CityTileGrid.owner(p.x+dx,p.z+dz))
                }}
                let absent=arrivalHalo.subtracting(archive.tileIDs)
                if isNew{require(absent.isEmpty,"new scope unsupported corner exposed")}
                else if !absent.isEmpty{
                    require(absent==[172] && i+1==w.firstNewHalo && id==171,"old final arrival must expose only the source-tested next halo")
                }
                if changed || swap || i%60==59 || i==w.rows.count-1{try frame(id)}
                else{
                    require(try session.observeEast172SourceHost(run:run,width:986,height:455),"actual source observe interval")
                    observeCount+=1
                }
            }
            if isNew{
                require(owners==w.owners && firstEntry==w.firstEntry && session.readout.snapshot.ticks==w.rows.count && streetTicks==1939 && reverseTicks==0 && stop==nil,"route incomplete")
                require(visibleOwners==[189,171,172] && !visual172.isEmpty && visualNewGround && visualNewFacade,"no actual new-owner street/terrain/facade geometry selected")
                // Explicit stock Recover only AFTER complete continuous
                // drive. It must choose the original cached road point in
                // 172 and pause/revoke input on the SAME owner.
                let before=session.readout.snapshot,oldOwner=session.physicalOwnerForHost
                let recovered=try session.recover(run:run)
                let body=recovered.snapshot.pose.body
                let map=try NativeCityMapSnapshot(x:body.x,z:body.z,azimuth:body.azimuth,tick:recovered.snapshot.ticks,sealed:archive.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas)
                require(map.tile==172 && map.sealed.count==39 && map.sealed.contains(172) && map.resident.contains(172) &&
                        abs(map.point.x-body.x-1080)<1e-10 && abs(map.point.z-body.z-1080)<1e-10,"exact source map marker")
                let oldArchive=try CityTileArchive(data:old.terrain,scope:old.scope,heightRoot:heightRoot)
                do {
                    _=try NativeCityMapSnapshot(x:body.x,z:body.z,azimuth:body.azimuth,tick:recovered.snapshot.ticks,sealed:oldArchive.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas)
                    fatalError("old sealed mask accepted new resident")
                }catch NativeCityMapError.invalidScope{}
                let ticket=need(mapGrant.begin(focused:true,paused:true),"paused map grant")
                require(mapGrant.begin(focused:true,paused:true)==nil && mapGrant.close(ticket) && !mapGrant.close(ticket) && session.activeRun==nil && handlers.currentLease()==nil,"map never reopens drive")
                print("EAST172_STAGE_MAP_PASS owner=\(map.tile) marker=\(map.point.x),\(map.point.z) sealed=\(map.sealed.count) oldRejected=true paused=true")
                require(recovered.phase == .paused(.recovered) && recovered.snapshot.ticks==before.ticks &&
                        recovered.snapshot.pose.time==before.pose.time && recovered.snapshot.pose.s==before.pose.s &&
                        session.physicalOwnerForHost==oldOwner && session.activeRun==nil && handlers.currentLease()==nil &&
                        body.v==0 && abs(body.x-(w.recovery.x ?? .nan))<1e-10 && abs(body.z-(w.recovery.z ?? .nan))<1e-10 &&
                        abs(body.azimuth-(w.recovery.azimuth ?? .nan))<1e-10 && recovered.snapshot.recoveryWarp==before.recoveryWarp.map{$0+1},"source Recover mismatch")
                require(session.advance(at:2000,run:run)==nil && session.readout.snapshot==recovered.snapshot,"stale run after recover")
                print("EAST172_STAGE_RECOVERY_PASS target=\(body.x),\(body.z) ticks=\(recovered.snapshot.ticks) sameOwner=true sourceCheckpoint=true noTraversalTeleport=true")
            }else{
                require(stop==w.firstNewHalo+1 && owners==[189,171] && session.readout.snapshot.ticks==w.firstNewHalo,"baseline gate missing or not atomic next-tick refusal")
            }
            print("EAST172_STAGE_\(isNew ? "CANDIDATE" : "BASELINE") committed=\(session.readout.snapshot.ticks) refusal=\(stop ?? -1) owners=\(owners) firstEntry=\(firstEntry) peak=\(peak) windows=\(changes) streetTicks=\(streetTicks) frames=\(frameCount) observes=\(observeCount) visibleNewOwnerProps=\(visual172.sorted()) maxResidual=\(maxResidual) actualDisplay=false")
            try session.retire()
            require(session.readout.phase == .retired && session.readout.physicsHeightBytes==0 && !session.presentationAvailable,"complete retired owner")
        }
        print("EAST172_STAGE_HOST_PASS realInput=true realSourcePackets=true roadSeam=true previousGateRetained=true allHaloOwnersQualified=true drawable=false physicalDevice=false")
    }
}
