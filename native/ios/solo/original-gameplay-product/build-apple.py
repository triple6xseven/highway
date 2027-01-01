#!/usr/bin/env python3
"""Actual iPhoneOS build of the unified original-UI product source.
Never assembles a preview IPA. Intermediate product commits typecheck; once
the positive gameplay prerequisites are satisfied, the same job links the
exact graph. Packaging requires a separate complete product receipt.
"""
from pathlib import Path
import hashlib,json,re,struct,subprocess,sys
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
review_sha=None
if manifest.get('readyForIntegratedLink') is True:
    review_raw=(here/'REVIEWED-ACTIVATION.json').read_bytes();review=json.loads(review_raw);review_sha=digest(review_raw)
    assert review_sha==manifest['reviewedActivationSHA256']
    assert review['schema']=='highway-native-original-activation-review-v1' and review['sourceGraph']==manifest['productGraph'] and review['sourceCount']==len(leaves)
    assert review['readyForFinalIntegratedLink'] is True and review['positiveFinalUIKitGateComplete'] is False
    assert review['physicalIPhone'] is False and review['releaseQualified'] is False
    assert review['whaleContributionScope']=='EXACT_VISIBLE_DORMANT_VERIFIED_EMPTY'
    assert review['strictOriginalCrossAPI']=='FAILED' and review['priorStrictSameAppleFullScene']=='FAILED'
    assert digest((here/'city-wet-witness/verify-semantic.py').read_bytes())==review['whaleVerifierSHA256']
    assert set(review['reviewedAddedFlags'])<=set(flags)
out.mkdir()
sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
compiler=subprocess.check_output(['xcrun','--sdk','iphoneos','swiftc','--version'],text=True)
cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,
     '-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),
     *[a for flag in flags for a in ('-D',flag)],*map(str,leaves)]
# Compile actual shader programs used by this exact combined product, not
# substitutes. Reproducible source pin checks precede any Apple compilation.
shader_plan=json.loads((here/'METAL-SOURCES.json').read_text())
libraries={}
failed=[]
for spec in shader_plan:
    try:
        name,source=spec['library'],here/spec['source']
        payload=source.read_bytes()
        assert digest(payload)==spec['sha256']
        for include,pin in spec.get('includes',{}).items():
            assert digest((here/include).read_bytes())==pin
        source_list=[(source,payload)]
        for extra,pin in spec.get('additionalSources',{}).items():
            candidate=here/extra;raw=candidate.read_bytes()
            assert digest(raw)==pin
            source_list.append((candidate,raw))
        compiler_flags=spec.get('compilerFlags',[])
        assert all(x in ('-std=metal3.0','-fno-fast-math') for x in compiler_flags)
        air_files=[]
        for i,(path,raw) in enumerate(source_list):
            msl=out/(name+'-'+str(i)+'.metal')
            msl.write_bytes(raw)
            air=out/(name+'-'+str(i)+'.air')
            subprocess.run(['xcrun','-sdk','iphoneos','metal','-mios-version-min=16.0',*compiler_flags,'-I',str(path.parent),'-c',str(msl),'-o',str(air)],check=True)
            air_files.append(str(air))
        lib=out/(name+'.metallib')
        subprocess.run(['xcrun','-sdk','iphoneos','metallib',*air_files,'-o',str(lib)],check=True)
        binary=lib.read_bytes()
        assert len(binary)>=88 and binary[:4]==b'MTLB' and struct.unpack_from('<Q',binary,16)[0]==len(binary)
        assert struct.unpack_from('<HH',binary,12)==(16,0),name
        triples=re.findall(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?',binary)
        assert triples and all(tuple(int(v or b'0') for v in x)==(16,0,0) for x in triples),name
        for symbol in spec.get('donorReplacement',{}).get('requiredSymbols',[]):
            assert symbol.encode('ascii') in binary,(name,symbol)
        libraries[name]=digest(binary)
    except (subprocess.CalledProcessError,AssertionError) as error:
        failed.append(spec["library"]);print("PRODUCT_METAL_FAILED",spec["library"],str(error),flush=True)
sdk_result=subprocess.run([*cmd,'-typecheck'])
if sdk_result.returncode:failed.append("iPhoneOS SDK")
if failed:raise SystemExit("Product qualification blockers: "+", ".join(failed))
source_revision=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip()
assert re.fullmatch('[a-f0-9]{40}',source_revision)
receipt={'schema':'highway-original-gameplay-product-apple-v1','graph':manifest['productGraph'],'sources':len(leaves),'flags':flags,
         'sourceRevision':source_revision,'graphManifestSHA256':digest((here/'GRAPH.json').read_bytes()),
         'resourcePinsSHA256':digest((here/'RESOURCE-PINS.json').read_bytes()),
         'metalSourcesSHA256':digest((here/'METAL-SOURCES.json').read_bytes()),
         'compiler':compiler,'target':'arm64-apple-ios16.0','actualAppleTypecheck':True,'actualiPhoneOSLink':False,
         'metalLibrarySHA256':libraries,
         'positiveGameplayGateComplete':False,'actualGPU':False,'physicalIPhone':False,'noIPA':True,'releaseQualified':False}
(out/'LINK-RECEIPT.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
print('ORIGINAL_GAMEPLAY_NATIVE_APPLE_PRODUCT_SDK_PASS',manifest['productGraph'],len(leaves),flush=True)
if manifest.get('readyForIntegratedLink') is True:
    assert review_sha is not None
    receipt['reviewedActivationSHA256']=review_sha
    exe=out/'HighwayNative'
    subprocess.run([*cmd,'-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign','-o',str(exe)],check=True)
    receipt.update(actualiPhoneOSLink=True,executableSHA256=digest(exe.read_bytes()),executableBytes=exe.stat().st_size)
    (out/'LINK-RECEIPT.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    print('ORIGINAL_GAMEPLAY_NATIVE_APPLE_PRODUCT_LINK_PASS',manifest['productGraph'],len(leaves),flush=True)
