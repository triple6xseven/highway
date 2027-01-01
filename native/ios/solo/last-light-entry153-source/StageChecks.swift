import Foundation
@testable import City153Halo
@main @MainActor enum CheckHalo {
    enum Failure:Error {case check(String)}
    static func test(_ ok:Bool,_ reason:String)throws{if !ok{throw Failure.check(reason)}}
    static func need<T>(_ x:T?,_ reason:String)throws->T{guard let x else{throw Failure.check(reason)};return x}
    struct Tape:Decodable {
        struct Entry:Decodable {let pose:[Double],warp:Int}
        struct Row:Decodable {let prior:[Double],pose:[Double],owner:Int,rank:Int,overdrive:Double,refill:Double}
        let entry:Entry,rows:[Row],repeatedRank2SameTick:Bool
    }
    static func main()throws{
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let raw=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2]))
        try test(CityArchiveDigest.hex(raw)=="14a4ce7b95c45505f57deb7dee751f60341681d5596cfa96cfba6ba6e5aa1674","foreign JS source witness")
        let tape=try JSONDecoder().decode(Tape.self,from:raw)
        try test(tape.rows.count==532 && tape.repeatedRank2SameTick && tape.rows[530].rank==1 && tape.rows[531].rank==2 && tape.rows[531].overdrive==0.063 && tape.rows[531].refill==0.55,"actual pre-motion rank seam")
        let ph=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),hRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let legacy=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let old=try CityHeliosPhysicalResourcesX44.load(root:ph,domain:.source152,heightRoot:hRoot)
        let oldArchive=try CityTileArchive(data:old.terrain,scope:old.scope,heightRoot:hRoot)
        let oldScope=try CityHeliosAdmission.Scope(archive:oldArchive)
        let oldFP=CityHeliosAdmission.routeStopFootprint(x:-3,z:-104,current:[152],scope:oldScope)
        try test(oldFP.owner==152 && oldFP.required==[152,153] && oldFP.missing==[153],"old scope unexpectedly covers exact source slot")
        do{_=try CityHeliosAdmission.wanted(x:-3,z:-104,current:[152],scope:oldScope);throw Failure.check("old admission")}catch CityHeliosAdmissionError.unsupportedFootprint{}
        let physical=try CityHeliosPhysicalResourcesX44.load(root:ph,domain:.source153Halo,heightRoot:hRoot)
        let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:hRoot)
        try test(CityExpandedWorldDomain.product == .extended48 && !CityTileGrid.asterionSceneIDs.contains(152) && !CityTileGrid.asterionSceneIDs.contains(153),"product changed")
        try test(archive.tileIDs.count==50 && archive.tileIDs.filter{!oldArchive.tileIDs.contains($0)}==[153],"wrong domain")
        let scope=try CityHeliosAdmission.Scope(archive:archive)
        let entry=CityHeliosAdmission.routeStopFootprint(x:-3,z:-104,current:[152,153],scope:scope)
        try test(entry.owner==152 && entry.required==[152,153] && entry.missing.isEmpty,"exact slot halo")
        let contact=try CityContactOwner(archive:archive,capacity:4),lease=contact.begin()
        let w=try need(contact.admit([152,153],lease:lease),"halo not resident")
        let support=try contact.floor(x:-3,z:-104,altitude:0,lease:lease)
        try test(support.kind == .terrain && support.y==0 && w.residentHeightBytes==2*6724,"entry actual support")
        try test(try w.baseHeight(x:0.1,z:-104)==0,"remote halo incorrect height")
        let checkpoint=try CityCheckpointKernel(archive:archive,referenceTrig:.node24LinuxX64)
        // Raw halo is needed for base terrain/gradient; neither centre,
        // driving floor nor Recover may acquire owner153, even at clear road.
        for (x,z) in [(0.01,-104.0),(6,-80),(46,-76),(65,-111)] {
            do{_=try CityHeliosAdmission.wanted(x:x,z:z,current:[152,153],scope:scope);throw Failure.check("center153 admitted")}catch CityHeliosAdmissionError.unsupportedFootprint{}
            do{_=try contact.floor(x:x,z:z,altitude:10,lease:lease);throw Failure.check("floor153 admitted")}catch CityContactError.unsupportedScope{}
            do{try checkpoint.admitRampClearPoint(x,z);throw Failure.check("recover153 admitted")}catch CityCheckpointError.unsupportedScope{}
        }
        // Old neighboring ramp/unsupported solid/contacts remain fail closed.
        do{_=try contact.floor(x:-1.59,z:-80,altitude:0,lease:lease);throw Failure.check("Sunrise side-wall admitted")}catch CityContactError.unsupportedScope{}
        try test(try contact.floor(x:-1.61,z:-80,altitude:0,lease:lease).kind == .terrain,"narrow wall guard overreaches")
        do{try checkpoint.admitRampClearPoint(-0.69,-80);throw Failure.check("Sunrise recovery admitted")}catch CityCheckpointError.unsupportedScope{}
        try checkpoint.admitRampClearPoint(-0.71,-80)
        for id in [380,1252,1253,1254,1255,1256]{
            let collider=try need(archive.staticCollider(id),"missing153 exact static")
            try test(archive.scope.extraSeal?.qualifiedGroundedFace(collider,owner:153)==false,"new grounded wall entitlement")
        }
        for id in [48,49,50,51,2718,2719,2720,2721,2722,2723,2724,2725,2726,2727,2728,2729,2730,5974,5975,5976,6598,6601,6603,6606,6609,7967,7969,7971,7972,9645,9646,11261] {
            let o=try need(archive.streetCollider(id),"missing153 exact prop")
            try test(archive.scope.extraSeal?.refusesStreetContact(id:id,kind:o.kind)==true,"new street entitlement \(id)")
        }
        try test(contact.retire(lease) && !contact.accepts(w),"stale halo")
        print("HALO_GUARDS_PASS actualEntryHeight=\(support.y) oldMissing=153 centerFloorRecoverRefusals=12 sixStaticUnqualified=true 32StreetUnqualified=true product48=true")
        do{_=try CityHeliosProductSession.qualificationForLastLightSlotHost(legacy.stageAssets,physical:old,streamDigest:stream,digest:digest);throw Failure.check("old archive opened slot")}catch CityHeliosProductSession.Failure.invalidStage{}
        do{_=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:.source153Halo,streamDigest:stream,digest:digest);throw Failure.check("halo generic source launch opened")}catch CityTileError.unsupportedSource{}
        do{_=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:physical,domain:.source153Halo,streamDigest:stream,digest:digest);throw Failure.check("halo drawable launch opened")}catch CityTileError.unsupportedSource{}
        var modified=physical.terrain;modified.append(0x20)
        do{_=try CityTileArchive(data:modified,scope:.source153Halo,heightRoot:hRoot);throw Failure.check("tampered archive admitted")}catch CityTileError.unsupportedSource{}
        print("PRIVATE_153_LAUNCH_GUARDS_PASS oldScopeSlotRefused=true genericOrbitalRefused=true genericDrawableRefused=true changedArchiveRefused=true")
        let session=try CityHeliosProductSession.qualificationForLastLightSlotHost(legacy.stageAssets,physical:physical,streamDigest:stream,digest:digest)
        let handlers=try need(session.handlers(),"missing handlers")
        try test(session.confirmAttachment(true),"detached");session.setFocused(true);session.certifyLayout(true)
        let run=try session.resume(),p0=NativeInputPoint(x:100,y:100),owner=session.physicalOwnerForHost,warp=session.readout.snapshot.recoveryWarp
        var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),peak=0,residual=0.0,stop=0,first134=0,exact=0,checks=0
        try test(touch.begin(900,control:.gas,point:p0),"touch start");touch.move(900,point:.init(x:100,y:100),over:.gas)
        let base=try need(session.advance(at:1000,run:run),"base")
        try test(base.committed==0 && session.readout.snapshot.ticks==0 && session.readout.snapshot.pose.body.x == -3 && session.readout.snapshot.pose.body.z == -104 && warp==1,"wrong host source slot")
        for (i,row) in tape.rows.enumerated(){
            let prior=session.readout.snapshot
            let step=try need(session.advance(at:1000+Double(i+1)*TickClock.stepSeconds,run:run),"nil callback")
            if step.committed==0{
                print("STAGE_REFUSED tick=",i+1,"evidence=",String(describing:session.routeStopEvidence),"prior=",prior.pose.body.x,prior.pose.body.z,prior.pose.body.v)
                let fault=try need(session.routeStopEvidence,"missing fault")
                try test(i+1==532 && fault.committedTick==i && prior==step.readout.snapshot && session.activeRun==nil && handlers.currentLease()==nil,"unexpected refusal")
                let fp=try need(fault.footprint,"missing footprint")
                try test(fault.stage == .admission && fault.cause.contains("unsupportedFootprint") && fp.owner==134 && fp.required==[116,117,134,135] && fp.missing==[116,117] && fault.x==prior.pose.body.x && fault.z==prior.pose.body.z,"different fault")
                try test(session.advance(at:2000,run:run)==nil,"stale run advanced")
                stop=i+1;break
            }
            let s=step.readout.snapshot,p=s.pose.body,values=[p.x,p.z,p.altitude,p.azimuth,p.v,s.pose.s,p.mx,p.mz,s.pose.yawRate]
            let id=try CityTileGrid.owner(p.x,p.z),window=step.readout.physicsTileIDs
            peak=max(peak,window.count)
            try test(step.committed==1 && step.discarded==0 && step.due==1 && s.ticks==i+1 && row.owner==id && window.count<=4 && step.readout.physicsHeightBytes==window.count*6724 && owner==session.physicalOwnerForHost && s.recoveryWarp==warp && !p.airborne && s.wallHistory.gameHits==0 && s.streetHistory.total==0 && s.trafficHistory?.destroyed==0 && s.ground.kind == .terrain,"source discrete tick \(i+1)")
            if id==134 && first134==0{first134=i+1;try test(first134==180,"wrong first134")}
            for (a,b) in zip(values,row.pose){checks+=1;if a.bitPattern==b.bitPattern{exact+=1};residual=max(residual,abs(a-b));try test(abs(a-b)<=max(2e-12,abs(b)*2e-13),"source pose mismatch tick \(i+1) \(a) vs \(b)")}
            try test(!session.presentationAvailable && handlers.currentLease()==run && id != 153 && row.rank==1 && row.overdrive==0 && row.refill==0,"unexpected drawable/centred153 or native mode event")
        }
        try test(stop==532 && first134==180 && peak==4 && session.readout.snapshot.ticks==531,"incomplete")
        try session.retire()
        print("NATIVE_LASTLIGHT_HALO_STAGE_PASS lockedSlot=true nativeTravel=false nativeMode=false nativeRank=false ticks=531 first134=180 peak=\(peak) checks=\(checks) exact=\(exact) maxResidual=\(residual) refusalCallback=532 missing116117=true staleRunRejected=true drawable=false")
    }
}
