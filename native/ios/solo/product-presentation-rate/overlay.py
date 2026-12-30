"""Exact post-44 render-only FPS setting, no renderer/physics changes."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='06d01b31057c22fd0c1449f367cf00f26b8f93439c12b26e782a3e226100ea12'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('owner seam drift '+a)
 return s.replace(a,b,1)
def transform(files):
 if len(files)!=309 or digest(files)!=BASE:raise ValueError('exact Build44 graph required')
 out=dict(files)
 def patch(n,ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 patch('NativeSoloAppliedPreferences.swift' if 'NativeSoloAppliedPreferences.swift' in out else 'NativeSoloSettingsAdmission.swift',[
 ('    let vehicleEffects: Bool','    let vehicleEffects: Bool\n    let presentationRate:NativePresentationRate'),
 ('init(interfaceScale:Int,vehicleEffects:Bool) {','init(interfaceScale:Int,vehicleEffects:Bool,presentationRate:NativePresentationRate = .automatic) {'),
 ('self.interfaceScale=interfaceScale;self.vehicleEffects=vehicleEffects','self.interfaceScale=interfaceScale;self.vehicleEffects=vehicleEffects;self.presentationRate=presentationRate'),
 ('self.init(interfaceScale:settings.interfaceScale,vehicleEffects:settings.effects)','self.init(interfaceScale:settings.interfaceScale,vehicleEffects:settings.effects,presentationRate:.init(settings.graphics.target))')])
 patch('NativeSoloSettingsPanel.swift',[
 ('Sound applies to the next drive.','Sound and render frame rate apply to the next drive. Physics stays at 120 Hz.'),
 ('        header("Sound")','''        choice("Frame rate",id:"frameRate",values:NativePresentationRate.offered,selected:s.graphics.target,label:NativePresentationRate.label){$0.graphics.target=$1}
        header("Sound")'''),
 ('Camera/lens, graphics, handling, control layouts and music','Camera/lens, graphics quality, handling, control layouts and music')])
 patch('CityModeStageController.swift',[
 ('    private var drivingHUDScale=NativeDrivingHUDScale.factory','    private var drivingHUDScale=NativeDrivingHUDScale.factory\n    private var presentationRate=NativePresentationRate.automatic'),
 ('drivingHUDScale=NativeDrivingHUDScale(preferences)','drivingHUDScale=NativeDrivingHUDScale(preferences);presentationRate=preferences.presentationRate'),
 ('            candidate.controls.configureDrivingHUDScale(drivingHUDScale)','            candidate.controls.configureDrivingHUDScale(drivingHUDScale)\n            candidate.configurePresentationRate(presentationRate)'),
 ('                augmented["cityPhysicalScope"]="bounded-four-tile-clear-chase"','                augmented["cityPhysicalScope"]="bounded-four-tile-clear-chase"\n                augmented["requestedPresentationFPS"]=presentationRate.logValue')])
 patch('CityPracticeStageAdapter.swift',[
 ('    private var uploadReady=false','''    private var uploadReady=false
    private var drawCadence=NativeDrawCadence(.automatic)
    func configurePresentationRate(_ rate:NativePresentationRate) {
        guard !closing,frames.run==nil,installedOwner==nil else{return}
        drawCadence = .init(rate)
    }'''),
 ('            previousTimestamp=nil;lastIssue=nil;startStatus("Preparing City Metal")','            previousTimestamp=nil;drawCadence.reset();lastIssue=nil;startStatus("Preparing City Metal")'),
 ('        if frames.pending != nil {\n            do {\n                guard try stage.observeAdvancedInterval','        if frames.pending != nil || !drawCadence.permit(at:timestamp) {\n            do {\n                guard try stage.observeAdvancedInterval')])
 patch('CityAsterionProductController.swift',[
 ('    private let preferences:NativeSoloAppliedPreferences,scale:NativeDrivingHUDScale','    private let preferences:NativeSoloAppliedPreferences,scale:NativeDrivingHUDScale\n    private var drawCadence:NativeDrawCadence'),
 ('self.preferences=preferences;scale=NativeDrivingHUDScale(preferences);self.audio=audio;','self.preferences=preferences;scale=NativeDrivingHUDScale(preferences);drawCadence = .init(preferences.presentationRate);self.audio=audio;'),
 ('            metrics.phase(running:true);diagnostics.phase(.running)','            drawCadence.reset();metrics.phase(running:true);diagnostics.phase(.running)'),
 ('                if proof.pending != nil{\n                    guard try session.observeDrawableInterval','                if proof.pending != nil || !drawCadence.permit(at:d.timestamp){\n                    guard try session.observeDrawableInterval'),
 ('            report["metalAllocatedBytes"]=queue?.device.currentAllocatedSize ?? 0','            report["metalAllocatedBytes"]=queue?.device.currentAllocatedSize ?? 0\n            report["requestedPresentationFPS"]=preferences.presentationRate.logValue')])
 patch('CanyonModeStageController.swift',[
 ('    private var drivingHUDScale=NativeDrivingHUDScale.factory','    private var drivingHUDScale=NativeDrivingHUDScale.factory\n    private var presentationRate=NativePresentationRate.automatic'),
 ('drivingHUDScale=NativeDrivingHUDScale(preferences)','drivingHUDScale=NativeDrivingHUDScale(preferences);presentationRate=preferences.presentationRate'),
 ('            route.text=candidate.routeName;vehicle.text=candidate.vehicleName;updateHeadingWidth()','            metal.preferredFramesPerSecond=presentationRate.canyonPreferredFPS\n            route.text=candidate.routeName;vehicle.text=candidate.vehicleName;updateHeadingWidth()'),
 ('let currentSourceReports,historicalReports:Int;let reports:[NativePracticeReport]}','let currentSourceReports,historicalReports:Int;let exportRequestedPresentationFPS:String;let reports:[NativePracticeReport]}'),
 ('currentSourceReports:current,historicalReports:archive.reports.count-current,reports:archive.reports)','currentSourceReports:current,historicalReports:archive.reports.count-current,exportRequestedPresentationFPS:self.presentationRate.logValue,reports:archive.reports)')])
 out['NativePresentationRate.swift']=(HERE/'NativePresentationRate.swift').read_bytes()
 return out
if __name__=='__main__':
 source,out=map(Path,sys.argv[1:])
 if out.exists():raise ValueError('fresh output required')
 files={p.name:p.read_bytes() for p in source.iterdir() if p.is_file() and not p.is_symlink()}
 if len(files)!=len(list(source.iterdir())):raise ValueError('nonregular source')
 result=transform(files);out.mkdir()
 for n,b in result.items():(out/n).write_bytes(b)
 print('ASHLEY_PRESENTATION_RATE_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' physicsUnchanged=true',flush=True)
