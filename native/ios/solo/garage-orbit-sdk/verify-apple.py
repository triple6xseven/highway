#!/usr/bin/env python3
"""Typecheck the actual 286-source candidate and device XCUITest sources.
No device execution, GPU rendering, app link or signing.
"""
import importlib.util,platform,subprocess,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
spec=importlib.util.spec_from_file_location('orbit_overlay',HERE.parents[1]/'appearance/integration/garage-orbit-continuity/overlay.py');overlay=importlib.util.module_from_spec(spec);spec.loader.exec_module(overlay)
EXPECTED='d2f6dbdd572a70ad56d2fd91333b13143027e403d9ecd57ea8785453b34de61a'
FLAGS=['HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK','HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE','HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33','HIGHWAY_CITY_STAGE_METAL','HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE','HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW','HIGHWAY_X34_SHARED_FACADE','HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE']
def run(*a):subprocess.run(list(map(str,a)),check=True)
def main():
 if platform.system()!='Darwin':raise ValueError('actual Apple SDK required')
 src=Path(sys.argv[1]).resolve();files={p.name:p.read_bytes() for p in src.iterdir() if p.is_file() and not p.is_symlink()}
 if len(files)!=len(list(src.iterdir())):raise ValueError('nonregular source')
 graph=overlay.transform(files)
 if overlay.digest(graph)!=EXPECTED:raise ValueError('candidate digest drift')
 sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
 sdk_platform=Path(subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-platform-path'],text=True).strip())
 with tempfile.TemporaryDirectory(prefix='hwy-garage-orbit-sdk-') as name:
  d=Path(name);inputs=[]
  for n,b in sorted(graph.items()):p=d/n;p.write_bytes(b);inputs.append(p)
  cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/'modules']
  for flags in (FLAGS,FLAGS+['HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC']):run(*cmd,*[x for f in flags for x in ('-D',f)],*inputs)
  print('ASHLEY_GARAGE_ORBIT_IPHONEOS_PASS inputs=286 graphSHA='+EXPECTED+' runtime=false physicalDevice=false',flush=True)
  # Use only the real iPhoneOS SDK's device testing frameworks. No project or
  # simulator run; no synthetic XCTest stubs if the SDK lacks test support.
  frameworks=sdk_platform/'Developer/Library/Frameworks';private=sdk_platform/'Developer/Library/PrivateFrameworks'
  if not (frameworks/'XCTest.framework').is_dir():raise ValueError('real iPhoneOS XCTest framework unavailable')
  ui=ROOT/'native/ios/appearance';tests=[ui/'ui/tests'/n for n in ('NativeCityGarageTestRoute.swift','GarageBodyBoardUITests.swift','GarageBodyLookShelfUITests.swift')]+[ui/'finish/ui/tests/GarageFinishBoardUITests.swift']
  run(*cmd,'-F',frameworks,'-F',private,*tests)
  print('ASHLEY_GARAGE_ROUTE_XCTEST_IPHONEOS_TYPECHECK_PASS testFiles=4 actualXCTest=true executed=false physicalDevice=false',flush=True)
if __name__=='__main__':main()
