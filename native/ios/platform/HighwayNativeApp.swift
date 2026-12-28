import Foundation
import MetalKit
import os
import SwiftUI
import UIKit
#if HIGHWAY_RESTRICTED_PRACTICE
import QuartzCore
#endif

@main
struct HighwayNativeApp: App {
    var body: some Scene {
        WindowGroup {
            NativeStage()
                .ignoresSafeArea()
                .statusBarHidden(true)
        }
    }
}

private struct NativeStage: UIViewControllerRepresentable {
    @Environment(\.scenePhase) private var scenePhase

    func makeUIViewController(context: Context) -> StageController {
        StageController()
    }

    func updateUIViewController(_ controller: StageController, context: Context) {
        #if HIGHWAY_RESTRICTED_PRACTICE
        controller.setScenePhase(scenePhase)
        #else
        controller.setSceneActive(scenePhase == .active)
        #endif
    }

    static func dismantleUIViewController(_ controller: StageController, coordinator: ()) {
        controller.close()
    }
}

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
private final class StageController: UIViewController, UIDocumentPickerDelegate, UIAdaptivePresentationControllerDelegate {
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
        var binding: ZxcSportTouchBinding?
        var controls: NativeArrowTouchSurface?
        var replayDuration=0.0, replayInitialSpeed=0.0
        // Read-only actual fresh stock grid witness, not a second solver or
        // restored-state selector. Used to verify explicit running reset.
        var initialPracticeRide: GroundedRideSnapshot?, initialPracticePose: GroundedRidePose?
        var routeName="", vehicleName=""
        var mailbox: TelemetrySlot?
        var frozenRequest: UUID?
        var lastFrozen: FrozenStamp?
        var callbacksRetiredObserved=false, bindingRetiredObserved=false
        init(_ generation:NativeStageResource) { self.generation=generation }
    }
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

    private let coordinator=NativeStageModeCoordinator(practiceAdmission:.qualifiedRestrictedZxcSport)
    private var slot: ResourceSlot?
    private var lifecycle=NativeStageLifecycle()
    private var swiftUIPhase: ScenePhase = .inactive
    private var processForeground=false, processActive=false, visible=false
    private var sceneForeground: Bool?, sceneActiveOverride: Bool?
    private var closing=false
    private var scheduledRun: NativeStageRun?
    private var displayLink: CADisplayLink?, tickProxy: TickProxy?
    private var hudTimer: Timer?, hudProxy: HUDProxy?
    private var lastLayout: LayoutStamp?, lastLayoutCertified=false, measuring=false
    private var lastLock: LockDisplay?
    private var selectorSafe=false, lastPresentation: NativeStagePresentation?
    private var preparationNote: String?
    private var hudWitnessGeneration: NativeStageResource?, practiceWitnessGeneration: NativeStageResource?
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
    private var diagnosticExportID:UUID?
    private weak var diagnosticOriginatingAlert:UIAlertController?
    private var diagnosticFilesPicker:UIDocumentPickerViewController?
    private var diagnosticPresentationCompleted=false,diagnosticPickerObserved=false
    private var diagnosticFileReady:URL?
    private var diagnosticExportFailure:String?
    private var diagnosticFilesOutcomeCount=0
    private let diagnosticExportLog=Logger(subsystem:"io.github.triple6xseven.highway.nativeprototype",category:"diagnostic-export")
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
        measureChrome()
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
        apply(coordinator.updateLifecycle(actual))
        if !actual.practiceFocused { checkpointDiagnostics(force:true) }
        if actual.practiceFocused { view.setNeedsLayout() }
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
        finishDiagnostics()
        closing=true;visible=false
        invalidateDiagnosticExport()
        NotificationCenter.default.removeObserver(self)
        apply(coordinator.close())
        // Defensive only: no scheduling remains while old allocation permit
        // is held. The async resource drain retains its slot, not controller.
        if let slot { stopScheduler(slot) }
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
                guard let current=slot,current.generation==generation,coordinator.isReady(generation),let binding=current.binding else { continue }
                // A frozen one-shot GPU request has no active stage run;
                // actual lifecycle loss must stop it too, not only CPU ticks.
                if !focused { stopScheduler(current);current.lastFrozen=nil }
                if foreground { binding.foregrounded() } else { binding.backgrounded() }
                if focused { binding.focusGained() } else { binding.focusLost() }
                binding.refreshPresentation()
            case .pausePractice(let generation):
                guard let current=slot,current.generation==generation,coordinator.isReady(generation),let binding=current.binding else { continue }
                stopScheduler(current);binding.pause();binding.refreshPresentation()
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
        do {
            let metal=MTKView(frame:.zero,device:device)
            metal.isPaused=true;metal.isUserInteractionEnabled=false;metal.isAccessibilityElement=false
            candidate.metal=metal
            view.insertSubview(metal,at:0);pinToStage(metal)
            candidate.routeName=asset.route.name;candidate.vehicleName=asset.vehicle.name
            candidate.replayDuration=asset.frames.last?.t ?? 0;candidate.replayInitialSpeed=asset.frames.first?.speed ?? 0
            if generation.mode == .zxcSportPractice {
                let binding=try ZxcSportTouchBinding(allowsPracticeBacking:true,allowsPracticeFlight:true,
                                                     foregroundGapPolicy:.discardForegroundInterval);candidate.binding=binding
                attachDiagnosticInput(binding)
                guard asset.vehicle.id==binding.vehicleID,asset.vehicle.name==binding.vehicleName else { throw StageSetupFailure.wrongPracticeAsset }
                let controls=NativeArrowTouchSurface(frame:.zero);candidate.controls=controls
                view.insertSubview(controls,aboveSubview:metal);pinToStage(controls)
                guard binding.attach(controls,to:view) else { throw StageSetupFailure.bindingUnavailable }
                candidate.renderer=try NativeRenderer(view:metal,asset:asset,mode:.restrictedLive(binding))
                guard binding.snapshot.phase == .paused,binding.frameLease==nil,metal.isPaused else { throw StageSetupFailure.liveOwnerNotPaused }
                candidate.vehicleName="\(binding.vehicleName) · Sport"
                let initial=binding.snapshot
                candidate.initialPracticeRide=initial.ride;candidate.initialPracticePose=initial.pose
                updateTelemetry(seconds:initial.pose.t,speed:initial.pose.speed,backing:initial.ride.history.reverseSpeed > 0)
            } else {
                candidate.renderer=try NativeRenderer(view:metal,asset:asset)
                guard metal.isPaused,candidate.replayDuration>0 else { throw StageSetupFailure.rendererUnavailable }
                candidate.renderer?.reset()
                updateTelemetry(seconds:0,speed:candidate.replayInitialSpeed)
            }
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
        stopScheduler(current)
        current.renderer?.beginRetirement()
        current.renderer?.onTelemetry=nil;current.renderer?.onRestrictedLiveFailure=nil
        // beginRetirement detaches only its actual old delegate. Never clear
        // or pause a replacement delegate merely because an old receipt
        // arrives; a non-nil unexpected delegate blocks our drain proof.
        if current.metal?.delegate==nil { current.metal?.isPaused=true }
        current.binding?.leave()
        current.controls?.detach();current.controls?.removeFromSuperview()
        let controlsRemoved=current.controls?.superview==nil
        current.controls=nil
        if current.metal?.delegate==nil { current.metal?.removeFromSuperview() }
        current.callbacksRetiredObserved=scheduledRun==nil && displayLink==nil && tickProxy==nil && hudTimer==nil &&
            hudProxy==nil && current.mailbox==nil && current.frozenRequest==nil && (current.renderer?.onTelemetry==nil) &&
            (current.renderer?.onRestrictedLiveFailure==nil) && current.metal?.delegate==nil
        current.bindingRetiredObserved=controlsRemoved && (current.binding.map{ $0.snapshot.phase == .inactive && $0.frameLease==nil } ?? true)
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
        let binding=current.bindingRetiredObserved && current.controls==nil &&
            (current.binding.map{ $0.snapshot.phase == .inactive && $0.frameLease==nil } ?? true)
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
            (!hadRenderer && current.metal==nil && current.binding==nil && current.controls==nil)
        let mayRelease=current.prepareSettled && callbacks && binding && submitted && releasedByRenderer &&
            permitVerified && current.metal?.superview==nil
        var ownedReleased=false
        if mayRelease {
            current.renderer=nil;current.binding=nil;current.metal=nil;current.controls=nil;current.mailbox=nil
            current.initialPracticeRide=nil;current.initialPracticePose=nil;current.lastFrozen=nil
            ownedReleased=current.renderer==nil && current.binding==nil && current.metal==nil && current.controls==nil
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
        apply(coordinator.retired(ticket,result:.drained(evidence)))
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
            guard current.binding?.frameLease != nil else {
                // Actual binding eligibility disappeared before effect
                // execution. Report the owner, never start phantom physics.
                if let binding=current.binding { apply(coordinator.practiceFrameObserved(run,observation(binding))) }
                else { apply(coordinator.frameResourceFailed(run,reason:.ownerLost)) }
                return
            }
            let generation=current.generation
            renderer.onRestrictedLiveFailure={ [weak self] _ in self?.rendererFailed(generation,run:run,frozen:nil) }
            let proxy=TickProxy(owner:self,run:run)
            let link=CADisplayLink(target:proxy,selector:#selector(TickProxy.tick(_:)))
            tickProxy=proxy;displayLink=link;link.add(to:.main,forMode:.common)
            current.binding?.refreshPresentation()
        }
        renderer.setActive(true);hudTick(run)
        if current.generation.mode == .zxcSportPractice {
            practiceDiagnostics?.active(true,at:CACurrentMediaTime())
        }
    }
    private func stopScheduler(_ current:ResourceSlot) {
        guard slot === current else { return }
        practiceDiagnostics?.active(false,at:CACurrentMediaTime())
        checkpointDiagnostics(force:true)
        displayLink?.invalidate();displayLink=nil;tickProxy=nil
        hudTimer?.invalidate();hudTimer=nil;hudProxy=nil;scheduledRun=nil
        current.mailbox=nil;current.frozenRequest=nil
        current.renderer?.onTelemetry=nil;current.renderer?.onRestrictedLiveFailure=nil
        current.renderer?.setActive(false)
        lastLock=nil
    }
    private func practiceTick(_ link:CADisplayLink,run:NativeStageRun) {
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
        let frame=binding.frame(at:link.timestamp,lease:lease)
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
    }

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
        guard let binding=current.binding else {
            diagnosticEvent(.resumeRefused)
            let missing=NativeStagePracticeObservation(phase:.inactive,layoutCertified:false,hasFrameLease:false)
            apply(coordinator.practiceResumed(op,result:NativeStagePracticeResumeResult(resumed:false,observation:missing)));return
        }
        let success=binding.resume()
        diagnosticEvent(success ? .resumeAccepted:.resumeRefused)
        let actual=observation(binding)
        apply(coordinator.practiceResumed(op,result:NativeStagePracticeResumeResult(resumed:success,observation:actual)))
        binding.refreshPresentation()
    }
    private func resetPractice(_ op:NativeStageOperation,preserveRunning:Bool) {
        guard coordinator.permitsOperation(op),let current=slot,current.generation==op.resource else { return }
        guard let binding=current.binding else {
            diagnosticEvent(.restartRefused)
            let missing=NativeStagePracticeObservation(phase:.inactive,layoutCertified:false,hasFrameLease:false)
            apply(coordinator.practiceReset(op,result:NativeStagePracticeResetResult(resetSucceeded:false,atFreshGrid:false,freshDrivingLease:false,observation:missing)));return
        }
        let oldLease=binding.frameLease
        var success=false
        do { try binding.reset();success=true } catch { success=false }
        var state=binding.snapshot
        let freshGrid=success && current.initialPracticeRide==state.ride && current.initialPracticePose==state.pose &&
            !state.ride.history.started && state.ride.history.ticks==0 && state.ride.history.time==0 && state.pose.t==0 && state.pose.speed==0 &&
            state.input.liveCount==0 && !state.input.gasLocked && !state.input.gasLockArming
        let newLease=binding.frameLease
        let freshLease=oldLease != nil && newLease != nil && oldLease != newLease
        let preserve=preserveRunning && freshGrid && freshLease && state.phase == .driving && binding.hasCertifiedLayout && actualLifecycle.practiceFocused
        diagnosticEvent(success && freshGrid ? .restartAccepted:.restartRefused)
        // A terminal/paused restart explicitly returns to a paused fresh
        // grid. A deliberate running reset keeps running only with actual
        // fresh grid+lease evidence; no extra pause when proof exists.
        if !preserve { binding.pause();state=binding.snapshot }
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
        if let run {
            guard scheduledRun==run,coordinator.accepts(run) else { return }
            diagnosticEvent(.liveRendererFailed);checkpointDiagnostics(force:true)
            preparationNote="Restricted practice renderer unavailable."
            apply(coordinator.frameResourceFailed(run,reason:.invalidScene))
        } else if let frozen,current.frozenRequest==frozen,scheduledRun==nil,let binding=current.binding {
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
            physicsReferenceRevision:GroundedPassConfiguration.sourceRevision) else { return }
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
    /// SwiftUI embeds this controller as a representable child. Direct both
    /// the originating Logs action sheet and Files chooser through the same
    /// attached window-root UIKit presenter.
    private var diagnosticsPresenter:UIViewController? {
        guard let window=viewIfLoaded?.window,let root=window.rootViewController,
              root.viewIfLoaded?.window === window else { return nil }
        return root
    }
    @objc private func showDiagnostics() {
        guard !closing,!diagnosticExporting,diagnosticsButton.isEnabled,
              let host=diagnosticsPresenter,host.presentedViewController==nil,
              host.transitionCoordinator==nil else { return }
        synchronizeLifecycle()
        // The user's explicit Logs action pauses actual drawing. Never
        // resume implicitly after dismissing the menu or Files chooser.
        switch coordinator.presentation.status {
        case .practiceRunning,.recordedPlaying,.recordedWaiting:
            apply(coordinator.userPause());if let current=slot { requestFrozenFrame(current) }
        default:break
        }
        let running=practiceDiagnostics != nil
        let summary=running ? "Recording local practice diagnostics. No network upload." :
            "Off by default. Start a local capture, or export the last saved checkpoints to Files."
        let sheet=UIAlertController(title:"Native diagnostics",message:diagnosticExportFailure.map { $0 + "\n\n" + summary } ?? summary,
                                    preferredStyle:.actionSheet)
        sheet.addAction(UIAlertAction(title:running ? "Stop diagnostics":"Start diagnostics",style:.default) { [weak self] _ in
            self?.diagnosticExportFailure=nil
            if running { self?.finishDiagnostics() } else { self?.beginDiagnostics() }
        })
        sheet.addAction(UIAlertAction(title:"Export local logs",style:.default) { [weak self,weak sheet] _ in
            self?.exportDiagnostics(after:sheet)
        })
        sheet.addAction(UIAlertAction(title:"Cancel",style:.cancel))
        sheet.popoverPresentationController?.sourceView=diagnosticsButton
        sheet.popoverPresentationController?.sourceRect=diagnosticsButton.bounds
        host.present(sheet,animated:true)
    }
    private func exportDiagnostics(after alert:UIAlertController?) {
        guard !closing,!diagnosticExporting,let store=Self.diagnosticStore else { return }
        let token=UUID(),deadline=CACurrentMediaTime()+20
        diagnosticExportID=token;diagnosticExporting=true;diagnosticOriginatingAlert=alert
        diagnosticFilesPicker=nil;diagnosticPresentationCompleted=false;diagnosticPickerObserved=false
        diagnosticFileReady=nil;diagnosticExportFailure=nil
        diagnosticsButton.accessibilityValue="Preparing local diagnostics export"
        checkpointDiagnostics(force:true)
        // Distinct private directory for this actual typed JSON archive;
        // same visible filename, no private identifier inside the file.
        let exportFile=NativePracticeExportFile(root:FileManager.default.temporaryDirectory,owner:token)
        let file=exportFile.file
        do { try FileManager.default.createDirectory(at:exportFile.directory,withIntermediateDirectories:false) }
        catch { finishDiagnosticExportFailure(token,"Could not prepare local export. Try Export again.");return }
        DispatchQueue.main.asyncAfter(deadline:.now()+20) { [weak self] in
            guard let self,self.ownsDiagnosticExport(token),!self.diagnosticPickerObserved else { return }
            self.finishDiagnosticExportFailure(token,"Could not open Files. Local diagnostics can be exported again.")
        }
        store.export(to:file) { [weak self] success in
            Task { @MainActor [weak self] in
                guard let self,self.ownsDiagnosticExport(token) else { return }
                guard success,let values=try? file.resourceValues(forKeys:[.isRegularFileKey,.fileSizeKey]),
                      values.isRegularFile==true,let bytes=values.fileSize,bytes>0,bytes<=2*NativePracticeLogStore.maxReportBytes+1024 else {
                    self.finishDiagnosticExportFailure(token,"No saved local logs. Start and stop diagnostics, then export again.");return
                }
                self.diagnosticFileReady=file
                self.diagnosticExportLog.notice("NATIVE_DIAGNOSTIC_EXPORT_FILE_READY bytes=\(bytes,privacy:.public)")
                self.presentDiagnosticFiles(file,token:token,deadline:deadline,bytes:bytes)
            }
        }
    }
    private func ownsDiagnosticExport(_ token:UUID)->Bool {
        NativePracticeShareGate.owns(token,current:diagnosticExportID,closing:closing)
    }
    private func invalidateDiagnosticExport() {
        // Retire this controller's callbacks without dismissing UIKit's
        // chooser or deleting bytes that the system could still be reading.
        diagnosticFilesPicker?.delegate=nil
        diagnosticFilesPicker?.presentationController?.delegate=nil
        diagnosticFilesPicker=nil;diagnosticFileReady=nil;diagnosticExportID=nil;diagnosticExporting=false
        diagnosticOriginatingAlert=nil;diagnosticPresentationCompleted=false;diagnosticPickerObserved=false
    }
    private func finishDiagnosticExportFailure(_ token:UUID,_ message:String) {
        guard ownsDiagnosticExport(token) else { return }
        invalidateDiagnosticExport()
        // Durable checkpoints and any already prepared private copy remain;
        // a rejected UI request is not a successful save.
        diagnosticExportFailure=message
        configure(diagnosticsButton,title:"Logs !",primary:false)
        diagnosticsButton.accessibilityValue=message
        diagnosticExportLog.error("NATIVE_DIAGNOSTIC_FILES_EXPORT_FAILED")
        if !closing,let host=diagnosticsPresenter,host.presentedViewController==nil,
           host.transitionCoordinator==nil,viewIfLoaded?.window?.windowScene?.activationState == .foregroundActive {
            let notice=UIAlertController(title:"Local diagnostics",message:message,preferredStyle:.alert)
            notice.addAction(UIAlertAction(title:"OK",style:.default));host.present(notice,animated:true)
        }
    }
    private func presentDiagnosticFiles(_ file:URL,token:UUID,deadline:Double,bytes:Int) {
        guard ownsDiagnosticExport(token),diagnosticFileReady==file,diagnosticFilesPicker==nil else { return }
        let host=diagnosticsPresenter,window=viewIfLoaded?.window,scene=window?.windowScene
        let current=host?.presentedViewController
        let modal:NativePracticeShareGate.Modal=current==nil ? .none:
            current===diagnosticOriginatingAlert ? .originatingAlert:.unrelated
        let transition=host?.transitionCoordinator != nil || host?.isBeingPresented==true ||
            host?.isBeingDismissed==true || diagnosticOriginatingAlert?.isBeingDismissed==true ||
            diagnosticOriginatingAlert?.transitionCoordinator != nil
        switch NativePracticeShareGate.admit(now:CACurrentMediaTime(),deadline:deadline,closing:closing,
            attached:host != nil && window != nil && scene != nil,
            foreground:UIApplication.shared.applicationState == .active && scene?.activationState == .foregroundActive,
            transitioning:transition,modal:modal) {
        case .fail:
            finishDiagnosticExportFailure(token,"Local logs saved. Could not open Files; try Export again.");return
        case .wait:
            DispatchQueue.main.asyncAfter(deadline:.now()+0.25) { [weak self] in
                self?.presentDiagnosticFiles(file,token:token,deadline:deadline,bytes:bytes)
            }
            return
        case .present: break
        }
        guard let host,let scene else {
            finishDiagnosticExportFailure(token,"Local logs saved. Could not open Files; try Export again.");return
        }
        // The supported system Files exporter receives the already-written
        // actual JSON URL as a COPY. The user chooses where (or cancels).
        // Never attach an Activity sheet or attempt a destination ourselves.
        let picker=UIDocumentPickerViewController(forExporting:[file],asCopy:true)
        picker.delegate=self
        picker.modalPresentationStyle = .formSheet
        diagnosticFilesPicker=picker;diagnosticPresentationCompleted=false;diagnosticOriginatingAlert=nil
        host.present(picker,animated:true) { [weak self,weak picker] in
            guard let self,let picker,self.ownsDiagnosticExport(token),self.diagnosticFilesPicker===picker else { return }
            self.diagnosticPresentationCompleted=true
        }
        picker.presentationController?.delegate=self
        observeDiagnosticFiles(token:token,deadline:deadline,bytes:bytes,host:host,scene:scene,picker:picker)
    }
    private func observeDiagnosticFiles(token:UUID,deadline:Double,bytes:Int,host:UIViewController,scene:UIWindowScene,picker:UIDocumentPickerViewController) {
        guard ownsDiagnosticExport(token),diagnosticFilesPicker===picker,!diagnosticPickerObserved else { return }
        let hostOwned=scene.windows.contains { $0.rootViewController===host && $0.windowScene===scene }
        guard hostOwned else {finishDiagnosticExportFailure(token,"Local logs saved. Files presenter closed; try Export again.");return}
        // The real system document picker can be remote and the native
        // application scene can resign active. UIKit modal ownership plus
        // actual transition completion/attachment observes presentation;
        // this is NOT a saved/cancelled outcome. Only its delegate reports it.
        let relationship=host.presentedViewController===picker || picker.presentingViewController?.presentedViewController===picker
        let surface=picker.presentationController?.presentedView ?? picker.viewIfLoaded
        let attached=surface?.window != nil
        let stable = !picker.isBeingPresented && !picker.isBeingDismissed
        if NativePracticeShareGate.pickerObserved(ownerCurrent:ownsDiagnosticExport(token),hostOwned:hostOwned,relationship:relationship,
                                                   completed:diagnosticPresentationCompleted,attached:attached,stable:stable) {
            diagnosticPickerObserved=true
            picker.viewIfLoaded?.accessibilityIdentifier="native.diagnostics.files-picker"
            surface?.accessibilityIdentifier="native.diagnostics.files-picker"
            diagnosticsButton.accessibilityValue="Choose where to save local JSON in Files"
            diagnosticExportLog.notice("NATIVE_DIAGNOSTIC_FILES_PICKER_PRESENTED bytes=\(bytes,privacy:.public)")
            return
        }
        if CACurrentMediaTime()>=deadline {
            diagnosticExportLog.error("NATIVE_DIAGNOSTIC_FILES_PRESENTATION_STATE relation=\(relationship,privacy:.public) completed=\(self.diagnosticPresentationCompleted,privacy:.public) attached=\(attached,privacy:.public) stable=\(stable,privacy:.public)")
            finishDiagnosticExportFailure(token,"Local logs saved. Could not open Files; try Export again.");return
        }
        DispatchQueue.main.asyncAfter(deadline:.now()+0.25) { [weak self,weak host,weak scene,weak picker] in
            guard let self,let host,let scene,let picker else { return }
            self.observeDiagnosticFiles(token:token,deadline:deadline,bytes:bytes,host:host,scene:scene,picker:picker)
        }
    }
    // Direct system callbacks are the only successful outcome witnesses.
    // A user cancellation is proved by UIDocumentPickerDelegate, not by an
    // attempted presentation, accessibility text, timeout or test shortcut.
    func documentPickerWasCancelled(_ controller:UIDocumentPickerViewController) {
        finishDiagnosticFiles(controller,cancelled:true,destinationCount:0)
    }
    func documentPicker(_ controller:UIDocumentPickerViewController,didPickDocumentsAt urls:[URL]) {
        // Never inspect or serialize the user's chosen destination URL.
        finishDiagnosticFiles(controller,cancelled:false,destinationCount:urls.count)
    }
    private func finishDiagnosticFiles(_ controller:UIDocumentPickerViewController,cancelled:Bool,destinationCount:Int) {
        guard let token=diagnosticExportID,let file=diagnosticFileReady,
              let outcome=NativePracticeShareGate.filesOutcome(ownerCurrent:ownsDiagnosticExport(token),
                  pickerIdentity:diagnosticFilesPicker===controller,cancelled:cancelled,destinationCount:destinationCount) else { return }
        guard outcome != .invalidSelection else {
            finishDiagnosticExportFailure(token,"Local logs saved. Files did not report a destination; try Export again.");return
        }
        // Exact system callback proves the real chooser was used. Record a
        // distinct bounded ordinal for each explicit Save or Cancel so a
        // stale result cannot masquerade as a second successful export.
        diagnosticFilesOutcomeCount+=1
        let owned=NativePracticeExportFile(root:FileManager.default.temporaryDirectory,owner:token)
        if owned.file==file,let cleanup=owned.cleanupDirectory(current:diagnosticExportID,closing:closing,confirmed:true) {
            try? FileManager.default.removeItem(at:cleanup)
        }
        invalidateDiagnosticExport();diagnosticExportFailure=nil
        configure(diagnosticsButton,title:practiceDiagnostics==nil ? "Logs":"Logs •",primary:false)
        switch outcome {
        case .cancelled:
            diagnosticsButton.accessibilityValue="Files export cancelled (\(diagnosticFilesOutcomeCount))"
            diagnosticExportLog.notice("NATIVE_DIAGNOSTIC_FILES_PICKER_CANCELLED")
        case .saved:
            diagnosticsButton.accessibilityValue="Local JSON saved to Files (\(diagnosticFilesOutcomeCount))"
            diagnosticExportLog.notice("NATIVE_DIAGNOSTIC_FILES_PICKER_SAVED")
        case .invalidSelection:break
        }
    }
    func presentationControllerDidDismiss(_ presentationController:UIPresentationController) {
        // Interactive dismissal without a document-picker delegate result is
        // NOT a Save or confirmed Cancel. Retain the real local archive and
        // give a retry message; a late delegate cannot delete a newer file.
        guard let picker=diagnosticFilesPicker,presentationController.presentedViewController===picker,
              let token=diagnosticExportID,ownsDiagnosticExport(token) else { return }
        // UIKit can deliver the adaptive dismissal before its picker delegate
        // on the next main turn. Give that authoritative callback precedence.
        DispatchQueue.main.asyncAfter(deadline:.now()+0.5) { [weak self,weak picker] in
            guard let self,let picker,self.ownsDiagnosticExport(token),self.diagnosticFilesPicker===picker else { return }
            self.finishDiagnosticExportFailure(token,"Files closed without a save result. Local logs retained; try Export again.")
        }
    }

    private var chrome:[UIView] { [heading,badge,metrics,actions,issue,modeSelector,diagnosticsButton] }
    private func measurePracticeLayout(force:Bool=false) {
        guard !measuring,!closing,let current=slot,coordinator.isReady(current.generation),let binding=current.binding,
              let controls=current.controls,let window=view.window else { return }
        let frames=chrome.map { item -> CGRect? in item.isHidden ? nil:item.convert(item.bounds,to:view) }
        let stamp=LayoutStamp(generation:current.generation,bounds:view.bounds,margins:view.layoutMarginsGuide.layoutFrame,
                              surfaceBounds:controls.bounds,localInsets:view.safeAreaInsets,windowInsets:window.safeAreaInsets,chrome:frames)
        guard force || stamp != lastLayout || (lastLayoutCertified && !binding.hasCertifiedLayout) else { return }
        measuring=true;defer { measuring=false }
        let firstMeasurement=lastLayout==nil
        lastLayout=stamp
        // All actual direct full HUD siblings, not fabricated rectangles or
        // partial labels. The binding independently proves safe insets,
        // same-window attachment, visible siblings and all 44pt controls.
        let wasCertified=lastLayoutCertified
        let certified=binding.updateLayout(occupiedHUD:chrome,heading:heading)
        lastLayoutCertified=certified
        if firstMeasurement || certified != wasCertified { diagnosticEvent(certified ? .layoutCertified:.layoutRefused) }
        apply(coordinator.practiceLayoutObserved(current.generation,observation(binding)))
        if certified && practiceWitnessGeneration != current.generation {
            practiceWitnessGeneration=current.generation
            layoutLog.notice("NATIVE_RESTRICTED_PRACTICE_LAYOUT_READY certified_controls=7 min_target=44")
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
        let shown=selectorSafe && p.canSelectMode && selectorAvailable(p.status)
        modeSelector.isHidden = !shown;modeSelector.isEnabled=shown
    }
    private func refreshChrome() {
        guard isViewLoaded else { return }
        let p=coordinator.presentation
        guard p != lastPresentation else { return }
        let prior=lastPresentation;lastPresentation=p
        if prior?.mode != p.mode { diagnosticEvent(p.mode == .zxcSportPractice ? .practiceSelected:.recordedSelected) }
        if prior?.status != p.status { diagnosticStatus(p.status) }
        mode.text=p.message
        if prior?.mode != p.mode || p.status == .preparing || p.status == .switching {
            if slot?.generation.mode != p.mode || p.status == .preparing {
                route.text=p.title;vehicle.text=p.mode == .zxcSportPractice ? "ZXC mobile · Sport":"Recorded run";updateHeadingWidth()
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
        let playTitle=p.playPauseTitle ?? (p.mode == .zxcSportPractice ? "Resume":"Play")
        configure(playPause,title:playTitle,primary:true);playPause.accessibilityLabel="\(playTitle) \(p.mode == .recordedPreview ? "recorded run":"offline practice")"
        restart.isHidden = !(ready || p.canRetryPreparation || p.canRetryCleanup)
        restart.isEnabled=p.canRestart || p.canRetryPreparation || p.canRetryCleanup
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
        if prior?.status != p.status { checkpointDiagnostics(force:true) }
        view.setNeedsLayout()
    }

    @objc private func toggleMode() {
        guard selectorSafe,modeSelector.isEnabled else { return }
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
            apply(coordinator.userResume())
        default:break
        }
    }
    @objc private func restartMode() {
        let p=coordinator.presentation
        if p.canRetryCleanup { apply(coordinator.retryCleanup());return }
        if p.canRetryPreparation { apply(coordinator.retryPreparation());return }
        guard p.canRestart else { return }
        if coordinator.currentMode == .zxcSportPractice {
            guard revalidateActualPracticeFocus() else { return }
        }
        apply(coordinator.userRestart())
    }
    private func revalidateActualPracticeFocus()->Bool {
        // Genuine control activation on the actual visible window; verify
        // fresh OS lifecycle and full certified HUD before restoring only
        // eligibility. The following explicit user action is separate.
        synchronizeLifecycle()
        guard let current=slot,coordinator.isReady(current.generation),let binding=current.binding,actualLifecycle.practiceFocused else { return false }
        view.layoutIfNeeded();measurePracticeLayout(force:true)
        let actual=actualLifecycle
        guard coordinator.isReady(current.generation),binding.hasCertifiedLayout,actual.practiceFocused else { return false }
        lifecycle=actual
        apply(coordinator.updateLifecycle(actual))
        apply(coordinator.revalidatePracticeFocus(current.generation,actual:actual))
        return coordinator.isReady(current.generation) && binding.hasCertifiedLayout
    }

    private func updateHeadingWidth() {
        headingWidth?.constant=ceil(max(route.intrinsicContentSize.width,vehicle.intrinsicContentSize.width))+22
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
    }
    private func configure(_ button:UIButton,title:String,primary:Bool) {
        var c=UIButton.Configuration.filled()
        c.title=title;c.baseBackgroundColor=primary ? accent:panelColor
        c.baseForegroundColor=primary ? UIColor(red:0.07,green:0.075,blue:0.13,alpha:1):ink
        c.cornerStyle = .medium
        c.contentInsets=NSDirectionalEdgeInsets(top:6,leading:14,bottom:6,trailing:14)
        button.configuration=c
    }
    private func label(_ item:UILabel,id:String,size:CGFloat,weight:UIFont.Weight,color:UIColor) {
        item.accessibilityIdentifier=id;item.font = .systemFont(ofSize:size,weight:weight)
        item.textColor=color;item.lineBreakMode = .byTruncatingTail
        item.setContentCompressionResistancePriority(.defaultLow,for:.horizontal)
    }
    private func plate(_ items:[UIView])->UIStackView {
        let stack=UIStackView(arrangedSubviews:items);stack.axis = .vertical;stack.spacing=2
        stack.isLayoutMarginsRelativeArrangement=true
        stack.directionalLayoutMargins=NSDirectionalEdgeInsets(top:6,leading:11,bottom:6,trailing:11)
        stack.backgroundColor=panelColor;stack.layer.cornerRadius=9;stack.translatesAutoresizingMaskIntoConstraints=false
        view.addSubview(stack);return stack
    }
    private func installChrome() {
        label(route,id:"native.route",size:16,weight:.semibold,color:ink)
        label(vehicle,id:"native.vehicle",size:12,weight:.medium,color:accent)
        label(mode,id:"native.mode",size:12,weight:.medium,color:accent)
        label(telemetry,id:"native.telemetry",size:14,weight:.medium,color:ink)
        telemetry.font = .monospacedDigitSystemFont(ofSize:14,weight:.medium)
        mode.text="Native iOS preview";route.text="Highway Afterglow";vehicle.text="Downhill";telemetry.text="0:00.0   ·   0 km/h"
        heading=plate([route,vehicle]);badge=plate([mode]);metrics=plate([telemetry])
        route.setContentCompressionResistancePriority(.defaultHigh,for:.horizontal)
        vehicle.setContentCompressionResistancePriority(.defaultHigh,for:.horizontal)
        for item in [route,vehicle,mode,telemetry] { item.adjustsFontSizeToFitWidth=true;item.minimumScaleFactor=0.8 }
        mode.numberOfLines=2
        let minTitle=heading.widthAnchor.constraint(greaterThanOrEqualToConstant:0);minTitle.priority=UILayoutPriority(999);minTitle.isActive=true;headingWidth=minTitle
        updateHeadingWidth()
        actions=UIStackView(arrangedSubviews:[restart,playPause]);actions.axis = .horizontal;actions.spacing=8;actions.translatesAutoresizingMaskIntoConstraints=false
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
        let margins=view.layoutMarginsGuide
        NSLayoutConstraint.activate([
            heading.leadingAnchor.constraint(equalTo:margins.leadingAnchor),heading.topAnchor.constraint(equalTo:margins.topAnchor),
            heading.trailingAnchor.constraint(lessThanOrEqualTo:badge.leadingAnchor,constant:-8),
            badge.trailingAnchor.constraint(equalTo:margins.trailingAnchor),badge.topAnchor.constraint(equalTo:margins.topAnchor),
            badge.widthAnchor.constraint(equalToConstant:220),badge.heightAnchor.constraint(equalToConstant:44),
            modeSelector.trailingAnchor.constraint(equalTo:margins.trailingAnchor),modeSelector.topAnchor.constraint(equalTo:badge.bottomAnchor,constant:6),
            modeSelector.widthAnchor.constraint(equalToConstant:106),modeSelector.heightAnchor.constraint(equalToConstant:44),
            diagnosticsButton.trailingAnchor.constraint(equalTo:modeSelector.leadingAnchor,constant:-8),
            diagnosticsButton.topAnchor.constraint(equalTo:modeSelector.topAnchor),
            diagnosticsButton.widthAnchor.constraint(equalToConstant:92),diagnosticsButton.heightAnchor.constraint(equalToConstant:44),
            metrics.leadingAnchor.constraint(equalTo:margins.leadingAnchor),metrics.bottomAnchor.constraint(equalTo:margins.bottomAnchor),
            metrics.trailingAnchor.constraint(lessThanOrEqualTo:actions.leadingAnchor,constant:-8),
            actions.trailingAnchor.constraint(equalTo:margins.trailingAnchor),actions.bottomAnchor.constraint(equalTo:margins.bottomAnchor)
        ])
        // Stable full telemetry/action envelopes: a changing number or
        // Pause/Resume label cannot relocate touch pedals mid-ride.
        let envelope=ceil(("1440:00.0   ·   3600 km/h" as NSString).size(withAttributes:[.font:telemetry.font!]).width)+22
        let metricWidth=metrics.widthAnchor.constraint(equalToConstant:envelope);metricWidth.priority=UILayoutPriority(999);metricWidth.isActive=true
        for button in [restart,playPause] {
            button.heightAnchor.constraint(equalToConstant:44).isActive=true
            button.widthAnchor.constraint(equalToConstant:96).isActive=true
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
