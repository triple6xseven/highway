import Foundation

private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ why:String)throws {if !yes{throw Failure(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T {guard let value else{throw Failure("missing " + why)};return value}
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
    struct Selection:Decodable{let point:Point?}
    struct Row:Decodable{let command:PassAssistCommand,expected:Snapshot,active:[Int]}
    struct Action:Decodable {let tick:Int,selection:Selection,before,after:Snapshot,active:[Int]}
    struct Transition:Decodable,Equatable {let beforeTick:Int,ids:[Int]}
    struct Trace:Decodable {let name:String,start:CitySessionStart,rows:[Row],action:Action,transitions:[Transition]}
    let sourceRevision,sourceTree:String,traces:[Trace]
}

@main struct QualifiedRecoveryAdapterChecks {
    @MainActor static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func run()throws {
        let a=CommandLine.arguments
        try require(a.count==6,"canonical source, X26 authority, actual legacy/advanced package, stock source")
        func bytes(_ p:String)throws->Data{try Data(contentsOf:URL(fileURLWithPath:p))}
        let legacy=try CityPracticeResourceBundle.load(root:URL(fileURLWithPath:a[3])),advanced=try CityPracticeAdvancedResourcesV1.load(root:URL(fileURLWithPath:a[4]))
        let original=try JSONDecoder().decode(RecoverSource.self,from:bytes(a[1])),westSource=try JSONDecoder().decode(WestSource.self,from:bytes(a[2]))
        let sourceMaterial=try JSONDecoder().decode(StockTerrainFixture.self,from:bytes(a[5]))
        let dry=try CityStockTerrainUniforms(need(sourceMaterial.frames.first{$0.name=="dry"},"actual source overhead dry").uniform)
        let pin=CityTileGrid.sourceRevision,tree=CityTileGrid.sourceTree,east=CityTileGrid.scopeIDs,west=[169,170,187,188]
        try require(original.sourceRevision==pin&&original.sourceTree==tree&&westSource.sourceRevision==pin&&westSource.sourceTree==tree&&sourceMaterial.pin==pin&&sourceMaterial.tree==tree,"actual source identity")
        let archive=try CityTileArchive(data:advanced.terrainWest,scope:.qualifiedWest),registry=try CityTrafficRegistry(data:advanced.trafficRegistry)
        func digest(_ data:Data)throws->String{CityArchiveDigest.hex(data)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var data=Data();try read{data.append($0)};return try digest(data)}
        func open(_ start:CitySessionStart = .orbital)throws->CityQualifiedRecoveryAdapter {
            try CityQualifiedRecoveryAdapter.openForHost(legacy:legacy,advanced:advanced,start:start,streamDigest:stream,digest:digest)
        }
        func direct(_ start:CitySessionStart)throws->CityVehicleSession {
            try CityVehicleSession(archive:archive,start:start,tiles:start == .trafficOncomingPass||start == .towerGraded ? west:east,capacity:4,
              referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
              trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
        }
        func connect(_ adapter:CityQualifiedRecoveryAdapter)throws->NativeArrowSurfaceHandlers<CityStageRun> {
            let handlers=try need(adapter.handlers(),"actual input handlers")
            try require(adapter.handlers()==nil&&adapter.confirmAttachment(true),"one actual input transport attachment");adapter.setFocused(true)
            try require(adapter.state.activeRun==nil&&adapter.state.canResume,"focus only allows explicit resume")
            return handlers
        }
        let dt=TickClock.stepSeconds,neutral=PassAssistCommand(steer:0,throttle:0,brake:0,handbrake:0,nitro:false)
        let point=NativeInputPoint(x:120,y:120),swipe=NativeInputPoint(x:120,y:65)
        // Actual old source scene is accepted by its own real legacy owner,
        // not a fabricated old frame. The new adapter never admits it.
        let old=try CityPracticeStage.openForHost(legacy.stageAssets,trig:.node24LinuxX64,streamDigest:stream,digest:digest),oldRun=try old.resume()
        let foreignScene=try need(old.frame(reducedMotion:true),"actual foreign legacy scene")
        try require(try old.withAcceptedComposite(foreignScene,sourceUniform:dry,width:512,height:512){_,_,_ in true}==true,"real foreign source scene is actually accepted by correct owner")
        let adapter=try open(),sourceOwner=try direct(.orbital),handlers=try connect(adapter)
        var router=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),token=try adapter.resume()
        let owner=adapter.physicalOwnerForHost,lease=adapter.physicalLeaseForHost
        let foreign=try open(),foreignHandlers=try connect(foreign),foreignRun=try foreign.resume()
        _=foreignHandlers
        let foreignReceipt=try need(foreign.recoveryPoint(run:foreignRun),"actual other owner native receipt")
        try require(adapter.state.readout.snapshot.pose==foreignScene.readout.snapshot.pose&&adapter.state.readout.physicsTileIDs==east&&adapter.state.readout.visualTileIDs==east,"actual same initial numeric source state")
        try require(try adapter.frameForHost()==nil && !adapter.acceptsForeignSceneForHost(foreignScene,sourceUniform:dry),"adapter never grants advanced frame or foreign legacy scene")
        // The adapter factory accepts only the actual sealed package type.
        // Corrupt alternate bytes cannot construct that value or replace an
        // existing stage. Exercise the real package loader on a temporary
        // same-size corruption, without modifying either source package.
        let fm=FileManager.default,temp=fm.temporaryDirectory.appendingPathComponent(UUID().uuidString,isDirectory:true)
        let corrupt=temp.appendingPathComponent("CityPracticeAdvancedAssetsV1",isDirectory:true)
        try fm.createDirectory(at:corrupt,withIntermediateDirectories:true);defer{try? fm.removeItem(at:temp)}
        var altered=advanced.terrainWest;altered[16]^=1
        try altered.write(to:corrupt.appendingPathComponent("terrain-west.json"))
        try advanced.trafficRegistry.write(to:corrupt.appendingPathComponent("traffic-registry.json"))
        let unchanged=adapter.state
        do{_=try CityPracticeAdvancedResourcesV1.load(root:corrupt);throw Failure("same-size corrupt alternate package admitted")}catch CityPracticeAdvancedResourceError.wrongDigest("terrain-west.json"){}
        try require(adapter.state==unchanged&&adapter.physicalOwnerForHost==owner&&adapter.physicalLeaseForHost==lease,"invalid alternate package cannot change current owner or run")
        let trace=try need(original.traces.first{$0.name=="recover-initial-twice"},"actual original source t0 two actions")
        try require(trace.recoveries.count==2,"two original source t0 actions")
        var t0=0,stale=0,foreignCount=0,terminalCases=0,terminalNegatives=0,touchCuts=0,noFrame=1,syntheticForeignStage=0,retireBlocked=0
        // The real stage remains one owner across both Recover actions;
        // its corresponding test-only reducer stage identity must also be
        // stable. Different synthetic command/view/epoch IDs are per flight.
        let syntheticStageID=UUID(),syntheticOwnerID=UUID()
        for (i,action) in trace.recoveries.enumerated() {
            let clock=Double(i+1)*32
            // Real reducer creates gas-lock and actual simultaneous held
            // gas/steer. Half an actual fixed tick is not consumed yet.
            _=router.begin(i*10+1,control:.gasLock,point:point);router.move(i*10+1,point:swipe,over:.gasLock);router.end(i*10+1,terminal:.ended,point:swipe);router.finishPhysicalSequence(terminal:.ended)
            try require(adapter.state.gasLocked,"actual gas-lock swipe latched before Recover")
            _=router.begin(i*10+2,control:.gas,point:point);_=router.begin(i*10+3,control:.right,point:point)
            let captured=token,oldTouch=try need(handlers.begin(.right,point,captured),"actual captured old run touch receipt")
            try require(adapter.state.liveTouchCount>=2&&adapter.state.gasLocked,"actual holds and latched Gas Lock before source transition")
            try require(adapter.advance(at:clock,run:captured)?.due==0&&adapter.advance(at:clock+dt/2,run:captured)?.due==0,"actual initial timestamp and fractional timer remainder")
            let before=adapter.state,stamp=adapter.timestampForHost
            try require(before.readout.snapshot.ticks==0&&before.readout.snapshot.pose==action.before.pose&&before.readout.snapshot.recoveryWarp==action.before.recoveryWarp,"actual same-clock source state before Recover")
            let selected=try need(adapter.recoveryPoint(run:captured),"actual current native stage selection"),independent=try need(sourceOwner.recoveryPoint(lease:sourceOwner.lease),"independent current native selection"),p=try need(action.selection.point,"actual source selected point")
            try require(selected.selection==independent.selection&&selected.selection.point.x==p.x&&selected.selection.point.z==p.z&&selected.selection.point.azimuth==p.azimuth&&selected.selection.point.s==p.s,"actual own source selection, no injected coordinates")
            // Deliberately synthetic pending event identity, not a Metal
            // command or advanced frame. The production adapter cannot
            // create such a pending command. Actual reducer must preserve
            // its exact identity across the real physical Recover cut.
            let oldID=CityStageCommandIdentity(id:UUID(),stageID:syntheticStageID,ownerID:syntheticOwnerID,frameEpoch:UUID(),tick:0,viewID:UUID(),presentationRequested:true,materialID:UUID())
            if i>0 {
                let otherID=CityStageCommandIdentity(id:UUID(),stageID:UUID(),ownerID:syntheticOwnerID,frameEpoch:UUID(),tick:0,viewID:UUID(),presentationRequested:true,materialID:UUID())
                try require(!adapter.recordSyntheticFlightForHost(otherID,run:captured)&&adapter.state==before,"foreign synthetic stage identity cannot bind to actual persistent reducer");syntheticForeignStage+=1
            }
            try require(adapter.recordSyntheticFlightForHost(oldID,run:captured)&&adapter.receiptObservationsForHost==1,"synthetic old bookkeeping under actual current run")
            let withPending=adapter.state
            do{_=try adapter.recover(foreignReceipt,run:captured);throw Failure("foreign receipt applied")}catch CityStageError.invalidTransition{}
            try require(adapter.state==withPending&&adapter.timestampForHost==stamp&&adapter.receiptObservationsForHost==1,"foreign receipt must preserve actual held input, event and timestamp");foreignCount+=1
            // In particular stale run/missing frame cannot change physical
            // snapshot, timer or input when an actual native receipt exists.
            do{_=try adapter.recover(selected,run:foreignRun);throw Failure("foreign run applied")}catch CityQualifiedRecoveryAdapter.Failure.invalidTransition{}
            try require(adapter.state==withPending&&adapter.timestampForHost==stamp,"wrong native run is inert");stale+=1
            let result=try adapter.recover(selected,run:captured),expected=try sourceOwner.recover(independent,lease:sourceOwner.lease)
            try require(result.snapshot==expected&&result.snapshot.pose==action.after.pose&&result.snapshot.recoveryWarp==action.after.recoveryWarp&&result.snapshot.recoveryWarp==before.readout.snapshot.recoveryWarp!+1&&result.snapshot.ticks==0&&result.snapshot.pose.time==before.readout.snapshot.pose.time&&result.snapshot.pose.s==before.readout.snapshot.pose.s&&adapter.physicalOwnerForHost==owner&&adapter.physicalLeaseForHost==lease,"actual original same-owner Recover state including all retained histories")
            try require(adapter.state.activeRun==nil&&adapter.state.inputLease==nil&&adapter.receiptObservationsForHost==0,"successful Recover must revoke app run and old observations")
            try require(adapter.state.pendingTerminal==oldID,"successful Recover must retain exact old pending terminal")
            try require(adapter.state.readout.phase == .paused(.recovered)&&adapter.state.liveTouchCount==0 && !adapter.state.gasLocked&&adapter.timestampForHost==nil,"actual Recover clears raw holds, Gas Lock and adapter time")
            try require(adapter.advance(at:clock+2*dt,run:captured)==nil&&handlers.begin(.gas,point,captured)==nil,"old real timer and touch lease revoked")
            try require(try adapter.frameForHost()==nil && !adapter.acceptsForeignSceneForHost(foreignScene,sourceUniform:dry),"successful physical Recover never authorizes visual frame")
            touchCuts+=1;noFrame+=1;t0+=1
            let stopped=adapter.state
            do{_=try adapter.resume();throw Failure("explicit Resume must reject while exact old terminal pending")}catch CityQualifiedRecoveryAdapter.Failure.terminalPending{}
            try require(adapter.state==stopped && adapter.state.activeRun==nil,"explicit Resume must reject while exact old terminal pending")
            do{try adapter.retire();throw Failure("retire discarded exact old pending terminal")}catch CityQualifiedRecoveryAdapter.Failure.terminalPending{}
            try require(adapter.state==stopped,"retire cannot discard old pending custody");retireBlocked+=1
            let wrong=CityStageCommandIdentity(id:oldID.id,stageID:oldID.stageID,ownerID:oldID.ownerID,frameEpoch:UUID(),tick:0,viewID:oldID.viewID,presentationRequested:true,materialID:oldID.materialID)
            let syntheticDisplay=CityStageDrawablePresentation(identity:oldID,presentedTime:Double(i+1))
            try require(!adapter.receiveTerminal(.init(identity:wrong,status:.completed))&&adapter.observeSyntheticPresentationForHost(syntheticDisplay)==nil&&adapter.state==stopped,"different same-tick old terminal or old presentation is inert")
            terminalNegatives+=2
            do{_=try adapter.recover(selected,run:captured);throw Failure("duplicate retired actual Recover cause")}catch CityQualifiedRecoveryAdapter.Failure.invalidTransition{}
            try require(adapter.state==stopped,"duplicate request cannot drain or reset");stale+=1
            let terminal=CityStageCommandCompletion(identity:oldID,status:i==0 ? .completed:.failed)
            try require(adapter.receiveTerminal(terminal)&&adapter.state.pendingTerminal==nil&&adapter.state.activeRun==nil&&adapter.state.readout==stopped.readout&&adapter.state.canResume,"exact synthetic old terminal frees the real reducer barrier without auto Resume or physics mutation")
            try require(!adapter.receiveTerminal(terminal)&&adapter.observeSyntheticPresentationForHost(syntheticDisplay)==nil,"duplicate terminal/display cannot re-credit")
            terminalCases+=1;terminalNegatives+=2
            token=try adapter.resume();try require(token != captured&&adapter.state.readout.snapshot==expected,"explicit fresh current run after exact terminal")
            let resumed=adapter.state
            do{_=try adapter.recover(selected,run:token);throw Failure("consumed same-clock stage selection revived")}catch CityStageError.invalidTransition{}
            try require(adapter.state==resumed&&adapter.timestampForHost==nil,"same-clock old stage receipt inert on new run");stale+=1
            handlers.move(oldTouch,point,.gas,captured);handlers.end(oldTouch,.ended,point,captured)
            router.end(i*10+2,terminal:.ended,point:point);router.end(i*10+3,terminal:.ended,point:point);router.finishPhysicalSequence(terminal:.ended)
            try require(adapter.state.liveTouchCount==0 && !adapter.state.gasLocked,"actual stale physical UP/MOVE cannot actuate fresh reducer run")
        }
        // After second real source t0 action, no held input/debt survives.
        // New absolute time is a fresh timestamp, not a catch-up interval.
        try require(adapter.advance(at:128,run:token)?.due==0&&adapter.advance(at:128+dt/2,run:token)?.due==0,"fresh explicit run discards old fractional time")
        let step=try need(adapter.advance(at:128+dt,run:token),"fresh actual neutral native tick")
        _=try sourceOwner.step(neutral,lease:sourceOwner.lease)
        try require(step.committed==1&&step.readout.snapshot==sourceOwner.snapshot,"actual new input sampler is neutral after Recover")
        // A genuine external focus edge retires active input/event clocks;
        // focus gain does not issue a run. Stale source receipt remains inert.
        router.interrupt(.backgrounded)
        try require(adapter.state.readout.phase == .paused(.focusLost)&&adapter.state.activeRun==nil&&adapter.state.inputLease==nil&&adapter.timestampForHost==nil,"actual background capture interruption cuts app/stage run")
        adapter.setFocused(true);try require(adapter.state.activeRun==nil&&adapter.state.canResume,"focus gain no implicit Resume")
        _=try adapter.resume();_=router.begin(40,control:.gas,point:point);router.layoutChanged(coordinatesInvalidated:true)
        try require(adapter.state.readout.phase == .paused(.focusLost)&&adapter.state.activeRun==nil&&adapter.state.inputLease==nil&&adapter.timestampForHost==nil && !adapter.state.focused && !adapter.state.canResume,"actual layout invalidation requires external eligibility recertification")
        do{_=try adapter.resume();throw Failure("layout-invalid explicit Resume bypassed eligibility")}catch CityQualifiedRecoveryAdapter.Failure.ineligible{}
        adapter.setFocused(true);try require(adapter.state.activeRun==nil&&adapter.state.canResume,"explicit layout eligibility never auto Resume")
        _=try adapter.resume();try adapter.retire();_=try sourceOwner.retire(lease:sourceOwner.lease)
        try require(adapter.state.retired&&adapter.state.readout.phase == .retired&&adapter.state.readout.physicsHeightBytes==0&&adapter.state.readout.visualHeightBytes==0,"real old physical/visual cache retirement, no synthetic GPU drain")
        // Actual original source west trajectories. The test-only source
        // sampler feeds only original raw controls through the SAME
        // timestamp/run/Recover adapter transaction and actual stage clock.
        var rawTicks=0,westActions=0,changes=0,outside=0,inZone=0,missing=0
        func sourceCompare(_ result:CitySessionSnapshot,_ source:WestSource.Snapshot,_ label:String)throws {
            let p=result.pose,b=p.body
            try require(result.ticks==source.ticks&&p.time==source.time&&p.s==source.s&&result.recoveryWarp==source.warp&&result.patch.patchMemory.words==source.patch.words&&result.patch.patchMemory.ready==source.patch.ready&&result.patch.patchMemory.quiet==source.patch.quiet&&(try CityTileGrid.owner(b.x,b.z))==source.owner,label+" actual source tick/clock/warp/tile/patch")
            for (g,w) in zip([b.x,b.z,b.azimuth],[source.body.x,source.body.z,source.body.azimuth]){try require(abs(g-w)<=max(2e-12,abs(w)*2e-13),label+" actual source pose")}
        }
        for trace in westSource.traces {
            let a=try open(trace.start),o=try direct(trace.start),identity=a.physicalOwnerForHost,l=a.physicalLeaseForHost
            _=try connect(a);var run=try a.resume(),time=0.0,transitions=[WestSource.Transition]()
            try require(a.advanceSourceForHost(at:time,run:run,raw:neutral)?.due==0,"actual source run initial timestamp")
            for (i,row) in trace.rows.enumerated(){
                let before=a.state.readout,x=o.snapshot.pose.body.x,wanted=x < -105 ? west:x > -95 ? east:o.tileIDs
                if o.tileIDs != wanted{_=try o.admit(wanted,lease:o.lease)}
                _=try o.step(row.command,lease:o.lease);time+=dt
                let r=try need(a.advanceSourceForHost(at:time,run:run,raw:row.command),"actual source adapter tick")
                try require(r.due==1&&r.committed==1&&r.readout.snapshot==o.snapshot&&r.readout.physicsTileIDs==row.active&&r.readout.visualTileIDs==east&&a.physicalOwnerForHost==identity&&a.physicalLeaseForHost==l,trace.name+" actual source native same owner/window")
                try sourceCompare(r.readout.snapshot,row.expected,trace.name+" row \(i+1)")
                if before.physicsTileIDs != r.readout.physicsTileIDs{transitions.append(.init(beforeTick:i+1,ids:r.readout.physicsTileIDs));changes+=1}
                let inside=east.contains(row.expected.owner)
                try require(try a.frameForHost()==nil && r.readout.visualAvailability==(inside ? .unavailableAdvancedDynamics:.unavailableOutsideQualifiedZone),"actual advanced source scope never produces frame")
                if inside{inZone+=1}else{outside+=1};rawTicks+=1;noFrame+=1
                if i+1==trace.action.tick {
                    let action=trace.action,prior=a.state.readout,oldRun=run
                    try sourceCompare(prior.snapshot,action.before,trace.name+" source before Recover")
                    let selected=try need(a.recoveryPoint(run:run),"actual source adapter recovery selection"),independent=try need(o.recoveryPoint(lease:o.lease),"actual independent selection"),point=try need(action.selection.point,"original source point")
                    try require(selected.selection==independent.selection&&selected.selection.point.x==point.x&&selected.selection.point.z==point.z&&selected.selection.point.azimuth==point.azimuth&&selected.selection.point.s==point.s,"actual current own physical selection")
                    let got=try a.recover(selected,run:run),expected=try o.recover(independent,lease:o.lease)
                    try sourceCompare(got.snapshot,action.after,trace.name+" source after Recover")
                    try require(got.snapshot==expected&&got.snapshot.ticks==prior.snapshot.ticks&&got.snapshot.pose.time==prior.snapshot.pose.time&&got.snapshot.pose.s==prior.snapshot.pose.s&&got.visualAvailability == .unavailableAdvancedDynamics&&got.physicsTileIDs==prior.physicsTileIDs&&a.physicalOwnerForHost==identity&&a.physicalLeaseForHost==l,"actual native Recover relocates, no owner/time/history reset or visual enable")
                    try require(a.state.activeRun==nil&&a.state.inputLease==nil&&a.state.pendingTerminal==nil&&a.timestampForHost==nil&&a.state.readout.phase == .paused(.recovered),"actual no-flight source Recover app cut")
                    try require(try a.frameForHost()==nil && !a.acceptsForeignSceneForHost(foreignScene,sourceUniform:dry),"actual source relocated center still denies old foreign visual admission")
                    try require(a.advanceSourceForHost(at:time+dt,run:oldRun,raw:row.command)==nil,"retired source timer inert")
                    run=try a.resume();try require(run != oldRun&&a.advanceSourceForHost(at:time,run:run,raw:neutral)?.due==0,"explicit source Resume uses fresh timestamp, not catchup")
                    westActions+=1;noFrame+=1
                }
            }
            try require(transitions==trace.transitions,trace.name+" exact source before-tick physical transitions")
            try a.retire();_=try o.retire(lease:o.lease)
        }
        // Actual missing competitive source selection must not cut a valid
        // run/held input, nor fabricate an alternative safe location.
        for start in [CitySessionStart.checkpointUnsafeStop,.checkpointEastOutside] {
            let a=try open(start),h=try connect(a),run=try a.resume()
            var router=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:h);_=router.begin(1,control:.gas,point:point)
            let before=a.state
            do{_=try a.recoveryPoint(run:run);throw Failure("missing actual competitive source terrain hidden")}catch CityCheckpointError.missingTerrain{}
            try require(a.state==before,"unavailable source selection must leave current input/event/state untouched");missing+=1
            try a.retire()
        }
        try foreign.retire();_=old.pause(run:oldRun);try old.retire()
        try require(t0==2&&foreignCount==2&&stale==6&&terminalCases==2&&terminalNegatives==8&&syntheticForeignStage==1&&retireBlocked==2&&touchCuts==2&&rawTicks==1485&&changes==3&&outside==1&&inZone==1484&&westActions==2&&missing==2,"complete source/adapter handoff coverage")
        print("CITY_X28_QUALIFIED_RECOVERY_ADAPTER_PASS actualT0Recoveries=\(t0) actualForeignRefusals=\(foreignCount) staleRequests=\(stale) actualTouchCuts=\(touchCuts) syntheticTerminalHandoffs=\(terminalCases) syntheticTerminalNegatives=\(terminalNegatives) syntheticForeignStage=\(syntheticForeignStage) retireBlocked=\(retireBlocked) sourceWestTicks=\(rawTicks) physicalChanges=\(changes) sourceWestRecoveries=\(westActions) westCenter=\(outside) inZone=\(inZone) actualMissingSelections=\(missing) corruptPackageRefused=1 noFrameObservations=\(noFrame); source/host only, no advanced GPU/app/display/device claim")
    }
}
