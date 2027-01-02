# Executed by prepare.py in its isolated exact r6 source graph only.
n='ZxcSportTouchBinding'
edit(n,'    var trial:NativeDownhillTrialRun?{owner.trial}','''    var trial:NativeDownhillTrialRun?{owner.trial}
    #if HIGHWAY_NATIVE_ATTACK_GHOST
    private var attackGhost:NativeDownhillGhostTrace?
    func clearAttackGhost(){attackGhost=nil}
    func installAttackGhost(_ trace:NativeDownhillGhostTrace,tape:NativeSoloAttackTape)->Bool {
        let state=owner.snapshot
        guard attachment == .attached,eligible,state.phase == .paused,!state.ride.history.started,state.ride.history.ticks==0,
              let trial=owner.trial,trial.objective == .attack,trial.valid,trial.scope==trace.scope,trace.matches(tape),attackGhost==nil else{return false}
        attackGhost=trace;return true
    }
    func ghostSample(for state:GroundedRideFrameState)->NativeDownhillGhostPose? {
        guard state.phase != .inactive, state.foreground,state.focused,let trial=owner.trial,trial.objective == .attack,trial.valid,
              state.ride.history.ticks==trial.ticks else{return nil}
        return attackGhost?.sample(committedTick:state.ride.history.ticks,scope:trial.scope)
    }
    #endif''')
edit(n,'    func backgrounded() {\n        guard attachment != .retired else { return }','''    func backgrounded() {
        guard attachment != .retired else { return }
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        clearAttackGhost()
        #endif''')
edit(n,'    func focusLost() {\n        guard attachment != .retired else { return }','''    func focusLost() {
        guard attachment != .retired else { return }
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        clearAttackGhost()
        #endif''')
edit(n,'    func reset() throws {\n        guard eligible else { throw Failure.unavailable }\n        try owner.reset()','''    func reset() throws {
        guard eligible else { throw Failure.unavailable }
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        clearAttackGhost()
        #endif
        try owner.reset()''')
edit(n,'    func leave() {\n        guard attachment != .retired else { return }','''    func leave() {
        guard attachment != .retired else { return }
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        clearAttackGhost()
        #endif''')
n='CanyonModeStageController'
edit(n,'        var trialEpoch=UUID(),trialStatus:String?,trialSave:Task<Void,Never>?,trialChecking=false','''        var trialEpoch=UUID(),trialStatus:String?,trialSave:Task<Void,Never>?,trialChecking=false
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        var ghostEpoch=UUID(),ghostCheck:Task<Void,Never>?,ghostChecking=false,ghostAttempted=false,ghostStatus:String?
        #endif''')
edit(n,'        if practiceObjective != .practice {current.localPB=nil;return}','''        #if HIGHWAY_NATIVE_ATTACK_GHOST
        current.ghostCheck?.cancel();current.ghostCheck=nil;current.ghostEpoch=UUID();current.ghostChecking=false;current.ghostAttempted=false;current.ghostStatus=nil
        binding.clearAttackGhost()
        #endif
        if practiceObjective != .practice {current.localPB=nil;return}''')
edit(n,'        current.binding?.invalidateTrial()','''        #if HIGHWAY_NATIVE_ATTACK_GHOST
        current.ghostCheck?.cancel();current.ghostCheck=nil;current.ghostEpoch=UUID();current.ghostChecking=false
        current.ghostAttempted=true;current.ghostStatus="Solo · ghost interrupted";current.binding?.clearAttackGhost()
        #endif
        current.binding?.invalidateTrial()''')
edit(n,'    private func finishTrial(_ current:ResourceSlot,binding:ZxcSportTouchBinding){','''    #if HIGHWAY_NATIVE_ATTACK_GHOST
    private func prepareAttackGhostIfEligible(){
        guard !closing,practiceObjective == .attack,let current=slot,coordinator.isReady(current.generation),!current.ghostAttempted,
              let binding=current.binding,binding.hasCertifiedLayout,actualLifecycle.practiceFocused,
              let trial=binding.trial,trial.objective == .attack,trial.valid,trial.ticks==0,
              binding.snapshot.phase == .paused else{return}
        current.ghostAttempted=true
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
    private func finishTrial(_ current:ResourceSlot,binding:ZxcSportTouchBinding){''')
# Never leave a ghost-cancellation spinner if layout invalidates during a
# yielded verification while focus itself was not lost. Fresh Retry rechecks.
edit(n,'        let p=coordinator.presentation\n        guard p != lastPresentation else { return }','''        let p=coordinator.presentation
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        let checkingBefore=slot?.ghostChecking
        if let current=slot,current.ghostChecking,current.binding?.hasCertifiedLayout != true {
            current.ghostCheck?.cancel();current.ghostCheck=nil;current.ghostEpoch=UUID();current.ghostChecking=false;current.ghostStatus="Solo · ghost interrupted"
        }
        prepareAttackGhostIfEligible()
        if checkingBefore != slot?.ghostChecking{lastPresentation=nil}
        #endif
        guard p != lastPresentation else { return }''')
edit(n,'        playPause.isEnabled=ready && p.canPlayPause','''        playPause.isEnabled=ready && p.canPlayPause
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if slot?.ghostChecking==true{playPause.isEnabled=false}
        #endif''')
edit(n,'        let success=binding.resume()','''        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if current.ghostChecking {
            apply(coordinator.practiceResumed(op,result:NativeStagePracticeResumeResult(resumed:false,observation:observation(binding))));return
        }
        #endif
        let success=binding.resume()''')
# A fresh competitive retry pauses for the current checked opponent before
# accepting any player input, even if a legacy running restart was requested.
edit(n,'        let preserve=preserveRunning && freshGrid && freshLease && state.phase == .driving && binding.hasCertifiedLayout && actualLifecycle.practiceFocused','''        var preserve=preserveRunning && freshGrid && freshLease && state.phase == .driving && binding.hasCertifiedLayout && actualLifecycle.practiceFocused
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if practiceObjective == .attack{preserve=false}
        #endif''')
edit(n,'            guard revalidateActualPracticeFocus() else { return }\n            apply(coordinator.userResume())','''            guard revalidateActualPracticeFocus() else { return }
            #if HIGHWAY_NATIVE_ATTACK_GHOST
            prepareAttackGhostIfEligible()
            guard slot?.ghostChecking != true else{lastPresentation=nil;refreshChrome();return}
            #endif
            apply(coordinator.userResume())''')
edit(n,'            if let status=current.trialStatus{localStatus=status}','''            #if HIGHWAY_NATIVE_ATTACK_GHOST
            if !run && trial.result==nil,let ghostStatus=current.ghostStatus{localStatus=ghostStatus}
            #endif
            if let status=current.trialStatus{localStatus=status}''')
# Avoid overwriting the initial checking/record status by old paused message.
edit(n,'            else if !run && trial.result==nil {localStatus=p.message}','''            else if !run && trial.result==nil {
                #if HIGHWAY_NATIVE_ATTACK_GHOST
                localStatus=current.ghostStatus ?? p.message
                #else
                localStatus=p.message
                #endif
            }''')
