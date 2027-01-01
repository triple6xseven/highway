import Foundation
@main @MainActor enum DryCameraStageChecks {
    struct Witness:Decodable {
        struct State:Decodable {let x,z,y,a,mx,mz,yaw,s:Double,owner:Int}
        struct Row:Decodable {let command:PassAssistCommand,state:State}
        let sourceRevision,sourceTree,label:String,sourceNoTravel:Bool,rows:[Row]
    }
    enum Failure:Error {case check(String)}
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.check(label)};return x}
    static func reject(_ body:()throws->Void)throws{do{try body()}catch{if error is Failure{throw error};return};throw Failure.check("old render gate accepted")}
    static func main()throws{
        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),tape=URL(fileURLWithPath:args[2]),out=URL(fileURLWithPath:args[3])
        let old=CityExpandedWorldDomain.extended48,next=CityExpandedWorldDomain.observed134
        try require(next.available&&CityExpandedWorldDomain.product==old&&CityTileGrid.asterionSceneIDs==old.tileIDs,"strict private physical134, previous visual mask48")
        let physical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:next,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        let composed=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true),cityAssets=composed.appendingPathComponent("CityPracticeAssets",isDirectory:true)
        let legacy=try CityPracticeResourceBundle.load(root:cityAssets)
        let terrain=try CityTerrainVisualResource.load(contextRoot:composed.appendingPathComponent("CityTerrainVisualContextV1",isDirectory:true),cityAssetsRoot:cityAssets)
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        try reject{_=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:physical,domain:next,streamDigest:stream,digest:digest)}
        let bytes=try Data(contentsOf:tape);try require(digest(bytes)=="7c2e1bf055226ac361e4890ce5e23ebb4fadf38bb7324f9875b408348cdb3499","actual original south tape")
        let witness=try JSONDecoder().decode(Witness.self,from:bytes)
        try require(witness.sourceRevision==CityTileGrid.sourceRevision&&witness.sourceTree==CityTileGrid.sourceTree&&witness.sourceNoTravel&&witness.label=="tape-south"&&witness.rows.count==12193,"exact original route")
        let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:next,streamDigest:stream,digest:digest)
        let handlers=try need(session.handlers(),"actual handlers");try require(session.confirmAttachment(true),"single attached owner")
        session.setFocused(true);session.certifyLayout(true)
        let run=try session.resume(),owner=session.physicalOwnerForHost,point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        try require(try session.openDry134CameraSource(run:run,terrain:terrain,obstacles:obstacles),"exact private camera source")
        try require(try !session.openDry134CameraSource(run:run,terrain:terrain,obstacles:obstacles),"duplicate source denied")
        var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0,rows=[CityDryCameraEvidence](),rejected=0,maxResidual=0.0
        try require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual two pedals")
        touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
        @MainActor func capture(_ tick:Int)throws {
            let actual=session.readout,s=actual.snapshot
            if !old.tileIDs.contains(try CityTileGrid.owner(s.pose.body.x,s.pose.body.z)){
                try reject{_=try CityAsterionSourcePalette.sample(snapshot:s)};rejected+=1
            }
            let e=try need(try session.dryCameraEvidence(run:run,width:986,height:455),"actual camera-only interval")
            try require(e.tick==tick&&e.owner==(try CityTileGrid.owner(e.x,e.z))&&e.x==s.pose.body.x&&e.z==s.pose.body.z&&e.palette[13]==0&&e.planes.count==6&&e.clip.count==4&&e.sourceOnly&&session.physicalOwnerForHost==owner&&session.readout==actual && !session.presentationAvailable,"actual same typed physical camera, no frame presentation")
            try require(try session.dryCameraEvidence(run:run,width:986,height:455)==nil,"interval consumed exactly once")
            rows.append(e)
            if tick%1000==0 || [4055,4163,4531,5491,5598,6889].contains(tick){print("DRY_CAMERA_ACTUAL",tick,e.owner,e.x,e.z)}
        }
        let start=try need(session.advance(at:1000,run:run),"actual baseline")
        try require(start.committed==0,"baseline zero");try capture(0)
        for (i,row) in witness.rows.prefix(6889).enumerated(){
            let r=row.command,q=row.state
            try require([0.0,0.4].contains(r.throttle)&&[0.0,0.4].contains(r.brake)&&[-1.0,0.0,1.0].contains(r.steer)&&r.handbrake==0 && !r.nitro,"literal source digital command")
            touch.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
            if steer != r.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if r.steer != 0{try require(touch.begin(902,control:r.steer<0 ? .left:.right,point:point),"real arrow")};steer=r.steer}
            let step=try need(session.advance(at:1000+Double(i+1)*dt,run:run),"actual Stage step"),s=step.readout.snapshot,p=s.pose.body
            try require(step.committed==1&&step.discarded==0&&s.ticks==i+1&&q.owner==(try CityTileGrid.owner(p.x,p.z)),"same source route tick")
            for (n,v) in zip([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,s.pose.yawRate,s.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){let residual=abs(n-v);try require(residual<=max(2e-12,abs(v)*2e-13),"actual original continuous source mismatch");maxResidual=max(maxResidual,residual)}
            try capture(i+1)
        }
        try require(rows.count==6890&&rows.last?.owner==241&&rejected>0,"full exact dry prefix, raw prior palette denied in new centers")
        // No new source receipt, no encoded/presented frame. Actual old raw
        // palette gate denied every new-center position, independent of dry.
        try JSONEncoder().encode(rows).write(to:out)
        print("DRY_CAMERA_PREFIX_PASS actualFrames=\(rows.count) committed=6889 oldRawPaletteRefusals=\(rejected) maxResidual=\(maxResidual) noDrawable=true physicalDevice=false")
    }
}
