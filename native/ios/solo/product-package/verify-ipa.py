#!/usr/bin/env python3
"""Independent structural candidate IPA verification; never qualifies runtime."""
import hashlib,json,re,subprocess,sys,zipfile
from pathlib import Path
import recipe
owner=Path(sys.argv[1]).resolve();head=sys.argv[2];out=Path(sys.argv[3]).resolve()
m=json.loads((out/'BUILD-MANIFEST.json').read_text())
expected={'owner_source':recipe.OWNER,'source_graph_sha256':recipe.SOURCE_SHA,'resource_inventory_sha256':recipe.RESOURCE_SHA,'metal_source_sha256':recipe.SHADER_SHA,'runtime_verified':False,'physical_device_verified':False,'release_qualified':False}
for k,v in expected.items():recipe.need(m.get(k)==v,'wrong engineering candidate provenance '+k)
canon=(json.dumps(m['resources'],sort_keys=True,separators=(',',':'))+'\n').encode();recipe.need(hashlib.sha256(canon).hexdigest()==recipe.RESOURCE_SHA,'wrong complete package resource manifest')
raw=subprocess.check_output(['git','-C',str(owner),'show',recipe.REFERENCE+':native/ios/city-lab/app/startup-fix-x35/verify-delivery.py'])
text=recipe.delivery_source(raw);sys.argv=['verify-delivery.py',str(out),head];exec(compile(text,'verify-delivery.py','exec'),{'__name__':'__main__'})
# The original builder checks actual app inventory before zipping; check it
# independently as an archive as well, including notice and icon leaves.
prefix='Payload/HighwayNative.app/'
expected=set(m['resources'])|{k+'.metallib' for k in m['libraries']}|{'Info.plist','HighwayNative','Assets.car','PkgInfo','LICENSE.txt',recipe.INNER}
with zipfile.ZipFile(out/recipe.IPA) as z:
    actual={n[len(prefix):] for n in z.namelist()};icons=actual-expected
    recipe.need(expected<=actual and 'AppIcon60x60@2x.png' in icons and all(re.fullmatch(r'AppIcon(?:60x60@2x|76x76@2x~ipad|83\.5x83\.5@2x~ipad)\.png',n) for n in icons),'unexpected candidate app inventory')

print('ASHLEY_X44_ENGINEERING_IPA_STRUCTURE_PASS releaseQualified=false physicalDevice=false',flush=True)
