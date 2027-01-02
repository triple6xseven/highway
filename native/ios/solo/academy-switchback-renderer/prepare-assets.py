#!/usr/bin/env python3
import hashlib,io,json,sys,zipfile,shutil
from pathlib import Path
D=Path(__file__).parent;source,repo,target=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not target.exists();assert target!=repo and repo not in target.parents
H=lambda b:hashlib.sha256(b).hexdigest();r=json.loads((D/'switchback-resources.json').read_text());assert H((D/'switchback-resources.json').read_bytes())=='5085173a2023438ddc1b7782c7fa9666a5662618578cd93587352262f8eda27e'
original=target/'OriginalShowroomV1';extra=target/'SwitchbackAdditionalV1';(original/'meshes').mkdir(parents=True);(extra/'meshes').mkdir(parents=True)
capsules=repo/'native/ios/solo/original-gameplay-product/resource-capsules';parts=sorted(capsules.glob('OriginalShowroomV1-*.zip.part'));assert len(parts)==2
with zipfile.ZipFile(io.BytesIO(b''.join(p.read_bytes()for p in parts)))as z:
 for name in ['scenery.json','noise.rgba']+[x['name']for x in r['horizon']]+[x['path']for x in r['active']if x['residency']=='existing-original-showroom']:
  data=z.read('OriginalShowroomV1/'+name);(original/name).write_bytes(data)
assert H((original/'scenery.json').read_bytes())==r['catalogSHA256'];assert H((original/'noise.rgba').read_bytes())==r['noiseSHA256']
for m in r['horizon']:assert H((original/m['name']).read_bytes())==m['sha256']
for m in r['active']:
 b=(source/'meshes'/f"{m['sha256']}.bin").read_bytes();assert H(b)==m['sha256'] and len(b)==m['bytes']
 if m['residency']=='existing-original-showroom':assert (original/m['path']).read_bytes()==b
 else:(extra/m['path']).write_bytes(b)
shutil.copyfile(D/'switchback-resources.json',extra/'switchback-resources.json')
assert len(list((extra/'meshes').iterdir()))==14 and sum(p.stat().st_size for p in (extra/'meshes').iterdir())==599468
print('SWITCHBACK_PRIVATE_EXACT_SOURCE_ASSETS',len(r['active']),'pools,14 additional meshes 599468 bytes, no product packaging')
# Witness only: actual existing stock Kaido source body and close wheels,
# no new fake vehicle. Re-use original FleetStockV1 catalogue and atlas.
fparts=sorted(capsules.glob('FleetStockV1-*.zip.part'));pins=['516a0f9cd70d2edd057f2121224d6346e69121024e6bbbcf88a911cb7bfca7f6','b2ab8fc2fd6e3244097e835e4eca75ed2d2ec849ca0260ab55b476fa9f4310ef','0bd718497a7a1c7fde13208cebe3f3a2a874dc822a2c002eeebdf183a58981ab','de2f10b97e801ed906f593159c19b5b98125ba526b2ef4071934bf728e3fae8f'];assert [H(p.read_bytes())for p in fparts]==pins
fleet=target/'FleetStockV1';(fleet/'meshes').mkdir(parents=True)
with zipfile.ZipFile(io.BytesIO(b''.join(p.read_bytes()for p in fparts)))as z:
 doc=z.read('FleetStockV1/fleet.json');assert H(doc)=='c3221cc3c278db905be9512e20fa527756faa29f62d5c8ec4f670deb9cb403f8';m=json.loads(doc)['vehicles'][1];assert m['name']=='Kaido' and m['vehicleID']==1
 for n,pin in [('fleet.json','c3221cc3c278db905be9512e20fa527756faa29f62d5c8ec4f670deb9cb403f8'),('plate-alpha.bin','9fd6730e471d57e1214363f6e20cde18e1f672ccc716ddc43c8497589a90c4f2'),('plate-manifest.json','00c5f4583ffaf9ecdc147a80fa591e18f63342b3344d0d1d0d64c35898e698d7')]+[('meshes/'+m[k]+'.bin',m[k])for k in ['body','closeWheel','optic']]:
  b=z.read('FleetStockV1/'+n);assert H(b)==pin;(fleet/n).write_bytes(b)
print('SWITCHBACK_WITNESS_ACTUAL_KAIDO_STOCK_GEOMETRY',m['body'],m['closeWheel'],m['optic'])
