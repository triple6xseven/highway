import Foundation
@testable import City152
@main @MainActor enum CheckBoundary {
    enum Failure:Error {case check(String)}
    static func test(_ ok:Bool,_ reason:String)throws{if !ok{throw Failure.check(reason)}}
    static func need<T>(_ x:T?,_ reason:String)throws->T{guard let x else{throw Failure.check(reason)};return x}
    struct Tape:Decodable {
        struct Row:Decodable {let c:PassAssistCommand,pose:[Double],owner:Int}
        let rows:[Row],recover:[Double]
    }
    static func main()throws{
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let raw=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2]))
        try test(CityArchiveDigest.hex(raw)=="e9c4b1f12913041ad9ce8e158d58ad3f013a2c0d47f4b9be398b27bce80a95f1","foreign JS source witness")
        let w=try JSONDecoder().decode(Tape.self,from:raw)
        try test(w.rows.count==2522,"bad route")
        let ph=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),hRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let legacy=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let selected=CommandLine.arguments.count>3 ? CommandLine.arguments[3] : "both"
        try test(["old","new","both","guards"].contains(selected),"invalid selector")
        let domains:[CityExpandedWorldDomain] = selected=="old" ? [.extended48] : selected=="new" || selected=="guards" ? [.source152] : [.extended48,.source152]
        for domain in domains {
            let extended=domain == .source152
            try test(CityExpandedWorldDomain.product == .extended48 && !CityTileGrid.asterionSceneIDs.contains(152),"private graph selected product")
            let physical=try CityHeliosPhysicalResourcesX44.load(root:ph,domain:domain,heightRoot:hRoot)
            let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:hRoot)
            try test(archive.tileIDs.count==(extended ? 49:48) && !archive.tileIDs.contains(153),"wrong domains")
            if extended{try contactChecks(archive);try inventory(root,archive);if selected=="guards"{continue}}
            let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
            let handlers=try need(session.handlers(),"missing handlers")
            try test(session.confirmAttachment(true),"detached");session.setFocused(true);session.certifyLayout(true)
            let run=try session.resume(),p0=NativeInputPoint(x:100,y:100),owner=session.physicalOwnerForHost,warp=session.readout.snapshot.recoveryWarp
            var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0,peak=0,residual=0.0,stop=0,firstCenter=0
            try test(touch.begin(900,control:.gas,point:p0)&&touch.begin(901,control:.brake,point:p0),"touch start")
            touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
            let base=try need(session.advance(at:1000,run:run),"base")
            try test(base.committed==0&&session.readout.snapshot.ticks==0&&session.readout.snapshot.pose.body.x==0&&session.readout.snapshot.pose.body.z==127,"not original spawn")
            for (i,row) in w.rows.enumerated(){
                let c=row.c,prior=session.readout.snapshot
                touch.move(900,point:.init(x:100,y:c.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:c.brake==0 ? 40:64),over:.brake)
                if c.steer != steer{if steer != 0{touch.end(902,terminal:.ended,point:p0)};if c.steer != 0{try test(touch.begin(902,control:c.steer<0 ? .left:.right,point:p0),"steer")};steer=c.steer}
                let step=try need(session.advance(at:1000+Double(i+1)*TickClock.stepSeconds,run:run),"nil callback")
                if step.committed==0{
                    print("STAGE_REFUSED extended=",extended,"tick=",i+1,"evidence=",String(describing:session.routeStopEvidence))
                    let fault=try need(session.routeStopEvidence,"missing fault")
                    try test(!extended && i+1==2058 && fault.committedTick==i && prior==step.readout.snapshot && session.activeRun==nil && handlers.currentLease()==nil,"unexpected refusal")
                    let fp=try need(fault.footprint,"missing footprint")
                    try test(fault.stage == .admission && fault.cause.contains("unsupportedFootprint") && fp.owner==170 && fp.required==[151,152,169,170] && fp.resident==[151,169,170] && fp.missing==[152] && fault.x==prior.pose.body.x && fault.z==prior.pose.body.z,"different fault")
                    stop=i+1;break
                }
                let s=step.readout.snapshot,p=s.pose.body,values=[p.x,p.z,p.altitude,p.azimuth,p.v,s.pose.s,p.mx,p.mz,s.pose.yawRate]
                let id=try CityTileGrid.owner(p.x,p.z),window=step.readout.physicsTileIDs
                peak=max(peak,window.count)
                try test(step.committed==1 && step.discarded==0 && step.due==1 && s.ticks==i+1 && row.owner==id && window.count<=4 && step.readout.physicsHeightBytes==window.count*6724 && owner==session.physicalOwnerForHost && s.recoveryWarp==warp && !p.airborne && s.wallHistory.gameHits==0 && s.streetHistory.total==0 && s.trafficHistory?.destroyed==0 && s.ground.kind == .terrain,"source discrete tick \(i+1)")
                if id==152 && firstCenter==0 {
                    firstCenter=i+1
                    do{_=try CityAsterionSourcePalette.sample(snapshot:s);throw Failure.check("unqualified drawable palette admitted actual 152 pose")}catch CityAsterionSourcePalette.Failure.scope{}
                    try test(firstCenter==2122,"source center entry")
                }
                for (a,b) in zip(values,row.pose){residual=max(residual,abs(a-b));try test(abs(a-b)<=max(2e-12,abs(b)*2e-13),"source pose mismatch tick \(i+1) \(a) vs \(b)")}
                try test(!session.presentationAvailable && handlers.currentLease()==run,"unexpected drawable")
            }
            if extended{
                try test(stop==0 && firstCenter==2122 && peak==4 && session.readout.snapshot.ticks==2522,"incomplete")
                let before=session.readout.snapshot,rec=try session.recover(run:run),p=rec.snapshot.pose.body
                try test(try CityTileGrid.owner(p.x,p.z)==152 && p.x==w.recover[0] && p.z==w.recover[1] && p.azimuth==w.recover[2] && p.v==0 && rec.snapshot.pose.s==before.pose.s && rec.snapshot.ticks==before.ticks && rec.snapshot.recoveryWarp==before.recoveryWarp.map{$0+1} && session.activeRun==nil && handlers.currentLease()==nil && session.advance(at:2000,run:run)==nil,"wrong Recover")
                print("NATIVE_152_STAGE_PASS ticks=2522 entry=2122 sourcePaletteRefused152=true peak=\(peak) maxResidual=\(residual) recover=\(p.x),\(p.z) unknown153=false drawable=false")
            }else{try test(stop>0,"old48 admitted new region")}
            try session.retire()
        }
    }
}
