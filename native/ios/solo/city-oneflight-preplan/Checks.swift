import Foundation
@main @MainActor enum PreplanChecks {
    struct Witness:Decodable {
        struct State:Decodable {
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double
        }
        struct Row:Decodable {let command:PassAssistCommand,state:State}
        let owners:[Int],first133:Int,rows:[Row],sourceNoTravel:Bool
    }
    struct Evidence {
        let snapshot:CitySessionSnapshot
        let words:[UInt64]
    }
    static func require(_ yes:Bool,_ what:String){if !yes{fatalError(what)}}
    static func need<T>(_ value:T?,_ label:String)->T{guard let x=value else{fatalError(label)};return x}
    static func ticket(_ result:CityAsterionPreplanResult)->CityAsterionPreplanTicket {
        switch result{case .planned(let t):return t;default:fatalError("exact actual interval needs complete packet")}
    }
    static func fingerprint(_ p:CityAsterionScenePacket,selector:CityX44StreetSelector,mesh:CityStreetMeshPack,parkSort:inout CityAsterionParkedSort)throws->Evidence{
        let f=p.source,c=f.camera,v=c.view,po=c.pose.pose
        var w=[UInt64]();w.reserveCapacity(8192)
        func i(_ a:Int){w.append(UInt64(bitPattern:Int64(a)))}
        func bool(_ a:Bool){i(a ? 1:0)}
        func ints(_ a:[Int]){i(a.count);for t in a{i(t)}}
        func d(_ a:Double){w.append(a.bitPattern)}
        func ds(_ a:[Double]){i(a.count);a.forEach(d)}
        func f32(_ a:Float){w.append(UInt64(a.bitPattern))}
        func fs(_ a:[Float]){i(a.count);a.forEach(f32)}
        func d3(_ a:SIMD3<Double>){ds([a.x,a.y,a.z])}
        func d4(_ a:[SIMD4<Double>]){i(a.count);for q in a{ds([q.x,q.y,q.z,q.w])}}
        func f4(_ a:[SIMD4<Float>]){i(a.count);for q in a{fs([q.x,q.y,q.z,q.w])}}
        func ray(_ a:CityChaseRayReceipt){
            ds([a.ray.x,a.ray.z,a.ray.sn,a.ray.cs,a.ray.y,a.ray.rise,a.ray.length,a.allowed]);i(a.midpointTile);ints(a.nearby);ints(a.limits)
        }
        // Every source-derived numeric field used by the CPU packet; no
        // ephemeral UUID or ObjectIdentifier from independent actual runs.
        w.append(c.presentationIndex);bool(c.resetView);bool(c.pose.didReset);bool(c.pose.didResetForWarp)
        ds([c.displaySeconds,c.boom,c.squeezed,c.terrainHeight,v.fov,v.near,v.far,v.aspect,po.frontSpin,po.rearSpin,po.braking,po.direction,po.sceneBearing,po.verticalBase])
        d3(v.eye);d3(v.target);d4(v.view);d4(v.glProjection);d4(v.glClip)
        for q in v.planes{ds(q)}
        ray(c.first);bool(c.second != nil);if let r=c.second{ray(r)}
        for m in [po.chassis,po.sprung,po.frontLeft,po.frontRight,po.rearLeft,po.rearRight]{ds(m.columns)}
        i(f.palette.owner);fs(f.palette.words);ds(f.palette.masks)
        f4(f.materialWords);f4(p.material.vectors);f4(p.clip);f4(p.street.words);f4(p.skyline.uniforms)
        i(p.input.width);i(p.input.height);d(p.input.reach)
        if let air=f.biomeAir {bool(true);i(air.count);fs(air.words);f4(try CityBiomeAirDrawPacket(sample:air,view:v).words)}else{bool(false)}
        for b in f.terrain{i(b.index);i(b.rows.count);for r in b.rows{i(r.patch);i(r.owner);w.append(UInt64(r.worldXWord));w.append(UInt64(r.worldZWord));bool(r.districtFinish)}}
        for b in p.terrain.batches{i(b.bin);i(b.origins.count);for o in b.origins{f32(o.x);f32(o.y)};ints([b.vertexOffset,b.indexOffset,b.indexCount,b.vertexCount])}
        let pop=need(f.population,"actual population")
        func facades(_ a:[CityHeliosFacadeHostPlan.Row]){
            i(a.count);for r in a{i(r.mesh.id);i(r.start);i(r.count);bool(r.inner);ds([r.offsetX,r.offsetZ,r.clipZ]);i(r.runs.count);for z in r.runs{ints([z.lowerBound,z.upperBound])}}
        }
        facades(pop.facades.rows);facades(p.facadeRows)
        i(pop.skyline.count);for b in pop.skyline{i(b.serial);f4([b.scale,b.center])}
        ints(pop.palms.batch.siteIDs);for m in pop.palms.batch.models{fs(m.elements)}
        ints([pop.palms.visitedTiles,pop.palms.visitedSites,pop.palms.visibleBeforeBudget]);ints(pop.palms.physicalIDs);ints(pop.palms.contextIDs)
        let tr=pop.traffic
        ints(tr.sedanIDs);ints(tr.truckIDs);f4(tr.sedan);f4(tr.truck);i(tr.rows.count)
        for r in tr.rows{
            ints([r.id,r.paint]);bool(r.truck);bool(r.braking)
            switch r.disposition{case .hidden:i(0);case .culled:i(1);case .capped:i(2);case .pose:i(3)}
            bool(r.words != nil);if let a=r.words{i(a.count);w.append(contentsOf:a.map(UInt64.init))}
            bool(r.centerY != nil);if let a=r.centerY{d(a)}
            bool(r.axles != nil);if let a=r.axles{ds(a)}
        }
        let parked=need(pop.parked,"actual parked")
        ints(parked.selection.hiddenIDs)
        for b in parked.selection.batches{ints(b.ids);f4(b.columns)}
        // Same original value-type parked sort invoked only at ACTUAL
        // accepted attempt, deliberately not on any speculative interval.
        let keys=try parkSort.keys(selection:parked.selection,clip:v.glClip)
        for k in keys{i(k.color);d(k.z)}
        let decor=need(pop.decoration,"actual decoration")
        i(decor.rail.count);for r in decor.rail{ints([r.line,r.direction,r.train,r.carriage]);fs(r.matrix);fs([r.color.x,r.color.y,r.color.z])}
        bool(decor.railKey != nil);if let k=decor.railKey{d(k);i(try CityLandmarkRailSort.insertion(z:k,parked:keys))}
        i(decor.relic.count);for r in decor.relic{i(r.id);f4([r.c0,r.c1,r.c2,r.c3])}
        ints(decor.glow.ids.map(Int.init));d3(decor.glow.eye);d(decor.glow.reach)
        for r in decor.order{switch r{case .optics:i(0);case .street:i(1);case .building:i(2);case .air:i(3)}}
        f4(decor.matrices)
        let street=try selector.selectReduced(eye:p.source.camera.view.eye,planes:p.input.planes,snapshot:f.sourceReadout.snapshot,reach:p.input.reach)
        _=try CityStreetSharedPacket(plan:street,uniforms:p.street,mesh:mesh)
        i(street.batches.count);for b in street.batches{ints(b.ids);f4(b.words)}
        ints(street.glowIDs);f4(street.glowWords)
        return .init(snapshot:f.sourceReadout.snapshot,words:w)
    }
    static func main()throws{
        let args=CommandLine.arguments;require(args.count==3,"resource root, original input tape")
        let root=URL(fileURLWithPath:args[1],isDirectory:true)
        let physicalRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true)
        let height=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let bytes=try Data(contentsOf:URL(fileURLWithPath:args[2]))
        require(CityArchiveDigest.hex(bytes)=="99a700d1d134503bc79a11b6d0ce64affddce667418eca03305583f680a1caaf","exact source route")
        let ref=try JSONDecoder().decode(Witness.self,from:bytes)
        require(ref.rows.count==10134 && ref.sourceNoTravel && ref.owners==[189,188,170,169,151,133,115],"exact original route")
        let selected=CityExpandedWorldDomain.extended41
        let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:selected,heightRoot:height)
        let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:height)
        require(selected.available && archive.tileIDs.count==41,"actual selected scope41 archive")
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings"))
        let facades=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:root.appendingPathComponent("CityAsterionFacadePrior"),asterionRoot:root.appendingPathComponent("CityAsterionFacades"))
        let skyline=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline"))
        let composedRoot=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true)
        let composed=try CityComposedVisualResources.load(root:composedRoot)
        let legacy=try CityPracticeResourceBundle.load(root:composedRoot.appendingPathComponent("CityPracticeAssets"))
        let placements=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements"))
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")))
        let glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),archive:archive)
        let parked=try CityParkedTrafficArchive(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin")),registry:try CityTrafficRegistry(data:physical.registry))
        let decor=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        let population=CityAsterionPopulationAssets(facades:facades,skyline:skyline,palms:palms,parked:parked,decoration:decor)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        @MainActor func open(_ pop:CityAsterionPopulationAssets?)throws->(CityHeliosProductSession,CityStageRun,NativeArrowSurfaceHandlers<CityStageRun>){
            let s=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:selected,streamDigest:stream,digest:digest)
            let h=need(s.handlers(),"actual controls");require(s.confirmAttachment(true),"actual attachment");s.setFocused(true);s.certifyLayout(true)
            let r=try s.resume()
            require(try s.openAsterionSource(run:r,terrain:composed.terrain,obstacles:obstacles,population:pop),"actual Stage source")
            return (s,r,h)
        }
        var baseline=[Int:Evidence](),wordCount=0,maxResidual=0.0
        var staleRailDifference=0,railWitnesses=0,coldRailDifference=0,firstDroppedRail:Int?,firstSelectedRail:Int?
        var savedRail:([CityHeliosRailInstance],[SIMD4<Double>])?
        let point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        var foreignTicket:CityAsterionPreplanTicket?
        for candidate in [false,true]{
            let (s,run,h)=try open(population)
            let owner=s.physicalOwnerForHost,selector=try CityX44StreetSelector(pack:placements,mesh:composed.street)
            var parkSort=try CityAsterionParkedSort(archive:parked),naiveRail=try CityLandmarkRailSort(landmarks)
            var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:h),steer=0.0
            require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual gas/brake")
            touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
            var selectedCount=0,drops=0,chosen=0,observedCount=0,checks=0,old:CityAsterionPreplanTicket?
            var prepareMS=0.0,selectMS=0.0,baselineMS=0.0,baselineSourceMS=0.0,candidateRejoinMS=0.0
            @MainActor func frame(_ tick:Int,preselected:CityAsterionSourceFrame?=nil)throws{
                let start=DispatchTime.now().uptimeNanoseconds
                let f:CityAsterionSourceFrame
                if let preselected{f=preselected}else{f=need(try s.prepareAsterionSource(run:run,width:986,height:455),"actual source")}
                let evidence=need(try s.withAsterionScene(f){p,_,_,current in
                    let elapsed=Double(DispatchTime.now().uptimeNanoseconds-start)/1e6
                    if candidate{candidateRejoinMS+=elapsed}else{baselineSourceMS+=elapsed}
                    require(current() && p.source.camera.pose.physicalOwner==owner && p.source.sourceReadout.snapshot==s.readout.snapshot,"current exact scene")
                    if let d=p.source.population?.decoration, !d.rail.isEmpty{
                        if candidate {
                            if firstSelectedRail==nil{firstSelectedRail=tick}
                            let bad=try naiveRail.key(rows:d.rail,clip:p.source.camera.view.glClip)
                            if bad?.bitPattern != d.railKey?.bitPattern{staleRailDifference+=1}
                            if let oldRows=savedRail {
                                // Independent cold-start counterexample uses
                                // two actual visible source row sets, not
                                // invented geometry or synthetic GPU frames.
                                var clean=try CityLandmarkRailSort(landmarks)
                                var dirty=clean
                                _=try dirty.key(rows:oldRows.0,clip:oldRows.1)
                                let a=try clean.key(rows:d.rail,clip:p.source.camera.view.glClip)
                                let b=try dirty.key(rows:d.rail,clip:p.source.camera.view.glClip)
                                if a?.bitPattern != b?.bitPattern{coldRailDifference+=1}
                            }
                        }
                    }
                    return try fingerprint(p,selector:selector,mesh:composed.street,parkSort:&parkSort)
                },"actual accepted packet")
                let elapsed=Double(DispatchTime.now().uptimeNanoseconds-start)/1e6
                if candidate {
                    let ref=need(baseline[tick],"same selected frame")
                    require(ref.snapshot==evidence.snapshot && ref.words==evidence.words,"bitwise selected source packet mismatch at \(tick)")
                    wordCount+=evidence.words.count
                }else{baseline[tick]=evidence;baselineMS+=elapsed}
                require(try s.withAsterionScene(f){_,_,_,_ in true}==nil,"duplicate attempt not authorized")
                require(!s.presentationAvailable && f.tick==tick,"CPU packet only")
                selectedCount+=1;checks+=3
            }
            @MainActor func dropPlan(_ t:CityAsterionPreplanTicket,tick:Int,keepUntilNext:Bool)throws {
                let p=need(s.inspectAsterionPreplanHost(t),"exact unpublished draft")
                require(!s.acceptsAsterionSource(p.source),"draft is not current frame")
                require(try s.withAsterionScene(p.source){_,_,_,_ in true}==nil,"no drawable/command attempt by draft")
                require(try s.prepareAsterionSource(run:run,width:986,height:455)==nil,"interval consumed once")
                if let d=p.source.population?.decoration,!d.rail.isEmpty{
                    if firstDroppedRail==nil{firstDroppedRail=tick;savedRail=(d.rail,p.source.camera.view.glClip)}
                    _=try naiveRail.key(rows:d.rail,clip:p.source.camera.view.glClip)
                    railWitnesses+=1
                }
                if keepUntilNext{old=t}
                else{
                    require(s.dropAsterionHost(t)&&s.inspectAsterionPreplanHost(t)==nil && !s.dropAsterionHost(t),"one explicit drop")
                    require(s.selectAsterionHost(t,width:986,height:455)==nil,"dropped selection forbidden")
                }
                drops+=1;checks+=4
            }
            @MainActor func interval(_ tick:Int,selected:Bool,forceDraft:Bool=false)throws {
                if let t=old{
                    require(s.inspectAsterionPreplanHost(t)==nil && s.selectAsterionHost(t,width:986,height:455)==nil && !s.dropAsterionHost(t),"next callback, including no-tick, must revoke")
                    old=nil;checks+=3
                }
                if candidate && tick>0 && (selected || forceDraft || tick%12==1) {
                    let start=DispatchTime.now().uptimeNanoseconds
                    let t=ticket(try s.preplanAsterionHost(run:run,width:986,height:455))
                    prepareMS+=Double(DispatchTime.now().uptimeNanoseconds-start)/1e6
                    if let foreign=foreignTicket {require(!s.dropAsterionHost(foreign) && s.selectAsterionHost(foreign,width:986,height:455)==nil && s.inspectAsterionPreplanHost(t) != nil,"foreign cut cannot clear draft");checks+=3}
                    if selected{
                        let startSelect=DispatchTime.now().uptimeNanoseconds
                        let f=need(s.selectAsterionHost(t,width:986,height:455),"same exact interval selected")
                        selectMS+=Double(DispatchTime.now().uptimeNanoseconds-startSelect)/1e6
                        require(s.inspectAsterionPreplanHost(t)==nil && s.selectAsterionHost(t,width:986,height:455)==nil,"single select")
                        try frame(tick,preselected:f);chosen+=1;checks+=2
                    }else if tick==13{
                        require(s.selectAsterionHost(t,width:985,height:455)==nil && s.inspectAsterionPreplanHost(t)==nil,"changed extent refused");drops+=1;checks+=2
                    }else{try dropPlan(t,tick:tick,keepUntilNext:tick%24==1)}
                }else if selected{try frame(tick)}
                else{
                    require(try s.observeSelectedOrbitalHost(run:run,width:986,height:455),"actual observe")
                    observedCount+=1
                }
            }
            require(need(s.advance(at:1000,run:run),"initial actual callback").committed==0,"actual baseline")
            try interval(0,selected:true)
            for (j,row) in ref.rows.enumerated(){
                let tick=j+1,r=row.command,q=row.state
                require([0.0,0.4].contains(r.throttle)&&[0.0,0.4].contains(r.brake)&&[-1.0,0.0,1.0].contains(r.steer)&&r.handbrake==0 && !r.nitro,"exact input tape")
                touch.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas)
                touch.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
                if steer != r.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if r.steer != 0{require(touch.begin(902,control:r.steer<0 ? .left:.right,point:point),"actual steer")};steer=r.steer}
                let at=1000+Double(tick)*dt
                let step=need(s.advance(at:at,run:run),"actual Stage callback")
                let n=step.readout.snapshot,b=n.pose.body
                require(step.committed==1 && step.discarded==0 && n.ticks==tick && s.physicalOwnerForHost==owner && step.readout.physicsTileIDs.count<=4,"same physical owner/ticks")
                require(try CityTileGrid.owner(b.x,b.z)==q.owner && n.wallHistory.gameHits==q.hits && n.streetHistory.total==q.streetTotal && n.streetHistory.active.map(\.id)==q.streetActive && n.trafficHistory?.destroyed==q.trafficDestroyed && n.closePasses==q.closePasses && n.pose.gear==q.gear && b.airborne==q.airborne,"original discrete")
                for (v,w) in zip([b.x,b.z,b.altitude,b.azimuth,b.mx,b.mz,n.pose.yawRate,n.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){let e=abs(v-w);require(e<=max(2e-12,abs(w)*2e-13),"original route position");maxResidual=max(maxResidual,e)}
                let draw=tick%240==0 || [9707,10134].contains(tick)
                try interval(tick,selected:draw)
                if tick==1{
                    // Same-tick callback still invalidates previous display
                    // identity, but advances display source by exactly zero.
                    let z=need(s.advance(at:at,run:run),"actual zero-due callback")
                    require(z.committed==0 && z.readout.snapshot==step.readout.snapshot,"zero-due source parity")
                    try interval(-1,selected:false)
                }
                if tick%2400==0{print("PREPLAN_PROGRESS candidate=\(candidate) tick=\(tick)");fflush(stdout)}
            }
            // Stale selection after genuinely new Recover and retirement
            // cut. Use actual same-tick callback and store one candidate.
            let zero=need(s.advance(at:1000+Double(ref.rows.count)*dt,run:run),"final zero interval")
            require(zero.committed==0,"same physical tick")
            var final:CityAsterionPreplanTicket?
            // After all paired route frames, both lanes can create one
            // final draft solely for the real Recover/foreign-token cut.
            final=ticket(try s.preplanAsterionHost(run:run,width:986,height:455))
            let before=s.readout.snapshot,rr=try s.recover(run:run)
            require(rr.snapshot.ticks==before.ticks && rr.snapshot.recoveryWarp==before.recoveryWarp.map{$0+1} && rr.snapshot.pose.s==before.pose.s && s.activeRun==nil && h.currentLease()==nil,"actual Recover preserves physical clock/odometer")
            if let t=final{
                require(s.inspectAsterionPreplanHost(t)==nil && s.selectAsterionHost(t,width:986,height:455)==nil && !s.dropAsterionHost(t),"Recover revokes draft")
                if !candidate{foreignTicket=t}
            }
            // No fake first display permit even for selected host source.
            require(!s.presentationAvailable,"host not a product presentation")
            try s.retire();require(s.readout.phase == .retired && s.readout.physicsHeightBytes==0,"actual retirement")
            print("PREPLAN_LANE candidate=\(candidate) ticks=\(before.ticks) selected=\(selectedCount) plannedSelected=\(chosen) dropped=\(drops) observed=\(observedCount) checks=\(checks) hostPrepareMS=\(prepareMS) hostSelectMS=\(selectMS) hostBaselineIncludingFingerprintMS=\(baselineMS) hostBaselineSourceMS=\(baselineSourceMS) hostCandidateRejoinMS=\(candidateRejoinMS)")
        }
        // Separate legitimate actual source with no population. Optional
        // scene packet cannot be built; observe timeline survives.
        let (empty,r,_)=try open(nil)
        require(need(empty.advance(at:8,run:r),"empty source zero").committed==0,"zero")
        switch try empty.preplanAsterionHost(run:r,width:986,height:455){case .observedWithoutPacket:break;default:fatalError("optional packet failure must still observe")}
        switch try empty.preplanAsterionHost(run:r,width:986,height:455){case .unavailableInterval:break;default:fatalError("cannot consume same interval twice")}
        require(need(empty.advance(at:8,run:r),"next actual zero").committed==0 && empty.activeRun==r,"still active after optional packet failure")
        let next=need(try empty.prepareAsterionSource(run:r,width:986,height:455),"valid later source without population");require(next.camera.presentationIndex==1,"one camera sample per callback")
        try empty.retire()
        // Actual focus loss clears a pending draft without GPU receipt.
        let (focus,focusRun,_)=try open(population)
        require(need(focus.advance(at:4,run:focusRun),"focus zero interval").committed==0,"focus source zero")
        let lost=ticket(try focus.preplanAsterionHost(run:focusRun,width:986,height:455))
        focus.setFocused(false)
        require(focus.activeRun==nil && focus.inspectAsterionPreplanHost(lost)==nil && focus.selectAsterionHost(lost,width:986,height:455)==nil,"actual focus cut")
        try focus.retire()
        print("PREPLAN_PASS selectedFrames=\(baseline.count) numericWords=\(wordCount) residual=\(maxResidual) droppedRailWitnesses=\(railWitnesses) firstDroppedRail=\(String(describing:firstDroppedRail)) firstSelectedRail=\(String(describing:firstSelectedRail)) naiveSortMismatch=\(staleRailDifference) coldRailMismatch=\(coldRailDifference) optionalFailureObserved=true physicalDevice=false")
    }
}
