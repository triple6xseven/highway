# Executed only by prepare.py, against the same immutable selected graph.
n='NativeSoloLaunchGate'
edit(n,'        case restrictedCanyonPractice, boundedCityPreview, qualifiedSolo','''        case restrictedCanyonPractice, boundedCityPreview, qualifiedSolo
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        case restrictedMountainTrial
        #endif''')
edit(n,'            case .qualifiedSolo:return "Solo"','''            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            case .restrictedMountainTrial:return "Local Mountain Trial · stock Sport"
            #endif
            case .qualifiedSolo:return "Solo"''')
edit(n,'            case .qualifiedSolo: break // Future owner-provided qualification, never inferred here.','''            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            case .restrictedMountainTrial:
                guard case let .mountainTrials(p,o)=choice,(o == .practice || o == .attack || o == .slide),p.layout==1,p.direction == .downhill,(0...4).contains(p.index),driver.vehicleID==31,driver.handling == .sport,driver.weather == .clear else{throw NativeSoloLaunchFault.invalidSnapshot}
            #endif
            case .qualifiedSolo: break // Future owner-provided qualification, never inferred here.''')
n='NativeSoloEditionMenuPublication'
edit(n,'            value=try .init(scope:.init(owner:ownerID,revision:revision),sourceRevision:build.sourceRevision,driver:driver,offers:offers)','''            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            for key in Array(offers.keys){if case let .downhill(p)=key {for objective in NativeSoloObjective.allCases{offers[.mountainTrials(p,objective)] = .restrictedMountainTrial}}}
            #endif
            value=try .init(scope:.init(owner:ownerID,revision:revision),sourceRevision:build.sourceRevision,driver:driver,offers:offers)''')
edit(n,'        default:return []\n        }\n        let effects=owner.choose(mode)','''        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        case let (.mountainTrials(p,o),.restrictedMountainTrial) where (0...4).contains(p.index) && p.direction == .downhill && p.layout==1 && NativeSoloObjective.allCases.contains(o):mode = .downhill
        #endif
        default:return []
        }
        let effects=owner.choose(mode)''')
n='NativeDownhillPreparation'
edit(n,'    let lease:NativeEditionLease,route:NativeDownhillPracticeRoute','''    let lease:NativeEditionLease,route:NativeDownhillPracticeRoute
    let objective:NativeSoloObjective
    static func admitsChoice(_ choice:NativeSoloChoice)->Bool {
        switch choice {case .downhill:return true
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        case .mountainTrials:return true
        #endif
        default:return false}
    }''')
edit(n,'        guard lease.mode == .downhill,request.snapshot.offers[request.choice]==request.qualification,','''        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        if case let .mountainTrials(p,o)=request.choice {
            guard lease.mode == .downhill,request.snapshot.offers[request.choice]==request.qualification,request.qualification == .restrictedMountainTrial,
                  let selected=try? NativeDownhillPracticeRoute(index:p.index,layout:p.layout,direction:p.direction.rawValue) else{return nil}
            self.lease=lease;route=selected;objective=o;return
        }
        #endif
        guard lease.mode == .downhill,request.snapshot.offers[request.choice]==request.qualification,''')
edit(n,'self.lease=lease;route=selected\n    }','self.lease=lease;route=selected;objective = .practice\n    }')
n='UnifiedNativeModeApplication'
edit(n,'if case .downhill=request.choice {','if NativeDownhillPreparation.admitsChoice(request.choice) {')
edit(n,'canyon.configureInitialSoloPractice(route:launch.route)','canyon.configureInitialSoloPractice(route:launch.route,objective:launch.objective)')
n='OriginalNativeMenuModel'
edit(n,'        // Future qualified modes remain under the existing owner gate; the','''        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        case let (.mountainTrials(p,o),.restrictedMountainTrial) where p.direction == .downhill && p.layout==1 && (0...4).contains(p.index) && NativeSoloObjective.allCases.contains(o):return choice
        #endif
        // Future qualified modes remain under the existing owner gate; the''')
n='OriginalNativeMenuController'
edit(n,'            fixed.append(text("Events are not yet available in this native build.",11,bold:false,color:OriginalMenuPaint.color(0xc5bcdc)))','''            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            fixed.append(text("Local Mountain Trials available · other events still in development.",11,bold:false,color:OriginalMenuPaint.mint))
            #else
            fixed.append(text("Events are not yet available in this native build.",11,bold:false,color:OriginalMenuPaint.color(0xc5bcdc)))
            #endif''')
edit(n,'            let art=OriginalMenuRouteArt(r,state.direction);art.heightAnchor.constraint(equalToConstant:60).isActive=true;list.addArrangedSubview(art)','''            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            let cards=NativeSoloLaunchSource.routes.filter{(0...4).contains($0.index)}.map { track in
                self.button(track.name,id:"native.solo.trials.route.\\(track.index)",selected:track.index==state.selectedPass){[weak self] in self?.state.selectedPass=track.index;self?.render()}
            }
            list.addArrangedSubview(modalGrid(cards,columns: min(3,l.passColumns)))
            #endif
            let art=OriginalMenuRouteArt(r,state.direction);art.heightAnchor.constraint(equalToConstant:60).isActive=true;list.addArrangedSubview(art)''')
edit(n,'            list.addArrangedSubview(text(state.objective.source.tip,11,bold:false));list.addArrangedSubview(text("Mountain trials not yet available",11,bold:false,color:OriginalMenuPaint.mint))','''            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            let trialTip=state.objective == .attack ? "Beat your local best · Rail hits add 2 s · Ghost display not yet available" : state.objective.source.tip
            list.addArrangedSubview(text(trialTip,11,bold:false));list.addArrangedSubview(text("Stock ZXC Sport · clear · local · experimental grounded challenges",11,bold:false,color:OriginalMenuPaint.mint))
            #else
            list.addArrangedSubview(text(state.objective.source.tip,11,bold:false));list.addArrangedSubview(text("Mountain trials not yet available",11,bold:false,color:OriginalMenuPaint.mint))
            #endif''')
# Distinct success terminal reuses existing explicit retry/exit lease, not an error.
n='NativeStageModeCoordinator'
edit(n,'    case unsupportedReverse, unsupportedTakeoff, unsupportedComponent, invalidCommand, invalidPose','''    case unsupportedReverse, unsupportedTakeoff, unsupportedComponent, invalidCommand, invalidPose
    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
    case trialFinished,trialInvalid
    #endif''')
edit(n,'        case .practiceTerminal(let why):message="Practice stopped · \\(stopLabel(why))";restart=lifecycle.practiceFocused && layoutCertified','''        case .practiceTerminal(let why):
            message="Practice stopped · \\(stopLabel(why))";restart=lifecycle.practiceFocused && layoutCertified
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            if why == .trialFinished{message="Mountain Trial complete"}
            if why == .trialInvalid{message="Mountain Trial not qualified · Retry"}
            #endif''')
edit(n,'        case .invalidPose:return "invalid pose"','''        case .invalidPose:return "invalid pose"
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        case .trialFinished:return "event complete"
        case .trialInvalid:return "event not qualified"
        #endif''')
# Stage-local presentation and verified persistence through the existing owner.
n='CanyonModeStageController'
edit(n,'        var localPB:NativePracticePBOwner?,pbEpoch=UUID(),pendingPB:NativeSoloPassReceipt?,pbStatus:String?','''        var localPB:NativePracticePBOwner?,pbEpoch=UUID(),pendingPB:NativeSoloPassReceipt?,pbStatus:String?
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        var trialEpoch=UUID(),trialStatus:String?,trialSave:Task<Void,Never>?,trialChecking=false
        #endif''')
edit(n,'    private var practiceRoute:NativeDownhillPracticeRoute = .canyon\n    func configureInitialSoloPractice(route:NativeDownhillPracticeRoute = .canyon)->Bool {','''    private var practiceRoute:NativeDownhillPracticeRoute = .canyon
    private var practiceObjective:NativeSoloObjective = .practice
    func configureInitialSoloPractice(route:NativeDownhillPracticeRoute = .canyon,objective:NativeSoloObjective = .practice)->Bool {''')
edit(n,'        practiceRoute=route\n        return true','        practiceRoute=route;practiceObjective=objective\n        return true')
edit(n,'        current.pbEpoch=UUID();current.pendingPB=nil;current.pbStatus=nil\n        current.localPB=try? .init(route:binding.practiceRoute,initial:binding.snapshot.ride)','''        current.pbEpoch=UUID();current.pendingPB=nil;current.pbStatus=nil
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        current.trialSave?.cancel();current.trialSave=nil;current.trialEpoch=UUID();current.trialStatus=nil;current.trialChecking=false
        if practiceObjective != .practice {current.localPB=nil;return}
        #endif
        current.localPB=try? .init(route:binding.practiceRoute,initial:binding.snapshot.ride)''')
edit(n,'        current.localPB?.invalidate();current.pbEpoch=UUID();current.pendingPB=nil','''        current.localPB?.invalidate();current.pbEpoch=UUID();current.pendingPB=nil
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        current.trialSave?.cancel();current.trialSave=nil;current.trialEpoch=UUID()
        if current.trialChecking {
            current.trialChecking=false
            if let result=current.binding?.trial?.result {
                let value=result.objective == .attack ? "\\(result.clock) · \\(result.hits) hits" : "\\(result.score) pts"
                current.trialStatus=value+" · record not saved (interrupted)"
            }
        }
        current.binding?.invalidateTrial()
        #endif''')
edit(n,'    @objc private func restartMode() {\n        let p=coordinator.presentation','''    @objc private func restartMode() {
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        guard slot?.trialChecking != true else{return}
        #endif
        let p=coordinator.presentation''')
edit(n,'    private func closeLocalRecords(){localRecordBoard?.close();localRecordBoard=nil}','''    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
    private func finishTrial(_ current:ResourceSlot,binding:ZxcSportTouchBinding){
        guard current.trialStatus==nil,let run=binding.trial,let result=run.result,slot===current,binding.snapshot.phase == .terminal else{return}
        let resultText=result.objective == .attack ? "\\(result.clock) · \\(result.hits) hits (+\\(2*result.hits)s)" : "\\(result.score) pts · best chain \\(result.bestChain)"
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
    private func closeLocalRecords(){localRecordBoard?.close();localRecordBoard=nil}''')
edit(n,'let binding=try ZxcSportTouchBinding(allowsPracticeBacking:verifiedUpright,allowsPracticeFlight:verifiedUpright,allowsPracticePureRoll:verifiedPureRoll,\n                                                     foregroundGapPolicy:.discardForegroundInterval,practiceRoute:practiceRoute);candidate.binding=binding','''let practice=practiceObjective == .practice
                let binding=try ZxcSportTouchBinding(allowsPracticeBacking:practice && verifiedUpright,allowsPracticeFlight:practice && verifiedUpright,allowsPracticePureRoll:practice && verifiedPureRoll,
                                                     foregroundGapPolicy:practice ? .discardForegroundInterval:.interrupt,practiceRoute:practiceRoute,objective:practiceObjective);candidate.binding=binding''')
edit(n,'        else if frame.state.phase == .terminal || frame.state.phase == .interrupted || frame.disposition == .ignored {invalidatePB(current)}','''        else if frame.state.phase == .terminal || frame.state.phase == .interrupted || frame.disposition == .ignored {
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            if practiceObjective != .practice,frame.state.terminal == .trialFinished {finishTrial(current,binding:binding)}else{invalidatePB(current)}
            #else
            invalidatePB(current)
            #endif
        }''')
edit(n,'            case .invalidPose?:phase = .terminal(.invalidPose)','''            case .invalidPose?:phase = .terminal(.invalidPose)
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            case .trialFinished?:phase = .terminal(.trialFinished)
            case .trialInvalid?:phase = .terminal(.trialInvalid)
            #endif''')
edit(n,'            case .invalidPose:diagnosticEvent(.stoppedPose)','''            case .invalidPose:diagnosticEvent(.stoppedPose)
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            case .trialFinished:break
            case .trialInvalid:diagnosticEvent(.stoppedComponent)
            #endif''')
# Current HUD shows true independent event score/time, never the practice PB.
edit(n,'        let time=lastDecisecond>=0 ? String(format:"%d:%02d.%d",lastDecisecond/600,lastDecisecond/10%60,lastDecisecond%10):nil','''        var time=lastDecisecond>=0 ? String(format:"%d:%02d.%d",lastDecisecond/600,lastDecisecond/10%60,lastDecisecond%10):nil
        var rideTitle=route.text ?? p.title''')
edit(n,'        #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION\n        originalChrome.apply(.init(title:route.text ?? p.title','''        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        if let current=slot,let trial=current.binding?.trial {
            rideTitle=trial.objective.source.label+" · "+practiceRoute.title
            time=NativeDownhillTrialResult.format(trial.ticks+(trial.objective == .attack ? trial.hits*240:0))
            if let status=current.trialStatus{localStatus=status}
            else if trial.objective == .attack {localStatus="Hits \\(trial.hits) · penalty +\\(trial.hits*2)s"+(trial.valid ? "":" · invalid")}
            else{localStatus="Drift \\(trial.score) pts · chain \\(trial.chain) ×\\(trial.multiplier)"+(trial.valid ? "":" · invalid")}
        }
        #endif
        #if HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION
        originalChrome.apply(.init(title:rideTitle''')
edit(n,'originalChrome.setBanner(title:route.text ?? p.title,detail:time)','originalChrome.setBanner(title:rideTitle,detail:time)')
edit(n,'            status:p.message,recording:practiceDiagnostics != nil)','            status:practiceObjective == .practice ? p.message:localStatus,recording:practiceDiagnostics != nil)')
edit(n,'let recordAction:(()->Void)? = slot?.binding == nil ? nil','let recordAction:(()->Void)? = slot?.binding == nil || practiceObjective != .practice ? nil')
# Invalidate only unfinished challenge on real loss, not an already completed receipt.
edit('GroundedRideFrameAdapter','    private(set) var trial:NativeDownhillTrialRun?','''    private(set) var trial:NativeDownhillTrialRun?
    func invalidateTrial(){if trial?.result==nil{trial?.invalidate()}}''')
edit('ZxcSportTouchBinding','    var trial:NativeDownhillTrialRun?{owner.trial}','    var trial:NativeDownhillTrialRun?{owner.trial}\n    func invalidateTrial(){owner.invalidateTrial()}')
# Auto-open the existing real pause/result card after the terminal lease is
# retired; Retry is the original explicit fresh new grid, Resume disabled.
n='CanyonModeStageController'
edit(n,'            requestFrozenFrame(current)\n        }\n    }\n    private func logPracticeClockEvent','''            requestFrozenFrame(current)
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
            if frame.state.terminal == .trialFinished {openOriginalPause()}
            #endif
        }
    }
    private func logPracticeClockEvent''')
edit(n,'            if let status=current.trialStatus{localStatus=status}\n            else if trial.objective == .attack','            if let status=current.trialStatus{localStatus=status}\n            else if !run && trial.result==nil {localStatus=p.message}\n            else if trial.objective == .attack')

# While physically verifying a completed tape, avoid an accidental immediate
# Retry that discards a valid unsaved record. Exit/background remain possible.
n='CanyonModeStageController'
edit(n,'        originalPause?.update(canResume:playPause.isEnabled,canRestart:restart.isEnabled,resumeTitle:',
'''        var retryReady=restart.isEnabled
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        if slot?.trialChecking==true{retryReady=false}
        #endif
        originalPause?.update(canResume:playPause.isEnabled,canRestart:retryReady,resumeTitle:''')
edit(n,'            guard let self,self.restart.isEnabled else{return}\n            self.closeOriginalPause();self.view.setNeedsLayout();self.view.layoutIfNeeded();self.restartMode()',
'''            guard let self,self.restart.isEnabled else{return}
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            guard self.slot?.trialChecking != true else{return}
            #endif
            self.closeOriginalPause();self.view.setNeedsLayout();self.view.layoutIfNeeded();self.restartMode()''')
