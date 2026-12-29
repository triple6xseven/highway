import Foundation
private struct Fault:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func check(_ yes:Bool,_ why:String)throws {if !yes{throw Fault(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T{guard let x=value else{throw Fault(why)};return x}
private struct Recovery:Decodable {
    struct Side:Decodable{let ticks,recoveryWarp:Int,pose:CityMotionPose}
    struct Action:Decodable{let tick:Int,before,after:Side}
    struct Row:Decodable{let command:PassAssistCommand,expected:Side}
    struct Blocked:Decodable{let tick:Int,command:PassAssistCommand,reason:String}
    struct Trace:Decodable{let name:String,start:CitySessionStart,initial:Side,rows:[Row],recoveries:[Action],blocked:Blocked?}
    let sourceRevision,sourceTree:String,traces:[Trace]
}
private struct Visual:Decodable {
    struct Expected:Decodable{let reset,changed:Bool,words:[Double]}
    struct Row:Decodable{let phase:String,tick,warp:Int,dt:Double,safe,legacy:Expected}
    struct Trace:Decodable{let name:String,rows:[Row]}
    let pin,tree,sourceTapeSHA256:String,traces:[Trace]
}
#if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
private struct Eco:Decodable{
    let pin,tree:String,eye:[Double],planes:[[Double]],clip:[Double],width,height:Int,reach:Double,eco,reduced,quiet:Bool
    func input(_ s:CitySessionSnapshot)throws->CityStageComposedInput{
        let p=s.pose
        try check(s.ticks==0&&p.body.x==0&&p.body.z==127,"actual same-numeric t0")
        var l=[[Float]](repeating:[0,0,0,0],count:16)
        l[0]=[Float(eye[0]),Float(eye[1]),Float(eye[2]),0];l[1]=[0.07,0.1,0.17,0];l[2]=[0.3,0.2,0.43,0]
        l[3]=[0.8,0.3,0.9,0];l[5]=[0.4,0.29,0.55,0];l[13]=[Float(reach),900,0.45,0]
        let columns=stride(from:0,to:16,by:4).map{SIMD4(clip[$0],clip[$0+1],clip[$0+2],clip[$0+3])}
        return .init(terrain:.init(x:p.body.x,z:p.body.z,eye:eye,planes:planes,reach:reach,width:width,height:height,tick:s.ticks),
           glClipColumns:columns,material:try CityStockTerrainUniforms(l),eco:eco,reduced:reduced,quiet:quiet)
    }
}
#endif
@main @MainActor private enum Checks{
    static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    static func run()throws{
        let a=CommandLine.arguments
        try check(a.count==7,"source Recover, visual history witness, legacy, advanced, composed, Eco fixture")
        func bytes(_ p:String)throws->Data{try Data(contentsOf:URL(fileURLWithPath:p))}
        let tape=try bytes(a[1]),witness=try bytes(a[2])
        try check(CityArchiveDigest.hex(tape)=="02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7"&&CityArchiveDigest.hex(witness)=="acefe3aac8917c42255c9d3d910f8679d57bd5dc76fb495b6e5cbbf82498c767","exact original source/review witnesses")
        let original=try JSONDecoder().decode(Recovery.self,from:tape),visual=try JSONDecoder().decode(Visual.self,from:witness)
        try check(original.sourceRevision==CityTileGrid.sourceRevision&&original.sourceTree==CityTileGrid.sourceTree&&visual.pin==original.sourceRevision&&visual.tree==original.sourceTree,"source identity")
        let legacy=try CityPracticeResourceBundle.load(root:URL(fileURLWithPath:a[3])),advanced=try CityPracticeAdvancedResourcesV1.load(root:URL(fileURLWithPath:a[4]))
        let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        func open(_ start:CitySessionStart = .orbital)throws->CityPracticeStage{
            try CityPracticeStage.openQualifiedLocalRecoveryForHost(legacy.stageAssets,recoveryAssets:physical,start:start,streamDigest:stream,digest:digest)
        }
        let foreign=try open(),frun=try foreign.resume(),foreignReceipt=try need(foreign.recoveryPoint(run:frun),"foreign actual recovery")
        var words=[Double](),ticks=0,warps=0,noFrames=0
        func compare(_ now:CitySessionSnapshot,_ source:Recovery.Side)throws {
            let p=now.pose,q=source.pose,b=p.body,c=q.body
            try check(now.ticks==source.ticks&&now.recoveryWarp==source.recoveryWarp&&p.time==q.time&&p.gear==q.gear&&p.reverse==q.reverse,"actual original source clock/status")
            let got=[p.s,p.heading,p.yaw,p.slip,p.grade,p.bank,p.airPitch,p.landAt,p.rearWheel,p.frontWheel,p.longitudinal,p.lateral,p.yawRate,p.backTimer,b.x,b.z,b.altitude,b.mx,b.mz,b.v,b.vx,b.azimuth,b.loose,b.kerbLift,b.heaveRate,b.deflection,b.strut,b.strutRate,b.pitchRate,b.rollRate,b.roadKick,b.roadSide]
            let expected=[q.s,q.heading,q.yaw,q.slip,q.grade,q.bank,q.airPitch,q.landAt,q.rearWheel,q.frontWheel,q.longitudinal,q.lateral,q.yawRate,q.backTimer,c.x,c.z,c.altitude,c.mx,c.mz,c.v,c.vx,c.azimuth,c.loose,c.kerbLift,c.heaveRate,c.deflection,c.strut,c.strutRate,c.pitchRate,c.rollRate,c.roadKick,c.roadSide]
            for (g,w) in zip(got,expected){try check(g.isFinite&&abs(g-w)<=max(2e-12,abs(w)*2e-13),"actual native feedback number tick \(now.ticks)")}
            words.append(contentsOf:got)
        }
        func noFrame(_ s:CityPracticeStage)throws {
            try check(try s.frame(reducedMotion:true)==nil&&s.liveMaterialSourceClock==nil,"advanced remains actually unavailable; review cannot activate legacy camera or material")
            noFrames+=1
        }
        // Unchanged real stock live source route survives the same test
        // overlay. No advanced wrapper can be opened there.
        let stock=try CityPracticeStage.openForHost(legacy.stageAssets,trig:.node24LinuxX64,liveMaterialQualification:.canonicalFourTileChase,streamDigest:stream,digest:digest)
        let stockRun=try stock.resume()
        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
        try check(try !stock.openPoseReviewForHost(run:stockRun),"old stock source rejects advanced review factory")
        #endif
        func stockView(_ dt:Double,_ reset:Bool,_ width:Int,_ height:Int)throws->CityStageLiveChaseFrame{
            try need(stock.sampleLiveChase(need(stock.frame(reducedMotion:true),"genuine stock scene"),displaySeconds:dt,resetView:reset,width:width,height:height),"genuine stock Chase")
        }
        let A=try stockView(0,true,852,393),B=try stockView(1.0/60,false,393,852)
        try check(try stock.withAcceptedLiveChaseDraw(A){_,_ in true}==nil&&stock.withAcceptedLiveChaseDraw(B){_,_ in true}==true&&A.viewID != B.viewID&&A.material.id != B.material.id,"unchanged stock same-clock A-B gate")
        let stockBefore=stock.readout,stockClock=stock.liveMaterialSourceClock
        try check(stock.pause(run:stockRun),"actual stock pause");_=try stock.resume()
        try check(stock.readout==stockBefore&&stock.liveMaterialSourceClock==stockClock,"unchanged stock source time on cut")
        let C=try stockView(0,true,852,393)
        try check(try stock.withAcceptedLiveChaseDraw(C){_,_ in true}==true,"unchanged stock current draw")
        try stock.retire()
        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
        let ecoBytes=try bytes(a[6]);try check(CityArchiveDigest.hex(ecoBytes)=="0bc83beca55d0fd57373e177c58ae63dc1ee40396b28e698b5c0980f636d6356","actual X31 Eco fixture")
        let eco=try JSONDecoder().decode(Eco.self,from:ecoBytes),resources=try CityComposedVisualResources.load(root:URL(fileURLWithPath:a[5]))
        var captures=0,visualWords=0,legacyNumericalRed=0,warpResets=0,plainCuts=0,coCuts=0,negativeReads=0
        func poseWords(_ f:CityVehiclePoseFrame)->[Double]{[f.rack.angle,f.frontSpin,f.rearSpin,f.direction,f.sceneBearing,f.verticalBase]}
        func parity(_ actual:[Double],_ expected:[Double],_ label:String)throws{
            try check(actual.count==expected.count,label+" count")
            for (v,w) in zip(actual,expected){try check(v.isFinite&&abs(v-w)<=max(2e-12,abs(w)*2e-13),label+" actual \(v) != source \(w)");visualWords+=1}
        }
        #endif
        for traceSource in visual.traces{
            let trace=try need(original.traces.first{$0.name==traceSource.name},"source trace")
            let stage=try open(trace.start),owner=stage.physicalOwnerForHost,lease=stage.physicalLeaseForHost
            var run=try stage.resume(),at=0
            try compare(stage.readout.snapshot,trace.initial);try noFrame(stage)
            #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
            try check(try stage.openPoseReviewForHost(run:run),"host review projections share actual Stage source")
            var last:X32PoseReviewReceipt?
            let shared=CityTerrainVisualSelectionCache(resources.terrain.selection)
            let look=UUID()
            var sourceBinding:CityStageComposedSourceBinding<UUID>?,sourceFrame:CityStageComposedSourceBinding<UUID>.Frame?
            if trace.name=="recover-initial-twice"{
                sourceBinding=try need(stage.openComposedSourceBinding(resource:resources,terrainCache:shared,acceptsLook:{$0==look}),"actual existing X31 same-stage source binder")
            }
            func observe(_ phase:String)throws{
                guard at<traceSource.rows.count else{throw Fault("missing original visual sample")}
                let w=traceSource.rows[at],s=stage.readout,prior=last
                try check(w.phase==phase&&w.tick==s.snapshot.ticks&&w.warp==s.snapshot.recoveryWarp,"matching original source display interval")
                let f=try need(stage.poseReviewForHost(run:run,dt:w.dt),"actual prospective advanced pose sample")
                try check(f.safe.physicalOwner==owner&&f.safe.pose.snapshot==s.snapshot&&f.unsafeLegacy.snapshot==s.snapshot&&stage.readout==s&&stage.physicalLeaseForHost==lease,"both host projections share one actual current private physical owner")
                try check(f.safe.didReset==w.safe.reset&&f.safe.didResetForWarp==w.safe.changed,"actual source warp must force reset on same-time view")
                try parity(poseWords(f.safe.pose),w.safe.words,"advanced actual original warp sample")
                try parity(poseWords(f.unsafeLegacy),w.legacy.words,"unchanged legacy negative-control continuation")
                if w.safe.changed{
                    warpResets+=1
                    if zip(poseWords(f.safe.pose),poseWords(f.unsafeLegacy)).contains(where:{abs($0-$1)>1e-8}){legacyNumericalRed+=1}
                }
                if let prior{try check(try stage.withPoseReviewForHost(prior){_ in true}==nil,"superseded old sample not accepted");negativeReads+=1}
                try check(try stage.withPoseReviewForHost(f){_ in
                    try check(!stage.pause(run:run)&&stage.advance(seconds:TickClock.stepSeconds,run:run)==nil,"guarded read cannot mutate Stage")
                    return true
                }==true,"actual current guarded advanced read")
                if let sourceBinding,s.snapshot.ticks==0 {
                    let r=try need(stage.controlledComposedSourceForHost(binding:sourceBinding,run:run,input:try eco.input(s.snapshot),viewID:UUID(),materialID:UUID(),look:look),"controlled X31 source")
                    let v=try need(stage.resolveComposedSource(binding:sourceBinding,receipt:r),"actual X31 source packet")
                    try check(sourceBinding.current(v)&&shared.isCurrentSelection(v.terrain)&&v.snapshot==f.safe.pose.snapshot,"same physical snapshot across actual X31 binder and new pose probe")
                    sourceFrame=v
                }
                last=f;captures+=1;at+=1
            }
            try observe("initial")
            // Genuine failed presentation sampling before any state change
            // does not reset or discard the current successfully sampled view.
            let initial=try need(last,"initial stage pose")
            do{_=try stage.poseReviewForHost(run:run,dt:.nan);throw Fault("invalid pose cadence accepted")}catch CityVehiclePoseError.invalidSample{}
            try check(try stage.withPoseReviewForHost(initial){_ in true}==true,"invalid visual sample preserves current valid presentation")
            #else
            at=1
            #endif
            var actionIndex=0
            for (i,row) in trace.rows.enumerated(){
                while actionIndex<trace.recoveries.count&&trace.recoveries[actionIndex].tick==i{
                    let action=trace.recoveries[actionIndex],before=stage.readout,oldRun=run
                    try compare(before.snapshot,action.before)
                    #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
                    let old=try need(last,"actual pre-Recover display")
                    try check(try stage.withPoseReviewForHost(old){_ in true}==true,"current before source action")
                    #endif
                    do{_=try stage.recover(foreignReceipt,run:run);throw Fault("foreign Recover applied")}catch CityStageError.invalidTransition{}
                    try check(stage.readout==before,"foreign Recover changed physics")
                    #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
                    try check(try stage.withPoseReviewForHost(old){_ in true}==true,"failed Recover must not reset prior pose")
                    if let sourceBinding,let sourceFrame{try check(sourceBinding.current(sourceFrame),"failed Recover must not reset composed binding")}
                    #endif
                    let receipt=try need(stage.recoveryPoint(run:run),"actual owned source selection")
                    let returned=try stage.recover(receipt,run:run)
                    try compare(returned.snapshot,action.after)
                    try check(returned.snapshot.ticks==before.snapshot.ticks&&returned.snapshot.pose.time==before.snapshot.pose.time&&returned.snapshot.pose.s==before.snapshot.pose.s&&stage.physicalOwnerForHost==owner&&stage.physicalLeaseForHost==lease&&returned.phase == .paused(.recovered),"actual same-clock Recover committed to original owner")
                    #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
                    try check(try stage.withPoseReviewForHost(old){_ in true}==nil && !stage.poseReviewActiveForHost,"actual Recover revokes previous pose")
                    if let sourceBinding,let sourceFrame{
                        try check(!sourceBinding.current(sourceFrame) && !shared.isCurrentSelection(sourceFrame.terrain),"actual Recover cuts X31 composed packet and X32 pose together")
                        coCuts+=1
                    }
                    #endif
                    try noFrame(stage)
                    run=try stage.resume();try check(run != oldRun&&stage.readout.snapshot==returned.snapshot,"explicit fresh run does not recreate physical owner")
                    #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
                    try observe("recover")
                    #else
                    at+=1
                    #endif
                    actionIndex+=1;warps+=1
                }
                try check(stage.input(row.command,run:run),"raw original source action")
                let next=try need(stage.advance(seconds:TickClock.stepSeconds,run:run),"actual fixed step")
                try check(next.committed==1,"actual source tick must commit")
                try compare(next.readout.snapshot,row.expected);try noFrame(stage);ticks+=1
                #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
                try check(!stage.poseReviewActiveForHost,"actual Stage epoch cut must revoke local advanced pose run")
                if let old=last{try check(try stage.withPoseReviewForHost(old){_ in true}==nil,"actual tick cut revokes old view")}
                #endif
                if (i+1)%2==0 {
                    #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
                    try observe("tick")
                    #else
                    at+=1
                    #endif
                    // A real plain same-clock Pause/Resume is not a source
                    // newRide. Baseline and candidate make the same cut.
                    if i==79{
                        let saved=stage.readout,oldRun=run
                        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
                        let old=try need(last,"current pre-pause pose"),beforeWords=poseWords(old.safe.pose)
                        #endif
                        try check(stage.pause(run:run),"real plain pause")
                        run=try stage.resume()
                        try check(run != oldRun&&stage.readout==saved,"plain same-clock resume source identity")
                        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
                        try check(try stage.withPoseReviewForHost(old){_ in true}==nil,"same-readout old run must not regain pose capability")
                        let resumed=try need(stage.poseReviewForHost(run:run,dt:0),"first view after ordinary pause")
                        try check(!resumed.safe.didReset && !resumed.safe.didResetForWarp&&poseWords(resumed.safe.pose)==beforeWords,"plain pause/resume retires token but must preserve pose history")
                        last=resumed;plainCuts+=1
                        #endif
                    }
                }
            }
            try check(at==traceSource.rows.count&&actionIndex==trace.recoveries.count,"every actual source visual and Recover action visited")
            try check(stage.pause(run:run),"explicit advanced restart prepare")
            try stage.restart();let nextOwner=stage.physicalOwnerForHost
            try check(nextOwner != owner&&stage.physicalLeaseForHost != lease&&stage.readout.snapshot.ticks==0&&stage.readout.snapshot.recoveryWarp==0,"actual Restart fresh native owner and source clock")
            run=try stage.resume()
            #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
            try check(!stage.poseReviewBoundForHost,"actual Restart must retire old review owner")
            if let last{try check(try stage.withPoseReviewForHost(last){_ in true}==nil,"old source projection cannot revive after actual owner replacement")}
            try check(try stage.openPoseReviewForHost(run:run),"fresh explicit new session visual owner")
            let fresh=try need(stage.poseReviewForHost(run:run,dt:0),"fresh new actual native pose")
            try check(fresh.safe.physicalOwner==nextOwner&&fresh.safe.didReset && !fresh.safe.didResetForWarp&&fresh.safe.pose.frontSpin==0&&fresh.safe.pose.rearSpin==0,"fresh owner uses initial source ride cut not old warp history")
            try stage.retire()
            try check(!stage.poseReviewBoundForHost && (try stage.withPoseReviewForHost(fresh){_ in true})==nil,"actual retire clears prospective view owner")
            #else
            try stage.retire()
            #endif
            try check(stage.readout.physicsHeightBytes==0&&stage.readout.visualHeightBytes==0,"actual source retired")
        }
        // Genuine unavailable recovery selection cannot cut a valid pose;
        // genuine physical step refusal must cut, even with zero committed.
        let noRecovery=try need(original.traces.first{$0.name=="recover-missing-gradient"},"missing terrain source trace")
        let missing=try open(noRecovery.start),missingRun=try missing.resume(),missingBefore=missing.readout
        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
        try check(try missing.openPoseReviewForHost(run:missingRun),"missing-safe-point actual view")
        let beforeMissing=try need(missing.poseReviewForHost(run:missingRun,dt:0),"current before missing Recovery")
        #endif
        do{_=try missing.recoveryPoint(run:missingRun);throw Fault("missing actual terrain accepted")}catch CityCheckpointError.missingTerrain{}
        try check(missing.readout==missingBefore,"missing point changes no physics")
        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
        try check(try missing.withPoseReviewForHost(beforeMissing){_ in true}==true,"missing actual Recover must not retire current view")
        #endif
        try missing.retire()
        let refused=try need(original.traces.first{$0.name=="recover-line-lock-refusal"},"actual source line lock")
        let fail=try open(refused.start),failRun=try fail.resume(),blocked=try need(refused.blocked,"actual blocked command")
        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
        try check(try fail.openPoseReviewForHost(run:failRun),"actual pre-refusal source")
        #endif
        for row in refused.rows{
            try check(fail.input(row.command,run:failRun),"actual preceding source command")
            let result=try need(fail.advance(seconds:TickClock.stepSeconds,run:failRun),"actual pre-refusal step")
            try check(result.committed==1,"actual pre-refusal successful tick")
            try compare(result.readout.snapshot,row.expected)
        }
        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
        let beforeFailure=try need(fail.poseReviewForHost(run:failRun,dt:0),"current physical owner before refused tick")
        #endif
        let failBefore=fail.readout.snapshot
        try check(fail.input(blocked.command,run:failRun),"raw original blocked command")
        let stopped=try need(fail.advance(seconds:TickClock.stepSeconds,run:failRun),"actual failed native batch")
        try check(stopped.committed==0&&stopped.readout.snapshot==failBefore&&stopped.readout.phase == .refused(.lineLock),"actual failed zero-commit native step")
        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
        try check(try fail.withPoseReviewForHost(beforeFailure){_ in true}==nil&&fail.poseReviewForHost(run:failRun,dt:0)==nil,"actual failed physical batch revokes view/run without rewinding physics")
        #endif
        try fail.retire();try foreign.retire()
        try check(ticks==1398&&warps==4,"complete original source traces")
        #if HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST
        try check(captures==706&&warpResets==4&&legacyNumericalRed==2&&plainCuts==3&&coCuts==2,"full original advanced pose regression count")
        print("CITY_X32_ADVANCED_LIFECYCLE_PASS sourceViews=\(captures) checkedVisualNumbers=\(visualWords) mandatoryWarpCuts=\(warpResets) actualLegacyNumericalRed=\(legacyNumericalRed) ordinaryPausePreserved=\(plainCuts) X31JointCuts=\(coCuts) staleSampleRefusals=\(negativeReads) noGPU=true")
        #endif
        print("CITY_X32_BASELINE_SOURCE_PASS ticks=\(ticks) Recover=\(warps) nativeNumbers=\(words.count) digest=\(CityArchiveDigest.hex(words.withUnsafeBytes{Data($0)})) unavailableVisualChecks=\(noFrames) actualMissingPoint=1 actualFailedStep=1 stockChase=true")
    }
}
