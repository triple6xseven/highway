#if !targetEnvironment(simulator) || !HIGHWAY_NATIVE_ACADEMY_UI_WITNESS || !HIGHWAY_NATIVE_ACADEMY_CAMERA_UI_WITNESS || !HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA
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
    struct CameraProof:Codable {let initial,retried,returned:NativeAcademyCameraUIStamp}
    /// Original source trace first lesson7 stock moving-grid sample. Verify
    /// both source optics AND concrete Float CameraView bound to the exact
    /// same acquired drawable command. No direct source camera call here.
    static func verifyCamera(_ r:StageController.AcademyUIKitReadout)throws->NativeAcademyCameraUIStamp {
        guard let actual=r.visual else{throw Fault(description:"no actual current camera-stamped drawable")}
        let stamp=actual.cameraStamp
        try check(stamp.generation==actual.generation && stamp.tick==actual.tick && stamp.submission==actual.submission && stamp.tick==0 && stamp.width>stamp.height && stamp.height>0,"current camera stamp, actual command identity and landscape texture")
        let aspect=Double(stamp.width)/Double(stamp.height),fov=56.93381492694122,half=tan(fov*Double.pi/360),near=0.1,far=520.0,z=far/(near-far)
        func close(_ a:Double,_ b:Double,_ eps:Double=1e-10)->Bool{a.isFinite && b.isFinite && abs(a-b)<=eps*max(1,abs(b))}
        func doubles(_ a:[Double],_ b:[Double])->Bool{a.count==b.count && zip(a,b).allSatisfy{close($0,$1)}}
        func floats(_ a:[Float],_ b:[Double])->Bool{a.count==b.count && zip(a,b).allSatisfy{close(Double($0),$1,3e-6)}}
        let expectedEye=[0.0,2.7616,8.1044],rawH=0.399,shaderH=0.601,shift=2*rawH-1,scale=max(1.31,aspect),px=1/(aspect*half),py=1/half
        try check(doubles(stamp.sourceEye,expectedEye) && close(stamp.fov,fov) && close(stamp.screenHorizon,rawH) && close(stamp.shaderHorizon,shaderH) && close(stamp.sourceSun,0.5) && close(stamp.sourceScale,scale) && stamp.sourceDt==0 && stamp.flow==0 && stamp.noisePhase.isFinite && stamp.noisePhase>=0,"exact original stock frozen camera optics, not generic native Chase")
        try check(doubles(stamp.sourceProjection,[px,py,0,shift,-(far+near)/(far-near),-2*far*near/(far-near)]),"exact original off-centre Three projection")
        // Actual Float viewProjection consumed by SwitchbackSceneMetal.
        // Identity source axes and exact translation, GL z remapped to MTL.
        let clip=[px,0,0,0,0,py,0,0,0,shift,z,-1,0,-py*expectedEye[1]-shift*expectedEye[2],near*z-z*expectedEye[2],expectedEye[2]]
        try check(floats(stamp.encodedEye,expectedEye) && floats(stamp.encodedAxes,[1,0,0,0,1,0,0,0,-1]) && floats(stamp.encodedHalfTan,[aspect*half,half]) && floats(stamp.encodedClip,clip) && close(stamp.encodedHorizon,shaderH) && close(stamp.encodedSun,0.5) && close(stamp.encodedScale,scale),"actual same scene encoder Float camera, shifted lens and Metal depth")
        return stamp
    }
    static func run(window:UIWindow,parent:UIViewController)async throws->CameraProof {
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
        let initialCamera=try verifyCamera(initial)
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
        let retriedCamera=try verifyCamera(retried)
        try check(retriedCamera.generation != initialCamera.generation && retriedCamera.submission != initialCamera.submission && retriedCamera.noisePhase>=initialCamera.noisePhase,"fresh source game camera, exact original visual-only noise phase continuity")
        try check(retried.state.player==initial.state.player && retried.state.pace==initial.state.pace &&
                  !retried.scheduled && !retried.hasInputLease && !gasAccepts(c) &&
                  retried.visual!.generation != initial.visual!.generation,"real Retry fresh actual visual and no replayed authority")
        // Actual application Stage lifecycle entry, not a forged OS event.
        c.setScenePhase(.inactive)
        try await wait("focus loss revokes displayed authority"){c.academyUIKitReadout()?.visual==nil && !gasAccepts(c)}
        c.setScenePhase(.active);c.view.layoutIfNeeded()
        try await wait("focus return real frozen re-draw"){c.view.layoutIfNeeded();return shown(c) != nil}
        let returned=shown(c)!
        let returnedCamera=try verifyCamera(returned)
        try check(returnedCamera.generation==retriedCamera.generation && returnedCamera.submission != retriedCamera.submission && returnedCamera.noisePhase==retriedCamera.noisePhase,"actual camera-stamped refocus redraw, no new physics/noise time")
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
        print("ACTUAL_ACADEMY_SOURCE_CAMERA_STAMPED_SIMULATOR_DRAWABLE_PASS",initialCamera.submission,retriedCamera.submission,returnedCamera.submission,"no physical displayedTime")
        return CameraProof(initial:initialCamera,retried:retriedCamera,returned:returnedCamera)
    }
}
