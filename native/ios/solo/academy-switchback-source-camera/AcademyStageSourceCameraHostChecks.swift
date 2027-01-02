import Foundation
#if canImport(CoreGraphics)
import CoreGraphics
#endif
@main @MainActor enum AcademyStageHostChecks {
    struct Fault:Error,CustomStringConvertible {let description:String}
    static func check(_ yes:@autoclosure ()->Bool,_ message:String)throws {if !yes(){throw Fault(description:message)}}
    static let point=NativeInputPoint(x:120,y:120)
    static let viewport=CGRect(x:0,y:0,width:896,height:414),safe=CGRect(x:56,y:8,width:784,height:377)
    static let title=CGRect(x:56,y:8,width:214,height:46)
    static let chrome=[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)]
    static let focused=NativeStageLifecycle(foreground:true,processActive:true,sceneActive:true,visible:true)
    static let lost=NativeStageLifecycle(foreground:true,processActive:false,sceneActive:false,visible:true)
    static func observation(_ b:NativeAcademyTouchBinding)->NativeStagePracticeObservation{b.stageObservation}
    /// Actual coordinator effects + real generic touch binding and owner.
    /// Geometry/foreground are the existing Linux synthetic host seam.
    /// No actual UIKit, GPU, renderer, outer-menu readiness or drain claim.
    @MainActor final class Host {
        let c=NativeStageModeCoordinator(practiceAdmission:.qualifiedSwitchbackAcademy)
        let b:NativeAcademyTouchBinding,store:NativeSoloRecordStore
        var route:NativeArrowTouchDispatch<Int,GroundedFrameLease>
        var resource:NativeStageResource!,run:NativeStageRun?,time=20.0
        var direct:NativeAcademySession
        var compared=0,rendered=0,completionWrites=0,steerDebt=0.0
        var expectedFlow=0.0,sourceCamera=NativeAcademySourceCamera(),lastCameraTime:Double?,actualCameraSamples=0
        var lastDomain:NativeAcademyRenderDomain?
        var seen:Set<NativeArrowControl>=[]
        init(_ index:Int,store:NativeSoloRecordStore)throws {
            self.store=store;b=try .init(lesson:index,seed:0x84f21,start:.sunsetIsles)
            direct=try NativeAcademySession(index:index)
            guard let h=b.attachForHostTest()else{throw Fault(description:"attachment")}
            route=NativeArrowTouchDispatch(handlers:h)
            try check(c.configureInitialSwitchbackAcademy(lesson:index),"initial mode")
            guard case .prepare(let r)?=c.start().first else{throw Fault(description:"resource")}
            resource=r
            try check(b.snapshot.phase == .paused && b.frameLease==nil,"prepare paused")
            // Sole host-specific readiness observation for the native input
            // owner. Real Stage additionally requires actual renderer.
            try effects(c.prepared(r,result:.readyPaused))
            try effects(c.updateLifecycle(focused))
            try check(b.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"layout")
            try effects(c.practiceLayoutObserved(r,observation(b)))
            try check(c.presentation.status == .practicePaused && run==nil && b.frameLease==nil,"gain does not resume")
        }
        func effects(_ xs:[NativeStageEffect])throws {
            for x in xs{
                switch x {
                case let .practiceLifecycle(g,foreground:foreground,focused:focus):
                    try check(g==resource,"foreign lifecycle")
                    if foreground{b.foregrounded()}else{b.backgrounded()}
                    if focus{b.focusGained()}else{b.focusLost()}
                case let .pausePractice(g):
                    try check(g==resource,"foreign pause")
                    b.pause()
                case let .drawing(g,r):
                    try check(g==resource,"foreign drawing")
                    run=r
                    try check(r.map{c.accepts($0)} ?? true,"unowned scheduling")
                case let .resumePractice(op):
                    try check(c.permitsOperation(op),"resume op")
                    let ok=b.resume()
                    try effects(c.practiceResumed(op,result:.init(resumed:ok,observation:observation(b))))
                    if ok {
                        time+=1
                        let l=b.frameLease!
                        try check(b.frame(at:time,lease:l).disposition == .baseline,"first frame baseline")
                    }
                case let .resetPractice(op,preserveRunning:preserve):
                    try check(c.permitsOperation(op),"reset op")
                    let old=b.snapshot,oldLease=b.frameLease
                    let next=op.kind == .nextAcademyLesson
                    if next{try b.next()}else{try b.reset()}
                    if !preserve{b.pause()}
                    direct=try NativeAcademySession(index:old.lesson.index+(next ? 1:0))
                    expectedFlow=0
                    try check(b.sourceCameraFlow==0,"actual new generation source flow reset")
                    let new=b.snapshot
                    try check(new.generation != old.generation && new.player==direct.player.snapshot && new.pace==direct.pace?.snapshot && new.lesson==direct.lesson,"actual fresh Academy setup")
                    try check(new.player.ground.motion.v==22 && new.player.history.ticks==0 && !new.player.history.started && new.input.liveCount==0 && b.completion==nil && b.isFreshGrid,"fresh moving grid")
                    try effects(c.practiceReset(op,result:.init(resetSucceeded:true,atFreshGrid:true,freshDrivingLease:oldLease != nil && b.frameLease != nil && oldLease != b.frameLease,observation:observation(b),academyLesson:new.lesson.index)))
                    route.finishPhysicalSequence(terminal:.lostCapture);seen=[];steerDebt=0
                    if run != nil {time+=1;_ = b.frame(at:time,lease:b.frameLease!)}
                default:throw Fault(description:"unexpected host effect \(x)")
                }
            }
        }
        func resume()throws {try effects(c.userResume());try check(run != nil && b.frameLease != nil,"deliberate resume")}
        func render()throws {
            let state=b.snapshot,g=state.generation
            let p=NativeAcademyRenderDomain.Presentation(clock:time,dream:0,flow:0.99,detail:1,factor:0.6,aspect:2,reverse:false,eco:false,reduced:false,paused:state.phase != .driving)
            try b.withRenderFrame(generation:g,presentation:p){d,f in
                try d.validateForEncoding(f)
                try check(b.ownsRenderDomain(d),"actual material owner recognizes exact current render domain")
                // Even an otherwise-valid separately constructed source
                // domain with the SAME UUID cannot claim this actual binding.
                let foreign=try NativeAcademyRenderDomain(generation:g,lesson:state.lesson.index,seed:0x84f21,start:.sunsetIsles)
                try check(!b.ownsRenderDomain(foreign),"foreign same-generation visual owner")
                lastDomain=d
                try check(f.tick==state.player.history.ticks && f.player.station==state.player.ground.motion.s && f.player.speed==state.player.ground.motion.v,"actual scoped scene pose")
                try check(f.pace?.tick==state.pace?.history.ticks && f.frozen==(state.phase != .driving || state.lesson.complete || state.lesson.failed),"actual scoped pace/frozen")
                try check(abs(f.presentation.flow-expectedFlow)<1e-11 && abs(b.sourceCameraFlow-expectedFlow)<1e-11,"actual scoped original source flow; refuse caller-forged .99")
                let cameraSample=try NativeAcademyCameraSample(state.player),dt=f.frozen ? 0:min(0.1,max(0,lastCameraTime.map{time-$0} ?? 0))
                let view=try sourceCamera.advance(cameraSample,generation:g,tick:f.tick,time:f.time,dt:dt,flow:f.presentation.flow,view:.chase,width:896,height:448,reduced:false,shake:true)
                try check([view.eye.x,view.eye.y,view.eye.z,view.fov,view.shaderHorizon].allSatisfy(\.isFinite) && abs(view.eye.x)<=7.42,"actual source view of scoped same owner pose")
                if f.tick==0 && view.changed && f.frozen{try check(abs(view.eye.z-8.1044)<1e-10 && abs(view.eye.y-2.7616)<1e-10,"actual fresh source moving-grid framing") }
                lastCameraTime=time;actualCameraSamples+=1
            }
            rendered+=1
        }
        private let controls:[NativeArrowControl]=[.left,.right,.gas,.brake,.handbrake,.nitro]
        /// Test-only physical contact traffic. It uses no direct input or
        /// state injection. Continuous source steering requests are pulse-
        /// density modulated onto original binary Arrows; pedals use the
        /// real 60-point feather geometry. Direct solver consumes actually
        /// sampled (not requested) commands for an independent owner check.
        func tick(_ requested:PassAssistCommand,analog:Bool=true)throws->NativeAcademyFrame{
            guard let r=run,let lease=b.frameLease else{throw Fault(description:"no current run")}
            let steer:Double
            if analog {
                steerDebt += requested.steer
                if steerDebt>=0.5{steer=1;steerDebt-=1}
                else if steerDebt <= -0.5{steer = -1;steerDebt+=1}
                else{steer=0}
            }else{steer=requested.steer}
            let pressures=[steer<0 ? 1.0:0,steer>0 ? 1.0:0,requested.throttle,requested.brake,requested.handbrake,requested.nitro ? 1.0:0]
            for (i,key) in controls.enumerated(){
                let p=pressures[i]
                if p>0{
                    if !seen.contains(key){try check(route.begin(i,control:key,point:point),"actual contact begin");seen.insert(key)}
                    if i>=2 && i<=4{route.move(i,point:.init(x:point.x,y:point.y-60*(1-p)),over:key)}
                }else if seen.contains(key){route.end(i,terminal:.ended,point:point);seen.remove(key)}
            }
            if seen.isEmpty{route.finishPhysicalSequence(terminal:.ended)}
            let previousTime=time
            time+=TickClock.stepSeconds
            let f=b.frame(at:time,lease:lease)
            try check(f.scheduledTicks==1 && f.attemptedTicks==1,"one fixed tick")
            guard let cmd=f.command else{throw Fault(description:"actual sampled command missing")}
            let expected=try direct.step(.init(steer:cmd.steer,throttle:cmd.throttle,brake:cmd.brake,handbrake:cmd.handbrake,nitro:cmd.nitro))
            try check(f.committedTicks==(expected==nil ? 0:1) && f.state.player==direct.player.snapshot && f.state.pace==direct.pace?.snapshot && f.state.lesson==direct.lesson,"real owner committed state differs")
            if direct.lesson.started && !direct.completed && !direct.failed {let j=direct.player.judge;let target=j.drifting ? min(1,0.22+0.17*Double(j.multiplier)):0;expectedFlow+=(target-expectedFlow)*(1-exp(-(time-previousTime)*3))}
            try check(abs(b.sourceCameraFlow-expectedFlow)<1e-11,"actual scheduler source flow once per accepted batch, no terminal advance")
            compared+=1
            if f.state.phase == .terminal {
                if let receipt=b.currentCompletion{
                    try check(f.state.lesson.complete && !f.state.lesson.failed && c.accepts(r),"only actual current completed")
                    if try store.recordAcademy(receipt,isCurrent:{self.c.accepts(r) && self.run==r && self.b.currentCompletion==receipt}){completionWrites+=1}
                    try check(try! !store.recordAcademy(receipt,isCurrent:{self.c.accepts(r) && self.run==r && self.b.currentCompletion==receipt}),"idempotent true current exact run")
                }
                try effects(c.practiceFrameObserved(r,observation(b)))
                try check(run==nil && b.frameLease==nil,"terminal closes scheduler and lease")
                try check(c.userResume().isEmpty,"terminal cannot resume")
            }
            return f
        }
        func retire()throws{
            let pending=c.close()
            guard let last=pending.last,case .retire(let ticket)=last else{throw Fault(description:"real Stage retirement ticket")}
            try effects(Array(pending.dropLast()))
            b.leave()
            // No actual GPU/drain receipt in host proof. Explicitly leave
            // coordinator awaiting real native Stage retirement, no success.
            try check(c.permitsRetirement(ticket) && !c.isRetired && b.snapshot.phase == .inactive,"no invented drain")
        }
    }
    static func clamp(_ x:Double,_ a:Double,_ b:Double)->Double{min(b,max(a,x))}
    static func burst(_ lesson:Int,_ i:Int)->PassAssistCommand {
        let flip=[3,4].contains(lesson)&&i>=100,dir=flip ? -1.0:1.0,frame=flip ? i-100:i
        return frame<50 ? .init(steer:0.6*dir,throttle:0,brake:0,handbrake:1,nitro:false):.init(steer:-0.33*dir,throttle:0.4,brake:0,handbrake:0,nitro:false)
    }
    // Same authentic source test-only followRoad, adapted by pulse-density
    // input transport, NOT an autonomous product driving mode.
    static func pilot(_ s:GroundedRideSnapshot)->PassAssistCommand {
        let p=s.ground.motion,setup=PassAssistData.profiles[31],v=p.v,k=SoloAcademy.curvature(p.s+5)
        let angle=(k*v*v-0.92*p.x-2.9*p.vx)*setup.wheelbase/max(100,v*v)
        let scale=0.86*(1-0.91*v*v/(135+v*v))
        return .init(steer:clamp((angle+0.65*(p.slip+0.13*p.yawRate))/(setup.lock*scale),-1,1),throttle:clamp(0.13+0.5*(16-v),0,1),brake:clamp(0.3*(v-16-0.25),0,0.5),handbrake:0,nitro:false)
    }
    static func main()throws {
        let dir=URL(fileURLWithPath:CommandLine.arguments[1]);let store=NativeSoloRecordStore(directory:dir)
        try check(try! store.academyMask()==0,"no existing mask")
        // Actual existing catalogue/menu owner MUST NOT expose Academy
        // despite host-selected source being present. Exact old menu owner
        // can still admit all prior properly qualified paths.
        let menuOwner=NativeModeSwitchOwner(),sha="94c21b3d36feebfbef24d66987c78e28e70ae8e6"
        let build=NativeEditionBuild(version:"0.1.38",build:"69",canyonSource:sha,citySource:sha)!
        var menu=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:true,foxfireResourcesReady:true,pearlResourcesReady:true,violetResourcesReady:true,orchardResourcesReady:true,emberResourcesReady:true,auroraResourcesReady:true)
        menu.configureAcademyResources(true)
        try check(menu.publish(eligible:true,owner:menuOwner),"old real menu can publish")
        let menuGate=NativeSoloLaunchGate(owner:menu.ownerID,currentSnapshot:{menu.current(eligible:true,owner:menuOwner)},admit:{request in
            let effects=menu.admit(request,eligible:true,owner:menuOwner)
            return effects.isEmpty ? .refused:.acceptedForPreparation
        })
        let shown=menuGate.present()!
        for i in 0..<8 {
            let choice=NativeSoloChoice.academy(lesson:i)
            try check(shown.offers[choice]==nil && OriginalNativeMenuPolicy.exactOffer(choice,shown)==nil,"actual inactive Academy offer")
            do{_=try menuGate.request(choice,from:shown);throw Fault(description:"private Academy menu launch")}
            catch NativeSoloLaunchFault.unavailable{}
        }
                try check(menuOwner.heldLease==nil && shown.offers[.city] == .boundedCityPreview,"no new authority or old offer loss")
        for i in 0..<8 {
            let route=try NativeSoloPassChoice(index:i,layout:1,direction:1)
            try check(shown.offers[.downhill(route)] != nil,"all older routes remain offered")
            for objective in NativeSoloObjective.allCases{try check(shown.offers[.mountainTrials(route,objective)] == .restrictedMountainTrial,"all older Trial routes remain offered")}
        }
        let unready=NativeStageModeCoordinator(practiceAdmission:.qualifiedRestrictedZxcSport)
        try check(!unready.configureInitialSwitchbackAcademy(lesson:0),"old admission must refuse")
        let h=try Host(0,store:store)
        try h.render();let oldDomain=h.lastDomain!
        try h.resume()
        _=try h.tick(.init(steer:0,throttle:0,brake:0,handbrake:0,nitro:false))
        try check(h.b.snapshot.player.history.ticks==0,"neutral grid no advancement")
        let stale=h.b.frameLease!,r=h.run!,g=h.b.snapshot.generation
        try h.effects(h.c.updateLifecycle(lost));try check(h.run==nil && h.b.frameLease==nil && h.b.snapshot.phase == .paused,"focus retires clock")
        try h.effects(h.c.updateLifecycle(focused));try check(h.b.frameLease==nil && h.run==nil,"no auto resume")
        try h.resume()
        try check(h.b.frame(at:.nan,lease:stale).disposition == .ignored && !h.c.accepts(r),"stale lease and run refuse")
        try h.effects(h.c.userRestart());try check(h.b.snapshot.generation != g,"retry domain generation rotates")
        try check(!h.b.ownsRenderDomain(oldDomain),"old actual material scope retired on Retry")
        let presentation=NativeAcademyRenderDomain.Presentation(clock:h.time,dream:0,flow:0,detail:1,factor:0.6,aspect:2,reverse:false,eco:false,reduced:false,paused:false)
        do{try h.b.withRenderFrame(generation:g,presentation:presentation){_,_ in throw Fault(description:"old visual callback entered")};throw Fault(description:"old render accepted")}
        catch NativeAcademyRenderDomain.Failure.wrongOwner{}
        var complete=0,compared=h.compared
        try h.retire()
        let chain=try Host(0,store:store)
        let chainResource=chain.resource
        for lesson in 0..<8 {
            let h=chain,comparedBefore=h.compared
            try check(h.resource==chainResource && h.c.academyLesson==lesson && h.b.snapshot.lesson.index==lesson,"single original Stage through all 8")
            try check(h.c.userNextAcademyLesson().isEmpty,"no Next before completion")
            try h.render();try h.resume();try h.render()
            var last:NativeAcademyFrame?
            for i in 0..<(lesson==6 ? 15000:270){
                last=try h.tick(lesson==6 ? pilot(h.b.snapshot.player):burst(lesson,i))
                if i%500==0{try h.render()}
                if last!.state.phase == .terminal{break}
            }
            let s=h.b.snapshot
            print("actual Arrows lesson",lesson,"ticks",s.player.history.ticks,"progress",s.lesson.progress,"completed",s.lesson.complete,"failed",s.lesson.failed,"hits",s.player.history.hits)
            compared+=h.compared-comparedBefore
            try check(s.lesson.complete && !s.lesson.failed,"all eight physical Arrows successes")
            if s.lesson.complete {
                complete+=1;try check(h.b.completion != nil,"real completion receipt");try h.render()
                let stale=h.b.completion!,old=s.generation
                if lesson<7{
                    try h.effects(h.c.userNextAcademyLesson())
                    try check(h.c.academyLesson==lesson+1 && h.b.snapshot.lesson.index==lesson+1 && h.b.snapshot.generation != old && h.b.snapshot.phase == .paused,"Next true fresh owner, no auto resume")
                    do{_ = try store.recordAcademy(stale,isCurrent:{h.b.currentCompletion==stale});throw Fault(description:"stale completion stored")}
                    catch NativeSoloRecordError.invalid{}
                }else{try check(h.c.userNextAcademyLesson().isEmpty,"no ninth lesson")}
            }
        }
        try check(chain.actualCameraSamples>30 && chain.expectedFlow>=0,"actual one Stage source camera across all 8 lessons")
        print("ACTUAL_SOURCE_CAMERA_SCOPED_STAGE_FRAMES",chain.actualCameraSamples,"source flow per actual sampled batch",chain.compared)
        try chain.retire()
        let failure=try Host(6,store:store);try failure.resume()
        for _ in 0..<1000 {
            let r=try failure.tick(.init(steer:1,throttle:1,brake:0,handbrake:0,nitro:false),analog:false)
            if r.state.phase == .terminal{break}
        }
        try check(failure.b.snapshot.lesson.failed && failure.b.snapshot.player.history.hits>0 && failure.b.completion==nil,"actual rail failure")
        try check(failure.c.userNextAcademyLesson().isEmpty,"failed lesson cannot Next")
        try failure.effects(failure.c.userRestart())
        try check(failure.b.snapshot.phase == .paused && failure.b.snapshot.player.history.hits==0,"rail Retry fresh")
        try failure.retire()
        let timeout=try Host(7,store:store);try timeout.resume()
        for _ in 0..<220{
            let r=try timeout.tick(.init(steer:0,throttle:0.1,brake:0,handbrake:0,nitro:false))
            if r.state.phase == .terminal{break}
        }
        try check(timeout.b.snapshot.lesson.failed && timeout.b.completion==nil && timeout.b.snapshot.pace!.history.ticks>0,"actual independent Pace fail")
        try timeout.retire()
        let mask=try store.academyMask()
        try check(mask.nonzeroBitCount==complete,"exact successful lessons saved once")
        try ZxcSportTouchBindingChecks.main()
        try NativeStageCoordinatorChecks.main()
        let reopened=NativeSoloRecordStore(directory:dir)
        try check(try! reopened.academyMask()==255,"all eight genuine records survive re-read")
        let path=dir.appendingPathComponent("Highway.SoloRecords.v1/switchback-academy.v1.hgsr")
        var damaged=try Data(contentsOf:path);damaged[damaged.count-1]^=1
        try damaged.write(to:path,options:.atomic)
        do{_ = try reopened.academyMask();throw Fault(description:"bad checksum accepted")}
        catch NativeSoloRecordError.damaged{}
        // Preserve actual positive bytes in separate run folder; this store is
        // explicitly a synthetic damaged-record control from now on.
        print("ACADEMY_ACTUAL_HOST: \(complete)/8 touch-pass mask=\(mask) compared=\(compared+failure.compared+timeout.compared) no UIKit/GPU/product admission")
    }
}
