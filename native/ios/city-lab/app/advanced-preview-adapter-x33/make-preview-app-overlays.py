"""Generate disposable adapter/event overlays; tracked app remains untouched."""
import argparse,hashlib
from pathlib import Path
HERE=Path(__file__).resolve().parent
APP=HERE.parent
PINS={
'CityPracticeStageAdapter.swift':'8e9bec90ca4e3ebf63407002097b56cfb047484d01e41678e4d5b579e4c792c6',
'CityPracticeFrameEvents.swift':'57cd54536404f29cc07215e5f733284e943567eeab4d901f1c35fb7d0ff6243d'}
def read(name):
    p=APP/name;b=p.read_bytes()
    if hashlib.sha256(b).hexdigest()!=PINS[name]:raise ValueError('tracked X32 source drift: '+name)
    return b.decode()
def replace(s,old,new):
    if s.count(old)!=1:raise ValueError('missing exact seam: '+old[:100])
    return s.replace(old,new,1)
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('out',type=Path);a=p.parse_args()
    a.out.mkdir()
    events=read('CityPracticeFrameEvents.swift')+(HERE/'PreviewFrameEvents.swift.txt').read_text()
    adapter=read('CityPracticeStageAdapter.swift')
    # Explicitly physical preview target only (no simulator fallback).
    adapter=replace(adapter,'#if canImport(UIKit) && canImport(Metal) && HIGHWAY_CITY_STAGE_METAL && HIGHWAY_CITY_CHASE_VIEW',
      '#if canImport(UIKit) && canImport(Metal) && HIGHWAY_CITY_STAGE_METAL && HIGHWAY_CITY_CHASE_VIEW && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)')
    adapter=replace(adapter,'    private let stage:CityPracticeStage\n','    private let stage:CityPracticeStage\n    private var preview:CityX33PreviewResources?\n    private var uploadReady=false\n')
    adapter=replace(adapter,'        case drained(CityStageDrainReceipt)','        case drained(CityStageDrainReceipt)\n        case renderTiming(identity:CityStageCommandIdentity,cpuMilliseconds:Double)')
    adapter=replace(adapter,'        let resources=try CityPracticeResourceBundle.locate(in:bundle)',
      '        let resource=try CityX33PreviewResources.locate(bundle:bundle,device:device,stockLibrary:vehicleLibrary)\n        let resources=resource.stage')
    adapter=replace(adapter,'guard let base=bundle.url(forResource:"ZxcMobile",withExtension:"json"),\n              let sidecar=bundle.url(forResource:"ZxcMobile.materials",withExtension:"json") else{throw Failure.unavailableResources}',
      'guard let folder=bundle.resourceURL?.appendingPathComponent("ZxcAppearanceStockV1/vehicles/zxc-mobile",isDirectory:true)else{throw Failure.unavailableResources}\n        let base=folder.appendingPathComponent("geometry.json"),sidecar=folder.appendingPathComponent("materials.json")')
    adapter=replace(adapter,'stage=try CityPracticeStage.open(resources.stageAssets,liveMaterialQualification:liveMaterialQualification)',
      'stage=try CityPracticeStage.openQualifiedLocalRecovery(resources.stageAssets,recoveryAssets:.init(world:resource.physics.terrainWest,trafficRegistry:resource.physics.trafficRegistry))\n        preview=resource')
    adapter=replace(adapter,'return installedOwner\n','return uploadReady ? installedOwner:nil\n')
    adapter=replace(adapter,'installedOwner != nil && stage.readout.phase == .running','installedOwner != nil && uploadReady && stage.readout.phase == .running')
    first=adapter.index('        if installedOwner != nil {return true}')
    last=adapter.index('    /// Explicit stock restart',first)
    adapter=adapter[:first]+(HERE/'PreviewRun.swift.txt').read_text()+adapter[last:]
    adapter=replace(adapter,'try stage.restart();installedOwner=nil;resetView=true;revokeRun();lastIssue=nil','try stage.restart();installedOwner=nil;uploadReady=false;resetView=true;revokeRun();lastIssue=nil')
    first=adapter.index('        guard inputEligible,input.currentLease==captured else')
    last=adapter.index('    private func receive(_ terminal:',first)
    adapter=adapter[:first]+(HERE/'PreviewAdvance.swift.txt').read_text()+adapter[last:]
    adapter=replace(adapter,'depth=nil;configuredExtent=nil;installedOwner=nil;libraries=nil;surface.detachAfterDrain()','depth=nil;configuredExtent=nil;installedOwner=nil;libraries=nil;preview=nil;uploadReady=false;surface.detachAfterDrain()')
    for n,s in [('CityPracticeStageAdapter.swift',adapter),('CityPracticeFrameEvents.swift',events)]:
        path=a.out/n;path.write_text(s);print(n,hashlib.sha256(path.read_bytes()).hexdigest())
if __name__=='__main__':main()
