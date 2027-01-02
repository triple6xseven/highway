#if HIGHWAY_NATIVE_UNIFIED_X34 && HIGHWAY_RESTRICTED_PRACTICE
import Foundation
import MetalKit
import os
import SwiftUI
import UIKit
#if HIGHWAY_RESTRICTED_PRACTICE
import QuartzCore
#endif

// Latest-only, bounded handoff. A draw callback never dispatches UI work.
// UIKit reads at 4 Hz in the foreground and reuses the same label.
private final class TelemetrySlot {
    private let lock = NSLock()
    private var value: (seconds: Double, speed: Double)?

    func submit(_ seconds: Double, _ speed: Double) {
        guard seconds.isFinite, (0...86400).contains(seconds),
              speed.isFinite, abs(speed) < 1000 else { return }
        lock.lock()
        value = (seconds, speed)
        lock.unlock()
    }

    func read() -> (seconds: Double, speed: Double)? {
        lock.lock()
        defer { lock.unlock() }
        return value
    }
}

#if HIGHWAY_RESTRICTED_PRACTICE
// Qualification-only draft. The shipping/default target does not define
// HIGHWAY_RESTRICTED_PRACTICE. This branch is linked only by the explicit
// restricted native lab build after its source/scene/input gates qualify.
@MainActor
final class StageController: UIViewController {
    // Opaque process-wide permit: SwiftUI may recreate a controller while
    // its old renderer is still draining. No controller is retained here.
    // Release only after actual matching terminal/drain/resource evidence.
    private static var allocationPermit: NativeStageResource?

    @MainActor
    private final class ResourceSlot {
        let generation: NativeStageResource
        var permitHeld=false
        var prepareSettled=false, cancellationRequested=false
        var retirement: NativeStageRetirement?
        var renderer: NativeRenderer?
        var metal: MTKView?
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        private enum LiveOwner {
            case mountain(ZxcSportTouchBinding),academy(NativeAcademyTouchBinding)
        }
        private var liveOwner:LiveOwner?
        var binding:ZxcSportTouchBinding? {
            get {if case .mountain(let b)?=liveOwner{return b};return nil}
            set {
                if let newValue {precondition(liveOwner==nil);liveOwner = .mountain(newValue)}
                else if case .mountain(_)?=liveOwner {liveOwner=nil}
            }
        }
        var academyBinding:NativeAcademyTouchBinding? {if case .academy(let b)?=liveOwner{return b};return nil}
        func installAcademy(_ b:NativeAcademyTouchBinding) {precondition(liveOwner==nil);liveOwner = .academy(b)}
        var academyVisual:NativeAcademyActualVisual?,academyFrozen:AcademyFrozenStamp?,academyStatus:String?
        var hasAcademy:Bool {academyBinding != nil}
        var hasBinding:Bool {liveOwner != nil}
        func clearBinding(){liveOwner=nil}
        #else
        var binding:ZxcSportTouchBinding?
        var hasBinding:Bool {binding != nil}
        func clearBinding(){binding=nil}
        #endif
        var activeLease:GroundedFrameLease? {
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            if let academyBinding{return academyBinding.frameLease}
            #endif
            return binding?.frameLease
        }
        var layoutCertified:Bool {
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            if let academyBinding{return academyBinding.hasCertifiedLayout}
            #endif
            return binding?.hasCertifiedLayout==true
        }
        var inputRetired:Bool {
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            if let academyBinding{return academyBinding.snapshot.phase == .inactive && academyBinding.frameLease==nil}
            #endif
            return binding.map{$0.snapshot.phase == .inactive && $0.frameLease==nil} ?? true
        }
        func refreshInput(){
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            if let academyBinding{academyBinding.refreshPresentation();return}
            #endif
            binding?.refreshPresentation()
        }
        func leaveInput(){
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            if let academyBinding{academyBinding.leave();return}
            #endif
            binding?.leave()
        }
        var controls: NativeArrowTouchSurface?
        var replayDuration=0.0, replayInitialSpeed=0.0
        // Read-only actual fresh stock grid witness, not a second solver or
        // restored-state selector. Used to verify explicit running reset.
        var initialPracticeRide: GroundedRideSnapshot?, initialPracticePose: GroundedRidePose?
        #if HIGHWAY_NATIVE_PRACTICE_PB
        var localPB:NativePracticePBOwner?,pbEpoch=UUID(),pendingPB:NativeSoloPassReceipt?,pbStatus:String?
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        var trialEpoch=UUID(),trialStatus:String?,trialSave:Task<Void,Never>?,trialChecking=false
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        var ghostEpoch=UUID(),ghostCheck:Task<Void,Never>?,ghostChecking=false,ghostAttempted=false,ghostStatus:String?
        #endif
        #endif
        #endif
        var routeName="", vehicleName=""
        var mailbox: TelemetrySlot?
        var frozenRequest: UUID?
        var lastFrozen: FrozenStamp?
        var callbacksRetiredObserved=false, bindingRetiredObserved=false
        init(_ generation:NativeStageResource) { self.generation=generation }
    }
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    private struct AcademyFrozenStamp:Equatable {
        let generation:UUID,player:GroundedRideSnapshot,pace:GroundedRideSnapshot?,bounds:CGRect
    }
    #endif
    private struct FrozenStamp: Equatable {
        let pose: GroundedRidePose
        let bounds: CGRect
    }
    private struct LayoutStamp: Equatable {
        let generation: NativeStageResource
        let bounds, margins, surfaceBounds: CGRect
        let localInsets, windowInsets: UIEdgeInsets
        let chrome: [CGRect?]
    }
    private struct LockDisplay: Equatable {
        let locked, arming: Bool
        let progress: Int
        init(_ input:GroundedRideFrameInput) {
            locked=input.gasLocked;arming=input.gasLockArming
            progress=input.gasLockProgress.isFinite ? Int((min(1,max(0,input.gasLockProgress))*10).rounded()) : 0
        }
    }
    // The CPU clock is explicitly independent from MTKView.draw. The link
    // retains only this weak proxy and the original stage run, not a mutable
    // "current" run or a cached old physics lease.
    @MainActor
    private final class TickProxy: NSObject {
        weak var owner: StageController?
        let run: NativeStageRun
        init(owner:StageController,run:NativeStageRun) { self.owner=owner;self.run=run;super.init() }
        @objc func tick(_ link:CADisplayLink) { owner?.practiceTick(link,run:run) }
    }

    @MainActor
    private final class HUDProxy: NSObject {
        weak var owner: StageController?
        let run: NativeStageRun
        init(owner:StageController,run:NativeStageRun) { self.owner=owner;self.run=run;super.init() }
        @objc func tick(_ timer:Timer) { owner?.hudTick(run) }
    }

    private var coordinator=NativeStageModeCoordinator(practiceAdmission:.qualifiedRestrictedZxcSport)
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    private var initialAcademy:(lesson:Int,resources:NativeAcademyStageResources)?
    /// Private actual UIKit witness / future exact outer lease path.
    /// No public menu authority; this method prepares nothing until the
    /// existing view lifecycle and exclusive Stage allocation permit.
    func configureInitialAcademy(lesson:Int,resources:NativeAcademyStageResources)->Bool {
        guard !isViewLoaded,!closing,slot==nil,initialAcademy==nil,coordinator.currentMode == .recordedPreview,
              (0..<8).contains(lesson)else{return false}
        let candidate=NativeStageModeCoordinator(practiceAdmission:.qualifiedSwitchbackAcademy)
        guard candidate.configureInitialSwitchbackAcademy(lesson:lesson)else{return false}
        coordinator=candidate;initialAcademy=(lesson,resources);return true
    }
    #endif
    /// Call only from the actual outer menu before the view creates resources.
    private var practiceRoute:NativeDownhillPracticeRoute = .canyon
    private var practiceObjective:NativeSoloObjective = .practice
    func configureInitialSoloPractice(route:NativeDownhillPracticeRoute = .canyon,objective:NativeSoloObjective = .practice)->Bool {
        guard !isViewLoaded,!closing,slot==nil,coordinator.configureInitialRestrictedPractice() else{return false}
        practiceRoute=route;practiceObjective=objective
        return true
    }
    private var slot: ResourceSlot?
    #if HIGHWAY_NATIVE_PRACTICE_PB || (HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE)
    private lazy var localRecordStore:NativeSoloRecordStore? = {
        guard let directory=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first else{return nil}
        return NativeSoloRecordStore(directory:directory)
    }()
    #endif
    #if HIGHWAY_NATIVE_PRACTICE_PB
    private var localRecordBoard:NativeSoloRecordBoardController?
    private func armPB(_ current:ResourceSlot,_ binding:ZxcSportTouchBinding){
        current.pbEpoch=UUID();current.pendingPB=nil;current.pbStatus=nil
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        current.trialSave?.cancel();current.trialSave=nil;current.trialEpoch=UUID();current.trialStatus=nil;current.trialChecking=false
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        current.ghostCheck?.cancel();current.ghostCheck=nil;current.ghostEpoch=UUID();current.ghostChecking=false;current.ghostAttempted=false;current.ghostStatus=nil
        binding.clearAttackGhost()
        #endif
        if practiceObjective != .practice {current.localPB=nil;return}
        #endif
        current.localPB=try? .init(route:binding.practiceRoute,initial:binding.snapshot.ride)
    }
    private func invalidatePB(_ current:ResourceSlot){
        current.localPB?.invalidate();current.pbEpoch=UUID();current.pendingPB=nil
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        current.trialSave?.cancel();current.trialSave=nil;current.trialEpoch=UUID()
        if current.trialChecking {
            current.trialChecking=false
            if let result=current.binding?.trial?.result {
                let value=result.objective == .attack ? "\(result.clock) · \(result.hits) hits" : "\(result.score) pts"
                current.trialStatus=value+" · record not saved (interrupted)"
            }
        }
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        current.ghostCheck?.cancel();current.ghostCheck=nil;current.ghostEpoch=UUID();current.ghostChecking=false
        current.ghostAttempted=true
        current.ghostStatus=practiceObjective == .attack ? "Solo · ghost interrupted":nil
        current.binding?.clearAttackGhost()
        #endif
        current.binding?.invalidateTrial()
        #endif
    }
    private func observePB(_ current:ResourceSlot,_ snapshot:GroundedRideSnapshot,_ pose:GroundedRidePose){
        guard var owner=current.localPB else{return}
        do {if let r=try owner.observe(route:pose.practiceRoute,committed:snapshot){current.pendingPB=r}}
        catch {current.pendingPB=nil}
        current.localPB=owner
    }
    private func finishPB(_ current:ResourceSlot,run:NativeStageRun,binding:ZxcSportTouchBinding,lease:GroundedFrameLease){
        guard let receipt=current.pendingPB else{return};current.pendingPB=nil
        let epoch=current.pbEpoch
        guard let store=localRecordStore,slot===current,scheduledRun==run,coordinator.accepts(run),binding.frameLease==lease,current.localPB?.finish==receipt else{return}
        do {
            let saved=try store.finish(receipt,nickname:"Driver",film:nil,isCurrentLocalRun:{[weak self,weak current,weak binding] in
                guard let self,let current,let binding else{return false}
                return self.slot===current && self.scheduledRun==run && self.coordinator.accepts(run) && binding.frameLease==lease && current.pbEpoch==epoch && current.localPB?.finish==receipt
            })
            current.pbStatus=saved.personalBests.isEmpty ? "Lap complete · local PB unchanged":"Local PB saved · "+saved.personalBests.map(\.rawValue).joined(separator:" + ")
        }catch{current.pbStatus="Local record not saved"}
    }
    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
    #if HIGHWAY_NATIVE_ATTACK_GHOST
    private func prepareAttackGhostIfEligible(){
        guard !closing,practiceObjective == .attack,let current=slot,coordinator.isReady(current.generation),!current.ghostAttempted,
              let binding=current.binding,binding.hasCertifiedLayout,actualLifecycle.practiceFocused,
              let trial=binding.trial,trial.objective == .attack,trial.valid,trial.ticks==0,
              binding.snapshot.phase == .paused else{return}
        current.ghostAttempted=true
        guard binding.ghostRenderingAvailable else{current.ghostStatus="Solo · ghost renderer unavailable";return}
        guard let store=localRecordStore else{current.ghostStatus="Solo · records unavailable";return}
        let tape:NativeSoloAttackTape
        do{
            guard let candidate=try store.attackCandidate(trial.scope)else{current.ghostStatus="Solo · first run";return}
            tape=candidate
        }catch{current.ghostStatus="Solo · record unavailable";return}
        let epoch=current.ghostEpoch,scope=trial.scope
        current.ghostChecking=true;current.ghostStatus="Checking best run…"
        current.ghostCheck=Task { @MainActor [weak self,weak current,weak binding] in
            guard let self,let current,let binding else{return}
            @MainActor func live()->Bool {
                !Task.isCancelled && !self.closing && self.slot===current && current.binding===binding && current.ghostEpoch==epoch &&
                self.coordinator.isReady(current.generation) && self.practiceObjective == .attack && binding.hasCertifiedLayout && self.actualLifecycle.practiceFocused &&
                binding.trial?.scope==scope && binding.trial?.valid==true && binding.trial?.ticks==0 && binding.snapshot.phase == .paused
            }
            // Even if focus/layout changed without a Stage callback,
            // a still-current checking state cannot remain stuck.
            defer {
                if self.slot===current,current.binding===binding,current.ghostEpoch==epoch,current.ghostChecking {
                    current.ghostChecking=false;current.ghostCheck=nil;current.ghostStatus="Solo · ghost interrupted"
                    binding.clearAttackGhost();self.lastPresentation=nil;self.refreshChrome()
                }
            }
            guard live()else{return}
            do{
                var checker=try NativeDownhillTrialReplay(tape:tape,captureGhost:true)
                while try !checker.advance(maximum:128){guard live()else{return};try await Task.sleep(nanoseconds:1_000_000)}
                guard live()else{return}
                guard let trace=checker.ghost,let latest=try store.attackCandidate(scope),trace.matches(latest),
                      binding.installAttackGhost(trace,tape:latest)else{throw NativeDownhillTrialRun.Fault.scope}
                current.ghostStatus="Best run · "+NativeDownhillTrialResult.format(trace.penalizedTicks)
            }catch{guard live()else{return};current.ghostStatus="Solo · record not verified"}
            guard live()else{return}
            current.ghostChecking=false;current.ghostCheck=nil
            self.lastPresentation=nil;self.refreshChrome()
            self.requestFrozenFrame(current,force:true)
        }
    }
    #endif
    private func finishTrial(_ current:ResourceSlot,binding:ZxcSportTouchBinding){
        guard current.trialStatus==nil,let run=binding.trial,let result=run.result,slot===current,binding.snapshot.phase == .terminal else{return}
        let resultText=result.objective == .attack ? "\(result.clock) · \(result.hits) hits (+\(2*result.hits)s)" : "\(result.score) pts · best chain \(result.bestChain)"
        current.trialStatus=(result.valid ? "Finished · ":"Invalid · ")+resultText
        guard result.valid,let store=localRecordStore else{return}
        if result.objective == .slide && result.score==0{return}
        let epoch=current.trialEpoch
        current.trialStatus=resultText+" · checking local record";current.trialChecking=true
        current.trialSave=Task { @MainActor [weak self,weak current,weak binding] in
            guard let self,let current,let binding else{return}
            @MainActor func live()->Bool { !Task.isCancelled && !self.closing && self.slot===current && current.binding===binding && current.trialEpoch==epoch && binding.trial?.result==result && binding.snapshot.phase == .terminal && self.actualLifecycle.practiceFocused }
            guard live() else{return}
            do{
                let saved:Bool
                if result.objective == .attack {
                    var challenger=try NativeDownhillTrialReplay(tape:run.attackTape())
                    while try !challenger.advance(maximum:128){guard live()else{return};try await Task.sleep(nanoseconds:1_000_000)}
                    guard let qualified=challenger.qualified,live() else{return}
                    var incumbent:NativeSoloAttackReplayAudit.Qualified?
                    if let tape=try store.attackCandidate(result.scope){var checker=try NativeDownhillTrialReplay(tape:tape);while try !checker.advance(maximum:128){guard live()else{return};try await Task.sleep(nanoseconds:1_000_000)};incumbent=checker.qualified}
                    guard live()else{return}
                    saved=try store.saveAttack(qualified,incumbent:incumbent,isCurrent:live)
                }else {
                    let receipt=try NativeSoloSlideReceipt(scope:result.scope,actualScore:result.score,actualTicks:result.ticks,finished:true,invalid:false,qualifiedStockSportFixedAssists:true)
                    saved=try store.saveSlide(receipt,isCurrent:live)
                }
                guard live()else{return};current.trialChecking=false;current.trialStatus=resultText+(saved ? " · new local best":" · local best unchanged")
            }catch{guard live()else{return};current.trialChecking=false;current.trialStatus=resultText+" · record not saved"}
            #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
            self.refreshOriginalChrome()
            #endif
        }
    }
    #endif
    private func closeLocalRecords(){localRecordBoard?.close();localRecordBoard=nil}
    #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
    private func openLocalRecords(){
        guard !closing,originalPause != nil,localRecordBoard==nil,actualLifecycle.practiceFocused,let current=slot,let binding=current.binding,binding.snapshot.phase != .driving,let store=localRecordStore else{return}
        do {
            let key=try NativePassBoardKey(mode:.standalone,direction:.downhill,index:binding.practiceRoute.index,division:.standard),snapshot=try store.pass(key)
            originalPause?.overlay.accessibilityElementsHidden=true
            localRecordBoard=try NativeSoloRecordBoardController.attach(to:self,content:.pass(key:key,snapshot:snapshot),isCurrent:{[weak self,weak current,weak binding] in
                guard let self,let current,let binding else{return false}
                return !self.closing && self.slot===current && self.originalPause != nil && self.actualLifecycle.practiceFocused && binding.snapshot.phase != .driving
            },didClose:{[weak self] in self?.localRecordBoard=nil;self?.originalPause?.overlay.accessibilityElementsHidden=false})
        }catch{originalPause?.overlay.accessibilityElementsHidden=false;originalPause?.logStatus("Local records unavailable")}
    }
    #endif
    #endif
    private var lifecycle=NativeStageLifecycle()
    private var swiftUIPhase: ScenePhase = .inactive
    private var processForeground=false, processActive=false, visible=false
    private var sceneForeground: Bool?, sceneActiveOverride: Bool?
    private var closing=false
    var onUnifiedReturn:(()->Void)?
    private var unifiedRetirement:((NativeEditionRetirementResult)->Void)?
    private var unifiedNoCurrentResource=false
    private var unifiedDrainEvidence:NativeStageDrainEvidence?
    private let homeModes=UIButton(type:.system),copyModeLog=UIButton(type:.system),versionLabel=UILabel()
    private var unifiedCopying=false
    private let unifiedBuild=NativeEditionBuild(version:Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String,
        build:Bundle.main.object(forInfoDictionaryKey:"CFBundleVersion") as? String,
        canyonSource:Bundle.main.object(forInfoDictionaryKey:"HighwayNativeSourceRevision") as? String,
        citySource:Bundle.main.object(forInfoDictionaryKey:"HighwaySourceRevision") as? String)
    var driveAudio:NativeDriveAudioOwner?
    private var drivingHUDScale=NativeDrivingHUDScale.factory
    #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
    private var appliedRidePreferences=NativeSoloAppliedPreferences.factory
    #endif
    private var presentationRate=NativePresentationRate.automatic
    private var originalDrivingCamera:NativeOriginalDrivingCamera = .chase
    private var originalCameraReducedMotion=false
    private var visibleOriginalCamera:NativeOriginalDrivingCamera? {
        #if HIGHWAY_NATIVE_ORIGINAL_DOWNHILL_CAMERA && HIGHWAY_NATIVE_SAFFRON_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE
        return (slot?.binding != nil && practiceRoute != .canyon) ? originalDrivingCamera:nil
        #else
        return nil
        #endif
    }
    func configureDrivingHUDScale(_ preferences:NativeSoloAppliedPreferences) {
        guard !isViewLoaded,!closing,slot==nil else{return}
        drivingHUDScale=NativeDrivingHUDScale(preferences);presentationRate=preferences.presentationRate
        #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
        appliedRidePreferences=preferences
        #endif
        #if HIGHWAY_NATIVE_ORIGINAL_DOWNHILL_CAMERA && HIGHWAY_NATIVE_SAFFRON_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE
        originalDrivingCamera=preferences.downhillCamera.qualified(for:practiceRoute);originalCameraReducedMotion=preferences.cameraReducedMotion
        #endif
    }
    private var audioLease:NativeDriveAudioOwner.Lease?
    private func stopDriveAudio(){driveAudio?.stop(audioLease);audioLease=nil}
    private var scheduledRun: NativeStageRun?
    private var displayLink: CADisplayLink?, tickProxy: TickProxy?
    private var hudTimer: Timer?, hudProxy: HUDProxy?
    private var lastLayout: LayoutStamp?, lastLayoutCertified=false, measuring=false
    private var lastLock: LockDisplay?
    private var selectorSafe=false, lastPresentation: NativeStagePresentation?
    private var preparationNote: String?
    private var hudWitnessGeneration: NativeStageResource?, practiceWitnessGeneration: NativeStageResource?
    #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
    private var originalChrome:NativeOriginalStageChrome?
    private var originalPause:NativeOriginalStagePause?
    #endif
    private let route=UILabel(),vehicle=UILabel(),telemetry=UILabel(),mode=UILabel(),issue=UILabel()
    private let playPause=UIButton(type:.system),restart=UIButton(type:.system),modeSelector=UIButton(type:.system)
    private let diagnosticsButton=UIButton(type:.system)
    private var heading:UIStackView!,badge:UIStackView!,metrics:UIStackView!,actions:UIStackView!
    private var headingWidth:NSLayoutConstraint?
    private var lastDecisecond = -1,lastKmh = -1, lastBacking = false
    private let layoutLog=Logger(subsystem:"io.github.triple6xseven.highway.nativeprototype",category:"layout")
    private let clockLog=Logger(subsystem:"io.github.triple6xseven.highway.nativeprototype",category:"practice-clock")
    // One process-local serial store retains sanitized checkpoints, never
    // a controller/renderer. Capture is off on launch until the user opts in.
    private static let diagnosticStore:NativePracticeLogStore? =
        FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first
        .map { NativePracticeLogStore(folder:$0.appendingPathComponent("HighwayNativeDiagnostics",isDirectory:true)) }
    private var practiceDiagnostics:NativePracticeDiagnostics?,diagnosticToken:UUID?
    private var diagnosticThermalObserver:NSObjectProtocol?
    private var diagnosticExporting=false
    // Recorded branch uses the same native visual language/label sizes.
    private let panelColor=UIColor(red:0.075,green:0.055,blue:0.14,alpha:0.87)
    private let ink=UIColor(red:0.98,green:0.95,blue:0.99,alpha:1)
    private let accent=UIColor(red:0.51,green:0.97,blue:0.92,alpha:1)
    override var prefersStatusBarHidden:Bool { true }
    override var prefersHomeIndicatorAutoHidden:Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor=UIColor(red:0.06,green:0.035,blue:0.12,alpha:1)
        view.insetsLayoutMarginsFromSafeArea=false
        installChrome()
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        if onUnifiedReturn != nil {
            originalChrome=NativeOriginalStageChrome(in:view,title:"Downhill",interfaceScale:drivingHUDScale.percent,thumbPreferences:drivingHUDScale.thumbPreferences,map:nil,recover:nil,menu:{[weak self] in self?.openOriginalPause()})
            let obsolete:[UIView]=[heading,badge,metrics,actions,modeSelector,diagnosticsButton,homeModes,copyModeLog]
            obsolete.forEach{$0.isHidden=true}
        }
        #endif
        synchronizeProcess()
        let center=NotificationCenter.default
        center.addObserver(self,selector:#selector(resign),name:UIApplication.willResignActiveNotification,object:nil)
        center.addObserver(self,selector:#selector(activate),name:UIApplication.didBecomeActiveNotification,object:nil)
        center.addObserver(self,selector:#selector(background),name:UIApplication.didEnterBackgroundNotification,object:nil)
        center.addObserver(self,selector:#selector(foreground),name:UIApplication.willEnterForegroundNotification,object:nil)
        center.addObserver(self,selector:#selector(sceneResigned(_:)),name:UIScene.willDeactivateNotification,object:nil)
        center.addObserver(self,selector:#selector(sceneActivated(_:)),name:UIScene.didActivateNotification,object:nil)
        center.addObserver(self,selector:#selector(sceneBackgrounded(_:)),name:UIScene.didEnterBackgroundNotification,object:nil)
        center.addObserver(self,selector:#selector(sceneForegrounded(_:)),name:UIScene.willEnterForegroundNotification,object:nil)
        synchronizeLifecycle()
        apply(coordinator.start())
    }
    override func viewDidAppear(_ animated:Bool) {
        super.viewDidAppear(animated)
        visible=true;synchronizeProcess()
        if let scene=view.window?.windowScene {
            sceneForeground=scene.activationState != .background && scene.activationState != .unattached
            sceneActiveOverride=scene.activationState == .foregroundActive
        }
        updateChromeInsets();synchronizeLifecycle();view.setNeedsLayout()
    }
    override func viewWillDisappear(_ animated:Bool) {
        super.viewWillDisappear(animated);visible=false;synchronizeLifecycle()
    }
    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange();updateChromeInsets();view.setNeedsLayout()
    }
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        updateChromeInsets()
        guard !closing else { return }
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        originalChrome?.layout(in:view)
        guard originalPause==nil else{return}
        if originalChrome==nil{measureChrome()}
        #else
        measureChrome()
        #endif
        measurePracticeLayout()
        if let current=slot { requestFrozenFrame(current) }
    }
    func setScenePhase(_ phase:ScenePhase) {
        swiftUIPhase=phase
        guard isViewLoaded else { return }
        synchronizeLifecycle()
    }
    private func synchronizeProcess() {
        let state=UIApplication.shared.applicationState
        processForeground=state != .background;processActive=state == .active
    }
    private var actualLifecycle:NativeStageLifecycle {
        let app=UIApplication.shared.applicationState,scene=viewIfLoaded?.window?.windowScene?.activationState
        let inForeground=processForeground && app != .background && swiftUIPhase != .background &&
            sceneForeground != false && scene != .background && scene != .unattached
        let activeScene=swiftUIPhase == .active && scene == .foregroundActive && sceneActiveOverride != false
        return NativeStageLifecycle(foreground:inForeground,processActive:processActive && app == .active,
                                    sceneActive:activeScene,visible:visible && viewIfLoaded?.window != nil)
    }
    private func synchronizeLifecycle() {
        guard !closing else { return }
        let actual=actualLifecycle
        guard actual != lifecycle else { return }
        let prior=lifecycle
        if actual.foreground != prior.foreground { diagnosticEvent(actual.foreground ? .foreground:.background) }
        if actual.practiceFocused != prior.practiceFocused { diagnosticEvent(actual.practiceFocused ? .focusGained:.focusLost) }
        if actual.visible != prior.visible { diagnosticEvent(actual.visible ? .stageVisible:.stageHidden) }
        lifecycle=actual
        #if HIGHWAY_NATIVE_PRACTICE_PB
        if prior.practiceFocused && !actual.practiceFocused {if let current=slot{invalidatePB(current)};closeLocalRecords()}
        #endif
        // Revoke before any effects can start rendering again. The same
        // existing Stage foreground observation, not a screenshot/inactive
        // notification or user Pause, is the reclamation trigger.
        if actual.foreground && !prior.foreground{slot?.renderer?.cancelBackgroundDrawableRelease()}
        apply(coordinator.updateLifecycle(actual))
        if prior.foreground && !actual.foreground,let current=slot {
            // Scheduler/renderer stop has already been applied. Verify the
            // actual slot and fresh platform lifecycle again on delivery;
            // pending GPU terminal may arrive after a later foreground.
            current.renderer?.requestBackgroundDrawableRelease(stillBackground:{[weak self,weak current] in
                guard let self,let current,self.slot===current,!self.closing else{return false}
                return !self.actualLifecycle.foreground
            })
        }
        if !actual.practiceFocused { checkpointDiagnostics(force:true) }
        if actual.practiceFocused {
            view.setNeedsLayout()
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
            if !prior.practiceFocused,originalPause != nil,let current=slot,let academy=current.academyBinding {
                // A retained pause/result overlay suppresses normal layout
                // measurements. If the same real certified coordinate space
                // remains, draw the fresh frozen scene under that modal.
                // Otherwise uncover controls for genuine recertification;
                // never resume physics on focus or modal removal.
                if academy.hasCertifiedLayout{requestFrozenFrame(current,force:true)}
                else{closeOriginalPause();view.setNeedsLayout()}
            }
            #endif
            #if HIGHWAY_NATIVE_ATTACK_GHOST && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
            if !prior.practiceFocused,practiceObjective == .attack,originalPause != nil,let current=slot {
                requestFrozenFrame(current,force:true)
            }
            #endif
        }
    }
    override func didReceiveMemoryWarning() {
        super.didReceiveMemoryWarning()
        diagnosticEvent(.memoryWarning);checkpointDiagnostics(force:true)
    }
    @objc private func resign() { processActive=false;synchronizeLifecycle() }
    @objc private func activate() { processForeground=true;processActive=true;synchronizeLifecycle() }
    @objc private func background() { processForeground=false;processActive=false;synchronizeLifecycle() }
    @objc private func foreground() { processForeground=true;processActive=false;synchronizeLifecycle() }
    private func currentScene(_ note:Notification)->Bool {
        guard let scene=viewIfLoaded?.window?.windowScene,let sender=note.object as? UIScene else { return false }
        return scene === sender
    }
    @objc private func sceneResigned(_ note:Notification) { if currentScene(note) { sceneActiveOverride=false;synchronizeLifecycle() } }
    @objc private func sceneActivated(_ note:Notification) {
        if currentScene(note) { sceneForeground=true;sceneActiveOverride=true;synchronizeLifecycle() }
    }
    @objc private func sceneBackgrounded(_ note:Notification) {
        if currentScene(note) { sceneForeground=false;sceneActiveOverride=false;synchronizeLifecycle() }
    }
    @objc private func sceneForegrounded(_ note:Notification) {
        if currentScene(note) { sceneForeground=true;sceneActiveOverride=false;synchronizeLifecycle() }
    }

    func close() {
        guard !closing else { return }
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        closeOriginalPause()
        #endif
        finishDiagnostics()
        closing=true;visible=false
        NotificationCenter.default.removeObserver(self)
        apply(coordinator.close())
        // Defensive only: no scheduling remains while old allocation permit
        // is held. The async resource drain retains its slot, not controller.
        if let slot { stopScheduler(slot) }
        finishUnifiedRetirementIfSettled()
    }

    // Effects execute on main in their original order. Only actual renderer
    // drain is asynchronous; current slot remains the old generation until
    // independent retirement evidence has been established.
    private func apply(_ effects:[NativeStageEffect]) {
        for effect in effects {
            switch effect {
            case .prepare(let generation): prepare(generation)
            case .cancelPreparation(let generation): cancelPreparation(generation)
            case .retire(let ticket): retire(ticket)
            case .drawing(let generation,let run):
                guard let current=slot,current.generation==generation else { continue }
                if let run,coordinator.accepts(run) { startScheduler(current,run:run) }
                else if run==nil { stopScheduler(current) }
            case .practiceLifecycle(let generation,let foreground,let focused):
                guard let current=slot,current.generation==generation,coordinator.isReady(generation),current.hasBinding else{continue}
                // A frozen one-shot GPU request has no active stage run;
                // actual lifecycle loss must stop it too, not only CPU ticks.
                if !focused {
                    stopScheduler(current);current.lastFrozen=nil
                    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
                    current.academyVisual=nil;current.academyFrozen=nil
                    // A real focus regain needs a new exact frozen drawable
                    // even if the UIKit geometry is bit-identical.
                    if current.academyBinding != nil{lastLayout=nil;lastLayoutCertified=false}
                    #endif
                }
                #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
                if let academy=current.academyBinding {
                    if foreground{academy.foregrounded()}else{academy.backgrounded()}
                    if focused{academy.focusGained()}else{academy.focusLost()}
                    academy.refreshPresentation();continue
                }
                #endif
                guard let binding=current.binding else{continue}
                if foreground { binding.foregrounded() } else { binding.backgrounded() }
                if focused { binding.focusGained() } else { binding.focusLost() }
                binding.refreshPresentation()
            case .pausePractice(let generation):
                guard let current=slot,current.generation==generation,coordinator.isReady(generation)else{continue}
                stopScheduler(current)
                #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
                if let academy=current.academyBinding{academy.pause();academy.refreshPresentation();continue}
                #endif
                current.binding?.pause();current.binding?.refreshPresentation()
            case .resumePractice(let op): resumePractice(op)
            case .resetPractice(let op,let preserve): resetPractice(op,preserveRunning:preserve)
            case .resetRecorded(let op): resetRecorded(op)
            }
        }
        refreshChrome()
    }

    private static func acquirePermit(_ generation:NativeStageResource)->Bool {
        guard allocationPermit==nil else { return false }
        allocationPermit=generation;return true
    }
    private func prepare(_ generation:NativeStageResource) {
        guard coordinator.permitsPreparation(generation) else { return }
        // The pure coordinator cannot authorize a second allocation while
        // an actual old resource remains. Also refuse across SwiftUI owners.
        guard slot==nil else {
            preparationNote="Previous native resources not released. Retry cleanup."
            apply(coordinator.prepared(generation,result:.failed(.preparationFailed)))
            return
        }
        // The selected original pass belongs to this same Stage family.
        // No old Recorded fixture is a Saffron-mode substitute.
        #if HIGHWAY_NATIVE_SAFFRON_ROUTE
        if practiceRoute == .saffron && generation.mode != .zxcSportPractice {
            apply(coordinator.prepared(generation,result:.failed(.invalidScene)));return
        }
        #endif
        #if HIGHWAY_NATIVE_PEARL_ROUTE
        if practiceRoute == .pearl && generation.mode != .zxcSportPractice {
            apply(coordinator.prepared(generation,result:.failed(.invalidScene)));return
        }
        #endif
        #if HIGHWAY_NATIVE_VIOLET_ROUTE
        if practiceRoute == .violet && generation.mode != .zxcSportPractice {
            apply(coordinator.prepared(generation,result:.failed(.invalidScene)));return
        }
        #endif
        #if HIGHWAY_NATIVE_ORCHARD_ROUTE
        if practiceRoute == .orchard && generation.mode != .zxcSportPractice {
            apply(coordinator.prepared(generation,result:.failed(.invalidScene)));return
        }
        #endif
        #if HIGHWAY_NATIVE_EMBER_ROUTE
        if practiceRoute == .ember && generation.mode != .zxcSportPractice {
            apply(coordinator.prepared(generation,result:.failed(.invalidScene)));return
        }
        #endif
        #if HIGHWAY_NATIVE_AURORA_ROUTE
        if practiceRoute == .aurora && generation.mode != .zxcSportPractice {
            apply(coordinator.prepared(generation,result:.failed(.invalidScene)));return
        }
        #endif
        let candidate=ResourceSlot(generation);slot=candidate
        preparationNote=nil;selectorSafe=false;lastLayout=nil;lastLayoutCertified=false;lastLock=nil
        lastDecisecond = -1;lastKmh = -1;telemetry.text="No active run"
        guard Self.acquirePermit(generation) else {
            preparationNote="Previous native stage still closing. Retry."
            settle(candidate,.failed(.preparationFailed));return
        }
        candidate.permitHeld=true
        guard let device=MTLCreateSystemDefaultDevice() else {
            preparationNote="Metal is unavailable on this device."
            settle(candidate,.failed(.unavailableMetal));return
        }
        let asset:SliceAsset
        do { asset=try SliceAsset.load() }
        catch { preparationNote="Bundled native scene unavailable.";settle(candidate,.failed(.invalidScene));return }
        if generation.mode == .zxcSportPractice && !NativeSoloCanyonPracticeAsset.matches(asset) {
            preparationNote=practiceRoute == .canyon ? "Exact Midnight Touge practice asset unavailable.":"Stock ZXC practice vehicle reference unavailable."
            settle(candidate,.failed(.invalidScene));return
        }
        do {
            let metal=MTKView(frame:.zero,device:device)
            metal.isPaused=true;metal.isUserInteractionEnabled=false;metal.isAccessibilityElement=false
            candidate.metal=metal
            view.insertSubview(metal,at:0);pinToStage(metal)
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            if generation.mode == .switchbackAcademy {
                guard let intent=initialAcademy,generation.mode == .switchbackAcademy,
                      asset.vehicle.id==31,asset.vehicle.name=="ZXC mobile",asset.sourceRevision==ZxcMaterialResource.sourceRevision else{throw StageSetupFailure.wrongPracticeAsset}
                let lesson=coordinator.academyLesson ?? intent.lesson
                let academy=try NativeAcademyTouchBinding(lesson:lesson,seed:UInt32.random(in:UInt32.min...UInt32.max),start:.sunsetIsles)
                candidate.installAcademy(academy)
                let controls=NativeArrowTouchSurface(frame:.zero);controls.configureDrivingHUDScale(drivingHUDScale);candidate.controls=controls
                view.insertSubview(controls,aboveSubview:metal);pinToStage(controls)
                guard academy.attach(controls,to:view)else{throw StageSetupFailure.bindingUnavailable}
                candidate.renderer=try NativeRenderer(view:metal,asset:asset,mode:.switchbackAcademy(academy,intent.resources))
                guard academy.snapshot.phase == .paused,academy.frameLease==nil,academy.isFreshGrid,metal.isPaused else{throw StageSetupFailure.liveOwnerNotPaused}
                candidate.routeName=SoloAcademy.lessons[lesson][0];candidate.vehicleName="ZXC mobile · Sport"
                metal.preferredFramesPerSecond=presentationRate.canyonPreferredFPS
                route.text=candidate.routeName;vehicle.text=candidate.vehicleName;updateHeadingWidth()
                updateTelemetry(seconds:academy.snapshot.player.history.time,speed:academy.snapshot.player.ground.motion.v)
                settle(candidate,.readyPaused);return
            }
            #endif
            candidate.routeName=generation.mode == .zxcSportPractice ? practiceRoute.title : asset.route.name;candidate.vehicleName=asset.vehicle.name
            candidate.replayDuration=asset.frames.last?.t ?? 0;candidate.replayInitialSpeed=asset.frames.first?.speed ?? 0
            if generation.mode == .zxcSportPractice {
                var verifiedUpright=practiceRoute == .canyon,verifiedPureRoll=false
                #if HIGHWAY_NATIVE_SAFFRON_ROUTE && HIGHWAY_NATIVE_SAFFRON_UPRIGHT
                verifiedUpright = verifiedUpright || practiceRoute == .saffron
                #endif
                #if HIGHWAY_NATIVE_SAFFRON_ROUTE && HIGHWAY_NATIVE_SAFFRON_PURE_ROLL
                verifiedPureRoll = verifiedPureRoll || practiceRoute == .saffron
                #endif
                #if HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_FOXFIRE_UPRIGHT
                verifiedUpright = verifiedUpright || practiceRoute == .foxfire
                #endif
                #if HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_FOXFIRE_PURE_ROLL
                verifiedPureRoll = verifiedPureRoll || practiceRoute == .foxfire
                #endif
                let practice=practiceObjective == .practice
                let binding=try ZxcSportTouchBinding(allowsPracticeBacking:practice && verifiedUpright,allowsPracticeFlight:practice && verifiedUpright,allowsPracticePureRoll:practice && verifiedPureRoll,
                                                     foregroundGapPolicy:practice ? .discardForegroundInterval:.interrupt,practiceRoute:practiceRoute,objective:practiceObjective);candidate.binding=binding
                guard binding.practiceRoute==practiceRoute,binding.snapshot.pose.practiceRoute==practiceRoute else{throw StageSetupFailure.wrongPracticeAsset}
                attachDiagnosticInput(binding)
                guard asset.vehicle.id==binding.vehicleID,asset.vehicle.name==binding.vehicleName else { throw StageSetupFailure.wrongPracticeAsset }
                let controls=NativeArrowTouchSurface(frame:.zero);controls.configureDrivingHUDScale(drivingHUDScale);candidate.controls=controls
                view.insertSubview(controls,aboveSubview:metal);pinToStage(controls)
                guard binding.attach(controls,to:view) else { throw StageSetupFailure.bindingUnavailable }
                candidate.renderer=try NativeRenderer(view:metal,asset:asset,mode:.restrictedLive(binding),
                    originalCamera:originalDrivingCamera,reducedCameraMotion:originalCameraReducedMotion)
                guard binding.snapshot.phase == .paused,binding.frameLease==nil,metal.isPaused else { throw StageSetupFailure.liveOwnerNotPaused }
                candidate.vehicleName="\(binding.vehicleName) · Sport"
                let initial=binding.snapshot
                candidate.initialPracticeRide=initial.ride;candidate.initialPracticePose=initial.pose
                #if HIGHWAY_NATIVE_PRACTICE_PB
                armPB(candidate,binding)
                #endif
                updateTelemetry(seconds:initial.pose.t,speed:initial.pose.speed,backing:initial.ride.history.reverseSpeed > 0)
            } else {
                candidate.renderer=try NativeRenderer(view:metal,asset:asset)
                guard metal.isPaused,candidate.replayDuration>0 else { throw StageSetupFailure.rendererUnavailable }
                candidate.renderer?.reset()
                updateTelemetry(seconds:0,speed:candidate.replayInitialSpeed)
            }
            metal.preferredFramesPerSecond=presentationRate.canyonPreferredFPS
            route.text=candidate.routeName;vehicle.text=candidate.vehicleName;updateHeadingWidth()
            settle(candidate,.readyPaused)
        } catch {
            // Every partially created view/binding/renderer stays in this
            // slot until the coordinator's real retirement receipt.
            preparationNote=generation.mode == .zxcSportPractice ? "Restricted practice resources unavailable.":"Native preview unavailable."
            settle(candidate,.failed(.preparationFailed))
        }
    }
    private enum StageSetupFailure:Error { case wrongPracticeAsset,bindingUnavailable,liveOwnerNotPaused,rendererUnavailable }
    private func pinToStage(_ item:UIView) {
        item.translatesAutoresizingMaskIntoConstraints=false
        NSLayoutConstraint.activate([item.leadingAnchor.constraint(equalTo:view.leadingAnchor),item.trailingAnchor.constraint(equalTo:view.trailingAnchor),
            item.topAnchor.constraint(equalTo:view.topAnchor),item.bottomAnchor.constraint(equalTo:view.bottomAnchor)])
    }
    private func settle(_ current:ResourceSlot,_ result:NativeStagePrepareResult) {
        guard slot === current,!current.prepareSettled else { return }
        current.prepareSettled=true
        // A cancellation request is not a terminal result until the actual
        // synchronous resource construction above has settled.
        let reported:NativeStagePrepareResult=current.cancellationRequested ? .cancelled:result
        apply(coordinator.prepared(current.generation,result:reported))
        view.setNeedsLayout()
    }
    private func cancelPreparation(_ generation:NativeStageResource) {
        guard coordinator.permitsCancellation(generation) else { return }
        if let current=slot,current.generation==generation {
            current.cancellationRequested=true
            if current.prepareSettled { apply(coordinator.prepared(generation,result:.cancelled)) }
            return
        }
        // If a prepare effect was canceled before it ever acquired a slot,
        // prove no construction started, not a fabricated old drain.
        guard slot==nil else { return }
        let neverStarted=ResourceSlot(generation);slot=neverStarted;neverStarted.cancellationRequested=true
        settle(neverStarted,.cancelled)
    }

    private func retire(_ ticket:NativeStageRetirement) {
        guard coordinator.permitsRetirement(ticket) else { return }
        guard let current=slot,current.generation==ticket.resource,current.prepareSettled,current.retirement==nil else {
            apply(coordinator.retired(ticket,result:.blocked));return
        }
        current.retirement=ticket
        #if HIGHWAY_NATIVE_PRACTICE_PB
        invalidatePB(current);closeLocalRecords()
        #endif
        stopScheduler(current)
        current.renderer?.beginRetirement()
        current.renderer?.onTelemetry=nil;current.renderer?.onRestrictedLiveFailure=nil
        // beginRetirement detaches only its actual old delegate. Never clear
        // or pause a replacement delegate merely because an old receipt
        // arrives; a non-nil unexpected delegate blocks our drain proof.
        if current.metal?.delegate==nil { current.metal?.isPaused=true }
        current.leaveInput()
        current.controls?.detach();current.controls?.removeFromSuperview()
        let controlsRemoved=current.controls?.superview==nil
        current.controls=nil
        if current.metal?.delegate==nil { current.metal?.removeFromSuperview() }
        current.callbacksRetiredObserved=scheduledRun==nil && displayLink==nil && tickProxy==nil && hudTimer==nil &&
            hudProxy==nil && current.mailbox==nil && current.frozenRequest==nil && (current.renderer?.onTelemetry==nil) &&
            (current.renderer?.onRestrictedLiveFailure==nil) && current.metal?.delegate==nil
        current.bindingRetiredObserved=controlsRemoved && current.inputRetired
        // Do not retain the old controller in a global registry or wait for
        // GPU on main. The old SLOT survives SwiftUI dismantle until the
        // actual renderer drain returns. A new stage sees the opaque permit.
        Task { @MainActor [weak self,current] in
            let receipt=await Self.drainRenderer(current)
            guard current.retirement==ticket else { return }
            let evidence=Self.finishDrain(current,receipt:receipt)
            current.retirement=nil
            self?.retirementFinished(current,ticket:ticket,evidence:evidence)
        }
    }
    private static func drainRenderer(_ current:ResourceSlot) async -> NativeRendererRetirementReceipt? {
        guard let renderer=current.renderer else { return nil }
        return await renderer.drainRetirement()
        // No local strong renderer escapes this helper when replacement
        // preparation is subsequently authorized.
    }
    private static func finishDrain(_ current:ResourceSlot,receipt:NativeRendererRetirementReceipt?) -> NativeStageDrainEvidence {
        let hadRenderer=current.renderer != nil
        let callbacks=current.callbacksRetiredObserved && current.metal?.delegate==nil &&
            (hadRenderer ? (receipt?.admissionClosed==true && receipt?.delegateDetached==true && receipt?.callbacksDetached==true) : receipt==nil)
        let binding=current.bindingRetiredObserved && current.controls==nil && current.inputRetired
        let submitted:Bool
        let releasedByRenderer:Bool
        if let receipt,hadRenderer {
            submitted=receipt.inFlightFrames==0 && receipt.admittedFrames>=0 && receipt.completedGPUFrames>=0 &&
                receipt.completedGPUFrames<=receipt.admittedFrames && receipt.abandonedFrames>=0 &&
                receipt.abandonedFrames==receipt.admittedFrames-receipt.completedGPUFrames &&
                receipt.failedGPUFrames>=0 && receipt.failedGPUFrames<=receipt.completedGPUFrames
            releasedByRenderer=receipt.fullyRetired && receipt.modeResourcesReleased
        } else {
            // No renderer was ever successfully constructed in this slot;
            // no command buffer could have been submitted by that candidate.
            submitted = !hadRenderer && receipt==nil
            releasedByRenderer = !hadRenderer && receipt==nil
        }
        let permitVerified=current.permitHeld ? allocationPermit==current.generation :
            (!hadRenderer && current.metal==nil && !current.hasBinding && current.controls==nil)
        let mayRelease=current.prepareSettled && callbacks && binding && submitted && releasedByRenderer &&
            permitVerified && current.metal?.superview==nil
        var ownedReleased=false
        if mayRelease {
            // Exactly the detached old view and actual renderer drain,
            // not a retained replacement delegate or early removal. Free
            // MetalKit attachments even if UIKit temporarily retains view.
            current.metal?.releaseDrawables()
            current.metal?.device=nil
            current.renderer=nil;current.clearBinding();current.metal=nil;current.controls=nil;current.mailbox=nil
            current.initialPracticeRide=nil;current.initialPracticePose=nil;current.lastFrozen=nil
            ownedReleased=current.renderer==nil && !current.hasBinding && current.metal==nil && current.controls==nil
            if current.permitHeld && ownedReleased && allocationPermit==current.generation {
                allocationPermit=nil;current.permitHeld=false
            }
        }
        return NativeStageDrainEvidence(preparationSettled:current.prepareSettled,callbacksRetired:callbacks,
            bindingRetired:binding,submittedWorkDrained:submitted,ownedResourcesReleased:ownedReleased)
    }
    private func retirementFinished(_ current:ResourceSlot,ticket:NativeStageRetirement,evidence:NativeStageDrainEvidence) {
        guard slot === current,coordinator.permitsRetirement(ticket) else { return }
        let fully=evidence.preparationSettled && evidence.callbacksRetired && evidence.bindingRetired &&
            evidence.submittedWorkDrained && evidence.ownedResourcesReleased
        if fully { slot=nil;lastLayout=nil;lastLayoutCertified=false;lastLock=nil;selectorSafe=false }
        else { preparationNote="Previous native resources not verified released. Retry cleanup." }
        if closing && fully {unifiedDrainEvidence=evidence}
        apply(coordinator.retired(ticket,result:.drained(evidence)))
        finishUnifiedRetirementIfSettled()
    }

    // Drawing effects control scheduling ONLY. For a live voluntary
    // Restart the actual binding may remain driving until reset supplies a
    // fresh lease; only Pause/lifecycle/retire effects change its intent.
    private func startScheduler(_ current:ResourceSlot,run:NativeStageRun) {
        guard slot === current,coordinator.accepts(run) else { return }
        guard let renderer=current.renderer else { apply(coordinator.frameResourceFailed(run,reason:.preparationFailed));return }
        stopScheduler(current)
        scheduledRun=run;current.frozenRequest=nil;current.lastFrozen=nil
        let hud=HUDProxy(owner:self,run:run)
        let timer=Timer(timeInterval:0.25,target:hud,selector:#selector(HUDProxy.tick(_:)),userInfo:nil,repeats:true)
        timer.tolerance=0.05;RunLoop.main.add(timer,forMode:.common);hudTimer=timer;hudProxy=hud
        if current.generation.mode == .recordedPreview {
            let inbox=TelemetrySlot();current.mailbox=inbox
            renderer.onTelemetry={ [weak inbox] seconds,speed in inbox?.submit(seconds,speed) }
        } else {
            guard current.activeLease != nil else {
                // Actual binding eligibility disappeared before effect
                // execution. Report the owner, never start phantom physics.
                #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
                if let academy=current.academyBinding{apply(coordinator.practiceFrameObserved(run,academy.stageObservation));return}
                #endif
                if let binding=current.binding { apply(coordinator.practiceFrameObserved(run,observation(binding))) }
                else { apply(coordinator.frameResourceFailed(run,reason:.ownerLost)) }
                return
            }
            // Source Academy audio not yet qualified. Never label/present
            // this new mode as Downhill just to satisfy an audio default.
            if current.binding != nil{audioLease=driveAudio?.begin(.downhill)}
            let generation=current.generation
            renderer.onRestrictedLiveFailure={ [weak self] _ in self?.rendererFailed(generation,run:run,frozen:nil) }
            let proxy=TickProxy(owner:self,run:run)
            let link=CADisplayLink(target:proxy,selector:#selector(TickProxy.tick(_:)))
            tickProxy=proxy;displayLink=link;link.add(to:.main,forMode:.common)
            current.refreshInput()
        }
        renderer.setActive(true);hudTick(run)
        if current.generation.mode == .zxcSportPractice {
            practiceDiagnostics?.active(true,at:CACurrentMediaTime())
        }
    }
    private func stopScheduler(_ current:ResourceSlot) {
        guard slot === current else { return }
        stopDriveAudio()
        practiceDiagnostics?.active(false,at:CACurrentMediaTime())
        checkpointDiagnostics(force:true)
        displayLink?.invalidate();displayLink=nil;tickProxy=nil
        hudTimer?.invalidate();hudTimer=nil;hudProxy=nil;scheduledRun=nil
        current.mailbox=nil;current.frozenRequest=nil
        current.renderer?.onTelemetry=nil;current.renderer?.onRestrictedLiveFailure=nil
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        current.renderer?.onAcademyVisualConfirmed=nil
        #endif
        current.renderer?.setActive(false)
        lastLock=nil
    }
    private func practiceTick(_ link:CADisplayLink,run:NativeStageRun) {
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if let current=slot,let academy=current.academyBinding{academyTick(link,run:run,current:current,binding:academy);return}
        #endif
        guard link === displayLink,scheduledRun==run,coordinator.accepts(run),let current=slot,current.generation==run.resource,
              let binding=current.binding else { return }
        synchronizeLifecycle()
        guard coordinator.accepts(run),scheduledRun==run else { return }
        guard let lease=binding.frameLease else {
            diagnosticEvent(.ownerUnavailable)
            apply(coordinator.practiceFrameObserved(run,observation(binding)))
            binding.refreshPresentation();requestFrozenFrame(current);return
        }
        // Capture at this actual CPU display-link dispatch, not at a prior
        // event and never inside draw(). Stage and binding each independently
        // reject stale epochs. Real renderer backpressure cannot swallow a
        // touch release or skip the physics/input owner clock.
        let callbackAt=practiceDiagnostics == nil ? nil:CACurrentMediaTime()
        let frame=binding.frame(at:link.timestamp,lease:lease,onCommitted:{[weak self] snapshot,pose in
            guard let self else{return}
            #if HIGHWAY_NATIVE_PRACTICE_PB
            if self.slot===current,self.scheduledRun==run,self.coordinator.accepts(run),binding.frameLease==lease {self.observePB(current,snapshot,pose)}
            #endif
            guard let audioLease=self.audioLease else{return}
            self.driveAudio?.sample(NativeDriveAudioProjection.downhill(snapshot,pose:pose),lease:audioLease)
        })
        #if HIGHWAY_NATIVE_PRACTICE_PB
        if frame.state.phase == .driving && frame.disposition != .ignored {finishPB(current,run:run,binding:binding,lease:lease)}
        else if frame.state.phase == .terminal || frame.state.phase == .interrupted || frame.disposition == .ignored {
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            if practiceObjective != .practice,frame.state.terminal == .trialFinished {finishTrial(current,binding:binding)}else{invalidatePB(current)}
            #else
            invalidatePB(current)
            #endif
        }
        #endif
        if let callbackAt,let diagnostics=practiceDiagnostics {
            diagnostics.frame(callbackAt:callbackAt,finishedAt:CACurrentMediaTime(),kind:diagnosticFrame(frame.disposition),
                              scheduledTicks:frame.scheduledTicks,attemptedTicks:frame.attemptedTicks,
                              committedTicks:frame.committedTicks,observedContacts:frame.state.input.liveCount)
        }
        logPracticeClockEvent(frame)
        // Healthy committed/idle and discarded foreground intervals already
        // passed the binding's actual eligibility check. Only changed owner phase or ignored dispatch
        // requires a stage transition observation; no per-frame duplicate
        // UIKit layout measurements or HUD refresh churn.
        let effects:[NativeStageEffect]
        if frame.state.phase != .driving || frame.disposition == .ignored {
            effects=coordinator.practiceFrameObserved(run,observation(binding,state:frame.state))
        } else { effects=[] }
        let lock=LockDisplay(frame.state.input)
        if lock != lastLock { lastLock=lock;binding.refreshPresentation() }
        if !effects.isEmpty {
            apply(effects);binding.refreshPresentation()
            updateTelemetry(seconds:frame.state.pose.t,speed:frame.state.pose.speed,backing:frame.state.ride.history.reverseSpeed > 0)
            requestFrozenFrame(current)
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
            if frame.state.terminal == .trialFinished {openOriginalPause()}
            #endif
        }
    }
    private func logPracticeClockEvent(_ frame:GroundedRideFrame) {
        if frame.disposition == .schedulerGap,let gap=frame.discardedGapSeconds {
            let count=frame.state.discardedForegroundGaps
            // First four and powers of two bound log output. This interval
            // measures callback lateness, not GPU cost, FPS or its cause.
            if count > 0 && (count <= 4 || count.nonzeroBitCount == 1) {
                let milliseconds=Int(gap*1000),ticks=frame.state.ride.history.ticks
                clockLog.notice("NATIVE_RESTRICTED_PRACTICE_SCHEDULER_GAP discarded_ms=\(milliseconds, privacy: .public) count=\(count, privacy: .public) committed_ticks=\(ticks, privacy: .public)")
            }
        } else if frame.disposition == .interrupted,let interruption=frame.state.interruption {
            // A true invalid/reversed callback revoked its lease; only one
            // such event per interruption, not every subsequent display tick.
            let reason=String(describing:interruption)
            clockLog.error("NATIVE_RESTRICTED_PRACTICE_CLOCK_INTERRUPTED reason=\(reason, privacy: .public)")
        }
    }
    private func hudTick(_ run:NativeStageRun) {
        guard scheduledRun==run,coordinator.accepts(run),let current=slot,current.generation==run.resource else { return }
        if current.generation.mode == .recordedPreview {
            guard let point=current.mailbox?.read() else { return }
            updateTelemetry(seconds:point.seconds,speed:point.speed)
            // Original renderer reports its exact recorded endpoint on the
            // submitted endpoint frame; no inferred speed-based completion.
            if point.seconds >= current.replayDuration { apply(coordinator.recordedFinished(run)) }
        } else if let binding=current.binding {
            let state=binding.snapshot
            updateTelemetry(seconds:state.pose.t,speed:state.pose.speed,backing:state.ride.history.reverseSpeed > 0)
            binding.refreshPresentation()
            practiceDiagnostics?.sampleIfDue(at:CACurrentMediaTime()) {
                NativePracticeDeviceSampler.sample(device:current.metal?.device)
            }
            checkpointDiagnostics()
        }
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if let academy=current.academyBinding{presentAcademy(current,binding:academy)}
        #endif
    }

    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    private func presentAcademy(_ current:ResourceSlot,binding:NativeAcademyTouchBinding){
        guard slot===current else{return}
        let state=binding.snapshot
        updateTelemetry(seconds:state.player.history.time,speed:state.player.ground.motion.v)
        current.controls?.presentNitro(tank:state.player.ground.assists.tank)
        binding.refreshPresentation()
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        refreshOriginalChrome()
        #endif
    }
    private func academyTick(_ link:CADisplayLink,run:NativeStageRun,current:ResourceSlot,binding:NativeAcademyTouchBinding){
        guard link===displayLink,scheduledRun==run,coordinator.accepts(run),slot===current,current.generation==run.resource else{return}
        synchronizeLifecycle()
        guard coordinator.accepts(run),scheduledRun==run else{return}
        guard let lease=binding.frameLease else{
            apply(coordinator.practiceFrameObserved(run,binding.stageObservation));binding.refreshPresentation();requestFrozenFrame(current);return
        }
        let frame=binding.frame(at:link.timestamp,lease:lease),state=frame.state
        if let receipt=binding.currentCompletion,state.phase == .terminal,current.academyStatus==nil {
            // Before the terminal effect revokes the exact originating run.
            // No score or bit is inferred from progress, cue or presented pose.
            guard slot===current,current.academyBinding===binding,scheduledRun==run,coordinator.accepts(run),receipt.generation==state.generation else{apply(coordinator.practiceFrameObserved(run,binding.stageObservation));requestFrozenFrame(current);return}
            if let store=localRecordStore {
                do{
                    _=try store.recordAcademy(receipt,isCurrent:{[weak self,weak current,weak binding] in
                        guard let self,let current,let binding else{return false}
                        return self.slot===current && current.academyBinding===binding && self.scheduledRun==run && self.coordinator.accepts(run) && binding.currentCompletion==receipt && self.actualLifecycle.practiceFocused
                    })
                    current.academyStatus="Lesson clear · local progress saved"
                }catch{current.academyStatus="Lesson clear · progress not saved"}
            }else{current.academyStatus="Lesson clear · progress unavailable"}
        }
        let lock=LockDisplay(state.input)
        if lock != lastLock{lastLock=lock;binding.refreshPresentation()}
        if state.phase != .driving || frame.disposition == .ignored {
            let effects=coordinator.practiceFrameObserved(run,binding.stageObservation)
            apply(effects);presentAcademy(current,binding:binding);requestFrozenFrame(current)
            #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
            if state.phase == .terminal{openOriginalPause()}
            #endif
        }
    }
    #endif
    private func observation(_ binding:ZxcSportTouchBinding,state:GroundedRideFrameState?=nil)->NativeStagePracticeObservation {
        let actual=state ?? binding.snapshot
        let phase:NativeStagePracticeOwnerPhase
        switch actual.phase {
        case .paused:phase = .paused
        case .driving:phase = .driving
        case .inactive:phase = .inactive
        case .interrupted:
            switch actual.interruption {
            case .invalidTimestamp?:phase = .interrupted(.invalidTimestamp)
            case .reversedTimestamp?:phase = .interrupted(.reversedTimestamp)
            case .longInterval?:phase = .interrupted(.longInterval)
            case nil:phase = .inactive // inconsistent owner evidence, retire rather than invent a receipt
            }
        case .terminal:
            switch actual.terminal {
            case .invalidPose?:phase = .terminal(.invalidPose)
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            case .trialFinished?:phase = .terminal(.trialFinished)
            case .trialInvalid?:phase = .terminal(.trialInvalid)
            #endif
            case .ride(let receipt)?:
                switch receipt.disposition {
                case .unsupportedReverse:phase = .terminal(.unsupportedReverse)
                case .unsupportedTakeoff:phase = .terminal(.unsupportedTakeoff)
                case .unsupportedComponent:phase = .terminal(.unsupportedComponent)
                case .invalidCommand:phase = .terminal(.invalidCommand)
                case .waiting,.advanced:phase = .inactive
                }
            case nil:phase = .inactive
            }
        }
        return NativeStagePracticeObservation(phase:phase,layoutCertified:binding.hasCertifiedLayout,hasFrameLease:binding.frameLease != nil)
    }
    private func resumePractice(_ op:NativeStageOperation) {
        guard coordinator.permitsOperation(op),let current=slot,current.generation==op.resource else { return }
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if let academy=current.academyBinding {
            let state=academy.snapshot
            let ready=current.academyVisual.map{$0.generation==state.generation && $0.tick==state.player.history.ticks && $0.allowsExplicitResume}==true
            let success=ready && academy.resume()
            apply(coordinator.practiceResumed(op,result:.init(resumed:success,observation:academy.stageObservation)))
            academy.refreshPresentation();return
        }
        #endif
        guard let binding=current.binding else {
            diagnosticEvent(.resumeRefused)
            let missing=NativeStagePracticeObservation(phase:.inactive,layoutCertified:false,hasFrameLease:false)
            apply(coordinator.practiceResumed(op,result:NativeStagePracticeResumeResult(resumed:false,observation:missing)));return
        }
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if current.ghostChecking {
            apply(coordinator.practiceResumed(op,result:NativeStagePracticeResumeResult(resumed:false,observation:observation(binding))));return
        }
        #endif
        let success=binding.resume()
        diagnosticEvent(success ? .resumeAccepted:.resumeRefused)
        let actual=observation(binding)
        apply(coordinator.practiceResumed(op,result:NativeStagePracticeResumeResult(resumed:success,observation:actual)))
        binding.refreshPresentation()
    }
    private func resetPractice(_ op:NativeStageOperation,preserveRunning:Bool) {
        guard coordinator.permitsOperation(op),let current=slot,current.generation==op.resource else { return }
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if let academy=current.academyBinding {
            let old=academy.snapshot
            var success=false
            do{if op.kind == .nextAcademyLesson{try academy.next()}else{try academy.reset()};success=true}catch{success=false}
            // All new Academy generations require real new frozen drawable
            // confirmation and explicit Resume. No running teleport.
            academy.pause()
            let state=academy.snapshot,expected=old.lesson.index+(op.kind == .nextAcademyLesson ? 1:0)
            let fresh=success && state.generation != old.generation && state.lesson.index==expected && academy.isFreshGrid
            current.academyVisual=nil;current.academyFrozen=nil;current.academyStatus=nil
            lastDecisecond = -1;lastKmh = -1
            if fresh{current.routeName=SoloAcademy.lessons[state.lesson.index][0];route.text=current.routeName;updateHeadingWidth()}
            presentAcademy(current,binding:academy)
            apply(coordinator.practiceReset(op,result:.init(resetSucceeded:success,atFreshGrid:fresh,freshDrivingLease:false,observation:academy.stageObservation,academyLesson:state.lesson.index)))
            academy.refreshPresentation();requestFrozenFrame(current,force:true);return
        }
        #endif
        guard let binding=current.binding else {
            diagnosticEvent(.restartRefused)
            let missing=NativeStagePracticeObservation(phase:.inactive,layoutCertified:false,hasFrameLease:false)
            apply(coordinator.practiceReset(op,result:NativeStagePracticeResetResult(resetSucceeded:false,atFreshGrid:false,freshDrivingLease:false,observation:missing)));return
        }
        let oldLease=binding.frameLease
        #if HIGHWAY_NATIVE_PRACTICE_PB
        invalidatePB(current)
        #endif
        var success=false
        do { try binding.reset();success=true } catch { success=false }
        var state=binding.snapshot
        let freshGrid=success && current.initialPracticeRide==state.ride && current.initialPracticePose==state.pose &&
            !state.ride.history.started && state.ride.history.ticks==0 && state.ride.history.time==0 && state.pose.t==0 && state.pose.speed==0 &&
            state.input.liveCount==0 && !state.input.gasLocked && !state.input.gasLockArming
        #if HIGHWAY_NATIVE_PRACTICE_PB
        if freshGrid {armPB(current,binding)}
        #endif
        let newLease=binding.frameLease
        let freshLease=oldLease != nil && newLease != nil && oldLease != newLease
        var preserve=preserveRunning && freshGrid && freshLease && state.phase == .driving && binding.hasCertifiedLayout && actualLifecycle.practiceFocused
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if practiceObjective == .attack{preserve=false}
        #endif
        diagnosticEvent(success && freshGrid ? .restartAccepted:.restartRefused)
        // A terminal/paused restart explicitly returns to a paused fresh
        // grid. A deliberate running reset keeps running only with actual
        // fresh grid+lease evidence; no extra pause when proof exists.
        stopDriveAudio()
        if preserve {audioLease=driveAudio?.begin(.downhill)}
        else { binding.pause();state=binding.snapshot }
        lastDecisecond = -1;lastKmh = -1
        updateTelemetry(seconds:state.pose.t,speed:state.pose.speed,backing:state.ride.history.reverseSpeed > 0)
        apply(coordinator.practiceReset(op,result:NativeStagePracticeResetResult(resetSucceeded:success,atFreshGrid:freshGrid,
            freshDrivingLease:freshLease,observation:observation(binding,state:state))))
        binding.refreshPresentation();requestFrozenFrame(current,force:true)
    }
    private func resetRecorded(_ op:NativeStageOperation) {
        guard coordinator.permitsOperation(op),let current=slot,current.generation==op.resource else { return }
        guard let renderer=current.renderer else { apply(coordinator.recordedReset(op,succeeded:false));return }
        renderer.reset();lastDecisecond = -1;lastKmh = -1
        updateTelemetry(seconds:0,speed:current.replayInitialSpeed)
        apply(coordinator.recordedReset(op,succeeded:true))
    }
    private func rendererFailed(_ generation:NativeStageResource,run:NativeStageRun?,frozen:UUID?) {
        guard !closing,let current=slot,current.generation==generation,coordinator.isReady(generation) else { return }
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if let academy=current.academyBinding {
            if let run,scheduledRun==run,coordinator.accepts(run) {
                preparationNote="Academy renderer unavailable."
                apply(coordinator.frameResourceFailed(run,reason:.invalidScene))
            }else if let frozen,current.frozenRequest==frozen,scheduledRun==nil {
                preparationNote="Academy frozen drawable unavailable.";academy.leave()
                apply(coordinator.practiceLayoutObserved(generation,academy.stageObservation))
            }
            return
        }
        #endif
        if let run {
            guard scheduledRun==run,coordinator.accepts(run) else { return }
            #if HIGHWAY_NATIVE_PRACTICE_PB
            invalidatePB(current);closeLocalRecords()
            #endif
            diagnosticEvent(.liveRendererFailed);checkpointDiagnostics(force:true)
            preparationNote="Restricted practice renderer unavailable."
            apply(coordinator.frameResourceFailed(run,reason:.invalidScene))
        } else if let frozen,current.frozenRequest==frozen,scheduledRun==nil,let binding=current.binding {
            #if HIGHWAY_NATIVE_PRACTICE_PB
            invalidatePB(current);closeLocalRecords()
            #endif
            diagnosticEvent(.frozenRendererFailed);checkpointDiagnostics(force:true)
            // Frozen renderer failure is a real generation failure but has
            // no active stage run. Retire the ACTUAL binding, report its
            // inactive owner and allow explicit Recorded/Retry, never fake
            // a driving receipt or silently fall back to replay.
            preparationNote="Restricted practice renderer unavailable."
            binding.leave()
            apply(coordinator.practiceLayoutObserved(generation,observation(binding)))
        }
    }
    private func requestFrozenFrame(_ current:ResourceSlot,force:Bool=false) {
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if let academy=current.academyBinding {
            guard slot===current,coordinator.isReady(current.generation),coordinator.activeRun==nil,scheduledRun==nil,
                  actualLifecycle.practiceFocused,academy.hasCertifiedLayout,let renderer=current.renderer,let metal=current.metal else{return}
            let state=academy.snapshot
            guard state.phase != .driving,state.phase != .inactive else{return}
            let stamp=AcademyFrozenStamp(generation:state.generation,player:state.player,pace:state.pace,bounds:metal.bounds)
            guard force || current.academyFrozen != stamp else{return}
            current.academyFrozen=stamp;current.academyVisual=nil;lastPresentation=nil
            let ticket=UUID();current.frozenRequest=ticket
            let generation=current.generation
            renderer.onRestrictedLiveFailure={[weak self] _ in self?.rendererFailed(generation,run:nil,frozen:ticket)}
            renderer.onAcademyVisualConfirmed={[weak self,weak current,weak academy] actual in
                guard let self,let current,let academy,self.slot===current,current.academyBinding===academy,
                      current.frozenRequest==ticket,self.coordinator.isReady(generation),self.scheduledRun==nil,
                      self.actualLifecycle.practiceFocused,academy.hasCertifiedLayout,
                      academy.snapshot.generation==actual.generation,academy.snapshot.player.history.ticks==actual.tick else{return}
                current.academyVisual=actual
                self.lastPresentation=nil;self.refreshChrome()
            }
            renderer.setActive(true);refreshChrome();return
        }
        #endif
        guard slot === current,coordinator.isReady(current.generation),coordinator.activeRun==nil,scheduledRun==nil,
              current.generation.mode == .zxcSportPractice,actualLifecycle.practiceFocused,let binding=current.binding,
              binding.hasCertifiedLayout,let renderer=current.renderer,let metal=current.metal else { return }
        let snapshot=binding.snapshot
        guard snapshot.phase != .driving,snapshot.phase != .inactive else { return }
        let stamp=FrozenStamp(pose:snapshot.pose,bounds:metal.bounds)
        guard force || current.lastFrozen != stamp else { return }
        current.lastFrozen=stamp
        let ticket=UUID();current.frozenRequest=ticket
        let generation=current.generation
        renderer.onRestrictedLiveFailure={ [weak self] _ in self?.rendererFailed(generation,run:nil,frozen:ticket) }
        // Live renderer presents exactly one immutable non-driving pose
        // then self-pauses. No CADisplayLink/physics tick/automatic Resume.
        renderer.setActive(true)
    }

    // MARK: - Explicit local diagnostics
    private func diagnosticEvent(_ event:PracticeDiagnosticEvent) {
        practiceDiagnostics?.event(event,at:CACurrentMediaTime())
    }
    private func diagnosticFrame(_ frame:GroundedFrameDisposition)->PracticeDiagnosticFrame {
        switch frame {
        case .baseline:return .baseline
        case .idle:return .idle
        case .waiting:return .waiting
        case .advanced:return .advanced
        case .ignored:return .ignored
        case .interrupted:return .interrupted
        case .terminal:return .terminal
        case .schedulerGap:return .schedulerGap
        }
    }
    private func diagnosticStatus(_ status:NativeStageStatus) {
        switch status {
        case .recordedPlaying:diagnosticEvent(.recordedPlaying)
        case .recordedPaused:diagnosticEvent(.recordedPaused)
        case .recordedComplete:diagnosticEvent(.recordedComplete)
        case .practicePaused,.practiceWaiting:diagnosticEvent(.practicePaused)
        case .practiceRunning:diagnosticEvent(.practiceRunning)
        case .practiceInterrupted(let reason):
            switch reason {
            case .invalidTimestamp:diagnosticEvent(.clockInvalid)
            case .reversedTimestamp:diagnosticEvent(.clockReversed)
            case .longInterval:diagnosticEvent(.clockInterrupted)
            }
        case .practiceTerminal(let stop):
            switch stop {
            case .unsupportedReverse:diagnosticEvent(.stoppedReverse)
            case .unsupportedTakeoff:diagnosticEvent(.stoppedTakeoff)
            case .unsupportedComponent:diagnosticEvent(.stoppedComponent)
            case .invalidCommand:diagnosticEvent(.stoppedCommand)
            case .invalidPose:diagnosticEvent(.stoppedPose)
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
            case .academyCompleted,.academyFailed:break
            #endif
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            case .trialFinished:break
            case .trialInvalid:diagnosticEvent(.stoppedComponent)
            #endif
            }
        case .unavailable(let reason):
            switch reason {
            case .unavailableMetal:diagnosticEvent(.unavailableMetal)
            case .invalidScene:diagnosticEvent(.invalidScene)
            case .ownerLost:diagnosticEvent(.ownerUnavailable)
            default:diagnosticEvent(.preparationFailed)
            }
        case .cleanupBlocked:diagnosticEvent(.cleanupBlocked)
        default:break
        }
    }
    private func attachDiagnosticInput(_ binding:ZxcSportTouchBinding) {
        guard practiceDiagnostics != nil,let token=diagnosticToken else { binding.onDiagnosticInput=nil;return }
        binding.onDiagnosticInput={ [weak self,weak binding] kind in
            // Typed fixed-category counters only; no coordinates, control
            // names, touch identity, receipt or key content is passed.
            if let self,let binding,self.diagnosticToken==token,self.slot?.binding === binding,
               let value=PracticeDiagnosticInput(rawValue:kind.rawValue) {
                self.practiceDiagnostics?.input(value,at:CACurrentMediaTime())
            }
        }
    }
    private func diagnosticThermalChanged() {
        guard practiceDiagnostics != nil else { return }
        switch NativePracticeDeviceSampler.thermal() {
        case .nominal?:diagnosticEvent(.thermalNominal)
        case .fair?:diagnosticEvent(.thermalFair)
        case .serious?:diagnosticEvent(.thermalSerious)
        case .critical?:diagnosticEvent(.thermalCritical)
        case nil:diagnosticEvent(.thermalUnknown)
        }
    }
    private func beginDiagnostics() {
        guard practiceDiagnostics==nil,Self.diagnosticStore != nil,!closing else { return }
        let now=CACurrentMediaTime()
        guard let capture=NativePracticeDiagnostics(at:now,
            sourceRevision:Bundle.main.object(forInfoDictionaryKey:"HighwayNativeSourceRevision") as? String,
            physicsReferenceRevision:GroundedPassConfiguration.sourceRevision,routeStableID:coordinator.currentMode == .zxcSportPractice ? practiceRoute.stableID:nil) else { return }
        let token=UUID()
        practiceDiagnostics=capture;diagnosticToken=token
        configure(diagnosticsButton,title:"Logs •",primary:false)
        diagnosticsButton.accessibilityValue="Recording local diagnostics"
        diagnosticEvent(coordinator.currentMode == .zxcSportPractice ? .practiceSelected:.recordedSelected)
        diagnosticEvent(lifecycle.foreground ? .foreground:.background)
        diagnosticEvent(lifecycle.practiceFocused ? .focusGained:.focusLost)
        diagnosticEvent(lifecycle.visible ? .stageVisible:.stageHidden)
        diagnosticStatus(coordinator.presentation.status)
        if let binding=slot?.binding { attachDiagnosticInput(binding) }
        diagnosticThermalChanged()
        diagnosticThermalObserver=NotificationCenter.default.addObserver(
            forName:ProcessInfo.thermalStateDidChangeNotification,object:nil,queue:.main) { [weak self] _ in
                Task { @MainActor [weak self] in
                    guard let self,self.diagnosticToken==token else { return }
                    self.diagnosticThermalChanged()
                }
            }
        checkpointDiagnostics(force:true)
    }
    private func checkpointDiagnostics(force:Bool=false) {
        guard let capture=practiceDiagnostics,let token=diagnosticToken,let store=Self.diagnosticStore else { return }
        let now=CACurrentMediaTime()
        guard force || capture.checkpointDue(at:now) else { return }
        if force { _=capture.checkpointDue(at:now) }
        store.checkpoint(token:token,report:capture.report(at:now))
    }
    private func finishDiagnostics() {
        guard let capture=practiceDiagnostics else { return }
        capture.stop(at:CACurrentMediaTime());checkpointDiagnostics(force:true)
        if let observer=diagnosticThermalObserver { NotificationCenter.default.removeObserver(observer) }
        diagnosticThermalObserver=nil
        slot?.binding?.onDiagnosticInput=nil;practiceDiagnostics=nil;diagnosticToken=nil
        configure(diagnosticsButton,title:"Logs",primary:false)
        diagnosticsButton.accessibilityValue="Diagnostics off"
    }
    @objc private func showDiagnostics() {
        guard !closing,diagnosticsButton.isEnabled,presentedViewController==nil else { return }
        synchronizeLifecycle()
        // The user's explicit Logs action pauses actual drawing. Never
        // resume implicitly after dismissing the menu or share sheet.
        switch coordinator.presentation.status {
        case .practiceRunning,.recordedPlaying,.recordedWaiting:
            apply(coordinator.userPause());if let current=slot { requestFrozenFrame(current) }
        default:break
        }
        let running=practiceDiagnostics != nil
        let sheet=UIAlertController(title:"Native diagnostics",message:running ?
            "Recording local practice diagnostics. No network upload." :
            "Off by default. Start a local capture, or export the last saved checkpoints.",preferredStyle:.actionSheet)
        sheet.addAction(UIAlertAction(title:running ? "Stop diagnostics":"Start diagnostics",style:.default) { [weak self] _ in
            if running { self?.finishDiagnostics() } else { self?.beginDiagnostics() }
        })
        sheet.addAction(UIAlertAction(title:"Export local logs",style:.default) { [weak self] _ in
            self?.exportDiagnostics()
        })
        sheet.addAction(UIAlertAction(title:"Copy log",style:.default){[weak self] _ in self?.copyUnifiedPracticeLog()})
        sheet.addAction(UIAlertAction(title:"Return to modes",style:.default){[weak self] _ in self?.onUnifiedReturn?()})
        sheet.addAction(UIAlertAction(title:"Cancel",style:.cancel))
        sheet.popoverPresentationController?.sourceView=diagnosticsButton
        sheet.popoverPresentationController?.sourceRect=diagnosticsButton.bounds
        present(sheet,animated:true)
    }
    private func exportDiagnostics() {
        guard !diagnosticExporting,let store=Self.diagnosticStore else { return }
        diagnosticExporting=true;checkpointDiagnostics(force:true)
        // Fixed private temporary file, replaced only on explicit export;
        // no path or identifier is serialized in the report.
        let file=FileManager.default.temporaryDirectory.appendingPathComponent("Highway-Native-Logs.json")
        store.export(to:file) { [weak self] success in
            Task { @MainActor [weak self] in
                guard let self else { if success { try? FileManager.default.removeItem(at:file) };return }
                self.presentDiagnosticExport(file,success:success)
            }
        }
    }
    private func presentDiagnosticExport(_ file:URL,success:Bool,attempt:Int=0) {
        // A slow simulator/device can finish the local file before the
        // originating UIAlert has finished dismissing. Wait only for that
        // bounded explicit presentation transition, not for rendering.
        if !closing,presentedViewController is UIAlertController,attempt<20 {
            DispatchQueue.main.asyncAfter(deadline:.now()+0.25) { [weak self] in
                guard let self else { if success { try? FileManager.default.removeItem(at:file) };return }
                self.presentDiagnosticExport(file,success:success,attempt:attempt+1)
            }
            return
        }
        guard !closing,presentedViewController==nil else {
            if success { try? FileManager.default.removeItem(at:file) }
            diagnosticExporting=false;return
        }
        guard success else {
            diagnosticExporting=false
            let alert=UIAlertController(title:"No saved diagnostics",message:"Start and stop a local capture, then export again.",
                                        preferredStyle:.alert)
            alert.addAction(UIAlertAction(title:"OK",style:.default));present(alert,animated:true);return
        }
        let share=UIActivityViewController(activityItems:[file],applicationActivities:nil)
        share.view.accessibilityIdentifier="native.diagnostics.share"
        share.popoverPresentationController?.sourceView=diagnosticsButton
        share.popoverPresentationController?.sourceRect=diagnosticsButton.bounds
        share.completionWithItemsHandler={ [weak self] _,_,_,_ in
            try? FileManager.default.removeItem(at:file)
            Task { @MainActor [weak self] in self?.diagnosticExporting=false }
        }
        present(share,animated:true)
    }

    // Outer app coordinator only. The existing Canyon reducer still owns
    // Recorded ↔ Practice. No replacement is allowed while this old slot,
    // actual callbacks, renderer, or process permit remain allocated.
    func retireForUnifiedMode(retry:Bool,completion:@escaping (NativeEditionRetirementResult)->Void) {
        guard unifiedRetirement==nil else{completion(.blocked(retryable:false));return}
        unifiedRetirement=completion
        if retry {
            guard closing,coordinator.presentation.status == .cleanupBlocked else{unifiedRetirement=nil;completion(.blocked(retryable:false));return}
            apply(coordinator.retryCleanup());finishUnifiedRetirementIfSettled()
        }else {
            guard !closing else{unifiedRetirement=nil;completion(.blocked(retryable:false));return}
            unifiedNoCurrentResource=slot==nil && coordinator.outstandingResource==nil
            close()
        }
    }
    private func finishUnifiedRetirementIfSettled() {
        guard let done=unifiedRetirement,closing else{return}
        if coordinator.presentation.status == .cleanupBlocked {unifiedRetirement=nil;done(.blocked(retryable:true));return}
        guard coordinator.isRetired,slot==nil,Self.allocationPermit==nil,
              scheduledRun==nil,displayLink==nil,tickProxy==nil,hudTimer==nil,hudProxy==nil else{return}
        let actual:NativeEditionDrainEvidence
        if let e=unifiedDrainEvidence {
            actual = .init(preparationSettled:e.preparationSettled,callbacksRetired:e.callbacksRetired,inputRetired:e.bindingRetired,submittedWorkDrained:e.submittedWorkDrained,ownedResourcesReleased:e.ownedResourcesReleased)
        }else if unifiedNoCurrentResource {
            // No current slot or generation existed before close; the
            // checks above independently confirm no running resources.
            actual = .init(preparationSettled:true,callbacksRetired:true,inputRetired:true,submittedWorkDrained:true,ownedResourcesReleased:true)
        }else {unifiedRetirement=nil;done(.blocked(retryable:false));return}
        unifiedRetirement=nil;done(.drained(actual))
    }
    @objc private func returnToUnifiedModes() {
        guard !closing,presentedViewController==nil else{return}
        onUnifiedReturn?()
    }
    private struct UnifiedPracticeArchive:Decodable {let schemaVersion:Int;let reports:[NativePracticeReport]}
    private struct UnifiedPracticeCopy:Encodable {let schema=1;let edition="native";let mode="downhill";let version,build,exportSourceRevision:String;let currentSourceReports,historicalReports:Int;let exportRequestedPresentationFPS:String;let reports:[NativePracticeReport]}
    @objc private func copyUnifiedPracticeLog() {
        guard !closing,!unifiedCopying,!diagnosticExporting,let build=unifiedBuild,let store=Self.diagnosticStore else{return}
        synchronizeLifecycle()
        switch coordinator.presentation.status {
        case .practiceRunning,.recordedPlaying,.recordedWaiting: apply(coordinator.userPause())
        default:break
        }
        if practiceDiagnostics != nil {finishDiagnostics()}
        unifiedCopying=true
        // The original typed local store serializes behind pending writes.
        // A unique temporary path avoids interfering with existing export.
        let file=FileManager.default.temporaryDirectory.appendingPathComponent("Highway-Mode-Copy-\(UUID().uuidString).json")
        store.export(to:file){[weak self] success in
            Task { @MainActor [weak self] in
                defer{try? FileManager.default.removeItem(at:file)}
                guard let self,!self.closing else{return}
                defer{
                    self.unifiedCopying=false
                    #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
                    self.originalPause?.logStatus(self.copyModeLog.title(for:.normal) ?? "Copy log")
                    #endif
                }
                let size=try? file.resourceValues(forKeys:[.fileSizeKey]).fileSize
                guard success,let size,size>0,size<=2*NativePracticeLogStore.maxReportBytes+1024,
                      let raw=try? Data(contentsOf:file),raw.count==size,let archive=try? JSONDecoder().decode(UnifiedPracticeArchive.self,from:raw),archive.schemaVersion==1,
                      (1...2).contains(archive.reports.count),archive.reports.allSatisfy(\.valid) else{
                    self.copyModeLog.setTitle("No log",for:.normal);return
                }
                // The old captured reports retain their original source
                // revisions; current export provenance is separately named.
                let current=archive.reports.filter{$0.sourceRevision==build.sourceRevision}.count
                let envelope=UnifiedPracticeCopy(version:build.version,build:build.build,exportSourceRevision:build.sourceRevision,
                    currentSourceReports:current,historicalReports:archive.reports.count-current,exportRequestedPresentationFPS:self.presentationRate.logValue,reports:archive.reports)
                guard let bytes=try? JSONEncoder().encode(envelope),bytes.count<=2*NativePracticeLogStore.maxReportBytes+4096,let text=String(data:bytes,encoding:.utf8) else{self.copyModeLog.setTitle("Copy failed",for:.normal);return}
                UIPasteboard.general.setItems([["public.utf8-plain-text":text]],options:[.localOnly:true])
                self.copyModeLog.setTitle(current==0 ? "Old log":"Copied",for:.normal)
                UIAccessibility.post(notification:.announcement,argument:current==0
                    ? "Historical log copied. Start diagnostics for a new capture."
                    : "Native Downhill log copied")
                Task { @MainActor [weak self] in
                    try? await Task.sleep(nanoseconds:1_500_000_000)
                    if let self,!self.closing {self.copyModeLog.setTitle("Copy log",for:.normal)}
                }
            }
        }
    }

    private var chrome:[UIView] {
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        if let originalChrome{return originalChrome.directViews+[issue]}
        #endif
        return [heading,badge,metrics,actions,issue,modeSelector,diagnosticsButton,homeModes,copyModeLog]
    }
    private func measurePracticeLayout(force:Bool=false) {
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        guard originalPause==nil else{return}
        #endif
        guard !measuring,!closing,let current=slot,coordinator.isReady(current.generation),current.hasBinding,
              let controls=current.controls,let window=view.window else { return }
        let frames=chrome.map { item -> CGRect? in item.isHidden ? nil:item.convert(item.bounds,to:view) }
        let stamp=LayoutStamp(generation:current.generation,bounds:view.bounds,margins:view.layoutMarginsGuide.layoutFrame,
                              surfaceBounds:controls.bounds,localInsets:view.safeAreaInsets,windowInsets:window.safeAreaInsets,chrome:frames)
        guard force || stamp != lastLayout || (lastLayoutCertified && !current.layoutCertified) else { return }
        measuring=true;defer { measuring=false }
        let firstMeasurement=lastLayout==nil
        lastLayout=stamp
        // All actual direct full HUD siblings, not fabricated rectangles or
        // partial labels. The binding independently proves safe insets,
        // same-window attachment, visible siblings and all 44pt controls.
        let wasCertified=lastLayoutCertified
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if let academy=current.academyBinding {
            #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
            let certified=academy.updateLayout(occupiedHUD:chrome,heading:originalChrome == nil ? heading:nil)
            #else
            let certified=academy.updateLayout(occupiedHUD:chrome,heading:heading)
            #endif
            lastLayoutCertified=certified
            if !certified{current.academyVisual=nil;current.academyFrozen=nil}
            apply(coordinator.practiceLayoutObserved(current.generation,academy.stageObservation))
            if certified{requestFrozenFrame(current)}
            return
        }
        #endif
        guard let binding=current.binding else{return}
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        let certified=binding.updateLayout(occupiedHUD:chrome,heading:originalChrome == nil ? heading:nil)
        #else
        let certified=binding.updateLayout(occupiedHUD:chrome,heading:heading)
        #endif
        lastLayoutCertified=certified
        if firstMeasurement || certified != wasCertified { diagnosticEvent(certified ? .layoutCertified:.layoutRefused) }
        apply(coordinator.practiceLayoutObserved(current.generation,observation(binding)))
        if certified && practiceWitnessGeneration != current.generation {
            practiceWitnessGeneration=current.generation
            if drivingHUDScale.thumbPreferences==nil{layoutLog.notice("NATIVE_RESTRICTED_PRACTICE_LAYOUT_READY certified_controls=7 min_target=44")}
            else{layoutLog.notice("NATIVE_RESTRICTED_PRACTICE_LAYOUT_READY certified_controls=3 thumb_open_view=1 min_target=44")}
        }
        if certified { requestFrozenFrame(current) }
    }
    private func measureChrome() {
        guard let currentStatus=lastPresentation else { return }
        let safe=view.layoutMarginsGuide.layoutFrame.insetBy(dx:-1,dy:-1)
        let selectorBox=modeSelector.convert(modeSelector.bounds,to:view)
        let base:[UIView]=[heading,badge,metrics,actions,issue]
        var obstacles=base.compactMap { item -> CGRect? in
            item.isHidden ? nil:item.convert(item.bounds,to:view)
        }
        // Stable measured HUD envelope in landscape. No change in Logs
        // geometry for capture on/off or Pause/Resume.
        let logsBox=diagnosticsButton.convert(diagnosticsButton.bounds,to:view)
        let logsSafe=view.window != nil && view.bounds.width>view.bounds.height &&
            logsBox.width>=44 && logsBox.height>=44 && safe.contains(logsBox) &&
            !selectorBox.intersects(logsBox) && !obstacles.contains(where:{ $0.intersects(logsBox) })
        if diagnosticsButton.isHidden == logsSafe { diagnosticsButton.isHidden = !logsSafe }
        if diagnosticsButton.isEnabled != logsSafe { diagnosticsButton.isEnabled=logsSafe }
        if logsSafe { obstacles.append(logsBox) }
        // Actual safe measured siblings, never overlay normal controls.
        for item in [homeModes,copyModeLog] {
            let box=item.convert(item.bounds,to:view)
            let fits = !closing && view.window != nil && view.bounds.width>view.bounds.height && box.width>=44 && box.height>=44 && safe.contains(box) &&
                !selectorBox.intersects(box) && !obstacles.contains(where:{$0.intersects(box)})
            item.isHidden = !fits;item.isEnabled=fits
            if fits {obstacles.append(box)}
        }
        let allowed=currentStatus.canSelectMode && selectorAvailable(currentStatus.status) && view.window != nil &&
            view.bounds.width>view.bounds.height && selectorBox.width>=44 && selectorBox.height>=44 && safe.contains(selectorBox) &&
            !obstacles.contains(where:{ $0.intersects(selectorBox) })
        if selectorSafe != allowed { selectorSafe=allowed;renderSelector(currentStatus) }
        if let current=slot,coordinator.isReady(current.generation),hudWitnessGeneration != current.generation,
           route.bounds.width+0.5>=route.intrinsicContentSize.width,vehicle.bounds.width+0.5>=vehicle.intrinsicContentSize.width,
           !playPause.isHidden,!restart.isHidden,playPause.bounds.width>=44,playPause.bounds.height>=44,
           restart.bounds.width>=44,restart.bounds.height>=44,obstacles.allSatisfy({ safe.contains($0) }),selectorSafe {
            hudWitnessGeneration=current.generation
            layoutLog.notice("NATIVE_HUD_LAYOUT_READY full_route=1 full_vehicle=1 touch_targets=44")
        }
    }
    private func selectorAvailable(_ status:NativeStageStatus)->Bool {
        switch status {
        case .recordedPlaying,.recordedPaused,.recordedWaiting,.recordedComplete,.practiceWaiting,.practicePaused,
             .practiceRunning,.practiceInterrupted,.practiceTerminal,.unavailable: return true
        default:return false
        }
    }
    private func renderSelector(_ p:NativeStagePresentation) {
        let shown=practiceRoute == .canyon && selectorSafe && p.canSelectMode && selectorAvailable(p.status)
        modeSelector.isHidden = !shown;modeSelector.isEnabled=shown
    }
    private func refreshChrome() {
        guard isViewLoaded else { return }
        let p=coordinator.presentation
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        let checkingBefore=slot?.ghostChecking
        if let current=slot,current.ghostChecking,current.binding?.hasCertifiedLayout != true {
            current.ghostCheck?.cancel();current.ghostCheck=nil;current.ghostEpoch=UUID();current.ghostChecking=false;current.ghostStatus="Solo · ghost interrupted"
        }
        prepareAttackGhostIfEligible()
        if checkingBefore != slot?.ghostChecking{lastPresentation=nil}
        #endif
        guard p != lastPresentation else { return }
        let prior=lastPresentation;lastPresentation=p
        if prior?.mode != p.mode,p.mode == .recordedPreview || p.mode == .zxcSportPractice { diagnosticEvent(p.mode == .zxcSportPractice ? .practiceSelected:.recordedSelected) }
        if prior?.status != p.status { diagnosticStatus(p.status) }
        mode.text=p.message
        if prior?.mode != p.mode || p.status == .preparing || p.status == .switching {
            if slot?.generation.mode != p.mode || p.status == .preparing {
                route.text=p.mode == .zxcSportPractice ? practiceRoute.title:p.title;vehicle.text=p.mode == .zxcSportPractice ? "ZXC mobile · Sport":"Recorded run";updateHeadingWidth()
                telemetry.text="No active run";lastDecisecond = -1;lastKmh = -1
            }
            selectorSafe=false
        }
        let ready=slot.map{ coordinator.isReady($0.generation) } ?? false
        // Keep a stable bottom action plate through Resume/Reset and
        // terminal state; changing button availability must not move held
        // pedals or cause layout-driven pauses.
        playPause.isHidden = !ready
        playPause.isEnabled=ready && p.canPlayPause
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if let current=slot,let academy=current.academyBinding,academy.snapshot.phase != .driving {
            let state=academy.snapshot
            let shown=current.academyVisual.map{$0.generation==state.generation && $0.tick==state.player.history.ticks && $0.allowsExplicitResume}==true
            if !shown{playPause.isEnabled=false}
        }
        #endif
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if slot?.ghostChecking==true{playPause.isEnabled=false}
        #endif
        let playTitle=p.playPauseTitle ?? (p.mode.isLive ? "Resume":"Play")
        configure(playPause,title:playTitle,primary:true);playPause.accessibilityLabel="\(playTitle) \(p.mode == .recordedPreview ? "recorded run":"offline practice")"
        restart.isHidden = !(ready || p.canRetryPreparation || p.canRetryCleanup)
        restart.isEnabled=p.canRestart || p.canRetryPreparation || p.canRetryCleanup
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if slot?.ghostChecking==true{restart.isEnabled=false}
        #endif
        let retry=p.canRetryPreparation || p.canRetryCleanup
        configure(restart,title:retry ? "Retry":"Restart",primary:retry)
        restart.accessibilityLabel=p.canRetryCleanup ? "Retry resource cleanup":p.canRetryPreparation ? "Retry selected mode":"Restart selected mode"
        actions.isHidden=playPause.isHidden && restart.isHidden
        configure(modeSelector,title:p.mode == .recordedPreview ? "Practice":"Recorded",primary:false)
        modeSelector.accessibilityLabel=p.mode == .recordedPreview ? "Select ZXC Sport offline practice":"Select recorded preview"
        renderSelector(p)
        switch p.status {
        case .unavailable,.cleanupBlocked:
            issue.text=preparationNote ?? p.message;issue.isHidden=false
        default:issue.text=nil;issue.isHidden=true
        }
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        if originalChrome != nil {
            let obsolete:[UIView]=[heading,badge,metrics,actions,modeSelector,diagnosticsButton,homeModes,copyModeLog]
            obsolete.forEach{$0.isHidden=true}
            refreshOriginalChrome()
        }
        #endif
        if prior?.status != p.status { checkpointDiagnostics(force:true) }
        view.setNeedsLayout()
    }

    #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
    private func refreshOriginalChrome(){
        guard let originalChrome else{return}
        let p=coordinator.presentation,run=p.status == .practiceRunning || p.status == .recordedPlaying
        let speed=lastKmh >= 0 ? Double(lastKmh)/3.6:nil
        var time=lastDecisecond>=0 ? String(format:"%d:%02d.%d",lastDecisecond/600,lastDecisecond/10%60,lastDecisecond%10):nil
        var rideTitle=route.text ?? p.title
        var localStatus=run ? "":p.message
        #if HIGHWAY_NATIVE_PRACTICE_PB
        if let current=slot,let score=current.localPB?.presentation {
            if let stored=current.pbStatus{localStatus=stored}
            else if run && score.phase == .running {localStatus="Drift \(score.score) pts"}
        }
        #endif
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        if let current=slot,let trial=current.binding?.trial {
            rideTitle=trial.objective.source.label+" · "+practiceRoute.title
            time=NativeDownhillTrialResult.format(trial.ticks+(trial.objective == .attack ? trial.hits*240:0))
            #if HIGHWAY_NATIVE_ATTACK_GHOST
            if trial.objective == .attack && !run && trial.result==nil,let ghostStatus=current.ghostStatus{localStatus=ghostStatus}
            #endif
            if let status=current.trialStatus{localStatus=status}
            else if !run && trial.result==nil {
                #if HIGHWAY_NATIVE_ATTACK_GHOST
                if !trial.valid {localStatus="Invalid run · Restart to record"}
                else if trial.objective == .attack {localStatus=current.ghostStatus ?? p.message}
                else {localStatus=p.message}
                #else
                localStatus=p.message
                #endif
            }
            else if trial.objective == .attack {localStatus="Hits \(trial.hits) · penalty +\(trial.hits*2)s"+(trial.valid ? "":" · invalid")}
            else{localStatus="Drift \(trial.score) pts · chain \(trial.chain) ×\(trial.multiplier)"+(trial.valid ? "":" · invalid")}
        }
        #endif
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if let current=slot,let academy=current.academyBinding {
            let state=academy.snapshot,l=state.lesson
            rideTitle="Academy \(l.index+1)/8 · "+SoloAcademy.lessons[l.index][0]
            time=SoloAcademy.lessons[l.index][1]
            let progress=Int((min(1,max(0,l.progress))*100).rounded())
            localStatus=current.academyStatus ?? "\(state.cue) · \(progress)%"
            if state.phase == .paused && (current.academyVisual?.generation != state.generation || current.academyVisual?.tick != state.player.history.ticks){localStatus="Preparing real scene · "+state.cue}
            if state.terminal == .physicalRefusal{localStatus="Physics stopped · Retry"}
        }
        #endif
        #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
        originalChrome.apply(.init(title:rideTitle,detail:time,speed:speed,reverse:lastBacking,running:run,status:localStatus,canMap:false,canRecover:false))
        #else
        originalChrome.setBanner(title:rideTitle,detail:time)
        originalChrome.update(speed:speed,reverse:lastBacking,running:run,status:localStatus,canMap:false,canRecover:false)
        #endif
        if let current=slot,let state=current.binding?.snapshot{current.controls?.presentNitro(tank:state.ride.ground.assists.tank)}
        var retryReady=restart.isEnabled
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        if slot?.trialChecking==true{retryReady=false}
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if slot?.ghostChecking==true{retryReady=false}
        #endif
        #endif
        originalPause?.update(canResume:playPause.isEnabled,canRestart:retryReady,resumeTitle:p.playPauseTitle ?? "Resume",
            status:slot?.binding != nil && practiceObjective == .practice ? p.message:localStatus,recording:practiceDiagnostics != nil)
    }
    private func openOriginalPause(){
        guard !closing,presentedViewController==nil,originalPause==nil else{return}
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        // Do not cover the not-yet-certified initial touch geometry with
        // a pause overlay before its first real frozen request can be made.
        if let current=slot,coordinator.isReady(current.generation),let academy=current.academyBinding,!academy.hasCertifiedLayout{return}
        #endif
        synchronizeLifecycle()
        switch coordinator.presentation.status {
        case .practiceRunning,.practiceResuming,.recordedPlaying,.recordedWaiting:
            apply(coordinator.userPause());if let current=slot {requestFrozenFrame(current)}
        default:break
        }
        switch coordinator.presentation.status {
        case .practiceRunning,.practiceResuming,.recordedPlaying,.recordedWaiting:return
        default:break
        }
        originalChrome?.setAccessibilityHidden(true);slot?.controls?.accessibilityElementsHidden=true
        #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
        let applied:NativeRideAppliedPresentation? = slot?.binding == nil ? nil : .init(preferences:appliedRidePreferences,camera:.downhill(visibleOriginalCamera ?? .chase),gasLock:true)
        #else
        let applied:NativeRideAppliedPresentation?=nil
        #endif
        #if HIGHWAY_NATIVE_PRACTICE_PB
        let recordAction:(()->Void)? = slot?.binding == nil || practiceObjective != .practice ? nil : {[weak self] in self?.openLocalRecords()}
        #else
        let recordAction:(()->Void)?=nil
        #endif
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        if let current=slot,let academy=current.academyBinding,academy.snapshot.phase == .terminal {
            let state=academy.snapshot,lesson=state.lesson,complete=state.terminal == .completed
            originalPause=NativeOriginalStagePause(in:view,settings:nil,interfaceScale:drivingHUDScale.percent,
                liveThumb:drivingHUDScale.thumbPreferences,liveCamera:nil,exitTitle:"Lessons",resume:{},exit:{[weak self] in self?.closeOriginalPause();self?.returnToUnifiedModes()},
                restart:{[weak self] in guard let self,self.restart.isEnabled else{return};self.closeOriginalPause();self.view.setNeedsLayout();self.view.layoutIfNeeded();self.restartMode()},
                resultTitle:complete ? "Lesson clear":state.terminal == .physicalRefusal ? "Physics stopped":state.cue,restartTitle:"Retry",hideResume:true,
                nextTitle:complete ? (lesson.index==7 ? "Finish":"Next"):nil,next:complete ? {[weak self,weak current,weak academy] in
                    guard let self,let current,let academy,self.slot===current,current.academyBinding===academy,
                          academy.snapshot.generation==state.generation,academy.snapshot.terminal == .completed else{return}
                    self.closeOriginalPause();self.view.setNeedsLayout();self.view.layoutIfNeeded()
                    if lesson.index==7{self.returnToUnifiedModes();return}
                    guard self.revalidateActualPracticeFocus()else{return}
                    self.apply(self.coordinator.userNextAcademyLesson())
                }:nil)
            refreshOriginalChrome();return
        }
        #endif
        originalPause=NativeOriginalStagePause(in:view,settings:nil,interfaceScale:drivingHUDScale.percent,liveThumb:drivingHUDScale.thumbPreferences,liveCamera:visibleOriginalCamera,exitTitle:"Exit run",resume:{[weak self] in
            guard let self,!self.closing,self.playPause.isEnabled else{return}
            self.closeOriginalPause();self.view.setNeedsLayout();self.view.layoutIfNeeded();self.togglePlayback()
        },exit:{[weak self] in self?.closeOriginalPause();self?.returnToUnifiedModes()},restart:{[weak self] in
            guard let self,self.restart.isEnabled else{return}
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            guard self.slot?.trialChecking != true else{return}
            #if HIGHWAY_NATIVE_ATTACK_GHOST
            guard self.slot?.ghostChecking != true else{return}
            #endif
            #endif
            self.closeOriginalPause();self.view.setNeedsLayout();self.view.layoutIfNeeded();self.restartMode()
        },record:{[weak self] in
            guard let self,!self.closing else{return}
            if self.practiceDiagnostics != nil{self.finishDiagnostics()}else{self.beginDiagnostics()}
            self.refreshOriginalChrome()
        },copy:{[weak self] in self?.copyUnifiedPracticeLog();self?.refreshOriginalChrome()},appliedRide:applied,localRecords:recordAction)
        refreshOriginalChrome()
    }
    private func closeOriginalPause(){
        #if HIGHWAY_NATIVE_PRACTICE_PB
        closeLocalRecords()
        #endif
        originalPause?.remove();originalPause=nil
        originalChrome?.setAccessibilityHidden(false);slot?.controls?.accessibilityElementsHidden=false
    }
    #endif
    @objc private func toggleMode() {
        guard practiceRoute == .canyon,selectorSafe,modeSelector.isEnabled else { return }
        apply(coordinator.select(coordinator.currentMode == .recordedPreview ? .zxcSportPractice:.recordedPreview))
    }
    @objc private func togglePlayback() {
        synchronizeLifecycle()
        switch coordinator.presentation.status {
        case .recordedPlaying,.recordedWaiting,.practiceRunning:
            apply(coordinator.userPause());if let current=slot { requestFrozenFrame(current) }
        case .recordedPaused:
            apply(coordinator.userResume())
        case .practicePaused,.practiceInterrupted:
            guard revalidateActualPracticeFocus() else { return }
            #if HIGHWAY_NATIVE_ATTACK_GHOST
            prepareAttackGhostIfEligible()
            guard slot?.ghostChecking != true else{lastPresentation=nil;refreshChrome();return}
            #endif
            apply(coordinator.userResume())
        default:break
        }
    }
    @objc private func restartMode() {
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        guard slot?.trialChecking != true else{return}
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        guard slot?.ghostChecking != true else{return}
        #endif
        #endif
        let p=coordinator.presentation
        if p.canRetryCleanup { apply(coordinator.retryCleanup());return }
        if p.canRetryPreparation { apply(coordinator.retryPreparation());return }
        guard p.canRestart else { return }
        if coordinator.currentMode.isLive {
            guard revalidateActualPracticeFocus() else { return }
        }
        apply(coordinator.userRestart())
    }
    private func revalidateActualPracticeFocus()->Bool {
        // Genuine control activation on the actual visible window; verify
        // fresh OS lifecycle and full certified HUD before restoring only
        // eligibility. The following explicit user action is separate.
        synchronizeLifecycle()
        guard let current=slot,coordinator.isReady(current.generation),current.hasBinding,actualLifecycle.practiceFocused else { return false }
        view.layoutIfNeeded();measurePracticeLayout(force:true)
        let actual=actualLifecycle
        guard coordinator.isReady(current.generation),current.layoutCertified,actual.practiceFocused else { return false }
        lifecycle=actual
        apply(coordinator.updateLifecycle(actual))
        apply(coordinator.revalidatePracticeFocus(current.generation,actual:actual))
        return coordinator.isReady(current.generation) && current.layoutCertified
    }

    #if targetEnvironment(simulator) && HIGHWAY_NATIVE_ACADEMY_UI_WITNESS && HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    /// Read-only actual selected application Stage evidence. No contact or
    /// command injection, no way to forge a drawable, tick or lease.
    struct AcademyUIKitReadout {
        let state:NativeAcademyFrameState,visual:NativeAcademyActualVisual?
        let layoutCertified,scheduled,hasInputLease,stageReady:Bool
        let actualMetalViews,actualInputSurfaces:Int
    }
    func academyUIKitReadout()->AcademyUIKitReadout? {
        guard let current=slot,let academy=current.academyBinding,isViewLoaded else{return nil}
        return .init(state:academy.snapshot,visual:current.academyVisual,layoutCertified:academy.hasCertifiedLayout,
                     scheduled:scheduledRun != nil,hasInputLease:academy.frameLease != nil,stageReady:coordinator.isReady(current.generation),
                     actualMetalViews:view.subviews.filter{$0 is MTKView}.count,actualInputSurfaces:view.subviews.filter{$0 is NativeArrowTouchSurface}.count)
    }
    #endif
    private func updateHeadingWidth() {
        headingWidth?.constant=ceil(max(route.intrinsicContentSize.width,vehicle.intrinsicContentSize.width))+drivingHUDScale.size(22)
        view.setNeedsLayout()
    }
    private func updateChromeInsets() {
        guard isViewLoaded else { return }
        let local=view.safeAreaInsets,window=view.window?.safeAreaInsets ?? .zero
        let inset=UIEdgeInsets(top:max(local.top,window.top)+8,left:max(local.left,window.left)+12,
            bottom:max(local.bottom,window.bottom)+8,right:max(local.right,window.right)+12)
        if view.layoutMargins != inset { view.layoutMargins=inset }
    }
    private func updateTelemetry(seconds:Double,speed:Double,backing:Bool=false) {
        guard seconds.isFinite,(0...86400).contains(seconds),speed.isFinite,abs(speed)<1000 else { return }
        let ds=Int(seconds*10),kmh=Int((abs(speed)*3.6).rounded())
        guard ds != lastDecisecond || kmh != lastKmh || backing != lastBacking else { return }
        lastDecisecond=ds;lastKmh=kmh;lastBacking=backing
        telemetry.text=String(format:"%d:%02d.%d   ·   ",ds/600,ds/10%60,ds%10) + (backing ? "R " : "") + "\(kmh) km/h"
        #if HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
        refreshOriginalChrome()
        #endif
    }
    private func configure(_ button:UIButton,title:String,primary:Bool) {
        var c=UIButton.Configuration.filled()
        c.title=title;c.baseBackgroundColor=primary ? accent:panelColor
        c.baseForegroundColor=primary ? UIColor(red:0.07,green:0.075,blue:0.13,alpha:1):ink
        c.cornerStyle = .medium
        c.contentInsets=NSDirectionalEdgeInsets(top:drivingHUDScale.size(6),leading:drivingHUDScale.size(14),bottom:drivingHUDScale.size(6),trailing:drivingHUDScale.size(14))
        if drivingHUDScale.percent != 100 {
            let font=UIFont.systemFont(ofSize:drivingHUDScale.size(15),weight:.semibold)
            c.titleTextAttributesTransformer=UIConfigurationTextAttributesTransformer { incoming in
                var attributes=incoming;attributes.font=font;return attributes
            }
        }
        button.configuration=c
    }
    private func label(_ item:UILabel,id:String,size:CGFloat,weight:UIFont.Weight,color:UIColor) {
        item.accessibilityIdentifier=id;item.font = .systemFont(ofSize:drivingHUDScale.size(size),weight:weight)
        item.textColor=color;item.lineBreakMode = .byTruncatingTail
        item.setContentCompressionResistancePriority(.defaultLow,for:.horizontal)
    }
    private func plate(_ items:[UIView])->UIStackView {
        let stack=UIStackView(arrangedSubviews:items);stack.axis = .vertical;stack.spacing=drivingHUDScale.size(2)
        stack.isLayoutMarginsRelativeArrangement=true
        stack.directionalLayoutMargins=NSDirectionalEdgeInsets(top:drivingHUDScale.size(6),leading:drivingHUDScale.size(11),bottom:drivingHUDScale.size(6),trailing:drivingHUDScale.size(11))
        stack.backgroundColor=panelColor;stack.layer.cornerRadius=9;stack.translatesAutoresizingMaskIntoConstraints=false
        view.addSubview(stack);return stack
    }
    private func installChrome() {
        label(route,id:"native.route",size:16,weight:.semibold,color:ink)
        label(vehicle,id:"native.vehicle",size:12,weight:.medium,color:accent)
        label(mode,id:"native.mode",size:12,weight:.medium,color:accent)
        label(telemetry,id:"native.telemetry",size:14,weight:.medium,color:ink)
        telemetry.font = .monospacedDigitSystemFont(ofSize:drivingHUDScale.size(14),weight:.medium)
        mode.text="Native iOS preview";route.text="Highway Afterglow";vehicle.text="Downhill";telemetry.text="0:00.0   ·   0 km/h"
        label(versionLabel,id:"native.buildVersion",size:10,weight:.medium,color:ink)
        versionLabel.text=unifiedBuild?.label ?? "Build identity unavailable"
        versionLabel.adjustsFontSizeToFitWidth=true;versionLabel.minimumScaleFactor=0.72
        heading=plate([route,vehicle]);badge=plate([mode,versionLabel]);metrics=plate([telemetry])
        route.setContentCompressionResistancePriority(.defaultHigh,for:.horizontal)
        vehicle.setContentCompressionResistancePriority(.defaultHigh,for:.horizontal)
        for item in [route,vehicle,mode,telemetry] { item.adjustsFontSizeToFitWidth=true;item.minimumScaleFactor=0.8 }
        mode.numberOfLines=1
        let minTitle=heading.widthAnchor.constraint(greaterThanOrEqualToConstant:0);minTitle.priority=UILayoutPriority(999);minTitle.isActive=true;headingWidth=minTitle
        updateHeadingWidth()
        actions=UIStackView(arrangedSubviews:[restart,playPause]);actions.axis = .horizontal;actions.spacing=drivingHUDScale.size(8);actions.translatesAutoresizingMaskIntoConstraints=false
        view.addSubview(actions)
        modeSelector.translatesAutoresizingMaskIntoConstraints=false;view.addSubview(modeSelector)
        modeSelector.accessibilityIdentifier="native.modeSelector";modeSelector.isHidden=true;modeSelector.isEnabled=false
        modeSelector.addTarget(self,action:#selector(toggleMode),for:.touchUpInside)
        diagnosticsButton.translatesAutoresizingMaskIntoConstraints=false;view.addSubview(diagnosticsButton)
        configure(diagnosticsButton,title:"Logs",primary:false)
        diagnosticsButton.accessibilityIdentifier="native.diagnostics"
        diagnosticsButton.accessibilityLabel="Diagnostics and logs"
        diagnosticsButton.accessibilityValue="Diagnostics off"
        diagnosticsButton.isHidden=true;diagnosticsButton.isEnabled=false
        diagnosticsButton.addTarget(self,action:#selector(showDiagnostics),for:.touchUpInside)
        for (item,title,id,action) in [(homeModes,"Modes","native.edition.return",#selector(returnToUnifiedModes)),(copyModeLog,"Copy log","native.edition.copyLog",#selector(copyUnifiedPracticeLog))] {
            item.translatesAutoresizingMaskIntoConstraints=false;view.addSubview(item);configure(item,title:title,primary:false)
            item.accessibilityIdentifier=id;item.isHidden=true;item.isEnabled=false;item.addTarget(self,action:action,for:.touchUpInside)
        }
        let margins=view.layoutMarginsGuide
        NSLayoutConstraint.activate([
            heading.leadingAnchor.constraint(equalTo:margins.leadingAnchor),heading.topAnchor.constraint(equalTo:margins.topAnchor),
            heading.trailingAnchor.constraint(lessThanOrEqualTo:badge.leadingAnchor,constant:-8),
            badge.trailingAnchor.constraint(equalTo:margins.trailingAnchor),badge.topAnchor.constraint(equalTo:margins.topAnchor),
            badge.widthAnchor.constraint(equalToConstant:drivingHUDScale.target(220)),badge.heightAnchor.constraint(equalToConstant:drivingHUDScale.target(44)),
            modeSelector.trailingAnchor.constraint(equalTo:margins.trailingAnchor),modeSelector.topAnchor.constraint(equalTo:badge.bottomAnchor,constant:6),
            modeSelector.widthAnchor.constraint(equalToConstant:drivingHUDScale.target(106)),modeSelector.heightAnchor.constraint(equalToConstant:drivingHUDScale.target(44)),
            diagnosticsButton.trailingAnchor.constraint(equalTo:modeSelector.leadingAnchor,constant:-8),
            diagnosticsButton.topAnchor.constraint(equalTo:modeSelector.topAnchor),
            diagnosticsButton.widthAnchor.constraint(equalToConstant:drivingHUDScale.target(92)),diagnosticsButton.heightAnchor.constraint(equalToConstant:drivingHUDScale.target(44)),
            homeModes.trailingAnchor.constraint(equalTo:diagnosticsButton.leadingAnchor,constant:-8),homeModes.topAnchor.constraint(equalTo:diagnosticsButton.topAnchor),
            homeModes.widthAnchor.constraint(equalToConstant:drivingHUDScale.target(72)),homeModes.heightAnchor.constraint(equalToConstant:drivingHUDScale.target(44)),
            copyModeLog.trailingAnchor.constraint(equalTo:homeModes.leadingAnchor,constant:-8),copyModeLog.topAnchor.constraint(equalTo:homeModes.topAnchor),
            copyModeLog.widthAnchor.constraint(equalToConstant:drivingHUDScale.target(84)),copyModeLog.heightAnchor.constraint(equalToConstant:drivingHUDScale.target(44)),
            metrics.leadingAnchor.constraint(equalTo:margins.leadingAnchor),metrics.bottomAnchor.constraint(equalTo:margins.bottomAnchor),
            metrics.trailingAnchor.constraint(lessThanOrEqualTo:actions.leadingAnchor,constant:-8),
            actions.trailingAnchor.constraint(equalTo:margins.trailingAnchor),actions.bottomAnchor.constraint(equalTo:margins.bottomAnchor)
        ])
        // Stable full telemetry/action envelopes: a changing number or
        // Pause/Resume label cannot relocate touch pedals mid-ride.
        let envelope=ceil(("1440:00.0   ·   3600 km/h" as NSString).size(withAttributes:[.font:telemetry.font!]).width)+drivingHUDScale.size(22)
        let metricWidth=metrics.widthAnchor.constraint(equalToConstant:envelope);metricWidth.priority=UILayoutPriority(999);metricWidth.isActive=true
        for button in [restart,playPause] {
            button.heightAnchor.constraint(equalToConstant:drivingHUDScale.target(44)).isActive=true
            button.widthAnchor.constraint(equalToConstant:drivingHUDScale.target(96)).isActive=true
        }
        playPause.accessibilityIdentifier="native.playPause";restart.accessibilityIdentifier="native.restart"
        playPause.addTarget(self,action:#selector(togglePlayback),for:.touchUpInside)
        restart.addTarget(self,action:#selector(restartMode),for:.touchUpInside)
        label(issue,id:"native.error",size:15,weight:.medium,color:ink)
        issue.numberOfLines=0;issue.textAlignment = .center;issue.isHidden=true;issue.translatesAutoresizingMaskIntoConstraints=false
        view.addSubview(issue)
        NSLayoutConstraint.activate([issue.centerYAnchor.constraint(equalTo:margins.centerYAnchor),
            issue.leadingAnchor.constraint(equalTo:margins.leadingAnchor,constant:12),issue.trailingAnchor.constraint(equalTo:margins.trailingAnchor,constant:-12)])
    }
}
#else
private final class StageController: UIViewController {
    private var gate = PlaybackGate()
    private var drawing = false
    private var renderer: NativeRenderer?
    private var surface: MTKView?
    private let sample = TelemetrySlot()
    private var hudTimer: Timer?
    private let route = UILabel(), vehicle = UILabel(), telemetry = UILabel(), mode = UILabel()
    private let issue = UILabel()
    private var headingWidth: NSLayoutConstraint?
    private var hudLayoutWitness = false
    private let layoutLog = Logger(subsystem: "io.github.triple6xseven.highway.nativeprototype", category: "layout")
    private let playPause = UIButton(type: .system), restart = UIButton(type: .system)
    private var lastDecisecond = -1, lastKmh = -1
    private var preparedTitle = "Recorded run"
    private let panelColor = UIColor(red: 0.075, green: 0.055, blue: 0.14, alpha: 0.87)
    private let ink = UIColor(red: 0.98, green: 0.95, blue: 0.99, alpha: 1)
    private let accent = UIColor(red: 0.51, green: 0.97, blue: 0.92, alpha: 1)

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.06, green: 0.035, blue: 0.12, alpha: 1)
        view.insetsLayoutMarginsFromSafeArea = false
        installChrome()
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(resign), name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(activate), name: UIApplication.didBecomeActiveNotification, object: nil)
        gate.processActive = UIApplication.shared.applicationState == .active
        prepare()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        gate.visible = true
        gate.processActive = UIApplication.shared.applicationState == .active
        updateChromeInsets()
        reconcile()
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        gate.visible = false
        reconcile()
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        updateChromeInsets()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        updateChromeInsets()
        witnessLandscapeHUD()
    }

    // The title plate is not allowed to shrink to the shorter vehicle label
    // when UIKit resolves two competing horizontal content-size priorities.
    // Use measured intrinsic widths, not a hard-coded phone model size.
    private func updateHeadingWidth() {
        headingWidth?.constant = ceil(max(route.intrinsicContentSize.width,
                                         vehicle.intrinsicContentSize.width)) + 22
        view.setNeedsLayout()
    }

    // This receipt uses actual laid-out native controls. It is not a
    // simulator screenshot assumption and is emitted at most once.
    private func witnessLandscapeHUD() {
        guard gate.prepared, !hudLayoutWitness, view.bounds.width > view.bounds.height,
              route.bounds.width + 0.5 >= route.intrinsicContentSize.width,
              vehicle.bounds.width + 0.5 >= vehicle.intrinsicContentSize.width,
              !playPause.isHidden, !restart.isHidden else { return }
        let safe = view.layoutMarginsGuide.layoutFrame.insetBy(dx: -1, dy: -1)
        let controls: [UIView] = [route, vehicle, mode, telemetry, restart, playPause]
        let boxes = controls.map { $0.convert($0.bounds, to: view) }
        guard boxes.allSatisfy({ safe.contains($0) }),
              boxes[4].width >= 43.5, boxes[4].height >= 43.5,
              boxes[5].width >= 43.5, boxes[5].height >= 43.5,
              !boxes[4].intersects(boxes[5]), !boxes[0].intersects(boxes[2]),
              !boxes[3].intersects(boxes[4]) && !boxes[3].intersects(boxes[5]) else { return }
        hudLayoutWitness = true
        layoutLog.notice("NATIVE_HUD_LAYOUT_READY full_route=1 full_vehicle=1 touch_targets=44")
    }

    // The Metal surface fills the window. SwiftUI can present its UIKit child
    // with zero safe insets when ignoring safe areas, so use the attached
    // window too. Insets are not accumulated when layout/orientation changes.
    private func updateChromeInsets() {
        guard isViewLoaded else { return }
        let local = view.safeAreaInsets, window = view.window?.safeAreaInsets ?? .zero
        let next = UIEdgeInsets(top: max(local.top, window.top) + 8,
                                left: max(local.left, window.left) + 12,
                                bottom: max(local.bottom, window.bottom) + 8,
                                right: max(local.right, window.right) + 12)
        if view.layoutMargins != next { view.layoutMargins = next }
    }

    func setSceneActive(_ active: Bool) {
        gate.sceneActive = active
        reconcile()
    }

    @objc private func resign() {
        gate.processActive = false
        reconcile()
    }

    @objc private func activate() {
        gate.processActive = true
        reconcile()
    }

    func close() {
        gate.close()
        reconcile()
        hudTimer?.invalidate()
        hudTimer = nil
        NotificationCenter.default.removeObserver(self)
        renderer?.onTelemetry = nil
        surface?.isPaused = true
        surface?.delegate = nil
        renderer = nil
        surface = nil
    }

    private func reconcile() {
        let next = gate.canDraw
        guard next != drawing else { return }
        drawing = next
        renderer?.setActive(next)
        hudTimer?.invalidate()
        hudTimer = nil
        if next {
            let timer = Timer(timeInterval: 0.25, target: self, selector: #selector(refreshHUD), userInfo: nil, repeats: true)
            timer.tolerance = 0.05
            RunLoop.main.add(timer, forMode: .common)
            hudTimer = timer
        }
        refreshHUD()
    }

    private func prepare() {
        guard !gate.closed, renderer == nil else { return }
        guard let device = MTLCreateSystemDefaultDevice() else {
            showFailure("Metal is unavailable on this device. The native preview cannot render.")
            return
        }
        do {
            let asset = try SliceAsset.load()
            let metal = MTKView(frame: .zero, device: device)
            metal.isPaused = true
            metal.translatesAutoresizingMaskIntoConstraints = false
            metal.isAccessibilityElement = false
            metal.isUserInteractionEnabled = false
            view.insertSubview(metal, at: 0)
            NSLayoutConstraint.activate([
                metal.leadingAnchor.constraint(equalTo: view.leadingAnchor),
                metal.trailingAnchor.constraint(equalTo: view.trailingAnchor),
                metal.topAnchor.constraint(equalTo: view.topAnchor),
                metal.bottomAnchor.constraint(equalTo: view.bottomAnchor)
            ])
            let engine: NativeRenderer
            do {
                engine = try NativeRenderer(view: metal, asset: asset)
            } catch {
                metal.isPaused = true
                metal.delegate = nil
                metal.removeFromSuperview()
                throw error
            }
            surface = metal
            renderer = engine // MTKView's delegate is weak.
            let inbox = sample
            engine.onTelemetry = { seconds, speed in inbox.submit(seconds, speed) }
            route.text = asset.route.name
            vehicle.text = asset.vehicle.name
            updateHeadingWidth()
            preparedTitle = "Offline · recorded playback"
            mode.text = preparedTitle
            issue.isHidden = true
            gate.prepared = true
            engine.reset()
            updateButtons()
            refreshHUD()
            reconcile()
        } catch {
            showFailure("Could not start the bundled native scene. " + error.localizedDescription)
        }
    }

    private func showFailure(_ reason: String) {
        gate.prepared = false
        reconcile()
        mode.text = "Offline · unavailable"
        issue.text = reason
        issue.isHidden = false
        playPause.isHidden = true
        restart.isHidden = false
        configure(restart, title: "Retry", primary: true)
        restart.accessibilityLabel = "Retry native preview"
        telemetry.text = "No active run"
    }

    private func updateButtons() {
        playPause.isHidden = false
        configure(playPause, title: gate.wantsPlayback ? "Pause" : "Play", primary: true)
        playPause.accessibilityLabel = gate.wantsPlayback ? "Pause recorded run" : "Play recorded run"
        configure(restart, title: "Restart", primary: false)
        restart.accessibilityLabel = "Restart recorded run"
        mode.text = gate.wantsPlayback ? preparedTitle : "Offline · playback paused"
    }

    @objc private func togglePlayback() {
        guard gate.prepared, !gate.closed else { return }
        gate.wantsPlayback.toggle()
        updateButtons()
        reconcile()
    }

    @objc private func resetPlayback() {
        guard !gate.closed else { return }
        guard let renderer else { prepare(); return }
        renderer.reset()
        // Restart resets the timeline but preserves the user's pause choice.
        refreshHUD()
    }

    @objc private func refreshHUD() {
        guard let point = sample.read() else { return }
        let ds = Int(point.seconds * 10), kmh = Int((abs(point.speed) * 3.6).rounded())
        guard ds != lastDecisecond || kmh != lastKmh else { return }
        lastDecisecond = ds
        lastKmh = kmh
        telemetry.text = String(format: "%d:%02d.%d   ·   %d km/h", ds / 600, ds / 10 % 60, ds % 10, kmh)
    }

    private func configure(_ button: UIButton, title: String, primary: Bool) {
        var c = UIButton.Configuration.filled()
        c.title = title
        c.baseBackgroundColor = primary ? accent : panelColor
        c.baseForegroundColor = primary ? UIColor(red: 0.07, green: 0.075, blue: 0.13, alpha: 1) : ink
        c.cornerStyle = .medium
        c.contentInsets = NSDirectionalEdgeInsets(top: 6, leading: 14, bottom: 6, trailing: 14)
        button.configuration = c
    }

    private func label(_ item: UILabel, id: String, size: CGFloat, weight: UIFont.Weight, color: UIColor) {
        item.accessibilityIdentifier = id
        item.font = .systemFont(ofSize: size, weight: weight)
        item.textColor = color
        item.lineBreakMode = .byTruncatingTail
        item.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
    }

    private func plate(_ items: [UIView], axis: NSLayoutConstraint.Axis = .vertical) -> UIStackView {
        let stack = UIStackView(arrangedSubviews: items)
        stack.axis = axis
        stack.spacing = 2
        stack.isLayoutMarginsRelativeArrangement = true
        stack.directionalLayoutMargins = NSDirectionalEdgeInsets(top: 6, leading: 11, bottom: 6, trailing: 11)
        stack.backgroundColor = panelColor
        stack.layer.cornerRadius = 9
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        return stack
    }

    private func installChrome() {
        label(route, id: "native.route", size: 16, weight: .semibold, color: ink)
        label(vehicle, id: "native.vehicle", size: 12, weight: .medium, color: accent)
        label(mode, id: "native.mode", size: 12, weight: .medium, color: accent)
        label(telemetry, id: "native.telemetry", size: 14, weight: .medium, color: ink)
        telemetry.font = .monospacedDigitSystemFont(ofSize: 14, weight: .medium)
        mode.text = "Native iOS preview"
        route.text = "Highway Afterglow"
        vehicle.text = "Downhill"
        telemetry.text = "0:00.0   ·   0 km/h"
        let heading = plate([route, vehicle]), badge = plate([mode]), metrics = plate([telemetry])
        route.setContentCompressionResistancePriority(.defaultHigh, for: .horizontal)
        vehicle.setContentCompressionResistancePriority(.defaultHigh, for: .horizontal)
        route.adjustsFontSizeToFitWidth = true
        vehicle.adjustsFontSizeToFitWidth = true
        route.minimumScaleFactor = 0.8
        vehicle.minimumScaleFactor = 0.8
        let minTitle = heading.widthAnchor.constraint(greaterThanOrEqualToConstant: 0)
        minTitle.priority = UILayoutPriority(999)
        minTitle.isActive = true
        headingWidth = minTitle
        updateHeadingWidth()
        let actions = UIStackView(arrangedSubviews: [restart, playPause])
        actions.axis = .horizontal
        actions.spacing = 8
        actions.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(actions)
        let margins = view.layoutMarginsGuide
        NSLayoutConstraint.activate([
            heading.leadingAnchor.constraint(equalTo: margins.leadingAnchor),
            heading.topAnchor.constraint(equalTo: margins.topAnchor),
            heading.trailingAnchor.constraint(lessThanOrEqualTo: badge.leadingAnchor, constant: -8),
            badge.trailingAnchor.constraint(equalTo: margins.trailingAnchor),
            badge.topAnchor.constraint(equalTo: margins.topAnchor),
            metrics.leadingAnchor.constraint(equalTo: margins.leadingAnchor),
            metrics.bottomAnchor.constraint(equalTo: margins.bottomAnchor),
            metrics.trailingAnchor.constraint(lessThanOrEqualTo: actions.leadingAnchor, constant: -8),
            actions.trailingAnchor.constraint(equalTo: margins.trailingAnchor),
            actions.bottomAnchor.constraint(equalTo: margins.bottomAnchor)
        ])
        for button in [restart, playPause] {
            button.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
            button.widthAnchor.constraint(greaterThanOrEqualToConstant: 74).isActive = true
        }
        playPause.accessibilityIdentifier = "native.playPause"
        restart.accessibilityIdentifier = "native.restart"
        playPause.addTarget(self, action: #selector(togglePlayback), for: .touchUpInside)
        restart.addTarget(self, action: #selector(resetPlayback), for: .touchUpInside)
        label(issue, id: "native.error", size: 15, weight: .medium, color: ink)
        issue.numberOfLines = 0
        issue.textAlignment = .center
        issue.isHidden = true
        issue.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(issue)
        NSLayoutConstraint.activate([
            issue.centerYAnchor.constraint(equalTo: margins.centerYAnchor),
            issue.leadingAnchor.constraint(equalTo: margins.leadingAnchor, constant: 12),
            issue.trailingAnchor.constraint(equalTo: margins.trailingAnchor, constant: -12)
        ])
    }
}
#endif

#endif
