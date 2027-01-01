import Foundation
@main @MainActor enum Observed134StageChecks {
    enum Failure:Error,CustomStringConvertible {case check(String);var description:String{switch self{case .check(let s):return s}}}
    struct Witness:Decodable {
        struct State:Decodable {
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double,district:String,zone:Int
        }
        struct Row:Decodable {let command:PassAssistCommand,state:State,sourceFootprint:[Int]}
        struct Point:Decodable {let x,z,azimuth,s:Double?}
        struct Refusal:Decodable {let tick:Int,missing:[Int]}
        let sourceRevision,sourceTree,label:String,sourceNoTravel:Bool,owners:[Int],first:[String:Int],old91Refusal:Refusal,ticks,roadTicks,recoveryOwner,sourceContactPressure,sourcePressureAfterPrefix,sourcePressureInProposedOwners,sourcePrefixTicks:Int,recovery:Point,recoveryDelta:Double,rows:[Row]
    }
    struct Spec {let label,sha:String,ticks,oldRefusal:Int,oldMissing:[Int]}
    static let newIDs:Set<Int>=[223,230,231,241,248,249,250,251,259,266,267,268,269,277,278,279,280,281,284,285,286,295,296,297,298,299,300,301,302,303,304,305,313,314,315,316,317,318,319,320,321,322,323]
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.check(label)};return x}
    static func expectReject(_ label:String,_ read:()throws->Void)throws{
        do{try read()}catch{if error is Failure{throw error};return};throw Failure.check("expected rejection \(label)")
    }
    static func main()throws {
        let args=CommandLine.arguments
        try require(args.count==3 || args.count==4,"actual root, tape directory, optional route selector or --archive")
        let root=URL(fileURLWithPath:args[1],isDirectory:true),tapes=URL(fileURLWithPath:args[2],isDirectory:true)
        let physicalRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),height=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let previous=CityExpandedWorldDomain.observed91,next=CityExpandedWorldDomain.observed134
        try require(CityExpandedWorldDomain.product == .extended48&&previous.available&&next.available&&CityTileGrid.asterionSceneIDs==CityExpandedWorldDomain.extended48.tileIDs,"explicit physical134 only; shipping scope48 and visual remain")
        let old=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:previous,heightRoot:height),fresh=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:next,heightRoot:height)
        let oldReceipt=try need(old.matchedCollisionReceipt,"actual old91 sibling receipt")
        let oldArchive=try CityTileArchive(data:old.terrain,scope:old.scope,heightRoot:old.heightRoot,matchedCollision:oldReceipt)
        let receipt=try need(fresh.matchedCollisionReceipt,"actual sibling receipt"),newArchive=try CityTileArchive(data:fresh.terrain,scope:fresh.scope,heightRoot:fresh.heightRoot,matchedCollision:receipt)
        try require(oldArchive.tileIDs.count==91&&newArchive.tileIDs.count==134&&Set(newArchive.tileIDs).subtracting(Set(oldArchive.tileIDs))==newIDs&&newArchive.seekReads==134&&newArchive.archiveHeightBytes==0&&newArchive.staticCount==446&&newArchive.streetCount==4490,"exact original 134 physical archive")
        try archiveSamples(newArchive,height:height,prior:oldArchive)
        if args.last=="--archive"{return}
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let composedRoot=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true),legacy=try CityPracticeResourceBundle.load(root:composedRoot.appendingPathComponent("CityPracticeAssets"))
        // Negative: the actual drawable constructor must refuse new134.
        try expectReject("unqualified selected134 drawable factory"){
            _=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:fresh,domain:next,streamDigest:stream,digest:digest)
        }
        // Test only the actual physical-only host constructor.
        try expectReject("missing typed collision receipt at actual Stage"){
            let stripped=CityHeliosProductAssets(terrain:fresh.terrain,registry:fresh.registry,npcGround:fresh.npcGround,scope:fresh.scope,heightRoot:fresh.heightRoot)
            _=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:stripped,domain:next,streamDigest:stream,digest:digest)
        }
        let specs:[Spec]=[
            .init(label:"orrery-outer",sha:"491c97b2332325f55bcb7e498244c11435478f435fdef7d287c56bfb6060638c",ticks:26186,oldRefusal:4056,oldMissing:[223]),
            .init(label:"tape-inner",sha:"27b7911b4f2ec7a3efd75cbf142fb0219da96b7285081e9ff6dbef23b99ae44a",ticks:16550,oldRefusal:4056,oldMissing:[223]),
            .init(label:"tape-south",sha:"7c2e1bf055226ac361e4890ce5e23ebb4fadf38bb7324f9875b408348cdb3499",ticks:12193,oldRefusal:4056,oldMissing:[223]),
            .init(label:"basilica-west",sha:"286908bb2acac3c28ebf812758bdc5cdb01b89e036d54a5b393ce49dfe53c081",ticks:27610,oldRefusal:4056,oldMissing:[223]),
            .init(label:"basilica-middle",sha:"c8f582209828cadf7bca5da94272406d85980ba33bef71cfb642f8373baec887",ticks:29449,oldRefusal:4056,oldMissing:[223]),
            .init(label:"basilica-east",sha:"3ff4e91eb31a0ecfe0a41dfda2b7b1f0fbfdb44256adeab5d77e4c29d053c16c",ticks:30630,oldRefusal:4056,oldMissing:[223])
        ]
        let atlas=try NativeCityMapAtlas.load(),point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        let requested=args.count==4 ? args[3]:nil
        var allVisited=Set<Int>(),totalTicks=0,passed=[String]()
        for spec in specs where requested==nil || spec.label==requested {
            let bytes=try Data(contentsOf:tapes.appendingPathComponent(spec.label+".json"));try require(digest(bytes)==spec.sha,"exact original tape \(spec.label)")
            let w=try JSONDecoder().decode(Witness.self,from:bytes)
            let first=Dictionary(uniqueKeysWithValues:w.first.map{(Int($0.key)!,$0.value)})
            try require(w.sourceRevision==CityTileGrid.sourceRevision&&w.sourceTree==CityTileGrid.sourceTree&&w.sourceNoTravel&&w.label==spec.label&&w.rows.count==spec.ticks&&w.ticks==spec.ticks&&w.old91Refusal.tick==spec.oldRefusal&&w.old91Refusal.missing==spec.oldMissing&&w.sourcePrefixTicks==2067&&w.sourceContactPressure==179&&w.sourcePressureAfterPrefix==0&&w.sourcePressureInProposedOwners==0,"exact source tape identity")
            for (physical,domain) in [(old,previous),(fresh,next)]{
                let isNew=domain==next
                let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
                let handlers=try need(session.handlers(),"actual Stage handlers")
                try require(session.handlers()==nil&&session.confirmAttachment(true),"single attached consumer")
                session.setFocused(true);session.certifyLayout(true)
                try require(session.activeRun==nil&&handlers.currentLease()==nil && !session.presentationAvailable,"no implicit resume")
                let run=try session.resume(),owner=session.physicalOwnerForHost,initial=session.readout.snapshot
                try require(initial.ticks==0&&initial.pose.body.x==0&&initial.pose.body.z==127&&initial.pose.body.azimuth==0&&session.readout.physicsTileIDs==CityTileGrid.scopeIDs&&handlers.currentLease()==run && !session.presentationAvailable,"actual original constructor")
                let audit=MatchedStageAudit(enabled:true,route:spec.label,archiveCount:domain.tileIDs.count,session:session);_=audit.checkpoint(session)
                var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0
                try require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual two pedal contacts")
                touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
                let baseStep=try need(session.advance(at:1000,run:run),"baseline callback");try require(baseStep.committed==0&&baseStep.readout.snapshot.ticks==0,"no baseline tick");_=audit.checkpoint(session)
                var owners=[189],entry=[Int:Int](),peak=4,window=session.readout.physicsTileIDs,swaps=0,stop:Int?,maxResidual=0.0,mapChecks=0,roadTicks=0
                let warp=initial.recoveryWarp
                for (i,row) in w.rows.enumerated(){
                    let prior=session.readout.snapshot,r=row.command
                    try require([0.0,0.4].contains(r.throttle)&&[0.0,0.4].contains(r.brake)&&[-1.0,0.0,1.0].contains(r.steer)&&r.handbrake==0 && !r.nitro,"literal source digital inputs")
                    touch.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
                    if steer != r.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if r.steer != 0{try require(touch.begin(902,control:r.steer<0 ? .left:.right,point:point),"real arrow touch")};steer=r.steer}
                    let step=try need(session.advance(at:1000+Double(i+1)*dt,run:run),"actual Stage callback")
                    if step.committed==0{
                        print("OBSERVED134_STAGE_REFUSAL route=\(spec.label) new=\(isNew) tick=\(i+1) phase=\(step.readout.phase) evidence=\(String(describing:session.routeStopEvidence))")
                        let fault=try need(session.routeStopEvidence,"actual source boundary fault")
                        try require(!isNew&&i+1==w.old91Refusal.tick&&fault.stage == .admission&&fault.cause=="CityHeliosAdmissionError.unsupportedFootprint"&&fault.footprint?.missing==w.old91Refusal.missing&&fault.committedTick==i&&step.readout.snapshot==prior&&session.activeRun==nil&&handlers.currentLease()==nil,"expected atomic previous boundary; new candidate may not refuse")
                        stop=i+1;break
                    }
                    try require(step.committed==1&&step.discarded==0&&step.due==1&&step.readout.phase == .running,"actual one tick")
                    _=audit.checkpoint(session)
                    let s=step.readout.snapshot,p=s.pose.body,q=row.state,id=try CityTileGrid.owner(p.x,p.z),changed=owners.last != id,swap=step.readout.physicsTileIDs != window
                    if changed{owners.append(id);if entry[id]==nil{entry[id]=i+1};if isNew{print("OBSERVED134_OWNER route=\(spec.label) tick=\(i+1) id=\(id)")}}
                    if swap{swaps+=1;window=step.readout.physicsTileIDs}
                    peak=max(peak,window.count)
                    if q.roadDistance<8{roadTicks+=1}
                    try require(s.ticks==i+1&&id==q.owner&&s.recoveryWarp==warp&&s.ground.kind == .terrain&&q.ground=="terrain"&&s.wallHistory.gameHits==q.hits&&s.streetHistory.total==q.streetTotal&&s.streetHistory.active.map(\.id)==q.streetActive&&s.trafficHistory?.destroyed==q.trafficDestroyed&&s.closePasses==q.closePasses&&s.pose.reverse==q.reverse&&s.pose.gear==q.gear&&p.airborne==q.airborne&&session.physicalOwnerForHost==owner&&step.readout.physicsHeightBytes==window.count*6724&&peak<=4,"exact discrete source and same bounded owner \(spec.label) tick \(i+1)")
                    for (n,v) in zip([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,s.pose.yawRate,s.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){let residual=abs(n-v);try require(residual<=max(2e-12,abs(v)*2e-13),"original continuous mismatch \(spec.label) tick \(i+1) \(n) versus \(v)");maxResidual=max(maxResidual,residual)}
                    let map=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:s.ticks,sealed:domain.tileIDs,resident:window,atlas:atlas)
                    try require(map.tile==q.owner&&map.district==q.district&&atlas.zone(p.x,p.z)==q.zone&&map.point==NativeCityMapPoint(p.x+1080,p.z+1080),"actual original map marker")
                    let halo=try Set([-9.0,9.0].flatMap{dx in try [-9.0,9.0].map{dz in try CityTileGrid.owner(p.x+dx,p.z+dz)}}).sorted()
                    // Old91 gate occurs BEFORE next tick, so its final committed
                    // post-tick halo may already touch outside old91. Check exact
                    // source halo and only require resident domain for new134.
                    try require(halo==row.sourceFootprint&&(!isNew || Set(halo).isSubset(of:Set(domain.tileIDs))),"actual original post source halo")
                    mapChecks+=1;audit.unchanged(session)
                }
                if isNew{
                    let newVisited=Set(owners).intersection(newIDs)
                    try require(stop==nil&&owners==w.owners&&entry==first&&session.readout.snapshot.ticks==w.rows.count&&roadTicks==w.roadTicks&&mapChecks==w.rows.count,"full original route \(spec.label)")
                    let before=session.readout.snapshot,beforeOwner=session.physicalOwnerForHost
                    let recovered=try session.recover(run:run),p=recovered.snapshot.pose.body
                    try require(recovered.phase == .paused(.recovered)&&recovered.snapshot.ticks==before.ticks&&recovered.snapshot.pose.time==before.pose.time&&recovered.snapshot.pose.s==before.pose.s&&recovered.snapshot.recoveryWarp==before.recoveryWarp.map{$0+1}&&session.physicalOwnerForHost==beforeOwner&&session.activeRun==nil&&handlers.currentLease()==nil&&p.v==0&&abs(p.x-(w.recovery.x ?? .nan))<1e-10&&abs(p.z-(w.recovery.z ?? .nan))<1e-10&&abs(p.azimuth-(w.recovery.azimuth ?? .nan))<1e-10,"exact original nontrivial Recover")
                    let map=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:recovered.snapshot.ticks,sealed:domain.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas)
                    try require(map.tile==w.recoveryOwner&&map.sealed.count==134&&map.point==NativeCityMapPoint(p.x+1080,p.z+1080),"actual recovered map marker")
                    try expectReject("old91 mask"){_=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:recovered.snapshot.ticks,sealed:previous.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas)}
                    var mapGrant=NativeCityMapAdmission();let ticket=try need(mapGrant.begin(focused:true,paused:true),"paused map grant")
                    try require(mapGrant.begin(focused:true,paused:true)==nil&&mapGrant.close(ticket) && !mapGrant.close(ticket)&&session.activeRun==nil&&handlers.currentLease()==nil&&session.advance(at:2000,run:run)==nil&&session.readout.snapshot==recovered.snapshot,"map cannot reopen stale run")
                    audit.unchanged(session);audit.finish(session)
                    print("OBSERVED134_STAGE_RECOVER_PASS route=\(spec.label) owner=\(map.tile) target=\(p.x),\(p.z) ticks=\(recovered.snapshot.ticks) sameSourceOwner=true mileagePreserved=true oldMaskRefused=true")
                    allVisited.formUnion(newVisited);totalTicks+=mapChecks;passed.append(spec.label)
                }else{try require(stop==w.old91Refusal.tick&&session.readout.snapshot.ticks==w.old91Refusal.tick-1&&mapChecks==w.old91Refusal.tick-1,"exact old prefix boundary")}
                print("OBSERVED134_STAGE_\(isNew ? "CANDIDATE":"BASELINE") route=\(spec.label) committed=\(session.readout.snapshot.ticks) refusal=\(stop ?? -1) owners=\(owners) first=\(entry) peak=\(peak) windows=\(swaps) mapChecks=\(mapChecks) roadTicks=\(roadTicks) maxResidual=\(maxResidual) actualDisplay=false")
                try session.retire();try require(session.readout.phase == .retired&&session.readout.physicsHeightBytes==0 && !session.presentationAvailable,"actual complete Stage retirement");audit.retired(session)
            }
        }
        if requested==nil{try require(passed.count==6&&allVisited.count==32&&totalTicks==142618,"all observed new centers across six exact routes")}
        else{try require(passed==[requested!],"requested route exact identity")}
        print("OBSERVED134_ALL_STAGE_HOST_PASS routes=\(passed) ticks=\(totalTicks) newCenterOwners=\(allVisited.sorted()) old91Atomic=true sameSourceOwner=true noFakeDrawable=true physicalDevice=false")
    }
    // Pure archive/cache witness only. Independent original binary height
    // bytes and authenticated raw collision values; do not create a Stage or
    // pretend scattered archive admission is a gameplay trajectory.
    static func archiveSamples(_ archive:CityTileArchive,height:URL,prior:CityTileArchive)throws{
        let h=try Data(contentsOf:height.appendingPathComponent("height.bin"))
        let c=try CityTileCache(archive:archive,capacity:4),lease=c.begin()
        var heightWords=0,wallSamples=0,streetSamples=0,staticRecords=0,streetRecords=0
        for id in archive.tileIDs{
            let w=try need(try c.admit([id],lease:lease),"matched source data window")
            let tile=try w.tile(id),raw=try w.readOnlyCollisionTile(id),(x,z)=CityTileGrid.origin(id)
            try require(c.accepts(w)&&w.collisionTileIDs==[id]&&w.tileIDs==[id]&&w.residentHeightBytes==6724&&raw.staticNearby==tile.staticNearby&&raw.wallRows==tile.wallRows&&raw.contactBins==tile.contactBins&&raw.ramps.map(\.id)==tile.floorRamps,"exact physical archive identity")
            let io=(archive.seekReads,c.collisionSeekReads)
            for j in 0..<41{for i in 0..<41{
                let k=16+id*6724+(j*41+i)*4
                let v=UInt32(h[k])|UInt32(h[k+1])<<8|UInt32(h[k+2])<<16|UInt32(h[k+3])<<24
                try require(try tile.heightWord(i:i,j:j)==v,"source height word id \(id)");heightWords+=1
            }}
            for j in 0..<16{for i in 0..<16{
                try require(try w.wallCandidateIDs(x:x+(Double(i)+0.5)*7.5,z:z+(Double(j)+0.5)*7.5)==raw.wallCandidates(column:i,row:j),"ordered source wall query");wallSamples+=1
            }}
            for j in 0..<6{for i in 0..<6{
                try require(try w.streetCandidateIDs(x:x+(Double(i)+0.5)*20,z:z+(Double(j)+0.5)*20)==raw.streetCandidates(column:i,row:j),"ordered source street query");streetSamples+=1
            }}
            let projection=CityCollisionSourceProjection(source:raw)
            for r in raw.staticRecords{try require(projection.observed91MatchedGeometry(r.serial,seal:.observed134)==archive.staticCollider(r.serial),"exact geometry and source flags");if prior.tileIDs.contains(id){try require(prior.staticCollider(r.serial)==archive.staticCollider(r.serial),"old91 same static")};staticRecords+=1}
            for r in raw.streetRecords{try require(projection.streetGeometry(r.id)==archive.streetCollider(r.id),"exact source street geometry");if prior.tileIDs.contains(id){try require(prior.streetCollider(r.id)==archive.streetCollider(r.id),"old91 same street")};streetRecords+=1}
            try require(archive.seekReads==io.0&&c.collisionSeekReads==io.1&&archive.matchedHeightStoreInternalIDs.isEmpty&&c.collisionStoreInternalIDs.isEmpty,"read queries no IO/cache")
        }
        let last=try need(c.window(for:lease),"actual final cache"),m=c.metrics,io=(archive.seekReads,c.collisionSeekReads)
        try expectReject("unknown owner") {_=try c.admit([0],lease:lease)}
        try require(c.accepts(last)&&c.metrics==m&&archive.seekReads==io.0&&c.collisionSeekReads==io.1,"atomic unknown owner refusal")
        let stale=lease;_=c.begin();try require(try c.admit([0],lease:stale)==nil,"stale lease returns no owner")
        try require(heightWords==134*1681&&wallSamples==134*256&&streetSamples==134*36,"all original source samples")
        print("OBSERVED134_ARCHIVE_ALL_SAMPLES_PASS owners=134 heights=\(heightWords) wallCells=\(wallSamples) streetCells=\(streetSamples) staticRefs=\(staticRecords) streetRefs=\(streetRecords) heightReads=\(io.0) collisionReads=\(io.1) old91Exact=true missingStaleAtomic=true noQueryIO=true noDriveGrant=true")
    }
}
/// Host-only evidence from the SAME Stage-owned physical cache, no fake
/// resource/drive grant. Compare every committed callback and each actual
/// source packet/observation/Recover against the matched window receipt.
@MainActor final class MatchedStageAudit {
    private let enabled:Bool,route:String,archiveCount:Int,owner:ObjectIdentifier
    private var prior:CityMatchedStageCollisionWitness?
    private var callbacks=0,reads=0,transitions=0
    private(set) var maxCollisionEncodedBytes=0
    init(enabled:Bool,route:String,archiveCount:Int,session:CityHeliosProductSession){
        self.enabled=enabled;self.route=route;self.archiveCount=archiveCount;owner=session.physicalOwnerForHost
    }
    private func witness(_ s:CityHeliosProductSession)->CityMatchedStageCollisionWitness{
        guard let w=s.matchedStageCollisionWitness else{fatalError("matched actual cache unavailable \(route)")}
        precondition(s.physicalOwnerForHost==owner && w.heightIDs==s.readout.physicsTileIDs && w.heightBytes==s.readout.physicsHeightBytes,"actual same matched owner/height window \(route)")
        precondition(w.enabled==enabled && w.heightStoreInternalIDs.isEmpty && w.collisionStoreInternalIDs.isEmpty,"one actual physical resident set")
        precondition(w.heightSeekReads==archiveCount+w.metrics.decoded,"actual source height verified once per missing owner")
        if enabled{
            precondition(w.collisionIDs==w.heightIDs && w.collisionEncodedBytes>0 && w.collisionEncodedBytes<=4*CityFullCollisionStore.maxTileBytes,"lease current height/collision IDs")
            precondition(w.collisionSeekReads==w.metrics.collisionDecoded && w.metrics.decoded==w.metrics.collisionDecoded && w.metrics.reused==w.metrics.collisionReused && w.metrics.retired==w.metrics.collisionRetired,"matched actual committed residency deltas")
            precondition(w.metrics.peakTransientCollisionEncodedBytes<=8*CityFullCollisionStore.maxTileBytes,"bounded temporary collision bytes")
        }else{
            precondition(w.collisionIDs.isEmpty && w.collisionEncodedBytes==0 && w.collisionSeekReads==0 && w.metrics.collisionDecoded==0,"old39 has no collision lane")
        }
        return w
    }
    @discardableResult func checkpoint(_ s:CityHeliosProductSession)->CityMatchedStageCollisionWitness{
        let w=witness(s)
        if let prior{
            if prior.revision==w.revision{precondition(prior==w,"physical callback without new window performed source IO")}
            else{
                let a=Set(prior.heightIDs),b=Set(w.heightIDs),missing=b.subtracting(a).count,reuse=b.intersection(a).count,retire=a.subtracting(b).count
                precondition(w.revision==prior.revision+1 && w.metrics.decoded-prior.metrics.decoded==missing && w.metrics.reused-prior.metrics.reused==reuse && w.metrics.retired-prior.metrics.retired==retire,"exact matched transition")
                precondition(w.heightSeekReads-prior.heightSeekReads==missing && (enabled ? w.collisionSeekReads-prior.collisionSeekReads==missing:w.collisionSeekReads==0),"only actual missing owners read")
                transitions+=1
            }
        }else{precondition(w.revision==1 && w.heightIDs==CityTileGrid.scopeIDs,"initial actual Orbital matched window")}
        prior=w;callbacks+=1;maxCollisionEncodedBytes=max(maxCollisionEncodedBytes,w.collisionEncodedBytes)
        return w
    }
    func unchanged(_ s:CityHeliosProductSession){let w=witness(s);precondition(w==prior,"source packet/map/Recover query changed physical cache or IO");reads+=1}
    func finish(_ s:CityHeliosProductSession){
        let w=witness(s);precondition(w==prior,"terminal matched witness")
        print("CITY_MATCHED_STAGE_CACHE_PASS route=\(route) enabled=\(enabled) callbacks=\(callbacks) sourceReadChecks=\(reads) transitions=\(transitions) committedTicks=\(s.readout.snapshot.ticks) heightReads=\(w.heightSeekReads) collisionReads=\(w.collisionSeekReads) collisionBytes=\(w.collisionSeekBytes) currentRevision=\(w.revision) peakEncoded=\(maxCollisionEncodedBytes) peakTransientEncoded=\(w.metrics.peakTransientCollisionEncodedBytes) sameActualOwner=true noQueryIO=true noDriveGrant=true")
    }
    func retired(_ s:CityHeliosProductSession){precondition(s.matchedStageCollisionWitness==nil && s.readout.physicsHeightBytes==0,"retired actual matched cache unavailable")}
}
