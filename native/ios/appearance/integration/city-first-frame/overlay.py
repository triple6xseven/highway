#!/usr/bin/env python3
"""Transfer the existing qualified source gate onto exact garage/startup X44."""
import hashlib,shutil,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[4]
GATE=REPO/'native/ios/solo/live-product-audio/CityFirstPresentationGate.swift'
GATE_SHA='8292681a572d86fcefd940c1123924f0fa8719885f8da2d1a6cd67725d09bde1'
PINS={'CityPracticeStageAdapter.swift':'f7afb5404a78df79a10f505e2c9ad889078f836124198fbacff60fac1531cead',
      'CityModeStageController.swift':'5275c9223bf0f8bcaa2843f1aaeee9ab4b61dbde7528bd16bc5c115ad74638cf',
      'UnifiedNativeModeApplication.swift':'e91f0ba438089c83fee91815a96743f98b1236b61c306cc80f442de413e6ee34'}
def replace(s,a,b):
 if s.count(a)!=1:raise ValueError('owner drift '+a[:120])
 return s.replace(a,b,1)
def adapter(s):
 R=lambda a,b:replace(s,a,b)
 s=R('    private var uploadReady=false','''    private var uploadReady=false
    private var launch=CityDriveLaunchReceipt()
    private(set) var startupStatus="Ready to start City"
    var visibleFrameReady:Bool {launch.shownForCurrentOrLastRun}
    var canStartRun:Bool { !closing && garageFlight==nil && actualFocus && layoutCertified && frames.pending==nil && frames.run==nil }
    private func startStatus(_ value:String){startupStatus=value}''')
 s=R('&& uploadReady && stage.readout.phase == .running','&& uploadReady && frames.run.map{launch.canDrive($0)}==true && stage.readout.phase == .running')
 s=R('private func revokeRun() {input.revoke();frames.stop();previousTimestamp=nil}','private func revokeRun() {input.revoke();frames.stop();previousTimestamp=nil;launch.stop()}')
 s=R('            previousTimestamp=nil;lastIssue=nil\n            if let owner=installedOwner {','''            guard launch.begin(run,tick:stage.readout.snapshot.ticks)else{startStatus("Invalid first-frame scope");fail(.invalidReceipt);return nil}
            previousTimestamp=nil;lastIssue=nil;startStatus("Preparing City Metal")
            if let owner=installedOwner {''')
 s=R('                uploadReady=true\n                guard input.start(run)else{observeStageFailure();return nil}','                uploadReady=true')
 s=R('do {try stage.restart();installedOwner=nil;uploadReady=false;resetView=true;revokeRun();lastIssue=nil','do {try stage.restart();installedOwner=nil;uploadReady=false;resetView=true;revokeRun();launch.restart();startStatus("Ready to start City");lastIssue=nil')
 s=R('''            guard frames.pending==nil else{return}
            do {
                guard try stage.advancedQualificationMetalReady(owner:owner)else{fail(.gpuFailed);return}
                uploadReady=true
                guard input.start(captured) else{observeStageFailure();return}
                refreshControls();previousTimestamp=nil
            }catch{fail(.gpuFailed);return}''','''            if frames.pending != nil {
                switch launch.poll(captured,at:timestamp,uploadReady:false,gpuPending:true) {
                case .uploadTimeout:startStatus("GPU upload timed out; Copy City log");fail(.gpuFailed)
                case .invalidClock:startStatus("Invalid frame clock");fail(.stageUnavailable)
                default:startStatus("Uploading City resources")
                }
                return
            }
            do {
                guard try stage.advancedQualificationMetalReady(owner:owner)else{startStatus("City GPU upload failed");fail(.gpuFailed);return}
                uploadReady=true;previousTimestamp=nil
            }catch{startStatus("City GPU upload failed");fail(.gpuFailed);return}''')
 s=R('''        guard inputEligible,input.currentLease==captured else{pause(reason:.focusLost);return}
        let elapsed:Double
        if !timestamp.isFinite || timestamp<0 {elapsed = .nan}
        else{elapsed=previousTimestamp.map{timestamp-$0} ?? 0}
        previousTimestamp=timestamp''','''        // The initialized Stage is not yet a displayed City. Hold all user
        // input and physics until the exact existing ledger reconciles a
        // real command terminal with its actual drawable presentation.
        if !launch.canDrive(captured) {
            switch launch.poll(captured,at:timestamp,uploadReady:uploadReady,gpuPending:frames.pending != nil) {
            case .wait:startStatus("Waiting for first City frame");return
            case .uploadTimeout:startStatus("GPU upload timed out; Copy City log");fail(.gpuFailed);return
            case .displayTimeout:startStatus("No displayed City frame; Copy City log");fail(.drawableUnavailable);return
            case .invalidClock:startStatus("Invalid frame clock");fail(.stageUnavailable);return
            case .drive:break
            case .draw:
                startStatus("Drawing first City frame")
                do {
                    guard let view=try stage.advancedQualificationFrame(run:captured,dt:0,width:layout.extent.width,height:layout.extent.height),
                          view.stamp.snapshot==stage.readout.snapshot,view.camera.width==layout.extent.width,view.camera.height==layout.extent.height,
                          let submission=try stage.submitAdvancedPreviewDrawable(view,layer:surface.metalLayer,depth:target,
                            completion:{[weak self] terminal in Task { @MainActor in self?.receive(terminal) }},
                            presented:{[weak self] shown in Task { @MainActor in self?.receive(shown) }}) else{
                        startStatus("City source or first draw unavailable; Copy City log");observeStageFailure();return
                    }
                    let identity=submission.commandIdentity
                    guard identity.materialID==view.stamp.materialID,identity.viewID==view.stamp.viewID,
                          frames.submitted(identity,run:captured,ownerID:owner,viewID:view.stamp.viewID,tick:view.stamp.snapshot.ticks),
                          launch.submitted(identity,run:captured,owner:owner) else{startStatus("Invalid first frame receipt");fail(.invalidReceipt);return}
                    lastIssue=nil;emit(.submitted(identity))
                }catch CityStageError.gpuBusy{startStatus("Waiting for City GPU")}
                catch CityStageError.drawableUnavailable{startStatus("Waiting for Metal drawable");issue(.drawableUnavailable)}
                catch{startStatus("First frame: "+String(String(describing:error).prefix(100)));observeStageFailure()}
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
        previousTimestamp=timestamp''')
 s=R('if let shown=actual.presented{emit(.presented(shown))}','if let shown=actual.presented{observeFirstPresentation(shown);emit(.presented(shown))}')
 s=R('if actual.currentRun && !terminal.completed && !closing {fail(.gpuFailed)}','if actual.currentRun && !terminal.completed && !closing {startStatus("City GPU command failed; Copy City log");fail(.gpuFailed)}')
 s=R('    private func receive(_ presentation:CityStageDrawablePresentation) {','''    private func observeFirstPresentation(_ shown:CityStageDrawablePresentation){
        if let captured=frames.run,launch.observe(shown,run:captured){startStatus("First frame displayed")}
    }
    private func receive(_ presentation:CityStageDrawablePresentation) {''')
 s=R('if let actual=frames.presented(presentation){emit(.presented(actual))}','if let actual=frames.presented(presentation){observeFirstPresentation(actual);emit(.presented(actual))}')
 s=R('!reporting && !closing && initialAdmission.editingAllowed && garageFlight==nil && layoutCertified && uploadReady &&','!reporting && !closing && initialAdmission.editingAllowed && launch.garageAfterPause && garageFlight==nil && layoutCertified && uploadReady &&')
 s=R('}catch{observeStageFailure();return nil}\n    }\n    /// Explicit stock restart','}catch{startStatus("City initialization: "+String(String(describing:error).prefix(100)));observeStageFailure();return nil}\n    }\n    /// Explicit stock restart')
 s=R('completion:{[weak self] terminal in Task { @MainActor in self?.receive(terminal) }}) else{observeStageFailure();return nil}', 'completion:{[weak self] terminal in Task { @MainActor in self?.receive(terminal) }}) else{startStatus("City initial resource admission unavailable");observeStageFailure();return nil}')
 s=R('        revokePausedGarage();closing=true;focusGranted=false;input.retire();','        launch.restart();revokePausedGarage();closing=true;focusGranted=false;input.retire();')
 return s

def controller(s):
 R=lambda a,b:replace(s,a,b)
 s=R('    private var focused = false, closing = false','''    private var focused = false, closing = false
    private var initialStart=CityEntryStartIntent()
    private var loadFailure:String?
    func requestInitialCityStart(){
        guard !isViewLoaded,!closing else{return}
        #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC
        guard !heliosRequested else{return}
        #endif
        _=initialStart.request()
    }
    private var initialStartEligible:Bool {
        guard !closing,focused,isViewLoaded,view.window != nil,garageRoute.id==nil,
              let adapter,adapter.canStartRun,!adapter.requiresExplicitStockDrive,play.isEnabled else{return false}
        return true
    }
    private func scheduleInitialStart(){
        let eligible=initialStartEligible
        guard let id=initialStart.schedule(eligible:eligible)else{return}
        Task { @MainActor [weak self] in
            guard let self else{return}
            let eligible=self.initialStartEligible
            guard self.initialStart.consume(id,eligible:eligible)else{return}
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
 s=R('        focused = value\n        if !value { stopClock() }','        if !value {initialStart.cancel()}\n        focused = value\n        if !value { stopClock() }')
 s=R('view.setNeedsLayout(); renderedStatus()\n        }','view.setNeedsLayout(); renderedStatus();scheduleInitialStart()\n        }')
 s=R('guard !closing,garageRoute.id==nil, let adapter else { return }\n        if adapter.activeRun != nil','guard !closing,garageRoute.id==nil, let adapter else { return }\n        initialStart.cancel()\n        if adapter.activeRun != nil')
 s=R('guard !closing,garageRoute.id==nil, link == nil, let adapter, adapter.activeRun == nil else { return }\n        issue = nil','guard !closing,garageRoute.id==nil, link == nil, let adapter, adapter.activeRun == nil else { return }\n        initialStart.cancel()\n        issue = nil')
 s=R('let running = adapter.activeRun != nil, ready = focused && adapter.layoutCertified','let running = adapter.activeRun != nil, ready = focused && adapter.canStartRun')
 s=R('let title = running ? "Pause" : adapter.requiresExplicitStockDrive ? "Stock" : "Resume"','let title = running ? "Pause" : adapter.requiresExplicitStockDrive ? "Stock" : adapter.visibleFrameReady ? "Resume" : "Start"')
 s=R('if let adapter {\n            switch adapter.readout.phase {','if let adapter {\n            if running && !adapter.visibleFrameReady {status=adapter.startupStatus}\n            else {switch adapter.readout.phase {')
 s=R('case .retired:status="Retired"\n            }\n        } else {status="No scene"}','case .retired:status="Retired"\n            }}\n        } else {status=loadFailure ?? "City scene unavailable"}')
 s=R('case .paused:status="Pause"','case .paused(.initial):status="Tap Start"\n            case .paused:status=issue != nil ? adapter.startupStatus:"Pause"')
 s=R('case .refused:status="Limit"','case .refused:status=adapter.startupStatus')
 s=R('if adapter?.garageSaveUnavailable == true {status="Save unavailable · Stock"}','if adapter?.requiresExplicitStockDrive == true {status="Save unavailable · Stock"}')
 s=R('        let performance=currentPerformance()\n        pauseForDiagnostics()\n        do {','''        initialStart.cancel()
        let performance=currentPerformance()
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
 s=R('        let performance=currentPerformance()\n        pauseForDiagnostics()\n        copyLog.setTitle','        initialStart.cancel()\n        let performance=currentPerformance()\n        pauseForDiagnostics()\n        copyLog.setTitle')
 s=R('        pauseForDiagnostics()\n        // Original City reports','        initialStart.cancel();pauseForDiagnostics()\n        // Original City reports')
 s=R('        closing = true; stopClock();','        initialStart.cancel();closing = true; stopClock();')
 return s

def app(s):
 s=replace(s,'city.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=city','city.requestInitialCityStart();city.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=city')
 s=replace(s,'    // provenance are admitted. Child\'s actual internal Resume remains in\n    // charge of simulation; mode selection never resumes a practice run.','    // provenance are admitted. City choice may request one first startup;\n    // actual controls and physics still wait for matched display. Downhill unchanged.')
 return s

def main():
 src,out=map(lambda x:Path(x).resolve(),sys.argv[1:])
 if len(list(src.iterdir()))!=196 or out.exists() or src in out.parents:raise ValueError('exact isolated prior graph required')
 for name,want in PINS.items():
  p=src/name
  if p.is_symlink() or hashlib.sha256(p.read_bytes()).hexdigest()!=want:raise ValueError('source drift '+name)
 if GATE.is_symlink() or hashlib.sha256(GATE.read_bytes()).hexdigest()!=GATE_SHA:raise ValueError('prior X35 gate drift')
 out.mkdir();changes={'CityPracticeStageAdapter.swift':adapter,'CityModeStageController.swift':controller,'UnifiedNativeModeApplication.swift':app}
 for p in src.iterdir():
  if p.is_symlink() or not p.is_file():raise ValueError('unexpected source '+p.name)
  if p.name in changes:(out/p.name).write_text(changes[p.name](p.read_text()))
  else:shutil.copyfile(p,out/p.name)
 shutil.copyfile(GATE,out/GATE.name)
 shutil.copyfile(HERE/'CityDriveLaunchReceipt.swift',out/'CityDriveLaunchReceipt.swift')
 print('ASHLEY_CITY_FIRST_FRAME_GRAPH_PASS sources=198 changedOwners=3 added=2 priorGateExact=true')
if __name__=='__main__':main()
