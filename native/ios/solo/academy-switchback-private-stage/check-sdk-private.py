#!/usr/bin/env python3
"""Apple runner only. Actual iPhoneOS SDK typecheck for the private selected app graph, not link or UIKit/device success."""
import hashlib,json,platform,subprocess,sys
from pathlib import Path
assert __debug__ and platform.system()=="Darwin"
selected,manifest,flagsPath,out=map(lambda x:Path(x).resolve(),sys.argv[1:])
assert not out.exists();out.mkdir(parents=True)
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
m=json.loads(manifest.read_text());roster={p.name:H(p.read_bytes())for p in selected.glob('*.swift')};assert len(roster)==m['leaves'] and H(C(roster))==m['candidate']
flags=json.loads(flagsPath.read_text());assert flags==m['flags'] and len(flags)==len(set(flags)) and 'HIGHWAY_NATIVE_ACADEMY_STAGE_PRIVATE' in flags and 'HIGHWAY_NATIVE_SWITCHBACK_SOURCE' in flags and 'HIGHWAY_NATIVE_ACADEMY_PRODUCT' not in flags and 'HIGHWAY_NATIVE_ACADEMY_UI_WITNESS' not in flags
sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip();assert Path(sdk).is_dir()
compiler=subprocess.check_output(['xcrun','--sdk','iphoneos','swiftc','--version'],text=True).strip()
command=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),*[a for flag in flags for a in ('-D',flag)],*map(str,sorted(selected.glob('*.swift'))),'-typecheck']
subprocess.run(command,check=True)
receipt={'sourceRevision':subprocess.check_output(['git','-C',str(Path(__file__).parent),'rev-parse','HEAD'],text=True).strip(),'flags':flags,'sourceGraph':m['candidate'],'selectedCount':len(roster),'target':'arm64-apple-ios16.0','compiler':compiler,'actualAppleSDKTypecheck':True,'actualDeviceLink':False,'actualUIKitWitness':False,'actualStageDrawable':False,'physicalIPhone':False,'productActivation':False}
(out/'SDK-RECEIPT.json').write_bytes(C(receipt));print('ACTUAL_PRIVATE_ACADEMY_IPHONEOS_SDK_TYPECHECK_PASS',receipt)
