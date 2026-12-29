#!/usr/bin/env python3
"""Actual X44 frozen Stage with exact owner pin. Host source and Apple offscreen
tests are independent. Offscreen render never submits a CAMetalDrawable.
"""
import argparse,hashlib,importlib.util,json,os,plistlib,re,shutil,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
REPO=HERE.parents[4]
X44="c2400efa5cdf94075fe21b2c36635b503bda8bf2"
WAVE="bbb577f65c746b813c249fc03ff4005d3b6ea41ed43f271d4261352b787db6b6"
FLAGS=["HIGHWAY_ASSET_CONTRACT_HOST_ONLY","HIGHWAY_PALM_PACK_HOST_ONLY","HIGHWAY_CITY_TERRAIN_HOST_ONLY","HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY","HIGHWAY_STOCK_TERRAIN_HOST_ONLY","HIGHWAY_CITY_STAGE_HOST_ONLY","HIGHWAY_CITY_CHASE_VIEW","HIGHWAY_CITY_CHASE_HOST_ONLY","HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK","HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE","HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE"]
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def sha(b):return hashlib.sha256(b).hexdigest()
def pinned(p,h):
 b=p.read_bytes()
 if p.is_symlink() or sha(b)!=h:raise ValueError("unreviewed source "+str(p))
 return b
def load(name,p):
 spec=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def defs(flags):return [x for f in flags for x in ("-D",f)]
def exact_package(rows):
 canonical=(json.dumps(rows,sort_keys=True,separators=(',',':'))+'\n').encode()
 if len(rows)!=82 or sum(r['bytes'] for r in rows.values())!=48055767 or sha(canonical)!='cbe61ae61e47f1031b78bcf654eb221daadf55cf72a39d35aee7ef9c259e0ae7':
  raise ValueError('exact unified product resource readback drift')
 print('ASHLEY_PAUSED_GARAGE_PACKAGE_PASS leaves=82 bytes=48055767 canonical=cbe61ae61e47f1031b78bcf654eb221daadf55cf72a39d35aee7ef9c259e0ae7',flush=True)
def prepare_assets(x,work):
 # The authentic package verifier deliberately requires this exact root.
 # Do not bypass it with tar.extractall or a differently named folder.
 source=x/'native/ios/city-lab/package/advanced-preview-x33'
 tool=source/'stage_preview_assets.py';archive=source/'Highway-X33-PreviewAssets.tar.gz'
 pinned(tool,'47f3be2f76ae3142737f8e551c685d1e35a7b4bbb5854e8bd0b64d95022f2cbf')
 pinned(archive,'bcef73c573bd56b6b8b69de6bfb90e022d4546967cfebc59a376ade46ad40ac8')
 assets=work/'GeneratedPreviewAssets'
 run(sys.executable,tool,'extract',archive,assets)
 return assets
def check_package(x,assets,work):
 p=x/'native/ios/city-lab/app/native-mode-product-x34/build-unified-product.py'
 pinned(p,'6cf3611cbad9696d354eea3caade889627b01a7ff45f94902cda8257f424e0a5')
 product=load('package_preflight',p);target=work/'package-preflight';target.mkdir()
 packed,_,rows=product.stage(target,assets)
 exact_package(rows)
 return packed
def host(x,graph,assets,work,packed):
 names=json.loads((HERE/'host-sources.json').read_text())
 if len(names)!=len(set(names)) or not all((graph/n).is_file() and Path(n).name==n for n in names):raise ValueError("host source list")
 extra=x/'native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift'
 pinned(extra,'335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51')
 cfg=x/'native/ios/city-lab/world/helios-product-tuning-x44/CityMechanicalConfigurationX44.swift'
 pinned(cfg,'9f2237217f19ee689afb3f3e5baf58f2b8b935ded4122370e99d78abe9598a7d')
 source=pinned(REPO/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift','b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86').decode()
 marker='@main @MainActor enum ZxcSelectionHostChecks'
 if source.count(marker)!=1:raise ValueError("host fixture")
 s=(graph/'ZxcX34KitFrame.swift').read_text()
 a=s.index('    static func supports(');b=s.index('    init(accepted:',a)
 fixture=work/'SelectionFixture.swift'
 fixture.write_text(source.split(marker)[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[a:b]+'}\n')
 swift=os.environ.get('SWIFTC','swiftc')
 args=['-use-ld=lld'] if sys.platform.startswith('linux') else []
 run(swift,'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5',*args,'-module-cache-path',work/'modules',*defs(FLAGS),*[graph/n for n in names],extra,cfg,fixture,HERE/'PausedSourceChecks.swift','-o',work/'host')
 run(work/'host',assets,packed)
def apple(x,combined,graph,assets,work):
 m=json.loads((combined/'CombinedGraph.v1.json').read_text())
 flags=m['default_flags'];diag=m['diagnostic_flags']
 # Reuse the exact previously Apple-qualified 222-source guard manifest.
 # Only four source owners differ from that receipt.
 wave=load('wave',HERE.parent/'x39/verify-wave.py')
 files={p.name:p for p in graph.iterdir()}
 paths=wave.source_plan(REPO,json.loads((HERE.parent/'x39/owner-guard-sources.json').read_text()),files)
 changes={}
 for rel in [*paths,wave.BRIDGE]:
  p=REPO/rel;files[p.name]=p;changes[p.name]=sha(p.read_bytes())
 cfg=x/wave.CFG;files[cfg.name]=cfg;changes[cfg.name]=sha(cfg.read_bytes())
 if sha(wave.canonical(changes))!=WAVE or len(files)!=222:raise ValueError("prior exact Apple receipt source drift")
 sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
 for f in [flags,diag]:
  run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',work/'ios-cache',*defs(f),*files.values())
 print('ASHLEY_PAUSED_GARAGE_IPHONEOS_SDK_PASS inputs=222 changedOwners=6')
 # Existing authenticated single bundle assets and shader generators.
 lab=x/'native/ios/city-lab';frame=lab/'frame';ios=lab.parent
 product=load('unified_build',lab/'app/native-mode-product-x34/build-unified-product.py')
 join=load('unified_join',lab/'app/native-mode-product-x34/join-unified-source.py')
 bundle=work/'CityProbe.bundle';res=bundle/'Contents/Resources';res.mkdir(parents=True)
 (bundle/'Contents/Info.plist').write_bytes(plistlib.dumps({'CFBundlePackageType':'BNDL','CFBundleIdentifier':'io.github.highway.test.paused-garage','CFBundleVersion':'1'}))
 assetwork=work/'pack';assetwork.mkdir()
 packed,_,rows=product.stage(assetwork,assets)
 exact_package(rows)
 for p in packed.iterdir():
  if p.is_dir():shutil.copytree(p,res/p.name)
  else:shutil.copy2(p,res/p.name)
 run('node',frame/'terrain/visual-context-draw/make-context-shader.mjs',work/'Terrain.metal')
 run('node',lab/'world/vehicle-traffic-composed-metal/make-composed-traffic-shader.mjs',work/'Traffic.metal')
 player=work/'player'
 run(sys.executable,frame/'advanced-player-draw-x33/make-player-overlays.py',player)
 pinned(player/'ZxcAdvancedPlayer.metal','a2bb531cbb2ac35cfd38aa078bba274ecbbcdf4c78bb2daae9243cf4953d3c81')
 shaders=[('Terrain',work/'Terrain.metal'),('Traffic',work/'Traffic.metal'),('Street',frame/'street-draw-x30/CityStreetDraw.metal'),
          ('Player',player/'ZxcAdvancedPlayer.metal'),('Sky',frame/'advanced-sky-draw-x33/CityAdvancedSky.metal'),
          ('Buildings',lab/'world/city-buildings-visual-x34/CityBuildingsVisual.metal'),('Skyline',lab/'world/city-skyline-visual-x34/CitySkyline.metal'),
          ('Palm',ios/'renderer/assets/contract/palm-pack/metal/PalmMaterial.metal'),('Parked',lab/'world/vehicle-traffic-parked-x34/CityParkedTraffic.metal')]
 def compile_library(name,inputs):
  airs=[]
  for i,s in enumerate(inputs):
   a=work/f'{name}-{i}.air';run('xcrun','--sdk','macosx','metal','-fno-fast-math','-c',s,'-o',a);airs.append(a)
  run('xcrun','--sdk','macosx','metallib',*airs,'-o',res/(name+'.metallib'))
 compile_library('default',join.default_library_sources())
 for name,p in shaders:compile_library(name,[p])
 selected=[]
 # Mac offscreen uses the actual Stage/asset/Metal owners, not UIKit board
 # or drive application. Only the known platform-only loader seam changes.
 # Reuse the unchanged base graph for non-UI GPU sources.
 exclude={'CanyonModeStageController.swift','UnifiedNativeModeApplication.swift','NativeRenderer.swift','NativeArrowTouchSurface.swift','ZxcNativeGarageHost.swift','ZxcX34GarageReceiptBridge.swift','NativeFinishBoardController.swift','NativeGarageBodyBoardController.swift','NativeGarageTuningBoardController.swift'}
 for p in graph.iterdir():
  if p.name=='CityX33PreviewResources.swift':
   s=p.read_text();a='#if canImport(UIKit) && canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)\nimport UIKit\n'
   if s.count(a)!=1:raise ValueError('exact loader guard drift')
   q=work/p.name;q.write_text(s.replace(a,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n',1));selected.append(q)
  elif p.name not in exclude:selected.append(p)
 selected.append(cfg)
 use=[f for f in flags if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+['HIGHWAY_CITY_STAGE_METAL_TEST']
 run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',work/'mac-cache',*defs(use),*selected,HERE/'PausedAppleGPUChecks.swift','-o',work/'apple')
 run(work/'apple',bundle)
def main():
 p=argparse.ArgumentParser();p.add_argument('x44',type=Path);p.add_argument('--apple',action='store_true');p.add_argument('--graph-only',action='store_true');p.add_argument('--resources-only',action='store_true');a=p.parse_args()
 x=a.x44.resolve()
 if subprocess.check_output(['git','-C',str(x),'rev-parse','HEAD'],text=True).strip()!=X44:raise ValueError("owner pin")
 with tempfile.TemporaryDirectory(prefix='ashley-paused-garage-') as name:
  work=Path(name)
  if a.resources_only:
   check_package(x,prepare_assets(x,work),work);return
  combined=work/'combined';base=work/'overlay';graph=work/'parked-overlay'
  run(sys.executable,HERE.parent/'x39/prepare-combined.py',x,combined)
  run(sys.executable,HERE/'overlay.py',combined,base)
  run(sys.executable,HERE/'parked-overlay.py',base,graph)
  if a.graph_only:return
  assets=prepare_assets(x,work)
  if a.apple:apple(x,combined,graph,assets,work)
  else:
   packed=check_package(x,assets,work)
   host(x,graph,assets,work,packed)
if __name__=='__main__':main()
