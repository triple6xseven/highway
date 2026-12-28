import Foundation

@main
@MainActor
enum NativeStageCoordinatorChecks {
    struct Failure: Error,CustomStringConvertible { let description:String }
    static let foreground=NativeStageLifecycle(foreground:true,processActive:true,sceneActive:true,visible:true)
    static let hidden=NativeStageLifecycle(foreground:true,processActive:true,sceneActive:true,visible:false)
    static let inactive=NativeStageLifecycle(foreground:true,processActive:false,sceneActive:false,visible:true)
    static let background=NativeStageLifecycle(foreground:false,processActive:false,sceneActive:false,visible:true)
    static let paused=NativeStagePracticeObservation(phase:.paused,layoutCertified:true,hasFrameLease:false)
    static let unavailable=NativeStagePracticeObservation(phase:.paused,layoutCertified:false,hasFrameLease:false)
    static let driving=NativeStagePracticeObservation(phase:.driving,layoutCertified:true,hasFrameLease:true)
    static let drained=NativeStageRetirementResult.drained(NativeStageDrainEvidence(preparationSettled:true,callbacksRetired:true,bindingRetired:true,submittedWorkDrained:true,ownedResourcesReleased:true))
    static let partialDrain=NativeStageRetirementResult.drained(NativeStageDrainEvidence(preparationSettled:true,callbacksRetired:true,bindingRetired:true,submittedWorkDrained:false,ownedResourcesReleased:true))
    static func require(_ yes:@autoclosure ()->Bool,_ why:String) throws { if !yes() { throw Failure(description:why) } }
    static func onlyPrepare(_ effects:[NativeStageEffect]) throws -> NativeStageResource {
        guard effects.count==1,case .prepare(let g) = effects[0] else { throw Failure(description:"expected prep: \(effects)") };return g
    }
    static func retirement(_ effects:[NativeStageEffect]) throws -> NativeStageRetirement {
        guard case .retire(let t)? = effects.last else { throw Failure(description:"expected retire: \(effects)") };return t
    }
    static func drawing(_ effects:[NativeStageEffect]) throws -> NativeStageRun {
        guard effects.count==1,case .drawing(let g,let r?) = effects[0],r.resource==g else { throw Failure(description:"expected run: \(effects)") };return r
    }
    static func operation(_ effects:[NativeStageEffect],kind:NativeStageOperationKind) throws -> NativeStageOperation {
        guard let last=effects.last else { throw Failure(description:"expected op") }
        let t:NativeStageOperation
        switch last {
        case .resumePractice(let op),.resetRecorded(let op),.resetPractice(let op,_):t=op
        default:throw Failure(description:"wrong operation: \(effects)")
        }
        try require(t.kind==kind,"wrong op kind")
        return t
    }
    static func newPractice()->NativeStageModeCoordinator { NativeStageModeCoordinator(practiceAdmission:.qualifiedRestrictedZxcSport) }
    static func readyPractice(_ c:NativeStageModeCoordinator) throws -> NativeStageResource {
        try require(c.select(.zxcSportPractice).isEmpty,"selection before start performs work")
        try require(c.updateLifecycle(foreground).isEmpty,"early gain work")
        let g=try onlyPrepare(c.start())
        try require(g.mode == .zxcSportPractice && c.prepared(g,result:.readyPaused)==[.practiceLifecycle(g,foreground:true,focused:true)],"prepared practice auto-draw or wrong lifecycle")
        try require(c.activeRun==nil && c.presentation.status == .practiceWaiting && c.userResume().isEmpty,"uncertified controls resumed")
        try require(c.practiceLayoutObserved(g,paused).isEmpty && c.presentation.status == .practicePaused,"layout alone resumed")
        return g
    }
    static func resume(_ c:NativeStageModeCoordinator) throws -> NativeStageRun {
        let t=try operation(c.userResume(),kind:.resumePractice)
        try require(c.permitsOperation(t) && c.activeRun==nil,"Resume request prematurely activated")
        let r=try drawing(c.practiceResumed(t,result:NativeStagePracticeResumeResult(resumed:true,observation:driving)))
        try require(c.accepts(r) && !c.permitsOperation(t),"Resume acknowledgment not consumed")
        return r
    }

    static func main() throws {
        try recordedLifecycleAndChoice()
        try cancelledPrepareAndUniqueDrain()
        try failureNoFallback()
        try explicitPracticeResumeAndFocus()
        try terminalAndVoluntaryRestart()
        try staleOperationsAndClose()
        try contradictionAndRuntimeFailure()
        try repeatedSwitches()
        print("Native stage coordinator: 8 deterministic groups; exact preparation/retirement/run/operation receipts, recorded choice, explicit practice Resume and stop/reset semantics")
    }

    static func recordedLifecycleAndChoice() throws {
        let c=newPractice(),g=try onlyPrepare(c.start())
        try require(g.mode == .recordedPreview && c.start().isEmpty && c.permitsPreparation(g) && c.activeRun==nil,"duplicate/default start")
        try require(c.prepared(g,result:.readyPaused).isEmpty && c.presentation.status == .recordedWaiting,"hidden preview drove")
        let a=try drawing(c.updateLifecycle(foreground));try require(c.presentation.status == .recordedPlaying && c.accepts(a),"foreground preview gate")
        try require(c.updateLifecycle(background)==[.drawing(g,nil)] && !c.accepts(a) && c.activeRun==nil,"preview did not stop on actual background")
        let b=try drawing(c.updateLifecycle(foreground));try require(b != a,"preview lifecycle reused run epoch")
        try require(c.userPause()==[.drawing(g,nil)] && c.presentation.status == .recordedPaused,"manual preview pause")
        try require(c.updateLifecycle(hidden).isEmpty && c.updateLifecycle(foreground).isEmpty && c.activeRun==nil,"lifecycle overrode manual pause")
        let reset=try operation(c.userRestart(),kind:.restartRecorded)
        try require(c.recordedReset(reset,succeeded:true).isEmpty && c.presentation.status == .recordedPaused,"recorded Restart lost paused choice")
        let active=try drawing(c.userResume())
        try require(c.recordedFinished(b).isEmpty && c.accepts(active),"old recorded finish stopped new run")
        try require(c.recordedFinished(active)==[.drawing(g,nil)] && c.presentation.status == .recordedComplete,"natural endpoint not retired")
        let restart=try operation(c.userRestart(),kind:.restartRecorded)
        let after=try drawing(c.recordedReset(restart,succeeded:true));try require(after != active && c.accepts(after),"natural endpoint Restart did not preserve wanted playback")
        let quit=c.close();let t=try retirement(quit)
        try require(quit.first == .drawing(g,nil) && c.retired(t,result:drained).isEmpty && c.isRetired,"close recorded")
        // Switching away destroys the recorded resource, not the user's
        // earlier deliberate Pause choice. Returning needs explicit Play.
        let choice=newPractice();_ = choice.updateLifecycle(foreground)
        let original=try onlyPrepare(choice.start());_ = try drawing(choice.prepared(original,result:.readyPaused));_ = choice.userPause()
        let practice=try onlyPrepare(choice.retired(try retirement(choice.select(.zxcSportPractice)),result:drained))
        _ = choice.prepared(practice,result:.readyPaused)
        let restored=try onlyPrepare(choice.retired(try retirement(choice.select(.recordedPreview)),result:drained))
        try require(restored != original && choice.prepared(restored,result:.readyPaused).isEmpty && choice.presentation.status == .recordedPaused,"return to recorded lost manual Pause choice")
        _ = try drawing(choice.userResume());_ = choice.retired(try retirement(choice.close()),result:drained)
    }

    static func cancelledPrepareAndUniqueDrain() throws {
        let c=newPractice(),a=try onlyPrepare(c.start())
        try require(c.select(.zxcSportPractice)==[.cancelPreparation(a)] && c.permitsCancellation(a) && !c.permitsPreparation(a),"old prepare not cancelled")
        try require(c.select(.recordedPreview).isEmpty && c.outstandingResource==a,"A-B-A allocated before old prepare settled")
        let stranger=newPractice(),other=try onlyPrepare(stranger.start())
        _ = stranger.close();let foreign=try retirement(stranger.prepared(other,result:.cancelled))
        try require(c.retired(foreign,result:drained).isEmpty && c.outstandingResource==a,"foreign early drain admitted")
        // Actual old prepare may still succeed after cancellation. That
        // result must never activate/adopt it, but needs real old cleanup.
        let firstRetire=try retirement(c.prepared(a,result:.readyPaused))
        try require(c.activeRun==nil && c.presentation.status == .switching && c.permitsRetirement(firstRetire),"late prepare adopted")
        try require(c.prepared(a,result:.readyPaused).isEmpty && c.retired(firstRetire,result:partialDrain).isEmpty && c.presentation.status == .cleanupBlocked,"duplicate prepare / partial drain failure")
        try require(c.select(.zxcSportPractice).isEmpty && c.select(.recordedPreview).isEmpty && c.outstandingResource==a && c.activeRun==nil,"blocked cleanup allocated")
        var secondRetire=try retirement(c.retryCleanup())
        try require(secondRetire != firstRetire && !c.permitsRetirement(firstRetire) && c.permitsRetirement(secondRetire),"retry cleanup reused attempt")
        try require(c.retired(firstRetire,result:drained).isEmpty && c.outstandingResource==a,"stale successful teardown released new attempt")
        for missing in [0,1,2,4] {
            let partial=NativeStageDrainEvidence(preparationSettled:missing != 0,callbacksRetired:missing != 1,bindingRetired:missing != 2,submittedWorkDrained:true,ownedResourcesReleased:missing != 4)
            let oldAttempt=secondRetire
            try require(c.retired(oldAttempt,result:.drained(partial)).isEmpty && c.outstandingResource==a && c.presentation.status == .cleanupBlocked,"partial cleanup field \(missing) admitted")
            secondRetire=try retirement(c.retryCleanup())
            try require(secondRetire != oldAttempt && c.retired(oldAttempt,result:drained).isEmpty,"stale retry ack accepted")
        }
        let fresh=try onlyPrepare(c.retired(secondRetire,result:drained))
        try require(fresh != a && fresh.mode == .recordedPreview && c.prepared(a,result:.readyPaused).isEmpty && c.retired(secondRetire,result:drained).isEmpty,"fresh recorded generation not isolated")
        _ = c.close();let t=try retirement(c.prepared(fresh,result:.cancelled));_ = c.retired(t,result:drained)
    }

    static func failureNoFallback() throws {
        let c=newPractice();try require(c.updateLifecycle(foreground).isEmpty,"early lifecycle")
        let recorded=try onlyPrepare(c.start());_ = try drawing(c.prepared(recorded,result:.readyPaused))
        let switching=c.select(.zxcSportPractice);let old=try retirement(switching)
        try require(switching.first == .drawing(recorded,nil) && c.activeRun==nil,"old display not revoked before cleanup")
        let practice=try onlyPrepare(c.retired(old,result:drained));try require(practice.mode == .zxcSportPractice,"wrong target")
        let failed=try retirement(c.prepared(practice,result:.failed(.invalidScene)))
        try require(c.retryPreparation().isEmpty && c.outstandingResource==practice && c.activeRun==nil,"Retry during partial resource cleanup")
        try require(c.retired(failed,result:drained).isEmpty && c.outstandingResource==nil && c.currentMode == .zxcSportPractice && c.presentation.status == .unavailable(.invalidScene),"practice failure silently fell back")
        try require(c.select(.zxcSportPractice).isEmpty && c.userResume().isEmpty && c.presentation.canRetryPreparation,"implicit retry or resume")
        let retry=try onlyPrepare(c.retryPreparation());try require(retry.mode == .zxcSportPractice && retry != practice,"explicit Retry wrong generation")
        _ = c.close();let retire=try retirement(c.prepared(retry,result:.cancelled));_ = c.retired(retire,result:drained)
        let shippedDefault=NativeStageModeCoordinator()
        try require(shippedDefault.select(.zxcSportPractice).isEmpty && shippedDefault.start().isEmpty && shippedDefault.currentMode == .zxcSportPractice && shippedDefault.presentation.status == .unavailable(.unavailableBuild) && !shippedDefault.presentation.canSelectPractice,"unqualified practice admitted or mislabeled recorded")
        try require(shippedDefault.retryPreparation().isEmpty,"unqualified Retry allocated")
        let fallbackOnlyByUser=try onlyPrepare(shippedDefault.select(.recordedPreview))
        try require(fallbackOnlyByUser.mode == .recordedPreview,"explicit recorded selection failed")
        _ = shippedDefault.close();let t=try retirement(shippedDefault.prepared(fallbackOnlyByUser,result:.cancelled));_ = shippedDefault.retired(t,result:drained)
    }

    static func explicitPracticeResumeAndFocus() throws {
        let c=newPractice(),g=try readyPractice(c)
        let refused=try operation(c.userResume(),kind:.resumePractice)
        try require(c.practiceResumed(refused,result:NativeStagePracticeResumeResult(resumed:false,observation:paused)).isEmpty && c.presentation.issue == .resumeRefused && c.activeRun==nil,"refused Resume became drawing")
        try require(c.practiceResumed(refused,result:NativeStagePracticeResumeResult(resumed:true,observation:driving)).isEmpty,"duplicate successful Resume accepted")
        let a=try resume(c)
        try require(c.practiceLayoutObserved(g,driving).isEmpty && c.accepts(a),"valid same-coordinate owner observation caused arbitrary pause")
        let stopped=c.updateLifecycle(inactive)
        try require(stopped == [.drawing(g,nil),.practiceLifecycle(g,foreground:true,focused:false)] && !c.accepts(a),"actual focus loss")
        try require(c.updateLifecycle(foreground)==[.practiceLifecycle(g,foreground:true,focused:true)] && c.activeRun==nil && c.presentation.status == .practicePaused,"focus gain auto-resumed")
        let b=try resume(c)
        try require(c.practiceFrameObserved(a,NativeStagePracticeObservation(phase:.terminal(.unsupportedReverse),layoutCertified:true,hasFrameLease:false)).isEmpty && c.accepts(b),"stale terminal stopped fresh run")
        try require(c.practiceLayoutObserved(g,unavailable)==[.drawing(g,nil)] && c.presentation.status == .practiceWaiting && c.activeRun==nil,"actual layout loss retained draw")
        try require(c.practiceLayoutObserved(g,paused).isEmpty && c.activeRun==nil && c.presentation.status == .practicePaused,"layout recovery auto-resumed")
        // A real touch-observer capture loss may not change UIKit's coarse
        // lifecycle booleans; support explicit fresh actual focus evidence
        // without granting a run or allowing a hidden-stage claim.
        try require(c.revalidatePracticeFocus(g,actual:hidden).isEmpty && c.activeRun==nil,"ineligible focus refresh")
        try require(c.revalidatePracticeFocus(g,actual:foreground)==[.practiceLifecycle(g,foreground:true,focused:true)] && c.activeRun==nil && c.presentation.status == .practicePaused,"coarse-state-equal focus evidence implicitly resumed")
        let fresh=try resume(c)
        try require(c.revalidatePracticeFocus(g,actual:foreground).isEmpty,"arbitrary focus refresh while driving")
        let vis=c.updateLifecycle(hidden)
        try require(vis==[.drawing(g,nil),.practiceLifecycle(g,foreground:true,focused:false)] && !c.accepts(fresh),"stage invisible still runs")
        try require(c.updateLifecycle(background)==[.practiceLifecycle(g,foreground:false,focused:false)] && c.updateLifecycle(foreground)==[.practiceLifecycle(g,foreground:true,focused:true)] && c.activeRun==nil,"background foreground revived")
        let last=try resume(c)
        try require(c.practiceFrameObserved(last,driving).isEmpty && c.accepts(last),"no invented performance cutoff")
        _ = c.retired(try retirement(c.close()),result:drained)
    }

    static func terminalAndVoluntaryRestart() throws {
        let c=newPractice(),g=try readyPractice(c),r=try resume(c)
        let terminal=NativeStagePracticeObservation(phase:.terminal(.unsupportedTakeoff),layoutCertified:true,hasFrameLease:false)
        try require(c.practiceFrameObserved(r,terminal)==[.drawing(g,nil)] && c.presentation.status == .practiceTerminal(.unsupportedTakeoff) && c.userResume().isEmpty && c.currentMode == .zxcSportPractice,"unsupported stop auto resume/fallback")
        try require(c.revalidatePracticeFocus(g,actual:foreground)==[.practiceLifecycle(g,foreground:true,focused:true)] && c.presentation.status == .practiceTerminal(.unsupportedTakeoff) && c.activeRun==nil && c.userResume().isEmpty,"terminal actual focus refresh became Resume or removed reason")
        let resetEffects=c.userRestart(),reset=try operation(resetEffects,kind:.restartPractice)
        try require(resetEffects==[.resetPractice(reset,preserveRunning:false)],"terminal restart preserved running")
        try require(c.practiceReset(reset,result:NativeStagePracticeResetResult(resetSucceeded:true,atFreshGrid:true,freshDrivingLease:false,observation:paused)).isEmpty && c.presentation.status == .practicePaused && c.activeRun==nil,"terminal fresh paused restart auto-resumed")
        let afterTerminal=try resume(c)
        _ = c.practiceFrameObserved(afterTerminal,terminal)
        let second=try operation(c.userRestart(),kind:.restartPractice)
        // Terminated reset must be paused, even if raw binding.reset gave a
        // new driving lease. The coordinator explicitly refuses to draw it.
        try require(c.practiceReset(second,result:NativeStagePracticeResetResult(resetSucceeded:true,atFreshGrid:true,freshDrivingLease:true,observation:driving))==[.pausePractice(g)] && c.presentation.status == .practicePaused && c.activeRun==nil,"terminal reset implicitly started")
        let r2=try resume(c)
        let voluntaryEffects=c.userRestart(),voluntary=try operation(voluntaryEffects,kind:.restartPractice)
        try require(voluntaryEffects==[.drawing(g,nil),.resetPractice(voluntary,preserveRunning:true)] && !c.accepts(r2),"voluntary driving reset lost intent/ticket")
        let r3=try drawing(c.practiceReset(voluntary,result:NativeStagePracticeResetResult(resetSucceeded:true,atFreshGrid:true,freshDrivingLease:true,observation:driving)))
        try require(r3 != r2 && r3.resource==g && c.accepts(r3) && c.presentation.status == .practiceRunning,"fresh proven voluntary restart arbitrarily paused")
        let unproven=try operation(c.userRestart(),kind:.restartPractice)
        try require(c.practiceReset(unproven,result:NativeStagePracticeResetResult(resetSucceeded:true,atFreshGrid:true,freshDrivingLease:false,observation:driving))==[.pausePractice(g)] && c.activeRun==nil && c.presentation.status == .practicePaused,"unproven running lease accepted")
        let r4=try resume(c)
        let bad=try operation(c.userRestart(),kind:.restartPractice)
        try require(c.practiceReset(bad,result:NativeStagePracticeResetResult(resetSucceeded:false,atFreshGrid:false,freshDrivingLease:false,observation:driving))==[.pausePractice(g)] && c.presentation.issue == .restartRefused && c.activeRun==nil && !c.accepts(r4),"failed reset silently reused old run")
        let r5=try resume(c)
        let interrupt=NativeStagePracticeObservation(phase:.interrupted(.longInterval),layoutCertified:true,hasFrameLease:false)
        try require(c.practiceFrameObserved(r5,interrupt)==[.drawing(g,nil)] && c.presentation.status == .practiceInterrupted(.longInterval),"actual core interruption ignored")
        _ = try resume(c)
        _ = c.retired(try retirement(c.close()),result:drained)
    }

    static func staleOperationsAndClose() throws {
        let c=newPractice(),g=try readyPractice(c)
        let a=try operation(c.userResume(),kind:.resumePractice)
        try require(c.updateLifecycle(background)==[.practiceLifecycle(g,foreground:false,focused:false)] && !c.permitsOperation(a),"loss retained pending Resume")
        try require(c.practiceResumed(a,result:NativeStagePracticeResumeResult(resumed:true,observation:driving)).isEmpty && c.activeRun==nil,"stale success after background")
        _ = c.updateLifecycle(foreground)
        let b=try operation(c.userResume(),kind:.resumePractice)
        try require(c.userPause()==[.pausePractice(g)] && !c.permitsOperation(b),"user Pause failed to cancel pending Resume")
        try require(c.practiceResumed(b,result:NativeStagePracticeResumeResult(resumed:true,observation:driving)).isEmpty && c.activeRun==nil,"late resume overrode Pause")
        let layoutPending=try operation(c.userResume(),kind:.resumePractice)
        try require(c.practiceLayoutObserved(g,unavailable).isEmpty && !c.permitsOperation(layoutPending),"layout loss retained pending Resume")
        try require(c.practiceResumed(layoutPending,result:NativeStagePracticeResumeResult(resumed:true,observation:driving)).isEmpty && c.activeRun==nil,"stale Resume after layout loss")
        try require(c.practiceLayoutObserved(g,paused).isEmpty && c.activeRun==nil,"layout recovery auto-resume")
        let active=try resume(c)
        let voluntary=try operation(c.userRestart(),kind:.restartPractice)
        let switching=try retirement(c.select(.recordedPreview))
        try require(!c.permitsOperation(voluntary) && c.practiceReset(voluntary,result:NativeStagePracticeResetResult(resetSucceeded:true,atFreshGrid:true,freshDrivingLease:true,observation:driving)).isEmpty && !c.accepts(active),"old reset adopted after mode selection")
        let recorded=try onlyPrepare(c.retired(switching,result:drained))
        try require(c.practiceLayoutObserved(g,driving).isEmpty && c.practiceFrameObserved(active,driving).isEmpty,"stale old mode geometry/frame")
        try require(c.close()==[.cancelPreparation(recorded)] && !c.isRetired && c.presentation.status == .closing,"close while prepare erroneously retired early")
        try require(c.select(.zxcSportPractice).isEmpty && c.updateLifecycle(foreground).isEmpty && c.start().isEmpty,"late close gains/selection")
        let retire=try retirement(c.prepared(recorded,result:.readyPaused))
        try require(c.retired(retire,result:.blocked).isEmpty && !c.isRetired && c.presentation.status == .cleanupBlocked,"failed close cleanup lost old owner")
        let retry=try retirement(c.retryCleanup())
        try require(c.retired(retire,result:drained).isEmpty && !c.isRetired,"stale close cleanup accepted")
        try require(c.retired(retry,result:drained).isEmpty && c.isRetired && c.presentation.status == .closed && c.outstandingResource==nil && c.activeRun==nil,"close final cleanup")
    }

    static func contradictionAndRuntimeFailure() throws {
        let c=newPractice(),g=try readyPractice(c)
        // An owner unexpectedly claims a driving lease without our explicit
        // Resume. It must not start a scheduler or be adopted by layout.
        try require(c.practiceLayoutObserved(g,driving)==[.pausePractice(g)] && c.activeRun==nil,"layout observation granted live driving")
        let r=try resume(c)
        let impossible=NativeStagePracticeObservation(phase:.terminal(.invalidPose),layoutCertified:true,hasFrameLease:true)
        let failEffects=c.practiceFrameObserved(r,impossible),retire=try retirement(failEffects)
        try require(failEffects.first == .drawing(g,nil) && c.activeRun==nil && !c.accepts(r),"contradictory terminal lease not retired")
        try require(c.retired(retire,result:drained).isEmpty && c.presentation.status == .unavailable(.ownerLost) && c.currentMode == .zxcSportPractice,"contradictory owner silently recovered")
        let p=try onlyPrepare(c.retryPreparation());_ = c.prepared(p,result:.readyPaused);_ = c.practiceLayoutObserved(p,paused)
        let active=try resume(c)
        try require(c.frameResourceFailed(r,reason:.invalidScene).isEmpty && c.accepts(active),"stale resource failure affected current frame")
        let bad=try retirement(c.frameResourceFailed(active,reason:.invalidScene))
        try require(c.retired(bad,result:drained).isEmpty && c.presentation.status == .unavailable(.invalidScene) && c.outstandingResource==nil,"actual resource failure fallback")
        _ = c.close()
    }

    static func repeatedSwitches() throws {
        let c=newPractice();_ = c.updateLifecycle(foreground)
        var gen=try onlyPrepare(c.start())
        var seen=Set<NativeStageResource>([gen])
        for i in 0..<128 {
            let effects=c.prepared(gen,result:.readyPaused)
            if gen.mode == .recordedPreview { _ = try drawing(effects) }
            else {
                try require(effects==[.practiceLifecycle(gen,foreground:true,focused:true)] && c.activeRun==nil,"fresh practice auto-started at switch \(i)")
                _ = c.practiceLayoutObserved(gen,paused);_ = try resume(c)
            }
            let oldRun=c.activeRun!,oldGen=gen
            let next:NativeStageMode=gen.mode == .recordedPreview ? .zxcSportPractice:.recordedPreview
            let switchEffects=c.select(next),retire=try retirement(switchEffects)
            try require(switchEffects.first == .drawing(oldGen,nil) && c.outstandingResource==oldGen && c.prepared(oldGen,result:.readyPaused).isEmpty && !c.accepts(oldRun),"switch reused resource/run \(i)")
            gen=try onlyPrepare(c.retired(retire,result:drained))
            try require(seen.insert(gen).inserted && c.outstandingResource==gen && c.retired(retire,result:drained).isEmpty && c.activeRun==nil,"generation reuse/early activation \(i)")
        }
        try require(seen.count==129,"generation coverage")
        _ = c.close();let cleanup=try retirement(c.prepared(gen,result:.cancelled));_ = c.retired(cleanup,result:drained)
        try require(c.isRetired,"stress cleanup")
    }
}
