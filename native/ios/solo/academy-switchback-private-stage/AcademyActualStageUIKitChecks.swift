#if !targetEnvironment(simulator)
#error("Private actual Academy Stage witness requires iOS simulator")
#endif
import UIKit
import SwiftUI
import MetalKit

/// Called by the existing isolated simulator witness application foreground
/// window. It constructs the actual StageController, actual packaged Metal
/// resources and actual drawable. It deliberately sends only real UIKit
/// button actions; synthetic physical driving belongs to the separate host
/// control proof. Never fabricates a physical contact, result or visual receipt.
@MainActor enum AcademyActualStageUIKitChecks {
    struct Fault:Error,CustomStringConvertible{let description:String}
    static func check(_ yes:@autoclosure ()throws->Bool,_ message:String)throws {if try !yes(){throw Fault(description:message)}}
    static func find(_ root:UIView,_ id:String)->UIView?{
        if root.accessibilityIdentifier==id{return root}
        for child in root.subviews{if let f=find(child,id){return f}}
        return nil
    }
    static func button(_ c:StageController,_ id:String)throws->UIButton{
        guard let b=find(c.view,id) as? UIButton else{throw Fault(description:"actual UIKit control missing "+id)}
        return b
    }
    static func wait(_ message:String,seconds:Int=90,_ test:@MainActor ()->Bool)async throws{
        for _ in 0..<(seconds*100){
            if test(){return}
            try await Task.sleep(nanoseconds:10_000_000)
        }
        throw Fault(description:"actual Academy Stage timeout "+message)
    }
    static func gasAccepts(_ c:StageController)->Bool {
        guard let gas=find(c.view,"native.drive.gas")else{return false}
        var parent:UIView?=gas
        while let v=parent{
            if let surface=v as? NativeArrowTouchSurface{return surface.hitTest(gas.convert(CGPoint(x:gas.bounds.midX,y:gas.bounds.midY),to:surface),with:nil) != nil}
            parent=v.superview
        }
        return false
    }
    static func shown(_ c:StageController)->StageController.AcademyUIKitReadout? {
        guard let r=c.academyUIKitReadout(),r.stageReady,r.layoutCertified,let v=r.visual,v.generation==r.state.generation,
              v.tick==r.state.player.history.ticks,v.evidence == .simulatorGPUCompletedDrawable,v.presentedTime==nil,v.allowsExplicitResume else{return nil}
        return r
    }
    static func run(window:UIWindow,parent:UIViewController)async throws->Int {
        try check(!NativeAcademyStageResources.productOfferReady(),"private product menu remains off")
        guard MTLCreateSystemDefaultDevice() != nil else{throw Fault(description:"actual Metal device required")}
        let resources=try NativeAcademyStageResources.resolve()
        guard let folder=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first else{throw Fault(description:"private isolated simulator support folder")}
        let recordStore=NativeSoloRecordStore(directory:folder)
        try check(try recordStore.academyMask()==0,"no existing Academy progress in fresh witness app")
        let c=StageController()
        try check(c.configureInitialAcademy(lesson:7,resources:resources),"actual exact Academy Stage pre-start selection")
        c.configureDrivingHUDScale(.factory);c.onUnifiedReturn={};c.setScenePhase(.active)
        window.rootViewController=c;window.layoutIfNeeded();c.view.layoutIfNeeded()
        defer{if window.rootViewController===c{window.rootViewController=parent}}
        try await wait("first genuine player/Pace drawable"){c.view.layoutIfNeeded();return shown(c) != nil}
        let initial=shown(c)!
        try check(initial.actualMetalViews==1 && initial.actualInputSurfaces==1 && initial.state.lesson.index==7 &&
                  initial.state.player.ground.vehicleID==31 && initial.state.player.ground.motion.v==22 &&
                  initial.state.player.history.ticks==0 && initial.state.player.history.time==0 &&
                  initial.state.pace?.ground.vehicleID==1 && initial.state.pace?.ground.motion.s==8 &&
                  initial.state.pace?.ground.motion.x==0.6 && initial.state.pace?.history.ticks==0 &&
                  !initial.scheduled && !initial.hasInputLease && !gasAccepts(c),"one real Stage, moving untouched lesson grid, independent Pace, no auto-resume")
        try button(c,"original.hud.pause").sendActions(for:.touchUpInside)
        let resume=try button(c,"original.pause.resume")
        try check(resume.isEnabled,"actual simulator GPU-completed drawable permits private witness Resume")
        resume.sendActions(for:.touchUpInside)
        try await wait("actual existing one display link"){c.academyUIKitReadout()?.scheduled==true && gasAccepts(c)}
        try await Task.sleep(nanoseconds:350_000_000)
        let neutral=c.academyUIKitReadout()!
        try check(neutral.state.player.history.ticks==0 && neutral.state.pace?.history.ticks==0,"neutral does not falsely activate/judge or advance Pace")
        try button(c,"original.hud.pause").sendActions(for:.touchUpInside)
        try await wait("same Stage paused"){c.academyUIKitReadout()?.scheduled==false && !gasAccepts(c)}
        // Actual native Retry invokes the existing owner reset operation,
        // new lesson UUID and initial moving grid; no implicit driving.
        try button(c,"original.pause.restart").sendActions(for:.touchUpInside)
        try await wait("new genuine retry drawable"){
            c.view.layoutIfNeeded();guard let r=shown(c)else{return false}
            return r.state.generation != initial.state.generation
        }
        let retried=shown(c)!
        try check(retried.state.player==initial.state.player && retried.state.pace==initial.state.pace &&
                  !retried.scheduled && !retried.hasInputLease && !gasAccepts(c) &&
                  retried.visual!.generation != initial.visual!.generation,"real Retry fresh actual visual and no replayed authority")
        // Actual application Stage lifecycle entry, not a forged OS event.
        c.setScenePhase(.inactive)
        try await wait("focus loss revokes displayed authority"){c.academyUIKitReadout()?.visual==nil && !gasAccepts(c)}
        c.setScenePhase(.active);c.view.layoutIfNeeded()
        try await wait("focus return real frozen re-draw"){c.view.layoutIfNeeded();return shown(c) != nil}
        let returned=shown(c)!
        try check(returned.state.generation==retried.state.generation && returned.visual!.submission != retried.visual!.submission &&
                  !returned.scheduled && !returned.hasInputLease && !gasAccepts(c),"actual focus return does not resume or replace lesson")
        try check(try recordStore.academyMask()==0,"no invented progress for neutral/Retry/focus")
        // Real renderer's actual fence/drain through the existing Stage.
        let result=await withCheckedContinuation{(continuation:CheckedContinuation<NativeEditionRetirementResult,Never>) in
            c.retireForUnifiedMode(retry:false){continuation.resume(returning:$0)}
        }
        guard case .drained(let evidence)=result,evidence.complete else{throw Fault(description:"actual Stage drain not certified")}
        try check(c.academyUIKitReadout()==nil && !gasAccepts(c),"actual retired resources gone")
        print("ACTUAL_ACADEMY_SIMULATOR_UIKIT_MTKVIEW_GPU_DRAWABLE_INITIAL_RETRY_FOCUS_DRAIN_PASS",initial.visual!.submission,retried.visual!.submission,returned.visual!.submission,"physicalPresentedTime=nil")
        return 1
    }
}
