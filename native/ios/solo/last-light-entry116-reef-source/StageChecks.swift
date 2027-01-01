import Foundation
@testable import City116ReefCorridor
@main @MainActor enum CheckSourceEvent {
    enum Failure:Error {case check(String)}
    static func test(_ ok:Bool,_ reason:String)throws{if !ok{throw Failure.check(reason)}}
    static func need<T>(_ x:T?,_ reason:String)throws->T{guard let x else{throw Failure.check(reason)};return x}
    struct Tape:Decodable {
        struct Entry:Decodable {let pose:[Double],warp:Int,observation:LightDriverObservation}
        struct Checkpoint:Decodable {let x,z,azimuth,s:Double}
        struct Row:Decodable {let prior:[Double],pose:[Double],owner:Int,rank:Int,overdrive:Double,refill:Double,priorControls:[Double],controls:[Double],depth,probeDepth,reefBoundary,grip,loose:Double,region:Int,recovery:Checkpoint?,gateEnabled:Bool,postQueries:[Int],postTouches:[Int],weather:Bool,streetHits:Int,wallHits:Int,airborne:Bool,ground:[Double],ramp:Bool,structure:Bool}
        let before:LightDriverObservation,entry:Entry,rows:[Row],repeatedRank2SameTick:Bool
    }
    static func main()throws{
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let raw=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2]))
        try test(CityArchiveDigest.hex(raw)=="db74cdee8046234e755e1a5834caa6c0f8abacb565166166c6173d588d08292d","foreign JS source witness")
        let tape=try JSONDecoder().decode(Tape.self,from:raw)
        try test(tape.rows.count==810 && tape.repeatedRank2SameTick && tape.rows[530].rank==1 && tape.rows[531].rank==2 && tape.rows[531].overdrive==0.063 && tape.rows[531].refill==0.55 && tape.rows[551].owner==116 && tape.rows[626].probeDepth==0 && tape.rows[627].depth==0 && tape.rows[627].probeDepth>0 && tape.rows[644].depth>0 && tape.rows[693].depth==1 && tape.rows[767].pose[1]>=(-351) && tape.rows[768].pose[1]<(-351),"source seam")
        let ph=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),hRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let legacy=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        try test(CityExpandedWorldDomain.product == .extended48 && !CityTileGrid.asterionSceneIDs.contains(116) && !CityTileGrid.asterionSceneIDs.contains(117),"product changed")
        for domain:CityExpandedWorldDomain in [.source153Halo,.source116117Halo,.source116DryCorridor,.source116ReefCorridor] {
            let extended=domain != .source153Halo,dry=domain == .source116DryCorridor,reef=domain == .source116ReefCorridor
            let corridor=dry || reef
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
                let negatives:[(Double,Double)] = reef ? [(3,-241),(3,-300),(-83.93385148467496,-275.40298770880327),(86.3939884249121,-271.9188611465506),(-12.7,-290),(12.7,-290),(-4.0001,-300),(-1.9999,-300),(-3,-351.0001),(-3,-359.9)] : dry ? [(3,-241),(-3,-300),(3,-300),(-83.93385148467496,-275.40298770880327),(86.3939884249121,-271.9188611465506),(-12.7,-290),(12.7,-290),(-4.0001,-250),(-1.9999,-250),(-3,-276.0001),(-3,-284.9)] : [(-3.0,-241.0),(3,-241),(-3,-300),(3,-300),(-83.93385148467496,-275.40298770880327),(86.3939884249121,-271.9188611465506),(-12.7,-290),(12.7,-290)]
                for (x,z) in negatives{
                    do{_=try CityHeliosAdmission.wanted(x:x,z:z,current:ids,scope:scope);throw Failure.check("halo center admitted")}catch CityHeliosAdmissionError.unsupportedFootprint{}
                    do{_=try contact.floor(x:x,z:z,altitude:10,lease:lease);throw Failure.check("halo floor admitted")}catch CityContactError.unsupportedScope{}
                    do{try checkpoint.admitRampClearPoint(x,z);throw Failure.check("halo Recover admitted")}catch CityCheckpointError.unsupportedScope{}
                    if corridor {
                        do{_=try contact.insideSolid(x:x,y:0.7,z:z,margin:2.5,lease:lease);throw Failure.check("halo occupancy invented")}catch CityContactError.unsupportedScope{}
                    }
                }
                if reef {
                    for x in [-3.0,3.0]{
                        do{_=try CityHeliosAdmission.wanted(x:x,z:-360.0001,current:ids,scope:scope);throw Failure.check("unknown next owner admitted")}catch CityHeliosAdmissionError.unsupportedFootprint{}
                        do{_=try window.baseHeight(x:x,z:-360.0001);throw Failure.check("unknown next owner invented height")}catch CityTileError.unavailableTile{}
                    }
                    try test(!archive.tileIDs.contains(98) && !archive.tileIDs.contains(99),"next owners silently included")
                    print("NEXT_OWNER_SCOPE_GUARDS_PASS owners98and99AdmissionAndHeightRefused=4")
                }
                if corridor {
                    let positives:[(Double,Double)]=reef ? [(-4,-351),(-2,-351),(-3,-340),(-3,-300),(-3,-276),(-3,-240.0001)]:[(-4.0,-276.0),(-2,-276),(-3,-250),(-3,-240.0001)]
                    for (x,z) in positives{
                        let f=try contact.floor(x:x,z:z,altitude:0,lease:lease)
                        let walls=try window.wallCandidateIDs(x:x,z:z)
                        try test(f.kind == .terrain && f.y==0 && f.gx==0 && f.gz==0 && walls.isEmpty,"dry source floor")
                        try test(try !contact.insideSolid(x:x,y:0.7,z:z,margin:5,lease:lease),"dry source occupancy")
                        try test(try CityHeliosAdmission.wanted(x:x,z:z,current:ids,scope:scope)==ids,"dry source center denied")
                        do{try checkpoint.admitRampClearPoint(x,z);throw Failure.check("dry corridor actual Recover admitted")}catch CityCheckpointError.unsupportedScope{}
                    }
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
                if reef {
                    for x in [-4.0,-3.0,-2.0]{
                        // Exact original 8001 query in the new reef corridor.
                        // A direct owner has NO authenticated inactive-gate witness.
                        let body=CityStreetVehicleBody(support:.init(x:x,z:-340,altitude:0,mx:0,mz:-12,v:12,vx:0,azimuth:0,airborne:false,loose:0,kerbLift:0,heaveRate:0,deflection:0,strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false),yawRate:0,airY:0)
                        do{_=try street.tick(body,time:2,lease:sl);throw Failure.check("unverified/active gate context skipped")}catch CityStreetResponseError.unsupportedSite(8001){}
                        try test(try street.snapshot(lease:sl)==CityStreetHistory(),"unverified gate changed ledger")
                    }
                    let stopped=CityStreetVehicleBody(support:.init(x:3,z:-340,altitude:0,mx:0,mz:0,v:0,vx:0,azimuth:0,airborne:false,loose:0,kerbLift:0,heaveRate:0,deflection:0,strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false),yawRate:0,airY:0)
                    do{_=try street.tick(stopped,time:2,lease:sl);throw Failure.check("stationary owner117 admitted")}catch CityStreetResponseError.unsupportedScope{}
                    try test(try street.snapshot(lease:sl)==CityStreetHistory(),"stationary halo changed ledger")
                    print("INACTIVE_POST_CONTEXT_NEGATIVES_PASS id=8001 noWitnessRefusals=3 unknownStationary117Refused=true ledgerUnchanged=true")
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
                if corridor{
                    let oldWindow=try need(contact.admit([151,152,169,170],lease:lease),"prior152 cohort missing")
                    let device=try contact.floor(x:-114.92900347487631,z:8.84514789085763,altitude:5.292413666999181,lease:lease)
                    try test(device.kind == .terrain && device.y==5.292413666999181 && device.gx == -0.04689957518476806 && device.gz==0.12617259107191625,"prior actual user floor changed")
                    try test(try oldWindow.streetDistance(x:-114.92900347487631,z:8.84514789085763)==5.0709965251236895,"prior user street changed")
                    do{_=try contact.floor(x:-1.59,z:-80,altitude:0,lease:lease);throw Failure.check("prior Sunrise guard changed")}catch CityContactError.unsupportedScope{}
                    try test(try contact.floor(x:-1.61,z:-80,altitude:0,lease:lease).kind == .terrain,"prior Sunrise guard overreaches")
                    do{try checkpoint.admitRampClearPoint(-0.69,-80);throw Failure.check("prior Sunrise Recover guard changed")}catch CityCheckpointError.unsupportedScope{}
                    try checkpoint.admitRampClearPoint(-0.71,-80)
                    do{_=try contact.floor(x:-54,z:-94,altitude:0.4,lease:lease);throw Failure.check("prior basin guard changed")}catch CityContactError.unsupportedScope{}
                    print("PRIOR_152_REGRESSION_PASS actualUserFloor=\(device.y) SunriseShell=true SunriseRecover=true priorPoolRefused=true")
                }
                try test(contact.retire(lease) && !contact.accepts(window) && street.retire(sl) && wall.retire(wallLease),"stale halo")
                print("SHORE_SCOPE_GUARDS_PASS domain=\(domain) centerFloorRecoverRefusals=\(negatives.count*3) forbiddenOccupancyRefusals=\(corridor ? negatives.count:0) corridorPositiveAndRecoverDenied=\(reef ? 6:(dry ? 4:0)) staticUnqualified=13 actualWallCenterRefusals=13 actualStreetCenterRefusals=40 ledgerUnchanged=true reefLockTyped=6 product48=true")
                do{_=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest);throw Failure.check("generic orbit admitted")}catch CityTileError.unsupportedSource{}
                do{_=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest);throw Failure.check("generic drawable admitted")}catch CityTileError.unsupportedSource{}
            }
            let session=try CityHeliosProductSession.qualificationForSourceEventHost(legacy.stageAssets,physical:physical,before:tape.before,entry:tape.entry.observation,streamDigest:stream,digest:digest)
            let handlers=try need(session.handlers(),"missing handlers")
            try test(session.confirmAttachment(true),"detached");session.setFocused(true);session.certifyLayout(true)
            let run=try session.resume(),p0=NativeInputPoint(x:100,y:100),owner=session.physicalOwnerForHost,warp=session.readout.snapshot.recoveryWarp
            var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),peak=0,stop=0,first134=0,first116=0,checks=0,exact=0,residual=0.0,extraChecks=0,extraExact=0,extraResidual=0.0,checkpointWords=0,checkpointExact=0,newDryCheckpoint=0,postCommits=0,depthChecks=0,depthExact=0,firstWet=0,firstFull=0
            let expectedStop=reef ? 769:(dry ? 628 : (extended ? 552:532))
            try test(touch.begin(900,control:.gas,point:p0),"touch start");touch.move(900,point:p0,over:.gas)
            let base=try need(session.advance(at:1000,run:run),"base")
            try test(base.committed==0 && session.readout.snapshot.ticks==0 && session.readout.snapshot.pose.body.x == -3 && session.readout.snapshot.pose.body.z == -104 && warp==1,"wrong host source slot")
            for (i,row) in tape.rows.enumerated(){
                let prior=session.readout.snapshot,priorTrace=session.sourceEventTraceForHost
                let step=try need(session.advance(at:1000+Double(i+1)*TickClock.stepSeconds,run:run),"nil callback")
                let trace=session.sourceEventTraceForHost
                if step.committed==0{
                    print("STAGE_REFUSED domain=",domain,"tick=",i+1,"evidence=",String(describing:session.routeStopEvidence),"prior=",prior.pose.body.x,prior.pose.body.z,prior.pose.body.v,"refillCommits=",trace.refillCommits)
                    let fault=try need(session.routeStopEvidence,"missing fault"),eventFault=try need(trace.rejected,"missing event retirement")
                    try test(i+1==expectedStop && fault.committedTick==i && prior==step.readout.snapshot && session.activeRun==nil && handlers.currentLease()==nil,"unexpected refusal")
                    try test(trace.last==priorTrace.last && trace.committed==i && trace.attempted==i+1 && trace.refillCommits==priorTrace.refillCommits && trace.sourceInactivePostCommits==priorTrace.sourceInactivePostCommits &&
                             eventFault.fault == .motionRefused && eventFault.disposition == .refusedNoEffect && eventFault.lastVerifiedPhysicalTick==i,"event commit changed on refusal")
                    let attempt=try need(trace.rejectedAttempt,"missing refused event attempt")
                    let fp=try need(fault.footprint,"missing footprint")
                    if extended{
                        try test(fault.stage == .physics && fault.cause.contains("unsupportedScope") && fp.owner==(corridor ? 116:134) && fp.missing.isEmpty && attempt.rank==2 && attempt.overdrive==0.063 && attempt.event.refill==0 && trace.refillCommits==1,"wrong center/dry boundary refusal")
                        if dry {try test(prior.pose.body.z>=(-276) && row.pose[1]<(-276) && row.depth==0 && row.probeDepth>0 && row.rank==2,"wrong source dry envelope")}
                        if reef {
                            let future=[try CityTileGrid.owner(-3,row.pose[1]-9),try CityTileGrid.owner(3,row.pose[1]-9)]
                            try test(prior.pose.body.z>=(-351) && row.pose[1]<(-351) && row.depth==1 && row.probeDepth==1 && row.rank==2 && future==[98,99],"wrong source reef support envelope")
                        }
                    }else{
                        try test(fault.stage == .admission && fault.cause.contains("unsupportedFootprint") && fp.owner==134 && fp.required==[116,117,134,135] && fp.missing==[116,117] && attempt.rank==2 && attempt.overdrive==0.063 && attempt.event.refill==0.55 && trace.refillCommits==0,"old rank2 event incorrectly applied")
                    }
                    try test(session.advance(at:2000,run:run)==nil && session.sourceEventTraceForHost==trace,"stale run advanced or repeated reward")
                    do{_=try session.resume();throw Failure.check("retired oracle resumed")}catch CityHeliosProductSession.Failure.ineligible{}
                    do{try session.restart();throw Failure.check("retired oracle restarted")}catch SourceLightHostError.unsupported{}
                    try test(session.sourceEventTraceForHost==trace,"resume/restart mutated trace")
                    print("ORACLE_RETIRED_RETRY_GUARDS_PASS domain=\(domain) staleCallback=true resumeRefused=true restartRefused=true receiptUnchanged=true")
                    stop=i+1;break
                }
                let s=step.readout.snapshot,p=s.pose.body,values=[p.x,p.z,p.altitude,p.azimuth,p.v,s.pose.s,p.mx,p.mz,s.pose.yawRate]
                let d=s.controls.drivetrain,a=s.controls.assists,controls=[a.tank,a.empty ? 1:0,d.torque,d.axleTorque,d.rpm,Double(d.gear),d.shift,a.boost,a.nitro]
                let id=try CityTileGrid.owner(p.x,p.z),window=step.readout.physicsTileIDs
                peak=max(peak,window.count)
                try test(step.committed==1 && step.discarded==0 && step.due==1 && s.ticks==i+1 && row.owner==id && window.count<=4 && step.readout.physicsHeightBytes==window.count*6724 && owner==session.physicalOwnerForHost && s.recoveryWarp==warp && !p.airborne && s.wallHistory.gameHits==0 && s.streetHistory.total==0 && s.trafficHistory?.destroyed==0 && s.ground.kind == .terrain,"source discrete tick \(i+1)")
                if id==134 && first134==0{first134=i+1;try test(first134==180,"wrong first134")}
                if id==116 && first116==0{first116=i+1;try test(corridor && first116==552,"wrong first116")}
                if id==116{
                    try test(corridor && archive.scope.allowsCorridor116(x:p.x,z:p.z) && row.grip==1 && row.loose==0 && p.loose==0 && row.region==1 &&
                        !row.weather && !row.gateEnabled && !row.airborne && !row.ramp && !row.structure && row.streetHits==0 && row.wallHits==0 && row.ground==[s.ground.y,s.ground.gx,s.ground.gz],"actual source road violated")
                    if dry{try test(row.depth==0 && row.probeDepth==0,"dry environmental support violated")}
                    // TEST ONLY original environmental signal computed from
                    // actual committed native coordinates, never a renderer.
                    func environmentDepth(_ x:Double,_ z:Double)->Double{
                        let a=abs(x)-352+32,b=abs(z+840)-550+32
                        let d=max(0,b)+min(max(a,b),0)-32
                        let t=min(1,max(0,(d+20)/25))
                        return 1-t*t*(3-2*t)
                    }
                    for (d,v) in [(environmentDepth(p.x,p.z),row.depth),(environmentDepth(p.x,p.z-9),row.probeDepth)] {
                        depthChecks+=1;if d.bitPattern==v.bitPattern{depthExact+=1}
                        try test(d.bitPattern==v.bitPattern,"environmental source observation mismatch")
                    }
                    if row.depth>0 && firstWet==0{firstWet=i+1;try test(reef && firstWet==645,"wrong first environmental wet");print("ACTUAL_REEF_ENVIRONMENT_OBSERVED tick=645 depth=\(row.depth) clearGrip=\(row.grip) noRenderer=true")}
                    if row.depth==1 && firstFull==0{firstFull=i+1;try test(reef && firstFull==694,"wrong first full depth");print("ACTUAL_FULL_REEF_DEPTH_OBSERVED tick=694 depth=1 clearGrip=1 noRenderer=true")}
                }
                let beforePoint=prior.checkpointHistory?.point,point=s.checkpointHistory?.point
                if let original=row.recovery {
                    let actual=try need(point,"native checkpoint not acquired")
                    let v=[actual.x,actual.z,actual.azimuth,actual.s ?? -1],b=[original.x,original.z,original.azimuth,original.s]
                    for (x,y) in zip(v,b){checkpointWords+=1;if x.bitPattern==y.bitPattern{checkpointExact+=1};try test(x.bitPattern==y.bitPattern,"source checkpoint mismatch tick \(i+1)")}
                    if id==116 && point != beforePoint{newDryCheckpoint+=1;try test([571,621,669,715,759].contains(i+1),"unexpected source checkpoint tick");print("SHORE_CHECKPOINT_ACQUIRED tick=\(i+1) x=\(actual.x) z=\(actual.z) s=\(actual.s ?? -1) actualRecover=false")}
                }else{try test(point==nil,"unexpected checkpoint")}
                try test(s.checkpointHistory?.clock==s.pose.time,"checkpoint clock")
                for (v,w) in zip(values,row.pose){checks+=1;if v.bitPattern==w.bitPattern{exact+=1};residual=max(residual,abs(v-w));try test(abs(v-w)<=max(2e-12,abs(w)*2e-13),"source pose mismatch tick \(i+1) \(v) vs \(w)")}
                for (v,w) in zip(controls,row.controls){extraChecks+=1;if v.bitPattern==w.bitPattern{extraExact+=1};extraResidual=max(extraResidual,abs(v-w));try test(abs(v-w)<=max(2e-12,abs(w)*2e-13),"source controls mismatch tick \(i+1) \(v) vs \(w)")}
                let applied=try need(trace.last,"missing actual committed event receipt")
                try test(applied.tick==s.ticks && applied.effects.rank==row.rank && applied.effects.overdrive==row.overdrive && applied.effects.event.refill==row.refill && applied.actualTorque==d.torque && applied.actualAxleTorque==d.axleTorque && trace.committed==s.ticks && trace.attempted==s.ticks && trace.refillCommits==(i>=531 ? 1:0),"wrong commit effect")
                let count=row.postQueries.filter{$0==8001}.count
                try test(applied.sourceInactivePostQueries==count && row.postTouches.isEmpty && !row.gateEnabled,"inactive source marker receipt mismatch tick \(i+1)")
                postCommits+=count
                try test(trace.sourceInactivePostCommits==postCommits,"inactive query count changed without commit")
                if count>0 {try test(reef && (740...757).contains(i+1) && s.streetHistory.total==0 && s.streetEffects.isEmpty,"unexpected marker contact")}
                if i+1==740 || i+1==757 {print("ACTUAL_INACTIVE_POST_QUERY tick=\(i+1) id8001=\(count) cumulative=\(trace.sourceInactivePostCommits) nativeStreetHits=\(s.streetHistory.total)")}
                if i+1==531 || (corridor && i+1==expectedStop-1) {
                    do{_=try session.recover(run:run);throw Failure.check("source event fixture Recover admitted")}catch SourceLightHostError.unsupported{}
                    try test(session.readout.snapshot==s && session.sourceEventTraceForHost==trace && handlers.currentLease()==run,"blocked Recover affected stage")
                    if corridor && i+1==expectedStop-1{
                        let contact=try CityContactOwner(archive:archive,capacity:4),lease=contact.begin()
                        let recoveryWindow=try need(contact.admit(window,lease:lease),"actual dry residency unavailable")
                        let checkpoint=try CityCheckpointKernel(archive:archive,referenceTrig:.node24LinuxX64)
                        do{_=try checkpoint.select(p,history:try need(s.checkpointHistory,"missing actual checkpoint"),window:recoveryWindow,
                            floor:{_,_ in throw Failure.check("dry Recover read floor")},insideSolid:{_,_,_ in throw Failure.check("dry Recover read solids")})
                            throw Failure.check("dry checkpoint selection admitted")
                        }catch CityCheckpointError.unsupportedScope{}
                        try test(contact.retire(lease),"dry selection lease")
                        print("ACTUAL_SHORE_CHECKPOINT_NOT_RECOVERABLE tick=\(i+1) selectionRejectedBeforeQuery=true activeStageRecoverDenied=true")
                    }
                }
                if i+1==532{
                    try test(applied.tankBefore==row.priorControls[0] && applied.tankAfterRefill==1 && !applied.emptyAfterRefill && a.tank==1 && applied.effects.event.refill==0.55,"actual pre-motion cap/refill")
                    print("RANK2_COMMITTED tick=532 tankBefore=\(applied.tankBefore) refill=\(applied.effects.event.refill) cappedTank=\(applied.tankAfterRefill) torque=\(d.torque) axleTorque=\(d.axleTorque) x=\(p.x) z=\(p.z) v=\(p.v)")
                }
                try test(!session.presentationAvailable && handlers.currentLease()==run && archive.scope.allowsDrivingCenter(id:id,x:p.x,z:p.z),"unexpected drawable or halo center")
            }
            try test(stop==expectedStop && first134==180 && peak==4 && session.readout.snapshot.ticks==stop-1 && (reef ? first116==552 && newDryCheckpoint==5 && postCommits==18 && firstWet==645 && firstFull==694 : dry ? first116==552 && newDryCheckpoint==2 && postCommits==0:first116==0 && newDryCheckpoint==0 && postCommits==0),"incomplete")
            try session.retire()
            print("NATIVE_REEF_SOURCE_EVENT_STAGE_PASS domain=\(domain) lockedSlot=true nativeTravel=false nativeMode=false ticks=\(stop-1) first134=180 first116=\(first116) peak=\(peak) poseChecks=\(checks) poseExact=\(exact) poseMaxResidual=\(residual) controlsChecks=\(extraChecks) controlsExact=\(extraExact) controlsResidual=\(extraResidual) checkpointWords=\(checkpointWords) checkpointExact=\(checkpointExact) shoreCheckpointAcquisitions=\(newDryCheckpoint) environmentChecks=\(depthChecks) environmentExact=\(depthExact) post8001ContextCommits=\(postCommits) refusalCallback=\(stop) staleRunRejected=true drawable=false")
        }
    }
}
