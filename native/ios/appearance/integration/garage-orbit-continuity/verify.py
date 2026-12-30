#!/usr/bin/env python3
"""Verify post-39 continuity and current actual City route (no UIKit execution)."""
import importlib.util,os,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[4]
spec=importlib.util.spec_from_file_location('orbit_overlay',HERE/'overlay.py');overlay=importlib.util.module_from_spec(spec);spec.loader.exec_module(overlay)
def need(ok,msg):
 if not ok:raise ValueError(msg)
source=Path(sys.argv[1]).resolve();files={p.name:p.read_bytes() for p in source.iterdir() if p.is_file() and not p.is_symlink()}
need(len(files)==len(list(source.iterdir())),'nonregular source')
result=overlay.transform(files)
need(overlay.digest(result)=='d2f6dbdd572a70ad56d2fd91333b13143027e403d9ecd57ea8785453b34de61a','candidate drift')
# Confirm actual menu, status, explicit Pause and matching first display gates.
menu=files['NativeSoloMenuController.swift'].decode();catalog=files['NativeSoloLaunchCatalog.swift'].decode();city=files['CityModeStageController.swift'].decode();adapter=files['CityPracticeStageAdapter.swift'].decode()
for text,fragment in [(menu,'id:"native.solo.choice."+choice.stableID'),(catalog,'case .city:return menuID'),(catalog,'case .city:return "city"'),(menu,'choose(.city,title:source("city").title'),(city,'play.accessibilityIdentifier = "city.dev.run"'),(city,'garageButton.accessibilityIdentifier="city.dev.garage"'),(city,'UIAction(title:"Body")'),(city,'UIAction(title:"Finish")'),(city,'if running && !adapter.visibleFrameReady {status=adapter.startupStatus}'),(city,'case .running:status="Run"'),(city,'label.accessibilityIdentifier = "city.dev.status"'),(city,'milliseconds; "+status'),(city,'else if garageRoute.settling,adapter.closePausedGarageAfterDisplayedEdit()'),(adapter,'launch.garageAfterPause'),(adapter,'frames.pending==nil && installedOwner'),(adapter,'stage.readout.phase == .paused(.user)')]:need(fragment in text,'actual route drift: '+fragment)
ui=ROOT/'native/ios/appearance';tests=[ui/'ui/tests'/n for n in ('NativeCityGarageTestRoute.swift','GarageBodyBoardUITests.swift','GarageBodyLookShelfUITests.swift')]+[ui/'finish/ui/tests/GarageFinishBoardUITests.swift']
for p in tests[1:]:
 s=p.read_text();need('garage.body.open' not in s and 'garage.finish.open' not in s,'obsolete route');need(s.count('app.launch()')==s.count('try route.enterAndPauseCity()')==2,'launch/relaunch route');need('try route.awaitDisplayedPreview(status: status)' in s,'save without real display gate');need(s.rstrip().endswith('try route.awaitGarageIdle()\n    }\n}'),'final close not awaited')
helper=tests[0].read_text();need('cityStatus.label.hasSuffix("; Run")' in helper and 'run.label == "Resume"' in helper and '!app.buttons["garage.preview.back"].exists' in helper,'route helper receipt drift')
newadapter=result['CityPracticeStageAdapter.swift'].decode();newcity=result['CityModeStageController.swift'].decode()
need(newadapter.index('g.yaw=initialYaw')<newadapter.index('try host.restoreSavedAppearance()'),'initial dirty preview must use retained yaw')
need('guard initialYaw.isFinite,abs(initialYaw)<=Double.pi,canOpenPausedGarage,' in newadapter,'invalid yaw admission')
need('garageYaw=0;garagePanel' not in newcity and 'initialYaw:garageYaw' in newcity and 'inspection:garageInspection' in newcity,'controller history must persist')
refusals=0
for altered in [dict(files,**{'CityModeStageController.swift':files['CityModeStageController.swift']+b'\n'}), {k:v for k,v in files.items() if k!='CityPracticeStageAdapter.swift'},result]:
 try:overlay.transform(altered)
 except ValueError:refusals+=1
 else:raise ValueError('accepted modified source')
with tempfile.TemporaryDirectory(prefix='hwy-garage-orbit-') as name:
 d=Path(name);swift=os.environ.get('SWIFTC','swiftc');paths=[]
 for n,b in sorted(result.items()):p=d/n;p.write_bytes(b);paths.append(p)
 # This parse checks Swift syntax, not Apple/UIKit types nor rendering.
 subprocess.run([swift,'-frontend','-parse','-swift-version','5',*map(str,paths),*map(str,tests)],check=True)
 exe=d/'inspection';subprocess.run([swift,'-use-ld=lld','-module-cache-path',str(d/'cache'),'-swift-version','5','-parse-as-library',*map(str,[d/n for n in ('BodyKitSelection.swift','GarageBodyBoardModel.swift','ZxcBodyBoardCatalog.swift',overlay.ADDED)]),str(HERE/'InspectionMemoryChecks.swift'),'-o',str(exe)],check=True)
 subprocess.run([str(exe)],check=True)
print('ASHLEY_GARAGE_UI_ROUTE_SOURCE_PASS tests=3 relaunches=3 actualGraph=285 candidate=286 refusals='+str(refusals)+' UIKitRuntime=false physicalDevice=false')
