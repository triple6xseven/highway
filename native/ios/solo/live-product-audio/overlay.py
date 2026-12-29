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
        s=R('let city=CityDevController();city.onUnifiedReturn','let city=CityDevController();city.driveAudio=driveAudio;city.onUnifiedReturn')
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
    sources += [BASE/n for n in names]+[HERE/'NativeDriveAudioTelemetry.swift',HERE/'NativeDriveAudioOwner.swift']
    if len(sources)!=160 or len({p.name for p in sources})!=160:raise ValueError('competing audio ownership')
    print('LIVE_X35_AUDIO_GRAPH_PASS',len(sources),'existing application entries unchanged')
    return sources

if __name__=='__main__':
    import sys
    apply(sorted(Path(sys.argv[1]).glob('*.swift')),Path(sys.argv[2]))
