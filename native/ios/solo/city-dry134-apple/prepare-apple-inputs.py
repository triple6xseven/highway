#!/usr/bin/env python3
"""Recreate frozen dry134 Apple proof inputs, from authenticated artifacts only.
No Store/IPA modifications, product activation, real Apple run or CI launch.
Never writes into any input checkout or artifact dir. No historical 63k/142k route reruns.
"""
from pathlib import Path
import argparse,hashlib,io,json,os,shutil,subprocess,sys
C='c2400efa5cdf94075fe21b2c36635b503bda8bf2';R='9c9b6057e748332cb172de3b7a96a4158debb9c6';TREE='b6ee798ba74c022ec92094864d083bbe56fb7cd1';LOCK='ea006c1f6ec0842d75eb99599d9b1864d3e0a434';ASHLEY='0758bfa07f83e87b9d0e5bc50a585a1e62a037e4'
DONOR='991117e4ddcbc87e34f6e465e39c82402d452822841e4a6cab466a88dbb6ed49';FULL='cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48';HEIGHT='0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a';HEIGHT_MANIFEST='2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42';DAMAGE38='52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4'
SELECTED='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f';WAVE='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949';OBS91='11612369ff57eb6bcf5e37d962666b23a2ec2f186aecf44a04c65f1cab492f3a';GRAPH91='f18f728311cf16e38f44bfd7788115e9b8905a1bcd73971c89254c4e507478c2';OBS134='868e348315dec2126c056b4448300fbc10ed34bc4dc57be9e63088983ec170d1';GRAPH134='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c';RESOURCE='904b3f6805c3e2176de58c72c2c634f57df43da1228e8caeba2cc496e54acb1f';DYNAMIC='cd8db424a7c061c9711fc4aed6a468c94de45c5aede03d9c5d24e138e4374bed';TAPE='c404306eff6dc6103703f73430c8b4934ee5a33599203fd47c10c4a5751228e2';PINE_PHYS='a1eeae38dc5e066159a40123a7887d027a65bb3df1af3312c12bbeed12975753'
THREE='1c1843e141cc0ec5d1f9b16784438c49bf039509066d7814e06bf8927750340f'

# Existing exact generation scripts. For locally supplied frozen owner only,
# the fresh CI git fetch prologue is replaced by a read-only symlink. Every
# actual graph body and intermediate generator remains the original recipe.
PIN={
 'product-garage-entry/prepare.sh':'2fef47237121531d83472f9a2edaae84bde0a1a5ad21c96a80295779537df660',
 'city-product-57/prepare.sh':'1408880e4346d8e105710d00dea4d9b0a0ae207a09fd56795e7ec6f3f6dd77dd',
 'city-north118-observed91/CityObserved91Capabilities.generated.json':'2a103e56e094ffb8174131e96733631ac55d4a342d9e45244c5549200e3df94a',
 'city-observed91/export91.py':'07aeac494d0ea662d101fe705907892dce9eb703e98736f382ad296366bb02f4',
 'city-observed91/overlay91.py':'2634488e2271275279e632db521e2babbeda2ab7346516c5051f576d2f94c45f',
 'city-observed91/matched91.py':'298dbf22cb6940daa0ef6a33be758555cddf802e5a6fd0202839c28c61ba7c48',
 'city-observed91/harden91.py':'11427a05bd35467e2750f7087425ad26bae493755753dd3edddf25c0c6f56e26',
 'city-observed134/export134.py':'fc1e5091521407013ca78f20d466891891f249bdb891f425f4bb4b3b9c1a62de',
 'city-observed134/overlay134.py':'91d5f8083a48e441543ce41dd70954240569838275a211958ee5666e7a881494',
 'city-observed134/SouthObserved134Plans.generated.json':'7b5411caa85ec0d2540d1a8baefde4eb3c36ca27d384b61765c6728932b5326c',
 'city-dry134-source/camera-overlay.py':'6d97ee4db80a0284e45b67e09c9f16d9e1b969287ce8ed904ec3afbed12b80a6',
 'city-dry134-source/StageHostExtension.swift.txt':'61a191c638abd0f424a214e026b0d69c8c456655f4b50c980fc34ab9dcbc41e2',
 'city-dry134-scene-source/overlay134-scene.py':'06e840acdee57a4e2b8b698bcc03d8148b63ed8f46e803278b0b92fe6258b0ca',
 'city-dry134-scene-source/overlay-leaf-sha.txt':'85864063d3578f8cba4020cb47704b70b9c56937507710fff76f8bb1d777080c',
 'city-dry134-scene-dynamic/overlay-dynamic-scene.py':'3ca6a77512bebe38af14fef6fe61eef262b1a143df7df00b4d71f9b945d89fa9',
 'city-dry134-scene-dynamic/overlay-leaf-sha.txt':DYNAMIC,
 'city-dry-network-source/frozen-source/prepare-route-source.py':'7f89eb3262e26a63af637581a20d0c7ff3f4bd2bc2c23bffd824ccec67d152cc',
 'city-dry-network-source/frozen-source/replay.mjs':'07fb7aeb87f5d7cb810bf986789895e57ae779d25a93496f758ec73f9bc074bc',
 'city-dry-network-source/frozen-source/alt223.capsule.json':'ea1e9800dbc1d074c03ab05ca9d29aa2ac7c6b0a99bd352ed0b2889d7a992426',
 'city-dry-network-source/addendum-source/verify-sparse-camera-apple-tolerance.mjs':'46759cc1cb574c6f4b4e43792007d1c937e22a550e3b34346c9555d6cc0177b3',
 'city-pine-physical-source/evidence/CityOriginalPinePhysicalLedger.generated.json':PINE_PHYS,
}
# Frozen repo evidence already contains all four dry source payloads. Do not
# commit an additional bulky binary bundle or rerun the previous route audit.
ASSETS={'DrySouthFacadeReceipt.json':('facade-assets/DrySouthFacadeReceipt.json','d2dfc27a6be1abeb3c46eecf28ad4a3ac41342e315102b37135d5237330b1d45'),'DrySouthFacades.native.bin':('facade-assets/DrySouthFacades.native.bin','ab36492005d0f6917b109dce59828cc92a2115f28678ef77d7049fba37779918'),'CityOriginalPinePlacements.generated.json':('CityOriginalPinePlacements.generated.json','1d4e7b91c6798cbb36d00a1298ca458c3ff6ca207314b001279cc3869ca911f2'),'DrySouthOriginalPine.native-source.bin':('DrySouthOriginalPine.native-source.bin','fd50c5b6227d17e75d9f4cf87b479c7dd17f2f332b6254d1ccb94d4a3733720d')}

def sha(b):return hashlib.sha256(b).hexdigest()
def canonical(v):return (json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
def pinned(p,h):
 assert p.is_file() and not p.is_symlink(),p
 b=p.read_bytes();assert sha(b)==h,(p,sha(b),h);return b
def run(*a,**kw):
 print('PREPARE_STEP',Path(str(a[0])).name,*map(str,a[1:3]),flush=True);return subprocess.run(list(map(str,a)),check=True,**kw)
def tree(p,n,h):
 q=list(p.rglob('*'));assert not any(f.is_symlink() for f in q)
 d={str(f.relative_to(p)):sha(f.read_bytes()) for f in q if f.is_file()};assert len(d)==n and sha(canonical(d))==h,(p,len(d),sha(canonical(d)),h);return d
def manifest(p,manifest):
 for row in manifest.read_text().splitlines():
  h,n=row.split();pinned(p/n,h)
 assert len([p for p in p.iterdir() if p.is_file()])==len(manifest.read_text().splitlines())
def cat_git(owner,obj):return subprocess.check_output(['git','-C',str(owner),'show',obj])
def main():
 ap=argparse.ArgumentParser(description=__doc__)
 for n in ('repo','owner','donor54','full_source','scene_assets','out'):ap.add_argument(n,type=Path)
 ap.add_argument('--node-modules',type=Path,help='authentic preinstalled original node_modules; if omitted install from exact Git package-lock in new scratch only')
 a=ap.parse_args();repo,owner,donor,full,scene,out=(getattr(a,n).resolve() for n in ('repo','owner','donor54','full_source','scene_assets','out'))
 assert not out.exists() and all(q not in out.parents for q in (repo,owner,full,scene))
 assert subprocess.check_output(['git','-C',str(owner),'rev-parse','HEAD'],text=True).strip()==C
 assert subprocess.check_output(['git','-C',str(owner),'rev-parse',R+':src'],text=True).strip()==TREE
 assert subprocess.check_output(['git','-C',str(owner),'rev-parse',R+':package-lock.json'],text=True).strip()==LOCK
 run('git','-C',repo,'merge-base','--is-ancestor',ASHLEY,'HEAD')
 assert subprocess.check_output(['node','--version'],text=True).strip()=='v24.24.0','exact Node runtime'
 pinned(donor,DONOR);assert donor.name=='Highway-Native-Lab-0.1.23-build54-city-contact-unsigned.ipa'
 for n,h in [('collision-source.json',FULL),('height.bin',HEIGHT),('height.json',HEIGHT_MANIFEST)]:pinned(full/n,h)
 pinned(scene/'damage38.json',DAMAGE38)
 solo=repo/'native/ios/solo'
 for n,h in PIN.items():pinned(solo/n,h)
 out.mkdir();(out/'owner').symlink_to(owner,target_is_directory=True);(out/'full-source').symlink_to(full,target_is_directory=True);(out/'scene-assets').symlink_to(scene,target_is_directory=True)
 (out/'donor54').mkdir();d=out/'donor54'/donor.name
 try:os.link(donor,d)
 except OSError:shutil.copyfile(donor,d)
 assert sha(d.read_bytes())==DONOR
 tmp=out/'tmp';tmp.mkdir();env=os.environ.copy();env.update(RUNNER_TEMP=str(out),TMPDIR=str(tmp),PYTHONDONTWRITEBYTECODE='1')
 # The actual original base prologue fetches these exact objects in CI.
 # Supplied read-only owner already holds them, so use precisely the original
 # recipe body with no destructive network or checkout in this input tree.
 base=(solo/'product-garage-entry/prepare.sh').read_text();i=base.index('orbit=native/ios/appearance/integration/garage-orbit-continuity');base=base[:base.index('git init -q')]+base[i:]
 (out/'base-owner-prepared.sh').write_text(base)
 prep=(solo/'city-product-57/prepare.sh').read_text();old='bash "$b/solo/product-garage-entry/prepare.sh"';assert prep.count(old)==1;prep=prep.replace(old,'bash "$RUNNER_TEMP/base-owner-prepared.sh"');(out/'selected48-recipe.sh').write_text(prep)
 run('bash',out/'selected48-recipe.sh',cwd=repo,env=env)
 tree(out/'selected48',344,SELECTED);pinned(out/'wave48.json',WAVE)
 py=lambda s,*args:run(sys.executable,'-B',solo/s,*args,cwd=repo,env=env)
 descriptor=solo/'city-north118-observed91/CityObserved91Capabilities.generated.json'
 py('city-observed91/export91.py',out/'wave48.json',descriptor,full/'collision-source.json',full/'height.bin',out/'observed91.json');pinned(out/'observed91.json',OBS91)
 py('city-observed91/overlay91.py',out/'selected48',out/'observed91.json',descriptor,out/'graph91-archive')
 py('city-observed91/matched91.py',repo,out/'graph91-archive',solo/'city-source-collision-residency/CitySourceCollisionResidency.swift',solo/'city-matched-collision/make-candidate.py',solo/'city-matched-stage/make-stage-candidate.py',out/'graph91-matched')
 py('city-observed91/harden91.py',out/'graph91-matched',out/'graph91');tree(out/'graph91',347,GRAPH91)
 plans=solo/'city-observed134/SouthObserved134Plans.generated.json'
 py('city-observed134/export134.py',out/'observed91.json',plans,full/'collision-source.json',full/'height.bin',out/'observed134.json');pinned(out/'observed134.json',OBS134)
 py('city-observed134/overlay134.py',out/'graph91',out/'observed134.json',plans,out/'graph');graph=tree(out/'graph',347,GRAPH134)
 res=out/'resources';(out/'bundle-root').rename(res);phys=res/'CityHeliosPhysicalAssetsX44';shutil.copyfile(out/'observed91.json',phys/'terrain-observed-91.json');shutil.copyfile(out/'observed134.json',phys/'terrain-observed-134.json')
 py('city-full-collision-store/export.py',full/'collision-source.json',scene/'damage38.json',res/'CityFullCollisionStoreV1');pinned(res/'CityFullCollisionStoreV1/collision.bin','891fdd5f3ea9117d4f81c0d7b79fd572d0085e34dff1720ea6164f06accb56ed');pinned(res/'CityFullCollisionStoreV1/collision.json','64ed390baf2db1f2df44d612d9bc46c82f7246e9727bca11ce198051fb0c5cc6')
 resources=tree(res,104,RESOURCE)
 print('DRY134_GRAPH_RESOURCES_PASS graph=347 sha='+GRAPH134+' resources=104 sha='+RESOURCE,flush=True)
 # Existing pinned source assets are stored once in Git, not rebuilt.
 dry=out/'dry-assets';dry.mkdir();(dry/'facade-assets').mkdir()
 for src,(dest,h) in ASSETS.items():(dry/dest).write_bytes(pinned(solo/'city-dry134-source/evidence'/src,h))
 islands=cat_git(owner,R+':public/islands.glb');assert sha(islands)=='76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51';(dry/'islands.glb').write_bytes(islands)
 ledger=out/'CityOriginalPinePhysicalLedger.generated.json';ledger.write_bytes(pinned(solo/'city-pine-physical-source/evidence'/ledger.name,PINE_PHYS))
 # Generate exact two prior source overlays in scratch only; no compiler or
 # historical camera replay. Frozen current overlay uses same source files.
 camera=out/'camera-step';camera.mkdir()
 # Original frozen scene exporter reads receipt size relative to the camera
 # overlay; bind the exact authenticated one, no duplicate payload.
 (camera/'facade-assets').symlink_to(dry/'facade-assets',target_is_directory=True)
 for n in ('camera-overlay.py','StageHostExtension.swift.txt'):shutil.copyfile(solo/'city-dry134-source'/n,camera/n)
 run(sys.executable,'-B',camera/'camera-overlay.py',out/'graph',cwd=out,env=env)
 scene_dir=out/'dry-scene-overlay';py('city-dry134-scene-source/overlay134-scene.py',out/'graph',camera/'overlay',scene_dir);manifest(scene_dir,solo/'city-dry134-scene-source/overlay-leaf-sha.txt')
 dynamic=out/'dynamic-overlay';py('city-dry134-scene-dynamic/overlay-dynamic-scene.py',scene_dir,out/'graph',dynamic,solo/'city-dry134-scene-source/overlay-leaf-sha.txt');dynamic_manifest=out/'dynamic-overlay-sha.txt';shutil.copyfile(solo/'city-dry134-scene-dynamic/overlay-leaf-sha.txt',dynamic_manifest);pinned(dynamic_manifest,DYNAMIC);manifest(dynamic,dynamic_manifest)
 # Immutable original JS tree, plus separately instrumented walls observer.
 # Re-run only the 5935-tick alternate compact tape via the exact prior capsule.
 net=solo/'city-dry-network-source/frozen-source';py('city-dry-network-source/frozen-source/prepare-route-source.py',owner,out/'source-pair')
 if a.node_modules:modules=a.node_modules.resolve();assert modules.is_dir()
 else:
  np=out/'original-dependencies';np.mkdir();(np/'package.json').write_bytes(cat_git(owner,R+':package.json'));(np/'package-lock.json').write_bytes(cat_git(owner,R+':package-lock.json'));run('npm','ci','--ignore-scripts','--no-fund','--no-audit',cwd=np,env=env);modules=np/'node_modules'
 assert json.loads((modules/'three/package.json').read_text())['version']=='0.187.0'
 # Exact original independent Three package, not merely version string.
 tree(modules/'three',1277,THREE)
 print('DRY134_ORIGINAL_THREE_PASS revision=187 leaves=1277 sha='+THREE,flush=True)
 pair=out/'source-pair';(pair/'node_modules').symlink_to(modules,target_is_directory=True);(pair/'original/node_modules').symlink_to(modules,target_is_directory=True)
 run('node',net/'replay.mjs',pair,phys/'terrain-observed-134.json',phys/'terrain-asterion-48.json',net/'alt223.capsule.json',out/'tapes','capsule',cwd=out,env=env);tape=out/'tapes/alt223.json';pinned(tape,TAPE)
 result={'schema':1,'graphSHA':GRAPH134,'graphLeaves':len(graph),'resourceSHA':RESOURCE,'resourceLeaves':len(resources),'resourceBytes':sum((res/n).stat().st_size for n in resources),'dynamicManifestSHA':DYNAMIC,'dynamicLeaves':13,'altTapeSHA':TAPE,'altRouteTicks':5935,'originalRevision':R,'originalTree':TREE,'threePackageSHA':THREE,'threePackageLeaves':1277,'ownerHead':C,'noProduct':True,'graph':'graph','resources':'resources','dynamicOverlay':'dynamic-overlay','dynamicManifest':'dynamic-overlay-sha.txt','physicalLedger':ledger.name,'dryAssets':'dry-assets','originalSource':'source-pair/original','altTape':'tapes/alt223.json','islands':'dry-assets/islands.glb','oracleRelativeToRepo':'native/ios/solo/city-dry-network-source/addendum-source/verify-sparse-camera-apple-tolerance.mjs','sourceGraphMembers':graph,'resourceMembers':resources}
 (out/'AppleInputs.json').write_bytes(canonical(result));print('DRY134_APPLE_INPUTS_PASS',json.dumps({k:v for k,v in result.items() if not k.endswith('Members')},sort_keys=True),flush=True)
if __name__=='__main__':main()
