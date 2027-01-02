#!/usr/bin/env python3
"""Actual final selected iPhoneOS ARM64 link; unchanged exact candidate Metal, no public executable or IPA."""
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
assert manifest['schema']=='highway-native-visible-runtime-candidate-apple-v1' and manifest['productGraph']=='c8fef4c43d3218bd19638280945938255344a0ff47efd4fbf842c1f7ace48df3' and len(leaves)==435 and not manifest['productActivation'] and not manifest['releaseQualified']
assert len(flags)==65 and flags[-3:]==['HIGHWAY_NATIVE_WORLD_MAP_HOME','HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE']
sdk_raw=sdk_receipt.read_bytes();prior=json.loads(sdk_raw)
assert digest(sdk_raw)=='5da845d7fc29c91688fa71cfa275c3e6347b13efa3a2543644fbb37dd371a28f' and prior['schema']=='highway-native-next-final-apple-link-v1' and prior['actualAppleTypecheck'] and prior['actualiPhoneOSLink'] and prior['graph']=='6235f63eeeeb63e27f630542cf9d1c6331dfeeef93a2cbe4c76a3c8ac01eb330' and prior['flags']==flags[:-3] and prior['sources']==432 and prior['productActivation'] is False
assert digest((here/'METAL-SOURCES.json').read_bytes())==prior['metalSourcesSHA256']
out.mkdir()
sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
compiler=subprocess.check_output(['xcrun','--sdk','iphoneos','swiftc','--version'],text=True)
cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,
     '-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),
     *[a for flag in flags for a in ('-D',flag)],*map(str,leaves)]
# Compile actual shader programs used by this exact combined product, not
# substitutes. Reproducible source pin checks precede any Apple compilation.
shader_plan=json.loads((here/'METAL-SOURCES.json').read_text())
# The candidate changes only Swift UI/camera owners. Metal source plan and
# every source/include are identical to the already verified actual final ARM64 link.
# Reuse its exact real shader receipt and four actual witness libraries rather than
# repeat 14 identical shader compilations. No claim of fresh Metal execution.
libraries=prior['metalLibrarySHA256'];assert len(libraries)==14 and set(libraries)=={x['library']for x in shader_plan}
for spec in shader_plan:
    source=here/spec['source'];assert digest(source.read_bytes())==spec['sha256']
    for group in ('includes','additionalSources'):
        for n,h in spec.get(group,{}).items():assert digest((here/n).read_bytes())==h
for n in ('Player','OriginalFleetPreview','SaffronScene','FoxfireScene'):
    raw=(sdk_receipt.parent/(n+'.metallib')).read_bytes();assert digest(raw)==libraries[n]
    (out/(n+'.metallib')).write_bytes(raw)
# Actual new Swift source typechecking occurs in the full optimized link below.
source_revision=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip()
assert re.fullmatch('[a-f0-9]{40}',source_revision)
receipt={'schema':'highway-native-visible-runtime-candidate-apple-link-v1','graph':manifest['productGraph'],'sources':len(leaves),'flags':flags,
         'sourceRevision':source_revision,'graphManifestSHA256':digest((here/'GRAPH.json').read_bytes()),
         'resourcePinsSHA256':digest((here/'RESOURCE-PINS.json').read_bytes()),
         'metalSourcesSHA256':digest((here/'METAL-SOURCES.json').read_bytes()),
         'compiler':compiler,'target':'arm64-apple-ios16.0','actualAppleTypecheck':False,'actualiPhoneOSLink':False,
         'metalLibrarySHA256':libraries,
         'positiveGameplayGateComplete':False,'actualGPU':False,'physicalIPhone':False,'noIPA':True,'releaseQualified':False,'productActivation':False,'candidateOnly':True,'priorFinalLinkReceiptSHA256':digest(sdk_raw),'previousProductScope':144,'visibleRuntimeCandidateOnly':True,'exactPriorMetalLibraryEvidenceReused':True,'freshMetalCompilation':False}
(out/'LINK-RECEIPT.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
print('VISIBLE_EXACT_PRIOR_ACTUAL_METAL_LIBRARIES_REUSED',manifest['productGraph'],len(leaves),'actualSwiftLinkPending=true',flush=True)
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
receipt.update(actualAppleTypecheck=True,actualiPhoneOSLink=True,executableSHA256=digest(b),executableBytes=len(b),unsigned=True)
(out/'LINK-RECEIPT.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
print('VISIBLE_RUNTIME_ACTUAL_IPHONEOS_LINK_PASS',manifest['productGraph'],len(leaves),flush=True)
# Candidate executable is temporary evidence only; never upload executable or IPA.
