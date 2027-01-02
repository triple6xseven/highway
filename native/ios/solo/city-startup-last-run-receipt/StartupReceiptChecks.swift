import Foundation
@main @MainActor enum StartupReceiptChecks {
    enum Failure:Error,CustomStringConvertible {case invalid(String);var description:String{switch self{case .invalid(let s):return s}}}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws{if try !yes(){throw Failure.invalid(message)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.invalid(label)};return x}
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true),resources=try CityComposedVisualResources.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1"))
        let legacy=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        let domain=CityExpandedWorldDomain.observedWestOrchid147
        try require(domain.available && CityExpandedWorldDomain.product==domain && domain.tileIDs.count==147,"exact selected West147")
        let physical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:domain,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        // Genuine selected product Stage host entry point; no physical drawable.
        let session=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:physical,domain:domain,streamDigest:stream,digest:digest)
        let handlers=try need(session.handlers(),"actual single input owner")
        try require(session.confirmAttachment(true) && session.handlers()==nil,"one actual attachment")
        session.setFocused(true);session.certifyLayout(true)
        let crestRoot=root.appendingPathComponent("ZxcAppearanceStockV1/vehicles/zxc-mobile")
        let crest=try CityCrestVisualSupport.load(base:crestRoot.appendingPathComponent("geometry.json"),sidecar:crestRoot.appendingPathComponent("materials.json"),catalogRoot:crestRoot.deletingLastPathComponent().deletingLastPathComponent())
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let collision=try need(physical.matchedCollisionReceipt,"matched archive")
        let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot,matchedCollision:collision)
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings"))
        let facades=try CityHeliosFacadeSupplement.loadProductAsterion(base:base,bundleRoot:root)
        let palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),archive:archive)
        let skyline=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline"))
        let parked=try CityParkedTrafficArchive(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin")),registry:try CityTrafficRegistry(data:physical.registry))
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")))
        let glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        var population=CityAsterionPopulationAssets(facades:facades,skyline:skyline,palms:palms,parked:parked,decoration:CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt()))
        population.forest=try CityOriginalForestResources.load(root:root.appendingPathComponent(CityOriginalForestResources.directory),archive:archive)
        let initial=session.readout.snapshot,physicalOwner=session.physicalOwnerForHost,owner=UUID()
        var proof=CityAsterionPresentationProof(),positive=0,stale=0,negative=0,report=[String:[String:Any]]()
        try require(initial.ticks==0 && !session.presentationAvailable && handlers.currentLease()==nil,"no input or display before any receipt")
        func open(_ mode:CityChaseMode,_ time:Double,_ ready:Bool=true)throws->CityStageRun{
            let run=try session.beginDrawablePreview(),tick=session.readout.snapshot.ticks
            try require(proof.begin(run,tick:tick,owner:owner) && proof.lastStartupTimeout==nil && proof.run==run,"fresh real Stage run clears previous terminal diagnostic")
            try require(try session.openAsterionSource(run:run,terrain:resources.terrain,obstacles:obstacles,population:population,crestSupport:crest,drivingMode:mode),"actual selected source")
            try require(proof.poll(run,time:time,uploadReady:ready)==(ready ? .draw:.wait) && handlers.currentLease()==nil && !session.presentationAvailable && !proof.canDrive,"before presentation input unavailable")
            return run
        }
        func frame(_ run:CityStageRun,_ mode:CityChaseMode)throws->(CityAsterionSourceFrame,CityStageCommandIdentity){
            let frozen=session.readout.snapshot,baseline=try need(session.initialDrawableInterval(run:run),"actual zero interval")
            try require(baseline.committed==0 && baseline.due==0 && baseline.readout.snapshot==frozen && session.physicalOwnerForHost==physicalOwner,"no pre-display physics")
            let f=try need(try session.prepareAsterionSource(run:run,width:986,height:455),"actual source frame")
            try require(f.camera.view.drivingMode==mode && f.camera.view.fov==(mode == .stockReducedCloseNoOptics ? 53:68) && f.camera.resetView && f.sourceReadout==session.readout,"actual chosen mount/reset")
            let i=try need(try session.withAsterionScene(f){p,_,_,current in
                try require(current(),"actual Stage scene")
                _=try CityAdvancedSkyPacket.prepareAsterion(p)
                return try session.drawableIdentity(f,resourceOwner:owner)
            },"actual Stage-minted command identity (not GPU submission)")
            try require(i.viewID==f.camera.id && i.materialID==f.sourceID && i.tick==frozen.ticks && i.presentationRequested,"full exact identity")
            return(f,i)
        }
        // Explicitly synthetic command/display callbacks, bound to actual Stage identities.
        // Never feed a synthetic callback to a physical device or claim actual GPU/display.
        func completion(_ i:CityStageCommandIdentity,_ status:CityStageCommandStatus = .completed)->CityStageCommandCompletion{.init(identity:i,status:status)}
        func shown(_ i:CityStageCommandIdentity,_ time:Double)->CityStageDrawablePresentation{.init(identity:i,presentedTime:time)}
        func paused(_ run:CityStageRun)throws {
            let frozen=session.readout.snapshot
            try require(session.pause(run:run),"actual user Pause")
            proof.stop()
            try require(session.readout.snapshot==frozen && session.activeRun==nil && handlers.currentLease()==nil && !session.presentationAvailable && !proof.canDrive,"pause revokes input+display, no physics modification")
        }
        var oldRun:CityStageRun?,oldIdentity:CityStageCommandIdentity?,oldPermit:CityAsterionDisplayedPermit?,firstCamera:CityAdvancedChaseProjection?
        for (index,mode) in [CityChaseMode.stockReducedNoOptics,.stockReducedCloseNoOptics,.stockReducedNoOptics].enumerated(){
            let t=100.0+20*Double(index),run=try open(mode,t)
            let (f,i)=try frame(run,mode)
            if let oldRun,let oldIdentity,let oldPermit {
                try require(run != oldRun && i.frameEpoch != oldIdentity.frameEpoch && i.viewID != oldIdentity.viewID && i.materialID != oldIdentity.materialID && i.stageID==oldIdentity.stageID && !session.acceptDrawableStart(oldPermit),"new actual run cannot accept old permit")
                stale+=1
            }
            if index==0 {firstCamera=f.camera.view}
            if index==1 {try require(f.camera.view.eye != firstCamera?.eye,"actual Close differs")}
            if index==2 {try require(f.camera.view.eye==firstCamera?.eye && f.camera.view.glClip==firstCamera?.glClip,"actual default restored at frozen snapshot")}
            try require(proof.submit(i,run:run,view:f.camera.id,tick:f.tick) && proof.pending==i && !proof.canDrive && handlers.currentLease()==nil,"submission alone no authority")
            if let oldIdentity {
                try require(!proof.complete(completion(oldIdentity)).matched && proof.presented(shown(oldIdentity,t+0.1)).permit==nil && proof.pending==i,"stale older terminal+shown cannot consume current command")
                stale+=2
            }
            let first=index==1 ? proof.presented(shown(i,t+0.2)):proof.complete(completion(i))
            try require(first.permit==nil && !proof.canDrive && handlers.currentLease()==nil && !session.presentationAvailable,"either lone callback cannot authorize input")
            let second=index==1 ? proof.complete(completion(i)):proof.presented(shown(i,t+0.2))
            let permit=try need(second.permit,"both matching synthetic callback receipts reconcile")
            try require(session.acceptDrawableStart(permit) && session.presentationAvailable && proof.canDrive && handlers.currentLease()==run,"actual typed Stage accepts only exact current synthetic reconciled permit")
            try require(!session.acceptDrawableStart(permit) && proof.presented(shown(i,t+0.3)).permit==nil && proof.lastStartupTimeout==nil,"duplicate permit/display refused")
            try require(session.readout.snapshot==initial,"same no-physics camera switch snapshot")
            if index==2 {
                var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers)
                let p=NativeInputPoint(x:100,y:100)
                try require(touch.begin(900,control:.gas,point:p),"actual gas only after exact reconciled permit")
                touch.move(900,point:.init(x:100,y:64),over:.gas)
                let baseline=try need(session.advance(at:t+1,run:run),"actual first driving callback")
                try require(baseline.committed==0 && (try session.observeDrawableInterval(run:run,width:986,height:455)),"first driving baseline")
                let advance=try need(session.advance(at:t+1+TickClock.stepSeconds,run:run),"actual guarded driving step")
                try require(advance.committed==1 && advance.readout.snapshot.ticks==1,"one real committed physics tick after synthetic permit")
                try require(try session.observeDrawableInterval(run:run,width:986,height:455),"actual observe-only step")
            }
            oldRun=run;oldIdentity=i;oldPermit=permit;positive+=1
            try paused(run)
            try require(!session.acceptDrawableStart(permit) && !session.acceptsAsterionSource(f),"paused old permit/source stale")
        }
        let frozen=session.readout.snapshot
        try require(frozen.ticks==1,"all negative attempts retain a nonzero inherited tick")
        func evidence(_ label:String,_ reason:CityStartupTimeoutEvidence.Reason,_ state:CityStartupTimeoutEvidence.CommandState,_ ready:Bool)throws->CityStartupTimeoutEvidence {
            let e=try need(proof.lastStartupTimeout,"typed actual terminal gate observation")
            try require(e.reason==reason && e.commandState==state && e.firstTick==frozen.ticks && e.uploadReadyAtTerminalPoll==ready,"exact reason/state/tick")
            try require(!proof.canDrive && handlers.currentLease()==nil && !session.presentationAvailable && session.readout.snapshot==frozen,"terminal startup never arms physics/input")
            let status=try e.attaching(to:["status":e.notice,"firstFrameDisplayed":false,"committedTick":frozen.ticks])
            let nested=status["lastRunTimeout"]as? [String:Any]
            try require(nested?.keys.sorted()==["commandState","firstTick","reason","uploadReadyAtTerminalPoll"] && nested?["reason"]as? String==reason.rawValue && nested?["commandState"]as? String==state.rawValue,"bounded exact wire nested reason, no IDs/timestamps")
            report[label]=["mode":"cityExpanded","ticks":frozen.ticks,"diagnostics":["schema":"highway-native-city-preview-diagnostics-v1","sourceRevision":String(repeating:"a",count:40),"build":"66"],"cityStartup":status]
            negative+=1;return e
        }
        do {
            let t=200.0,run=try open(.stockReducedNoOptics,t,false)
            try require(proof.poll(run,time:t+8,uploadReady:false) == .wait && proof.lastStartupTimeout==nil,"old exact 8s bound unchanged")
            try require(proof.poll(run,time:t+8.001,uploadReady:false) == .uploadTimeout,"actual upload terminal")
            let e=try evidence("upload",.uploadTimeout,.notSubmitted,false)
            try require(proof.poll(run,time:t+9,uploadReady:true) == .uploadTimeout && proof.lastStartupTimeout==e,"terminal sticky; later upload not reclassified")
            try paused(run);try require(proof.lastStartupTimeout==e,"pause/copy preserves terminal reason")
        }
        do {
            let t=300.0,run=try open(.stockReducedCloseNoOptics,t)
            _=try frame(run,.stockReducedCloseNoOptics) // no submit, like unavailable drawable
            try require(proof.poll(run,time:t+5,uploadReady:true) == .draw && proof.lastStartupTimeout==nil,"old exact 5s bound unchanged")
            try require(proof.poll(run,time:t+5.001,uploadReady:true) == .displayTimeout,"missing submission actual terminal")
            let e=try evidence("noSubmit",.displayTimeout,.notSubmitted,true)
            try paused(run);try require(proof.lastStartupTimeout==e,"last run retained")
        }
        do {
            let t=400.0,run=try open(.stockReducedCloseNoOptics,t), (f,i)=try frame(run,.stockReducedCloseNoOptics)
            try require(proof.submit(i,run:run,view:f.camera.id,tick:f.tick),"real identity in pending slot")
            try require(proof.poll(run,time:t+5,uploadReady:true) == .wait && proof.poll(run,time:t+5.001,uploadReady:true) == .displayTimeout,"pending exact deadline")
            let e=try evidence("pendingTerminal",.displayTimeout,.commandPending,true)
            try require(proof.presented(shown(i,t+6)).permit==nil && proof.lastStartupTimeout==e,"late shown alone no permit or reclassification")
            try paused(run);try require(proof.pending==i && proof.lastStartupTimeout==e,"Pause retains pending/drain obligation and reason")
            let attempted=try session.beginDrawablePreview();try require(!proof.begin(attempted,tick:frozen.ticks,owner:owner),"fresh receipt refuses undrained old command")
            try require(session.pause(run:attempted),"revoke refused preview attempt")
            let late=proof.complete(completion(i));try require(late.matched && late.permit==nil && proof.pending==nil && proof.lastStartupTimeout==e,"late old terminal drains but cannot repair last timeout or drive")
        }
        do {
            let t=500.0,run=try open(.stockReducedNoOptics,t), (f,i)=try frame(run,.stockReducedNoOptics)
            try require(proof.submit(i,run:run,view:f.camera.id,tick:f.tick),"actual identity pending")
            if let oldIdentity {try require(!proof.complete(completion(oldIdentity)).matched && !proof.canDrive,"stale terminal at equal/older tick refused")}
            let c=proof.complete(completion(i));try require(c.matched && c.permit==nil && proof.pending==nil && handlers.currentLease()==nil,"exact successful command still not displayed")
            try require(proof.poll(run,time:t+5,uploadReady:true) == .wait && proof.poll(run,time:t+5.001,uploadReady:true) == .displayTimeout,"missing display after exact terminal")
            let e=try evidence("missingPresented",.displayTimeout,.terminalCompletedAwaitingPresentation,true)
            let late=proof.presented(shown(i,t+6));try require(late.permit==nil && !proof.canDrive && handlers.currentLease()==nil && proof.lastStartupTimeout==e,"terminal reason blocks late exact presentation")
            try paused(run);try require(proof.lastStartupTimeout==e,"prior timeout kept through Pause")
        }
        do {
            let t=600.0,run=try open(.stockReducedCloseNoOptics,t)
            if let oldRun{try require(proof.poll(oldRun,time:t-2,uploadReady:false) == .wait && proof.lastStartupTimeout==nil,"stale poll cannot alter current diagnostic")}
            try require(proof.poll(run,time:t-0.1,uploadReady:true) == .invalidClock,"backward actual gate clock")
            let e=try evidence("invalidClock",.invalidClock,.notSubmitted,true)
            try paused(run);try require(proof.lastStartupTimeout==e,"retained distinct invalid clock")
        }
        // Actual restart clears latest-run evidence, not by manufacturing display.
        try session.restart();proof.clearStartupTimeoutAfterRestart()
        try require(proof.lastStartupTimeout==nil && session.readout.snapshot.ticks==0 && handlers.currentLease()==nil && !session.presentationAvailable,"actual restart clears diagnostic")
        try session.retire();try require(session.readout.phase == .retired,"actual product owner retired")
        try require(positive==3 && negative==5 && stale==6,"exact actual positive and negative census")
        let raw=try JSONSerialization.data(withJSONObject:report,options:[.sortedKeys]);try raw.write(to:URL(fileURLWithPath:CommandLine.arguments[2]))
        print("CITY_STARTUP_ACTUAL_STAGE_HOST_PASS mounts=\(positive) positiveSyntheticReceiptPairs=\(positive) actualPhysicsTicks=1 staleRefusals=\(stale) terminalNegatives=\(negative) actualGPU=false actualDrawable=false physicalIPhone=false")
    }
}
