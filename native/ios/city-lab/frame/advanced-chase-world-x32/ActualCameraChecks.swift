import Foundation

private enum Bad:Error,CustomStringConvertible {case detail(String);var description:String{switch self{case let .detail(s):return s}}}
private func insist(_ yes:Bool,_ what:String)throws {if !yes{throw Bad.detail(what)}}
private struct RawTape:Decodable {
    struct Expected:Decodable {let ticks:Int,pose:CityMotionPose,recoveryWarp:Int}
    struct Row:Decodable {let command:PassAssistCommand,expected:Expected}
    struct Recover:Decodable {
        struct Point:Decodable{let x,z,azimuth:Double,s:Double?}
        struct Selection:Decodable{let point:Point?}
        let tick:Int,selection:Selection,before,after:Expected
    }
    struct Blocked:Decodable{let tick:Int,command:PassAssistCommand,reason:String}
    struct Trace:Decodable{let name:String,start:CitySessionStart,initial:Expected,rows:[Row],recoveries:[Recover],blocked:Blocked?}
    let sourceRevision,sourceTree:String,traces:[Trace]
}
private struct CameraTape:Decodable {
    struct Camera:Decodable {
        struct Ray:Decodable{let midpointTile:Int,nearby:[Int],allowed:Double}
        let permitted:Bool,eye,target,view,projection,clip,glProjection,glClip:[Double]
        let planes:[[Double]],boom,fov,terrainHeight:Double
        let calls:[Ray]
    }
    struct Terrain:Decodable{let reach:Double,bins:[[[UInt32]]]}
    struct Row:Decodable {
        let tick,warp:Int
        let width,height:Int?
        let dt:Double?,reset:Bool?,supported:Bool,phase:String
        let camera:Camera?,terrain:Terrain?
    }
    struct Trace:Decodable{let name:String,rows:[Row]}
    let pin,tree:String,traces:[Trace]
}

enum ActualCameraChecks {
    struct Stats{
        var frames=0,ticks=0,warps=0,blocked=0,rows=0,west=0,actualCuts=0,repeatFrames=0,occlusion=0,maxMatrix=0.0
        mutating func numbers(_ actual:[Double],_ expected:[Double],_ label:String)throws{
            try insist(actual.count==expected.count,label+" count")
            for (a,b) in zip(actual,expected){let d=abs(a-b);maxMatrix=max(maxMatrix,d);try insist(a.isFinite&&d<2e-8,label+" source camera \(a) != \(b), error \(d)")}
        }
        fileprivate mutating func compare(_ got:CityAdvancedChaseFrame,_ ref:CameraTape.Row,_ terrain:CityTerrainVisualResource,_ label:String)throws{
            guard let c=ref.camera,let t=ref.terrain,c.permitted else{throw Bad.detail(label+" source camera not admitted")}
            let v=got.view,b=got.pose.pose.snapshot.pose.body
            try insist(got.resetView==ref.reset&&got.displaySeconds==ref.dt&&got.pose.pose.snapshot.ticks==ref.tick&&got.pose.pose.snapshot.recoveryWarp==ref.warp,label+" exact source lifecycle")
            try numbers([v.eye.x,v.eye.y,v.eye.z,v.target.x,v.target.y,v.target.z,v.fov,got.boom,got.terrainHeight],c.eye+c.target+[c.fov,c.boom,c.terrainHeight],label)
            func flat(_ m:[SIMD4<Double>])->[Double]{m.flatMap{[$0.x,$0.y,$0.z,$0.w]}}
            try numbers(flat(v.view),c.view,label+" view")
            try numbers(flat(v.projection),c.glProjection,label+" GL projection")
            try numbers(flat(v.clip),c.glClip,label+" GL clip")
            try numbers(flat(v.metalProjection),c.projection,label+" Metal projection")
            try numbers(flat(v.clip.map{SIMD4($0.x,$0.y,($0.z+$0.w)*0.5,$0.w)}),c.clip,label+" Metal clip")
            for (a,w) in zip(v.planes,c.planes){try numbers(a,w,label+" source GL planes")}
            let actual=[got.first]+(got.second.map{[$0]} ?? [])
            try insist(actual.count==c.calls.count,label+" source boom requery count")
            for (a,w) in zip(actual,c.calls){try insist(a.midpointTile==w.midpointTile&&a.nearby==w.nearby&&abs(a.allowed-w.allowed)<2e-8,label+" source ray membership")}
            let bins=try terrain.selection.select(got.terrainInput)
            try insist(bins.count==8&&t.bins.count==8,label+" whole terrain bins")
            for (a,w) in zip(bins,t.bins){
                try insist(a.rows.map{[UInt32($0.patch),UInt32($0.owner),$0.worldXWord,$0.worldZWord]}==w,label+" source wrapped terrain selection")
                rows+=w.count
            }
            if b.x < -120 {west+=1}
            if got.first.allowed<got.first.ray.length{occlusion+=1}
            if got.pose.didResetForWarp{actualCuts+=1}
            frames+=1
        }
    }

    @MainActor private static func session(_ start:CitySessionStart,_ archive:CityTileArchive,_ registry:CityTrafficRegistry)throws->CityVehicleSession{
        let tiles=(start == .trafficOncomingPass || start == .towerGraded) ? [169,170,187,188]:CityTileGrid.scopeIDs
        return try CityVehicleSession(archive:archive,start:start,tiles:tiles,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
           streetPolicy:.qualifiedLocalProps,trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,
           checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
    }
    @MainActor private static func verify(_ s:CitySessionSnapshot,_ e:RawTape.Expected,_ label:String)throws {
        try insist(s.ticks==e.ticks&&s.pose.time==e.pose.time&&s.recoveryWarp==e.recoveryWarp,label+" actual physical identity")
        let a=s.pose.body,b=e.pose.body
        for (x,y) in zip([a.x,a.z,a.altitude,a.azimuth,s.pose.grade],[b.x,b.z,b.altitude,b.azimuth,e.pose.grade]){
            try insist(abs(x-y)<2e-8,label+" actual physical reference")
        }
    }
    @MainActor static func run(world:CityAdvancedChaseWorld,terrain:CityTerrainVisualResource,archive:CityTileArchive,
                               registry:CityTrafficRegistry,raw:Data,source:Data)throws{
        try insist(CityArchiveDigest.hex(raw)=="02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7","original physical source SHA")
        try insist(CityArchiveDigest.hex(source)=="af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e","original presentation source SHA")
        let tape=try JSONDecoder().decode(RawTape.self,from:raw),oracle=try JSONDecoder().decode(CameraTape.self,from:source)
        try insist(tape.sourceRevision==oracle.pin&&tape.sourceTree==oracle.tree&&tape.traces.map(\.name)==oracle.traces.map(\.name),"source trace identity")
        var stats=Stats()
        for (t,w) in zip(tape.traces,oracle.traces){
            let owner=try session(t.start,archive,registry),pose=try CityAdvancedVehiclePoseBinding(session:owner,lease:owner.lease),camera=CityAdvancedChaseCamera(binding:pose,world:world)
            var run=try pose.begin(),index=0,action=0,previous:CityAdvancedChaseFrame?
            func consume(_ phase:String)throws{
                while index<w.rows.count{
                    let r=w.rows[index]
                    if r.phase != phase || r.tick != owner.snapshot.ticks || r.warp != owner.snapshot.recoveryWarp{break}
                    index+=1
                    guard r.supported,let dt=r.dt,let t=r.terrain,let width=r.width,let height=r.height else{throw Bad.detail("unexpected source camera refusal")}
                    let frozen=owner.snapshot,old=previous
                    let explicit=previous==nil
                    guard let next=try camera.sample(displaySeconds:dt,resetView:explicit,width:width,height:height,reach:t.reach,poseRun:run,pose:{d,reset in
                        try pose.sample(run:run,displaySeconds:d,resetView:reset)
                    }) else{throw Bad.detail("typed camera sample rejected")}
                    try insist(next.presentationIndex==(old.map{$0.presentationIndex+1} ?? 0)&&next.sourceContinuity==camera.initialSourceContinuity,"actual ordered camera + continuity")
                    try stats.compare(next,r,terrain,w.name+"/\(phase)/\(r.tick)")
                    try insist(try camera.withAccepted(next){$0.id==next.id}==true,"current typed camera")
                    if let old{try insist(try camera.withAccepted(old){_ in true}==nil,"old camera token current");if old.pose.pose.snapshot.ticks==next.pose.pose.snapshot.ticks{stats.repeatFrames+=1}}
                    try insist(owner.snapshot==frozen&&owner.wheelHistory(lease:owner.lease)==frozen.patch&&owner.trafficHistory(lease:owner.lease)==frozen.trafficHistory,"camera changed physical state")
                    previous=next
                }
            }
            func actions()throws{
                while action<t.recoveries.count&&t.recoveries[action].tick==owner.snapshot.ticks{
                    try consume("beforeRecover")
                    let expected=t.recoveries[action];try verify(owner.snapshot,expected.before,"before source Recover")
                    guard let receipt=try owner.recoveryPoint(lease:owner.lease),let point=expected.selection.point else{throw Bad.detail("missing actual source Recover")}
                    try insist(receipt.selection.point.x==point.x&&receipt.selection.point.z==point.z&&receipt.selection.point.azimuth==point.azimuth&&receipt.selection.point.s==point.s,"actual source recovery selection")
                    let frozen=owner.snapshot,next=try owner.recover(receipt,lease:owner.lease)
                    try verify(next,expected.after,"after source Recover")
                    try insist(next.ticks==frozen.ticks&&next.pose.time==frozen.pose.time&&next.recoveryWarp==frozen.recoveryWarp!+1,"same-clock actual warp")
                    if let previous{try insist(try camera.withAccepted(previous){_ in true}==nil,"same-clock old camera persisted")}
                    stats.warps+=1;action+=1
                    try camera.invalidateFrame();try pose.invalidate();run=try pose.begin()
                    try consume("afterRecover")
                }
            }
            try verify(owner.snapshot,t.initial,"initial actual source")
            try consume("initial");try actions()
            for row in t.rows{
                let x=owner.snapshot.pose.body.x,wanted=x < -105 ? [169,170,187,188]:x > -95 ? CityTileGrid.scopeIDs:owner.tileIDs
                if wanted != owner.tileIDs{_=try owner.admit(wanted,lease:owner.lease)}
                let next=try owner.step(row.command,lease:owner.lease);try verify(next,row.expected,"source tick")
                stats.ticks+=1
                if let previous{try insist(try camera.withAccepted(previous){_ in true}==nil,"old actual tick camera token")}
                try consume("step");try consume("repeat");try actions()
            }
            if let stop=t.blocked{
                let before=owner.snapshot
                do{_=try owner.step(stop.command,lease:owner.lease);throw Bad.detail("unsupported step accepted")}
                catch CityWallError.unsupportedRounded{try insist(stop.reason=="rounded","wrong refusal")}
                catch CityMotionError.unsupportedRidge{try insist(stop.reason=="ridge","wrong refusal")}
                catch CityMotionError.unsupportedFlight{try insist(stop.reason=="flight","wrong refusal")}
                catch CityControlsError.unsupportedLineLock{try insist(stop.reason=="lineLock","wrong refusal")}
                try insist(owner.snapshot==before,"blocked physical transition changed")
                stats.blocked+=1
                while index<w.rows.count&&w.rows[index].phase=="blocked"{try insist(!w.rows[index].supported&&w.rows[index].camera==nil,"fabricated blocked camera");index+=1}
                try camera.invalidateFrame();try pose.invalidate()
                if let previous{try insist(try camera.withAccepted(previous){_ in true}==nil,"blocked old camera")}
            }
            try insist(index==w.rows.count&&action==t.recoveries.count,w.name+" source presentation count")
            try camera.retire();try pose.retire()
            if let previous{try insist(try camera.withAccepted(previous){_ in true}==nil,"retired camera token")}
            _=try owner.retire(lease:owner.lease)
        }
        try insist(stats.ticks==9686&&stats.warps==13&&stats.actualCuts==13&&stats.blocked==4&&stats.frames==3080&&stats.repeatFrames==275,"exact advanced source replay coverage")
        print("X32_ADVANCED_CAMERA_REPLAY_PASS ticks=\(stats.ticks) recover=\(stats.warps) blocked=\(stats.blocked) cameras=\(stats.frames) sameTick=\(stats.repeatFrames) westRows=\(stats.west) occlusion=\(stats.occlusion) exactTerrainRows=\(stats.rows) maxMatrixAbs=\(stats.maxMatrix)")
        // Distinct live native receipt and same-clock negative controls.
        let s=try session(tape.traces[0].start,archive,registry),other=try session(tape.traces[0].start,archive,registry)
        let p=try CityAdvancedVehiclePoseBinding(session:s,lease:s.lease),q=try CityAdvancedVehiclePoseBinding(session:other,lease:other.lease)
        let r=try p.begin(),rr=try q.begin(),cam=CityAdvancedChaseCamera(binding:p,world:world)
        guard let frame=try cam.sample(displaySeconds:0,resetView:true,width:896,height:414,reach:305.76,poseRun:r,pose:{d,c in try p.sample(run:r,displaySeconds:d,resetView:c)}) else{throw Bad.detail("initial control")}
        var callback=false
        do{_=try cam.sample(displaySeconds:0,resetView:false,width:896,height:414,reach:305.76,mode:.wideFisheye,poseRun:r,pose:{_,_ in callback=true;return nil});throw Bad.detail("unsupported camera mode")}
        catch CityChaseError.unsupportedMode{}
        try insist(!callback&&((try cam.withAccepted(frame){_ in true})==true)&&frame.presentationIndex==0&&frame.sourceContinuity==cam.initialSourceContinuity,"invalid mode touched source")
        do{_=try cam.sample(displaySeconds:0,resetView:false,width:896,height:414,reach:305.76,poseRun:r,pose:{_,_ in frame.pose});throw Bad.detail("duplicate camera sample")}
        catch CityChaseError.duplicateSample{}
        try insist(try cam.withAccepted(frame){_ in true}==true,"duplicate changed camera")
        do{_=try cam.sample(displaySeconds:0,resetView:false,width:896,height:414,reach:305.76,poseRun:r,pose:{_,_ in try q.sample(run:rr,displaySeconds:0)});throw Bad.detail("foreign pose accepted")}
        catch CityChaseError.stalePose{}
        try insist(try cam.withAccepted(frame){_ in true}==nil,"foreign pose failure retained camera")
        try insist(cam.currentSourceContinuity != frame.sourceContinuity,"failed interval must invalidate source continuity")
        do{_=try cam.sample(displaySeconds:0,resetView:false,width:896,height:414,reach:305.76,poseRun:r,pose:{_,_ in callback=true;return nil});throw Bad.detail("unreset failure camera")}
        catch CityChaseError.resetRequired{}
        try insist(!callback,"unreset camera touched source")
        guard let renewed=try cam.sample(displaySeconds:0,resetView:true,width:896,height:414,reach:305.76,poseRun:r,pose:{d,c in try p.sample(run:r,displaySeconds:d,resetView:c)}) else{throw Bad.detail("reopen exact camera")}
        try insist(renewed.presentationIndex==1&&renewed.sourceContinuity==cam.currentSourceContinuity&&renewed.sourceContinuity != cam.initialSourceContinuity,"no guessed initial material clock after failed interval")
        do{_=try cam.sample(displaySeconds:0,resetView:false,width:896,height:414,reach:305.76,poseRun:r,pose:{_,_ in try p.sample(run:r,displaySeconds:1/60)});throw Bad.detail("mismatched actual pose cadence accepted")}
        catch CityChaseError.invalidView{}
        try insist(try cam.withAccepted(renewed){_ in true}==nil,"mismatched cadence old receipt")
        try cam.retire();try p.retire();try q.retire();_=try s.retire(lease:s.lease);_=try other.retire(lease:other.lease)
        print("X32_ADVANCED_CAMERA_CONTROL_PASS actual duplicate/foreign/cadence/mode/refused interval, reset recovery")
    }
}
