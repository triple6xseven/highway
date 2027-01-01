import Foundation
@MainActor enum EastRouteChecks {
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
    static func run(root:URL,route:URL)throws {
        let physicalRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true)
        let heightRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let oldDomain=CityExpandedWorldDomain.extended39,newDomain=CityExpandedWorldDomain.extended41
        require(CityExpandedWorldDomain.product == oldDomain && newDomain.available && CityTileGrid.asterionSceneIDs==newDomain.tileIDs,"explicit candidate only, shipping selection stays39")
        let old=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:oldDomain,heightRoot:heightRoot)
        let candidate=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:newDomain,heightRoot:heightRoot)
        let reg=try CityTrafficRegistry(data:candidate.registry)
        require(old.registry==candidate.registry,"same traffic owner bytes")
        let routeBytes=try Data(contentsOf:route)
        require(CityArchiveDigest.hex(routeBytes)=="cde6cd52c27408e5a4ce27758e9f10926a019adb32266eed76b019a7a96544ff","exact independent original input tape")
        let w=try JSONDecoder().decode(Witness.self,from:routeBytes)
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
        let point=NativeInputPoint(x:100,y:100)
        let dt=TickClock.stepSeconds
        var maxResidual:Double=0
        for physical in [old,candidate]{
            let isNew=physical.scope == newDomain.scope
            let domain=isNew ? newDomain:oldDomain
            let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
            let handlers=need(session.handlers(),"actual handlers")
            require(session.handlers()==nil && session.confirmAttachment(true),"single attached input consumer")
            session.setFocused(true);session.certifyLayout(true)
            require(session.activeRun==nil && handlers.currentLease()==nil && !session.presentationAvailable,"no implicit resume")
            let run=try session.resume(),owner=session.physicalOwnerForHost
            let start=session.readout.snapshot
            require(start.ticks==0 && start.pose.body.x==0 && start.pose.body.z==127 && start.pose.body.azimuth==0 && session.readout.physicsTileIDs==CityTileGrid.scopeIDs,"actual default Orbital constructor")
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
            @MainActor func frame(_ id:Int)throws {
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
            var mapChecks=0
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
                    print("SCOPE41_EAST_REFUSAL isNew=\(isNew) tick=\(i+1) phase=\(step.readout.phase) evidence=\(String(describing:session.routeStopEvidence))")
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
                let liveMap=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:s.ticks,sealed:domain.tileIDs,resident:step.readout.physicsTileIDs,atlas:atlas)
                require(liveMap.tile==q.owner && liveMap.point == NativeCityMapPoint(p.x+1080,p.z+1080),"exact per-tick source map marker")
                // Only 171↔172 becomes an internal seam; other combined
                // owner additions are checked by archive/map tests.
                if i==0 {
                    let edge=NativeCityMapSnapshot.tileOrigin(172)
                    let seam=(NativeCityMapPoint(edge.x,edge.z),NativeCityMapPoint(edge.x,edge.z+120))
                    let outline=liveMap.scopeEdges.contains{$0.0==seam.0 && $0.1==seam.1}
                    require(outline != isNew,"171↔172 exact old/new outline")
                }
                mapChecks+=1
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
                    require(try session.observeSelectedOrbitalHost(run:run,width:986,height:455),"actual source observe interval")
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
                require(map.tile==172 && map.sealed==newDomain.tileIDs && map.sealed.count==41 && map.sealed.contains(172) && map.resident.contains(172) &&
                        abs(map.point.x-body.x-1080)<1e-10 && abs(map.point.z-body.z-1080)<1e-10,"exact source map marker")
                let oldArchive=try CityTileArchive(data:old.terrain,scope:old.scope,heightRoot:heightRoot)
                do {
                    _=try NativeCityMapSnapshot(x:body.x,z:body.z,azimuth:body.azimuth,tick:recovered.snapshot.ticks,sealed:oldArchive.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas)
                    fatalError("old sealed mask accepted new resident")
                }catch NativeCityMapError.invalidScope{}
                let ticket=need(mapGrant.begin(focused:true,paused:true),"paused map grant")
                require(mapGrant.begin(focused:true,paused:true)==nil && mapGrant.close(ticket) && !mapGrant.close(ticket) && session.activeRun==nil && handlers.currentLease()==nil,"map never reopens drive")
                print("SCOPE41_EAST172_STAGE_MAP_PASS owner=\(map.tile) marker=\(map.point.x),\(map.point.z) sealed=\(map.sealed.count) oldRejected=true paused=true")
                require(recovered.phase == .paused(.recovered) && recovered.snapshot.ticks==before.ticks &&
                        recovered.snapshot.pose.time==before.pose.time && recovered.snapshot.pose.s==before.pose.s &&
                        session.physicalOwnerForHost==oldOwner && session.activeRun==nil && handlers.currentLease()==nil &&
                        body.v==0 && abs(body.x-(w.recovery.x ?? .nan))<1e-10 && abs(body.z-(w.recovery.z ?? .nan))<1e-10 &&
                        abs(body.azimuth-(w.recovery.azimuth ?? .nan))<1e-10 && recovered.snapshot.recoveryWarp==before.recoveryWarp.map{$0+1},"source Recover mismatch")
                require(session.advance(at:2000,run:run)==nil && session.readout.snapshot==recovered.snapshot,"stale run after recover")
                print("SCOPE41_EAST172_STAGE_RECOVERY_PASS target=\(body.x),\(body.z) ticks=\(recovered.snapshot.ticks) sameOwner=true sourceCheckpoint=true noTraversalTeleport=true")
            }else{
                require(stop==w.firstNewHalo+1 && owners==[189,171] && session.readout.snapshot.ticks==w.firstNewHalo,"baseline gate missing or not atomic next-tick refusal")
            }
            print("SCOPE41_EAST172_STAGE_\(isNew ? "CANDIDATE" : "BASELINE") committed=\(session.readout.snapshot.ticks) refusal=\(stop ?? -1) owners=\(owners) firstEntry=\(firstEntry) peak=\(peak) windows=\(changes) streetTicks=\(streetTicks) frames=\(frameCount) observes=\(observeCount) visibleNewOwnerProps=\(visual172.sorted()) maxResidual=\(maxResidual) mapChecks=\(mapChecks) actualDisplay=false")
            try session.retire()
            require(session.readout.phase == .retired && session.readout.physicsHeightBytes==0 && !session.presentationAvailable,"complete retired owner")
        }
        print("SCOPE41_EAST172_STAGE_HOST_PASS realInput=true realSourcePackets=true roadSeam=true previousGateRetained=true allHaloOwnersQualified=true drawable=false physicalDevice=false")
    }
}

import Foundation
@MainActor enum SouthRouteChecks {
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
    static func run(root:URL,route:URL)throws {
        let physicalRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true)
        let heightRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let oldDomain=CityExpandedWorldDomain.extended39,newDomain=CityExpandedWorldDomain.extended41
        require(CityExpandedWorldDomain.product == oldDomain && newDomain.available && CityTileGrid.asterionSceneIDs==newDomain.tileIDs,"explicit candidate only, shipping selection stays39")
        let old=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:oldDomain,heightRoot:heightRoot)
        let candidate=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:newDomain,heightRoot:heightRoot)
        let reg=try CityTrafficRegistry(data:candidate.registry)
        require(old.registry==candidate.registry,"same traffic owner bytes")
        let routeBytes=try Data(contentsOf:route)
        require(CityArchiveDigest.hex(routeBytes)=="73625df354ea4469c8c74e8401cd5c15cfd42a2860b2e03f36f641db1f872a22","exact independent original input tape")
        let w=try JSONDecoder().decode(Witness.self,from:routeBytes)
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
        let point=NativeInputPoint(x:100,y:100)
        let dt=TickClock.stepSeconds
        let atlas=try NativeCityMapAtlas.load()
        var maxResidual:Double=0
        for physical in [old,candidate]{
            let isNew=physical.scope == newDomain.scope
            let domain=isNew ? newDomain:oldDomain
            let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
            let handlers=need(session.handlers(),"actual handlers")
            require(session.handlers()==nil && session.confirmAttachment(true),"single attached input consumer")
            session.setFocused(true);session.certifyLayout(true)
            require(session.activeRun==nil && handlers.currentLease()==nil && !session.presentationAvailable,"no implicit resume")
            let run=try session.resume(),owner=session.physicalOwnerForHost
            let start=session.readout.snapshot
            require(start.ticks==0 && start.pose.body.x==0 && start.pose.body.z==127 && start.pose.body.azimuth==0 && session.readout.physicsTileIDs==CityTileGrid.scopeIDs,"actual default Orbital constructor")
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
            var mapChecks=0, facade205=false, ground205=false, frameCount=0,observeCount=0,visual205=Set<Int>(),visualNewProps=Set<Int>(),visibleOwners=Set<Int>()
            @MainActor func frame(_ id:Int)throws {
                let f=need(try session.prepareAsterionSource(run:run,width:986,height:455),"source frame")
                let scene=try session.withAsterionScene(f){p,traffic,trafficRun,current in
                    require(current() && p.source.sourceReadout.snapshot==session.readout.snapshot && !p.terrain.batches.isEmpty && !p.facadeRows.isEmpty,"current source terrain/facades")
                    require(f.palette.owner==id && p.source.camera.pose.physicalOwner==owner,"exact same physical camera/material owner")
                    require(p.source.population?.parked != nil && p.source.population?.decoration != nil,"actual parked/decor source owners")
                    let street=try selector.selectReduced(eye:p.source.camera.view.eye,planes:p.source.camera.terrainInput.planes,
                                                          snapshot:session.readout.snapshot,reach:p.source.camera.terrainInput.reach)
                    let newIDs:Set<Int>=Set(street.batches.flatMap(\.ids)).intersection([3859,3860,3861,3862,3863,3864,3865,3866,3867,3868,3869,3870,3871,3872,3873,3874,3875,3876,3877,3878,3879,3880,3881,3882,6163,6164,6165,6166,10155,10156,10157,10158,10159,10160,10161,10162,11223])
                    if id==205 {
                        visual205.formUnion(newIDs);facade205 = facade205 || p.facadeRows.contains{$0.mesh.id==205}
                        ground205 = ground205 || f.terrain.flatMap(\.rows).contains{$0.owner==205}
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
            var steerHeld:Double=0
            var owners=[189],peak=1,changes=0,firstEntry=0,returned=0,reverseTicks=0,oldWindow=session.readout.physicsTileIDs,streetTicks=0,stop:Int?=nil
            for (i,row) in w.rows.enumerated(){
                let prev=session.readout.snapshot
                require([-1.0,0.0,1.0].contains(row.command.steer) && [0.0,0.4].contains(row.command.throttle) && [0.0,0.4].contains(row.command.brake) && row.command.handbrake==0 && !row.command.nitro,"literal Stage-representable tape")
                if steerHeld != row.command.steer {
                    if steerHeld != 0 { touch.end(902,terminal:.ended,point:point) }
                    steerHeld=row.command.steer
                    if steerHeld != 0 {require(touch.begin(902,control:steerHeld<0 ? .left:.right,point:point),"actual digital arrow")}
                }
                touch.move(900,point:.init(x:100,y:row.command.throttle==0 ? 40:64),over:.gas)
                touch.move(901,point:.init(x:100,y:row.command.brake==0 ? 40:64),over:.brake)
                let step=need(session.advance(at:1000+Double(i+1)*dt,run:run),"real Stage callback")
                if step.committed==0 {
                    print("SCOPE41_SW205_STAGE_REFUSAL isNew=\(isNew) tick=\(i+1) phase=\(step.readout.phase) evidence=\(String(describing:session.routeStopEvidence))")
                    print("SCOPE41_SOUTH_REFUSAL isNew=\(isNew) tick=\(i+1) phase=\(step.readout.phase) evidence=\(String(describing:session.routeStopEvidence))")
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
                    require(edge != isNew,"187↔205 exact old/new outline; no assumption about total perimeter after east addition")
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
                    require(try session.observeSelectedOrbitalHost(run:run,width:986,height:455),"actual source observe interval")
                    observeCount+=1
                }
            }
            if isNew{
                require(owners==w.owners && firstEntry==w.first205 && returned==w.road205 && session.readout.snapshot.ticks==w.rows.count && streetTicks==w.road205 && reverseTicks==0 && stop==nil,"route incomplete")
                require(visibleOwners==[189,188,187,205] && !visual205.isEmpty && facade205 && ground205,"no actual new-owner street/terrain/facade geometry selected")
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
                let m=try NativeCityMapSnapshot(x:body.x,z:body.z,azimuth:body.azimuth,tick:recovered.snapshot.ticks,sealed:domain.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas)
                require(m.tile==205 && m.sealed==newDomain.tileIDs && m.sealed.count==41 && m.point==NativeCityMapPoint(body.x+1080,body.z+1080),"exact recovered map marker")
                do{_=try NativeCityMapSnapshot(x:body.x,z:body.z,azimuth:body.azimuth,tick:recovered.snapshot.ticks,sealed:oldDomain.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas);fatalError("old sealed mask accepted new resident")}catch NativeCityMapError.invalidScope{}
                var mapGrant=NativeCityMapAdmission()
                let ticket=need(mapGrant.begin(focused:true,paused:true),"paused map grant")
                require(mapGrant.begin(focused:true,paused:true)==nil && mapGrant.close(ticket) && !mapGrant.close(ticket) && session.activeRun==nil && handlers.currentLease()==nil,"map never reopens drive")
                print("SCOPE41_SW205_STAGE_MAP_PASS owner=\(m.tile) marker=\(m.point.x),\(m.point.z) sealed=\(m.sealed.count) oldRejected=true paused=true")
                require(session.advance(at:2000,run:run)==nil && session.readout.snapshot==recovered.snapshot,"stale run after recover")
                print("SCOPE41_SW205_STAGE_RECOVERY_PASS target=\(body.x),\(body.z) ticks=\(recovered.snapshot.ticks) sameOwner=true sourceCheckpoint=true noTraversalTeleport=true")
            }else{
                require(stop != nil && owners==[189,188,187] && stop==w.oldRefusal && session.readout.snapshot.ticks==(stop!-1),"baseline gate missing")
            }
            print("SCOPE41_SW205_STAGE_\(isNew ? "CANDIDATE" : "BASELINE") committed=\(session.readout.snapshot.ticks) refusal=\(stop ?? -1) owners=\(owners) firstEntry=\(firstEntry) returnTick=\(returned) peak=\(peak) windows=\(changes) streetTicks=\(streetTicks) frames=\(frameCount) observes=\(observeCount) visibleNewOwnerProps=\(visual205.sorted()) maxResidual=\(maxResidual) mapChecks=\(mapChecks) facade205=\(facade205) ground205=\(ground205) actualDisplay=false")
            try session.retire()
            require(session.readout.phase == .retired && session.readout.physicsHeightBytes==0 && !session.presentationAvailable,"complete retired owner")
        }
        print("SCOPE41_SW205_STAGE_HOST_PASS realInput=true realSourcePackets=true roadSeam=true previousGateRetained=true unqualifiedFootprintsExcluded=true drawable=false physicalDevice=false")
    }
}

@main @MainActor enum CombinedRoutes {
    static func main()throws{
        let a=CommandLine.arguments
        precondition(a.count==4,"resource root, exact East172 tape, exact SW205 tape")
        let root=URL(fileURLWithPath:a[1],isDirectory:true)
        let domain=CityExpandedWorldDomain.extended41
        let p=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:domain,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        let legacy=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        // Actual selected drawable factory, then prove it refuses input
        // without real display. Separate real physical-only test sessions
        // below use the same Orbital owner graph, never a fake permit.
        let normal=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:p,domain:domain,streamDigest:stream,digest:digest)
        precondition(normal.gate == .asterionDrawablePreview && normal.readout.phase == .paused(.initial) && normal.readout.snapshot.pose.body.x==0 && normal.readout.snapshot.pose.body.z==127 && normal.readout.physicsTileIDs==CityTileGrid.scopeIDs && !normal.presentationAvailable)
        let handlers=normal.handlers()!;precondition(normal.confirmAttachment(true));normal.setFocused(true);normal.certifyLayout(true)
        let initial=try normal.beginDrawablePreview(),interval=normal.initialDrawableInterval(run:initial)!
        precondition(interval.committed==0 && handlers.currentLease()==nil && !normal.presentationAvailable && !normal.inputStatus.accepting)
        precondition(normal.advance(at:900,run:initial)==nil && normal.readout.snapshot.ticks==0)
        try normal.retire()
        print("SCOPE41_ACTUAL_INITIAL_HOST_PASS originalOrbital=true zeroTicks=true noFakePermit=true shippingProduct39=true")
        try EastRouteChecks.run(root:root,route:URL(fileURLWithPath:a[2]))
        try SouthRouteChecks.run(root:root,route:URL(fileURLWithPath:a[3]))
        print("SCOPE41_BOTH_STAGE_HOST_PASS actualSelectedFactory=true originalEastAndSouth=true old39Atomic=true new41=true physicalDevice=false")
    }
}
