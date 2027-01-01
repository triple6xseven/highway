import Foundation
@main @MainActor enum DryConnectorChecks {
    enum Failure:Error,CustomStringConvertible {case check(String);var description:String{switch self{case .check(let s):return s}}}
    struct Witness:Decodable {
        struct State:Decodable {
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double,district:String,zone:Int
        }
        struct Row:Decodable {let command:PassAssistCommand,state:State,sourceFootprint:[Int]}
        struct Refusal:Decodable {let tick:Int,missing:[Int]}
        let sourceRevision,sourceTree,label:String,sourceNoTravel:Bool,old134Refusal:Refusal,ticks:Int,rows:[Row]
    }
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.check(label)};return x}
    static func main()throws{
        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1],isDirectory:true),tape=URL(fileURLWithPath:args[2])
        let pRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),height=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true),domain=CityExpandedWorldDomain.observed134
        try require(domain.available&&CityExpandedWorldDomain.product == .extended48,"actual source-only134 prior selection")
        let physical=try CityHeliosPhysicalResourcesX44.load(root:pRoot,domain:domain,heightRoot:height)
        let bytes=try Data(contentsOf:tape);try require(CityArchiveDigest.hex(bytes)=="a999382640f0c2c6d02eeb1f7dcbb12e718698364f256c3da21fff401cc4d7ca","exact original tape")
        let w=try JSONDecoder().decode(Witness.self,from:bytes)
        try require(w.sourceRevision==CityTileGrid.sourceRevision&&w.sourceTree==CityTileGrid.sourceTree&&w.sourceNoTravel&&w.label=="west-three-orchid-final"&&w.rows.count==11922&&w.old134Refusal.tick==9566&&w.old134Refusal.missing==[110,111],"exact baseline source boundary")
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let composed=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true),legacy=try CityPracticeResourceBundle.load(root:composed.appendingPathComponent("CityPracticeAssets"))
        let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
        let handlers=try need(session.handlers(),"actual Stage handlers")
        try require(session.handlers()==nil&&session.confirmAttachment(true),"single attached consumer")
        session.setFocused(true);session.certifyLayout(true);try require(session.activeRun==nil&&handlers.currentLease()==nil && !session.presentationAvailable,"no implicit resume")
        let run=try session.resume(),owner=session.physicalOwnerForHost,initial=session.readout.snapshot,point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        try require(initial.ticks==0&&initial.pose.body.x==0&&initial.pose.body.z==127&&initial.pose.body.azimuth==0&&session.readout.physicsTileIDs==CityTileGrid.scopeIDs&&handlers.currentLease()==run && !session.presentationAvailable,"original Orbital constructor")
        let audit=MatchedStageAudit(enabled:true,route:w.label,archiveCount:domain.tileIDs.count,session:session);_=audit.checkpoint(session)
        var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0
        try require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual two pedal contacts")
        touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
        let base=try need(session.advance(at:1000,run:run),"baseline no initial tick");try require(base.committed==0&&base.readout.snapshot.ticks==0,"baseline callback");_=audit.checkpoint(session)
        let atlas=try NativeCityMapAtlas.load(),warp=initial.recoveryWarp
        var maxResidual=0.0,owners=[189],peak=4,matched=0,stop=false
        for (i,row) in w.rows.enumerated(){
            let prior=session.readout.snapshot,r=row.command
            try require([0.0,0.4].contains(r.throttle)&&[0.0,0.4].contains(r.brake)&&[-1.0,0.0,1.0].contains(r.steer)&&r.handbrake==0 && !r.nitro,"exact source digital inputs")
            touch.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
            if steer != r.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if r.steer != 0{try require(touch.begin(902,control:r.steer<0 ? .left:.right,point:point),"actual arrow touch")};steer=r.steer}
            let step=try need(session.advance(at:1000+Double(i+1)*dt,run:run),"actual Stage callback")
            if step.committed==0{
                let fault=try need(session.routeStopEvidence,"actual typed stage refusal")
                print("DRY_WEST_CONNECTOR_ACTUAL_REFUSAL tick=\(i+1) matched=\(matched) originalExpected=\(w.old134Refusal.tick) fault=\(fault) maxResidual=\(maxResidual) owners=\(owners)")
                try require(fault.committedTick==i&&step.readout.snapshot==prior&&session.activeRun==nil&&handlers.currentLease()==nil&&session.physicalOwnerForHost==owner,"actual refusal atomic")
                if i+1==w.old134Refusal.tick{try require(fault.stage == .admission&&fault.cause=="CityHeliosAdmissionError.unsupportedFootprint"&&fault.footprint?.missing==w.old134Refusal.missing,"exact expected source boundary");print("DRY_WEST_CONNECTOR_EXPECTED_BOUNDARY_PASS prior134Matched=\(matched) newOwnersNotAdmitted=true")}
                else{print("DRY_WEST_CONNECTOR_EARLIER_BLOCKER honestNegative=true")}
                stop=true;break
            }
            try require(step.committed==1&&step.discarded==0&&step.due==1&&step.readout.phase == .running,"actual one callback")
            _=audit.checkpoint(session)
            let s=step.readout.snapshot,p=s.pose.body,q=row.state,id=try CityTileGrid.owner(p.x,p.z),window=step.readout.physicsTileIDs
            if owners.last != id{owners.append(id)}
            peak=max(peak,window.count)
            try require(s.ticks==i+1&&id==q.owner&&s.recoveryWarp==warp&&s.ground.kind == .terrain&&q.ground=="terrain"&&s.wallHistory.gameHits==q.hits&&s.streetHistory.total==q.streetTotal&&s.streetHistory.active.map(\.id)==q.streetActive&&s.trafficHistory?.destroyed==q.trafficDestroyed&&s.closePasses==q.closePasses&&s.pose.reverse==q.reverse&&s.pose.gear==q.gear&&p.airborne==q.airborne&&session.physicalOwnerForHost==owner&&step.readout.physicsHeightBytes==window.count*6724&&peak<=4,"actual source discrete mismatch tick \(i+1)")
            for (n,v) in zip([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,s.pose.yawRate,s.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){let residual=abs(n-v);try require(residual<=max(2e-12,abs(v)*2e-13),"actual native source mismatch tick \(i+1) n=\(n) expected=\(v)");maxResidual=max(maxResidual,residual)}
            let map=try NativeCityMapSnapshot(x:p.x,z:p.z,azimuth:p.azimuth,tick:s.ticks,sealed:domain.tileIDs,resident:window,atlas:atlas)
            try require(map.tile==q.owner&&map.district==q.district&&atlas.zone(p.x,p.z)==q.zone&&map.point==NativeCityMapPoint(p.x+1080,p.z+1080),"original map marker")
            let halo=try Set([-9.0,9.0].flatMap{dx in try [-9.0,9.0].map{dz in try CityTileGrid.owner(p.x+dx,p.z+dz)}}).sorted()
            try require(halo==row.sourceFootprint,"literal source halo")
            audit.unchanged(session);matched+=1
        }
        try require(stop,"baseline unexpectedly drove unadmitted owners")
        try session.retire();try require(session.readout.phase == .retired&&session.readout.physicsHeightBytes==0 && !session.presentationAvailable,"actual complete Stage retirement");audit.retired(session)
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
