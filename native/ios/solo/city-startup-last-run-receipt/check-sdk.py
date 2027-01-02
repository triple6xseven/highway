#!/usr/bin/env python3
"""Full exact iPhoneOS SDK typecheck, no executable/link/IPA."""
from pathlib import Path
import hashlib,json,subprocess,sys
assert __debug__ and sys.platform=='darwin'
here=Path(__file__).resolve().parent;repo,graph,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();p=json.loads((here/'GRAPH.json').read_bytes());r={x.name:H(x.read_bytes())for x in graph.glob('*.swift')};assert len(r)==len(list(graph.iterdir()))==460 and H(C(r))==p['candidate'] and all(r[n]==v for n,v in p['overlayLeaves'].items()) and r['CityFirstPresentationGate.swift']==p['unchangedGate'] and r['CityPracticeStage.swift']==p['unchangedStage'] and r['CityAdvancedChaseCamera.swift']==p['unchangedCamera']
flags=json.loads((here.parent/'city-camera-close-metal/PRODUCT-FLAGS.json').read_bytes());assert len(flags)==len(set(flags))==80 and H(C(flags))=='114b3e7481c938b10117bf48366c8e3dd8ffbb2e97b92ba509c1ca1c5a09e279' and 'HIGHWAY_CITY_CLOSE_CHASE_SOURCE'in flags and 'HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS'in flags
out.mkdir();sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip();swift=subprocess.check_output(['xcrun','--sdk','iphoneos','swiftc','-version'],text=True).strip()
args=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-name','CityStartupReceiptCandidate','-swift-version','5','-parse-as-library','-whole-module-optimization','-module-cache-path',str(out/'cache'),*[a for f in flags for a in ('-D',f)],*map(str,sorted(graph.glob('*.swift'))),'-typecheck']
with (out/'SDK-RESULTS.txt').open('w')as log:subprocess.run(args,stdout=log,stderr=subprocess.STDOUT,check=True)
rev=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip();assert len(rev)==40
(out/'SDK-RECEIPT.json').write_bytes(C({'sourceRevision':rev,'sourceGraph':p['candidate'],'baseCityCameraHUDGraph':p['base'],'sourceCount':460,'flags':flags,'actualIPhoneOSSDKTypecheck':True,'actualLink':False,'target':'arm64-apple-ios16.0','swiftVersion':swift,'physicalIPhone':False,'actualUIKit':False,'actualDrawable':False,'productActivation':False,'overlays':p['overlayLeaves'],'unchangedGate':p['unchangedGate'],'unchangedStage':p['unchangedStage'],'unchangedCamera':p['unchangedCamera']}));print('CITY_STARTUP_FULL_SDK_TYPECHECK_PASS',p['candidate'],flush=True)
