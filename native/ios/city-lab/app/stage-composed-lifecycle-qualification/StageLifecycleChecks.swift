import Foundation
private struct Fault:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func check(_ yes:Bool,_ why:String)throws {if !yes{throw Fault(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T {guard let x=value else{throw Fault(why)};return x}
private struct RecoverSource:Decodable {
    struct Snapshot:Decodable {let ticks,recoveryWarp:Int,pose:CityMotionPose}
    struct Action:Decodable {let tick:Int,before,after:Snapshot}
    struct Row:Decodable {let command:PassAssistCommand,expected:Snapshot}
    struct Trace:Decodable {let name:String,start:CitySessionStart,recoveries:[Action],rows:[Row]}
    let sourceRevision,sourceTree:String,traces:[Trace]
}
#if HIGHWAY_X31_STAGE_LIFECYCLE
private struct Perspective:Decodable {
    struct Traffic:Decodable {let id:Int,truck:Bool,words:[UInt32]?}
    struct Street:Decodable {let id:Int,batch:String,matrix,palette,event:[UInt32]}
    let pin,tree:String,eye:[Double],planes:[[Double]],clip:[Double],width,height:Int,reach:Double,eco,reduced,quiet:Bool
    let bins:[[[UInt32]]],streetRows:[Street],trafficRows:[Traffic]
    func input(_ s:CitySessionSnapshot)throws->CityStageComposedInput {
        let p=s.pose
        try check(s.ticks==0&&p.body.x==0&&p.body.z==127,"actual same-numeric t0 source anchor")
        var lanes=[[Float]](repeating:[0,0,0,0],count:16)
        lanes[0]=[Float(eye[0]),Float(eye[1]),Float(eye[2]),0]
        lanes[1]=[0.07,0.1,0.17,0];lanes[2]=[0.3,0.2,0.43,0]
        lanes[3]=[0.8,0.3,0.9,0];lanes[5]=[0.4,0.29,0.55,0];lanes[13]=[Float(reach),900,0.45,0]
        let columns=stride(from:0,to:16,by:4).map{SIMD4(clip[$0],clip[$0+1],clip[$0+2],clip[$0+3])}
        return .init(terrain:.init(x:p.body.x,z:p.body.z,eye:eye,planes:planes,reach:reach,width:width,height:height,tick:s.ticks),
                     glClipColumns:columns,material:try CityStockTerrainUniforms(lanes),eco:eco,reduced:reduced,quiet:quiet)
    }
}
/// Host-only custody exercises the actual portable terminal latch and
/// app reducer. It is not a MetalFlight, command or presentation event.
@MainActor private final class OldSourceCustody<Frame> {
    let identity:CityStageCommandIdentity
    let latch:CityStageTerminalLatch
    private(set) var retained:Frame?
    init(_ frame:Frame,id:CityStageCommandIdentity){retained=frame;identity=id;latch = .init(id)}
    @discardableResult func terminal(_ receipt:CityStageCommandCompletion)->Bool{
        guard latch.record(receipt)else{return false};retained=nil;return true
    }
}
#endif
@main @MainActor private enum StageLifecycleChecks {
    static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    static func run()throws {
        let a=CommandLine.arguments
        try check(a.count==6,"Recover source, legacy, advanced, composed, perspective source")
        func bytes(_ p:String)throws->Data {try Data(contentsOf:URL(fileURLWithPath:p))}
        let tape=try bytes(a[1]);try check(CityArchiveDigest.hex(tape)=="02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7","original Recover tape")
        let fixture=try JSONDecoder().decode(RecoverSource.self,from:tape)
        try check(fixture.sourceRevision==CityTileGrid.sourceRevision&&fixture.sourceTree==CityTileGrid.sourceTree,"original source")
        let trace=try need(fixture.traces.first{$0.name=="recover-initial-twice"},"two original same-clock Recover actions")
        try check(trace.recoveries.count==2&&trace.rows.count==120,"source replay length")
        let legacy=try CityPracticeResourceBundle.load(root:URL(fileURLWithPath:a[2])),advanced=try CityPracticeAdvancedResourcesV1.load(root:URL(fileURLWithPath:a[3]))
        let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        func stock()throws->CityPracticeStage{
            try CityPracticeStage.openForHost(legacy.stageAssets,trig:.node24LinuxX64,liveMaterialQualification:.canonicalFourTileChase,streamDigest:stream,digest:digest)
        }
        func original()throws->CityPracticeStage{
            try CityPracticeStage.openQualifiedLocalRecoveryForHost(legacy.stageAssets,recoveryAssets:physical,streamDigest:stream,digest:digest)
        }
        func capture(_ s:CityPracticeStage,_ dt:Double,_ reset:Bool,_ w:Int,_ h:Int)throws->CityStageLiveChaseFrame{
            try need(s.sampleLiveChase(need(s.frame(reducedMotion:true),"genuine stock stage scene"),displaySeconds:dt,resetView:reset,width:w,height:h),"genuine current stock live Chase")
        }
        func live(_ s:CityPracticeStage,_ f:CityStageLiveChaseFrame)throws->Bool{
            let before=s.readout,clock=s.liveMaterialSourceClock
            let yes=try s.withAcceptedLiveChaseDraw(f){scene,car in
                try check(scene.chaseViewID==f.viewID&&car.view.chaseViewID==f.viewID&&car.snapshot==before.snapshot&&scene.terrain.uniform.vectors==f.material.uniform.vectors,"actual shared source stage view/pose/material")
                return true
            }==true
            try check(s.readout==before&&s.liveMaterialSourceClock==clock,"source inspection must not step/supply a second material clock")
            return yes
        }
        // Independently exercise the unchanged original live stock lane.
        // Genuine view+material owner identity, not controlled fixture data.
        let city=try stock(),r=try city.resume(),before=city.readout,oldOwner=city.physicalOwnerForHost,oldLease=city.physicalLeaseForHost
        let first=try capture(city,0,true,852,393)
        try check(try live(city,first),"actual first stock source frame")
        let B=try capture(city,1.0/60,false,393,852)
        try check(try !live(city,first)&&live(city,B)&&first.viewID != B.viewID&&first.material.id != B.material.id,"same-clock different camera/material IDs")
        let again=try capture(city,0,true,852,393)
        try check(try !live(city,B)&&live(city,again)&&again.viewID != first.viewID&&again.material.id != first.material.id&&city.readout==before,"same-clock A-B-A camera return must not resurrect old packet")
        let kept=try need(city.liveMaterialSourceClock,"genuine source visual clock")
        try check(city.pause(run:r),"actual stock pause")
        let rr=try city.resume()
        try check(rr != r&&city.readout==before&&city.physicalOwnerForHost==oldOwner&&city.physicalLeaseForHost==oldLease&&city.liveMaterialSourceClock==kept,"same-clock stock pause/resume owner retained")
        try check(try !live(city,again),"equal readout stale stock receipt")
        let afterPause=try capture(city,0,true,852,393)
        try check(try live(city,afterPause)&&city.liveMaterialSourceClock==kept,"actual same source clock after explicit cut")
        try check(city.pause(run:rr),"pause before actual Restart")
        try city.restart()
        try check(city.physicalOwnerForHost != oldOwner&&city.physicalLeaseForHost != oldLease&&city.liveMaterialSourceClock==nil,"actual Restart replaces physical owner and clears old source camera")
        _=try city.resume()
        try check(city.readout==before,"Restart numerically equal readout is not owner equality")
        try check(try !live(city,afterPause),"old owner frame blocked")
        let fresh=try capture(city,0,true,852,393)
        try check(try live(city,fresh)&&city.liveMaterialSourceClock==0,"fresh stock source sample still accepted")
        try city.retire()
        try check(try city.frame(reducedMotion:true)==nil && !live(city,fresh)&&city.readout.physicsHeightBytes==0&&city.readout.visualHeightBytes==0,"actual stock retire")
        // Actual advanced stage, deliberately no drawable output. Its own
        // physical session is the sole source owner throughout original
        // t0 Recovers and every following fixed tick.
        let stage=try original(),foreign=try original(),otherRun=try foreign.resume()
        var run=try stage.resume()
        let origin=stage.readout,owner=stage.physicalOwnerForHost,lease=stage.physicalLeaseForHost
        let foreignRecover=try need(foreign.recoveryPoint(run:otherRun),"actual other owner recovery")
        func disabled()throws {
            try check(try stage.frame(reducedMotion:true)==nil&&stage.liveMaterialSourceClock==nil&&stage.readout.visualAvailability == .unavailableAdvancedDynamics,"advanced source scope still has no actual Chase/material drawable")
        }
        try disabled()
        #if HIGHWAY_X31_STAGE_LIFECYCLE
        let viewBytes=try bytes(a[5])
        try check(CityArchiveDigest.hex(viewBytes)=="0bc83beca55d0fd57373e177c58ae63dc1ee40396b28e698b5c0980f636d6356","actual controlled X30 perspective witness")
        let source=try JSONDecoder().decode(Perspective.self,from:viewBytes),resources=try CityComposedVisualResources.load(root:URL(fileURLWithPath:a[4]))
        try check(source.pin==fixture.sourceRevision&&source.tree==fixture.sourceTree,"view source identity")
        let stockLook=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),kit=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.signatureKit()),store=ZxcAccessoryKitStore("actual-look-owner-host-test")
        let looks=try ZxcAppearanceSelectionOwner(store:store,initial:stockLook,projectedPixels:1000)
        typealias Binding=CityStageComposedSourceBinding<ZxcAppearanceSelectionOwner.Snapshot>
        let oldStock=try stock();_=try oldStock.resume()
        try check(try oldStock.openComposedSourceBinding(resource:resources,acceptsLook:looks.accepts)==nil,"unchanged stock stage refuses opt-in advanced source binding")
        try oldStock.retire()
        let shared=CityTerrainVisualSelectionCache(resources.terrain.selection)
        let unrelated=CityTerrainVisualSelectionCache(resources.terrain.selection)
        let binding=try need(stage.openComposedSourceBinding(resource:resources,terrainCache:shared,acceptsLook:looks.accepts),"same private stage binding and exact caller's terrain cache")
        let otherShared=CityTerrainVisualSelectionCache(resources.terrain.selection)
        weak var previousBinder:Binding?
        do {
            let temporary=try need(foreign.openComposedSourceBinding(resource:resources,terrainCache:otherShared,acceptsLook:looks.accepts),"stage-retained source binding")
            previousBinder=temporary
        }
        try check(previousBinder != nil,"Stage must own source binding even if caller drops external reference")
        let otherBinding=try need(foreign.openComposedSourceBinding(resource:resources,terrainCache:otherShared,acceptsLook:looks.accepts),"actual other private stage binding")
        try check(previousBinder==nil,"replacing opt-in binder releases old Stage-owned reference")
        var events=CityPracticeFrameEvents()
        var composedSamples=0,terminalCuts=0
        func sourceCompare(_ f:Binding.Frame)throws{
            let bins=f.terrain.bins.map{$0.rows.map{[UInt32($0.patch),UInt32($0.owner),$0.worldXWord,$0.worldZWord]}}
            try check(bins==source.bins&&bins.flatMap{$0}.count==32,"actual same stage-bound controlled source terrain")
            try check(f.traffic.rows.map(\.id)==source.trafficRows.map(\.id),"actual same-session moving order")
            for (n,w) in zip(f.traffic.rows,source.trafficRows){try check(n.truck==w.truck&&n.words==w.words,"actual same-session moving matrix")}
            let props=Dictionary(uniqueKeysWithValues:f.street.states.map{($0.key.id,$0)})
            for w in source.streetRows {
                let n=try need(props[w.id]?.row,"actual scoped street row")
                try check(n.batch==w.batch&&n.matrix.words.map(\.bitPattern)==w.matrix&&[n.palette.x,n.palette.y,n.palette.z].map(\.bitPattern)==w.palette&&[n.event.x,n.event.y,n.event.z,n.event.w].map(\.bitPattern)==w.event,"actual street source words")
            }
            composedSamples+=1
        }
        #endif
        for (index,action) in trace.recoveries.enumerated() {
            let previous=run,start=stage.readout
            try check(start.snapshot.ticks==action.tick&&start.snapshot.pose==action.before.pose&&start.snapshot.recoveryWarp==action.before.recoveryWarp,"actual same-clock original Recovery before")
            #if HIGHWAY_X31_STAGE_LIFECYCLE
            let look=try need(looks.capture(),"A effective")
            let actualInput=try source.input(start.snapshot),viewA=UUID(),matA=UUID()
            let a=try need(stage.controlledComposedSourceForHost(binding:binding,run:run,input:actualInput,viewID:viewA,materialID:matA,look:look),"controlled same-stage A")
            let frameA=try need(stage.resolveComposedSource(binding:binding,receipt:a),"actual same-stage source A")
            try sourceCompare(frameA)
            try check(shared.isCurrentSelection(frameA.terrain) && !unrelated.isCurrentSelection(frameA.terrain),"exact supplied terrain cache owns actual composed selection")
            try check(binding.current(frameA)&&frameA.stamp.physicalOwner==owner&&stage.physicalLeaseForHost==lease&&frameA.stamp.snapshot==stage.readout.snapshot,"current exact private stage A, not second physical owner")
            try check(try stage.composedLiveSource(binding:binding,frame:first,look:look)==nil&&binding.current(frameA),"old foreign actual stock Chase cannot enter advanced source")
            let guarded=try stage.withAcceptedComposedSource(binding:binding,frame:frameA){_ in
                try check(!stage.pause(run:run)&&stage.advance(seconds:TickClock.stepSeconds,run:run)==nil,"guarded prepare rejects reentrant Stage mutation")
                return true
            }
            try check(guarded==true&&stage.readout==start&&binding.current(frameA),"guarded current source read preserves Stage")

            let oldID=CityStageCommandIdentity(id:UUID(),stageID:frameA.stamp.stageID,ownerID:frameA.stamp.bindingID,frameEpoch:frameA.stamp.epoch,tick:0,viewID:viewA,presentationRequested:true,materialID:matA)
            let custody=OldSourceCustody(frameA,id:oldID)
            try check(events.start(run)&&events.submitted(oldID,run:run,ownerID:oldID.ownerID,viewID:viewA,tick:0),"synthetic host custody under actual stage epoch")
            let proposed=look.prepared.descriptor==stockLook ? kit:stockLook
            let pending=try looks.request(proposed,store:store)
            let prepared=try need(looks.prepare(pending,projectedPixels:800),"independent B preparation")
            try check(binding.current(frameA)&&looks.accepts(look),"pending appearance preserves A")
            // Reusing exact numerical view values is deliberate. Distinct
            // real stage-issued receipt IDs must retire old source authority.
            let repeatCamera=try need(stage.controlledComposedSourceForHost(binding:binding,run:run,input:actualInput,viewID:viewA,materialID:matA,look:look),"same values new host camera request")
            try check(!binding.current(frameA),"same-clock superseded source receipt denied before resolve")
            var current=try need(stage.resolveComposedSource(binding:binding,receipt:repeatCamera),"fresh distinct same-clock packet")
            // External synchronous binder-only preparation may retire the
            // source request. Its result cannot escape as current.
            let interrupted=try binding.withAcceptedTraffic(current){_,_,_ in
                _=stage.controlledComposedSourceForHost(binding:binding,run:run,input:actualInput,viewID:UUID(),materialID:UUID(),look:look)
                return true
            }
            try check(interrupted==nil && !binding.current(current)&&stage.readout==start,"reentrant new receipt cannot leak old prepared result")
            let reissued=try need(stage.controlledComposedSourceForHost(binding:binding,run:run,input:actualInput,viewID:viewA,materialID:matA,look:look),"reissued source")
            current=try need(stage.resolveComposedSource(binding:binding,receipt:reissued),"reissued actual source")
            let dropped=try binding.withAcceptedTraffic(current){_,_,_ in binding.invalidate();return true}
            try check(dropped==nil && !binding.current(current) && !binding.lifecycleForHost.terrainRun && !binding.lifecycleForHost.trafficRun,"reentrant local invalidate releases source epochs")
            let exactReach=actualInput.terrain,t=actualInput.terrain
            let widened=CityTerrainVisualInput(x:t.x,z:t.z,eye:t.eye,planes:t.planes,reach:Double(Float(t.reach)),width:t.width,height:t.height,tick:t.tick)
            let wrongReach=CityStageComposedInput(terrain:widened,glClipColumns:actualInput.glClipColumns,material:actualInput.material,eco:true,reduced:true,quiet:true)
            try check(exactReach.reach != widened.reach,"independent source Double versus Float32 upload witness")
            let wrongNumerical=try need(stage.controlledComposedSourceForHost(binding:binding,run:run,input:wrongReach,viewID:viewA,materialID:matA,look:look),"host wrong reach numerical observation")
            try check(try stage.resolveComposedSource(binding:binding,receipt:wrongNumerical)==nil,"widened shader Float32 must not authorize source reach")
            let freshInput=try need(stage.controlledComposedSourceForHost(binding:binding,run:run,input:actualInput,viewID:viewA,materialID:matA,look:look),"current exact source after invalid request")
            current=try need(stage.resolveComposedSource(binding:binding,receipt:freshInput),"exact source after refusal")
            try check(!binding.current(frameA)&&binding.current(current),"same-clock superseded source receipt denied")
            let otherReceipt=try need(foreign.controlledComposedSourceForHost(binding:otherBinding,run:otherRun,input:actualInput,viewID:viewA,materialID:matA,look:look),"other owner same numeric camera")
            try check(try binding.resolve(otherReceipt)==nil && binding.current(current),"foreign receipt cannot retire current")
            #endif
            do{_=try stage.recover(foreignRecover,run:run);throw Fault("foreign Recover applied")}catch CityStageError.invalidTransition{}
            try check(stage.readout==start,"actual foreign Recover is inert")
            #if HIGHWAY_X31_STAGE_LIFECYCLE
            try check(binding.current(current),"failed Recover must not cut current composed receipt")
            #endif
            let native=try need(stage.recoveryPoint(run:run),"actual stage source selection"),returned=try stage.recover(native,run:run)
            try check(returned.snapshot.pose==action.after.pose&&returned.snapshot.recoveryWarp==action.after.recoveryWarp&&returned.snapshot.ticks==0&&returned.phase == .paused(.recovered)&&stage.physicalOwnerForHost==owner&&stage.physicalLeaseForHost==lease,"real Recover commits original owner/time and source pose")
            try disabled()
            #if HIGHWAY_X31_STAGE_LIFECYCLE
            try check(!binding.current(current) && (try binding.resolve(a))==nil&&looks.accepts(look),"actual Recover cuts receipt but not effective appearance")
            let cleared=binding.lifecycleForHost
            try check(!cleared.retired&&cleared.hasSession && !cleared.terrainRun && !cleared.trafficRun && !shared.isCurrentSelection(current.terrain),"actual Recover hook clears source generations without replacing physical owner")
            events.stop()
            try check(events.pending==oldID,"portable old terminal must survive stopped source run")
            let new=try need(looks.commit(prepared),"pending appearance commit after native cut")
            try check(custody.retained?.look.generation==look.generation&&looks.accepts(new) && !looks.accepts(look),"old retained A remains while B is effective")
            let wrong=CityStageCommandIdentity(id:oldID.id,stageID:oldID.stageID,ownerID:oldID.ownerID,frameEpoch:UUID(),tick:0,viewID:viewA,presentationRequested:true,materialID:matA)
            let bad=CityStageCommandCompletion(identity:wrong,status:.completed)
            try check(!custody.terminal(bad)&&events.complete(bad)==nil&&custody.retained != nil,"old same-tick wrong terminal is inert")
            let terminal=CityStageCommandCompletion(identity:oldID,status:index==0 ? .completed:.failed)
            try check(custody.terminal(terminal)&&events.complete(terminal)?.currentRun==false && !custody.terminal(terminal)&&events.complete(terminal)==nil&&custody.retained==nil&&looks.accepts(new)&&stage.readout.phase == .paused(.recovered),"exact host old terminal releases A without B reset/display/auto resume")
            terminalCuts+=1
            #endif
            run=try stage.resume();try check(run != previous&&stage.readout.snapshot==returned.snapshot,"actual explicit fresh run")
            #if HIGHWAY_X31_STAGE_LIFECYCLE
            let next=try need(stage.controlledComposedSourceForHost(binding:binding,run:run,input:try source.input(returned.snapshot),viewID:viewA,materialID:matA,look:try need(looks.capture(),"effective B")),"fresh explicit stage receipt")
            let got=try need(binding.resolve(next),"current new same-position source")
            try sourceCompare(got);try check(binding.current(got) && !binding.current(frameA),"old same-position frame cannot resurrect")
            #endif
        }
        #if HIGHWAY_X31_STAGE_LIFECYCLE
        let lastReceipt=try need(stage.controlledComposedSourceForHost(binding:binding,run:run,input:try source.input(stage.readout.snapshot),viewID:UUID(),materialID:UUID(),look:try need(looks.capture(),"effective look")),"last source at t0")
        let last=try need(binding.resolve(lastReceipt),"current pre-tick")
        #endif
        try check(stage.advance(seconds:TickClock.stepSeconds/2,run:run)?.committed==0,"fractional zero native tick")
        #if HIGHWAY_X31_STAGE_LIFECYCLE
        try check(binding.current(last),"fractional zero tick must not cut valid source")
        #endif
        var traceWords=[Double]()
        for (i,row) in trace.rows.enumerated(){
            try check(stage.input(row.command,run:run),"actual stage raw input")
            let advance=try need(stage.advance(seconds:i==0 ? TickClock.stepSeconds/2:TickClock.stepSeconds,run:run),"actual stage fixed tick")
            // Baseline receives the same fractional-time split as overlay.
            try check(advance.committed==1,"one actual native tick")
            let snap=advance.readout.snapshot,w=row.expected
            let q=snap.pose,t=w.pose,a=q.body,b=t.body
            try check(snap.ticks==w.ticks&&snap.recoveryWarp==w.recoveryWarp&&q.time==t.time&&q.gear==t.gear&&q.recovering==t.recovering&&q.reverse==t.reverse&&a.airborne==b.airborne&&a.roadPulse==b.roadPulse&&a.roadSound==b.roadSound&&stage.physicalOwnerForHost==owner&&stage.physicalLeaseForHost==lease,"actual original native feedback")
            let got=[q.s,q.heading,q.yaw,q.slip,q.grade,q.bank,q.airPitch,q.landAt,q.rearWheel,q.frontWheel,q.longitudinal,q.lateral,q.yawRate,q.backTimer,q.tumbleRoll,q.tumblePitch,q.bankRate,q.endRate,a.x,a.z,a.altitude,a.mx,a.mz,a.v,a.vx,a.azimuth,a.loose,a.kerbLift,a.heaveRate,a.deflection,a.strut,a.strutRate,a.pitchRate,a.rollRate,a.roadKick,a.roadSide]
            let expected=[t.s,t.heading,t.yaw,t.slip,t.grade,t.bank,t.airPitch,t.landAt,t.rearWheel,t.frontWheel,t.longitudinal,t.lateral,t.yawRate,t.backTimer,t.tumbleRoll,t.tumblePitch,t.bankRate,t.endRate,b.x,b.z,b.altitude,b.mx,b.mz,b.v,b.vx,b.azimuth,b.loose,b.kerbLift,b.heaveRate,b.deflection,b.strut,b.strutRate,b.pitchRate,b.rollRate,b.roadKick,b.roadSide]
            for (g,w) in zip(got,expected){try check(g.isFinite&&abs(g-w)<=max(2e-12,abs(w)*2e-13),"actual original source numeric feedback tick \(snap.ticks)")}
            traceWords.append(contentsOf:got)
            try disabled()
            #if HIGHWAY_X31_STAGE_LIFECYCLE
            try check(!binding.current(last),"committed native tick retires source receipt")
            #endif
        }
        try check(stage.pause(run:run),"explicit advanced pause for Restart")
        try stage.restart()
        #if HIGHWAY_X31_STAGE_LIFECYCLE
        try check(binding.lifecycleForHost.retired && !binding.lifecycleForHost.hasSession && !binding.lifecycleForHost.terrainRun && !binding.lifecycleForHost.trafficRun,"actual Restart retires old same-session source binding before replacement")
        #endif
        try check(stage.physicalOwnerForHost != owner&&stage.physicalLeaseForHost != lease&&stage.readout.snapshot==origin.snapshot,"actual advanced Restart creates genuine fresh owner")
        run=try stage.resume();try disabled()
        #if HIGHWAY_X31_STAGE_LIFECYCLE
        let renewed=try need(stage.openComposedSourceBinding(resource:resources,terrainCache:shared,acceptsLook:looks.accepts),"new explicit stage source binding after real Restart on shared cache")
        let restartInput=try source.input(stage.readout.snapshot)
        let restartReceipt=try need(stage.controlledComposedSourceForHost(binding:renewed,run:run,input:restartInput,viewID:UUID(),materialID:UUID(),look:try need(looks.capture(),"retained effective appearance")),"new stage source receipt")
        let restartFrame=try need(renewed.resolve(restartReceipt),"fresh private session source frame")
        try sourceCompare(restartFrame)
        try check(shared.isCurrentSelection(restartFrame.terrain) && !shared.isCurrentSelection(last.terrain),"fresh source cache after actual Restart")
        try check(!binding.current(last) && (try binding.resolve(lastReceipt))==nil&&renewed.current(restartFrame),"old session source helper gone after Restart")
        let closeIdentity=CityStageCommandIdentity(id:UUID(),stageID:restartFrame.stamp.stageID,ownerID:restartFrame.stamp.bindingID,frameEpoch:restartFrame.stamp.epoch,tick:0,viewID:restartFrame.stamp.viewID,presentationRequested:true,materialID:restartFrame.stamp.materialID)
        let closingCustody=OldSourceCustody(restartFrame,id:closeIdentity)
        var closeEvents=CityPracticeFrameEvents()
        let closeID=UUID() // explicit portable test ledger request, not actual beginRetire
        try check(closeEvents.start(run)&&closeEvents.submitted(closeIdentity,run:run,ownerID:closeIdentity.ownerID,viewID:restartFrame.stamp.viewID,tick:0)&&closeEvents.beginClosing()&&closeEvents.bindClose(closeID),"host old packet closing custody")
        #endif
        try stage.retire();try foreign.retire()
        try check(stage.readout.phase == .retired&&stage.readout.physicsHeightBytes==0&&stage.readout.visualHeightBytes==0,"real advanced stage retire")
        #if HIGHWAY_X31_STAGE_LIFECYCLE
        try check(!renewed.current(restartFrame) && (try renewed.resolve(restartReceipt))==nil,"actual retire clears source capability")
        try check(renewed.lifecycleForHost.retired && !renewed.lifecycleForHost.hasSession && !renewed.lifecycleForHost.terrainRun && !renewed.lifecycleForHost.trafficRun,"actual close retires source binding")
        try check(closingCustody.retained != nil && !closeEvents.drain(.init(id:closeID,stageID:closeIdentity.stageID,closingEpoch:closeIdentity.frameEpoch,terminal:nil)),"host no-flight claim cannot erase old retained A")
        let finalTerminal=CityStageCommandCompletion(identity:closeIdentity,status:.failed)
        let exactDrain=CityStageDrainReceipt(id:closeID,stageID:closeIdentity.stageID,closingEpoch:closeIdentity.frameEpoch,terminal:finalTerminal)
        try check(closingCustody.terminal(finalTerminal)&&closeEvents.drain(exactDrain)&&closeEvents.drained&&closingCustody.retained==nil && !closeEvents.drain(exactDrain),"exact portable old drain after actual stage retire; no GPU or shown receipt")
        terminalCuts+=1
        print("CITY_X31_COMPOSED_LIFECYCLE_HOST samples=\(composedSamples) portableTerminalCuts=\(terminalCuts) realGPU=false")
        #endif
        let d=traceWords.withUnsafeBytes{Data($0)}
        print("CITY_X31_UNCHANGED_NATIVE_WORDS sha256=\(CityArchiveDigest.hex(d)) numbers=\(traceWords.count)")
        print("CITY_X31_UNCHANGED_STAGE_PASS stockViewCuts=3 stockRestart=1 actualRecover=2 actualRawTicks=120 actualAdvancedRestart=1 sourceNoDrawable=122")
    }
}
