#!/usr/bin/env python3
"""Read exact existing source geometry resource capsules only; extract the
already-owned original scenery catalog and selected vehicle31 stock subset.
No protected audio, new fleet loader, substitute vehicle, or product edits."""
import hashlib,io,json,pathlib,sys,zipfile
repo,out=map(pathlib.Path,sys.argv[1:]);assert not out.exists();out.mkdir();H=lambda b:hashlib.sha256(b).hexdigest();caps=repo/'native/ios/solo/original-gameplay-product/resource-capsules'
parts=sorted(caps.glob('OriginalShowroomV1-*.zip.part'));assert [H(p.read_bytes()) for p in parts]==['24e122d9020968ab12e60d423ab1b1eb69f7705412a64479d75e47a9d99c7d72','41ce0ea5a6368bcbe277d1106a64ef7e33c4579e08e86334b065e58683813bd2']
with zipfile.ZipFile(io.BytesIO(b''.join(p.read_bytes() for p in parts))) as z:
 b=z.read('OriginalShowroomV1/scenery.json');assert H(b)=='1e9fe178597a72dc82d046f57a721522a4a5f2aaf443b12127ec4561ca954d39';(out/'scenery.json').write_bytes(b)
parts=sorted(caps.glob('FleetStockV1-*.zip.part'));assert [H(p.read_bytes()) for p in parts]==['516a0f9cd70d2edd057f2121224d6346e69121024e6bbbcf88a911cb7bfca7f6','b2ab8fc2fd6e3244097e835e4eca75ed2d2ec849ca0260ab55b476fa9f4310ef','0bd718497a7a1c7fde13208cebe3f3a2a874dc822a2c002eeebdf183a58981ab','de2f10b97e801ed906f593159c19b5b98125ba526b2ef4071934bf728e3fae8f'];fleet=out/'FleetStockV1';(fleet/'meshes').mkdir(parents=True)
with zipfile.ZipFile(io.BytesIO(b''.join(p.read_bytes() for p in parts))) as z:
 doc=z.read('FleetStockV1/fleet.json');assert H(doc)=='c3221cc3c278db905be9512e20fa527756faa29f62d5c8ec4f670deb9cb403f8';m=json.loads(doc)['vehicles'][31];assert m['vehicleID']==31 and [m[k]for k in ['body','closeWheel','optic']]==['27824bcddf19af1c276202f9876340d43646c95765d52018ead4a6f4dec65d40','d3ef6ff6ff4ba3fc38243e98f0a9696438c7ad7773c654d473f5a2340461e17b','ba6345fdc223824a30e66a09c70a3512b1b039903ff3683f45582f37be04b0f8']
 for name,pin in [('fleet.json','c3221cc3c278db905be9512e20fa527756faa29f62d5c8ec4f670deb9cb403f8'),('plate-alpha.bin','9fd6730e471d57e1214363f6e20cde18e1f672ccc716ddc43c8497589a90c4f2'),('plate-manifest.json','00c5f4583ffaf9ecdc147a80fa591e18f63342b3344d0d1d0d64c35898e698d7')]+[('meshes/'+m[k]+'.bin',m[k])for k in ['body','closeWheel','optic']]:
  b=z.read('FleetStockV1/'+name);assert H(b)==pin;(fleet/name).write_bytes(b)
print('FREE_RIDE_EXISTING_ORIGINAL_RESOURCE_CAPSULE_EXACT_STOCK31_CLOSE_PARTS',m['body'],m['closeWheel'],m['optic'])
