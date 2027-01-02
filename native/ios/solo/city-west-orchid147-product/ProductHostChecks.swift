import Foundation
@main @MainActor enum West147Checks {
    enum Failure:Error,CustomStringConvertible {case check(String);var description:String{switch self{case .check(let s):return s}}}
    struct Witness:Decodable {
        struct State:Decodable {
            struct Wall:Decodable{
                let rollRate,pitchRate,airV,tumbleRoll,tumblePitch:Double
                let hits,gameHits:Int
                let invulnerable,impact,impactSpeed,scrape,bump:Double
                let hitArm,hitSide:Double?
            }
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double,district:String,zone:Int
            let wall:Wall?
        }
        struct Row:Decodable {let command:PassAssistCommand,state:State,sourceFootprint:[Int]}
        struct Point:Decodable {let x,z,azimuth,s:Double?}
        struct Contact:Decodable {
            struct Pressure:Decodable {let kind:String,serial:Int,nx,nz,depth,x,z:Double}
            let tick:Int,pressure:[Pressure],exactCandidates:[Int]
        }
        let sourceRevision,sourceTree,label:String,sourceNoTravel:Bool,ticks:Int,rows:[Row]
        let owners:[Int],recovery:Point,recoveryOwner:Int,recoveryHalo:[Int],recoveryDelta:Double,contact:Contact?
    }
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.check(label)};return x}
    static func reject(_ label:String,_ read:()throws->Void)throws{do{try read()}catch{if error is Failure{throw error};return};throw Failure.check("expected rejection "+label)}
    static func main()throws{
        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1],isDirectory:true)
        let pRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),height=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true),domain=CityExpandedWorldDomain.observedWestOrchid147
        try require(domain.available&&CityExpandedWorldDomain.product == .observedWestOrchid147&&Set(domain.tileIDs).subtracting(Set(CityExpandedWorldDomain.observedNorthCorridor144.tileIDs))==[110,111,112]&&domain.tileIDs.count==147&&CityTileGrid.asterionSceneIDs==domain.tileIDs,"actual product-selected West147, exact inherited North144")
        let physical=try CityHeliosPhysicalResourcesX44.load(root:pRoot,domain:domain,heightRoot:height)
        let receipt=try need(physical.matchedCollisionReceipt,"actual matched sibling")
        let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot,matchedCollision:receipt)
        try require(archive.tileIDs.count==147&&archive.staticCount==492&&archive.streetCount==4758,"exact typed147 archive")
        let cache=try CityTileCache(archive:archive,capacity:4),lease=cache.begin(),w=try need(try cache.admit([110,111],lease:lease),"new bounded paired source window")
        let metrics=cache.metrics,reads=archive.seekReads,collisionReads=cache.collisionSeekReads
        for id in [109,166,113,0]{try reject("unknown original owner"){_=try cache.admit([id],lease:lease)}
            try require(cache.accepts(w)&&cache.metrics==metrics&&archive.seekReads==reads&&cache.collisionSeekReads==collisionReads,"atomic unadmitted owner, no query I/O")
        }
        for id in [110,111]{
            let raw=try w.readOnlyCollisionTile(id)
            try require(raw.staticRecords.allSatisfy{archive.staticCollider($0.serial)?.orchidStem == $0.orchidStem}&&raw.ramps.isEmpty&&raw.pool==nil,"exact typed stem source record in one physical owner")
        }
        // Inherit authenticated north144 owner45 Pearl rail raw projection (no wall or floor grant).
        guard let pearlWindow=try cache.admit([45],lease:lease)else{throw Failure.check("schema15 inherited owner45 unavailable")}
        let pearlRaw=try pearlWindow.readOnlyCollisionTile(45),rails=pearlRaw.staticRecords.filter{$0.mouthRail != nil}
        try require(!rails.isEmpty && rails.allSatisfy{archive.staticCollider($0.serial).map{archive.scope.extraSeal?.retainsUnqualifiedPearlRail($0)==true}==true},"schema15 retained exact prior Pearl rails")
        print("WEST147_INHERITED_PEARL_RAW_CONTACT_GATE_PASS",rails.count)
        let stale=lease;_=cache.begin();try require(try cache.admit([112],lease:stale)==nil,"stale lease cannot install new owner")
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let composed=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true),legacy=try CityPracticeResourceBundle.load(root:composed.appendingPathComponent("CityPracticeAssets"))
        let selected=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
        try require(selected.activeRun == nil && !selected.presentationAvailable,"selected product factory accepted without false presentation lease")
        try selected.retire()
        let sourceScope=try CityAsterionSceneScope(archive:archive)
        try require(sourceScope == .product && [110,111,112].allSatisfy{sourceScope.contains($0)} && !sourceScope.contains(109) && !sourceScope.contains(166),"product scope authored archive")
        print("WEST147_SELECTED_PRODUCT_FACTORY_HOST_PASS product147=true actualDisplay=false")
        try reject("unmatched physical receipt at actual Stage"){
            let stripped=CityHeliosProductAssets(terrain:physical.terrain,registry:physical.registry,npcGround:physical.npcGround,scope:physical.scope,heightRoot:physical.heightRoot)
            _=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:stripped,domain:domain,streamDigest:stream,digest:digest)
        }
        // Verify actual same contact owner, not isolated pure geometry. Original
        // root skip, point interior, ordered fixed walls and old archive guard.
        let contactOwner=try CityContactOwner(archive:archive,capacity:4),cl=contactOwner.begin()
        _=try need(try contactOwner.admit([110,111],lease:cl),"exact typed source contact owner")
        guard let s=archive.staticCollider(1166),let stem=s.orchidStem else{throw Failure.check("typed source orchid")}
        let y=try contactOwner.floor(x:s.x,z:s.z,altitude:s.top+1,lease:cl)
        try require(y.kind == .terrain,"source original stem is not a slab floor")
        try require(try contactOwner.insideSolid(x:s.x,y:s.y+stem.h*0.5,z:s.z,lease:cl),"actual rooted stem inside")
        let corner=s.w*0.49
        try require(!(try contactOwner.insideSolid(x:s.x+corner,y:s.y+stem.h*0.95,z:s.z+corner,lease:cl)),"actual taper not ordinary box")
        try reject("old rectangular stock contact query forbidden for typed stem"){
            _=try contactOwner.stockWallContact(serial:1166,x:s.x,z:s.z,altitude:s.y+1,azimuth:0,lease:cl)
        }
        try require(contactOwner.retire(cl),"actual contact owner retirement")
        let routePaths=args.dropFirst(2)
        for file in routePaths{
            let tape=URL(fileURLWithPath:file),bytes=try Data(contentsOf:tape),pin=try digest(bytes)
            let clean=pin=="a999382640f0c2c6d02eeb1f7dcbb12e718698364f256c3da21fff401cc4d7ca",hit=pin=="7aa4be4ed5ca1b03ad5853441a765837263a2e472a98076702adee2a2c2df926",negative=pin=="f2f46e40f17c6d63b31276d18fa3aae3200db88f9185b9246d3d85e4df89984f"
            try require(clean||hit||negative,"exact actual original source tape")
            let w=try JSONDecoder().decode(Witness.self,from:bytes)
            try require(w.sourceRevision==CityTileGrid.sourceRevision&&w.sourceTree==CityTileGrid.sourceTree&&w.sourceNoTravel&&w.rows.count==w.ticks&&w.ticks==(clean ? 11922:(hit ? 11608:11564))&&w.recoveryOwner==(clean ? 112:111),"exact source identity")
            let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
            let handlers=try need(session.handlers(),"actual Stage handlers")
            try require(session.handlers()==nil&&session.confirmAttachment(true),"single attached real owner")
            session.setFocused(true);session.certifyLayout(true);try require(session.activeRun==nil&&handlers.currentLease()==nil && !session.presentationAvailable,"no implicit resume")
            let run=try session.resume(),owner=session.physicalOwnerForHost,initial=session.readout.snapshot,point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
            try require(initial.ticks==0&&initial.pose.body.x==0&&initial.pose.body.z==127&&initial.pose.body.azimuth==0&&session.readout.physicsTileIDs==CityTileGrid.scopeIDs&&handlers.currentLease()==run && !session.presentationAvailable,"actual original Orbital constructor")
            let audit=MatchedStageAudit(enabled:true,route:w.label,archiveCount:domain.tileIDs.count,session:session);_=audit.checkpoint(session)
            var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0
            try require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual two pedal contacts")
            touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
            let base=try need(session.advance(at:1000,run:run),"baseline no initial tick");try require(base.committed==0&&base.readout.snapshot.ticks==0,"baseline callback");_=audit.checkpoint(session)
            let atlas=try NativeCityMapAtlas.load(),warp=initial.recoveryWarp
            var maxResidual=0.0,owners=[189],peak=4,matched=0,strikes=0,refusedNegative=false
            func numbers(_ x:[Double],_ y:[Double],_ label:String)throws{
                try require(x.count==y.count,"same source numeric width")
                for (n,v) in zip(x,y){let residual=abs(n-v);try require(residual<=max(2e-12,abs(v)*2e-13),"actual native source mismatch \(label) n=\(n) expected=\(v)");maxResidual=max(maxResidual,residual)}
            }
            for (i,row) in w.rows.enumerated(){
                let prior=session.readout.snapshot,r=row.command
                try require([0.0,0.4].contains(r.throttle)&&[0.0,0.4].contains(r.brake)&&[-1.0,0.0,1.0].contains(r.steer)&&r.handbrake==0 && !r.nitro,"exact source digital inputs")
                touch.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
                if steer != r.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if r.steer != 0{try require(touch.begin(902,control:r.steer<0 ? .left:.right,point:point),"actual arrow touch")};steer=r.steer}
                let step=try need(session.advance(at:1000+Double(i+1)*dt,run:run),"actual Stage callback")
                if step.committed==0{
                    print("147_REAL_STAGE_REFUSAL route=\(w.label) tick=\(i+1) matched=\(matched) evidence=\(String(describing:session.routeStopEvidence))")
                    try require(step.readout.snapshot==prior&&session.activeRun==nil&&handlers.currentLease()==nil,"actual atomic refusal")
                    if negative{
                        let fault=try need(session.routeStopEvidence,"typed actual source wall refusal")
                        try require(i+1==11564&&fault.committedTick==i&&fault.stage == .physics&&fault.cause.contains("unsupportedCollider")&&fault.cause.contains("1166")&&fault.footprint?.missing.isEmpty==true,"actual other-stem unsupported source branch refused")
                        refusedNegative=true;break
                    }
                    throw Failure.check("unexpected actual137 refusal")
                }
                try require(step.committed==1&&step.discarded==0&&step.due==1&&step.readout.phase == .running,"actual one callback")
                _=audit.checkpoint(session)
                let s=step.readout.snapshot,p=s.pose.body,q=row.state,id=try CityTileGrid.owner(p.x,p.z),window=step.readout.physicsTileIDs
                if owners.last != id{owners.append(id);if [110,111,112].contains(id){print("147_REAL_OWNER_ENTRY route=\(w.label) tick=\(i+1) owner=\(id)")}}
                peak=max(peak,window.count)
                try require(s.ticks==i+1&&id==q.owner&&s.recoveryWarp==warp&&s.ground.kind == .terrain&&q.ground=="terrain"&&s.wallHistory.gameHits==q.hits&&s.streetHistory.total==q.streetTotal&&s.streetHistory.active.map(\.id)==q.streetActive&&s.trafficHistory?.destroyed==q.trafficDestroyed&&s.closePasses==q.closePasses&&s.pose.reverse==q.reverse&&s.pose.gear==q.gear&&p.airborne==q.airborne&&session.physicalOwnerForHost==owner&&step.readout.physicsHeightBytes==window.count*6724&&peak<=4,"actual source discrete mismatch tick \(i+1)")
                try numbers([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,s.pose.yawRate,s.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s],"tick \(i+1)")
                if let h=q.wall{
                    let a=s.wallHistory
                    try require(a.hits==h.hits&&a.gameHits==h.gameHits&&(a.hitArm==nil)==(h.hitArm==nil)&&a.hitSide==h.hitSide,"actual source wall history discrete tick \(i+1)")
                    try numbers([p.rollRate,p.pitchRate,s.pose.tumbleRoll,s.pose.tumblePitch,a.invulnerable,a.impact,a.impactSpeed,a.scrape,a.bump,a.hitArm ?? 0],[h.rollRate,h.pitchRate,h.tumbleRoll,h.tumblePitch,h.invulnerable,h.impact,h.impactSpeed,h.scrape,h.bump,h.hitArm ?? 0],"wall full source state tick \(i+1)")
                }
                if let strike=s.wallStrike{
                    let witness=try need(w.contact,"actual original typed pressure receipt")
                    let v=try need(witness.pressure.first,"actual original pressure")
                    try require(witness.tick==i+1&&strike.serial==v.serial&&v.kind=="strike"&&strike.serial==1167&&strike.countedHit&&strike.heightArm==0&&strike.rotMass==0&&s.pose.bankRate==0&&s.pose.endRate==0&&witness.exactCandidates==[1166,1167],"actual ordered original heptagon strike")
                    try numbers([strike.nx,strike.nz,strike.depth],[v.nx,v.nz,v.depth],"original shaped impulse pressure")
                    strikes+=1;print("147_REAL_SHAPED_STRIKE route=\(w.label) tick=\(i+1) id=\(strike.serial) nx=\(strike.nx) nz=\(strike.nz) depth=\(strike.depth) counted=\(strike.countedHit) nonRollable=true originalCandidateOrder=\(witness.exactCandidates)")
                }
                let map=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:s.ticks,sealed:domain.tileIDs,resident:window,atlas:atlas)
                try require(map.tile==q.owner&&map.district==q.district&&atlas.zone(p.x,p.z)==q.zone&&map.point==NativeCityMapPoint(p.x+1080,p.z+1080),"original map marker")
                let halo=try Set([-9.0,9.0].flatMap{dx in try [-9.0,9.0].map{dz in try CityTileGrid.owner(p.x+dx,p.z+dz)}}).sorted()
                try require(halo==row.sourceFootprint&&Set(halo).isSubset(of:Set(domain.tileIDs)),"exact source halo")
                audit.unchanged(session);matched+=1
            }
            if negative{
                try require(refusedNegative&&matched==11563&&owners==w.owners&&strikes==0,"actual unqualified other stem route atomic refusal")
                print("OBSERVED147_REAL_OTHER_STEM_REFUSAL_PASS matched="+String(matched)+" exactOriginalCandidate1166=true noCommit=true")
                try session.retire();try require(session.readout.phase == .retired&&session.readout.physicsHeightBytes==0 && !session.presentationAvailable,"actual complete Stage retirement");audit.retired(session)
                continue
            }
            try require(matched==w.ticks&&owners==w.owners&&strikes==(hit ? 1:0),"full original route plus exact original counted hit")
            let before=session.readout.snapshot,oldOwner=session.physicalOwnerForHost,rec=try session.recover(run:run),p=rec.snapshot.pose.body
            try require(rec.phase == .paused(.recovered)&&rec.snapshot.ticks==before.ticks&&rec.snapshot.pose.time==before.pose.time&&rec.snapshot.pose.s==before.pose.s&&rec.snapshot.recoveryWarp==before.recoveryWarp.map{$0+1}&&session.physicalOwnerForHost==oldOwner&&session.activeRun==nil&&handlers.currentLease()==nil&&p.v==0,"original Recover same actual owner time/mileage")
            let x=try need(w.recovery.x,"source Recover x"),z=try need(w.recovery.z,"source Recover z"),a=try need(w.recovery.azimuth,"source Recover heading")
            try numbers([p.x,p.z,p.azimuth],[x,z,a],"actual original same-owner Recover")
            let map=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:rec.snapshot.ticks,sealed:domain.tileIDs,resident:rec.physicsTileIDs,atlas:atlas)
            try require(map.tile==w.recoveryOwner&&map.sealed.count==147,"actual recovered map")
            try reject("old144 mask rejects actual new owner"){_=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:rec.snapshot.ticks,sealed:CityExpandedWorldDomain.observedNorthCorridor144.tileIDs,resident:rec.physicsTileIDs,atlas:atlas)}
            var grant=NativeCityMapAdmission();let ticket=try need(grant.begin(focused:true,paused:true),"paused map grant")
            try require(grant.begin(focused:true,paused:true)==nil&&grant.close(ticket) && !grant.close(ticket)&&session.activeRun==nil&&handlers.currentLease()==nil&&session.advance(at:2000,run:run)==nil&&session.readout.snapshot==rec.snapshot,"stale run cannot reopen after Recover")
            audit.unchanged(session);audit.finish(session)
            print("WEST147_REAL_STAGE_PASS route=\(w.label) committed=\(matched) owners=\(owners) strikes=\(strikes) recoveryOwner=\(map.tile) recovered=\(p.x),\(p.z) maxResidual=\(maxResidual) peakOwners=\(peak) actualDisplay=false")
            try session.retire();try require(session.readout.phase == .retired&&session.readout.physicsHeightBytes==0 && !session.presentationAvailable,"actual complete Stage retirement");audit.retired(session)
        }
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
