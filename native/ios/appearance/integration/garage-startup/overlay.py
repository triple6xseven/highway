#!/usr/bin/env python3
"""Install the durable visual selection before the real X44 source opens."""
import hashlib,shutil,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
PINS={'CityPracticeStageAdapter.swift':'0dcbe1a875ee85c065d110f7db68b8407dffe37304f1cbd35d58d0277173526b',
      'CityModeStageController.swift':'6f90f78bb5744c7ce01fdfea92e6a08a9f8bc8e3ed65113d4ff91357786dc4a2',
      'CityX33PreviewResources.swift':'c3ddbd2504c800f5d133059139202f9739284101c11dc3bdb894c47266271a95'}
def change(s,a,b):
 if s.count(a)!=1:raise ValueError('owner drift '+a)
 return s.replace(a,b,1)
def loader(s):
 s=change(s,'    let appearanceStore:ZxcAccessoryKitStore','    let appearanceStore:ZxcAccessoryKitStore\n    let startupAppearance:NativeGarageInitialAppearance.Status')
 s=change(s,'static func locate(bundle:Bundle,device:MTLDevice,stockLibrary:MTLLibrary)throws->Self {','static func locate(bundle:Bundle,device:MTLDevice,stockLibrary:MTLLibrary,initialAppearance:NativeGarageInitialAppearance?=nil)throws->Self {')
 s=change(s,'        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:.init(vehicleID:31,equipped:.stock),projectedPixels:512)', '''        let initial=try initialAppearance ?? NativeGarageInitialAppearance.factory()
        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:initial.descriptor,projectedPixels:512,finish:initial.finish)''')
 s=change(s,'appearance:appearance,appearanceStore:store,skyGeometry:skyGeometry','appearance:appearance,appearanceStore:store,startupAppearance:initial.status,skyGeometry:skyGeometry')
 return s
def adapter(s):
 s=change(s,'    private let stage:CityPracticeStage','    private let stage:CityPracticeStage\n    private var initialAdmission:NativeGarageInitialAdmission')
 s=change(s,'        let resource=try CityX33PreviewResources.locate(bundle:bundle,device:device,stockLibrary:vehicleLibrary)','''        let initial=try NativeGarageInitialAppearance.read(directory:NativeGarageInitialAppearance.applicationDirectory())
        let resource=try CityX33PreviewResources.locate(bundle:bundle,device:device,stockLibrary:vehicleLibrary,initialAppearance:initial)
        initialAdmission = .init(status:resource.startupAppearance)''')
 s=change(s,'    var readout:CityStageReadout {stage.readout}', '''    var readout:CityStageReadout {stage.readout}
    var garageSaveUnavailable:Bool {!initialAdmission.editingAllowed}
    var requiresExplicitStockDrive:Bool {initialAdmission.requiresExplicitStock}''')
 s=change(s,'    @discardableResult func resume()->CityStageRun? {','    @discardableResult func resume(allowUnsavedStock:Bool=false)->CityStageRun? {')
 # Authorization must occur *after* actual run/layout/equipment admission,
 # but strictly before any physics run or renderer install.
 s=change(s,'              let layout,let lib=libraries,let preview else{return nil}\n        do {\n            let run=try stage.resume()', '''              let layout,let lib=libraries,let preview else{return nil}
        guard initialAdmission.authorize(explicitStock:allowUnsavedStock)else{return nil}
        do {
            let run=try stage.resume()''')
 s=change(s,'!reporting && !closing && garageFlight==nil && layoutCertified && uploadReady &&','!reporting && !closing && initialAdmission.editingAllowed && garageFlight==nil && layoutCertified && uploadReady &&')
 s=change(s,'guard !reporting,!closing,garageFlight==nil,layoutCertified,uploadReady,frames.pending==nil,','guard canOpenPausedGarage,')
 return s
def controller(s):
 s=change(s,'guard focused, link == nil, let run = adapter.resume() else { renderedStatus(); return }','''// An explicit labelled Stock action is the only permission to
        // drive without an unreadable saved appearance. No disk repair.
        guard focused,link==nil else{return}
        let explicitStock=adapter.requiresExplicitStockDrive && play.title(for:.normal)=="Stock"
        guard let run=adapter.resume(allowUnsavedStock:explicitStock)else{renderedStatus();return}''')
 s=change(s,'        let title = running ? "Pause" : "Resume"','''        let title = running ? "Pause" : adapter.requiresExplicitStockDrive ? "Stock" : "Resume"
        play.accessibilityLabel=adapter.requiresExplicitStockDrive ? "Drive stock without changing the unreadable garage save" : title''')
 s=change(s,'        let log=diagnostics.recording ? (diagnostics.isAtLimit ? " FULL":" REC"):""','''        if adapter?.garageSaveUnavailable == true {status="Save unavailable · Stock"}
        let log=diagnostics.recording ? (diagnostics.isAtLimit ? " FULL":" REC"):""''')
 s=change(s,'''            let disk=try FileManager.default.url(for:.applicationSupportDirectory,in:.userDomainMask,appropriateFor:nil,create:true)
                .appendingPathComponent("NativeGarage",isDirectory:true)''','''            guard let disk=NativeGarageInitialAppearance.applicationDirectory()else{throw GarageRouteError.layout}''')
 return s
def main():
 src,out=map(lambda x:Path(x).resolve(),sys.argv[1:])
 if len(list(src.iterdir()))!=195 or out.exists() or src in out.parents:raise ValueError('exact isolated prior graph required')
 for name,want in PINS.items():
  p=src/name
  if p.is_symlink() or hashlib.sha256(p.read_bytes()).hexdigest()!=want:raise ValueError('source drift '+name)
 out.mkdir();changes={'CityPracticeStageAdapter.swift':adapter,'CityModeStageController.swift':controller,'CityX33PreviewResources.swift':loader}
 for p in src.iterdir():
  if p.is_symlink() or not p.is_file():raise ValueError('unexpected source '+p.name)
  if p.name in changes:(out/p.name).write_text(changes[p.name](p.read_text()))
  else:shutil.copyfile(p,out/p.name)
 shutil.copyfile(HERE/'NativeGarageInitialAppearance.swift',out/'NativeGarageInitialAppearance.swift')
 print('ASHLEY_GARAGE_STARTUP_GRAPH_PASS sources=196 changedOwners=3 added=1')
if __name__=='__main__':main()
