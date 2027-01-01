#!/usr/bin/env python3
"""Frozen private City134 dry source/Apple whole-scene offscreen proof.
No app, drawable, deployment, package, repo mutation or CI launch."""
from pathlib import Path
import hashlib,json,sys,os,subprocess,platform,argparse
D=Path(__file__).resolve().parent
GSH='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c'
OWNER='c2400efa5cdf94075fe21b2c36635b503bda8bf2';ASHLEY='0758bfa07f83e87b9d0e5bc50a585a1e62a037e4'
RESOURCE='904b3f6805c3e2176de58c72c2c634f57df43da1228e8caeba2cc496e54acb1f'
SHADER='389439274c395b4da4274365e47968bf7e23397c6dc5461efe8a1ad3c92b981c'
TAPE='c404306eff6dc6103703f73430c8b4934ee5a33599203fd47c10c4a5751228e2'
PHYSICAL='a1eeae38dc5e066159a40123a7887d027a65bb3df1af3312c12bbeed12975753'
ORACLE='46759cc1cb574c6f4b4e43792007d1c937e22a550e3b34346c9555d6cc0177b3'
EXCLUDED={'CanyonModeStageController.swift','UnifiedNativeModeApplication.swift','NativeRenderer.swift','NativeArrowTouchSurface.swift','ZxcNativeGarageHost.swift','ZxcX34GarageReceiptBridge.swift','NativeFinishBoardController.swift','NativeGarageBodyBoardController.swift','NativeGarageTuningBoardController.swift'}
ADDITIONAL=set('CityMechanicalConfigurationX44.swift NativeGarageInitialAppearance.swift CityBuildingGlowOrder.swift CityBuildingGlowFrameMetal.swift CityBuildingGlowMetal.swift CityLandmarkDrawData.swift CityLandmarksMetal.swift NativeRelicHunt.swift NativeRelicCatalog.generated.swift NativeRelicDrawPlan.swift NativeCityRelicProgress.swift CityHeliosProductBindingX44.swift CityX44StreetPlacements.swift CityStreetSharedPacket.swift CityAsterionSourcePalette.swift CityBiomeAir.swift CityAsterionScenePacket.swift CityAsterionSceneMetal.swift CityAsterionParkedSort.swift CityAsterionCorePacket.swift CityAsterionDecoration.swift CityFacadeDynamic.swift CityBiomeAirMetal.swift CityShelterLedger.swift CityFirstPresentationGate.swift CityDriveLaunchReceipt.swift CityAsterionPresentationProof.swift CityPracticeFrameEvents.swift CityFullHeightStore.swift CityFullGroundSampler.swift CityRouteStopEvidence.swift NativeCityMap.swift NativeCityMapSource.generated.swift CityFullCollisionStore.swift CityCollisionSourceProjection.swift CitySourceCollisionResidency.swift CityDry134PineSource.swift CityDry134SceneSource.swift CityDry134DynamicSource.swift CityDry134PineMetalPayload.swift CityDry134PineMetal.swift'.split())

def sha(b):return hashlib.sha256(b).hexdigest()
def canonical(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def pinned(p,h):
 assert p.is_file() and not p.is_symlink(),p
 b=p.read_bytes();assert sha(b)==h,p;return b
X41_REL=Path('native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift')
X41_SHA='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51'

def x41_owner_path(owner,selected):
 # Same frozen, authentic type owner as check-adapter-host.py. Do not stub
 # stale/error or remove the original Stage host/stale-session guard.
 q=owner/X41_REL
 if any(p.name==q.name for p in selected): raise ValueError('duplicate X41 owner')
 pinned(q,X41_SHA)
 return q

def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def shader_sources(repo,owner,d):
 lab=owner/'native/ios/city-lab';frame=lab/'frame';ios=lab.parent
 shaders=d/'shader-source';shaders.mkdir();player=shaders/'player'
 run('node',frame/'terrain/visual-context-draw/make-context-shader.mjs',shaders/'Terrain.metal')
 run('node',lab/'world/vehicle-traffic-composed-metal/make-composed-traffic-shader.mjs',shaders/'Traffic.metal')
 run(sys.executable,'-B',frame/'advanced-player-draw-x33/make-player-overlays.py',player)
 original=pinned(lab/'world/city-buildings-visual-x34/CityBuildingsVisual.metal','267eb79fca5ad6de79eebae529e093f72321860e20cfaebfcf71cf1c5224a49d')
 extra=pinned(repo/'native/ios/solo/city-facade-dynamic/DynamicVertex.metal.txt','5de9d74aa50a642b2d7db70dd53bcabdb6e4c04b42542c3e524ced10456468c9')
 dynamic=shaders/'DynamicFacade.metal';dynamic.write_bytes(original+b'\n'+extra.split(b'// Same helper invoked')[0]);assert sha(dynamic.read_bytes())=='55e39bee43d776c3795c46c06197edb6c8c03166b24607e56404b8a9096ca750'
 m=json.loads((lab/'app/native-mode-integration-x34/SourceJoinManifest.json').read_text());defaults=[]
 for r in m['defaultMetalSources']:
  p=ios/r['path'];assert len(pinned(p,r['sha256']))==r['bytes'];defaults.append(p)
 paths={'Terrain':[shaders/'Terrain.metal'],'Traffic':[shaders/'Traffic.metal'],'Street':[frame/'street-draw-x30/CityStreetDraw.metal'],
        'Player':[player/'ZxcAdvancedPlayer.metal'],'Sky':[frame/'advanced-sky-draw-x33/CityAdvancedSky.metal'],
        'Buildings':[dynamic],'Skyline':[lab/'world/city-skyline-visual-x34/CitySkyline.metal'],
        'Palm':[ios/'renderer/assets/contract/palm-pack/metal/PalmMaterial.metal'],'Parked':[lab/'world/vehicle-traffic-parked-x34/CityParkedTraffic.metal'],
        'default':defaults,'Landmarks':[repo/'native/ios/solo/city-landmark-metal/CityLandmarks.metal'],
        'BuildingGlow':[frame/'helios-product-glow-x42/CityBuildingGlow.metal'],'BiomeAir':[repo/'native/ios/solo/city-biome-air/CityBiomeAir.metal']}
 rows={n:[{'name':p.name,'bytes':p.stat().st_size,'sha256':sha(p.read_bytes())} for p in q] for n,q in paths.items()}
 assert len(paths)==13 and sha(canonical(rows))==SHADER,sha(canonical(rows))
 pinned(paths['Palm'][0],'f5d311352a00ca9bda1e8c653fd8ae2f7f8b12d6e51ce7901999f66b4a541e2a')
 return paths,rows

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--check-plan',action='store_true')
 for n in ('repo','owner','graph','dynamic_overlay','dynamic_manifest','resources','dry_assets','physical_ledger','alt_tape','out'):p.add_argument(n,type=Path)
 p.add_argument('--original-source',type=Path);p.add_argument('--oracle-script',type=Path);p.add_argument('--islands',type=Path)
 a=p.parse_args();repo,owner,graph,dynamic,dm,resources,dry,physical,tape,out=(getattr(a,n).resolve() for n in ('repo','owner','graph','dynamic_overlay','dynamic_manifest','resources','dry_assets','physical_ledger','alt_tape','out'))
 assert a.check_plan or platform.system()=='Darwin','actual Apple SDK/Metal host only'
 assert not out.exists() and repo not in out.parents and owner not in out.parents
 assert subprocess.check_output(['git','-C',str(owner),'rev-parse','HEAD'],text=True).strip()==OWNER
 run('git','-C',repo,'merge-base','--is-ancestor',ASHLEY,'HEAD')
 pinned(repo/'native/ios/solo/city-dry134-scene-dynamic/SHA256SUMS','d9fccc93aae40de45594bb96440442d883bdbd5403ea0bc7532cf9dd1d41c6ed')
 files={q.name:sha(q.read_bytes()) for q in graph.iterdir()};assert len(files)==347 and sha(canonical(files))==GSH
 assert sha(dm.read_bytes())=='cd8db424a7c061c9711fc4aed6a468c94de45c5aede03d9c5d24e138e4374bed'
 dyn={}
 for row in dm.read_text().splitlines():
  h,n=row.split();pinned(dynamic/n,h);dyn[n]=h
 resources_files={str(q.relative_to(resources)):sha(q.read_bytes()) for q in sorted(resources.rglob('*')) if q.is_file()};assert len(resources_files)==104 and not any(q.is_symlink() for q in resources.rglob('*')) and sha(canonical(resources_files))==RESOURCE
 for n,h in [('facade-assets/DrySouthFacadeReceipt.json','d2dfc27a6be1abeb3c46eecf28ad4a3ac41342e315102b37135d5237330b1d45'),('facade-assets/DrySouthFacades.native.bin','ab36492005d0f6917b109dce59828cc92a2115f28678ef77d7049fba37779918'),('CityOriginalPinePlacements.generated.json','1d4e7b91c6798cbb36d00a1298ca458c3ff6ca207314b001279cc3869ca911f2'),('DrySouthOriginalPine.native-source.bin','fd50c5b6227d17e75d9f4cf87b479c7dd17f2f332b6254d1ccb94d4a3733720d')]:pinned(dry/n,h)
 pinned(physical,PHYSICAL);pinned(tape,TAPE)
 # Original Eco foliage shares one stock opaque DoubleSide material and
 # no alpha blend or extra pass. Source creation anchor is preserved.
 nightlife=pinned(owner/'src/city/nightlife.js','6d0164fcf0ecede5e6e75b2e427456ebc1049dd3035aec69801c1cdf0763625e').decode()
 view=pinned(owner/'src/city/view.js','f87b183e9da0231bc4ea34cda854399ab36fd0e8905f6fd4c75c397691c80620').decode()
 forest=nightlife.split('export function* makePalms(')[1].split('const pines=yield* batch(fir,forest.pine,210,.8,\'pine\')')[0]
 assert 'side:T.DoubleSide,vertexColors:true' in forest and 'new T.InstancedMesh(geo,material,cap)' in forest and 'const palms=yield* batch(geometry,forest.palm,48,.12,\'palm\')' in forest
 assert view.index('const blocks=yield* makeBlocks(')<view.index('const palms=yield* makePalms(')<view.index('const props=yield* makeStreetProps(')
 out.mkdir();overlay=out/'source-overlay';run(sys.executable,D/'apple-overlay.py',graph,dynamic,dm,repo,overlay)
 prior=json.loads((owner/'native/ios/city-lab/app/helios-product-appearance-x44/ExpectedCombinedGraph.v1.json').read_text());assert sha(canonical(prior))=='6ac9be53388984e113130708e1f1633350245c92c011eba43b79ec4feef9ef55'
 names={r['name'] for r in prior['candidate']};assert len(names)==192 and EXCLUDED<=names
 include=(names-EXCLUDED)|ADDITIONAL;selected=[]
 for n in sorted(include):
  q=overlay/n if (overlay/n).is_file() else dynamic/n if (dynamic/n).is_file() else graph/n
  assert q.is_file() and not q.is_symlink(),n;selected.append(q)
 assert len(selected)==len(include) and len({q.name for q in selected})==len(include)
 selected.append(x41_owner_path(owner,selected))
 flags=[f for f in prior['default_flags'] if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+['HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW','HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION','HIGHWAY_CITY_EXPANDED_134_SCOPE_QUALIFICATION','HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE','HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION','HIGHWAY_CITY_STAGE_METAL_TEST','HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY','HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY','HIGHWAY_CITY_CHASE_HOST_ONLY','HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION','HIGHWAY_CITY_DRY134_SCENE_SOURCE_QUALIFICATION','HIGHWAY_CITY_DRY134_DYNAMIC_SCENE_QUALIFICATION','HIGHWAY_CITY_DRY134_APPLE_OFFSCREEN_QUALIFICATION']
 assert len(flags)==len(set(flags));defines=[x for f in flags for x in ('-D',f)]
 paths,shader_rows=shader_sources(repo,owner,out)
 source_rows={q.name:sha(q.read_bytes()) for q in selected};source_rows['AppleDry134Offscreen.swift']=sha((D/'AppleDry134Offscreen.swift').read_bytes())
 report={'schema':1,'originalGraph':GSH,'resourceSHA':RESOURCE,'shaderSHA':SHADER,'sourceSHA':sha(canonical(source_rows)),'selectedSwift':source_rows,'flags':flags,'shaderRows':shader_rows,'tapeSHA':TAPE,'physicalLedgerSHA':PHYSICAL,'forestOrder':{'sourceNightlifeSHA':'6d0164fcf0ecede5e6e75b2e427456ebc1049dd3035aec69801c1cdf0763625e','sourceViewSHA':'f87b183e9da0231bc4ea34cda854399ab36fd0e8905f6fd4c75c397691c80620','sameMaterial':True,'additionalDryRequiresZeroPalms':True},'oracleSHA':ORACLE,'appleMetal':False,'actualDrawable':False,'productActivation':False}
 assert canonical(report)==(D/'ApplePlan.json').read_bytes(),'dry134 Apple source plan drift'
 (out/'ApplePlan.json').write_bytes(canonical(report));print('DRY134_APPLE_PLAN_PASS swift='+str(len(source_rows))+' sourceSHA='+report['sourceSHA']+' resources='+str(len(resources_files))+' shaders='+str(len(paths))+' noProduct=true',flush=True)
 if a.check_plan:
  frontend=os.environ.get('SWIFT_FRONTEND');tool=[frontend] if frontend else [os.environ.get('SWIFTC','swiftc'),'-frontend'];run(*tool,'-parse','-swift-version','5',*defines,*selected,D/'AppleDry134Offscreen.swift');print('DRY134_APPLE_SOURCE_LEXICAL_PASS actualAppleSDK=false actualGPU=false noProduct=true',flush=True);return
 assert a.original_source and a.oracle_script and a.islands,'independent original source oracle required after actual GPU'
 pinned(a.oracle_script.resolve(),ORACLE);pinned(a.islands.resolve(),'76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51')
 mac=out/'maclibs';mac.mkdir()
 for title,sources in paths.items():
  airs=[]
  for i,q in enumerate(sources):
   air=mac/f'{title}-{i}.air';run('xcrun','--sdk','macosx','metal','-std=metal3.0','-mmacosx-version-min=13.0','-fno-fast-math','-c',q,'-o',air);airs.append(air)
  run('xcrun','--sdk','macosx','metallib',*airs,'-o',mac/(title+'.metallib'))
 # Existing unchanged original stock forest shader also compiles actual iOS16;
 # do not confuse this compile target with actual iPhone rendering.
 run('xcrun','--sdk','iphoneos','metal','-std=metal3.0','-mios-version-min=16.0','-fno-fast-math','-c',paths['Palm'][0],'-o',out/'pine-ios.air')
 run('xcrun','--sdk','iphoneos','metallib',out/'pine-ios.air','-o',out/'pine-ios.metallib')
 run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',out/'mac-cache',*defines,*selected,D/'AppleDry134Offscreen.swift','-o',out/'probe')
 actual=out/'actual';log=out/'actual-apple.log'
 with log.open('w') as stream:run(out/'probe',resources,dry,physical,tape,mac,actual,stdout=stream)
 assert 'DRY134_APPLE_OFFSCREEN_PASS' in log.read_text()
 # Exact independent original evaluation at unsnapped actual Apple cameras;
 # explicit named tolerance only for physical pose comparison to source tape.
 run('node',a.oracle_script.resolve(),a.original_source.resolve(),resources,tape,TAPE,actual/'actual-apple-camera.json',dry/'facade-assets/DrySouthFacadeReceipt.json',a.islands.resolve(),out/'actual-original-oracle.json','verify-apple-pose-tolerance')
 stats=json.loads((out/'actual-original-oracle.json').read_text())['stats'];assert stats['frames']==7 and stats['newOwnerFrames']==5 and stats['oldOwnerFrames']==2 and stats['paletteWords']==112 and stats['extensionPineWords']==stats['extensionPineIDs']*16
 report['appleMetal']=True;report['actualDrawable']=False;report['actualCameraSHA']=sha((actual/'actual-apple-camera.json').read_bytes());report['originalOracleSHA']=sha((out/'actual-original-oracle.json').read_bytes());report['originalOracleStats']=stats
 (out/'ApplePlan.json').write_bytes(canonical(report));print('DRY134_APPLE_GPU_SOURCE_ORACLE_PASS',json.dumps(stats,sort_keys=True),'actualMetal=true physicalDevice=false product=false',flush=True)
if __name__=='__main__':main()
