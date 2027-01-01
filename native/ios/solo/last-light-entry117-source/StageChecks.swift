import Foundation
@testable import City116117Halo
@main @MainActor enum CheckSourceEvent {
    enum Failure:Error {case check(String)}
    static func test(_ ok:Bool,_ reason:String)throws{if !ok{throw Failure.check(reason)}}
    static func need<T>(_ x:T?,_ reason:String)throws->T{guard let x else{throw Failure.check(reason)};return x}
    struct Tape:Decodable {
        struct Entry:Decodable {let pose:[Double],warp:Int,observation:LightDriverObservation}
        struct Row:Decodable {let prior:[Double],pose:[Double],owner:Int,rank:Int,overdrive:Double,refill:Double,priorControls:[Double],controls:[Double]}
        let before:LightDriverObservation,entry:Entry,rows:[Row],repeatedRank2SameTick:Bool
    }
    static func main()throws{
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let raw=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2]))
        try test(CityArchiveDigest.hex(raw)=="189db3181c9ede19c9c0f1cc87688d11a42e342fb7e5ca7175cff447737a3088","foreign JS source witness")
        let tape=try JSONDecoder().decode(Tape.self,from:raw)
        try test(tape.rows.count==560 && tape.repeatedRank2SameTick && tape.rows[530].rank==1 && tape.rows[531].rank==2 && tape.rows[531].overdrive==0.063 && tape.rows[531].refill==0.55 && tape.rows[551].owner==116,"source seam")
        let ph=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),hRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let legacy=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        try test(CityExpandedWorldDomain.product == .extended48 && !CityTileGrid.asterionSceneIDs.contains(116) && !CityTileGrid.asterionSceneIDs.contains(117),"product changed")
        for domain:CityExpandedWorldDomain in [.source153Halo,.source116117Halo] {
            let extended=domain == .source116117Halo
            let physical=try CityHeliosPhysicalResourcesX44.load(root:ph,domain:domain,heightRoot:hRoot)
            let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:hRoot)
            try test(archive.tileIDs.count==(extended ? 52:50) && archive.scope.haloOnlyIDs==(extended ? Set([116,117,153]):Set([153])),"wrong domain")
            if extended {
                let scope=try CityHeliosAdmission.Scope(archive:archive),contact=try CityContactOwner(archive:archive,capacity:4),lease=contact.begin()
                let ids=[116,117,134,135],window=try need(contact.admit(ids,lease:lease),"halo not resident")
                try test(try CityHeliosAdmission.wanted(x:-3,z:tape.rows[531].prior[1],current:[134,135,152,153],scope:scope)==ids,"next exact halo")
                try test(try window.baseHeight(x:-3,z:-241)==0 && window.baseHeight(x:0.1,z:-241)==0,"remote halo shore height")
                let checkpoint=try CityCheckpointKernel(archive:archive,referenceTrig:.node24LinuxX64)
                // No center even at the clear road, actual reef-water section, rock,
                // or lock. Floor and Recover are refused, not approximated.
                for (x,z) in [(-3.0,-241.0),(3,-241),(-3,-300),(3,-300),(-83.93385148467496,-275.40298770880327),(86.3939884249121,-271.9188611465506),(-12.7,-290),(12.7,-290)]{
                    do{_=try CityHeliosAdmission.wanted(x:x,z:z,current:ids,scope:scope);throw Failure.check("halo center admitted")}catch CityHeliosAdmissionError.unsupportedFootprint{}
                    do{_=try contact.floor(x:x,z:z,altitude:10,lease:lease);throw Failure.check("halo floor admitted")}catch CityContactError.unsupportedScope{}
                    do{try checkpoint.admitRampClearPoint(x,z);throw Failure.check("halo Recover admitted")}catch CityCheckpointError.unsupportedScope{}
                }
                let street=try CityStreetResponseOwner(archive:archive,capacity:4,referenceTrig:.node24LinuxX64),sl=street.begin()
                _=try street.admit(ids,lease:sl)
                for id in [1913,1914,1915,1916,1917,1918,1919,1920,1921,1922,1923,1924,5842,5843,5844,5845,8001,8002,9303,9304,9305,9306,9307,9308,9309,9310,9311,9312,9313,9314,9315,9316,9317,9318,9319,9320,9321,9322,11256,11257] {
                    let o=try need(archive.streetCollider(id),"missing exact prop")
                    try test(archive.scope.extraSeal?.refusesStreetContact(id:id,kind:o.kind)==true && !CityLightPropContactSeal.accepts(id:id,kind:o.kind),"new street entitlement \(id)")
                    let body=CityStreetVehicleBody(support:.init(x:o.x,z:o.z,altitude:o.y,mx:0,mz:-12,v:12,vx:0,azimuth:0,airborne:false,loose:0,kerbLift:0,heaveRate:0,deflection:0,strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false),yawRate:0,airY:0)
                    do{_=try street.tick(body,time:2,lease:sl);throw Failure.check("halo street center contact admitted")}catch CityStreetResponseError.unsupportedScope{}
                    try test(try street.snapshot(lease:sl)==CityStreetHistory(),"refusal mutated street ledger")
                }
                let wall=try CityGroundedWallResponseOwner(archive:archive,capacity:4,referenceTrig:.node24LinuxX64),wallLease=wall.begin()
                _=try wall.admit(ids,lease:wallLease)
                for id in [273,274,275,699,700,707,708,1274,1275,1276,1277,1278,1279]{
                    let collider=try need(archive.staticCollider(id),"missing exact static")
                    let center=try CityTileGrid.owner(collider.x,collider.z)
                    try test(archive.scope.extraSeal?.qualifiedGroundedFace(collider,owner:center)==false,"new grounded wall entitlement")
                    if id>=1274 {try test(collider.districtFixture=="reef-lock","reef-lock identity lost")}
                    let y=try window.baseHeight(x:collider.x,z:collider.z)
                    let state=CityWallState(body:.init(x:collider.x,z:collider.z,altitude:y,mx:5,mz:0,azimuth:0,s:15,yawRate:0,rollRate:0,pitchRate:0,airV:0,airborne:false,reverse:false,tumbleRoll:0,tumblePitch:0,bankRate:0,endRate:0),history:.fresh)
                    do{_=try wall.candidate(state,previousY:y,lease:wallLease);throw Failure.check("halo wall response admitted")}catch CityContactError.unsupportedScope{}

                }
                try test(contact.retire(lease) && !contact.accepts(window) && street.retire(sl) && wall.retire(wallLease),"stale halo")
                print("SHORE_HALO_GUARDS_PASS centerFloorRecoverRefusals=24 staticUnqualified=13 actualWallCenterRefusals=13 actualStreetCenterRefusals=40 ledgerUnchanged=true reefLockTyped=6 product48=true")
                do{_=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest);throw Failure.check("generic orbit admitted")}catch CityTileError.unsupportedSource{}
                do{_=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest);throw Failure.check("generic drawable admitted")}catch CityTileError.unsupportedSource{}
            }
            let session=try CityHeliosProductSession.qualificationForSourceEventHost(legacy.stageAssets,physical:physical,before:tape.before,entry:tape.entry.observation,streamDigest:stream,digest:digest)
            let handlers=try need(session.handlers(),"missing handlers")
            try test(session.confirmAttachment(true),"detached");session.setFocused(true);session.certifyLayout(true)
            let run=try session.resume(),p0=NativeInputPoint(x:100,y:100),owner=session.physicalOwnerForHost,warp=session.readout.snapshot.recoveryWarp
            var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),peak=0,stop=0,first134=0,checks=0,exact=0,residual=0.0,extraChecks=0,extraExact=0,extraResidual=0.0
            try test(touch.begin(900,control:.gas,point:p0),"touch start");touch.move(900,point:p0,over:.gas)
            let base=try need(session.advance(at:1000,run:run),"base")
            try test(base.committed==0 && session.readout.snapshot.ticks==0 && session.readout.snapshot.pose.body.x == -3 && session.readout.snapshot.pose.body.z == -104 && warp==1,"wrong host source slot")
            for (i,row) in tape.rows.enumerated(){
                let prior=session.readout.snapshot,priorTrace=session.sourceEventTraceForHost
                let step=try need(session.advance(at:1000+Double(i+1)*TickClock.stepSeconds,run:run),"nil callback")
                let trace=session.sourceEventTraceForHost
                if step.committed==0{
                    print("STAGE_REFUSED extended=",extended,"tick=",i+1,"evidence=",String(describing:session.routeStopEvidence),"prior=",prior.pose.body.x,prior.pose.body.z,prior.pose.body.v,"refillCommits=",trace.refillCommits)
                    let fault=try need(session.routeStopEvidence,"missing fault"),eventFault=try need(trace.rejected,"missing event retirement")
                    try test((extended ? i+1==552:i+1==532) && fault.committedTick==i && prior==step.readout.snapshot && session.activeRun==nil && handlers.currentLease()==nil,"unexpected refusal")
                    try test(trace.last==priorTrace.last && trace.committed==i && trace.attempted==i+1 && trace.refillCommits==priorTrace.refillCommits &&
                             eventFault.fault == .motionRefused && eventFault.disposition == .refusedNoEffect && eventFault.lastVerifiedPhysicalTick==i,"event commit changed on refusal")
                    let attempt=try need(trace.rejectedAttempt,"missing refused event attempt")
                    let fp=try need(fault.footprint,"missing footprint")
                    if extended{
                        try test(fault.stage == .physics && fp.owner==134 && fp.missing.isEmpty && attempt.rank==2 && attempt.overdrive==0.063 && attempt.event.refill==0 && trace.refillCommits==1,"wrong center boundary refusal")
                    }else{
                        try test(fault.stage == .admission && fault.cause.contains("unsupportedFootprint") && fp.owner==134 && fp.required==[116,117,134,135] && fp.missing==[116,117] && attempt.rank==2 && attempt.overdrive==0.063 && attempt.event.refill==0.55 && trace.refillCommits==0,"old rank2 event incorrectly applied")
                    }
                    try test(session.advance(at:2000,run:run)==nil && session.sourceEventTraceForHost==trace,"stale run advanced or repeated reward")
                    do{_=try session.resume();throw Failure.check("retired oracle resumed")}catch CityHeliosProductSession.Failure.ineligible{}
                    do{try session.restart();throw Failure.check("retired oracle restarted")}catch SourceLightHostError.unsupported{}
                    try test(session.sourceEventTraceForHost==trace,"resume/restart mutated trace")
                    print("ORACLE_RETIRED_RETRY_GUARDS_PASS extended=\(extended) staleCallback=true resumeRefused=true restartRefused=true receiptUnchanged=true")
                    stop=i+1;break
                }
                let s=step.readout.snapshot,p=s.pose.body,values=[p.x,p.z,p.altitude,p.azimuth,p.v,s.pose.s,p.mx,p.mz,s.pose.yawRate]
                let d=s.controls.drivetrain,a=s.controls.assists,controls=[a.tank,a.empty ? 1:0,d.torque,d.axleTorque,d.rpm,Double(d.gear),d.shift,a.boost,a.nitro]
                let id=try CityTileGrid.owner(p.x,p.z),window=step.readout.physicsTileIDs
                peak=max(peak,window.count)
                try test(step.committed==1 && step.discarded==0 && step.due==1 && s.ticks==i+1 && row.owner==id && window.count<=4 && step.readout.physicsHeightBytes==window.count*6724 && owner==session.physicalOwnerForHost && s.recoveryWarp==warp && !p.airborne && s.wallHistory.gameHits==0 && s.streetHistory.total==0 && s.trafficHistory?.destroyed==0 && s.ground.kind == .terrain,"source discrete tick \(i+1)")
                if id==134 && first134==0{first134=i+1;try test(first134==180,"wrong first134")}
                for (v,w) in zip(values,row.pose){checks+=1;if v.bitPattern==w.bitPattern{exact+=1};residual=max(residual,abs(v-w));try test(abs(v-w)<=max(2e-12,abs(w)*2e-13),"source pose mismatch tick \(i+1) \(v) vs \(w)")}
                for (v,w) in zip(controls,row.controls){extraChecks+=1;if v.bitPattern==w.bitPattern{extraExact+=1};extraResidual=max(extraResidual,abs(v-w));try test(abs(v-w)<=max(2e-12,abs(w)*2e-13),"source controls mismatch tick \(i+1) \(v) vs \(w)")}
                let applied=try need(trace.last,"missing actual committed event receipt")
                try test(applied.tick==s.ticks && applied.effects.rank==row.rank && applied.effects.overdrive==row.overdrive && applied.effects.event.refill==row.refill && applied.actualTorque==d.torque && applied.actualAxleTorque==d.axleTorque && trace.committed==s.ticks && trace.attempted==s.ticks && trace.refillCommits==(i>=531 ? 1:0),"wrong commit effect")
                if i+1==531 {
                    do{_=try session.recover(run:run);throw Failure.check("source event fixture Recover admitted")}catch SourceLightHostError.unsupported{}
                    try test(session.readout.snapshot==s && session.sourceEventTraceForHost==trace && handlers.currentLease()==run,"blocked Recover affected stage")
                }
                if i+1==532{
                    try test(applied.tankBefore==row.priorControls[0] && applied.tankAfterRefill==1 && !applied.emptyAfterRefill && a.tank==1 && applied.effects.event.refill==0.55,"actual pre-motion cap/refill")
                    print("RANK2_COMMITTED tick=532 tankBefore=\(applied.tankBefore) refill=\(applied.effects.event.refill) cappedTank=\(applied.tankAfterRefill) torque=\(d.torque) axleTorque=\(d.axleTorque) x=\(p.x) z=\(p.z) v=\(p.v)")
                }
                try test(!session.presentationAvailable && handlers.currentLease()==run && !archive.scope.haloOnlyIDs.contains(id),"unexpected drawable or halo center")
            }
            try test(stop==(extended ? 552:532) && first134==180 && peak==4 && session.readout.snapshot.ticks==stop-1,"incomplete")
            try session.retire()
            print("NATIVE_SOURCE_EVENT_STAGE_PASS extended=\(extended) lockedSlot=true nativeTravel=false nativeMode=false ticks=\(stop-1) first134=180 peak=\(peak) poseChecks=\(checks) poseExact=\(exact) poseMaxResidual=\(residual) controlsChecks=\(extraChecks) controlsExact=\(extraExact) controlsResidual=\(extraResidual) refusalCallback=\(stop) staleRunRejected=true drawable=false")
        }
    }
}
