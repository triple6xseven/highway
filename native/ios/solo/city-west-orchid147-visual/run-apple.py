#!/usr/bin/env python3
"""One actual private West147 Stage + the existing Mac shared Metal scene."""
from pathlib import Path
import hashlib,json,subprocess,sys,importlib.util,os,platform,stat
assert __debug__
here=Path(__file__).resolve().parent
planonly=sys.argv[1:2]==['--plan'];args=sys.argv[2:]if planonly else sys.argv[1:]
repo,owner,graph,resources,qualification,tapes,original,out=map(lambda p:Path(p).resolve(),args);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def sha(p):assert p.is_file()and not p.is_symlink();return H(p.read_bytes())
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
source=json.loads((here/'SOURCE-GRAPH.json').read_bytes());roster={p.name:sha(p)for p in graph.glob('*.swift')};assert len(roster)==442 and H(C(roster))==source['candidate'] and not source['productActivation']
prior=repo/'native/ios/solo/original-gameplay-next/qualification/city/overlay';selected=json.loads((prior/'CitySwiftProjection.json').read_bytes());assert len(selected)==269 and H(C(selected))=='5f2785d19be36582568623dee93930633e0d6eefbc64cf32142749ebcb66f874';names=sorted(selected)+['NativeRideChaseProfile.swift'];assert len(names)==len(set(names))==270 and all(n in roster for n in names)
flags=json.loads((prior/'AppleFlags.json').read_bytes());assert len(flags)==54 and H(C(flags))=='5507426edf97ea0465a237a7c3355463a06d05144cd38f0e672336eed54a2d39'
flags=[f for f in flags if f not in ('HIGHWAY_CITY_NORTH_CORRIDOR_144_PRIVATE_SCENE_TEST','HIGHWAY_CITY_AGGREGATE_WET_OFFSCREEN_QUALIFICATION','HIGHWAY_CITY_WET_WHALE_SOURCE_INTEGRATION_TEST')]+['HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_RENDER_QUALIFIED','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_SCOPE_QUALIFICATION','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_SHAPED_CONTACT_QUALIFICATION','HIGHWAY_CITY_WEST_ORCHID_147_VISUAL_SOURCE_QUALIFICATION','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE']
assert len(flags)==len(set(flags))==57 and not any('WEST_ORCHID_147_PRODUCT' in f for f in flags)
res=json.loads((qualification/'RESOURCE-PINS.json').read_bytes());assert res['sourceGraph']=='c8fef4c43d3218bd19638280945938255344a0ff47efd4fbf842c1f7ace48df3' and len(res['files'])==281
actual={p.relative_to(resources).as_posix():p for p in resources.rglob('*')if p.is_file()};west='CityHeliosPhysicalAssetsX44/terrain-observed-west-orchid-147.json';assert set(actual)==set(res['files'])|{west}
for n,q in res['files'].items():assert {'bytes':actual[n].stat().st_size,'sha256':sha(actual[n])}==q
assert actual[west].stat().st_size==2719101 and sha(actual[west])=='06b0659d0c8cc4592720bcfeeba8aef6a0fc8360f1749c944c46236d0ae81a5c'
for name,h in [('west-three-orchid-final','a999382640f0c2c6d02eeb1f7dcbb12e718698364f256c3da21fff401cc4d7ca'),('west-stem-contact','7aa4be4ed5ca1b03ad5853441a765837263a2e472a98076702adee2a2c2df926'),('west-other-stem-contact','f2f46e40f17c6d63b31276d18fa3aae3200db88f9185b9246d3d85e4df89984f')]:assert sha(tapes/(name+'.json'))==h
out.mkdir();extension=(here/'AppleStageExtension.swift.txt').read_bytes();stage=out/'CityPracticeStage.swift';stage.write_bytes((graph/stage.name).read_bytes()+b'\n'+extension)
x41=owner/'native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift';assert sha(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51'
paths=[stage if n==stage.name else graph/n for n in names]+[x41,here/'AppleWestOffscreen.swift'];assert len(paths)==272 and len({p.name for p in paths})==272
pins={p.name:sha(p)for p in paths};report={'graph':source['candidate'],'actualSwiftPins':pins,'selectedOriginalRoster':H(C(selected)),'flags':flags,'resourceCount':len(actual),'physicalProductSelection':144,'privateVisual147':True,'actualGPU':False,'physicalIPhone':False,'productActivation':False}
(out/'PLAN.json').write_bytes(C(report));print('WEST147_APPLE_PLAN',source['candidate'],len(paths),len(flags),len(actual),flush=True)
if planonly:return_code=run(os.environ.get('SWIFTC','swiftc'),'-frontend','-parse','-swift-version','5',*[x for f in flags for x in ('-D',f)],*paths);sys.exit(return_code.returncode)
assert platform.system()=='Darwin' and platform.machine()=='x86_64'
recipe=repo/'native/ios/solo/original-gameplay-product/city-wet-witness/original-shader-recipe.py';spec=importlib.util.spec_from_file_location('original_recipe',recipe);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);shaders,shaderRows=m.shader_sources(repo,owner,out)
product=qualification;stripe=product/'metal/ZxcOriginalStripe.metal';# actual source resides in selected product qualification, not an iPhoneOS precompiled lib
if not stripe.is_file():stripe=repo/'native/ios/solo/original-gameplay-product/metal/ZxcOriginalStripe.metal'
assert sha(stripe)=='5d0c917571334a965c562f1e506e99b5c485ae0756859986710339ed70b2b6a1';shaders['Player'].append(stripe)
extra={'CityOriginalKeep':'243a21941711c7d3848b953ea03cbefa6762ef271720436245eea800f37eaac1','ReefBoundary':'f03b27d85879faecadc6077baa0b26ab664aef3b5972dc63eb764fb16f1555a7','BuildingsReef':'4b1ddb3e303e3c43861768acad5cd4dc18648af252f51306bce6479a81bd5479','CityParkedTrafficReef':'de5c6dabf6e8d15b399e3fd1997673313b58d2af35e47e57d65c862b32fa1f39','CityReefGardenManta':'f49caf428d040a06edf2a8409aa5911e2ae5275ccccce7bee6ae6285f4a1c965','CityReefWraith':'7cbfff0652fbb3c948f9be7ee015aed6ea3eea937628afa24618454526593412','CityReefParticulate':'4ae2b8564d34992f6edd0b61af889a5bff0ec31e9afa95cf5db211455f958202','CityReefShoal':'e6f58c24a9d7908464a7ff5b2ae6e7c7b586551d79b1f636fe2316a65be665d8','CityReefWhale':'0de6f97ff011cc1cd8a10fb8adc39ee4281771b629fab903ac868dc9b2e711c6'}
# prepare-qualification retains these original sources and header dependencies.
product=repo/'native/ios/solo/original-gameplay-product'
for n,h in extra.items():
 if n=='ReefBoundary':
  p=product/'CityReefBoundary.metal.txt';assert sha(p)==h;q=out/'shader-source/ReefBoundary.metal';q.write_bytes(p.read_bytes())
 else:
  q=product/'metal'/(n+'.metal');assert sha(q)==h
 shaders[n]=[q]
assert len(shaders)==22 and sha(product/'metal/ParkedMaterialCoreCandidate.h')=='8afc6db100c3f595c9eac427396a2d87cfefb41c7314b4a13bf760dba648a60a'
report['shaderPins']={k:[{'name':p.name,'sha256':sha(p)}for p in v]for k,v in shaders.items()};(out/'PLAN.json').write_bytes(C(report))
mac=out/'maclibs';mac.mkdir()
for title,src in shaders.items():
 airs=[]
 for i,p in enumerate(src):
  q=mac/f'{title}-{i}.air';run('xcrun','--sdk','macosx','metal','-std=metal3.0','-mmacosx-version-min=13.0','-fno-fast-math','-c',p,'-o',q);airs.append(q)
 run('xcrun','--sdk','macosx','metallib',*airs,'-o',mac/(title+'.metallib'))
run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-whole-module-optimization','-module-name','WestNativeVisualQualification','-module-cache-path',out/'sdk-cache',*[x for f in flags for x in ('-D',f)],*paths,'-o',out/'probe')
with (out/'APPLE-RESULTS.txt').open('w')as log:run(out/'probe',resources,tapes,mac,out/'actual',source['candidate'],stdout=log,stderr=subprocess.STDOUT)
r=json.loads((out/'actual/RECEIPT.json').read_bytes());assert r['graph']==source['candidate'] and r['actualApple'] and r['actualGPU'] and not r['physicalIPhone'] and not r['drawablePresented'] and r['productSelection']==144 and r['completedGPUCommands']==26
# Preserve only actual frames, no executable or library in public artifact.
print((out/'APPLE-RESULTS.txt').read_text(),flush=True)
