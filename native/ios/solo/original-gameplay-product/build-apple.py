#!/usr/bin/env python3
"""Actual iPhoneOS build of the unified original-UI product source.
Never assembles a preview IPA. Intermediate product commits typecheck; once
the positive gameplay prerequisites are satisfied, the same job links the
exact graph. Packaging requires a separate complete product receipt.
"""
from pathlib import Path
import hashlib,json,subprocess,sys
here=Path(__file__).resolve().parent
graph,out=map(Path,sys.argv[1:])
assert graph.is_dir() and not out.exists()
manifest=json.loads((here/'GRAPH.json').read_text())
leaves=sorted(graph.glob('*.swift'))
digest=lambda data:hashlib.sha256(data).hexdigest()
roster={p.name:digest(p.read_bytes()) for p in leaves}
assert len(leaves)==manifest['sourceCount']
assert digest((json.dumps(roster,sort_keys=True,separators=(',',':'))+'\n').encode())==manifest['productGraph']
flags=json.loads((here/'PRODUCT-FLAGS.json').read_text())
assert len(flags)==len(set(flags)) and 'HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW' not in flags
out.mkdir()
sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
compiler=subprocess.check_output(['xcrun','--sdk','iphoneos','swiftc','--version'],text=True)
cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,
     '-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),
     *[a for flag in flags for a in ('-D',flag)],*map(str,leaves)]
msl=out/'CityReefBoundary.metal'
msl.write_bytes((here/'CityReefBoundary.metal.txt').read_bytes())
subprocess.run(['xcrun','-sdk','iphoneos','metal','-c',str(msl),'-o',str(out/'ReefBoundary.air')],check=True)
subprocess.run(['xcrun','-sdk','iphoneos','metallib',str(out/'ReefBoundary.air'),'-o',str(out/'ReefBoundary.metallib')],check=True)
subprocess.run([*cmd,'-typecheck'],check=True)
receipt={'schema':'highway-original-gameplay-product-apple-v1','graph':manifest['productGraph'],'sources':len(leaves),'flags':flags,
         'compiler':compiler,'target':'arm64-apple-ios16.0','actualAppleTypecheck':True,'actualiPhoneOSLink':False,
         'reefLibrarySHA256':digest((out/'ReefBoundary.metallib').read_bytes()),
         'positiveGameplayGateComplete':False,'actualGPU':False,'physicalIPhone':False,'noIPA':True,'releaseQualified':False}
(out/'LINK-RECEIPT.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
print('ORIGINAL_GAMEPLAY_NATIVE_APPLE_PRODUCT_SDK_PASS',manifest['productGraph'],len(leaves),flush=True)
if manifest.get('readyForIntegratedLink') is True:
    exe=out/'HighwayNative'
    subprocess.run([*cmd,'-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign','-o',str(exe)],check=True)
    receipt.update(actualiPhoneOSLink=True,executableSHA256=digest(exe.read_bytes()),executableBytes=exe.stat().st_size)
    (out/'LINK-RECEIPT.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    print('ORIGINAL_GAMEPLAY_NATIVE_APPLE_PRODUCT_LINK_PASS',manifest['productGraph'],len(leaves),flush=True)
