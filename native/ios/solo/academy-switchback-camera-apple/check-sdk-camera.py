#!/usr/bin/env python3
"""Actual full iPhoneOS SDK typecheck of unmodified exact #104 479 Swift leaves."""
from pathlib import Path
import hashlib,json,platform,re,subprocess,sys,shutil
here=Path(__file__).resolve().parent;assert __debug__ and platform.system()=='Darwin' and platform.machine()=='x86_64' and len(sys.argv)==3
selected,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists();out.mkdir();H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();m=json.loads((here/'GRAPH.json').read_bytes());roster={p.name:H(p.read_bytes())for p in selected.glob('*.swift')};assert len(roster)==len(list(selected.iterdir()))==m['leaves']==479 and H(C(roster))==m['deviceGraph']
flags=m['deviceFlags'];assert len(flags)==len(set(flags))==86 and 'HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA' in flags and not {'HIGHWAY_NATIVE_ACADEMY_UI_WITNESS','HIGHWAY_NATIVE_ACADEMY_CAMERA_UI_WITNESS','HIGHWAY_NATIVE_ACADEMY_PRODUCT'}&set(flags)
rev=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip();assert re.fullmatch('[a-f0-9]{40}',rev)
sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip();assert Path(sdk).is_dir();compiler=subprocess.check_output(['xcrun','--sdk','iphoneos','swiftc','--version'],text=True).strip()
cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),*[a for flag in flags for a in ('-D',flag)],*map(str,sorted(selected.glob('*.swift'))),'-typecheck'];subprocess.run(cmd,check=True,timeout=2400)
shutil.rmtree(out/'sdk-cache',ignore_errors=True)
receipt={'exactDeviceSourceRevision':m['exactDeviceSourceRevision'],'qualificationRevision':rev,'sourceGraph':m['deviceGraph'],'selectedCount':len(roster),'target':'arm64-apple-ios16.0','flags':flags,'compiler':compiler,'actualAppleSDKTypecheck':True,'actualDeviceLink':False,'actualUIKitWitness':False,'actualSourceCameraDrawable':False,'physicalIPhone':False,'productActivation':False};(out/'SDK-RECEIPT.json').write_bytes(C(receipt));print('ACTUAL_EXACT_104_ACADEMY_SOURCE_CAMERA_IPHONEOS_SDK_TYPECHECK_PASS',receipt,flush=True)
