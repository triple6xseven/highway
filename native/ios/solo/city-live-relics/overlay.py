"""Actual local City committed-tick relic authority, inactive build candidate."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='b9dde330c0b68c6dc31e5d07fe9a2be68285eaea77c7fac39bd3ea1f68db0f36'
PINS={
'CityPracticeStage.swift':'f13a76d20e7f34470ed4cd540d5e875dcaa997b2dc598d18ab5c2069848348c8',
'CityLandmarksMetal.swift':'320166c87b78ec75495c4da155915b9f4225178aff098733b316a7a971761143',
'CityPracticeStageAdapter.swift':'0399b4ee3e85a79c2a3d04bc257b5616398558fbec4173c23d1c6d7d9b4be620',
'CityModeStageController.swift':'5f03be704f22dd4079335bc95915c37bd5c79aa2cae6791d16534a8fd45d6915',
'UnifiedNativeModeApplication.swift':'d4e5241acc66aff260cba60182dbada9d84c2239c4a1f5b60c8765fa1bca40f2'}
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'owner seam drift '+a)
 return s.replace(a,b,1)
def stage(s):
 s=edit(s,'struct CityStageRun:Equatable {fileprivate let token:UUID}', '''struct CityStageRun:Equatable {fileprivate let token:UUID}
/// Minted exclusively in this actual Stage. No public raw pose pickup.
struct CityRelicRunIdentity:Equatable {
    let stage,run:UUID
    let physical:ObjectIdentifier
    let startTick:Int,startTime:Double
    fileprivate init(stage:UUID,run:UUID,physical:ObjectIdentifier,startTick:Int,startTime:Double){
        self.stage=stage;self.run=run;self.physical=physical;self.startTick=startTick;self.startTime=startTime
    }
}
struct CityRelicCommittedTick {
    let identity:CityRelicRunIdentity,tick:Int,time:Double,pose:NativeRelicPose
    fileprivate init(identity:CityRelicRunIdentity,snapshot:CitySessionSnapshot){
        self.identity=identity;tick=snapshot.ticks;time=snapshot.pose.time
        let b=snapshot.pose.body
        pose = .init(x:b.x,z:b.z,altitude:b.altitude,airborne:b.airborne)
    }
}''')
 s=edit(s,'    var onAudioTick:((CitySessionSnapshot)->Void)?','''    var onAudioTick:((CitySessionSnapshot)->Void)?
    private var relicProgress:NativeCityRelicProgress?
    private var relicRun:CityRelicRunIdentity?
    var relicStatus:NativeCityRelicProgress.Status? {relicProgress?.status}
    /// Only actual local City, before the first resume. The expanded
    /// diagnostic, standalone practice and replay lanes never grant pickup.
    func installLocalRelicProgress(_ progress:NativeCityRelicProgress)->Bool{
        guard relicProgress==nil,recoveryResources != nil,recoveryResources?.npcGround==nil,
              phase == .paused(.initial),session.paused,session.snapshot.ticks==0,!acceptingFrame else{return false}
        relicProgress=progress;return true
    }''')
 s=edit(s,'    private func clearEpoch() {\n        x43DropSource();','''    private func clearEpoch() {
        if let scope=relicRun {relicRun=nil;relicProgress?.finish(scope)}
        x43DropSource();''')
 s=edit(s,'        heliosAdmission=prepared;run=next;phase = .running\n        return next','''        heliosAdmission=prepared;run=next;phase = .running
        if let progress=relicProgress {
            let scope=CityRelicRunIdentity(stage:stageID,run:next.token,physical:ObjectIdentifier(session),startTick:session.snapshot.ticks,startTime:session.snapshot.pose.time)
            if progress.begin(scope){relicRun=scope}
        }
        return next''')
 s=edit(s,'                _=try session.step(batch,lease:session.lease);done+=1','''                let committed=try session.step(batch,lease:session.lease);done+=1
                // The exact committed physical receipt, before the next
                // step. No caller pose, visual frame, Recover or skipped tick.
                if let scope=relicRun,scope.stage==stageID,scope.run==request.token,scope.physical==ObjectIdentifier(session){
                    _=relicProgress?.committed(.init(identity:scope,snapshot:committed))
                }''')
 s=edit(s,'        clearEpoch();retireComposedBinding()','        clearEpoch();relicProgress=nil;retireComposedBinding()')
 return edit(s,'        if done>0 {invalidateStageFrame()}\n        x43RecordInterval(seconds:seconds,run:request)','''        if done>0 {
            if let scope=relicRun{relicProgress?.endBatch(scope)}
            invalidateStageFrame()
        }
        x43RecordInterval(seconds:seconds,run:request)''')
def renderer(s):
 s=edit(s,'        let relicQualification:NativeRelicHunt?','''        let relicQualification:NativeRelicHunt?
        let liveProgress:NativeCityRelicProgress?
        init(data:CityLandmarkDrawData,library:MTLLibrary,relicQualification:NativeRelicHunt?=nil,liveProgress:NativeCityRelicProgress?=nil){
            self.data=data;self.library=library;self.relicQualification=relicQualification;self.liveProgress=liveProgress
        }''')
 s=edit(s,'guard assets.library.device===d,facadeLibrary.device===d,shared.device===d','guard assets.library.device===d,facadeLibrary.device===d,shared.device===d,assets.liveProgress==nil || assets.relicQualification==nil')
 return edit(s,'        let relic=try assets.relicQualification.map{','''        // The current owner supplies a value-only ledger snapshot. No I/O
        // or pickup in camera/Metal preparation, including paused Garage.
        let hunt=assets.liveProgress?.visualHunt ?? assets.relicQualification
        let relic=try hunt.map{''')
def adapter(s):
 s=edit(s,'    private var preview:CityX33PreviewResources?','    private var preview:CityX33PreviewResources?\n    private var liveLandmarks:CityLandmarksMetal.Assets?')
 s=edit(s,'vehicleLibrary:MTLLibrary,onEvent:', 'vehicleLibrary:MTLLibrary,relicProgress:NativeCityRelicProgress?=nil,onEvent:')
 s=edit(s,'        preview=resource\n        libraries =','''        if let relicProgress {
            guard let root=bundle.resourceURL,let url=bundle.url(forResource:"CityLandmarks",withExtension:"metallib") else{throw Failure.unavailableResources}
            let assets=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityLandmarks/AssetPack.v1.json")))
            let lib=try device.makeLibrary(URL:url)
            guard lib.device===device,stage.installLocalRelicProgress(relicProgress) else{throw Failure.unavailableResources}
            liveLandmarks = .init(data:assets,library:lib,liveProgress:relicProgress)
        }
        preview=resource
        libraries =''')
 s=edit(s,'    var readout:CityStageReadout {stage.readout}','    var readout:CityStageReadout {stage.readout}\n    var relicStatus:NativeCityRelicProgress.Status? {stage.relicStatus}')
 s=edit(s,'libraries=nil;preview=nil;uploadReady=false','libraries=nil;preview=nil;liveLandmarks=nil;uploadReady=false')
 return edit(s,'populationAssets:preview.populationAssets,populationLibraries:preview.populationLibraries,\n                    completion:', 'populationAssets:preview.populationAssets,populationLibraries:preview.populationLibraries,landmarkAssets:liveLandmarks,\n                    completion:')
def controller(s):
 s=edit(s,'    private var adapter: CityPracticeStageAdapter?','    private var adapter: CityPracticeStageAdapter?\n    var localRelicProgress:NativeCityRelicProgress?')
 s=edit(s,'palmLibrary: library, vehicleLibrary: library,\n                onEvent:', 'palmLibrary: library, vehicleLibrary: library,relicProgress:localRelicProgress,\n                onEvent:')
 # Add only the count, never collectible positions or search hints.
 s=edit(s,'label.textColor = .white; label.numberOfLines = 3','label.textColor = .white; label.numberOfLines = localRelicProgress == nil ? 3:4')
 a='        if label.text != message {label.text=message}'
 s=edit(s,a,'        let displayMessage=adapter?.relicStatus.map{message+"\\n"+$0.label} ?? message\n        if label.text != displayMessage {label.text=displayMessage}')
 return edit(s,'        label.accessibilityValue=diagnostics.statusSummary','        label.accessibilityValue=diagnostics.statusSummary+(adapter?.relicStatus.map{"; "+$0.label} ?? "")')

def application(s):
 s=edit(s,'    private let driveAudio=NativeDriveAudioOwner()','''    private let driveAudio=NativeDriveAudioOwner()
    // Candidate only; existing product/IPA keeps this flag OFF until the
    // actual shared landmark renderer and real device are qualified.
    #if HIGHWAY_CITY_LIVE_RELIC_LEDGER_CANDIDATE
    private lazy var localRelics:NativeCityRelicProgress? = {
        guard let root=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first else{return nil}
        let storage=NativeCityRelicAtomicStorage(directory:root.appendingPathComponent("HighwayNativeRelicProgressV1",isDirectory:true),legacy:NativeCityRelicDefaultsStorage(.standard))
        return NativeCityRelicProgress(storage:storage)
    }()
    #endif''')
 return edit(s,'let city=CityDevController();city.configureDrivingHUDScale(preferences);city.driveAudio=preferences.permitsAudio(driveAudio)','''let city=CityDevController();city.configureDrivingHUDScale(preferences);city.driveAudio=preferences.permitsAudio(driveAudio)
                    #if HIGHWAY_CITY_LIVE_RELIC_LEDGER_CANDIDATE
                    city.localRelicProgress=localRelics
                    #endif''')
def transform(files):
 need(len(files)==291 and digest(files)==BASE,'exact landmark candidate required')
 out=dict(files)
 for n,f in [('CityPracticeStage.swift',stage),('CityLandmarksMetal.swift',renderer),('CityPracticeStageAdapter.swift',adapter),('CityModeStageController.swift',controller),('UnifiedNativeModeApplication.swift',application)]:
  need(sha(files[n])==PINS[n],n+' drift');out[n]=f(files[n].decode()).encode()
 n='NativeCityRelicProgress.swift';need(n not in out,'duplicate source');out[n]=(HERE/n).read_bytes()
 return out
if __name__=='__main__':
 source,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);need(not out.exists() and source not in out.parents,'fresh candidate')
 files={p.name:p.read_bytes() for p in source.iterdir() if p.is_file() and not p.is_symlink()};need(len(files)==len(list(source.iterdir())),'nonregular source')
 result=transform(files);out.mkdir()
 for n,b in result.items():(out/n).write_bytes(b)
 print('ASHLEY_CITY_RELIC_LIVE_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' activation=false',flush=True)
