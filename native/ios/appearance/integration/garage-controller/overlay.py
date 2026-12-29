#!/usr/bin/env python3
"""Compose the real X44 controller onto the measured paused garage adapter."""
import hashlib,shutil,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
PINS={'CityPracticeStageAdapter.swift':'e228d000e221ecdc788e4fb0e177e694fe3722b85de874d147531e9363de652a',
      'CityModeStageController.swift':'682c970f0e6b6b24cdb9e53d3d1afe0d85501a7cbdf0b8ddace8dac9dd049f55'}
def replace(s,a,b):
 if s.count(a)!=1:raise ValueError('owner drift: '+a)
 return s.replace(a,b,1)
def adapter(s):
 s=replace(s,'    private var garageFlight:GarageFlight?', '''    private var garageFlight:GarageFlight?
    var onPausedGarageChange:(()->Void)?
    private func notifyGarageChange() {
        Task { @MainActor [weak self] in self?.onPausedGarageChange?() }
    }''')
 s=replace(s,'    var pausedGarageOpen:Bool {garageFlight != nil}', '''    var pausedGarageOpen:Bool {garageFlight != nil}
    var pausedGarageLayout:NativeGarageLandscapePreview? {garageFlight?.previewLayout}
    var pausedGarageRevoked:Bool {garageFlight?.revoked==true}
    var canOpenPausedGarage:Bool {
        !reporting && !closing && garageFlight==nil && layoutCertified && uploadReady &&
        frames.pending==nil && installedOwner != nil && preview != nil && garageExtent() != nil
    }
    var canRetryPausedGarage:Bool {
        guard garageScopeCurrent(),let g=garageFlight,let fault=g.pump.fault else{return false}
        return frames.pending==nil && g.pump.canReleaseScope && fault != .invalidReceipt && fault != .invalidClock
    }
    func revokeGarageForController(){revokePausedGarage()}''')
 s=replace(s,'    private func submitGarage(_ g:GarageFlight) {','    private func submitGarage(_ g:GarageFlight) {\n        defer {notifyGarageChange()}')
 s=replace(s,'if g.pump.checkDeadline(at:CACurrentMediaTime()){self.issue(.drawableUnavailable)}','if g.pump.checkDeadline(at:CACurrentMediaTime()){self.issue(.drawableUnavailable);self.notifyGarageChange()}')
 for sig in ['    private func receiveGarage(_ terminal:CityStageCommandCompletion)->Bool {','    private func receiveGarage(_ presented:CityStageDrawablePresentation)->Bool {']:
  # Only notify for actual matching garage command; no driving-frame task allocations.
  pos=s.index(sig);start=s.index('\n',s.index('else{return false}',pos));s=s[:start]+'\n        defer {notifyGarageChange()}'+s[start:]
 s=replace(s,'g.revoked=true;g.deadline?.cancel();g.pump.retire()','g.revoked=true;g.deadline?.cancel();g.pump.retire();notifyGarageChange()')
 return s
def controller(s):
 s=replace(s,'    private var adapter: CityPracticeStageAdapter?', '''    private var adapter: CityPracticeStageAdapter?
    private let garageButton=UIButton(type:.system),garageRetry=UIButton(type:.system),garageLeave=UIButton(type:.system)
    private var garageRoute=NativeGarageRouteLifetime()
    private var garageHost:ZxcNativeGarageHost?
    private weak var garagePanel:UIView?
    private var garageOrbitView:UIView?,garageToolbar:UIStackView?
    private var garageYaw:Double=0,garagePanStart:Double=0
    private var garageExitTicket:UUID?
    private var garageBlockedChromeInstalled=false''')
 s=replace(s,'        for (button,width) in [(play,CGFloat(52)),','''        configureGarageMenu();garageButton.isEnabled=false
        garageRetry.addTarget(self,action:#selector(garageRetryFrame),for:.touchUpInside)
        garageLeave.addTarget(self,action:#selector(garageBack),for:.touchUpInside)
        for (button,width) in [(garageButton,CGFloat(54)),(play,CGFloat(52)),''')
 s=replace(s,'[label, play, reset, recordLog, copyLog, homeModes]','[label, play, reset, garageButton, recordLog, copyLog, homeModes]')
 s=replace(s,'            adapter = candidate','''            adapter = candidate
            candidate.onPausedGarageChange={[weak self] in
                guard let self,let id=self.garageRoute.id else{return}
                self.refreshGarage(id:id)
            }''')
 s=replace(s,'        _ = adapter.certifyLayout(occupiedHUD: [hud], heading: nil)','''        if let id=garageRoute.id {
            _=adapter.certifyLayout(occupiedHUD:[hud],heading:nil)
            refreshGarage(id:id);return
        }
        _ = adapter.certifyLayout(occupiedHUD: [hud], heading: nil)''')
 s=replace(s,'        if isViewLoaded { view.setNeedsLayout(); renderedStatus() }','''        if isViewLoaded {
            if let id=garageRoute.id {refreshGarage(id:id)}
            view.setNeedsLayout(); renderedStatus()
        }''')
 s=replace(s,'        guard !closing, let adapter else { return }\n        if adapter.activeRun != nil {','        guard !closing,garageRoute.id==nil, let adapter else { return }\n        if adapter.activeRun != nil {')
 s=replace(s,'        guard !closing, link == nil, let adapter, adapter.activeRun == nil else { return }','        guard !closing,garageRoute.id==nil, link == nil, let adapter, adapter.activeRun == nil else { return }')
 s=replace(s,'        case .completed(let terminal):\n','''        case .completed(let terminal):
            if adapter?.activeRun==nil {Task { @MainActor [weak self] in self?.renderedStatus() }}
''')
 s=replace(s,'        let state = adapter.readout\n        let running','''        if let id=garageRoute.id {refreshGarage(id:id);return}
        garageButton.isEnabled=adapter.canOpenPausedGarage
        let state = adapter.readout
        let running''')
 old='        guard !closing,presentedViewController==nil else{return}\n        let performance=currentPerformance()'
 if s.count(old)!=2:raise ValueError('diagnostic entry drift')
 s=s.replace(old,'        guard !closing,garageRoute.id==nil,presentedViewController==nil else{return}\n        let performance=currentPerformance()')
 s=replace(s,'    @objc private func returnToUnifiedModes(){\n        guard !closing,presentedViewController==nil else{return}', '''    @objc private func returnToUnifiedModes(){
        guard !closing,presentedViewController==nil else{return}
        if let id=garageRoute.id {
            guard garageExitTicket==id else{return}
            garageExitTicket=nil
        }''')
 s=replace(s,'        closing = true; stopClock(); play.isEnabled = false;', '        closing = true; stopClock(); garageButton.isEnabled=false;garageRetry.isEnabled=false;garageLeave.isEnabled=false;garagePanel?.isUserInteractionEnabled=false;garageOrbitView?.isUserInteractionEnabled=false; play.isEnabled = false;')
 s=replace(s,'        adapter = nil; retirementID = nil','''        if let id=garageRoute.id {_=garageRoute.afterActualDrain(id);removeGarageChrome()}
        adapter = nil; retirementID = nil''')
 return s+'\n'+(HERE/'ControllerExtension.swiftpart').read_text()
def main():
 src,out=map(lambda x:Path(x).resolve(),sys.argv[1:])
 # The measured adapter directory is pre-wave (194), or exact wave (224).
 if len(list(src.iterdir()))!=194 or out.exists() or src in out.parents:raise ValueError('fresh exact 194-source graph required')
 for name,want in PINS.items():
  p=src/name
  if p.is_symlink() or hashlib.sha256(p.read_bytes()).hexdigest()!=want:raise ValueError('input drift: '+name)
 out.mkdir()
 for p in src.iterdir():
  if p.is_symlink() or not p.is_file():raise ValueError('unexpected source: '+p.name)
  if p.name=='CityPracticeStageAdapter.swift':(out/p.name).write_text(adapter(p.read_text()))
  elif p.name=='CityModeStageController.swift':(out/p.name).write_text(controller(p.read_text()))
  else:shutil.copyfile(p,out/p.name)
 shutil.copyfile(HERE/'NativeGarageRouteLifetime.swift',out/'NativeGarageRouteLifetime.swift')
 print('ASHLEY_GARAGE_CONTROLLER_GRAPH_PASS sources=195 changedOwners=2 added=1')
if __name__=='__main__':main()
