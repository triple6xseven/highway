import Foundation

// Pure candidate. No actual renderer, UIKit view, binding, clock, worker,
// network or resource is created here. The future stage executes explicit
// effects and supplies independently observed completion/retirement receipts.
enum NativeStageMode: String, Hashable, Sendable {
    case recordedPreview, zxcSportPractice
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
    case switchbackAcademy
    #endif
    var isLive:Bool {self != .recordedPreview}
}
enum NativeStagePracticeAdmission: Equatable, Sendable {
    case unavailable, qualifiedRestrictedZxcSport
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
    case qualifiedSwitchbackAcademy
    #endif
}

// Opaque generations are process-local. Neither a mode enum nor a renderer
// pointer is authority to reuse a previous generation/operation/run.
struct NativeStageResource: Hashable, Sendable {
    fileprivate let owner: UUID
    fileprivate let generation: UUID
    let mode: NativeStageMode
}
struct NativeStageRetirement: Equatable, Sendable {
    let resource: NativeStageResource
    fileprivate let attempt: UUID
}
struct NativeStageRun: Equatable, Sendable {
    let resource: NativeStageResource
    fileprivate let epoch: UUID
}
enum NativeStageOperationKind: Equatable, Sendable {
    case resumePractice,restartPractice,restartRecorded
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
    case nextAcademyLesson
    #endif
    var isLiveReset:Bool {
        switch self {
        case .restartPractice:return true
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
        case .nextAcademyLesson:return true
        #endif
        default:return false
        }
    }
}
struct NativeStageOperation: Equatable, Sendable {
    let resource: NativeStageResource
    let kind: NativeStageOperationKind
    fileprivate let attempt: UUID
}

struct NativeStageLifecycle: Equatable, Sendable {
    var foreground=false,processActive=false,sceneActive=false,visible=false
    var practiceFocused: Bool { foreground && processActive && sceneActive && visible }
}

enum NativeStagePreparationFailure: String, Equatable, Sendable {
    case unavailableBuild, unavailableMetal, invalidScene, preparationFailed, preparationCancelled, ownerLost, recordedResetFailed
}
enum NativeStagePrepareResult: Equatable, Sendable { case readyPaused, failed(NativeStagePreparationFailure), cancelled }
struct NativeStageDrainEvidence: Equatable, Sendable {
    // Actual old prepare settled; no delegate/presentation callbacks or
    // touch owner (recorded mode proves no binding); old submitted GPU
    // work terminalized and all resources owned by this mode relinquished.
    // Driver/device internal caches are NOT claimed released by this proof.
    let preparationSettled, callbacksRetired, bindingRetired, submittedWorkDrained, ownedResourcesReleased: Bool
    fileprivate var complete: Bool {
        preparationSettled && callbacksRetired && bindingRetired && submittedWorkDrained && ownedResourcesReleased
    }
}
enum NativeStageRetirementResult: Equatable, Sendable {
    case drained(NativeStageDrainEvidence)
    case blocked
}
enum NativeStagePracticeStop: String, Equatable, Sendable {
    case unsupportedReverse, unsupportedTakeoff, unsupportedComponent, invalidCommand, invalidPose
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
    case academyCompleted,academyFailed
    #endif
    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
    case trialFinished,trialInvalid
    #endif
}
enum NativeStagePracticeInterruption: String, Equatable, Sendable {
    // Existing frame owner's actual interrupt receipt. Neither this reducer
    // nor its UI may invent a performance/FPS/temperature cutoff.
    case invalidTimestamp, reversedTimestamp, longInterval
}
enum NativeStagePracticeOwnerPhase: Equatable, Sendable {
    case paused, driving, interrupted(NativeStagePracticeInterruption), terminal(NativeStagePracticeStop), inactive
}
struct NativeStagePracticeObservation: Equatable, Sendable {
    let phase: NativeStagePracticeOwnerPhase
    let layoutCertified: Bool
    let hasFrameLease: Bool
    fileprivate var provesDriving: Bool { phase == .driving && layoutCertified && hasFrameLease }
    fileprivate var provesPaused: Bool { phase == .paused && !hasFrameLease }
}
struct NativeStagePracticeResumeResult: Equatable, Sendable {
    let resumed: Bool // actual successful synchronous binding.resume()
    let observation: NativeStagePracticeObservation
}
struct NativeStagePracticeResetResult: Equatable, Sendable {
    let resetSucceeded: Bool
    let atFreshGrid: Bool // actual binding reset witness, not visual teleport
    let freshDrivingLease: Bool // controller compared original & new nonnil binding leases
    let observation: NativeStagePracticeObservation
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
    var academyLesson:Int?=nil // genuine exact post-reset typed binding snapshot
    #endif
}

enum NativeStageEffect: Equatable, Sendable {
    case prepare(NativeStageResource)
    case cancelPreparation(NativeStageResource)
    case retire(NativeStageRetirement)
    // nil stops exactly the old resource's scheduler. Non-nil is a fresh
    // stage presentation/run epoch, NOT the binding's raw physics lease.
    case drawing(NativeStageResource, NativeStageRun?)
    case practiceLifecycle(NativeStageResource, foreground: Bool, focused: Bool)
    case pausePractice(NativeStageResource)
    case resumePractice(NativeStageOperation)
    case resetPractice(NativeStageOperation, preserveRunning: Bool)
    case resetRecorded(NativeStageOperation)
}

enum NativeStageStatus: Equatable, Sendable {
    case notStarted, preparing, switching, cleanupBlocked, closing, closed
    case unavailable(NativeStagePreparationFailure)
    case recordedPlaying, recordedPaused, recordedWaiting, recordedComplete
    case practiceWaiting, practicePaused, practiceResuming, practiceRunning, restarting
    case practiceInterrupted(NativeStagePracticeInterruption), practiceTerminal(NativeStagePracticeStop)
}
enum NativeStageIssue: String, Equatable, Sendable { case resumeRefused, restartRefused }
struct NativeStagePresentation: Equatable, Sendable {
    let mode: NativeStageMode
    let status: NativeStageStatus
    let issue: NativeStageIssue?
    let title, message: String
    let playPauseTitle: String?
    let canPlayPause, canRestart, canRetryPreparation, canRetryCleanup, canSelectMode, canSelectPractice: Bool
}

/// The sole pure stage transition owner. Synchronous main actor effects and
/// exact receipts, no polling or generic callbacks. Async preparation and
/// async retirement must settle separately; no new generation until actual
/// matching drain evidence. The controller still owns the actual resources.
@MainActor
final class NativeStageModeCoordinator {
    private enum Resource {
        case none, preparing(NativeStageResource), ready(NativeStageResource)
        case waitingForCancelledPreparation(NativeStageResource)
        case retiring(NativeStageRetirement), retirementBlocked(NativeStageResource)
        var generation: NativeStageResource? {
            switch self {
            case .none:return nil
            case .preparing(let g),.ready(let g),.waitingForCancelledPreparation(let g),.retirementBlocked(let g):return g
            case .retiring(let t):return t.resource
            }
        }
        var readyGeneration: NativeStageResource? { if case .ready(let g) = self { return g };return nil }
    }
    private enum Practice: Equatable {
        case paused, running, interrupted(NativeStagePracticeInterruption), terminal(NativeStagePracticeStop)
    }
    private struct Pending {
        let ticket:NativeStageOperation
        let prior:Practice
        let preserveRunning:Bool
    }
    private let owner=UUID()
    private let admission:NativeStagePracticeAdmission
    private var resource=Resource.none
    private var gate=PlaybackGate()
    private var lifecycle=NativeStageLifecycle()
    private var selected:NativeStageMode = .recordedPreview
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
    private(set) var academyLesson:Int?
    #endif
    private var started=false,closeRequested=false
    private var failure:NativeStagePreparationFailure?
    private var issue:NativeStageIssue?
    private var recordedEnded=false
    private var practice=Practice.paused
    private var layoutCertified=false
    private var pending:Pending?
    private var run:NativeStageRun?

    init(practiceAdmission:NativeStagePracticeAdmission = .unavailable) { admission=practiceAdmission }
    var activeRun:NativeStageRun? { run }
    var outstandingResource:NativeStageResource? { resource.generation }
    var isRetired:Bool { closeRequested && resource.generation==nil }
    var currentMode:NativeStageMode { selected }

    // Check exact effect before initiating async/preparatory work and exact
    // run before forwarding real completion into the *stage*. A stale GPU
    // callback still must release its own old resource/semaphore separately.
    func permitsPreparation(_ g:NativeStageResource)->Bool {
        if case .preparing(let current) = resource { return current==g };return false
    }
    func permitsCancellation(_ g:NativeStageResource)->Bool {
        if case .waitingForCancelledPreparation(let current) = resource { return current==g };return false
    }
    func permitsRetirement(_ t:NativeStageRetirement)->Bool {
        if case .retiring(let current) = resource { return current==t };return false
    }
    func permitsOperation(_ t:NativeStageOperation)->Bool { !closeRequested && resource.readyGeneration==t.resource && pending?.ticket==t }
    func accepts(_ r:NativeStageRun)->Bool { !closeRequested && resource.readyGeneration==r.resource && run==r }
    func isReady(_ g:NativeStageResource)->Bool { !closeRequested && resource.readyGeneration==g }

    /// One pre-start intent from the real Unified menu. Nothing is
    /// prepared or played here; the existing start/Resume handles resources.
    func configureInitialRestrictedPractice()->Bool {
        guard !started,!closeRequested,resource.generation==nil,admission == .qualifiedRestrictedZxcSport,
              selected == .recordedPreview else{return false}
        selected = .zxcSportPractice;return true
    }
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
    // No production menu permission here. Actual renderer/resource
    // qualification is needed at the outer app before this private path.
    func configureInitialSwitchbackAcademy(lesson:Int)->Bool {
        guard !started,!closeRequested,resource.generation==nil,admission == .qualifiedSwitchbackAcademy,
              selected == .recordedPreview,(0..<8).contains(lesson) else{return false}
        academyLesson=lesson;selected = .switchbackAcademy;return true
    }
    #endif
    func start()->[NativeStageEffect] {
        guard !started,!closeRequested else { return [] }
        started=true;return prepareSelected()
    }
    // Same selected mode is idempotent. Explicit Retry, not repeated
    // selection, retries failed preparation. A->B->A while draining still
    // requires an entirely new A generation after actual drain.
    func select(_ mode:NativeStageMode)->[NativeStageEffect] {
        guard !closeRequested,mode != selected else { return [] }
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
        // Academy is exact pre-start catalogue selection; its Stage cannot
        // hot-switch to old recorded or mountain practice as a fallback.
        guard selected != .switchbackAcademy,mode != .switchbackAcademy else{return []}
        #endif
        selected=mode;failure=nil;issue=nil
        guard started else { return [] }
        return retireForTransition()
    }
    func retryPreparation()->[NativeStageEffect] {
        guard started,!closeRequested,resource.generation==nil,failure != nil else { return [] }
        failure=nil;issue=nil;return prepareSelected()
    }
    private func prepareSelected()->[NativeStageEffect] {
        guard started,!closeRequested,resource.generation==nil,failure==nil else { return [] }
        if selected == .zxcSportPractice && admission != .qualifiedRestrictedZxcSport {
            failure = .unavailableBuild;return [] // selected practice unavailable; never recorded fallback
        }
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
        if selected == .switchbackAcademy && (admission != .qualifiedSwitchbackAcademy || academyLesson==nil) {
            failure = .unavailableBuild;return []
        }
        #endif
        let g=NativeStageResource(owner:owner,generation:UUID(),mode:selected)
        gate.prepared=false;recordedEnded=false;practice = .paused;layoutCertified=false;pending=nil;issue=nil
        resource = .preparing(g)
        return [.prepare(g)]
    }
    private func retireForTransition()->[NativeStageEffect] {
        pending=nil;issue=nil
        var effects=stopDrawing();gate.prepared=false
        switch resource {
        case .none:effects += prepareSelected()
        case .preparing(let g):
            // Do not accept a drain acknowledgement before that prepare's
            // terminal result is known. Cancellation is a request ONLY.
            resource = .waitingForCancelledPreparation(g);effects.append(.cancelPreparation(g))
        case .ready(let g):effects += beginRetirement(g)
        case .waitingForCancelledPreparation,.retiring,.retirementBlocked:break
        }
        return effects
    }
    private func beginRetirement(_ g:NativeStageResource)->[NativeStageEffect] {
        let t=NativeStageRetirement(resource:g,attempt:UUID())
        resource = .retiring(t);return [.retire(t)]
    }
    // Report exactly one terminal prepare result, even if cancellation was
    // requested. A late successful candidate while cancelling is never
    // adopted: it remains the old generation's teardown responsibility.
    func prepared(_ g:NativeStageResource,result:NativeStagePrepareResult)->[NativeStageEffect] {
        switch resource {
        case .waitingForCancelledPreparation(let old) where old==g:
            return beginRetirement(old)
        case .preparing(let expected) where expected==g:
            switch result {
            case .readyPaused:
                resource = .ready(g)
                if g.mode == .recordedPreview {
                    gate.prepared=true;return reconcileDrawing()
                }
                // Binding starts paused, layout may not be ready until actual
                // stage appearance. Gains/selection never issue Resume.
                practice = .paused;layoutCertified=false
                return [.practiceLifecycle(g,foreground:lifecycle.foreground,focused:lifecycle.practiceFocused)]
            case .failed(let reason):failure=reason;return beginRetirement(g)
            case .cancelled:failure = .preparationCancelled;return beginRetirement(g)
            }
        default:return [] // duplicate/foreign/old prepare
        }
    }
    func retired(_ t:NativeStageRetirement,result:NativeStageRetirementResult)->[NativeStageEffect] {
        guard permitsRetirement(t) else { return [] }
        switch result {
        case .blocked:
            resource = .retirementBlocked(t.resource);return [] // NO new allocation while old ownership uncertain
        case .drained(let evidence):
            // A detached view alone, or a cancelled worker that may still
            // produce resources, is not a successful retirement receipt.
            guard evidence.complete else { resource = .retirementBlocked(t.resource);return [] }
            resource = .none;return prepareSelected()
        }
    }
    func retryCleanup()->[NativeStageEffect] {
        guard case .retirementBlocked(let g) = resource else { return [] }
        return beginRetirement(g) // unique attempt; stale successful old ack cannot release this attempt
    }
    func close()->[NativeStageEffect] {
        guard !closeRequested else { return [] }
        closeRequested=true;issue=nil;gate.close()
        if case .retirementBlocked = resource { return retryCleanup() }
        return retireForTransition() // even close waits for prepare/retirement evidence
    }

    func updateLifecycle(_ actual:NativeStageLifecycle)->[NativeStageEffect] {
        guard !closeRequested,actual != lifecycle else { return [] }
        lifecycle=actual
        gate.processActive=actual.processActive && actual.foreground
        gate.sceneActive=actual.sceneActive;gate.visible=actual.visible
        guard let g=resource.readyGeneration else { return [] }
        if g.mode == .recordedPreview { return reconcileDrawing() }
        var effects:[NativeStageEffect]=[]
        if !actual.practiceFocused {
            invalidatePracticeIntent()
            effects += stopDrawing()
        }
        // Synchronous effect to the exact binding: forward real foreground
        // and focus changes, not a Resume; even gain while layout unready
        // merely restores eligibility on the binding.
        effects.append(.practiceLifecycle(g,foreground:actual.foreground,focused:actual.practiceFocused))
        return effects
    }
    // A real UIKit capture-loss interruption may revoke the binding's
    // internal focus while coarse application/scene booleans stay equal.
    // The controller can supply freshly observed actual stage focus for
    // this same prepared resource (not infer it from stale cached state).
    // This restores only binding eligibility (including explicit terminal
    // Restart); it never creates a run or removes a terminal reason.
    func revalidatePracticeFocus(_ g:NativeStageResource,actual:NativeStageLifecycle)->[NativeStageEffect] {
        guard isReady(g),g.mode.isLive,actual == lifecycle,actual.practiceFocused,
              layoutCertified,pending==nil else { return [] }
        // A terminal owner may reacquire actual eligibility for explicit
        // Restart only. Its terminal state and denied Resume stay intact.
        guard practice != .running else { return [] }
        return [.practiceLifecycle(g,foreground:true,focused:true)]
    }
    private func invalidatePracticeIntent() {
        if let p=pending { practice=p.prior }
        pending=nil
        if practice == .running { practice = .paused }
    }

    // Real UIKit layout result + actual binding snapshot, synchronously
    // observed for this exact prepared resource, not a queued old frame.
    // For actual frame-derived observations use practiceFrameObserved below.
    func practiceLayoutObserved(_ g:NativeStageResource,_ observed:NativeStagePracticeObservation)->[NativeStageEffect] {
        guard isReady(g),g.mode.isLive else { return [] }
        return applyPracticeObservation(g,observed)
    }
    func practiceFrameObserved(_ r:NativeStageRun,_ observed:NativeStagePracticeObservation)->[NativeStageEffect] {
        guard accepts(r),r.resource.mode.isLive else { return [] }
        return applyPracticeObservation(r.resource,observed)
    }
    private func applyPracticeObservation(_ g:NativeStageResource,_ observed:NativeStagePracticeObservation)->[NativeStageEffect] {
        layoutCertified=observed.layoutCertified
        if observed.phase != .driving && observed.hasFrameLease {
            // Impossible owner evidence: never adopt an apparently active
            // lease from a paused/terminal/inactive owner. Retire rather
            // than trust a contradictory presentation or score.
            failure = .ownerLost;return retireForTransition()
        }
        switch observed.phase {
        case .inactive:
            failure = .ownerLost;return retireForTransition()
        case .terminal(let stop):
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
            let academyStop=stop == .academyCompleted || stop == .academyFailed
            if (academyStop && g.mode != .switchbackAcademy) || (g.mode == .switchbackAcademy && !academyStop && stop != .invalidPose) {
                failure = .ownerLost;return retireForTransition()
            }
            #endif
            pending=nil;practice = .terminal(stop);issue=nil
            return stopDrawing()
        case .interrupted(let why):
            pending=nil;practice = .interrupted(why);issue=nil
            return stopDrawing()
        case .paused:
            if !layoutCertified || (pending==nil && practice == .running) { invalidatePracticeIntent() }
            return stopDrawing()
        case .driving:
            guard observed.provesDriving,lifecycle.practiceFocused,
                  practice == .running && pending==nil else {
                // An in-flight synchronous Resume/Reset acknowledgment is
                // the only way to adopt a driving owner. Do not steal it on
                // a layout observation before that acknowledgment, unless
                // the layout/focus has actually become invalid.
                if observed.provesDriving,lifecycle.practiceFocused,pending != nil { return [] }
                invalidatePracticeIntent();var effects=stopDrawing();effects.append(.pausePractice(g));return effects
            }
            return [] // already running, actual acknowledged binding lease is independent
        }
    }

    func userPause()->[NativeStageEffect] {
        guard !closeRequested,let g=resource.readyGeneration else { return [] }
        if g.mode == .recordedPreview { gate.wantsPlayback=false;return reconcileDrawing() }
        guard practice == .running || pending != nil else { return [] }
        invalidatePracticeIntent();issue=nil
        var effects=stopDrawing();effects.append(.pausePractice(g));return effects
    }
    func userResume()->[NativeStageEffect] {
        guard !closeRequested,let g=resource.readyGeneration else { return [] }
        if g.mode == .recordedPreview { gate.wantsPlayback=true;return reconcileDrawing() }
        guard lifecycle.practiceFocused,layoutCertified,pending==nil,canResumePractice else { return [] }
        issue=nil
        let t=NativeStageOperation(resource:g,kind:.resumePractice,attempt:UUID())
        pending=Pending(ticket:t,prior:practice,preserveRunning:false)
        return [.resumePractice(t)]
    }
    private var canResumePractice:Bool {
        switch practice { case .paused,.interrupted:return true;default:return false }
    }
    func practiceResumed(_ t:NativeStageOperation,result:NativeStagePracticeResumeResult)->[NativeStageEffect] {
        guard permitsOperation(t),t.kind == .resumePractice,let p=pending else { return [] }
        pending=nil;practice=p.prior;layoutCertified=result.observation.layoutCertified
        if result.observation.phase != .driving && result.observation.hasFrameLease {
            return applyPracticeObservation(t.resource,result.observation)
        }
        if result.resumed && result.observation.provesDriving && lifecycle.practiceFocused {
            practice = .running;issue=nil;return reconcileDrawing()
        }
        issue = .resumeRefused
        if case .terminal = result.observation.phase { return applyPracticeObservation(t.resource,result.observation) }
        if case .inactive = result.observation.phase { return applyPracticeObservation(t.resource,result.observation) }
        if case .interrupted = result.observation.phase { return applyPracticeObservation(t.resource,result.observation) }
        var effects=stopDrawing()
        if result.observation.phase == .driving || result.observation.hasFrameLease { effects.append(.pausePractice(t.resource)) }
        return effects
    }

    func userRestart()->[NativeStageEffect] {
        guard !closeRequested,let g=resource.readyGeneration,pending==nil else { return [] }
        issue=nil
        if g.mode == .recordedPreview {
            let t=NativeStageOperation(resource:g,kind:.restartRecorded,attempt:UUID())
            pending=Pending(ticket:t,prior:.paused,preserveRunning:false)
            var effects=stopDrawing();effects.append(.resetRecorded(t));return effects
        }
        guard lifecycle.practiceFocused,layoutCertified else { return [] }
        // Do not inject a pause into a deliberate running reset. Stop only
        // scheduling old presentation; the controller can prove a fresh
        // binding lease while preserving its prior running choice.
        let preserve=practice == .running && run != nil
        let t=NativeStageOperation(resource:g,kind:.restartPractice,attempt:UUID())
        pending=Pending(ticket:t,prior:practice,preserveRunning:preserve)
        var effects=stopDrawing();effects.append(.resetPractice(t,preserveRunning:preserve));return effects
    }
    #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
    func userNextAcademyLesson()->[NativeStageEffect] {
        guard !closeRequested,let g=resource.readyGeneration,g.mode == .switchbackAcademy,pending==nil,
              lifecycle.practiceFocused,layoutCertified,practice == .terminal(.academyCompleted),
              let index=academyLesson,index<7 else{return []}
        let t=NativeStageOperation(resource:g,kind:.nextAcademyLesson,attempt:UUID())
        pending=Pending(ticket:t,prior:practice,preserveRunning:false)
        return stopDrawing()+[.resetPractice(t,preserveRunning:false)]
    }
    #endif
    func recordedReset(_ t:NativeStageOperation,succeeded:Bool)->[NativeStageEffect] {
        guard permitsOperation(t),t.kind == .restartRecorded else { return [] }
        pending=nil
        guard succeeded else { failure = .recordedResetFailed;return retireForTransition() }
        recordedEnded=false;return reconcileDrawing() // preserve PlaybackGate.wantsPlayback
    }
    func practiceReset(_ t:NativeStageOperation,result:NativeStagePracticeResetResult)->[NativeStageEffect] {
        guard permitsOperation(t),t.kind.isLiveReset,let previous=pending else { return [] }
        pending=nil;layoutCertified=result.observation.layoutCertified
        if result.observation.phase != .driving && result.observation.hasFrameLease {
            return applyPracticeObservation(t.resource,result.observation)
        }
        if result.observation.phase == .inactive { return applyPracticeObservation(t.resource,result.observation) }
        if !result.resetSucceeded || !result.atFreshGrid {
            practice=previous.prior == .running ? .paused:previous.prior
            issue = .restartRefused
            if case .terminal = result.observation.phase { return applyPracticeObservation(t.resource,result.observation) }
            var effects=stopDrawing()
            if result.observation.phase == .driving || result.observation.hasFrameLease { effects.append(.pausePractice(t.resource)) }
            return effects
        }
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
        if t.kind == .nextAcademyLesson {
            guard t.resource.mode == .switchbackAcademy,let current=academyLesson,current<7,result.academyLesson==current+1,result.observation.provesPaused else {
                failure = .ownerLost;return retireForTransition()
            }
            academyLesson=current+1
        }else if t.resource.mode == .switchbackAcademy {
            guard result.academyLesson==academyLesson else{failure = .ownerLost;return retireForTransition()}
        }
        #endif
        if previous.preserveRunning && result.freshDrivingLease && result.observation.provesDriving && lifecycle.practiceFocused {
            practice = .running;issue=nil;return reconcileDrawing()
        }
        // Terminal/paused restart explicitly creates a fresh paused grid.
        // No running restart proof means clearly require Resume; an actual
        // unproven live lease is paused before any frame can be scheduled.
        practice = .paused;issue=nil
        if case .terminal = result.observation.phase { return applyPracticeObservation(t.resource,result.observation) }
        if case .interrupted = result.observation.phase { return applyPracticeObservation(t.resource,result.observation) }
        if result.observation.provesPaused { return [] }
        return [.pausePractice(t.resource)]
    }

    func recordedFinished(_ r:NativeStageRun)->[NativeStageEffect] {
        guard accepts(r),r.resource.mode == .recordedPreview else { return [] }
        recordedEnded=true
        // Natural end is not a manual Pause choice. A deliberate Restart
        // still honors the preserved wantsPlayback flag.
        return stopDrawing()
    }
    func frameResourceFailed(_ r:NativeStageRun,reason:NativeStagePreparationFailure)->[NativeStageEffect] {
        guard accepts(r) else { return [] }
        failure=reason;return retireForTransition()
    }

    private func stopDrawing()->[NativeStageEffect] {
        guard let old=run else { return [] }
        run=nil;return [.drawing(old.resource,nil)]
    }
    private func reconcileDrawing()->[NativeStageEffect] {
        guard !closeRequested,let g=resource.readyGeneration,pending==nil else { return stopDrawing() }
        let next:Bool = g.mode == .recordedPreview ? (gate.canDraw && !recordedEnded) :
            (practice == .running && layoutCertified && lifecycle.practiceFocused)
        if !next { return stopDrawing() }
        guard run==nil else { return [] }
        let fresh=NativeStageRun(resource:g,epoch:UUID())
        run=fresh;return [.drawing(g,fresh)]
    }

    var presentation:NativeStagePresentation {
        let status:NativeStageStatus
        if closeRequested { status=resource.generation==nil ? .closed : resourceStatusFallback }
        else if !started { status = .notStarted }
        else {
            switch resource {
            case .none:status=failure.map(NativeStageStatus.unavailable) ?? .notStarted
            case .preparing:status = .preparing
            case .waitingForCancelledPreparation,.retiring:status = .switching
            case .retirementBlocked:status = .cleanupBlocked
            case .ready(let g):
                if let p=pending { status=p.ticket.kind == .resumePractice ? .practiceResuming:.restarting }
                else if g.mode == .recordedPreview {
                    status=recordedEnded ? .recordedComplete : run != nil ? .recordedPlaying : gate.wantsPlayback ? .recordedWaiting:.recordedPaused
                } else {
                    switch practice {
                    case .terminal(let why):status = .practiceTerminal(why)
                    case .interrupted(let why):status = .practiceInterrupted(why)
                    case .running:status = .practiceRunning
                    case .paused:status = lifecycle.practiceFocused && layoutCertified ? .practicePaused:.practiceWaiting
                    }
                }
            }
        }
        return makePresentation(status)
    }
    private var resourceStatusFallback:NativeStageStatus {
        if case .retirementBlocked = resource { return .cleanupBlocked };return .closing
    }
    private func makePresentation(_ status:NativeStageStatus)->NativeStagePresentation {
        var title=selected == .recordedPreview ? "Recorded preview":"ZXC Sport practice"
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
        if selected == .switchbackAcademy {title="Drift Academy"}
        #endif
        var message:String,button:String?=nil,canPlay=false,restart=false,retry=false,cleanup=false
        switch status {
        case .notStarted:message="Not started"
        case .preparing:message="Preparing \(title.lowercased())"
        case .switching:message="Closing previous mode"
        case .cleanupBlocked:message="Previous resources not released";cleanup=true
        case .closing:message="Closing native stage"
        case .closed:message="Stage closed"
        case .unavailable(let reason):
            message=reason == .unavailableBuild ? "Practice unavailable in this build": "\(title) unavailable"
            retry=reason != .unavailableBuild
        case .recordedPlaying:message="Offline · recorded playback";button="Pause";canPlay=true;restart=true
        case .recordedWaiting:message="Offline · waiting for visible stage";button="Pause";canPlay=true;restart=true
        case .recordedPaused:message="Offline · recorded playback paused";button="Play";canPlay=true;restart=true
        case .recordedComplete:message="Recorded run complete";restart=true
        case .practiceWaiting:message="Offline · waiting for controls or focus";button="Resume"
        case .practicePaused:message="Offline · practice paused";button="Resume";canPlay=true;restart=true
        case .practiceResuming:message="Resuming practice"
        case .practiceRunning:message="Offline · practice driving";button="Pause";canPlay=true;restart=true
        case .restarting:message="Restarting \(title.lowercased())"
        case .practiceInterrupted:message="Practice interrupted · Resume";button="Resume";canPlay=lifecycle.practiceFocused && layoutCertified;restart=canPlay
        case .practiceTerminal(let why):
            message="Practice stopped · \(stopLabel(why))";restart=lifecycle.practiceFocused && layoutCertified
            #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
            if why == .academyCompleted{message="Lesson clear"}
            if why == .academyFailed{message="Lesson failed · Retry"}
            #endif
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            if why == .trialFinished{message="Mountain Trial complete"}
            if why == .trialInvalid{message="Mountain Trial not qualified · Retry"}
            #endif
        }
        if issue == .resumeRefused { message="Practice resume unavailable" }
        if issue == .restartRefused { message="Practice restart failed" }
        var canSelect = !closeRequested
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
        if selected == .switchbackAcademy {canSelect=false}
        #endif
        return NativeStagePresentation(mode:selected,status:status,issue:issue,title:title,message:message,playPauseTitle:button,
            canPlayPause:canPlay,canRestart:restart,canRetryPreparation:retry,canRetryCleanup:cleanup,
            canSelectMode:canSelect,canSelectPractice:!closeRequested && admission == .qualifiedRestrictedZxcSport)
    }
    private func stopLabel(_ s:NativeStagePracticeStop)->String {
        switch s {
        case .unsupportedReverse:return "reverse unavailable"
        case .unsupportedTakeoff:return "takeoff unavailable"
        case .unsupportedComponent:return "unported physics"
        case .invalidCommand:return "invalid input"
        case .invalidPose:return "invalid pose"
        #if HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE
        case .academyCompleted:return "lesson clear"
        case .academyFailed:return "lesson failed"
        #endif
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        case .trialFinished:return "event complete"
        case .trialInvalid:return "event not qualified"
        #endif
        }
    }
}
