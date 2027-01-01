import Foundation

/// Actual read-only current Stage packet witness. Only fixed skyline plane
/// tests and inline CPU packing compared; no Metal or display permit.
@main @MainActor enum SkylineCapture {
    struct RoutePose:Decodable{let pose:[Double],gear:Int,airborne:Bool,wall,street,traffic:Int}
    struct RouteRow:Decodable{let command:PassAssistCommand,expected:RoutePose}
    struct Route:Decodable{let sourceRevision,sourceTree:String,initial:RoutePose,rows:[RouteRow]}
    struct Sample:Codable {
        let tick,owner:Int
        let eye,planes:[UInt64]
        let reach,horizon:UInt64
        let serials:[Int],instanceWords,uniformWords:[UInt32]
        let packetSHA:String
    }
    struct Receipt:Codable {
        let source:String,graph:String,ticks:Int,owners:[Int],peakTiles:Int,maxPoseResidual:Double
        let sampleCount,sourceInstances,originalInlineCalls,candidateInlineCalls,exactWords:Int
        let originalQueueRebuilds,candidateQueueRebuilds,staleChecks,appearanceChecks,reopenChecks:Int
        let sourceAppearanceFixtureOnly:Bool,actualGPU:Bool,actualDisplay:Bool
        let samples:[Sample]
    }
    static func require(_ yes:Bool,_ what:String){if !yes{fatalError(what)}}
    static func need<T>(_ value:T?,_ label:String)->T{guard let x=value else{fatalError(label)};return x}
    static func words(_ rows:[CitySkylineInstance])->[UInt32]{rows.flatMap{[$0.scale.x.bitPattern,$0.scale.y.bitPattern,$0.scale.z.bitPattern,$0.scale.w.bitPattern,$0.center.x.bitPattern,$0.center.y.bitPattern,$0.center.z.bitPattern,$0.center.w.bitPattern]}}
    static func f4(_ rows:[SIMD4<Float>])->[UInt32]{rows.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}}
    // Current packet fingerprint covers every scene layer's actual visible
    // ordered source words before/after CPU packing; not a GPU/readback hash.
    static func fingerprint(_ p:CityAsterionScenePacket)throws->String {
        let f=p.source,pop=need(f.population,"population"),v=f.camera.view
        var a=[UInt64]();a.reserveCapacity(8192)
        func i(_ v:Int){a.append(UInt64(bitPattern:Int64(v)))}
        func d(_ v:Double){a.append(v.bitPattern)}
        func u(_ v:[UInt32]){i(v.count);a.append(contentsOf:v.map(UInt64.init))}
        func floats(_ v:[SIMD4<Float>]){u(f4(v))}
        func ints(_ v:[Int]){i(v.count);v.forEach(i)}
        i(f.tick);i(f.palette.owner);i(p.input.width);i(p.input.height);d(p.input.reach)
        for q in v.glClip{d(q.x);d(q.y);d(q.z);d(q.w)}
        for q in v.planes{q.forEach(d)}
        floats(f.materialWords);floats(p.material.vectors);floats(p.clip);floats(p.skyline.uniforms);floats(p.street.words)
        for b in f.terrain{i(b.index);i(b.rows.count);for r in b.rows{i(r.patch);i(r.owner);a.append(UInt64(r.worldXWord));a.append(UInt64(r.worldZWord));i(r.districtFinish ? 1:0)}}
        for b in p.terrain.batches{i(b.bin);i(b.origins.count);for o in b.origins{u([o.x.bitPattern,o.y.bitPattern])};ints([b.vertexOffset,b.indexOffset,b.indexCount,b.vertexCount])}
        for rows in [pop.facades.rows,p.facadeRows]{i(rows.count);for r in rows{i(r.mesh.id);i(r.start);i(r.count);i(r.inner ? 1:0);d(r.offsetX);d(r.offsetZ);d(r.clipZ);i(r.runs.count);for r in r.runs{ints([r.lowerBound,r.upperBound])}}}
        ints(pop.skyline.map(\.serial));u(words(pop.skyline))
        ints(pop.palms.batch.siteIDs);for m in pop.palms.batch.models{u(m.elements.map(\.bitPattern))}
        ints(pop.traffic.sedanIDs);ints(pop.traffic.truckIDs);floats(pop.traffic.sedan);floats(pop.traffic.truck)
        if let park=pop.parked{ints(park.selection.hiddenIDs);for b in park.selection.batches{ints(b.ids);floats(b.columns)}}
        if let dec=pop.decoration{for r in dec.rail{ints([r.line,r.direction,r.train,r.carriage]);u(r.matrix.map(\.bitPattern));u([r.color.x.bitPattern,r.color.y.bitPattern,r.color.z.bitPattern])};if let k=dec.railKey{d(k)};for r in dec.relic{i(r.id);floats([r.c0,r.c1,r.c2,r.c3])};u(dec.glow.ids.map(UInt32.init));floats(dec.matrices)}
        if let air=f.biomeAir{u(air.words.map(\.bitPattern))}
        if let look=f.look{a.append(look.generation);i(look.prepared.descriptor.vehicleID);u([look.colors.paint.x.bitPattern,look.colors.paint.y.bitPattern,look.colors.paint.z.bitPattern])}
        return a.withUnsafeBytes{CityArchiveDigest.hex(Data($0))}
    }
    static func main()throws {
        let args=CommandLine.arguments;require(args.count==4,"resource root, original input tape, result JSON")
        let root=URL(fileURLWithPath:args[1],isDirectory:true),result=URL(fileURLWithPath:args[3])
        let bytes=try Data(contentsOf:URL(fileURLWithPath:args[2]));require(CityArchiveDigest.hex(bytes)=="1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293","exact original compact route")
        let journey=try JSONDecoder().decode(Route.self,from:bytes)
        require(journey.sourceRevision==CityTileGrid.sourceRevision&&journey.sourceTree==CityTileGrid.sourceTree&&journey.rows.count==11262,"exact source tape")
        let domain=CityExpandedWorldDomain.extended41
        let physical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),domain:domain,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true))
        let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot)
        require(domain.available&&archive.tileIDs==domain.tileIDs&&archive.tileIDs.count==41,"real selected exact scope41 archive")
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings"))
        let facades=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:root.appendingPathComponent("CityAsterionFacadePrior"),asterionRoot:root.appendingPathComponent("CityAsterionFacades"))
        let skyline=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline"))
        let composedRoot=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true),composed=try CityComposedVisualResources.load(root:composedRoot),legacy=try CityPracticeResourceBundle.load(root:composedRoot.appendingPathComponent("CityPracticeAssets"))
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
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
        let old=CitySkylineSelector(resource:skyline),fixed=CitySkylineFixedSelector(resource:skyline),scratch=CitySkylineInlineWords()
        var samples=[Sample](),maxResidual=0.0,owners=[189],window=s.readout.physicsTileIDs,peak=window.count
        var instances=0,originalCalls=0,candidateCalls=0,exactWords=0,staleChecks=0,appearanceChecks=0,reopenChecks=0
        var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:h),steer=0.0
        let point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual gas/brake")
        touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
        func exact(_ a:[CitySkylineInstance],_ b:[CitySkylineInstance]){require(a.map(\.serial)==b.map(\.serial)&&words(a)==words(b),"actual exact ordered skyline rows")}
        func pack(_ rows:[CitySkylineInstance],_ scratch:CitySkylineInlineWords)throws->Int {
            var calls=0
            for start in stride(from:0,to:rows.count,by:128){let end=min(start+128,rows.count),base=rows[start..<end].flatMap{[$0.scale,$0.center]}
                try scratch.withBatch(rows,start..<end){raw in
                    require(raw.count==(end-start)*32&&raw.count<=4096,"exact inline ABI prefix")
                    require(base.withUnsafeBytes{Data($0)}==Data(raw),"byte-exact candidate inline words")
                    calls+=1
                }
            }
            return calls
        }
        var previous:CityAsterionSourceFrame?
        for t in 0...journey.rows.count {
            if t>0 {
                let c=journey.rows[t-1].command
                require([0.0,0.4].contains(c.throttle)&&[0.0,0.4].contains(c.brake)&&[-1.0,0.0,1.0].contains(c.steer)&&c.handbrake==0 && !c.nitro,"original bounded inputs")
                touch.move(900,point:.init(x:100,y:c.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:c.brake==0 ? 40:64),over:.brake)
                if steer != c.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if c.steer != 0{require(touch.begin(902,control:c.steer<0 ? .left:.right,point:point),"actual steering")};steer=c.steer}
            }
            let step=need(s.advance(at:800+Double(t)*dt,run:run),"actual physical callback"),q=step.readout.snapshot,p=q.pose,b=p.body,ref=t==0 ? journey.initial:journey.rows[t-1].expected
            require(step.committed==(t==0 ? 0:1)&&step.discarded==0&&step.readout.phase == .running,"exact original route tick")
            require(p.gear==ref.gear&&b.airborne==ref.airborne&&q.wallHistory.gameHits==ref.wall&&q.streetHistory.total==ref.street&&q.trafficHistory?.destroyed==ref.traffic,"original discrete physics")
            let values=[b.x,b.z,b.altitude,b.mx,b.mz,b.v,b.azimuth,p.yawRate];require(values.count==ref.pose.count,"original pose width")
            for (a,e) in zip(values,ref.pose){let r=abs(a-e);require(r.isFinite&&r<=1e-5,"exact original pose residual");maxResidual=max(maxResidual,r)}
            let id=try CityTileGrid.owner(b.x,b.z),ids=step.readout.physicsTileIDs,changed=owners.last != id,swapped=window != ids
            require(ids.count<=4&&ids.contains(id)&&s.physicalOwnerForHost==owner && !s.presentationAvailable,"bounded physical owner")
            peak=max(peak,ids.count);if changed{owners.append(id)};window=ids
            if t==0||changed||swapped||t%60==0||t==journey.rows.count {
                if let p=previous {let rejected=try s.withAsterionScene(p){_,_,_,_ -> Bool in fatalError("stale source invoked")};require(!s.acceptsAsterionSource(p)&&rejected==nil,"stale next callback refused");staleChecks+=1}
                let frame=need(try s.prepareAsterionSource(run:run,width:986,height:455),"actual current source packet")
                let sample=need(try s.withAsterionScene(frame){p,_,_,current -> Sample in
                    require(current()&&p.source.camera.pose.physicalOwner==owner&&p.source.sourceReadout.snapshot==q,"actual same scene source")
                    require(p.source.look.map{appearance.accepts($0)}==true,"actual logical look source current")
                    let before=try fingerprint(p),v=p.source.camera.view,query=CitySkylineQuery(eye:v.eye,planes:v.planes,reach:p.input.reach,horizon:CitySkylineQuery.sourceHorizon)
                    let actual=need(p.source.population,"population").skyline,a=try old.select(query),b=try fixed.select(query)
                    exact(actual,a);exact(actual,b);require(old.queueRebuilds==fixed.queueRebuilds,"same original queue rebuilds")
                    let c=try pack(actual,scratch);require(c==(actual.count+127)/128,"same exact inline draw batches")
                    originalCalls+=(actual.count+127)/128;candidateCalls+=c;instances+=actual.count;exactWords+=actual.count*8
                    let after=try fingerprint(p);require(before==after&&current(),"no source geometry/material/order mutation")
                    return .init(tick:t,owner:id,eye:[v.eye.x.bitPattern,v.eye.y.bitPattern,v.eye.z.bitPattern],planes:v.planes.flatMap{$0.map(\.bitPattern)},reach:query.reach.bitPattern,horizon:query.horizon.bitPattern,serials:actual.map(\.serial),instanceWords:words(actual),uniformWords:f4(p.skyline.uniforms),packetSHA:before)
                },"actual accepted current source")
                require(try s.withAsterionScene(frame){_,_,_,_ -> Bool in fatalError("duplicate source invoked")}==nil,"duplicate source refused");staleChecks+=1
                samples.append(sample);previous=frame
            }else{require(try s.observeSelectedOrbitalHost(run:run,width:986,height:455),"same observed interval")}
            if t%2400==0{print("SKYLINE_SOURCE_PROGRESS tick=\(t) samples=\(samples.count)")}
        }
        require(owners==[189,188,170,169,168,167,149,148]&&s.pause(run:run)&&h.currentLease()==nil,"all original owners and actual pause")
        let past=need(previous,"last actual source");require(!s.acceptsAsterionSource(past),"paused stale camera")
        try s.retire();require(s.readout.physicsHeightBytes==0,"physical source retired")
        // Actual existing Stage rejects stale appearance generations and
        // reopen/foreign source before helper invocation. CPU-only asset
        // fixture enables genuine selection-owner semantics, not GPU mesh.
        let (test,run2,h2)=try open();require(test.physicalOwnerForHost != owner && !test.acceptsAsterionSource(past),"foreign/reopened source refused");reopenChecks+=1
        require(need(test.advance(at:1000,run:run2),"test actual initial interval").committed==0,"test baseline")
        let initial=need(try test.prepareAsterionSource(run:run2,width:986,height:455),"actual initial look source")
        let look=need(initial.look,"initial look");require(appearance.accepts(look)&&test.acceptsAsterionSource(initial),"initial look admitted")
        let paint=try factory.custom(0xa14aff),ticket=try appearance.request(descriptor,store:store,finish:paint)
        _=need(try appearance.commit(need(try appearance.prepare(ticket,projectedPixels:512),"prepare actual logical look")),"publish changed logical look")
        let staleLook=try test.withAsterionScene(initial){_,_,_,_ -> Bool in fatalError("stale appearance called")}
        require(!appearance.accepts(look) && !test.acceptsAsterionSource(initial)&&staleLook==nil,"stale appearance denied actual Stage");appearanceChecks+=1
        let back=try appearance.request(descriptor,store:store,finish:factory)
        _=need(try appearance.commit(need(try appearance.prepare(back,projectedPixels:512),"prepare original look again")),"publish A again")
        require(!appearance.accepts(look) && !test.acceptsAsterionSource(initial),"appearance A-B-A stale rejected");appearanceChecks+=1
        require(need(test.advance(at:1000+dt,run:run2),"new actual callback").committed==1,"first actual test tick")
        let fresh=need(try test.prepareAsterionSource(run:run2,width:986,height:455),"new actual current source")
        require(test.acceptsAsterionSource(fresh)&&fresh.look?.generation==2,"new appearance admitted")
        require(need(try test.withAsterionScene(fresh){packet,_,_,current in require(current(),"current new look");_=try pack(need(packet.source.population,"population").skyline,scratch);return true},"actual accepted new look"),"new look pack")
        appearanceChecks+=1
        require(need(test.advance(at:1000+2*dt,run:run2),"resize callback").committed==1,"actual second test tick")
        let resized=need(try test.prepareAsterionSource(run:run2,width:980,height:455),"actual resized camera")
        require(!test.acceptsAsterionSource(fresh)&&test.acceptsAsterionSource(resized),"old dimensions/camera stale")
        require(need(try test.withAsterionScene(resized){packet,_,_,current in require(current()&&packet.input.width==980,"new current resized packet");_=try pack(need(packet.source.population,"population").skyline,scratch);return true},"actual resized packet accepted"),"new camera pack");staleChecks+=1
        require(test.pause(run:run2)&&h2.currentLease()==nil,"actual pause of reopened session");try test.retire()
        let (third,run3,_)=try open();require(third.physicalOwnerForHost != test.physicalOwnerForHost && !third.acceptsAsterionSource(resized),"foreign former renderer source refused")
        require(need(third.advance(at:1200,run:run3),"new third callback").committed==0,"third baseline")
        let newer=need(try third.prepareAsterionSource(run:run3,width:986,height:455),"fresh reopened source")
        require(need(try third.withAsterionScene(newer){packet,_,_,current in require(current(),"fresh current source");_=try pack(need(packet.source.population,"population").skyline,scratch);return true},"actual new reopened packet"),"reopen pack")
        require(third.pause(run:run3),"third pause");try third.retire();reopenChecks+=1
        // Exact actual source catalogue rows for batch-boundary and shrinking
        // checks (not a claim that every row is visible in a source camera).
        let all=skyline.sources.map(\.instance)
        for n in [1,127,128,129,255,256,713,1]{let rows=Array(all.prefix(n));require(try pack(rows,scratch)==(n+127)/128,"batch boundaries and shrinking prefix")}
        for range in [0..<0,0..<129,712..<714]{do{_=try scratch.withBatch(all,range){_ -> Bool in fatalError("invalid batch emitted")};fatalError("invalid batch admitted")}catch CitySkylineError.invalidQuery{staleChecks+=1}}
        let invalid=CitySkylineQuery(eye:.init(.nan,0,0),planes:[],reach:CitySkylineQuery.sourceReach,horizon:CitySkylineQuery.sourceHorizon)
        let beforeOld=old.queueRebuilds,beforeNew=fixed.queueRebuilds
        do{_=try old.select(invalid);fatalError("invalid original query admitted")}catch CitySkylineError.invalidQuery{}
        do{_=try fixed.select(invalid);fatalError("invalid candidate query admitted")}catch CitySkylineError.invalidQuery{}
        require(old.queueRebuilds==beforeOld&&fixed.queueRebuilds==beforeNew,"invalid input cannot mutate queue")
        require(originalCalls==candidateCalls&&samples.count>180&&exactWords==instances*8,"complete exact source rows and bytes")
        let receipt=Receipt(source:CityArchiveDigest.hex(bytes),graph:"cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22",ticks:journey.rows.count,owners:owners,peakTiles:peak,maxPoseResidual:maxResidual,sampleCount:samples.count,sourceInstances:instances,originalInlineCalls:originalCalls,candidateInlineCalls:candidateCalls,exactWords:exactWords,originalQueueRebuilds:old.queueRebuilds,candidateQueueRebuilds:fixed.queueRebuilds,staleChecks:staleChecks,appearanceChecks:appearanceChecks,reopenChecks:reopenChecks,sourceAppearanceFixtureOnly:true,actualGPU:false,actualDisplay:false,samples:samples)
        let enc=JSONEncoder();enc.outputFormatting=[.sortedKeys];try enc.encode(receipt).write(to:result,options:.atomic)
        print("SKYLINE_SOURCE_PASS ticks=\(receipt.ticks) samples=\(samples.count) instances=\(instances) exactFloatWords=\(exactWords) inlineDraws=\(originalCalls) queueRebuilds=\(old.queueRebuilds) residual=\(maxResidual) stale=\(staleChecks) appearance=\(appearanceChecks) reopen=\(reopenChecks) actualGPU=false")
    }
}
