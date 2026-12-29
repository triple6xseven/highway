#!/usr/bin/env python3
"""One exact Native Lab source graph and original build-resource inventory.
No runtime admission, no substitute renderer, signing, link or IPA on host.
"""
import argparse,hashlib,importlib.util,json,os,re,shutil,subprocess,sys,tempfile
from pathlib import Path,PurePosixPath
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[3]
INTEGRATION=REPO/'native/ios/appearance/integration'
BASE236='bf71b2e7b74887499e150f86a029c742c2f8c2d20ac6e41630eff510e5ea197e'
OWNER='c2400efa5cdf94075fe21b2c36635b503bda8bf2'
PACKAGE='cbe61ae61e47f1031b78bcf654eb221daadf55cf72a39d35aee7ef9c259e0ae7'
EXPECTED282='d264abf0433bbc65b608ad1af4ec42894be3a4fc4f9fdfdd55e26d5aa593d351'
EXPECTED_SHADERS='1b1f1ceaa308d56a06447e122ea0f7079c016ca01d1090c6330f737642d95c54'
OVERLAYS=('paused-garage','garage-frame-pump','garage-landscape','garage-controller','garage-startup','city-first-frame','city-live-audio')
ALLOWED=('native/ios/solo/events/','native/ios/solo/highway/','native/ios/solo/launch/','native/ios/solo/records/','native/ios/solo/settings/','native/ios/solo/vehicle-audio/','native/ios/solo/vehicle-materials/','native/ios/solo/last-light/','native/ios/solo/exploration/','native/ios/network/transport/','native/ios/network/crypto/','native/ios/network/city-pose/')
def need(ok,msg):
 if not ok:raise ValueError(msg)
def load(name,p):
 spec=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def sha(data):return hashlib.sha256(data).hexdigest()
def canonical(data):return (json.dumps(data,sort_keys=True,separators=(',',':'))+'\n').encode()
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def regular(root,rel):
 p=PurePosixPath(rel);need(not p.is_absolute() and p.as_posix()==rel and '..' not in p.parts,'unsafe source path')
 path=root
 for item in p.parts:
  path=path/item;need(not path.is_symlink(),'symlink '+rel)
 need(path.is_file(),'missing source '+rel);return path.read_bytes()
def add_extras(files,rows,repo=REPO):
 need(type(rows)==list and len(rows)==52,'exact 52-role inventory required')
 seen=set();reused=[];added=[]
 for row in rows:
  need(type(row)==dict and set(row)=={'path','bytes','sha256','reuse'},'invalid source row')
  rel=row['path'];need(type(rel)==str and rel not in seen and rel.startswith(ALLOWED),'duplicate or foreign source '+str(rel));seen.add(rel)
  p=PurePosixPath(rel);name=p.name
  need(re.fullmatch(r'[A-Za-z0-9._-]+\.swift',name) and not {'test','tests','fixtures','tools'}.intersection(x.lower() for x in p.parts) and not name.endswith(('Checks.swift','Tests.swift')),'nonproduction source '+rel)
  b=regular(repo,rel);need(len(b)==row['bytes'] and sha(b)==row['sha256'],'extra source drift '+rel)
  need(not re.search(rb'(?<![A-Za-z0-9_])@(?:main|UIApplicationMain)\b',b),'new app entry '+rel)
  if row['reuse'] is True:
   need(rel.startswith('native/ios/solo/vehicle-audio/') and name in files and files[name]==b,'nonidentical or unexpected repeated owner '+name)
   reused.append(name)
  else:
   need(row['reuse'] is False and name not in files,'competing owner '+name);files[name]=b;added.append(name)
 need(len(reused)==6 and len(added)==46,'wrong explicit additions/reuses')
 return sorted(added),sorted(reused)
def prepare(x,work):
 wave=load('wave',INTEGRATION/'x39/verify-wave.py');prior=load('prior',INTEGRATION/'garage-frame-pump/overlay.py')
 need(wave.git(x,'rev-parse','HEAD').decode().strip()==OWNER,'owner pin')
 q=work/'combined';run(sys.executable,'-B',INTEGRATION/'x39/prepare-combined.py',x,q)
 manifest=json.loads((q/'CombinedGraph.v1.json').read_text());need(sha(canonical(manifest))==wave.COMBINED,'combined graph drift')
 src=q
 for name in OVERLAYS:
  dst=work/name;run(sys.executable,'-B',INTEGRATION/name/'overlay.py',src,dst);src=dst
 files={p.name:regular(src,p.name) for p in src.iterdir()};need(len(files)==206,'wrong prior actual graph')
 paths=wave.source_plan(REPO,json.loads((INTEGRATION/'x39/owner-guard-sources.json').read_text()),files)
 changes={}
 for rel in [*paths,wave.BRIDGE]:
  b=regular(REPO,rel);name=Path(rel).name;changes[name]=sha(b)
  if rel==wave.HOST:
   need(changes[name]=='e5494c3987a03e5d4d65820dbb2b43035b7b0311f246377178bb5169b2609a9a','wave host drift')
   files[name]=prior.host(b.decode()).encode()
  else:files[name]=b
 cfg=regular(x,wave.CFG);name=Path(wave.CFG).name;need(name not in files,'duplicate mechanical configuration')
 changes[name]=sha(cfg);files[name]=cfg
 need(sha(canonical(changes))=='bbb577f65c746b813c249fc03ff4005d3b6ea41ed43f271d4261352b787db6b6','original 222 guard drift')
 need(len(files)==236 and sha(canonical({n:sha(b) for n,b in files.items()}))==BASE236,'prior 236 source graph drift')
 extras=json.loads((HERE/'ExtraSources.v1.json').read_text());need(extras.get('schema')==1,'wrong extra manifest')
 added,reused=add_extras(files,extras['sources']);need(len(files)==282,'wrong final graph')
 need([n for n,b in files.items() if re.search(rb'(?m)^@main\b',b)]==['UnifiedNativeModeApplication.swift'],'single native app entry required')
 return files,manifest,added,reused
def asset_and_shaders(x,work):
 paused=load('resource_preflight',INTEGRATION/'paused-garage/verify.py')
 assets=paused.prepare_assets(x,work)
 p=x/'native/ios/city-lab/app/native-mode-product-x34/build-unified-product.py';paused.pinned(p,'6cf3611cbad9696d354eea3caade889627b01a7ff45f94902cda8257f424e0a5')
 pkg=load('product',p);target=work/'package';target.mkdir();staged,extra,rows=pkg.stage(target,assets);paused.exact_package(rows)
 lab=x/'native/ios/city-lab';frame=lab/'frame';ios=lab.parent
 shaders=work/'shader-source';shaders.mkdir();player=shaders/'player'
 run('node',frame/'terrain/visual-context-draw/make-context-shader.mjs',shaders/'Terrain.metal')
 run('node',lab/'world/vehicle-traffic-composed-metal/make-composed-traffic-shader.mjs',shaders/'Traffic.metal')
 run(sys.executable,'-B',frame/'advanced-player-draw-x33/make-player-overlays.py',player)
 paths={'Terrain':[shaders/'Terrain.metal'],'Traffic':[shaders/'Traffic.metal'],'Street':[frame/'street-draw-x30/CityStreetDraw.metal'],
        'Player':[player/'ZxcAdvancedPlayer.metal'],'Sky':[frame/'advanced-sky-draw-x33/CityAdvancedSky.metal'],
        'Buildings':[lab/'world/city-buildings-visual-x34/CityBuildingsVisual.metal'],'Skyline':[lab/'world/city-skyline-visual-x34/CitySkyline.metal'],
        'Palm':[ios/'renderer/assets/contract/palm-pack/metal/PalmMaterial.metal'],'Parked':[lab/'world/vehicle-traffic-parked-x34/CityParkedTraffic.metal'],
        'default':pkg.join.default_library_sources()}
 need(len(paths)==10 and all(v for v in paths.values()),'wrong canonical shader inventory')
 shader_rows={}
 for title,ps in paths.items():
  data=[];names=set()
  for p in ps:
   need(p.is_file() and not p.is_symlink() and p.name not in names,'missing or duplicate shader source')
   names.add(p.name);b=p.read_bytes();data.append({'name':p.name,'bytes':len(b),'sha256':sha(b)})
  shader_rows[title]=data
 need(pkg.base.BUNDLE=='io.github.triple6xseven.highway.nativeprototype' and pkg.base.NAME=='HighwayNative','native identity drift')
 return rows,shader_rows,paths

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('owner',type=Path);p.add_argument('output',type=Path);p.add_argument('--apple',action='store_true');a=p.parse_args()
 x=a.owner.resolve();requested=a.output.absolute();need(not requested.is_symlink() and not requested.exists() and requested.parent.is_dir(),'fresh isolated output required');out=requested.parent.resolve()/requested.name;need(x not in out.parents and REPO not in out.parents,'output outside checkouts required');out.mkdir()
 with tempfile.TemporaryDirectory(prefix='hwy-single-product-') as name:
  work=Path(name);files,m,added,reused=prepare(x,work)
  graph=out/'Sources';graph.mkdir();inputs=[]
  for n,b in sorted(files.items()):
   f=graph/n;f.write_bytes(b);inputs.append(f)
  input_sha={n:sha(b) for n,b in files.items()};source_digest=sha(canonical(input_sha));need(source_digest==EXPECTED282,'combined source receipt drift')
  flags=m['default_flags'];diag=m['diagnostic_flags'];defs=lambda ds:[v for d in ds for v in ('-D',d)]
  rows,shader_rows,shader_paths=asset_and_shaders(x,work)
  need(sha(canonical(rows))==PACKAGE and sha(canonical(shader_rows))==EXPECTED_SHADERS,'resource or shader plan drift')
  report={'schema':1,'owner':OWNER,'base236':BASE236,'sourceSHA':source_digest,'inputs':input_sha,'added':added,'identicalReused':reused,'defaultFlags':flags,'diagnosticFlags':diag,'bundleID':'io.github.triple6xseven.highway.nativeprototype','entry':'UnifiedNativeModeApplication.swift','resourceSHA':PACKAGE,'resources':rows,'metalSources':shader_rows,'metalSourceSHA':EXPECTED_SHADERS,'activeOwnerModes':['bounded City preview','restricted Canyon practice/recorded preview'],'extraSourcesNotActivated':True,'metalCompiled':False,'linked':False,'ipa':False,'runtime':False,'physicalDevice':False,'appleSDK':None,'xcode':None,'optimizedObjectSHA':None,'optimizedObjectBytes':0}
  if a.apple:
   sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
   cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-cache-path',work/'modules','-parse-as-library','-swift-version','5']
   run(*cmd,'-typecheck',*defs(diag),*inputs)
   obj=out/'HighwayUnifiedCandidate.o';run(*cmd,'-O','-whole-module-optimization','-emit-object','-module-name','HighwayUnifiedCandidate','-o',obj,*defs(flags),*inputs)
   need('Mach-O 64-bit object arm64' in subprocess.check_output(['file',str(obj)],text=True) and obj.stat().st_size>0,'actual iPhoneOS object required')
   report.update(appleSDK=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-version'],text=True).strip(),xcode=subprocess.check_output(['xcodebuild','-version'],text=True).strip().replace('\n',' / '),optimizedObjectSHA=sha(obj.read_bytes()),optimizedObjectBytes=obj.stat().st_size)
   print('ASHLEY_UNIFIED_PRODUCT_IPHONEOS_OBJECT_PASS inputs=282 sha='+source_digest+' objectSHA='+report['optimizedObjectSHA']+' linked=false ipa=false',flush=True)
  else:
   cmd=[os.environ.get('SWIFTC','swiftc'),'-frontend','-parse','-swift-version','5']
   for ds in [flags,diag]:run(*cmd,*defs(ds),*inputs)
   # Typed Linux cross-module check of the actual portable Solo/relay source
   # owners, exact same files as the final source inventory. CryptoKit-only
   # implementations and UIKit/Metal remain appropriately unavailable here.
   extras=json.loads((HERE/'ExtraSources.v1.json').read_text())['sources']
   pure=[graph/Path(r['path']).name for r in extras]+[graph/n for n in ('FleetStockResources.swift','FleetStockMetal.swift','RelayProtocol.swift')]
   need(len(pure)==55 and len(set(pure))==55,'portable inventory drift')
   run(os.environ.get('SWIFTC','swiftc'),'-typecheck','-swift-version','5','-parse-as-library','-module-cache-path',work/'host-modules',*pure)
   print('ASHLEY_UNIFIED_PRODUCT_PORTABLE_TYPECHECK_PASS inputs=55 appleSDK=false runtime=false',flush=True)
  report['lexicalOrAppleCompilationPassed']=True
  with (out/'SourceProductReceipt.json').open('x') as f:json.dump(report,f,indent=2,sort_keys=True);f.write('\n')
  print('ASHLEY_UNIFIED_PRODUCT_GRAPH_PASS inputs=282 added=46 reused=6 appEntries=1 sourceSHA='+source_digest+' resources=82 bytes=48055767 metalLibraryPlans=10 metalSourceSHA='+EXPECTED_SHADERS+' metalCompiled=false linked=false ipa=false',flush=True)
if __name__=='__main__':main()
