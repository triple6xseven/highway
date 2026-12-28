import Foundation

/// Test-only differential atop the actual existing session and cache owners.
/// No production solver, simulation restore, stage activation or mesh owner.
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ why:String)throws {if !yes{throw Failure(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T {guard let value else{throw Failure("missing "+why)};return value}
private struct Source:Decodable {let streetHits:Int;let trafficDestroyed,trafficScored:Int?}
private struct Step:Decodable {let ticks:Int,pose:CityMotionPose,source:Source,wallHistory:CityWallHistory}
private struct Row:Decodable {let command:PassAssistCommand,expected:Step;let streetIDs,wallIDs:[Int]?}
private struct Blocked:Decodable {let tick:Int,command:PassAssistCommand,reason:String,site:Int?}
private struct Trace:Decodable {let name:String,start:CitySessionStart,initial:Step,rows:[Row],blocked:Blocked?}
private struct Traffic:Decodable {let tick,destroyed,trafficArray:Int}
private struct Oracle:Decodable {let sourceRevision,sourceTree:String,traces:[Trace],trafficBoundary:Traffic?}
private struct ViewOracle:Decodable {
    struct Crossing:Decodable,Equatable {let name:String,tick,from,to:Int}
    struct Contact:Decodable,Equatable {let name,kind:String;let tick,bodyTile,id,obstacleTile:Int;let x,z:Double}
    struct Ray:Decodable {let midpointTile:Int,nearby:[Int],allowed:Double}
    struct Sample:Decodable {let tick,width,height,bodyTile,floorTile:Int;let permitted:Bool;let bearing,base,fov,boom,squeezed,terrainHeight:Double;let eye,target,clip:[Double],calls:[Ray]}
    struct Track:Decodable {let name:String,rows:[Sample]}
    let pin,tree,archiveSHA:String,traces:[Track],crossings:[Crossing],contacts:[Contact],total,nativeCameraCandidates,missingCamera:Int
}
@main enum WestSeamQualification {
    @MainActor static func main()throws {
        let a=CommandLine.arguments
        try require(a.count==10,"west archive, original west source tape, exact source view, legacy fixture, exact placement, Palm catalog, package root, exact terrain, legacy source tape")
        func bytes(_ i:Int)throws->Data {try Data(contentsOf:URL(fileURLWithPath:a[i]))}
        let westData=try bytes(1),legacyData=try bytes(4),archive=try CityTileArchive(data:westData,scope:.qualifiedWest),legacy=try CityTileArchive(data:legacyData)
        let oracle=try JSONDecoder().decode(Oracle.self,from:bytes(2)),views=try JSONDecoder().decode(ViewOracle.self,from:bytes(3)),oldSource=try JSONDecoder().decode(Oracle.self,from:bytes(9))
        try require(oracle.sourceRevision==CityTileGrid.sourceRevision && oracle.sourceTree==CityTileGrid.sourceTree && views.pin==oracle.sourceRevision && views.tree==oracle.sourceTree &&
                    views.archiveSHA==CityArchiveDigest.hex(westData) && oracle.trafficBoundary?.tick==285 && oracle.trafficBoundary?.destroyed==1 && oracle.trafficBoundary?.trafficArray==0,
                    "actual source identity and excluded traffic witness")
        let east=CityTileGrid.scopeIDs,west=[169,170,187,188],westOnly=[169,187],ref=PassReferenceTrig.node24LinuxX64
        func open(_ trace:Trace,_ ids:[Int])throws->CityVehicleSession {
            try CityVehicleSession(archive:archive,start:trace.start,tiles:ids,referenceTrig:ref,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps)
        }
        func owner(_ snapshot:CitySessionSnapshot)throws->Int {try CityTileGrid.owner(snapshot.pose.body.x,snapshot.pose.body.z)}
        func truth(_ s:CityVehicleSession,_ expected:CitySessionSnapshot,_ why:String)throws {
            try require(s.snapshot==expected  &&  s.wheelHistory(lease:s.lease)==expected.patch  &&  s.streetHistory(lease:s.lease)==expected.streetHistory,why)
        }
        func near(_ a:Double,_ b:Double,_ tolerance:Double,_ why:String)throws {try require(a.isFinite && b.isFinite && abs(a-b)<=tolerance,why+" \(a) vs \(b)")}
        var ticks=0,allCrossings=[ViewOracle.Crossing](),allContacts=[ViewOracle.Contact](),westContactIDs=[Int](),westMiss=0,eastMiss=0,earlyAdmits=0
        var cameraAccepted=0,cameraMissing=0,cameraComparisons=0,cacheRefusals=0,physicalMissingVisual=0,coldQueries=0,warmQueries=0,staleVisual=0,missingVisualContacts=0
        var maxViewError=0.0,withActiveStreetCamera=0
        for trace in oracle.traces where trace.rows.count>1 {
            let startsWest=trace.start == .westNorthTower  ||  trace.start == .westSouthTower,initial=startsWest ? west:east
            // Separate actual instances are ONLY a differential comparison.
            // Every lane runs the SAME unchanged raw owner and code. Neither
            // presentation cache receives mutable session/step authority.
            let warm=try open(trace,initial),cold=try open(trace,initial),missing=try open(trace,initial),retry=try open(trace,initial)
            let warmCache=try CityTileCache(archive:archive,capacity:4),warmLease=warmCache.begin()
            var warmWindow=try need(warmCache.admit(initial,lease:warmLease),"warm data-only presentation window")
            let coldCache=try CityTileCache(archive:archive,capacity:4)
            let absent=try CityTileCache(archive:legacy,capacity:4),absentLease=absent.begin()
            let legacyWindow=try need(absent.admit(east,lease:absentLease),"legacy-only presentation window")
            let fixedCamera=try CityChaseWorld.openForHost(archive:legacy,cache:absent,window:legacyWindow,digest:CityArchiveDigest.hex)
            let poseBinding=try CityVehiclePoseBinding(session:missing,lease:missing.lease)
            let chase=try CityChaseCamera(binding:poseBinding,world:fixedCamera)
            let samples=try need(views.traces.first{$0.name==trace.name},"original source view trace").rows
            let byTick=Dictionary(grouping:samples,by:{$0.tick})
            var priorTile=try owner(warm.snapshot),outboundRetry=false,returnEvicted=false,returnRetry=false,coldWindow:CityTileWindow?
            func sourceView(_ receipt:CitySessionSnapshot)throws {
                // The exact scoped existing Chase camera may be inspected as
                // math only. The physical lane is X19; never pass its receipt
                // to the old four-tile stage or claim a rendered hit.
                for source in byTick[receipt.ticks] ?? [] {
                    let before=missing.snapshot
                    try require(source.bodyTile == owner(before),"source committed body tile before display cut")
                    var sampleCalls=0
                    do {
                        let actual=try need(chase.sample(displaySeconds:0,resetView:true,width:source.width,height:source.height){dt,reset in
                            sampleCalls+=1;return try poseBinding.sample(missing.snapshot,lease:missing.lease,displaySeconds:dt,resetView:reset)
                        },"actual fixed-scope Chase sample")
                        try require(source.permitted  &&  sampleCalls==1  &&  actual.pose.snapshot==receipt,"actual original camera admission, not source pose injection")
                        let v=actual.view,p=actual.pose
                        let got=[p.sceneBearing,p.verticalBase,v.fov,actual.boom,actual.squeezed,actual.terrainHeight,v.eye.x,v.eye.y,v.eye.z,v.target.x,v.target.y,v.target.z]+v.clip.flatMap{[$0.x,$0.y,$0.z,$0.w]}
                        let want=[source.bearing,source.base,source.fov,source.boom,source.squeezed,source.terrainHeight]+source.eye+source.target+source.clip
                        try require(got.count==want.count,"actual source view dimensions")
                        for (x,y) in zip(got,want){try near(x,y,2e-8,"source Chase view \(trace.name)/\(source.tick)");maxViewError=max(maxViewError,abs(x-y));cameraComparisons+=1}
                        let rays=[actual.first]+(actual.second.map{[$0]} ?? [])
                        try require(rays.count==source.calls.count,"original number of camera clearance rays")
                        for (r,w) in zip(rays,source.calls){try near(r.allowed,w.allowed,2e-8,"source boom clearance");try require(r.midpointTile==w.midpointTile && r.nearby==w.nearby,"source ordered camera static membership")}
                        try require(try chase.withAccepted(actual){$0.pose.snapshot==before}==true,"actual current immutable camera generation")
                        cameraAccepted+=1;if !before.streetHistory.active.isEmpty{withActiveStreetCamera+=1}
                    }catch CityChaseError.unavailableTile {
                        try require(!source.permitted && sampleCalls==1,"camera missed only actual original unavailable ray/floor tile")
                        cameraMissing+=1
                        // Missing presentation does not pause or advance the
                        // physical owner. A new accepted future cut is needed.
                    }
                    try truth(missing,before,"camera acceptance/refusal mutated actual native state")
                }
            }
            func cacheProbes(_ committed:CitySessionSnapshot)throws {
                let tile=try owner(committed),b=committed.pose.body
                if let prior=coldWindow {try require(!coldCache.accepts(prior),"evicted visual snapshot resurrected");staleVisual+=1;coldWindow=nil}
                // Cold visual reads from fresh actual immutable archive on
                // every sampled boundary; retire immediately. Zero residency
                // while physical ticks continue, no warm reuse or GPU claim.
                if byTick[committed.ticks] != nil  ||  !committed.streetEffects.isEmpty {
                    let cLease=coldCache.begin(),window=try need(coldCache.admit(warmWindow.tileIDs,lease:cLease),"cold data-only visual window")
                    try require(coldCache.metrics.decoded==4 && coldCache.metrics.reused==0 && coldCache.accepts(window),"actually cold presentation cache decode")
                    let hot=try warmWindow.baseHeight(x:b.x,z:b.z),fresh=try window.baseHeight(x:b.x,z:b.z)
                    try require(hot==fresh && warmWindow.streetCandidateIDs(x:b.x,z:b.z)==window.streetCandidateIDs(x:b.x,z:b.z),"same actual cold/warm source height and ordered street IDs")
                    coldQueries+=1;warmQueries+=1
                    // The new west visual data is NOT qualified by the current
                    // camera/renderer. Its actual pin gate must refuse it.
                    if window.tileIDs.contains(169){
                        do{_=try CityChaseWorld.openForHost(archive:archive,cache:coldCache,window:window,digest:CityArchiveDigest.hex);throw Failure("unqualified west camera world admitted")}
                        catch CityChaseError.invalidWorld{cacheRefusals+=1}
                    }
                    try require(coldCache.retire(cLease) && coldCache.residentHeightBytes==0  &&  !coldCache.accepts(window),"cold visual cache fully retired")
                    coldWindow=window // stale receipt retained only as test evidence
                }
                if !east.contains(tile){
                    do{_=try legacyWindow.baseHeight(x:b.x,z:b.z);throw Failure("current four-tile visual window supplied missing west height")}
                    catch CityTileError.unavailableTile{physicalMissingVisual+=1}
                    if !committed.streetEffects.isEmpty{missingVisualContacts+=committed.streetEffects.count}
                }
                try truth(warm,committed,"warm visual queries mutated physics")
                try truth(cold,committed,"cold visual queries mutated physics")
                try truth(missing,committed,"missing visual queries mutated physics")
                try sourceView(committed)
            }
            try cacheProbes(warm.snapshot)
            for row in trace.rows {
                let old=warm.snapshot,b=old.pose.body,label=trace.name+"/\(old.ticks+1)"
                try truth(cold,old,label+" cold lane prior physical state" );try truth(missing,old,label+" missing lane prior physical state");try truth(retry,old,label+" delayed physical lane prior")
                let wanted=b.x < -105 ? west : b.x > -95 ? east:warm.tileIDs
                for s in [warm,cold,missing] where s.tileIDs != wanted {
                    _=try need(s.admit(wanted,lease:s.lease),"physical neighbor admitted before crossing")
                    try truth(s,old,label+" physical admission mutated state")
                }
                if warmWindow.tileIDs != wanted {
                    let previous=warmWindow;warmWindow=try need(warmCache.admit(wanted,lease:warmLease),"warm visual independent replacement")
                    try require(!warmCache.accepts(previous) && warmCache.accepts(warmWindow),"old visual lease revision invalidated")
                }
                // First real outbound boundary deliberately misses the west
                // neighbor. Then deliberately evict the OLD east neighbors
                // during actual reverse travel in west to force the same
                // transactional miss in the opposite direction.
                if !startsWest  &&  outboundRetry  &&  !returnEvicted  &&  b.x < -120  &&  b.mx>0 {
                    _=try need(retry.admit(westOnly,lease:retry.lease),"deliberate reverse missing east neighbor")
                    try truth(retry,old,label+" reverse physical eviction mutated state");returnEvicted=true
                }
                if wanted==east  &&  retry.tileIDs != east  &&  (!returnEvicted  ||  returnRetry) {
                    _=try need(retry.admit(east,lease:retry.lease),"planned physical return to original window")
                }
                let committed=try warm.step(row.command,lease:warm.lease)
                let c=try cold.step(row.command,lease:cold.lease),m=try missing.step(row.command,lease:missing.lease)
                try require(c==committed && m==committed,label+" full actual physical snapshot differs with presentation residency")
                let delayed:CitySessionSnapshot
                do{delayed=try retry.step(row.command,lease:retry.lease)}catch CityTileError.unavailableTile {
                    try truth(retry,old,label+" missing physical neighbor partially committed pose/clock/patch/street")
                    // The identical raw tick must refuse twice, then succeed
                    // once without a visual cache supplied or source state.
                    do{_=try retry.step(row.command,lease:retry.lease);throw Failure(label+" missing physical tile retried without admission")}
                    catch CityTileError.unavailableTile{}
                    try truth(retry,old,label+" repeated missing neighbor mutated exact owner")
                    if returnEvicted  &&  !returnRetry {eastMiss+=1;returnRetry=true}else{try require(!outboundRetry  &&  !startsWest,label+" unexpected outbound miss");westMiss+=1;outboundRetry=true}
                    _=try need(retry.admit(wanted,lease:retry.lease),"same actual physical neighbor re-admitted")
                    try truth(retry,old,label+" actual re-admit changed native state")
                    delayed=try retry.step(row.command,lease:retry.lease)
                }
                try require(delayed==committed,label+" complete same raw physical retry differs")
                try truth(retry,committed,label+" retry owner real patch/street ledger")
                let expected=row.expected,p=committed.pose,q=expected.pose
                try require(committed.ticks==expected.ticks && p.time==q.time && p.reverse==q.reverse && p.body.roadPulse==q.body.roadPulse && committed.wallHistory==expected.wallHistory &&
                            committed.streetHistory.total==expected.source.streetHits && committed.streetEffects.map(\.id)==row.streetIDs &&
                            (committed.wallStrike.map{[$0.serial]} ?? [])==row.wallIDs && expected.source.trafficDestroyed==0 && expected.source.trafficScored==0,label+" actual source discrete physical receipts")
                try near(p.body.x,q.body.x,2e-10,label+" original source x");try near(p.body.z,q.body.z,2e-10,label+" original source z");try near(p.body.altitude,q.body.altitude,2e-10,label+" original source altitude");try near(p.body.v,q.body.v,2e-10,label+" original source speed")
                let tile=try owner(committed)
                if tile != priorTile {
                    try require(wanted.contains(tile) && warm.tileIDs.contains(tile) && cold.tileIDs.contains(tile) && missing.tileIDs.contains(tile),label+" crossed before physical neighbor admission")
                    allCrossings.append(.init(name:trace.name,tick:committed.ticks,from:priorTile,to:tile))
                    if [169,187].contains(tile)  &&  east.contains(priorTile)  ||  east.contains(tile)  &&  [169,187].contains(priorTile){earlyAdmits+=1}
                }
                priorTile=tile
                for hit in committed.streetEffects {
                    let o=try need(archive.streetCollider(hit.id),"actual original source obstacle")
                    let siteTile=try CityTileGrid.owner(o.x,o.z)
                    allContacts.append(.init(name:trace.name,kind:o.kind,tick:committed.ticks,bodyTile:tile,id:hit.id,obstacleTile:siteTile,x:o.x,z:o.z))
                    if [169,187].contains(siteTile){westContactIDs.append(hit.id);try require(!east.contains(tile) && warmWindow.tileIDs.contains(siteTile),label+" actual new-west contact independent from missing visual tile")}
                }
                try cacheProbes(committed);ticks+=1
            }
            if !startsWest {try require(outboundRetry && returnEvicted && returnRetry,trace.name+" lacked actual bilateral missing/retry witness")}
            try chase.retire();try poseBinding.retire()
            for s in [warm,cold,missing,retry]{_=try s.retire(lease:s.lease);try require(s.residentHeightBytes==0,"retire independent physical test owner")}
            try require(warmCache.retire(warmLease) && absent.retire(absentLease) && warmCache.residentHeightBytes==0 && absent.residentHeightBytes==0,"retire isolated visual cache owners")
        }
        try require(ticks==4839 && allCrossings==views.crossings && allContacts==views.contacts && westContactIDs==[6031,6097,9974] && westMiss==3 && eastMiss==3 && earlyAdmits==6 &&
                    physicalMissingVisual>0 && missingVisualContacts==3 && coldQueries>0 && warmQueries==coldQueries && staleVisual>0 && cacheRefusals>0,"exact source seam/contact and independent visual availability coverage")
        try require(cameraAccepted==views.nativeCameraCandidates && cameraMissing==views.missingCamera && cameraAccepted+cameraMissing==views.total && withActiveStreetCamera>0,"exact actual original source view acceptance/refusal coverage")

        // Compile and exercise the exact published OLD stage, not a local
        // fake render predicate. All legitimate legacy assets are identical;
        // replacing ONLY world bytes with X19 must fail the current source
        // pin. The real old stage cannot render a newly hit West prop.
        let terrain=URL(fileURLWithPath:a[8]);func t(_ n:String)throws->Data {try Data(contentsOf:terrain.appendingPathComponent(n))}
        func assets(_ world:Data)throws->CityStageAssets {
            try .init(world:world,placement:bytes(5),palmDescriptor:bytes(6),palmPackageRoot:URL(fileURLWithPath:a[7]),terrainManifest:t("TerrainManifest.json"),terrainVertices:t("TerrainVertices.bin"),terrainIndices:t("TerrainIndices.bin"),terrainVertexShader:t("TerrainVertex.glsl"),terrainFragmentShader:t("TerrainFragment.glsl"))
        }
        func oldStage(_ world:Data,start:CitySessionStart = .orbital)throws->CityPracticeStage {
            try CityPracticeStage.openForHost(assets(world),start:start,trig:ref,streamDigest:{read in var data=Data();try read{data.append($0)};return CityArchiveDigest.hex(data)},digest:CityArchiveDigest.hex)
        }
        let original=try oldStage(legacyData);try require(try original.frame(reducedMotion:true) != nil,"actual unmodified legacy stage positive control")
        try original.retire()
        do{_=try oldStage(westData);throw Failure("actual legacy stage accepted new six-tile archive")}
        catch CityStageError.invalidResource{}
        do{_=try oldStage(legacyData,start:.westNorthTower);throw Failure("actual legacy stage accepted new west start")}
        catch CityTileError.unsupportedSource{}
        let contactTrace=try need(oldSource.traces.first{$0.name=="actual-street-contact"},"actual legacy original street trace"),contact=try need(contactTrace.blocked,"original old source street boundary")
        let limited=try oldStage(legacyData,start:contactTrace.start),run=try limited.resume()
        for row in contactTrace.rows {try require(limited.input(row.command,run:run),"actual old stage raw source input");let r=try need(limited.advance(seconds:TickClock.stepSeconds,run:run),"actual old stage clock");try require(r.committed==1,"actual old stage source last-good tick")}
        let prior=limited.readout.snapshot
        try require(limited.input(contact.command,run:run),"actual original excluded contact input")
        let refused=try need(limited.advance(seconds:TickClock.stepSeconds,run:run),"actual old stage refusal")
        try require(refused.committed==0 && refused.readout.snapshot==prior && refused.readout.phase == .refused(.street(contact.site!)),"actual legacy stage physically refuses street press; no fabricated hit")
        let frozen=try need(limited.frame(reducedMotion:true),"historical frozen scenery only")
        do{_=try limited.sampleVehiclePose(frozen,displaySeconds:0);throw Failure("actual old stage exposed refused street vehicle render")}
        catch CityVehiclePoseError.unsupportedPose{}
        try limited.retire()
        print("CITY_WEST_SEAM_QUALIFICATION_PASS ticks=\(ticks) seams=\(allCrossings.count) bilateralCrossings=\(earlyAdmits) outboundPhysicalRefusals=\(westMiss) inboundPhysicalRefusals=\(eastMiss) actualPropIDs=\(westContactIDs) coldVisualQueries=\(coldQueries) warmVisualQueries=\(warmQueries) staleVisualReceipts=\(staleVisual) missingVisualPhysicalTicks=\(physicalMissingVisual) missingVisualPhysicalContacts=\(missingVisualContacts) unqualifiedWestVisualWorlds=\(cacheRefusals)")
        print("CITY_WEST_SEAM_VIEW_PASS actualSourceViews=\(views.total) exactNativeLegacyCamera=\(cameraAccepted) actualMissingCamera=\(cameraMissing) comparisons=\(cameraComparisons) maxViewAbs=\(maxViewError) cameraMathWithActiveStreet=\(withActiveStreetCamera); no actual scene/car draw, old stage rejects X19 source, west start and refused street vehicle; no Apple/device/traffic claim")
    }
}
