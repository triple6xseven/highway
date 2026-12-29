#!/usr/bin/env python3
"""Second, explicitly reviewed overlay on the authenticated paused Stage."""
import hashlib,sys,shutil
from pathlib import Path
HERE=Path(__file__).resolve().parent
def sha(x):return hashlib.sha256(x).hexdigest()
def change(s,a,b):
    if s.count(a)!=1:raise ValueError("owner seam drift: "+a)
    return s.replace(a,b,1)
def append(s,n):return s+'\n'+(HERE/n).read_text()
def adapter(s):
    s=change(s,'    private var frames=CityPracticeFrameEvents()','    private var frames=CityPracticeFrameEvents()\n    private var garageFlight:GarageFlight?')
    s=change(s,'        if !actualFocus {pause(reason:.focusLost)}else{refreshControls()}',
             '        if !actualFocus {revokePausedGarage();pause(reason:.focusLost)}else{refreshControls()}')
    s=change(s,'    @discardableResult func certifyLayout(occupiedHUD:[UIView],heading:UIView?)->Bool {',
             '''    @discardableResult func certifyLayout(occupiedHUD:[UIView],heading:UIView?)->Bool {
        if garageFlight != nil {if !garageScopeCurrent(){revokePausedGarage()};return false}''')
    s=change(s,'        let actualLoss = !actualFocus || !layoutCertified','        let actualLoss = !actualFocus || !layoutCertified\n        if garageFlight != nil && (reason == .detached || !garageScopeCurrent()){revokePausedGarage()}')
    s=change(s,'        guard !reporting,!closing,frames.run==nil,prepareDrawable(),',
             '        guard !reporting,!closing,garageFlight==nil,frames.run==nil,prepareDrawable(),')
    s=change(s,'        guard !reporting,!closing,actualFocus,layoutCertified,frames.run==nil,frames.pending==nil else{return false}',
             '        guard !reporting,!closing,garageFlight==nil,actualFocus,layoutCertified,frames.run==nil,frames.pending==nil else{return false}')
    s=change(s,'    private func receive(_ terminal:CityStageCommandCompletion) {',
             '    private func receive(_ terminal:CityStageCommandCompletion) {\n        if receiveGarage(terminal){return}')
    s=change(s,'    private func receive(_ presentation:CityStageDrawablePresentation) {',
             '    private func receive(_ presentation:CityStageDrawablePresentation) {\n        if receiveGarage(presentation){return}')
    s=change(s,'        closing=true;focusGranted=false;input.retire();','        revokePausedGarage();closing=true;focusGranted=false;input.retire();')
    s=change(s,'        depth=nil;configuredExtent=nil;installedOwner=nil;','        discardGarageAfterDrain();depth=nil;configuredExtent=nil;installedOwner=nil;')
    return append(s,'PausedAdapterExtension.swiftpart')
def host(s):
    return change(s,'    /// Only after the application\'s actual scene is destroyed;', '''    /// Seal a successfully closed editor; a stale controller cannot reopen
    /// after the Stage revoked its scope. No retirement of Stage resources.
    var editClosed:Bool {!editing && !retired}
    func sealClosed() {
        guard editClosed else{return}
        retired=true;receipts.retire()
    }

    /// Only after the application's actual scene is destroyed;''')
EDITS={
    'CityPracticeStage.swift':('435008878e7174fad4531cd3918d098a0e94576b42cc709758b0a5937617fb23',lambda s:append(s,'PausedStageReceiptExtension.swiftpart')),
    'CityPracticeStageAdapter.swift':('2e1c31bc77e1de53e0da8d35b5eaa5235777bf546c5e311385970123191b51bc',adapter),
    'CityPracticeFrameEvents.swift':('670efb5313a067f843bad8e2275d373e9dc0ef3219abf6db464784029d2d350a',lambda s:append(s,'FrameEventsExtension.swiftpart')),
    'ZxcNativeGarageHost.swift':('78860f5b9a2c1d65243e29e80da8253a64279026df947af11248b1d6344b9a79',host)
}
def main():
    source,out=map(lambda x:Path(x).resolve(),sys.argv[1:])
    if out.exists() or source in out.parents:raise ValueError("separate output required")
    if len(list(source.iterdir()))!=192:raise ValueError("expected exact paused 192 graph")
    for n,(want,_) in EDITS.items():
        p=source/n
        if p.is_symlink() or sha(p.read_bytes())!=want:raise ValueError("owner drift "+n)
    out.mkdir()
    for p in source.iterdir():
        if p.is_symlink() or not p.is_file():raise ValueError("unexpected source "+p.name)
        if p.name in EDITS:(out/p.name).write_text(EDITS[p.name][1](p.read_text()))
        else:shutil.copyfile(p,out/p.name)
    shutil.copyfile(HERE/'CityPausedGarageFramePump.swift',out/'CityPausedGarageFramePump.swift')
    print("ASHLEY_GARAGE_ADAPTER_GRAPH_PASS 193 sources changedOwners=4 added=1 noLiveUI=true")
if __name__=='__main__':main()
