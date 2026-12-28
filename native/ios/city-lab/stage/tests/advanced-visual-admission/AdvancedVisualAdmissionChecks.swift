import Foundation

private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ why:String)throws {if !yes{throw Failure(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T {guard let value else{throw Failure("missing " + why)};return value}

/// The exact source action's observed words are never inputs to stage
/// physics. Only actual normalized raw command and explicit Recover enter.
private struct RecoverSource:Decodable {
    struct Point:Decodable {let x,z,azimuth:Double,s:Double?}
    struct Selection:Decodable {let point:Point?}
    struct Snapshot:Decodable {let ticks,recoveryWarp:Int,pose:CityMotionPose}
    struct Action:Decodable {let tick:Int,selection:Selection,before,after:Snapshot}
    struct Trace:Decodable {let name:String,start:CitySessionStart,recoveries:[Action]}
    let sourceRevision,sourceTree:String,traces:[Trace]
}
private struct WestSource:Decodable {
    struct Point:Decodable {let x,z,azimuth:Double,s:Double?}
    struct Snapshot:Decodable {
        struct Body:Decodable{let x,z,azimuth:Double}
        struct Patch:Decodable{let words:[UInt32],ready:Bool,quiet:Double}
        let ticks,owner,warp:Int,time,s:Double,body:Body,patch:Patch
    }
    struct Selection:Decodable {
        struct Query:Decodable{struct Ref:Decodable{let id:Int,kind:String,x,z:Double};let refs:[Ref]}
        let point:Point?,queries:[Query]
    }
    struct Row:Decodable{let command:PassAssistCommand,expected:Snapshot,active:[Int]}
    struct Action:Decodable {let tick:Int,selection:Selection,before,after:Snapshot,active:[Int]}
    struct Transition:Decodable,Equatable {let beforeTick:Int,ids:[Int]}
    struct Trace:Decodable {let name:String,start:CitySessionStart,rows:[Row],action:Action,transitions:[Transition]}
    let sourceRevision,sourceTree:String,visualTileIDs,physicalTileIDs:[Int],traces:[Trace]
}

/// Test-only illustration of an INSUFFICIENT cache key. Every member is
/// observed from the actual current stage. This is intentionally NOT an
/// admission capability or proposed production replacement for the epoch.
private struct UnsafePhysicalKey:Equatable {
    let owner:ObjectIdentifier,lease:CityTileLease,tick:Int
    let pose:CityMotionPose
    let physicalTiles,visualTiles:[Int]
    @MainActor init(_ stage:CityPracticeStage) {
        owner=stage.physicalOwnerForHost;lease=stage.physicalLeaseForHost
        let state=stage.readout
        tick=state.snapshot.ticks;pose=state.snapshot.pose
        physicalTiles=state.physicsTileIDs;visualTiles=state.visualTileIDs
    }
}

@main struct AdvancedVisualAdmissionChecks {
    @MainActor static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func run()throws {
        let a=CommandLine.arguments
        try require(a.count==6,"canonical Recover tape, X26 authority tape, real sealed legacy and advanced packages, stock source")
        func bytes(_ p:String)throws->Data{try Data(contentsOf:URL(fileURLWithPath:p))}
        let legacy=try CityPracticeResourceBundle.load(root:URL(fileURLWithPath:a[3])),advanced=try CityPracticeAdvancedResourcesV1.load(root:URL(fileURLWithPath:a[4]))
        let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        let recoverSource=try JSONDecoder().decode(RecoverSource.self,from:bytes(a[1])),westSource=try JSONDecoder().decode(WestSource.self,from:bytes(a[2]))
        let sourceMaterial=try JSONDecoder().decode(StockTerrainFixture.self,from:bytes(a[5]))
        let dry=try CityStockTerrainUniforms(need(sourceMaterial.frames.first{$0.name=="dry"},"actual source overhead dry").uniform)
        let pin=CityTileGrid.sourceRevision,tree=CityTileGrid.sourceTree,east=CityTileGrid.scopeIDs,west=[169,170,187,188]
        try require(recoverSource.sourceRevision==pin&&recoverSource.sourceTree==tree&&westSource.sourceRevision==pin&&westSource.sourceTree==tree&&westSource.visualTileIDs==east&&westSource.physicalTileIDs==CityTileGrid.qualifiedWestIDs&&sourceMaterial.pin==pin&&sourceMaterial.tree==tree,"actual pinned original source inputs")
        let archive=try CityTileArchive(data:advanced.terrainWest,scope:.qualifiedWest),registry=try CityTrafficRegistry(data:advanced.trafficRegistry)
        func digest(_ data:Data)throws->String{CityArchiveDigest.hex(data)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var data=Data();try read{data.append($0)};return try digest(data)}
        func old(_ qualification:CityStageLiveQualification = .sampledChase)throws->CityPracticeStage {
            try CityPracticeStage.openForHost(legacy.stageAssets,trig:.node24LinuxX64,liveMaterialQualification:qualification,streamDigest:stream,digest:digest)
        }
        func new(_ start:CitySessionStart = .orbital)throws->CityPracticeStage {
            try CityPracticeStage.openQualifiedLocalRecoveryForHost(legacy.stageAssets,recoveryAssets:physical,start:start,streamDigest:stream,digest:digest)
        }
        func direct(_ start:CitySessionStart)throws->CityVehicleSession {
            try CityVehicleSession(archive:archive,start:start,tiles:start == .trafficOncomingPass||start == .towerGraded ? west:east,capacity:4,
              referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
              trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
        }
        let w=896,h=414,dt=TickClock.stepSeconds,neutral=PassAssistCommand(steer:0,throttle:0,brake:0,handbrake:0,nitro:false)
        var actualLegacyDraws=0,staleLegacy=0,foreignReads=0,noFrame=0
        // Actual old fixed source, scenery and distinct car pose are admitted.
        let fixed=try old(),run0=try fixed.resume(),fixedScene=try need(fixed.frame(reducedMotion:true),"current legacy fixed scene")
        let oldReadout=fixed.readout,oldOwner=fixed.physicalOwnerForHost,oldLease=fixed.physicalLeaseForHost
        let fixedCar=try need(fixed.sampleVehiclePose(fixedScene,displaySeconds:0,resetView:true),"actual fixed pose")
        func acceptedFixed(_ stage:CityPracticeStage,_ scene:CityStageFrame,_ car:CityStageVehicleFrame)throws {
            try require(try stage.withAcceptedComposite(scene,sourceUniform:dry,width:512,height:512){draw,_,_ in
                try require(draw.terrain.entries.count==16&&draw.palms.count==12&&draw.pose==scene.pose,"actual source fixed scenery");return true}==true,"real fixed scenery admission")
            try require(try stage.withAcceptedVehicleComposite(car,sourceUniform:dry,width:512,height:512){draw,_,_,pose in
                try require(draw.pose.tick==UInt64(pose.snapshot.ticks)&&pose.snapshot==stage.readout.snapshot,"actual same fixed vehicle pose");return true}==true,"real fixed vehicle composite admission")
            try require(try stage.withAcceptedVehicleDraw(car,sourceUniform:dry,width:512,height:512){scene,pose in
                try require(scene.pose.tick==UInt64(pose.snapshot.ticks)&&pose.snapshot==stage.readout.snapshot&&pose.view.reference == .sectorOverhead,"actual current fixed car draw");return true}==true,"real fixed vehicle draw admission")
            actualLegacyDraws+=3
        }
        try acceptedFixed(fixed,fixedScene,fixedCar)
        // Actual running→pause→running at the SAME physics tick and same
        // owner/lease yields exactly equal observable readout. A readout
        // value is not a frame generation; old scenery must be denied.
        try require(fixed.pause(run:run0,reason:.focusLost),"real legacy focus cut")
        let run1=try fixed.resume()
        try require(run1 != run0&&fixed.readout==oldReadout&&fixed.physicalOwnerForHost==oldOwner&&fixed.physicalLeaseForHost==oldLease,"actual equal-readout same-clock run collision")
        var called=false
        try require(try fixed.withAcceptedComposite(fixedScene,sourceUniform:dry,width:512,height:512){_,_,_ in called=true;return true}==nil && !called,"equal readout stale scenery must not authorize draw")
        try require(try fixed.withAcceptedVehicleDraw(fixedCar,sourceUniform:dry,width:512,height:512){_,_ in called=true;return true}==nil && !called,"same-clock legacy stale car not authorized")
        staleLegacy+=2
        let currentScene=try need(fixed.frame(reducedMotion:true),"new same-clock scene"),currentCar=try need(fixed.sampleVehiclePose(currentScene,displaySeconds:0,resetView:true),"new same-clock fixed pose")
        try require(currentScene.readout==fixedScene.readout&&currentScene.pose==fixedScene.pose,"real numerical current scene equality")
        try acceptedFixed(fixed,currentScene,currentCar)
        // Even fresh Restart at t0 can produce equal observable readout,
        // but the real session owner & lease are new. No old draw authority.
        try require(fixed.pause(run:run1),"real legacy restart pause");try fixed.restart();let restarted=try fixed.resume()
        try require(restarted != run1&&fixed.readout==oldReadout&&fixed.physicalOwnerForHost != oldOwner&&fixed.physicalLeaseForHost != oldLease,"real equal-readout fresh owner collision")
        try require(try fixed.withAcceptedComposite(currentScene,sourceUniform:dry,width:512,height:512){_,_,_ in called=true;return true}==nil && !called,"equal-readout old owner scenery must not authorize draw")
        staleLegacy+=1
        let freshFixedScene=try need(fixed.frame(reducedMotion:true),"fresh actual fixed source after Restart"),freshFixedCar=try need(fixed.sampleVehiclePose(freshFixedScene,displaySeconds:0,resetView:true),"fresh actual fixed pose after Restart")
        try acceptedFixed(fixed,freshFixedScene,freshFixedCar)
        // Actual old live route and actual raw Chase route, separately owned.
        let live=try old(.canonicalFourTileChase),liveRun0=try live.resume(),liveScene=try need(live.frame(reducedMotion:true),"current legacy live scene")
        let liveView=try need(live.sampleLiveChase(liveScene,displaySeconds:0,resetView:true,width:w,height:h),"real joined live view")
        try require(try live.withAcceptedLiveChaseDraw(liveView){scene,car in
            try require(scene.chaseViewID==liveView.viewID && car.view.chaseViewID==liveView.viewID && scene.terrain.uniform.vectors==liveView.material.uniform.vectors && car.snapshot==live.readout.snapshot,"actual joined live resource and pose owner");return true}==true,"real live draw admission")
        actualLegacyDraws+=1
        let liveBefore=live.readout
        try require(live.pause(run:liveRun0,reason:.focusLost),"live real cut");let liveRun1=try live.resume()
        try require(liveRun1 != liveRun0&&live.readout==liveBefore,"actual live equal-readout run collision")
        try require(try live.withAcceptedLiveChaseDraw(liveView){_,_ in called=true;return true}==nil && !called,"actual stale joined live view denied")
        staleLegacy+=1
        let currentLiveScene=try need(live.frame(reducedMotion:true),"current same-clock live scene"),currentLive=try need(live.sampleLiveChase(currentLiveScene,displaySeconds:0,resetView:true,width:w,height:h),"new same-clock joined view")
        try require(currentLive.viewID != liveView.viewID&&currentLive.material.id != liveView.material.id&&currentLive.readout==liveView.readout,"actual distinct current visual identity despite equal readout")
        try require(try live.withAcceptedLiveChaseDraw(currentLive){_,_ in true}==true,"new same-clock current live frame admitted")
        actualLegacyDraws+=1
        let raw=try old(),rawRun=try raw.resume(),rawScene=try need(raw.frame(reducedMotion:true),"actual raw Chase scene"),rawView=try need(raw.sampleChase(rawScene,displaySeconds:0,resetView:true,width:w,height:h),"actual raw joined view")
        let rawRows=currentLive.material.uniform.vectors.map{[$0.x,$0.y,$0.z,$0.w]}
        try require(rawView.camera.view.eye==currentLive.camera.view.eye&&rawView.camera.pose.braking==currentLive.camera.pose.braking,"actual same source raw eye and brake at t0")
        try require(try raw.withAcceptedChaseDraw(rawView,sourceUniform:rawRows,width:w,height:h){_,_ in true}==true,"actual raw joined draw positive")
        actualLegacyDraws+=1
        // Preserve actual foreign capabilities, not fabricated stage frames.
        func denyEveryVisualRead(_ stage:CityPracticeStage)throws {
            let before=stage.readout,clock=stage.liveMaterialSourceClock;var hit=false
            // FIRST insist no real frame is minted even when both tile sets
            // are equal. A later draw refusal cannot repair a leaked plan.
            try require(try stage.frame(showPalms:true,reducedMotion:true)==nil && stage.frame(showPalms:false,reducedMotion:false)==nil,"advanced equal tile IDs must not mint a scene frame")
            try require(try stage.withAcceptedComposite(currentScene,sourceUniform:dry,width:512,height:512){_,_,_ in hit=true;return true}==nil,"foreign stale fixed scenery refusal")
            try require(try stage.withAcceptedComposite(freshFixedScene,sourceUniform:dry,width:512,height:512){_,_,_ in hit=true;return true}==nil,"foreign currently accepted fixed scenery refusal")
            try require(try stage.sampleVehiclePose(freshFixedScene,displaySeconds:.nan,resetView:true)==nil,"foreign current fixed pose refused before malformed timing")
            try require(try stage.withAcceptedVehicleComposite(freshFixedCar,sourceUniform:dry,width:512,height:512){_,_,_,_ in hit=true;return true}==nil,"foreign current fixed pose composite refusal")
            try require(try stage.withAcceptedVehicleDraw(freshFixedCar,sourceUniform:dry,width:512,height:512){_,_ in hit=true;return true}==nil,"foreign current fixed car draw refusal")
            try require(try stage.sampleChase(rawScene,displaySeconds:.nan,resetView:false,width:1,height:1)==nil,"foreign raw scene rejects before malformed timing/view")
            try require(try stage.sampleLiveChase(currentLiveScene,displaySeconds:.nan,resetView:false,width:1,height:1)==nil,"foreign live scene rejects before malformed timing/view")
            try require(try stage.withAcceptedChaseDraw(rawView,sourceUniform:[],width:1,height:1){_,_ in hit=true;return true}==nil,"foreign raw Chase rejects before malformed material")
            try require(try stage.withAcceptedLiveChaseDraw(currentLive){_,_ in hit=true;return true}==nil && !hit && stage.readout==before && stage.liveMaterialSourceClock==clock && clock==nil,"no actual visual authorization, callback, clock advance or physics mutation")
            foreignReads+=9;noFrame+=2
        }
        let advancedStage=try new(),owner=try direct(.orbital),identity=advancedStage.physicalOwnerForHost,lease=advancedStage.physicalLeaseForHost
        var run=try advancedStage.resume()
        try require(advancedStage.readout.snapshot.pose==oldReadout.snapshot.pose&&advancedStage.readout.physicsTileIDs==east&&advancedStage.readout.visualTileIDs==east,"actual same source legacy/advanced initial rendering coordinates and tile IDs")
        try denyEveryVisualRead(advancedStage)
        try require(advancedStage.readout.visualAvailability == .unavailableAdvancedDynamics,"advanced initial equal tiles never authorize visuals")
        let initialTrace=try need(recoverSource.traces.first{$0.name=="recover-initial-twice"},"actual original source t0 two Recover")
        try require(initialTrace.start == .orbital&&initialTrace.recoveries.count==2,"actual original t0 action count")
        var sameClockCollisions=0,staleReceipts=0,bookkeepingCases=0
        for (i,action) in initialTrace.recoveries.enumerated() {
            let before=advancedStage.readout,key=UnsafePhysicalKey(advancedStage),oldRun=run
            let sourcePoint=try need(action.selection.point,"actual source selected point")
            let receipt=try need(advancedStage.recoveryPoint(run:run),"actual stage selection"),directReceipt=try need(owner.recoveryPoint(lease:owner.lease),"independent source owner selection")
            try require(action.tick==0&&before.snapshot.ticks==0&&before.snapshot.pose==action.before.pose&&before.snapshot.recoveryWarp==action.before.recoveryWarp&&receipt.selection==directReceipt.selection&&receipt.selection.point.x==sourcePoint.x&&receipt.selection.point.z==sourcePoint.z&&receipt.selection.point.azimuth==sourcePoint.azimuth&&receipt.selection.point.s==sourcePoint.s,"actual source t0 receipt, pose and warp")
            // These command values are deliberately SYNTHETIC bookkeeping
            // stimuli, not real GPU submissions. There is NO advanced stage
            // frame/command to use. Tie only the reducer's run to the real
            // stage token, and show why the adapter must retire callback
            // observations explicitly at the actual stage Recover boundary.
            var unsafeReducer=CityPracticeFrameEvents()
            let syntheticID=CityStageCommandIdentity(id:UUID(),stageID:UUID(),ownerID:UUID(),frameEpoch:UUID(),tick:0,viewID:UUID(),presentationRequested:true,materialID:UUID())
            try require(unsafeReducer.start(run)&&unsafeReducer.submitted(syntheticID,run:run,ownerID:syntheticID.ownerID,viewID:try need(syntheticID.viewID,"synthetic view"),tick:0),"synthetic app bookkeeping setup under real current run")
            var safeReducer=unsafeReducer
            let shown=CityStageDrawablePresentation(identity:syntheticID,presentedTime:Double(i+1)),terminal=CityStageCommandCompletion(identity:syntheticID,status:.completed)
            let applied=try advancedStage.recover(receipt,run:run),expected=try owner.recover(directReceipt,lease:owner.lease)
            try require(applied.phase == .paused(.recovered)&&applied.snapshot==expected&&applied.snapshot.pose==action.after.pose&&applied.snapshot.recoveryWarp==action.after.recoveryWarp&&applied.snapshot.recoveryWarp==before.snapshot.recoveryWarp!+1,"actual same-clock source Recover, pose and exact whole snapshot")
            try require(UnsafePhysicalKey(advancedStage)==key&&advancedStage.physicalOwnerForHost==identity&&advancedStage.physicalLeaseForHost==lease,"actual identical owner/lease/full physical pose/tick/clock/tile key across source Recover")
            sameClockCollisions+=1
            try denyEveryVisualRead(advancedStage)
            // A real Recover retires stage input/timer authority. No stale
            // run, clock, old receipt or previous scene can re-enter.
            try require(!advancedStage.input(neutral,run:oldRun)&&advancedStage.advance(seconds:dt,run:oldRun)==nil,"old real stage run revoked at unchanged source clock")
            do{_=try advancedStage.recover(receipt,run:oldRun);throw Failure("stale consumed receipt admitted")}catch CityStageError.invalidTransition{};staleReceipts+=1
            safeReducer.stop()
            run=try advancedStage.resume()
            try require(run != oldRun&&UnsafePhysicalKey(advancedStage)==key,"actual fresh run with identical insufficient physical key")
            do{_=try advancedStage.recover(receipt,run:run);throw Failure("consumed same-clock receipt re-admitted")}catch CityStageError.invalidTransition{};staleReceipts+=1
            try denyEveryVisualRead(advancedStage)
            // Real app reducer is not a stage authority. An unsafe caller
            // omitting stop() demonstrably credits its old synthetic display;
            // correct stop/rebind rejects old callback, drains exact old
            // terminal and allows bookkeeping for a later same-tick command.
            let wrong=try need(unsafeReducer.complete(terminal),"synthetic unsafe old terminal")
            try require(wrong.currentRun&&unsafeReducer.presented(shown)==shown,"diagnostic omitted run cut allows stale synthetic display")
            try require(safeReducer.start(run)&&safeReducer.presented(shown)==nil,"actual fresh stage run excludes old synthetic display")
            let newer=CityStageCommandIdentity(id:UUID(),stageID:syntheticID.stageID,ownerID:syntheticID.ownerID,frameEpoch:UUID(),tick:0,viewID:UUID(),presentationRequested:true,materialID:UUID())
            let view=try need(newer.viewID,"synthetic new view")
            try require(!safeReducer.submitted(newer,run:run,ownerID:newer.ownerID,viewID:view,tick:0),"old actual reducer pending must drain even at same clock")
            let drained=try need(safeReducer.complete(terminal),"synthetic old terminal drainage")
            try require(!drained.currentRun&&drained.presented==nil&&safeReducer.presented(shown)==nil&&safeReducer.submitted(newer,run:run,ownerID:newer.ownerID,viewID:view,tick:0),"drained old synthetic identity cannot imply display or block new generation")
            try require(safeReducer.complete(terminal)==nil&&safeReducer.presented(shown)==nil,"duplicate old synthetic callbacks rejected")
            bookkeepingCases+=1
        }
        try require(sameClockCollisions==2&&staleReceipts==4&&bookkeepingCases==2,"two genuine source Recover key collisions")
        // Actual source west tiles and model coordinates. Compare the whole
        // committed state to an independent native session, then only read
        // original source witness values and exact before-tick residency.
        var westTicks=0,changes=0,outside=0,inZone=0,westActs=0,gradients=0
        func sourceCompare(_ state:CitySessionSnapshot,_ source:WestSource.Snapshot,_ label:String)throws {
            let p=state.pose,b=p.body
            try require(state.ticks==source.ticks&&p.time==source.time&&p.s==source.s&&state.recoveryWarp==source.warp&&state.patch.patchMemory.words==source.patch.words&&state.patch.patchMemory.ready==source.patch.ready&&state.patch.patchMemory.quiet==source.patch.quiet&&(try CityTileGrid.owner(b.x,b.z))==source.owner,label+" exact source clock, warp, floor ID and patch")
            for (g,w) in zip([b.x,b.z,b.azimuth],[source.body.x,source.body.z,source.body.azimuth]){try require(abs(g-w)<=max(2e-12,abs(w)*2e-13),label+" actual source numerical pose")}
        }
        for trace in westSource.traces {
            let stage=try new(trace.start),directOwner=try direct(trace.start),who=stage.physicalOwnerForHost,l=stage.physicalLeaseForHost
            var token=try stage.resume(),transitions=[WestSource.Transition]()
            try denyEveryVisualRead(stage)
            for (i,row) in trace.rows.enumerated(){
                let before=stage.readout,old=directOwner.snapshot,x=old.pose.body.x,wanted=x < -105 ? west:x > -95 ? east:directOwner.tileIDs
                if directOwner.tileIDs != wanted{_=try directOwner.admit(wanted,lease:directOwner.lease)}
                _=try directOwner.step(row.command,lease:directOwner.lease)
                let r=try need(stage.advance(seconds:dt,run:token,sampleInput:{row.command}),"actual source physical tick")
                try require(r.committed==1&&r.readout.snapshot==directOwner.snapshot&&r.readout.physicsTileIDs==row.active&&r.readout.visualTileIDs==east&&stage.physicalOwnerForHost==who&&stage.physicalLeaseForHost==l,trace.name+" actual same native owner and separate residency")
                try sourceCompare(r.readout.snapshot,row.expected,trace.name+" row \(i+1)")
                if before.physicsTileIDs != r.readout.physicsTileIDs{transitions.append(.init(beforeTick:i+1,ids:r.readout.physicsTileIDs));changes+=1}
                let inside=east.contains(row.expected.owner)
                try require(try stage.frame(reducedMotion:true)==nil,trace.name+" actual advanced visual refusal")
                try require(r.readout.visualAvailability==(inside ? .unavailableAdvancedDynamics:.unavailableOutsideQualifiedZone),trace.name+" exact unqualified visual scope")
                if inside{inZone+=1}else{outside+=1};westTicks+=1;noFrame+=1
                if i+1==trace.action.tick {
                    let action=trace.action,prior=stage.readout,key=UnsafePhysicalKey(stage),oldRun=token
                    try sourceCompare(prior.snapshot,action.before,trace.name+" source before Recover")
                    let stageReceipt=try need(stage.recoveryPoint(run:token),"actual west/source stage selection"),directReceipt=try need(directOwner.recoveryPoint(lease:directOwner.lease),"actual west/source independent selection")
                    let target=try need(action.selection.point,"actual source target"),point=stageReceipt.selection.point
                    try require(stageReceipt.selection==directReceipt.selection&&point.x==target.x&&point.z==target.z&&point.azimuth==target.azimuth&&point.s==target.s&&prior.physicsTileIDs==action.active,"actual source selection independently derived from physical window")
                    if trace.name=="west-body-east-cached" {
                        try require(action.before.owner==169&&prior.visualAvailability == .unavailableOutsideQualifiedZone&&(try CityTileGrid.owner(point.x,point.z))==170&&prior.physicsTileIDs==west&&prior.visualTileIDs==east,"actual west body, east visual target, separately resident physical window")
                    }else{
                        try require(action.before.owner==170&&(try CityTileGrid.owner(point.x,point.z))==170&&action.selection.queries.flatMap(\.refs).contains{ $0.kind=="gradient"&&$0.id==169 }&&prior.physicsTileIDs.contains(169) && !prior.visualTileIDs.contains(169),"actual in-zone source target requires western-only physical gradient")
                        gradients+=1
                    }
                    let applied=try stage.recover(stageReceipt,run:token),same=try directOwner.recover(directReceipt,lease:directOwner.lease)
                    try sourceCompare(applied.snapshot,action.after,trace.name+" actual source Recover")
                    try require(applied.snapshot==same&&applied.snapshot.ticks==prior.snapshot.ticks&&applied.snapshot.pose.time==prior.snapshot.pose.time&&applied.snapshot.pose.s==prior.snapshot.pose.s&&applied.visualAvailability == .unavailableAdvancedDynamics&&applied.physicsTileIDs==prior.physicsTileIDs&&applied.visualTileIDs==east&&stage.physicalOwnerForHost==who&&stage.physicalLeaseForHost==l&&UnsafePhysicalKey(stage) != key,"same-clock actual source relocation enters visual center, but does NOT grant presentation or change physical window")
                    try denyEveryVisualRead(stage)
                    token=try stage.resume();try require(token != oldRun&&stage.advance(seconds:dt,run:oldRun)==nil,"old west run cannot re-enter after real source relocation")
                    try denyEveryVisualRead(stage);westActs+=1
                }
            }
            try require(transitions==trace.transitions,trace.name+" exact before-tick source physical window transitions")
            try stage.retire();_=try directOwner.retire(lease:directOwner.lease)
        }
        try require(westTicks==1485&&changes==3&&outside==1&&inZone==1484&&westActs==2&&gradients==1,"actual X26 west/in-zone/gradient source authority witness")
        try require(foreignReads==99&&actualLegacyDraws==12&&staleLegacy==4,"actual legacy positive and advanced foreign/stale coverage")
        try advancedStage.retire();_=try owner.retire(lease:owner.lease);try fixed.retire();try live.retire();try raw.retire()
        _=liveRun1;_=rawRun
        print("CITY_X27_ADVANCED_VISUAL_ADMISSION_PASS actualLegacyPositiveDrawReads=\(actualLegacyDraws) actualLegacyStaleReads=\(staleLegacy) actualSameClockRecoverKeyCollisions=\(sameClockCollisions) actualConsumedRefusals=\(staleReceipts) foreignVisualReadRefusals=\(foreignReads) noFrameObservations=\(noFrame) sourceWestTicks=\(westTicks) physicalChanges=\(changes) westCenter=\(outside) inZone=\(inZone) originalWestRecover=\(westActs) requiredWestGradient=\(gradients) syntheticReducerHandoffCases=\(bookkeepingCases); no advanced render, GPU, app or physical-device claim")
    }
}
