#!/usr/bin/env python3
"""One combined product CI step: real Stage + existing shared scene Apple GPU.
No product activation or standalone workflow. Exact resource and Swift projections,
actual full graph supplied by the existing product composer, immutable source tapes.
"""
from pathlib import Path
import argparse,hashlib,json,gzip,sys,os,subprocess,platform,importlib.util,shutil
D=Path(__file__).resolve().parent
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
OWNER='c2400efa5cdf94075fe21b2c36635b503bda8bf2';R='9c9b6057e748332cb172de3b7a96a4158debb9c6';TREE='b6ee798ba74c022ec92094864d083bbe56fb7cd1';LOCK='ea006c1f6ec0842d75eb99599d9b1864d3e0a434';THREE='1c1843e141cc0ec5d1f9b16784438c49bf039509066d7814e06bf8927750340f'
X41='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51'
GRAPH='5076d3b8cf1c9e78ee935704730ea43f4e27ddc64b1b9a316b588876428ea1df';NORTH_PINS='802c770f036df3dffb655656bf1c42e398c4a5215a66ace124cc7d54305c3eb7'
X41_REL='native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'
TAPES={'keep-astral':'d3bf3488bbfbf4cf5a9df28bec31460d46e01c93d2e427ba455b160d4d4dd44b','keep-corridor':'c01856981448d98189240a4a3966a0f287befa14e2c303c3ff9f2a35328fe8da','sunrise':'61a53b52680ecf348212c2052364157a89366713c30fbe6d25a1634bf329fb51','alt223':'c404306eff6dc6103703f73430c8b4934ee5a33599203fd47c10c4a5751228e2','helios-west-152':'bd9291b78cafa41c185f8c765afd9dafbbb824229ea4ddb6de76c7c80bb73788','north-spine':'d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914','west-lateral':'6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb','west-bridge':'b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4'}
EXTRA={'CityOriginalKeep':'243a21941711c7d3848b953ea03cbefa6762ef271720436245eea800f37eaac1','ReefBoundary':'f03b27d85879faecadc6077baa0b26ab664aef3b5972dc63eb764fb16f1555a7','BuildingsReef':'4b1ddb3e303e3c43861768acad5cd4dc18648af252f51306bce6479a81bd5479','CityParkedTrafficReef':'de5c6dabf6e8d15b399e3fd1997673313b58d2af35e47e57d65c862b32fa1f39','CityReefGardenManta':'f49caf428d040a06edf2a8409aa5911e2ae5275ccccce7bee6ae6285f4a1c965','CityReefWraith':'7cbfff0652fbb3c948f9be7ee015aed6ea3eea937628afa24618454526593412','CityReefParticulate':'4ae2b8564d34992f6edd0b61af889a5bff0ec31e9afa95cf5db211455f958202','CityReefShoal':'e6f58c24a9d7908464a7ff5b2ae6e7c7b586551d79b1f636fe2316a65be665d8','CityReefWhale':'0de6f97ff011cc1cd8a10fb8adc39ee4281771b629fab903ac868dc9b2e711c6','WhaleSemantic':'2d8ddd1c84587877957a790d3e9b0bba0d944b1d4bd6612fd65bd74f949f7a38'}

def run(*a,**kw):
 print('AGGREGATE_STEP',Path(str(a[0])).name,*map(str,a[1:3]),flush=True);return subprocess.run(list(map(str,a)),check=True,**kw)
def digest(p):
 assert p.is_file() and not p.is_symlink(),p
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def pinned(p,h):assert digest(p)==h,(p,digest(p),h)
def git(owner,*a):return subprocess.check_output(['git','-C',str(owner),*a],text=True).strip()
def tree(p):
 assert not any(q.is_symlink() for q in p.rglob('*')),p
 return {str(q.relative_to(p)):digest(q) for q in p.rglob('*') if q.is_file()}
def manifest(n):return json.loads((D/n).read_bytes())
def load_module(name):
 sp=importlib.util.spec_from_file_location('original_recipe',D/name);m=importlib.util.module_from_spec(sp);sp.loader.exec_module(m);return m

def north_tapes(final):
 final.mkdir(exist_ok=True)
 pinned(D/'NorthTapePins.json',NORTH_PINS);m=manifest('NorthTapePins.json')
 assert set(m)=={'north-east','north-west','north-east-137-refusal','north-west-137-refusal','north-east-136-refusal','north-metal-recipe','north-east-commands','north-west-commands','north-pearl-oracle'}
 for n,row in m.items():
  g=D/(n+'.json.gz');pinned(g,row['gzipSHA256']);assert g.stat().st_size==row['gzipBytes']
  raw=gzip.decompress(g.read_bytes());assert len(raw)==row['bytes'] and H(raw)==row['sha256']
  path=final/(n+'.json');assert not path.exists();path.write_bytes(raw)
 return m

def tapes(repo,owner,resources,modules,out):
 assert subprocess.check_output(['node','--version'],text=True).strip()=='v24.24.0'
 td=tree(modules/'three');assert len(td)==1277 and H(C(td))==THREE,'exact original Three r187 dependency'
 solo=repo/'native/ios/solo';recipe=manifest('RouteRecipeSHA.json')
 for n,h in recipe.items():pinned(solo/n,h)
 wet=out/'wet-pair';dry=out/'dry-pair';final=out/'tapes';final.mkdir()
 run(sys.executable,'-B',solo/'city-observed91/prepare-route-source.py',owner,wet)
 (wet/'node_modules').symlink_to(modules,target_is_directory=True);(wet/'original/node_modules').symlink_to(modules,target_is_directory=True)
 run('node',solo/'city-observed91/replay-route-capsule.mjs',wet,solo/'city-north118-observed91/CityObserved91Capabilities.generated.json',solo/'city-observed91/Observed91RouteCommands.generated.json',out/'wet-tapes')
 net=solo/'city-dry-network-source/frozen-source';run(sys.executable,'-B',net/'prepare-route-source.py',owner,dry)
 (dry/'node_modules').symlink_to(modules,target_is_directory=True);(dry/'original/node_modules').symlink_to(modules,target_is_directory=True)
 phys=resources/'CityHeliosPhysicalAssetsX44'
 run('node',net/'replay.mjs',dry,phys/'terrain-observed-134.json',phys/'terrain-asterion-48.json',net/'alt223.capsule.json',out/'dry-tapes','capsule')
 for n,h in TAPES.items():
  if n=='helios-west-152':
   p=D/(n+'.json.gz');pinned(p,'2fe2b6a04ce6beaf8f6fd822515f033d52bd3a8dc0d58694524dc8876b6013d7');(final/(n+'.json')).write_bytes(gzip.decompress(p.read_bytes()))
  elif n in ('keep-astral','keep-corridor'):
   p=D/(n+'.json.gz');pinned(p, {'keep-astral':'65549a8df72a67c3b4cb73634ed41c2a2708abf0067a90fc775dcdec015376e0','keep-corridor':'e8dcdff0d386d4188223ed2a16aa43806b5e7ad487b49784dd143cb5faa66e1c'}[n]);(final/(n+'.json')).write_bytes(gzip.decompress(p.read_bytes()))
  elif n=='sunrise':
   p=D/'sunrise-witness.json.gz';pinned(p,'62d920eaa6799ed91a2fe06d2d4094f5947cbc33d216d482656689ab0d50aa4c');(final/'sunrise.json').write_bytes(gzip.decompress(p.read_bytes()))
   p=D/'source-checkpoints.json.gz';pinned(p,'64e01388130e85816c3eef0133571edad27507d3b67b25b569a026bfc1ecdad8');(final/'sunrise-checkpoints.json').write_bytes(gzip.decompress(p.read_bytes()));pinned(final/'sunrise-checkpoints.json','568d4d57529f394ae14830255151cc368851bad75dc4ad05c667ecea26c43220')
  else:
   p=out/('dry-tapes' if n=='alt223' else 'wet-tapes')/(n+'.json');pinned(p,h);shutil.copyfile(p,final/(n+'.json'))
  pinned(final/(n+'.json'),h)
 north_tapes(final)
 return final,wet/'original'

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--check-plan',action='store_true');p.add_argument('--expected-graph',required=True);p.add_argument('--product-sources',type=Path,help='canonical permanent product source folder; default repo/native/ios/solo/original-gameplay-product')
 for n in ('repo','owner','graph','resources','modules','out'):p.add_argument(n,type=Path)
 a=p.parse_args();repo,owner,graph,resources,modules,out=(getattr(a,n).resolve() for n in ('repo','owner','graph','resources','modules','out'))
 assert a.check_plan or platform.system()=='Darwin','actual Apple SDK/Metal host only';assert not out.exists() and all(q not in out.parents for q in (repo,owner,graph,resources,modules))
 assert git(owner,'rev-parse','HEAD')==OWNER and git(owner,'rev-parse',R+':src')==TREE and git(owner,'rev-parse',R+':package-lock.json')==LOCK
 full=tree(graph);assert all('/' not in n and n.endswith('.swift') for n in full);actualGraph=H(C(full));assert actualGraph==a.expected_graph==GRAPH and full==manifest('FullProductGraph.json'),(actualGraph,a.expected_graph)
 selected=manifest('CitySwiftProjection.json');assert len(selected)==269 and H(C(selected))=='5f2785d19be36582568623dee93930633e0d6eefbc64cf32142749ebcb66f874';assert all(full.get(n)==h for n,h in selected.items()),'stale actual product Swift projection: re-review and pin changed owners'
 res=manifest('CityResourceProjection.json');assert len(res)==109 and H(C(res))=='eb0d6f68f1eebe5578033a05e192a589cdd721b1d1677e70c2da64152a155b27';actual={n:digest(resources/n) for n in res};assert actual==res,'stale actual product resource projection'
 fullResources=tree(resources);assert len(fullResources)==281 and H(C(fullResources))=='a96837104fb3bb42f3f9b3f49677ffcbbf97ed24dc0b206060c6f8042ea553bc' and fullResources==manifest('FullResourceGraph.json'),'exact current 281 asset leaves'
 assert actual['CityHeliosPhysicalAssetsX44/terrain-observed-north-corridor-144.json']=='ec3f906965df0ed52d99827288da196e8bcafd3531378b4e7d1aa772dbe1413d'
 assert actual['CityHeliosPhysicalAssetsX44/terrain-observed-north-reef-137.json']=='9fdcd174b9b30278de738b207f48bfce0b107323e50cb9436480f9f3ed292338'
 assert actual['CityFullWorldMetadataV1/CityFullWorldMetadata.v1.bin']=='b5ba34b6cb38b190160dccfe85e594eaf4ec6c15232950f90840c5002efa7719'
 # Extra unrelated resource families are supplied by the same root capsule;
 # never retrieve old metallibs, app executable or music.
 assert actual['CityHeliosPhysicalAssetsX44/terrain-observed-136.json']=='1901405a0edd31fb5d5d24c2ecf069d6e6bd71fa2910c85c86330aece122fd28'
 flags=manifest('AppleFlags.json');forbidden={'HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_RENDER_QUALIFIED','HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE','HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE'}
 assert not set(flags)&forbidden and len(flags)==54 and H(C(flags))=='5507426edf97ea0465a237a7c3355463a06d05144cd38f0e672336eed54a2d39'
 assert {'HIGHWAY_CITY_EXPANDED_136_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_136_RENDER_QUALIFIED','HIGHWAY_CITY_NORTH_CORRIDOR_144_PRIVATE_SCENE_TEST','HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_SOURCE_QUALIFICATION','HIGHWAY_CITY_FULL324_STORAGE_CANDIDATE'}<=set(flags)
 defines=[x for f in flags for x in ('-D',f)]
 out.mkdir();overlay=out/'test-overlay';run(sys.executable,'-B',D/'overlay-test.py',graph,overlay)
 overlayReport=json.loads((overlay/'AGGREGATE-TEST-OVERLAY.json').read_text());assert overlayReport['base']==actualGraph and len(overlayReport['owners'])==8 and not overlayReport['productActivation']
 source=[(overlay/n if n in overlayReport['owners'] else graph/n) for n in sorted(selected)]
 q=owner/X41_REL;pinned(q,X41);source.append(q)
 for n in ('WhaleSemanticCapture.swift','NorthCorridorWitness.swift','AppleAggregateWetOffscreen.swift'):source.append(D/n)
 assert len(source)==273 and len({q.name for q in source})==273
 sourceRows={q.name:digest(q) for q in source};paths,shaderRows=load_module('original-shader-recipe.py').shader_sources(repo,owner,out)
 product=(a.product_sources or repo/'native/ios/solo/original-gameplay-product').resolve();assert product.is_dir() and out not in product.parents
 # Exact product added stripe entry pair compiled beside unchanged original Player.
 stripe=product/'metal/ZxcOriginalStripe.metal';pinned(stripe,'5d0c917571334a965c562f1e506e99b5c485ae0756859986710339ed70b2b6a1');paths['Player'].append(stripe);shaderRows['Player'].append({'name':stripe.name,'bytes':stripe.stat().st_size,'sha256':digest(stripe)})
 for n,h in EXTRA.items():
  if n=='WhaleSemantic':q=D/(n+'.metal')
  elif n=='ReefBoundary':
   canonical=product/'CityReefBoundary.metal.txt';pinned(canonical,h);q=out/'shader-source/ReefBoundary.metal';q.write_bytes(canonical.read_bytes())
  else:q=product/'metal'/(n+'.metal')
  pinned(q,h);paths[n]=[q];shaderRows[n]=[{'name':q.name,'bytes':q.stat().st_size,'sha256':h}]
 pinned(product/'metal/ParkedMaterialCoreCandidate.h','8afc6db100c3f595c9eac427396a2d87cfefb41c7314b4a13bf760dba648a60a');assert len(paths)==23
 p=manifest('FullProductGraph.json');reference=H(C(p));assert len(p)==432 and reference==GRAPH
 report={'schema':1,'fullProductGraph':actualGraph,'fullSourceLeaves':len(full),'referenceGraph':reference,'projectedSwiftSHA':H(C(selected)),'actualTestSwiftSHA':H(C(sourceRows)),'actualTestSwift':sourceRows,'resourceSHA':H(C(res)),'resourceLeaves':len(res),'fullResourceSHA':H(C(fullResources)),'fullResourceLeaves':len(fullResources),'privateScene':144,'productSelection':136,'plateInPrivateCity':False,'northTapes':manifest('NorthTapePins.json'),'actualTestOverlay':overlayReport,'flags':flags,'shaderRows':shaderRows,'shaderSHA':H(C(shaderRows)),'tapes':TAPES,'actualApple':False,'actualGPU':False,'physicalIPhone':False,'productActivation':False}
 (out/'AGGREGATE-APPLE-PLAN.json').write_bytes(C(report));print('AGGREGATE_PLAN_PASS',actualGraph,'source',len(source),'resources',len(res),'shaders',len(paths),flush=True)
 if a.check_plan:
  td=out/'north-inputs';north_tapes(td)
  run(sys.executable,'-B',D/'verify-north.py',resources,td,'--check-plan')
  frontend=os.environ.get('SWIFT_FRONTEND');tool=[frontend] if frontend else [os.environ.get('SWIFTC','swiftc'),'-frontend'];run(*tool,'-parse','-swift-version','5',*defines,*source);print('AGGREGATE_SOURCE_LEXICAL_PASS actualAppleSDK=false actualGPU=false noProduct=true',flush=True);return
 td,original=tapes(repo,owner,resources,modules,out)
 run('node',D/'verify-north-source.mjs',original,td,'--check-source')
 mac=out/'maclibs';mac.mkdir()
 for title,sources in paths.items():
  airs=[]
  for i,q in enumerate(sources):
   air=mac/f'{title}-{i}.air';run('xcrun','--sdk','macosx','metal','-std=metal3.0','-mmacosx-version-min=13.0','-fno-fast-math','-c',q,'-o',air);airs.append(air)
  run('xcrun','--sdk','macosx','metallib',*airs,'-o',mac/(title+'.metallib'))
 run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',out/'mac-cache',*defines,*source,'-o',out/'probe')
 actual=out/'actual'
 with (out/'actual-apple.log').open('w') as stream:run(out/'probe',resources,td,mac,actual,actualGraph,stdout=stream)
 receipt=actual/'ACTUAL-AGGREGATE-RECEIPT.json';r=json.loads(receipt.read_text());assert r['sourceGraph']==actualGraph and r['actualApple'] and not r['productActivated'] and not r['physicalIPhone']
 run('node',D/'verify-live-fauna.mjs',original,actual,out/'ACTUAL-LIVE-ORIGINAL-FAUNA.json')
 run(sys.executable,'-B',D/'verify-semantic.py',actual,resources/'CityOriginalReefFaunaV1/whale-asset.generated.json',receipt,out/'ACTUAL-WHALE-SEMANTIC.json')
 run(sys.executable,'-B',D/'verify-sunrise.py',actual,resources,td,out/'ACTUAL-SUNRISE-SHARED-SCENE.json','--expected-graph',actualGraph)
 run('node',D/'verify-live-keep.mjs',original,actual,resources,td,out/'ACTUAL-KEEP-SHARED-SCENE.json',actualGraph)
 run('node',D/'verify-north-source.mjs',original,td,actual,out/'ACTUAL-NORTH-ORIGINAL-SOURCE.json')
 run(sys.executable,'-B',D/'verify-north.py',resources,td,'--actual',actual,'--out',out/'ACTUAL-NORTH-SHARED-SCENE.json','--expected-graph',actualGraph)
 report.update(actualApple=True,actualGPU=True,actualStageReceiptSHA=digest(receipt),actualOriginalLiveSHA=digest(out/'ACTUAL-LIVE-ORIGINAL-FAUNA.json'),actualSemanticSHA=digest(out/'ACTUAL-WHALE-SEMANTIC.json'),actualSunriseSHA=digest(out/'ACTUAL-SUNRISE-SHARED-SCENE.json'),actualKeepSHA=digest(out/'ACTUAL-KEEP-SHARED-SCENE.json'),actualNorthSourceSHA=digest(out/'ACTUAL-NORTH-ORIGINAL-SOURCE.json'),actualNorthSharedSceneSHA=digest(out/'ACTUAL-NORTH-SHARED-SCENE.json'))
 (out/'AGGREGATE-APPLE-PLAN.json').write_bytes(C(report));print('AGGREGATE_WET_APPLE_AND_ORIGINAL_SOURCE_PASS',actualGraph,'actualApple=true actualGPU=true product=false physicalIPhone=false',flush=True)
if __name__=='__main__':main()
