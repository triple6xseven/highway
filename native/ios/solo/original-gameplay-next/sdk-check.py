#!/usr/bin/env python3
"""Actual SDK typecheck only for the consolidated next source graph.
Never link or upload an app, alter product flags, or mint an activation receipt.
"""
from pathlib import Path
import hashlib,json,subprocess,sys,re
assert __debug__
here=Path(__file__).resolve().parent
foundation,out=map(Path,sys.argv[1:]);m=json.loads((here/'GRAPH.json').read_bytes());H=lambda b:hashlib.sha256(b).hexdigest();C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
assert m['candidateGraph']=='5076d3b8cf1c9e78ee935704730ea43f4e27ddc64b1b9a316b588876428ea1df' and m['candidateCount']==432 and m['productActivation'] is False
base=foundation/'selected-product';prior=foundation/'product-link'/'LINK-RECEIPT.json';assert H(prior.read_bytes())=='919eaa8b6c7c8dbd4e899137fc49a2d077a54080b66d07754f55ff2d60f6e0b3';p=json.loads(prior.read_bytes());assert p['sourceRevision']==m['baseRevision'] and p['graph']==m['baseGraph'] and p['actualiPhoneOSLink'] is True
flags=m['candidateFlags'];assert len(flags)==60 and len(set(flags))==60 and flags[:55]==p['flags'] and set(flags[55:])=={'HIGHWAY_CITY_EXPANDED_NORTH_REEF_137_SOURCE_QUALIFICATION','HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_SOURCE_QUALIFICATION','HIGHWAY_CITY_FULL324_STORAGE_CANDIDATE','HIGHWAY_NATIVE_ORIGINAL_DOWNHILL_CAMERA','HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE'}
assert not any(f in flags for f in ('HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_RENDER_QUALIFIED','HIGHWAY_NATIVE_CANYON_UPHILL_PRODUCT'))
out.mkdir();src=out/'selected';subprocess.run([sys.executable,'-B',str(here/'compose.py'),str(base),str(src)],check=True)
sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip();swift=subprocess.check_output(['xcrun','--sdk','iphoneos','swiftc','--version'],text=True)
revision=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip();assert re.fullmatch('[a-f0-9]{40}',revision)
cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),*[a for f in flags for a in ('-D',f)],*map(str,sorted(src.glob('*.swift'))),'-typecheck']
log=out/'SDK-TYPECHECK.log'
with log.open('wb') as stream:r=subprocess.run(cmd,stdout=stream,stderr=subprocess.STDOUT)
receipt={'schema':'highway-native-next-aggregate-sdk-typecheck-v1','revision':revision,'graph':m['candidateGraph'],'sourceCount':432,'flags':flags,'priorLinkReceiptSHA256':H(prior.read_bytes()),'compiler':swift,'target':'arm64-apple-ios16.0','exitCode':r.returncode,'actualAppleSDK':True,'actualAppleTypecheck':r.returncode==0,'actualiPhoneOSLink':False,'actualGPU':False,'actualUIKit':False,'physicalIPhone':False,'productActivation':False,'noIPA':True,'releaseQualified':False,'typecheckLogSHA256':H(log.read_bytes())}
(out/'SDK-RECEIPT.json').write_bytes(C(receipt));print(log.read_text(errors='replace'));print('NEXT_AGGREGATE_SDK_TYPECHECK',r.returncode,m['candidateGraph'],flush=True);raise SystemExit(r.returncode)
