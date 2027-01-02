#!/usr/bin/env python3
"""Actual private candidate iPhoneOS SDK/Metal/ARM64 link. No IPA or product activation."""
from pathlib import Path
import hashlib,json,re,struct,subprocess,sys
assert __debug__
here,graph,sdk_receipt,out=map(Path,sys.argv[1:])
here=here.resolve()
assert graph.is_dir() and not out.exists()
manifest=json.loads((here/'GRAPH.json').read_text())
leaves=sorted(graph.glob('*.swift'))
digest=lambda data:hashlib.sha256(data).hexdigest()
roster={p.name:digest(p.read_bytes()) for p in leaves}
assert len(leaves)==manifest['sourceCount']
assert digest((json.dumps(roster,sort_keys=True,separators=(',',':'))+'\n').encode())==manifest['productGraph']
flags=json.loads((here/'PRODUCT-FLAGS.json').read_text())
assert len(flags)==len(set(flags)) and 'HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW' not in flags
assert manifest['schema']=='highway-native-next-candidate-apple-v1' and manifest['productGraph']=='5076d3b8cf1c9e78ee935704730ea43f4e27ddc64b1b9a316b588876428ea1df' and len(leaves)==432 and manifest['productActivation'] is False and manifest['releaseQualified'] is False
assert len(flags)==60 and 'HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_PRODUCT_CANDIDATE' not in flags and 'HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_RENDER_QUALIFIED' not in flags
sdk_raw=sdk_receipt.read_bytes();prior=json.loads(sdk_raw);assert prior['schema']=='highway-native-next-aggregate-sdk-typecheck-v1' and prior['actualAppleTypecheck'] is True and prior['exitCode']==0 and prior['graph']==manifest['productGraph'] and prior['flags']==flags and prior['sourceCount']==len(leaves) and prior['target']=='arm64-apple-ios16.0' and prior['productActivation'] is False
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
if failed:raise SystemExit("Candidate Metal qualification blockers: "+", ".join(failed))
# Actual SDK typecheck was already qualified via the exact same source/flags.
# Full optimized link below also performs real source typechecking. Avoid a
# redundant independent typecheck of the same graph in this runner.
source_revision=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip()
assert re.fullmatch('[a-f0-9]{40}',source_revision)
receipt={'schema':'highway-native-next-candidate-apple-link-v1','graph':manifest['productGraph'],'sources':len(leaves),'flags':flags,
         'sourceRevision':source_revision,'graphManifestSHA256':digest((here/'GRAPH.json').read_bytes()),
         'resourcePinsSHA256':digest((here/'RESOURCE-PINS.json').read_bytes()),
         'metalSourcesSHA256':digest((here/'METAL-SOURCES.json').read_bytes()),
         'compiler':compiler,'target':'arm64-apple-ios16.0','actualAppleTypecheck':True,'actualiPhoneOSLink':False,
         'metalLibrarySHA256':libraries,
         'positiveGameplayGateComplete':False,'actualGPU':False,'physicalIPhone':False,'noIPA':True,'releaseQualified':False,'productActivation':False,'candidateOnly':True,'priorSDKReceiptSHA256':digest(sdk_raw)}
(out/'LINK-RECEIPT.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
print('ORIGINAL_GAMEPLAY_NATIVE_APPLE_PRODUCT_SDK_PASS',manifest['productGraph'],len(leaves),flush=True)
exe=out/'HighwayNative'
subprocess.run([*cmd,'-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign','-o',str(exe)],check=True)
b=exe.read_bytes();magic,cpu,sub,filetype,count,size,flagsword,res=struct.unpack_from('<8I',b)
assert magic==0xfeedfacf and cpu==0x0100000c and filetype==2 and size<=len(b)-32
index=32;build=[]
for _ in range(count):
 c,sz=struct.unpack_from('<II',b,index);assert sz>=8 and index+sz<=32+size
 assert c!=0x1d,'unexpected code signature'
 if c==0x32:build.append(struct.unpack_from('<III',b,index+8))
 index+=sz
assert index==32+size and len(build)==1 and build[0][0]==2 and build[0][1]==0x00100000
receipt.update(actualiPhoneOSLink=True,executableSHA256=digest(b),executableBytes=len(b),unsigned=True)
(out/'LINK-RECEIPT.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
print('NEXT_CANDIDATE_ACTUAL_IPHONEOS_LINK_PASS',manifest['productGraph'],len(leaves),flush=True)
# The private executable is temporary evidence only. No package is created
# here, and workflow must never upload this executable or an installable app.
