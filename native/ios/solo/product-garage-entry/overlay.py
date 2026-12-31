"""Direct main-menu entry to the same frozen City garage, no new mode."""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
BASE='008fff2f129e41999bab7fa78ffb89c9119cc7f41a5bc98ffa7a164310481983'
def digest(files):return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('owner seam drift '+a)
 return s.replace(a,b,1)
def transform(files):
 if len(files)!=310 or digest(files)!=BASE:raise ValueError('exact released Build45 graph required')
 out=dict(files)
 def patch(n,ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 patch('NativeSoloEditionMenuPublication.swift',[
 ('    mutating func revoke(){value=nil}', '''    /// Garage uses the already-qualified bounded City resource owner. No
    /// separate application or fourth driving choice, and no fabricated
    /// launch receipt for a stale snapshot.
    mutating func admitGarage(_ snapshot:NativeSoloLaunchSnapshot,eligible:Bool,owner:NativeModeSwitchOwner)->[NativeEditionEffect] {
        guard let current=current(eligible:eligible,owner:owner),current==snapshot,
              current.offers[.city] == .boundedCityPreview else{return []}
        let effects=owner.choose(.city)
        guard effects.count==1,case .prepare(let lease)=effects[0],lease.mode == .city else{revoke();return []}
        revoke();return effects
    }
    mutating func revoke(){value=nil}''')])
 patch('UnifiedNativeModeApplication.swift',[
 ('let controller=NativeSoloMenuController(gate:soloGate,requestSettings:', 'let controller=NativeSoloMenuController(gate:soloGate,requestGarage:{[weak self] snapshot in self?.admitGarage(snapshot) ?? false},requestSettings:'),
 ('    private func admitCatalog(_ request:', '''    private func admitGarage(_ snapshot:NativeSoloLaunchSnapshot)->Bool {
        let effects=menuPublication.admitGarage(snapshot,eligible:catalogEligible,owner:owner)
        guard effects.count==1,case .prepare(let lease)=effects[0],lease.mode == .city else{return false}
        revokeCatalog();apply(effects,garageLaunch:lease);return true
    }
    private func admitCatalog(_ request:'''),
 ('private func apply(_ effects:[NativeEditionEffect]){','private func apply(_ effects:[NativeEditionEffect],garageLaunch:NativeEditionLease?=nil){'),
 ('                    city.configureHeliosDiagnostic(CityHeliosDiagnosticRequestX42.parse(ProcessInfo.processInfo.arguments))','                    if garageLaunch != lease {city.configureHeliosDiagnostic(CityHeliosDiagnosticRequestX42.parse(ProcessInfo.processInfo.arguments))}'),
 ('                    city.requestInitialCityStart();city.onUnifiedReturn=', '                    if garageLaunch==lease {city.requestInitialGarage()}else{city.requestInitialCityStart()};city.onUnifiedReturn=')])
 patch('NativeSoloMenuController.swift',[
 ('launch.insert(button("Garage",id:"native.solo.garage")','launch.insert(button("Garage","Body and Finish · ZXC mobile",id:"native.solo.garage")')])
 patch('CityDriveLaunchReceipt.swift',[
 ('    private(set) var shownForCurrentOrLastRun=false','    private(set) var shownForCurrentOrLastRun=false\n    private(set) var isGaragePreview=false'),
 ('mutating func begin(_ next:CityStageRun,tick:Int)->Bool {','mutating func begin(_ next:CityStageRun,tick:Int,garagePreview:Bool=false)->Bool {'),
 ('guard run==nil,tick>=0 else{return false}','guard run==nil,tick>=0,(!garagePreview || tick==0) else{return false}'),
 ('gate.reset();run=next;firstTick=tick;command=nil;shownForCurrentOrLastRun=false;return true','gate.reset();run=next;firstTick=tick;command=nil;shownForCurrentOrLastRun=false;isGaragePreview=garagePreview;return true'),
 ('{run==captured && gate.hasDisplayed}','{run==captured && gate.hasDisplayed && !isGaragePreview}'),
 ('gate.reset();run=nil;firstTick=nil;command=nil}','gate.reset();run=nil;firstTick=nil;command=nil;isGaragePreview=false}')])
 patch('CityPracticeStageAdapter.swift',[
 ('guard launch.begin(run,tick:stage.readout.snapshot.ticks)else','guard launch.begin(run,tick:stage.readout.snapshot.ticks,garagePreview:garagePreview)else'),
 ('func resume(allowUnsavedStock:Bool=false)->CityStageRun?', 'func resume(allowUnsavedStock:Bool=false,garagePreview:Bool=false)->CityStageRun?'),
 ('        guard initialAdmission.authorize(explicitStock:allowUnsavedStock)else{return nil}', '''        guard !garagePreview || (initialAdmission.editingAllowed && !allowUnsavedStock && stage.readout.snapshot.ticks==0),
              initialAdmission.authorize(explicitStock:allowUnsavedStock)else{return nil}'''),
 ('            previousTimestamp=nil;drawCadence.reset();lastIssue=nil;startStatus("Preparing City Metal")',
  '            previousTimestamp=nil;drawCadence.reset();lastIssue=nil;startStatus(garagePreview ? "Preparing Garage Metal":"Preparing City Metal")'),
 ('        if input.currentLease==nil {','''        // The garage may never fall through into physical advance, even
        // if a display callback or focus transition was delayed.
        guard !launch.isGaragePreview else{fail(.invalidReceipt);return}
        if input.currentLease==nil {'''),
 ('        if let captured=frames.run,launch.observe(shown,run:captured){startStatus("First frame displayed")}', '''        guard let captured=frames.run,launch.observe(shown,run:captured)else{return}
        startStatus("First frame displayed")
        if launch.isGaragePreview {
            // Actual command terminal and positive presentation have both
            // reconciled. Freeze synchronously before the next display
            // callback; no touch lease, audio lease, or physics tick.
            guard frames.pending==nil,shown.identity.tick==0,stage.readout.snapshot.ticks==0,
                  stage.pause(run:captured,reason:.user)else{fail(.invalidReceipt);return}
            revokeRun();refreshControls();reportReadout()
            startStatus("Garage ready")
        }'''),
 ('!reporting && !closing && initialAdmission.editingAllowed && launch.garageAfterPause',
  '!reporting && !closing && stage.readout.phase == .paused(.user) && initialAdmission.editingAllowed && launch.garageAfterPause')])
 patch('CityModeStageController.swift',[
 ('    private var initialStart=CityEntryStartIntent()', '''    private var initialStart=CityEntryStartIntent()
    private var garageEntry=NativeGarageMenuEntry()
    func requestInitialGarage(){
        guard !isViewLoaded,!closing,garageEntry.request() else{return}
        _=initialStart.request()
    }'''),
 ('              let adapter,adapter.canStartRun,!adapter.requiresExplicitStockDrive,play.isEnabled else{return false}',
  '''              let adapter,adapter.canStartRun,!adapter.requiresExplicitStockDrive else{return false}
        if garageEntry.dedicated {return garageEntry.phase == .waiting && !adapter.garageSaveUnavailable}
        guard play.isEnabled else{return false}'''),
 ('            self.toggleRun()','''            if self.garageEntry.dedicated {
                guard self.garageEntry.begin()else{return}
                self.startCityRun(garagePreview:true)
                if self.adapter?.activeRun==nil{self.garageEntry.cancel();self.renderedStatus()}
            }else{self.toggleRun()}'''),
 ('if !value {initialStart.cancel()}','if !value {initialStart.cancel();garageEntry.cancel()}'),
 ('        guard !closing,garageRoute.id==nil, let adapter else { return }','        guard !closing,!garageEntry.dedicated,garageRoute.id==nil, let adapter else { return }'),
 ('        // An explicit labelled Stock action is the only permission to\n        // drive without an unreadable saved appearance. No disk repair.',
 '''        startCityRun(garagePreview:false)
    }
    private func startCityRun(garagePreview:Bool){
        guard let adapter,!closing,garageRoute.id==nil,garagePreview==garageEntry.dedicated else{return}
        // An explicit labelled Stock action is the only permission to
        // drive without an unreadable saved appearance. No disk repair.'''),
 ('guard let run=adapter.resume(allowUnsavedStock:explicitStock)else','guard let run=adapter.resume(allowUnsavedStock:!garagePreview && explicitStock,garagePreview:garagePreview)else'),
 ('guard !closing,garageRoute.id==nil, link == nil, let adapter, adapter.activeRun == nil else','guard !closing,!garageEntry.dedicated,garageRoute.id==nil, link == nil, let adapter, adapter.activeRun == nil else'),
 ('        if adapter.activeRun != run { stopClock(); renderedStatus(); return }','        if adapter.activeRun != run { if garageEntry.phase == .rendering && !adapter.visibleFrameReady {garageEntry.cancel()};stopClock(); renderedStatus(); return }'),
 ('            metrics.presented(evidenceKey(frame.identity),at:frame.presentedTime)', '''            metrics.presented(evidenceKey(frame.identity),at:frame.presentedTime)
            if garageEntry.phase == .rendering {
                // Receipt callback itself is facts-only. UIKit mount must
                // occur after the actual source adapter finished pausing.
                Task { @MainActor [weak self] in self?.openInitialGarageAfterDisplay() }
            }'''),
 ('        play.isEnabled = running || (ready && canResume)\n        reset.isEnabled = ready && !running',
  '        play.isEnabled = !garageEntry.dedicated && (running || (ready && canResume))\n        reset.isEnabled = !garageEntry.dedicated && ready && !running'),
 ('        if adapter?.requiresExplicitStockDrive == true {status="Save unavailable · Stock"}',
 '''        if adapter?.requiresExplicitStockDrive == true {status="Save unavailable · Stock"}
        if garageEntry.dedicated {
            if adapter?.garageSaveUnavailable == true {status="Garage save unavailable · no changes"}
            else if garageEntry.phase == .waiting || garageEntry.phase == .rendering {status=adapter?.startupStatus ?? "Preparing Garage"}
            else if adapter?.canOpenPausedGarage == true {status="Garage · choose Body or Finish"}
            else {status="Garage interrupted · return to Modes"}
        }'''),
 ('        initialStart.cancel();pauseForDiagnostics()','        initialStart.cancel();garageEntry.cancel();pauseForDiagnostics()'),
 ('        initialStart.cancel();closing = true;','        initialStart.cancel();garageEntry.cancel();closing = true;'),
 ('    private func openGarage(body:Bool) {','''    private func openInitialGarageAfterDisplay(){
        let eligible = !closing && focused && viewIfLoaded?.window != nil && garageRoute.id==nil &&
            adapter?.canOpenPausedGarage == true && adapter?.readout.snapshot.ticks==0
        guard garageEntry.displayed(eligible:eligible)else{renderedStatus();return}
        stopClock();openGarage(body:true)
    }
    private func openGarage(body:Bool) {'''),
 ('        initialStart.cancel()\n        let performance=currentPerformance()\n        pauseForDiagnostics()', '        initialStart.cancel();garageEntry.cancel()\n        let performance=currentPerformance()\n        pauseForDiagnostics()'),
 ('        initialStart.cancel()\n        let performance=currentPerformance()\n        let cityStartStatus=', '        initialStart.cancel();garageEntry.cancel()\n        let performance=currentPerformance()\n        let cityStartStatus=')])
 # copy log uses a second occurrence with additional code; cancel pending on both paths.
 # The exact patch above is deliberately checked for uniqueness.
 out['NativeGarageMenuEntry.swift']=(HERE/'NativeGarageMenuEntry.swift').read_bytes()
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:])
 if b.exists():raise ValueError('fresh output required')
 out=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_GARAGE_ENTRY_GRAPH_PASS inputs='+str(len(out))+' graphSHA='+digest(out)+' noNewMode=true physicsUnchanged=true')
