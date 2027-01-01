#!/usr/bin/env python3
"""Actual 152 source scene proof, isolated Apple host executable; no IPA/product modifications."""
from pathlib import Path,PurePosixPath
import hashlib,json,sys,os,subprocess,platform,argparse,importlib.util,ast,re,zipfile
D=Path(__file__).resolve().parent
GSH='ade563322a8a869ea1386687587bbe1edbcac7b8bb14f7dc86c241a833daaa61'
OWNER='c2400efa5cdf94075fe21b2c36635b503bda8bf2'
DONOR='ccfa3507dcd68d36fd5f387414fa1e519bd689a9e0cac51c38c1cfa91d6bb2d1'
RESOURCE='07afe2aae271106ee8c8f23775aabe99ddad6c3dd70405acca8be61975db3667'
SHADER='389439274c395b4da4274365e47968bf7e23397c6dc5461efe8a1ad3c92b981c'
PINS={'archive':'6ddca7e3190643742c1082875e61dd58796282ab7755d1655cf3e3f0cfef2063','witness':'e9c4b1f12913041ad9ce8e158d58ad3f013a2c0d47f4b9be398b27bce80a95f1','palette':'ff3cb04146b7753440155699eb03ee35dde262a7ae067453bbf910098f2cdbf3','pool':'b2de654fbe6556907fd60690eeb68c26299218f60a24bf23adf03e8d2dcf932a'}
def sha(b):return hashlib.sha256(b).hexdigest()
def canonical(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def pinned(p,h):
 assert p.is_file() and not p.is_symlink(),p
 b=p.read_bytes();assert sha(b)==h,p;return b
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def load(p):
 spec=importlib.util.spec_from_file_location('dry_recipe',p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def donor(ipa,archive,assets):
 b=pinned(ipa,DONOR);p='Payload/HighwayNative.app/'
 with zipfile.ZipFile(ipa) as z:
  names=z.namelist();assert len(names)==len(set(names))
  m=json.loads(z.read(p+'X44EngineeringBuildManifest.json'))
  assert m['source']=='9f09ccadfdc774a160aadd6b7d5b25aa2e4c2ea0' and m['source_graph_sha256']=='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617'
  assert m['build']=='58' and m['version']=='0.1.27' and m['owner_source']==OWNER and m['expanded_city_physical_scope']==48
  r=m['resources'];assert len(r)==100 and sha(canonical(r))==RESOURCE and m['resource_inventory_sha256']==RESOURCE
  # Only 100 original named resources, not code, iOS libraries, signature data or packaging.
  assets.mkdir();assert all(PurePosixPath(n).parts and not PurePosixPath(n).is_absolute() and '..' not in PurePosixPath(n).parts for n in r)
  for n,q in r.items():
   f=z.read(p+n);assert len(f)==q['bytes'] and sha(f)==q['sha256'],n
   dest=assets/n;dest.parent.mkdir(exist_ok=True,parents=True);dest.write_bytes(f)
  assert len([p for p in assets.rglob('*') if p.is_file()])==100
 private=assets/'CityHeliosPhysicalAssetsX44/terrain-private-48-plus-152.json';assert not private.exists();private.write_bytes(archive)
 return r

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--check-plan',action='store_true')
 for n in ('repo','owner','graph','donor_ipa','archive','witness','palette','pool','out'):p.add_argument(n,type=Path)
 a=p.parse_args();repo,owner,graph,ipa,out=(getattr(a,n).resolve() for n in ('repo','owner','graph','donor_ipa','out'))
 assert a.check_plan or platform.system()=='Darwin','actual Apple SDK/Metal host only'
 assert not out.exists() and repo not in out.parents and owner not in out.parents
 assert subprocess.check_output(['git','-C',str(owner),'rev-parse','HEAD'],text=True).strip()==OWNER
 g={q.name:sha(q.read_bytes()) for q in graph.iterdir()};assert len(g)==344 and sha(canonical(g))==GSH
 for key,h in PINS.items():pinned(getattr(a,key).resolve(),h)
 out.mkdir();resources=donor(ipa,a.archive.read_bytes(),out/'assets')
 prior=pinned(owner/'native/ios/city-lab/app/helios-product-appearance-x44/ExpectedCombinedGraph.v1.json','8bae71138b08edbc71d622aff894661007008f455418498df7a9392b59dee5c1')
 prior=json.loads(prior);names={r['name']for r in prior['candidate']};assert len(names)==192
 gpu=pinned(repo/'native/ios/solo/product-package/integrated-gpu.py','d25d4fba1a180ba7dffbd128b00b1f71e3689d71a9b741beb8510e58de599eaf').decode()
 excluded=ast.literal_eval(re.search(r'^EXCLUDED=(\{[^\n]+\})$',gpu,re.M).group(1));assert excluded<=names
 profile=pinned(repo/'native/ios/solo/city-stage-latency/apple-profile.py','2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29').decode()
 additional=set(re.search(r'additional=set\("([^"]+)"\.split\(\)\)',profile).group(1).split())
 baseAdapter=pinned(repo/'native/ios/solo/city-product-57/apple/apple-scope48.py','3e40831f8fde1bc44b227a0cfb9fc0f58a134eae75859b25b71371d4fe9971ef').decode()
 extra=ast.literal_eval(re.search(r'include=\(names-build\.gpu\.EXCLUDED\)\|additional\|(\{[^}]+\})',baseAdapter).group(1))
 include=(names-excluded)|additional|extra;assert len(include)==215 and include<=set(g)
 # Reuse the exact proven Mac projection, rather than trying to include iOS-only sources.
 stage=pinned(repo/'native/ios/solo/city-product-57/StageHostExtension.swift.txt','61a191c638abd0f424a214e026b0d69c8c456655f4b50c980fc34ab9dcbc41e2')
 guards=pinned(repo/'native/ios/solo/city-boundary152-native/ContactChecks.swift','aabbc5b8a4478a0d9b9e535e6e3f92e04ed0a76d3e038c079ebf52187dbe8bad').decode()
 assert guards.count('@testable import City152')==1
 (out/'ContactChecks.swift').write_text(guards.replace('@testable import City152',''))
 selected=[]
 loader=ast.literal_eval(re.search(r'^LOADER=([^\n]+)$',gpu,re.M).group(1))
 for name in sorted(include):
  path=graph/name
  if name=='CityX33PreviewResources.swift':
   s=path.read_text();assert s.count(loader)==1
   path=out/name;path.write_text(s.replace(loader,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n'))
  elif name=='CityPracticeStage.swift':
   s=path.read_bytes();path=out/name;path.write_bytes(s+b'\n'+stage)
  selected.append(path)
 # HOST_ONLY exposes X41VisualError in this Stage. This host source is
 # outside the 344 product graph, pinned to the exact authority checkout.
 x41=owner/'native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'
 pinned(x41,'335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51')
 selected.extend([x41,out/'ContactChecks.swift',D/'AppleSupport.swift'])
 run(sys.executable,'-B',D/'probe.py',repo,out/'AppleProbe.swift')
 selected.append(out/'AppleProbe.swift')
 flags=[f for f in prior['default_flags'] if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+[
  'HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW','HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE',
  'HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION','HIGHWAY_CITY_STAGE_METAL_TEST','HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY','HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY','HIGHWAY_CITY_CHASE_HOST_ONLY',
  'HIGHWAY_CITY_BOUNDARY152_QUALIFICATION','HIGHWAY_CITY_BOUNDARY152_VISUAL_SOURCE_QUALIFICATION']
 assert len(flags)==len(set(flags));defines=[x for f in flags for x in ('-D',f)]
 # Dry's already pinned City-only recipe builds 13 real Mac libraries from
 # c2400efa owner; original iOS donor's unrelated Tidal library is not used.
 dry=repo/'native/ios/solo/city-dry134-apple/run-apple.py';pinned(dry,'a83168ff67509d59751b819542927eac8716c739ec3ff7979431314cd7ddf11f')
 paths,shader_rows=load(dry).shader_sources(repo,owner,out)
 assert len(paths)==13 and sha(canonical(shader_rows))==SHADER
 rows={q.name:sha(q.read_bytes())for q in selected};assert len(rows)==len(selected)==219
 report={'schema':1,'graph':GSH,'owner':OWNER,'donorIPA':DONOR,'resourceSHA':RESOURCE,'privateInputs':PINS,'flags':flags,
         'selectedSwift':rows,'compilerSHA':sha(canonical(rows)),'shaderSHA':SHADER,'shaderRows':shader_rows,'expectedRoutePackets':96,'actualAppleSDK':False,'actualMetal':False,'actualDrawable':False,'productActivation':False}
 plan=out/'ApplePlan.json';plan.write_bytes(canonical(report))
 print('CITY152_APPLE_PLAN_PASS swift='+str(len(rows))+' compilerSHA='+report['compilerSHA']+' resources=100+1 shaders=13 actualMetal=false productActivation=false',flush=True)
 if a.check_plan:
  frontend=os.environ.get('SWIFT_FRONTEND');tool=[frontend] if frontend else [os.environ.get('SWIFTC','swiftc'),'-frontend']
  run(*tool,'-parse','-swift-version','5',*defines,*selected)
  print('CITY152_APPLE_SOURCE_LEXICAL_PASS actualAppleSDK=false actualGPU=false noProduct=true',flush=True);return
 mac=out/'maclibs';mac.mkdir()
 for title,sources in paths.items():
  airs=[]
  for i,q in enumerate(sources):
   air=mac/f'{title}-{i}.air';run('xcrun','--sdk','macosx','metal','-std=metal3.0','-mmacosx-version-min=13.0','-fno-fast-math','-c',q,'-o',air);airs.append(air)
  run('xcrun','--sdk','macosx','metallib',*airs,'-o',mac/(title+'.metallib'))
 run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',out/'mac-cache',*defines,*selected,'-o',out/'probe')
 report['actualAppleSDK']=True;plan.write_bytes(canonical(report))
 log=out/'actual-apple.log';actual=out/'actual'
 with log.open('w') as stream:run(out/'probe',out/'assets',a.witness.resolve(),a.palette.resolve(),a.pool.resolve(),mac,actual,stdout=stream,stderr=subprocess.STDOUT)
 t=log.read_text();assert 'CITY152_ACTUAL_OFFSCREEN_PRODUCT48_ZERO_GATE_PASS' in t and 'CITY152_ACTUAL_OFFSCREEN_PASS' in t
 receipt=actual/'actual-commands.json';q=json.loads(receipt.read_bytes());assert len(q)==96
 old={r['tick']:r for r in q if r['domain']=='48'};new={r['tick']:r for r in q if r['domain']=='49'}
 assert len(old)==36 and len(new)==60 and sum(k>=2122 for k in new)==23 and 2523 in new
 for k,v in old.items():
  assert all(new[k][field]==v[field] for field in ('bgraSHA256','depthSHA256','drawCounts'))
 report['actualMetal']=True;report['actualCommandReceiptSHA']=sha(receipt.read_bytes());report['actualAppleLogSHA']=sha(log.read_bytes());plan.write_bytes(canonical(report))
 print('CITY152_APPLE_GPU_RECEIPT_PASS commands=96 sharedBGRAdepthExact=36 new152=23 actualRecover=true physicalDevice=false product=false',flush=True)
if __name__=='__main__':main()
