#!/usr/bin/env python3
"""Join the existing live SFX owner to the exact X44 first-visible-frame route."""
import hashlib,importlib.util,shutil,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[4]
OLD=REPO/'native/ios/solo/live-product-audio'
BASE=REPO/'native/ios/solo/vehicle-audio'
PINS={'CanyonModeStageController.swift':'ff0a3b5785226e8d3c7c38d7051d3b609be26acf2e5acbb2c36d7eec024d5d40',
      'CityModeStageController.swift':'2d79e832c37b5ca9cd6ac918956c7040e832f4c824749580056cf50d2fcc5436',
      'CityPracticeStage.swift':'b1c1750904c03179821c2c83ff76d96d8cb46ed98e5cc2a986075e8732a7c161',
      'CityPracticeStageAdapter.swift':'8ae3fd0fbb3fc66ef2e003ea40d0ab434c67c8b0416054b0e7cc427936608b4b',
      'GroundedRideFrameAdapter.swift':'eff801f06497a28afb3f478711467e7c854ffff43daa342bd1edef5a578051be',
      'UnifiedNativeModeApplication.swift':'a05ec2329563c05ca34c5611710efa95ba9815199e6be32201485ecc7a491073',
      'ZxcSportTouchBinding.swift':'1bcd523abddc2e19922e1c8d9b87412063a26449ca8fea51e75fb441345bd9d9'}
EXTRA={'NativeDriveAudioOwner.swift':(OLD,'7d5e2deaa5bc2eecd7c638c307ddcbd3e6084c822344cbfe39a1aec6cee50f83'),
       'NativeDriveAudioTelemetry.swift':(OLD,'2de126381b54f56495589b3859620097e9090c598f82cc6f4f13599ed8698597'),
       'VehicleVoice.swift':(BASE,'1c9ac04230753147934a69922651fafd08c61b538fd78a4d2ef00d9dd0579bcd'),
       'VehicleVoice.generated.swift':(BASE,'655497f732b2fa44a0cfa0a57c6f840f9a55903bee3dddc8879de6eeb0350e30'),
       'VehicleRoadAudio.swift':(BASE,'f9341badd9f31769d24dd24d7db53523fc969ffd69635356228c88ad13d4aec3'),
       'VehicleAudioSession.swift':(BASE,'27145caffe128223067c5383dc3b545ab62163eda4d25dc1407c9871face232b'),
       'VehicleAudioDSP.swift':(BASE,'73f7bf0dc184ac35242009964e52270e63ce3f044485efcc7a2c09215b9bdbec'),
       'VehicleAudioSource.swift':(BASE,'c6183798d7a4a83c284a9f6cc9df10bd384f8d35a434b37aa9ee4920385a158f')}
def pin(p,want):
 if p.is_symlink() or hashlib.sha256(p.read_bytes()).hexdigest()!=want:raise ValueError('source drift '+str(p))
def change(s,a,b):
 if s.count(a)!=1:raise ValueError('owner seam drift '+a[:120])
 return s.replace(a,b,1)
def app(s):
 s=change(s,'private let owner=NativeModeSwitchOwner()','private let owner=NativeModeSwitchOwner()\n    private let driveAudio=NativeDriveAudioOwner()')
 s=change(s,'let canyon=StageController();canyon.onUnifiedReturn','let canyon=StageController();canyon.driveAudio=driveAudio;canyon.onUnifiedReturn')
 s=change(s,'let city=CityDevController()','let city=CityDevController();city.driveAudio=driveAudio')
 s=change(s,'currentPhase=phase','currentPhase=phase\n        if phase != .active {driveAudio.stopAll()}')
 s=change(s,'guard closeCompletion==nil else{return};closeCompletion=completion','guard closeCompletion==nil else{return};closeCompletion=completion;driveAudio.stopAll()')
 return s
def controller(s):
 s=change(s,'private var adapter: CityPracticeStageAdapter?','''private var adapter: CityPracticeStageAdapter?
    var driveAudio:NativeDriveAudioOwner?
    private var audioLease:NativeDriveAudioOwner.Lease?
    private func stopAudio(){driveAudio?.stop(audioLease);audioLease=nil}''')
 s=change(s,'            adapter = candidate','''            adapter = candidate
            candidate.onDriveAudioReady={[weak self] in
                guard let self,!self.closing,self.focused,self.audioLease==nil else{return}
                self.audioLease=self.driveAudio?.begin(.city)
            }
            candidate.onAudioTick={[weak self] state in
                guard let self,let lease=self.audioLease else{return}
                self.driveAudio?.sample(NativeDriveAudioProjection.city(state),lease:lease)
            }
            candidate.onAudioStop={[weak self] in self?.stopAudio()}''')
 s=change(s,'private func stopClock() { link?.invalidate(); link = nil }','private func stopClock() { stopAudio();link?.invalidate(); link = nil }')
 return s
def adapter(s):
 s=change(s,'    var readout:CityStageReadout {stage.readout}','''    var readout:CityStageReadout {stage.readout}
    var onAudioTick:((CitySessionSnapshot)->Void)? {
        get {stage.onAudioTick}
        set {stage.onAudioTick=newValue}
    }
    var onAudioStop:(()->Void)?
    var onDriveAudioReady:(()->Void)?''')
 s=change(s,'private func revokeRun() {input.revoke();frames.stop();previousTimestamp=nil;launch.stop()}','private func revokeRun() {onAudioStop?();input.revoke();frames.stop();previousTimestamp=nil;launch.stop()}')
 # This existing guarded input admission is reached ONLY after the real
 # first display; never start audio merely from initial City selection.
 s=change(s,'            refreshControls();previousTimestamp=nil;startStatus("City driving")','            onDriveAudioReady?();refreshControls();previousTimestamp=nil;startStatus("City driving")')
 s=change(s,'launch.restart();revokePausedGarage();closing=true;focusGranted=false;input.retire();','onAudioStop?();stage.onAudioTick=nil;onAudioStop=nil;onDriveAudioReady=nil;launch.restart();revokePausedGarage();closing=true;focusGranted=false;input.retire();')
 return s
def main():
 src,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);sys.dont_write_bytecode=True
 if len(list(src.iterdir()))!=198 or out.exists() or src in out.parents:raise ValueError('exact isolated prior graph required')
 for name,want in PINS.items():pin(src/name,want)
 for name,(path,want) in EXTRA.items():
  pin(path/name,want)
  if (src/name).exists():raise ValueError('competing audio owner '+name)
 # Reuse the reviewed original audio-only seams for the unchanged Canyon
 # controllers and committed physics callbacks. No old City startup code.
 original=OLD/'overlay.py'
 pin(original,'b229f6bacad150e354b6b913466052187affedc2878f57968f5ce524c37b7d83')
 spec=importlib.util.spec_from_file_location('prior_audio',original);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
 out.mkdir();changes={'CityPracticeStageAdapter.swift':adapter,'CityModeStageController.swift':controller,'UnifiedNativeModeApplication.swift':app}
 for p in src.iterdir():
  if p.is_symlink() or not p.is_file():raise ValueError('unexpected source '+p.name)
  if p.name in changes:(out/p.name).write_text(changes[p.name](p.read_text()))
  elif p.name in PINS:(out/p.name).write_text(m.transform(p.name,p.read_text()))
  else:shutil.copyfile(p,out/p.name)
 for name,(path,_) in EXTRA.items():shutil.copyfile(path/name,out/name)
 print('ASHLEY_X44_LIVE_AUDIO_GRAPH_PASS sources=206 changedOwners=7 added=8 firstDisplayRequired=true')
if __name__=='__main__':main()
