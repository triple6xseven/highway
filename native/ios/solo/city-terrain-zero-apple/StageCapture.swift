import Foundation

/// Actual read-only current Stage packet witness. Only fixed skyline plane
/// tests and inline CPU packing compared; no Metal or display permit.
@main @MainActor enum SkylineCapture {
    struct RoutePose:Decodable {
        let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int
        var pose:[Double]{[x,z,y,mx,mz,a,yaw,s]}
    }
    struct RouteRow:Decodable {let command:PassAssistCommand,state:RoutePose}
    struct Route:Decodable {let sourceRevision,sourceTree,label:String,sourceNoTravel:Bool,owners:[Int],rows:[RouteRow]}
    static func require(_ yes:Bool,_ what:String){if !yes{fatalError(what)}}
    static func need<T>(_ value:T?,_ label:String)->T{guard let x=value else{fatalError(label)};return x}
    static func main()throws {
        let args=CommandLine.arguments;require(args.count==4,"resource root, original input tape, result JSON")
        let root=URL(fileURLWithPath:args[1],isDirectory:true),result=URL(fileURLWithPath:args[3])
        let bytes=try Data(contentsOf:URL(fileURLWithPath:args[2]));require(CityArchiveDigest.hex(bytes)=="21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad","exact original compact route")
        let journey=try JSONDecoder().decode(Route.self,from:bytes)
        require(journey.sourceRevision==CityTileGrid.sourceRevision&&journey.sourceTree==CityTileGrid.sourceTree&&journey.rows.count==4170&&journey.label=="east-clean"&&journey.sourceNoTravel,"exact source tape")
        let domain=CityExpandedWorldDomain.extended48
        let physical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),domain:domain,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true))
        let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot)
        require(domain==CityExpandedWorldDomain.product&&domain.available&&archive.tileIDs==domain.tileIDs&&archive.tileIDs.count==48,"real selected exact scope48 archive")
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings"))
        let facades=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:root.appendingPathComponent("CityAsterionFacadePrior"),asterionRoot:root.appendingPathComponent("CityAsterionFacades"))
        let skyline=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline"))
        let composedRoot=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true),composed=try CityComposedVisualResources.load(root:composedRoot),legacy=try CityPracticeResourceBundle.load(root:composedRoot.appendingPathComponent("CityPracticeAssets"))
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let placements=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements"))
        let streetSelector=try CityX44StreetSelector(pack:placements,mesh:composed.street)
        let sedanAsset=composed.traffic.asset(.sedan),truckAsset=composed.traffic.asset(.truck)

        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")))
        let glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),archive:archive)
        let parked=try CityParkedTrafficArchive(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin")),registry:try CityTrafficRegistry(data:physical.registry))
        // Actual logical selection owner compiled against the repository's
        // existing deterministic host-only store. No fabricated GPU look or
        // prepared mesh identity is claimed; only generation admission.
        let catalog=try Data(contentsOf:root.appendingPathComponent("ZxcAppearanceStockV1/catalog.json"))
        require(CityArchiveDigest.hex(catalog)=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81","actual stock appearance catalog")
        let store=ZxcAccessoryKitStore(CityArchiveDigest.hex(catalog)),descriptor=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),factory=try NativeVehicleFinish.stock(vehicleID:31)
        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:descriptor,projectedPixels:512,finish:factory)
        let population=CityAsterionPopulationAssets(facades:facades,skyline:skyline,palms:palms,parked:parked,appearance:appearance,decoration:CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt()))
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        @MainActor func open()throws->(CityHeliosProductSession,CityStageRun,NativeArrowSurfaceHandlers<CityStageRun>){
            let s=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
            let h=need(s.handlers(),"actual controls");require(s.confirmAttachment(true),"actual attachment");s.setFocused(true);s.certifyLayout(true)
            let r=try s.resume();require(try s.openAsterionSource(run:r,terrain:composed.terrain,obstacles:obstacles,population:population),"actual Stage source")
            return (s,r,h)
        }
        let (s,run,h)=try open(),owner=s.physicalOwnerForHost

        var maxResidual=0.0,owners=[189],window=s.readout.physicsTileIDs,samples=[[String:Any]]()
        let capture:Set<Int>=Set(stride(from:0,through:4170,by:60)).union([0,930,1056,1828,1983,2003,3047,3945,4170])
        var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:h),steer=0.0
        let point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual gas/brake")
        touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
        for t in 0...journey.rows.count {
            if t>0 {
                let c=journey.rows[t-1].command
                require([0.0,0.4].contains(c.throttle)&&[0.0,0.4].contains(c.brake)&&[-1.0,0.0,1.0].contains(c.steer)&&c.handbrake==0 && !c.nitro,"original bounded inputs")
                touch.move(900,point:.init(x:100,y:c.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:c.brake==0 ? 40:64),over:.brake)
                if steer != c.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if c.steer != 0{require(touch.begin(902,control:c.steer<0 ? .left:.right,point:point),"actual steering")};steer=c.steer}
            }
            let step=need(s.advance(at:1000+Double(t)*dt,run:run),"actual physical callback"),q=step.readout.snapshot,p=q.pose,b=p.body
            require(step.committed==(t==0 ? 0:1)&&step.discarded==0&&step.readout.phase == .running,"exact original route tick")
            let id=try CityTileGrid.owner(b.x,b.z),ids=step.readout.physicsTileIDs
            require(ids.count<=4&&ids.contains(id)&&s.physicalOwnerForHost==owner && !s.presentationAvailable,"bounded physical owner")
            if owners.last != id{owners.append(id)};window=ids
            if t==0{require(b.x==0&&b.z==127&&q.ticks==0,"actual initial Orbital")}
            else {
                let ref=journey.rows[t-1].state
                require(p.gear==ref.gear&&b.airborne==ref.airborne&&p.reverse==ref.reverse&&id==ref.owner&&q.wallHistory.gameHits==ref.hits&&q.streetHistory.total==ref.streetTotal&&q.streetHistory.active.map(\.id)==ref.streetActive&&q.trafficHistory?.destroyed==ref.trafficDestroyed&&q.closePasses==ref.closePasses&&q.ground.kind == .terrain,"original discrete physics")
                let values=[b.x,b.z,b.altitude,b.mx,b.mz,b.azimuth,p.yawRate,p.s]
                for (a,e) in zip(values,ref.pose){let r=abs(a-e);require(r.isFinite&&r<=max(2e-12,abs(e)*2e-13),"exact original pose residual");maxResidual=max(maxResidual,r)}
            }
            if capture.contains(t) {
                let frame=need(try s.prepareAsterionSource(run:run,width:986,height:455),"actual source packet")
                let q=need(try s.withAsterionScene(frame){p,_,_,current -> [String:Any] in
                    require(current() && !s.presentationAvailable,"actual current source packet, no display")
                    let f=p.source,pop=need(f.population,"actual population"),view=f.camera.view
                    func wordHash<T>(_ words:[T])->String {words.withUnsafeBytes{CityArchiveDigest.hex(Data($0))}}
                    func f4(_ words:[SIMD4<Float>])->[UInt32]{words.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}}
                    let material=f.materialWords.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                    let camera=view.glClip.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                    let traffic=f4(pop.traffic.sedan+pop.traffic.truck)
                    let parkedMatrixWords=f4(pop.parked?.selection.batches.flatMap{$0.columns} ?? [])
                    let dyn=f4(pop.decoration?.matrices ?? [])
                    let glow=pop.decoration?.glow.ids ?? []
                    var facadeWords=[UInt64]()
                    for r in pop.facades.rows {
                        facadeWords += [UInt64(r.mesh.id),UInt64(r.start),UInt64(r.count),r.inner ? 1:0,r.offsetX.bitPattern,r.offsetZ.bitPattern,r.clipZ.bitPattern,UInt64(r.runs.count)]
                        for run in r.runs {facadeWords += [UInt64(run.lowerBound),UInt64(run.upperBound)]}
                    }
                    let signature=["material":wordHash(material),"camera":wordHash(camera),"traffic":wordHash(traffic),"parked":wordHash(parkedMatrixWords),"dynamic":wordHash(dyn),"glow":wordHash(glow),"facades":wordHash(facadeWords)]
                    var metadata=[[String:Any]]()
                    let hasDynamic=p.source.population?.decoration != nil
                    for (ordinal,row) in p.facadeRows.enumerated(){
                        let mesh=row.mesh
                        let runs=hasDynamic ? [row.start..<(row.start+row.count)]:row.runs
                        metadata.append(["ordinal":ordinal,"mesh":mesh.id,"lane":String(describing:mesh.lane),"inner":row.inner,"start":row.start,"count":row.count,"offsetX":row.offsetX,"offsetZ":row.offsetZ,"runs":runs.map{[$0.lowerBound,$0.upperBound]},"vertexOffset":mesh.vertexOffset,"indexOffset":mesh.indexOffset,"indexStride":mesh.indexStride,"vertices":mesh.vertices,"indices":mesh.indices])
                    }
                    let palms=pop.palms.batch
                    let palmMatrixBits=palms.models.map{$0.elements.map(\.bitPattern)}
                    let palmClip=view.glClip.map{SIMD4(Float($0.x),Float($0.y),Float(($0.z+$0.w)*0.5),Float($0.w))}
                    let order=pop.decoration?.order.map{$0.rawValue}.joined(separator:",") ?? ""
                    let streetSource=try streetSelector.selectReduced(eye:view.eye,planes:p.input.planes,snapshot:f.sourceReadout.snapshot,reach:p.input.reach)
                    let street=try CityStreetSharedPacket(plan:streetSource,uniforms:p.street,mesh:composed.street)
                    let terrains=p.terrain.batches.map{b in ["bin":b.bin,"indices":b.indexCount,"vertices":b.vertexCount,"origins":b.origins.map{[$0.x.bitPattern,$0.y.bitPattern]}] as [String:Any]}
                    let streetRows=street.plan.batches.map{b in ["kind":b.model.kind,"indices":b.model.indexCount,"vertices":b.model.vertexCount,"ids":b.ids,"draws":b.draws] as [String:Any]}
                    let parkedRows=pop.parked?.selection.batches.enumerated().map{i,b in ["kind":i,"indices":parked.models[i].indexCount,"vertices":parked.models[i].vertexCount,"ids":b.ids] as [String:Any]} ?? []
                    let glowWords=f4(street.plan.glowWords)
                    let skyline=pop.skyline.map{[$0.scale.x.bitPattern,$0.scale.y.bitPattern,$0.scale.z.bitPattern,$0.center.x.bitPattern,$0.center.y.bitPattern,$0.center.z.bitPattern]}
                    let airCount=f.biomeAir.map{$0.count} ?? 0
                    let census:[String:Any]=["terrain":terrains,"street":streetRows,"streetGlowIDs":street.plan.glowIDs,"streetGlowWords":glowWords,"sedanIDs":pop.traffic.sedanIDs,"truckIDs":pop.traffic.truckIDs,"sedanIndices":sedanAsset.drawCount,"truckIndices":truckAsset.drawCount,"sedanVertexCount":sedanAsset.vertices.count,"truckVertexCount":truckAsset.vertices.count,"parked":parkedRows,"skylineCount":pop.skyline.count,"skylineWords":skyline,"buildingGlowIDs":pop.decoration?.glow.ids ?? [],"railCount":pop.decoration?.rail.count ?? 0,"relicCount":pop.decoration?.relic.count ?? 0,"airCount":airCount,"playerOpaqueIndices":56796,"playerOpticIndices":4392,"skyIndices":2496,"streetDraws":street.opaqueDraws,"streetPointDraws":street.pointDraws]

                    return ["tick":t,"owner":id,"width":p.input.width,"height":p.input.height,"cameraDoubleBits":camera.map{String(format:"%016llx",$0)},"clipFloatBits":f4(p.clip),"uniformFloatBits":f4(p.material.vectors),"dynamicFloatBits":dyn,"glClipColumns":view.glClip.map{[$0.x,$0.y,$0.z,$0.w]},"eye":p.input.eye,"reach":p.input.reach,"signature":signature,"order":order,"rows":metadata,"palmIDs":palms.siteIDs,"palmMatrixBits":palmMatrixBits,"palmMetalClipBits":f4(palmClip),"census":census]
                },"actual accepted source")
                let data=try JSONSerialization.data(withJSONObject:q,options:[.sortedKeys,.prettyPrinted])
                require(try s.withAsterionScene(frame){_,_,_,_ -> Bool in fatalError("duplicate actual source")}==nil,"duplicate source refused")
                samples.append(q);print("GPU_CENSUS_WITNESS tick=\(t) owner=\(id) bytes=\(data.count) physicalOnly=true")
            }else{require(try s.observeSelectedOrbitalHost(run:run,width:986,height:455),"same source observation")}
            if t%1200==0{print("GPU_CENSUS_ROUTE tick=\(t)")}
        }
        require(samples.count==capture.count&&owners==journey.owners&&s.pause(run:run),"real source route and actual pause")
        let receipt:[String:Any]=["graph":"04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f","routeSHA":"21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad","ticks":journey.rows.count,"owners":owners,"sourcePoseMaxResidual":maxResidual,"actualDisplay":false,"actualGPU":false,"samples":samples]
        try JSONSerialization.data(withJSONObject:receipt,options:[.sortedKeys,.prettyPrinted]).write(to:result)
        print("GPU_CENSUS_SOURCE_PASS ticks=\(journey.rows.count) actualPackets=\(samples.count) residual=\(maxResidual) owners=\(owners)")
        try s.retire()
    }
}
