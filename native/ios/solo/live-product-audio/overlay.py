"""Exact X35 startup-hotfix product overlay. No other owner or flags altered."""
import hashlib,json
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE=HERE.parent/'vehicle-audio'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def replace(s,a,b):
    if s.count(a)!=1:raise ValueError('audio seam drift: '+a[:120])
    return s.replace(a,b,1)
def transform(name,s):
    R=lambda a,b:replace(s,a,b)
    if name=='UnifiedNativeModeApplication.swift':
        s=R('private let owner=NativeModeSwitchOwner()','private let owner=NativeModeSwitchOwner()\n    private let driveAudio=NativeDriveAudioOwner()')
        s=R('let canyon=StageController();canyon.onUnifiedReturn','let canyon=StageController();canyon.driveAudio=driveAudio;canyon.onUnifiedReturn')
        s=R('let city=CityDevController();city.onUnifiedReturn','let city=CityDevController();city.driveAudio=driveAudio;city.startOnFirstAppearance=true;city.onUnifiedReturn')
        s=R('currentPhase=phase','currentPhase=phase\n        if phase != .active {driveAudio.stopAll()}')
        s=R('guard closeCompletion==nil else{return};closeCompletion=completion','guard closeCompletion==nil else{return};closeCompletion=completion;driveAudio.stopAll()')
    elif name=='CityPracticeStage.swift':
        s=R('private var phase:CityStagePhase = .paused(.initial)','private var phase:CityStagePhase = .paused(.initial)\n    var onAudioTick:((CitySessionSnapshot)->Void)?')
        s=R('_=try session.step(batch,lease:session.lease);done+=1','_=try session.step(batch,lease:session.lease);done+=1\n                if let sink=onAudioTick {acceptingFrame=true;sink(session.snapshot);acceptingFrame=false}')
    elif name=='CityPracticeStageAdapter.swift':
        s=R('var readout:CityStageReadout {stage.readout}','''var readout:CityStageReadout {stage.readout}
    var onAudioTick:((CitySessionSnapshot)->Void)? {
        get {stage.onAudioTick}
        set {stage.onAudioTick=newValue}
    }
    var onAudioStop:(()->Void)?''')
        s=R('private func revokeRun() {input.revoke();frames.stop();previousTimestamp=nil}','private func revokeRun() {onAudioStop?();input.revoke();frames.stop();previousTimestamp=nil}')
        s=R('closing=true;focusGranted=false;input.retire();','onAudioStop?();stage.onAudioTick=nil;onAudioStop=nil;closing=true;focusGranted=false;input.retire();')
    elif name=='CityModeStageController.swift':
        s=R('private var adapter: CityPracticeStageAdapter?','''private var adapter: CityPracticeStageAdapter?
    var driveAudio:NativeDriveAudioOwner?
    private var audioLease:NativeDriveAudioOwner.Lease?
    private func stopAudio(){driveAudio?.stop(audioLease);audioLease=nil}''')
        s=R('adapter = candidate','''adapter = candidate
            candidate.onAudioTick={[weak self] state in
                guard let self,let lease=self.audioLease else{return}
                self.driveAudio?.sample(NativeDriveAudioProjection.city(state),lease:lease)
            }
            candidate.onAudioStop={[weak self] in self?.stopAudio()}''')
        s=R('private func stopClock() { link?.invalidate(); link = nil }','private func stopClock() { stopAudio();link?.invalidate(); link = nil }')
        s=R('guard focused, link == nil, let run = adapter.resume() else { renderedStatus(); return }','guard focused, link == nil, let run = adapter.resume() else { renderedStatus(); return }\n        audioLease=driveAudio?.begin(.city)')
    elif name=='GroundedRideFrameAdapter.swift':
        s=R('func frame(at monotonicSeconds: Double, lease: GroundedFrameLease) -> GroundedRideFrame {','func frame(at monotonicSeconds: Double, lease: GroundedFrameLease, onCommitted:((GroundedRideSnapshot,GroundedRidePose)->Void)?=nil) -> GroundedRideFrame {')
        s=R('ride = candidate; pose = nextPose; committed += 1','ride = candidate; pose = nextPose; committed += 1\n                    onCommitted?(ride.snapshot,pose)')
    elif name=='ZxcSportTouchBinding.swift':
        s=R('func frame(at monotonicSeconds: Double, lease: GroundedFrameLease) -> GroundedRideFrame {','func frame(at monotonicSeconds: Double, lease: GroundedFrameLease, onCommitted:((GroundedRideSnapshot,GroundedRidePose)->Void)?=nil) -> GroundedRideFrame {')
        s=R('return owner.frame(at:monotonicSeconds,lease:lease)','return owner.frame(at:monotonicSeconds,lease:lease,onCommitted:onCommitted)')
    elif name=='CanyonModeStageController.swift':
        s=R('private var scheduledRun: NativeStageRun?','''var driveAudio:NativeDriveAudioOwner?
    private var audioLease:NativeDriveAudioOwner.Lease?
    private func stopDriveAudio(){driveAudio?.stop(audioLease);audioLease=nil}
    private var scheduledRun: NativeStageRun?''')
        s=R('let generation=current.generation\n            renderer.onRestrictedLiveFailure','audioLease=driveAudio?.begin(.downhill)\n            let generation=current.generation\n            renderer.onRestrictedLiveFailure')
        s=R('guard slot === current else { return }\n        practiceDiagnostics?.active(false','guard slot === current else { return }\n        stopDriveAudio()\n        practiceDiagnostics?.active(false')
        s=R('let frame=binding.frame(at:link.timestamp,lease:lease)','''let frame=binding.frame(at:link.timestamp,lease:lease,onCommitted:{[weak self] snapshot,pose in
            guard let self,let audioLease=self.audioLease else{return}
            self.driveAudio?.sample(NativeDriveAudioProjection.downhill(snapshot,pose:pose),lease:audioLease)
        })''')
        s=R('if !preserve { binding.pause();state=binding.snapshot }','stopDriveAudio()\n        if preserve {audioLease=driveAudio?.begin(.downhill)}\n        else { binding.pause();state=binding.snapshot }')
    return city_start_transform(name,s)

def city_start_transform(name,s):
    R=lambda a,b:replace(s,a,b)
    if name=='CityPracticeStageAdapter.swift':
        s=R('private var uploadReady=false','''private var uploadReady=false
    private var first=CityFirstPresentationGate()
    private(set) var startupStatus="Ready to start City"
    var visibleFrameReady:Bool {first.hasDisplayed}
    var canStartRun:Bool {actualFocus && layoutCertified && frames.pending==nil && frames.run==nil}
    private func startStatus(_ value:String){startupStatus=value}''')
        s=R('&& uploadReady && stage.readout.phase == .running','&& uploadReady && first.hasDisplayed && stage.readout.phase == .running')
        s=R('onAudioStop?();input.revoke();frames.stop();previousTimestamp=nil','onAudioStop?();input.revoke();frames.stop();previousTimestamp=nil;first.reset()')
        s=R('previousTimestamp=nil;lastIssue=nil','previousTimestamp=nil;lastIssue=nil;first.reset();startStatus("Preparing City Metal")')
        s=R('uploadReady=true\n                guard input.start(run)else{observeStageFailure();return nil}','uploadReady=true')
        s=R('uploadReady=true\n                guard input.start(captured) else{observeStageFailure();return}\n                refreshControls();previousTimestamp=nil','uploadReady=true;previousTimestamp=nil')
        # Observe upload timeout even while waiting for the real command.
        s=R('guard frames.pending==nil else{return}\n            do {','''if frames.pending != nil {
                if first.poll(at:timestamp,uploadReady:false,gpuPending:true) == .uploadTimeout {
                    startStatus("GPU upload timed out; Copy City log");fail(.gpuFailed)
                }else{startStatus("Uploading City resources")}
                return
            }
            do {''')
        a='''        guard inputEligible,input.currentLease==captured else{pause(reason:.focusLost);return}
        let elapsed:Double
        if !timestamp.isFinite || timestamp<0 {elapsed = .nan}
        else{elapsed=previousTimestamp.map{timestamp-$0} ?? 0}
        previousTimestamp=timestamp'''
        b='''        // The Stage run was explicitly requested by City selection/Resume,
        // but the input/physics owner remains inert until its real first
        // drawable has both completed and been displayed.
        if !first.hasDisplayed {
            switch first.poll(at:timestamp,uploadReady:uploadReady,gpuPending:frames.pending != nil) {
            case .wait:startStatus("Waiting for first City frame");return
            case .uploadTimeout:startStatus("GPU upload timed out; Copy City log");fail(.gpuFailed);return
            case .displayTimeout:startStatus("No displayed City frame; Copy City log");fail(.drawableUnavailable);return
            case .invalidClock:startStatus("Invalid frame clock");fail(.stageUnavailable);return
            case .drive:break
            case .draw:
                startStatus("Drawing first City frame")
                do{
                    guard let view=try stage.advancedQualificationFrame(run:captured,dt:0,width:layout.extent.width,height:layout.extent.height),
                          view.stamp.snapshot==stage.readout.snapshot,
                          let submission=try stage.submitAdvancedPreviewDrawable(view,layer:surface.metalLayer,depth:target,
                            completion:{[weak self] terminal in Task { @MainActor in self?.receive(terminal) }},
                            presented:{[weak self] shown in Task { @MainActor in self?.receive(shown) }}) else{
                        startStatus("City source or first draw unavailable; Copy City log");observeStageFailure();return
                    }
                    let identity=submission.commandIdentity
                    guard identity.materialID==view.stamp.materialID,identity.viewID==view.stamp.viewID,
                          frames.submitted(identity,run:captured,ownerID:owner,viewID:view.stamp.viewID,tick:view.stamp.snapshot.ticks),
                          first.submitted(identity.id) else{startStatus("Invalid first frame receipt");fail(.invalidReceipt);return}
                    emit(.submitted(identity))
                }catch CityStageError.drawableUnavailable{
                    startStatus("Waiting for Metal drawable");issue(.drawableUnavailable)
                }catch{
                    startStatus("First frame: "+String(String(describing:error).prefix(100)));observeStageFailure()
                }
                return
            }
        }
        if input.currentLease==nil {
            guard input.start(captured)else{startStatus("Controls not ready");observeStageFailure();return}
            refreshControls();previousTimestamp=nil;startStatus("City driving")
        }
        guard inputEligible,input.currentLease==captured else{pause(reason:.focusLost);return}
        let elapsed:Double
        switch CityForegroundInterval.classify(previous:previousTimestamp,current:timestamp,cap:CityPracticeStage.maxCallbackGap) {
        case .invalid:elapsed = .nan
        case .step(let seconds,_):elapsed=seconds
        }
        previousTimestamp=timestamp'''
        s=R(a,b)
        s=R('if let shown=actual.presented{emit(.presented(shown))}','if let shown=actual.presented{observeFirstPresentation(shown);emit(.presented(shown))}')
        s=R('if let actual=frames.presented(presentation){emit(.presented(actual))}','if let actual=frames.presented(presentation){observeFirstPresentation(actual);emit(.presented(actual))}')
        s=R('    private func receive(_ presentation:CityStageDrawablePresentation) {','''    private func observeFirstPresentation(_ shown:CityStageDrawablePresentation){
        if first.displayed(shown.identity.id,time:shown.presentedTime){startStatus("First frame displayed")}
    }
    private func receive(_ presentation:CityStageDrawablePresentation) {''')
        # Report actual typed stage error at init rather than swallowing it.
        s=R('}catch{observeStageFailure();return nil}\n    }\n    /// Explicit stock restart','}catch{startStatus("City initialization: "+String(String(describing:error).prefix(100)));observeStageFailure();return nil}\n    }\n    /// Explicit stock restart')
        s=R('private func fail(_ value:Issue) {pause(reason:.user);issue(value)}','private func fail(_ value:Issue) {pause(reason:.user);issue(value)}')
    elif name=='CityModeStageController.swift':
        s=R('private var focused = false, closing = false','''private var focused = false, closing = false
    var startOnFirstAppearance=false
    private var initialStartQueued=false
    private var loadFailure:String?
    private func scheduleInitialStart(){
        guard startOnFirstAppearance,!initialStartQueued,!closing,focused,isViewLoaded,view.window != nil,
              let adapter,adapter.canStartRun,play.isEnabled else{return}
        initialStartQueued=true
        DispatchQueue.main.async{[weak self] in
            guard let self else{return}
            self.initialStartQueued=false
            guard self.startOnFirstAppearance,!self.closing,self.focused,self.view.window != nil,
                  self.adapter?.canStartRun==true,self.play.isEnabled else{return}
            self.startOnFirstAppearance=false
            self.toggleRun()
        }
    }
    override func viewDidAppear(_ animated:Bool){
        super.viewDidAppear(animated)
        view.setNeedsLayout();view.layoutIfNeeded();renderedStatus();scheduleInitialStart()
    }''')
        s=R('view.backgroundColor = .black','view.backgroundColor = UIColor(red:0.045,green:0.025,blue:0.10,alpha:1)')
        s=R('} catch {diagnostics.phase(.assetsUnavailable);refreshDiagnosticHUD()}','} catch {loadFailure="City assets: "+String(String(describing:error).prefix(100));diagnostics.phase(.assetsUnavailable);refreshDiagnosticHUD()}')
        s=R('if adapter.activeRun == nil { stopClock() }\n        renderedStatus()','if adapter.activeRun == nil { stopClock() }\n        renderedStatus();scheduleInitialStart()')
        s=R('if isViewLoaded { view.setNeedsLayout(); renderedStatus() }','if isViewLoaded { view.setNeedsLayout(); renderedStatus();scheduleInitialStart() }')
        s=R('guard !closing, let adapter else { return }\n        if adapter.activeRun != nil','guard !closing, let adapter else { return }\n        startOnFirstAppearance=false\n        if adapter.activeRun != nil')
        s=R('let running = adapter.activeRun != nil, ready = focused && adapter.layoutCertified','let running = adapter.activeRun != nil, ready = focused && adapter.canStartRun')
        s=R('let title = running ? "Pause" : "Resume"','let title = running ? "Pause" : "Start"')
        s=R('if let adapter {\n            switch adapter.readout.phase {','if let adapter {\n            if running && !adapter.visibleFrameReady {status=adapter.startupStatus}\n            else {switch adapter.readout.phase {')
        s=R('case .retired:status="Retired"\n            }\n        } else {status="No scene"}','case .retired:status="Retired"\n            }}\n        } else {status=loadFailure ?? "City scene unavailable"}')
        s=R('let message=build.hud+"\\nFPS "', 'let message=build.hud+"\\nFPS "') if False else s
        # Always expose the actual stage failure within the same stable HUD envelope.
        s=R('case .paused:status="Pause"','case .paused(.initial):status="Tap Start"\n            case .paused:status=issue != nil ? adapter.startupStatus:"Pause"')
        s=R('case .refused:status="Limit"','case .refused:status=adapter.startupStatus')
        s=R('let performance=currentPerformance()\n        pauseForDiagnostics()\n        do {','''let performance=currentPerformance()
        let cityStartStatus=adapter?.startupStatus ?? loadFailure ?? "City unavailable"
        let cityFrameShown=adapter?.visibleFrameReady ?? false
        let actualTick=adapter?.readout.snapshot.ticks
        let observedTick=lastPresentedTick
        pauseForDiagnostics()
        do {''')
        s=R('try CityX33PreviewDiagnosticUI.copy(data);unifiedReportCopied=true','''var exported=data
            if var augmented=(try? JSONSerialization.jsonObject(with:data)) as? [String:Any] {
                var startup:[String:Any]=["status":cityStartStatus,"firstFrameDisplayed":cityFrameShown]
                if let actualTick{startup["committedTick"]=actualTick}
                if let observedTick{startup["lastPresentedTick"]=observedTick}
                augmented["cityStartup"]=startup
                if let safe=try? JSONSerialization.data(withJSONObject:augmented,options:[.sortedKeys]){exported=safe}
            }
            try CityX33PreviewDiagnosticUI.copy(exported);unifiedReportCopied=true''')
        s=R('metrics.terminal(evidenceKey(terminal.identity),success:terminal.completed,gpuMilliseconds:terminal.gpuMilliseconds)\n        case .layoutCertified(false)','metrics.terminal(evidenceKey(terminal.identity),success:terminal.completed,gpuMilliseconds:terminal.gpuMilliseconds)\n            Task { @MainActor [weak self] in self?.renderedStatus() }\n        case .layoutCertified(false)')
        s=R('closing = true; stopClock();','startOnFirstAppearance=false;closing = true; stopClock();')
    return s

def apply(paths,out):
    expected=json.loads((HERE/'Preimages.json').read_text())
    paths=[Path(p) for p in paths]
    if len(paths)!=152 or len({p.name for p in paths})!=152:raise ValueError('X35 input inventory drift')
    by={p.name:p for p in paths}
    for name,h in expected.items():
        p=by[name]
        if p.is_symlink() or sha(p)!=h:raise ValueError('wrong audio source preimage: '+name)
    out.mkdir()
    for name in expected:
        p=by[name];(out/name).write_text(transform(name,p.read_text()))
    sources=[out/p.name if p.name in expected else p for p in paths]
    names=['VehicleVoice.swift','VehicleVoice.generated.swift','VehicleRoadAudio.swift','VehicleAudioSession.swift','VehicleAudioDSP.swift','VehicleAudioSource.swift']
    sources += [BASE/n for n in names]+[HERE/'NativeDriveAudioTelemetry.swift',HERE/'NativeDriveAudioOwner.swift',HERE/'CityFirstPresentationGate.swift']
    if len(sources)!=161 or len({p.name for p in sources})!=161:raise ValueError('competing audio ownership')
    print('LIVE_X35_AUDIO_GRAPH_PASS',len(sources),'existing application entries unchanged')
    return sources

if __name__=='__main__':
    import sys
    apply(sorted(Path(sys.argv[1]).glob('*.swift')),Path(sys.argv[2]))
