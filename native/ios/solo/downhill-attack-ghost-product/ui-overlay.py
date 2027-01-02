n='CanyonModeStageController'
# The original chooser disables both Start and Retry while verifying a
# saved opponent; do not allow repeated Retry to discard the current check.
edit(n,'        restart.isEnabled=p.canRestart || p.canRetryPreparation || p.canRetryCleanup','''        restart.isEnabled=p.canRestart || p.canRetryPreparation || p.canRetryCleanup
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if slot?.ghostChecking==true{restart.isEnabled=false}
        #endif''')
edit(n,'        if slot?.trialChecking==true{retryReady=false}','''        if slot?.trialChecking==true{retryReady=false}
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        if slot?.ghostChecking==true{retryReady=false}
        #endif''')
edit(n,'            guard self.slot?.trialChecking != true else{return}','''            guard self.slot?.trialChecking != true else{return}
            #if HIGHWAY_NATIVE_ATTACK_GHOST
            guard self.slot?.ghostChecking != true else{return}
            #endif''')
edit(n,'        guard slot?.trialChecking != true else{return}','''        guard slot?.trialChecking != true else{return}
        #if HIGHWAY_NATIVE_ATTACK_GHOST
        guard slot?.ghostChecking != true else{return}
        #endif''')
n='OriginalNativeMenuController'
edit(n,'            let trialTip=state.objective == .attack ? "Beat your local best · Rail hits add 2 s · Ghost display not yet available" : state.objective.source.tip','''            #if HIGHWAY_NATIVE_ATTACK_GHOST
            let trialTip=state.objective == .attack ? "Race your verified local best · Rail hits add 2 s · Saved ghost when available" : state.objective.source.tip
            #else
            let trialTip=state.objective == .attack ? "Beat your local best · Rail hits add 2 s · Ghost display not yet available" : state.objective.source.tip
            #endif''')

# Ghost has no role in Drift Challenge, and focus invalidity is explicit.
n='CanyonModeStageController'
edit(n,'        current.ghostAttempted=true;current.ghostStatus="Solo · ghost interrupted";current.binding?.clearAttackGhost()','''        current.ghostAttempted=true
        current.ghostStatus=practiceObjective == .attack ? "Solo · ghost interrupted":nil
        current.binding?.clearAttackGhost()''')
edit(n,'            if !run && trial.result==nil,let ghostStatus=current.ghostStatus{localStatus=ghostStatus}','            if trial.objective == .attack && !run && trial.result==nil,let ghostStatus=current.ghostStatus{localStatus=ghostStatus}')
edit(n,'                localStatus=current.ghostStatus ?? p.message','''                if !trial.valid {localStatus="Invalid run · Restart to record"}
                else if trial.objective == .attack {localStatus=current.ghostStatus ?? p.message}
                else {localStatus=p.message}''')
# The Pause overlay deliberately suppresses layout measurement; on real
# focus return request a fresh qualified non-driving draw so a pre-loss
# submitted ghost frame cannot remain behind the overlay.
edit(n,'        if actual.practiceFocused { view.setNeedsLayout() }','''        if actual.practiceFocused {
            view.setNeedsLayout()
            #if HIGHWAY_NATIVE_ATTACK_GHOST && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
            if !prior.practiceFocused,practiceObjective == .attack,originalPause != nil,let current=slot {
                requestFrozenFrame(current,force:true)
            }
            #endif
        }''')
