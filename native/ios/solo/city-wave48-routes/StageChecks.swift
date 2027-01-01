import Foundation
@main @MainActor enum Wave48StageChecks {
    enum Failure:Error,CustomStringConvertible {case check(String);var description:String{switch self{case .check(let s):return s}}}
    struct Witness:Decodable {
        struct State:Decodable {
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double,district:String,zone:Int
        }
        struct Row:Decodable {let command:PassAssistCommand,state:State}
        struct Point:Decodable {let x,z,azimuth,s:Double?}
        let sourceRevision,sourceTree,label:String,sourceNoTravel:Bool,spawn:Point,owners:[Int],first:[String:Int],oldRefusal:Int,oldMissing:[Int],target,roadTicks,recoverOwner:Int,trafficTicks:[Int],recovery:Point,recoveryDelta:Double,rows:[Row]
    }
    struct Spec {let label,sha:String,ticks,oldRefusal:Int,oldMissing,owners:[Int],first:[Int:Int],trafficTicks:[Int]}
    static let newIDs:Set<Int>=[137,155,173,191,206,208,209]
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.check(label)};return x}
    static func main()throws {
        let args=CommandLine.arguments
        try require(args.count==3 || args.count==4,"actual root, tape directory, optional route selector")
        let root=URL(fileURLWithPath:args[1],isDirectory:true),tapes=URL(fileURLWithPath:args[2],isDirectory:true)
        let physicalRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),height=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let previous=CityExpandedWorldDomain.extended41,next=CityExpandedWorldDomain.extended48
        try require(CityExpandedWorldDomain.product==previous&&next.available&&CityTileGrid.asterionSceneIDs==next.tileIDs,"explicit wave48 only; shipping scope41 remains")
        let old=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:previous,heightRoot:height),fresh=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:next,heightRoot:height)
        let oldArchive=try CityTileArchive(data:old.terrain,scope:old.scope,heightRoot:old.heightRoot),newArchive=try CityTileArchive(data:fresh.terrain,scope:fresh.scope,heightRoot:fresh.heightRoot)
        try require(oldArchive.tileIDs.count==41&&newArchive.tileIDs.count==48&&Set(newArchive.tileIDs).subtracting(Set(oldArchive.tileIDs))==newIDs&&newArchive.seekReads==48&&newArchive.archiveHeightBytes==0,"exact real domain/seeked archive")
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let composedRoot=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true)
        let legacy=try CityPracticeResourceBundle.load(root:composedRoot.appendingPathComponent("CityPracticeAssets"))
        let composed=try CityComposedVisualResources.load(root:composedRoot)
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings"))
        let facades=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:root.appendingPathComponent("CityAsterionFacadePrior"),asterionRoot:root.appendingPathComponent("CityAsterionFacades"))
        let skyline=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline"))
        let placements=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements"))
        try require(newIDs.sorted().map{placements.districts[$0].count}==[42,44,49,35,42,42,19]&&newIDs.allSatisfy{id in facades.ranges.contains{$0.id==id}},"all seven original visual owner inventories")
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")))
        let glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let palmData=try Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json"))
        let oldPalms=try CityAdvancedPalmCatalogue.load(data:palmData,archive:oldArchive),newPalms=try CityAdvancedPalmCatalogue.load(data:palmData,archive:newArchive)
        try require(oldPalms.physicalIDs.count==21&&newPalms.physicalIDs.count==26&&oldPalms.matchesPhysicalArchive(oldArchive)&&newPalms.matchesPhysicalArchive(newArchive) && !oldPalms.matchesPhysicalArchive(newArchive) && !newPalms.matchesPhysicalArchive(oldArchive),"actual exact physical palm owner identity")
        let reg=try CityTrafficRegistry(data:fresh.registry),parked=try CityParkedTrafficArchive(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin")),registry:reg)
        let decor=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        func population(_ palm:CityAdvancedPalmCatalogue)->CityAsterionPopulationAssets {.init(facades:facades,skyline:skyline,palms:palm,parked:parked,decoration:decor)}
        // Actual game factory remains display-gated. Physical-only proofs below
        // use the actual Orbital constructor without inventing a drawable grant.
        let normal=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:fresh,domain:next,streamDigest:stream,digest:digest)
        try require(normal.gate == .asterionDrawablePreview&&normal.readout.phase == .paused(.initial)&&normal.readout.snapshot.pose.body.x==0&&normal.readout.snapshot.pose.body.z==127&&normal.readout.physicsTileIDs==CityTileGrid.scopeIDs && !normal.presentationAvailable,"actual selected initial Stage")
        let nh=try need(normal.handlers(),"actual initial handlers");try require(normal.confirmAttachment(true),"actual test attachment")
        normal.setFocused(true);normal.certifyLayout(true);let nrun=try normal.beginDrawablePreview()
        let zero=try need(normal.initialDrawableInterval(run:nrun),"actual zero interval")
        try require(zero.committed==0&&nh.currentLease()==nil && !normal.presentationAvailable && !normal.inputStatus.accepting&&normal.advance(at:900,run:nrun)==nil&&normal.readout.snapshot.ticks==0,"no fake displayed permit")
        try normal.retire()
        // Test actual Stage refusal of foreign palm catalogue in both directions;
        // a rejected source is never quietly reopened on the same owner.
        for (physical,domain,foreign) in [(old,previous,newPalms),(fresh,next,oldPalms)]{
            let s=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
            let h=try need(s.handlers(),"negative test handlers");try require(s.confirmAttachment(true),"negative test attachment");s.setFocused(true);s.certifyLayout(true);let r=try s.resume(),before=s.readout.snapshot
            do{_=try s.openAsterionSource(run:r,terrain:composed.terrain,obstacles:obstacles,population:population(foreign));throw Failure.check("foreign palm catalogue accepted")}
            catch CityHeliosRenderFailureX43.scope{}
            try require(s.readout.snapshot==before && !s.presentationAvailable,"foreign source cannot mutate physics/display")
            try s.retire();try require(s.readout.phase == .retired&&h.currentLease()==nil,"failed source owner retired")
        }
        print("WAVE48_ACTUAL_INITIAL_AND_PALM_GATE_PASS originalOrbital=true zeroTicks=true noFakePermit=true foreign41to48=true foreign48to41=true")
        let specs:[Spec]=[
            .init(label:"east-clean",sha:"21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad",ticks:4170,oldRefusal:1890,oldMissing:[173,191],owners:[189,190,191,173,155,137],first:[190:1056,191:1983,173:2044,155:3047,137:3945],trafficTicks:[]),
            .init(label:"south206",sha:"c93c842239266192224a382aa7ee224960aeeb6e08d7d72a3f81e0c2e828c0c1",ticks:2321,oldRefusal:2074,oldMissing:[206],owners:[189,188,206],first:[188:2,206:2145],trafficTicks:[]),
            .init(label:"south208209",sha:"c83a8488aa8750b7c992d5a0bf0a184fc0ac0ebd3b3d97ad058dfed8d426fa7d",ticks:4242,oldRefusal:2674,oldMissing:[191],owners:[189,190,208,209],first:[190:1334,208:3764,209:3938],trafficTicks:[]),
            .init(label:"east-traffic",sha:"bd2fabd2f53c854ab070163ffc8a8af5b6f4a32d329519047840e72bc2f8bb1f",ticks:5478,oldRefusal:2452,oldMissing:[173,191],owners:[189,190,191,173,155,137],first:[190:1340,191:2604,173:2741,155:3980,137:5179],trafficTicks:[2616,2894])
        ]
        let atlas=try NativeCityMapAtlas.load(),point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        let requested=args.count==4 ? args[3]:nil
        var allVisited=Set<Int>(),totalTicks=0,totalFrames=0,totalObservations=0,passed=[String]()
        for spec in specs where requested==nil || spec.label==requested {
            let bytes=try Data(contentsOf:tapes.appendingPathComponent(spec.label+".json"));try require(digest(bytes)==spec.sha,"exact original tape \(spec.label)")
            let w=try JSONDecoder().decode(Witness.self,from:bytes)
            let first=Dictionary(uniqueKeysWithValues:w.first.map{(Int($0.key)!,$0.value)})
            try require(w.sourceRevision==CityTileGrid.sourceRevision&&w.sourceTree==CityTileGrid.sourceTree&&w.sourceNoTravel&&w.label==spec.label&&w.rows.count==spec.ticks&&w.owners==spec.owners&&first==spec.first&&w.oldRefusal==spec.oldRefusal&&w.oldMissing==spec.oldMissing&&w.trafficTicks==spec.trafficTicks&&w.spawn.x==0&&w.spawn.z==127&&w.spawn.azimuth==0&&w.spawn.s==0&&w.recoveryDelta>8&&w.recoveryDelta<24,"exact source tape identity")
            for (physical,domain,archive,palms) in [(old,previous,oldArchive,oldPalms),(fresh,next,newArchive,newPalms)]{
                let isNew=domain==next
                let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
                let handlers=try need(session.handlers(),"actual Stage handlers")
                try require(session.handlers()==nil&&session.confirmAttachment(true),"single attached consumer")
                session.setFocused(true);session.certifyLayout(true)
                try require(session.activeRun==nil&&handlers.currentLease()==nil && !session.presentationAvailable,"no implicit resume")
                let run=try session.resume(),owner=session.physicalOwnerForHost,initial=session.readout.snapshot
                try require(initial.ticks==0&&initial.pose.body.x==0&&initial.pose.body.z==127&&initial.pose.body.azimuth==0&&session.readout.physicsTileIDs==CityTileGrid.scopeIDs&&handlers.currentLease()==run && !session.presentationAvailable,"actual original constructor")
                try require(try session.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacles,population:population(palms)),"real correct same-scope source owner")
                try require(try !session.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacles,population:population(palms)),"duplicate source owner refused")
                let selector=try CityX44StreetSelector(pack:placements,mesh:composed.street)
                var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0
                try require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual two pedal contacts")
                touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
                let baseStep=try need(session.advance(at:1000,run:run),"baseline callback");try require(baseStep.committed==0&&baseStep.readout.snapshot.ticks==0,"no baseline tick")
                var owners=[189],entry=[Int:Int](),peak=4,window=session.readout.physicsTileIDs,swaps=0,stop:Int?,maxResidual=0.0,frames=0,observed=0,mapChecks=0,roadTicks=0
                var sourceOwners=Set<Int>(),groundOwners=Set<Int>(),facadeOwners=Set<Int>(),streetOwners=[Int:Set<Int>](),seenNewPalms=Set<Int>(),trafficTicks=[Int](),lastTraffic=0
                let warp=initial.recoveryWarp
                @MainActor func frame(_ id:Int)throws{
                    let f=try need(try session.prepareAsterionSource(run:run,width:986,height:455),"actual source frame for \(spec.label) owner \(id)")
                    let ok=try session.withAsterionScene(f){p,_,_,current in
                        try require(current()&&p.source.sourceReadout.snapshot==session.readout.snapshot&&f.palette.owner==id&&p.source.camera.pose.physicalOwner==owner,"same current physical source")
                        try require(!p.terrain.batches.isEmpty && !p.facadeRows.isEmpty&&p.source.population?.parked != nil&&p.source.population?.decoration != nil,"complete actual source packet")
                        let street=try selector.selectReduced(eye:p.source.camera.view.eye,planes:p.source.camera.terrainInput.planes,snapshot:session.readout.snapshot,reach:p.source.camera.terrainInput.reach)
                        if newIDs.contains(id){
                            var prop=streetOwners[id,default:[]]
                            for sid in street.batches.flatMap(\.ids){if let q=archive.streetCollider(sid),try CityTileGrid.owner(q.x,q.z)==id{prop.insert(sid)}}
                            streetOwners[id]=prop
                            if f.terrain.flatMap(\.rows).contains(where:{$0.owner==id}){groundOwners.insert(id)}
                            if p.facadeRows.contains(where:{$0.mesh.id==id}){facadeOwners.insert(id)}
                            if let pop=p.source.population{seenNewPalms.formUnion(Set(pop.palms.physicalIDs).intersection(6538...6542))}
                        }
                        let actual=try need(p.source.population,"actual source traffic population")
                        try require(actual.traffic.stamp.ticks==session.readout.snapshot.ticks,"same committed traffic clock")
                        return true
                    }
                    let duplicate=try session.withAsterionScene(f){_,_,_,_ in true}
                    try require(ok==true&&duplicate==nil && !session.presentationAvailable,"one real current packet cannot mint display")
                    frames+=1;sourceOwners.insert(id)
                }
                try frame(189)
                for (i,row) in w.rows.enumerated(){
                    let prior=session.readout.snapshot,r=row.command
                    try require([0.0,0.4].contains(r.throttle)&&[0.0,0.4].contains(r.brake)&&[-1.0,0.0,1.0].contains(r.steer)&&r.handbrake==0 && !r.nitro,"literal source digital inputs")
                    touch.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
                    if steer != r.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if r.steer != 0{try require(touch.begin(902,control:r.steer<0 ? .left:.right,point:point),"real arrow touch")};steer=r.steer}
                    let step=try need(session.advance(at:1000+Double(i+1)*dt,run:run),"actual Stage callback")
                    if step.committed==0{
                        print("WAVE48_STAGE_REFUSAL route=\(spec.label) new=\(isNew) tick=\(i+1) phase=\(step.readout.phase) evidence=\(String(describing:session.routeStopEvidence))")
                        let fault=try need(session.routeStopEvidence,"actual source boundary fault")
                        try require(!isNew&&i+1==w.oldRefusal&&fault.stage == .admission&&fault.cause=="CityHeliosAdmissionError.unsupportedFootprint"&&fault.footprint?.missing==w.oldMissing&&fault.committedTick==i&&step.readout.snapshot==prior&&session.activeRun==nil&&handlers.currentLease()==nil,"expected atomic previous boundary; new candidate may not refuse")
                        stop=i+1;break
                    }
                    try require(step.committed==1&&step.discarded==0&&step.due==1&&step.readout.phase == .running,"actual one tick")
                    let s=step.readout.snapshot,p=s.pose.body,q=row.state,id=try CityTileGrid.owner(p.x,p.z),changed=owners.last != id,swap=step.readout.physicsTileIDs != window
                    if changed{owners.append(id);if entry[id]==nil{entry[id]=i+1}}
                    if swap{swaps+=1;window=step.readout.physicsTileIDs}
                    peak=max(peak,window.count)
                    if q.roadDistance<8{roadTicks+=1}
                    let traffic=s.trafficHistory?.destroyed ?? -1,trafficChange=traffic != lastTraffic
                    if trafficChange{trafficTicks.append(i+1);lastTraffic=traffic}
                    try require(s.ticks==i+1&&id==q.owner&&s.recoveryWarp==warp&&s.ground.kind == .terrain&&q.ground=="terrain"&&s.wallHistory.gameHits==q.hits&&s.streetHistory.total==q.streetTotal&&s.streetHistory.active.map(\.id)==q.streetActive&&traffic==q.trafficDestroyed&&s.closePasses==q.closePasses&&s.pose.reverse==q.reverse&&s.pose.gear==q.gear&&p.airborne==q.airborne&&session.physicalOwnerForHost==owner&&step.readout.physicsHeightBytes==window.count*6724&&peak<=4,"exact discrete source and same bounded owner \(spec.label) tick \(i+1)")
                    for (n,v) in zip([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,s.pose.yawRate,s.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){let residual=abs(n-v);try require(residual<=max(2e-12,abs(v)*2e-13),"original continuous mismatch \(spec.label) tick \(i+1) \(n) versus \(v)");maxResidual=max(maxResidual,residual)}
                    let map=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:s.ticks,sealed:domain.tileIDs,resident:window,atlas:atlas)
                    try require(map.tile==q.owner&&map.district==q.district&&atlas.zone(p.x,p.z)==q.zone&&map.point==NativeCityMapPoint(p.x+1080,p.z+1080),"actual original map marker")
                    for dx in [-9.0,9.0]{for dz in [-9.0,9.0]{let h=try CityTileGrid.owner(prior.pose.body.x+dx,prior.pose.body.z+dz);try require(archive.tileIDs.contains(h),"no unqualified admitted source halo")}}
                    mapChecks+=1
                    if changed||swap||trafficChange||i%60==59||i==w.rows.count-1{try frame(id)}
                    else{try require(try session.observeSelectedOrbitalHost(run:run,width:986,height:455),"actual source observation");observed+=1}
                }
                if isNew{
                    let newVisited=Set(owners).intersection(newIDs)
                    try require(stop==nil&&owners==w.owners&&entry==first&&session.readout.snapshot.ticks==w.rows.count&&trafficTicks==w.trafficTicks&&roadTicks==w.roadTicks&&mapChecks==w.rows.count&&sourceOwners==Set(owners),"full original route \(spec.label)")
                    let props=Set(streetOwners.filter{!$0.value.isEmpty}.keys)
                    print("WAVE48_STAGE_GEOMETRY route=\(spec.label) visited=\(newVisited.sorted()) ground=\(groundOwners.sorted()) facades=\(facadeOwners.sorted()) street=\(streetOwners.mapValues{$0.sorted()}) newPalmsVisible=\(seenNewPalms.sorted())")
                    try require(groundOwners==newVisited&&facadeOwners==newVisited&&props==newVisited,"all traversed new-owner terrain/facades/props actual selection")
                    let before=session.readout.snapshot,beforeOwner=session.physicalOwnerForHost
                    let recovered=try session.recover(run:run),p=recovered.snapshot.pose.body
                    try require(recovered.phase == .paused(.recovered)&&recovered.snapshot.ticks==before.ticks&&recovered.snapshot.pose.time==before.pose.time&&recovered.snapshot.pose.s==before.pose.s&&recovered.snapshot.recoveryWarp==before.recoveryWarp.map{$0+1}&&session.physicalOwnerForHost==beforeOwner&&session.activeRun==nil&&handlers.currentLease()==nil&&p.v==0&&abs(p.x-(w.recovery.x ?? .nan))<1e-10&&abs(p.z-(w.recovery.z ?? .nan))<1e-10&&abs(p.azimuth-(w.recovery.azimuth ?? .nan))<1e-10,"exact original nontrivial Recover")
                    let map=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:recovered.snapshot.ticks,sealed:domain.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas)
                    try require(map.tile==w.recoverOwner&&map.sealed.count==48&&map.sealed==archive.tileIDs&&map.point==NativeCityMapPoint(p.x+1080,p.z+1080),"actual recovered map marker")
                    do{_=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:recovered.snapshot.ticks,sealed:previous.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas);throw Failure.check("old41 recovered mask accepted new tile")}
                    catch NativeCityMapError.invalidScope{}
                    var mapGrant=NativeCityMapAdmission();let ticket=try need(mapGrant.begin(focused:true,paused:true),"paused map grant")
                    try require(mapGrant.begin(focused:true,paused:true)==nil&&mapGrant.close(ticket) && !mapGrant.close(ticket)&&session.activeRun==nil&&handlers.currentLease()==nil&&session.advance(at:2000,run:run)==nil&&session.readout.snapshot==recovered.snapshot,"map cannot reopen stale run")
                    print("WAVE48_STAGE_RECOVER_PASS route=\(spec.label) owner=\(map.tile) target=\(p.x),\(p.z) ticks=\(recovered.snapshot.ticks) sameSourceOwner=true mileagePreserved=true oldMaskRefused=true")
                    allVisited.formUnion(newVisited);totalTicks+=mapChecks;totalFrames+=frames;totalObservations+=observed;passed.append(spec.label)
                }else{try require(stop==w.oldRefusal&&session.readout.snapshot.ticks==w.oldRefusal-1&&mapChecks==w.oldRefusal-1,"exact old prefix boundary")}
                print("WAVE48_STAGE_\(isNew ? "CANDIDATE":"BASELINE") route=\(spec.label) committed=\(session.readout.snapshot.ticks) refusal=\(stop ?? -1) owners=\(owners) first=\(entry) peak=\(peak) windows=\(swaps) frames=\(frames) observed=\(observed) mapChecks=\(mapChecks) roadTicks=\(roadTicks) trafficTicks=\(trafficTicks) maxResidual=\(maxResidual) actualDisplay=false")
                try session.retire();try require(session.readout.phase == .retired&&session.readout.physicsHeightBytes==0 && !session.presentationAvailable,"actual complete Stage retirement")
            }
        }
        if requested==nil{try require(passed.count==4&&allVisited==newIDs&&totalTicks==16211,"all seven new physical owners across four exact routes")}
        else{try require(passed==[requested!],"requested route exact identity")}
        print("WAVE48_ALL_STAGE_HOST_PASS routes=\(passed) ticks=\(totalTicks) newOwners=\(allVisited.sorted()) frames=\(totalFrames) observations=\(totalObservations) old41Atomic=true sameSourceOwner=true noFakeDrawable=true physicalDevice=false")
    }
}
