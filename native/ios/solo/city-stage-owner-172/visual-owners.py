#!/usr/bin/env python3
"""Read-only comparison of exact packaged 172 street visibility rows to typed source."""
import hashlib,json,struct,sys
from pathlib import Path
src,visual=map(Path,sys.argv[1:])
sha=lambda x:hashlib.sha256(x).hexdigest()
raw=src.read_bytes();assert sha(raw)=='cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48'
source=json.loads(raw)
manifest=(visual/'StreetPlacementsManifest.v1.json').read_bytes()
assert sha(manifest)=='5c9db23cac319d4165d5f766d2f84726d8a6e13ea3050a45f0b66460bf342cd7'
meta=json.loads(manifest);b=(visual/'StreetPlacements.native.bin').read_bytes()
assert sha(b)=='e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960'
assert b[:8]==b'HWSTX44\x00' and len(b)==705752
first,count=struct.unpack_from('<II',b,32+172*56);start=32+324*56
ids=[]
for i in range(count):
 off=start+(first+i)*64
 id,kind=struct.unpack_from('<HB',b,off);ids.append(id)
 record=source['streetRecords'][id]
 assert record['kind']==meta['kinds'][kind]
 assert struct.pack('<3d',record['x'],record['y'],record['z'])==b[off+8:off+32]
 assert struct.pack('<f',record['cs'])==b[off+40:off+44]
 assert struct.pack('<f',record['sn'])==b[off+48:off+52]
assert ids==[i for i in source['tiles'][172]['streetOwned'] if source['streetRecords'][i]['kind'] not in ['post','palm']]
assert [i for i in source['tiles'][172]['streetOwned'] if i not in ids]==[7962,7964,7965,7966]
print(json.dumps({'owner':172,'exactVisualStreetRecords':count,'sameStableIDs':True,'exactCoordsAndOrientation':True,'first':first,'visualOnly':True}))

# Exact existing facade and supplement ownership, no altered visual mesh.
app=visual.parent
build=app/'CityPopulationAssetsV1/Buildings'
meta_raw=(build/'buildings.v1.json').read_bytes()
assert sha(meta_raw)=='a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7'
geometry=(build/'BuildingTiles.native.bin').read_bytes()
assert sha(geometry)=='57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585'
row=json.loads(meta_raw)['rows'][172]
assert (row['id'],row['vertices'],row['indices'])==(172,2472,7692)
assert sha(geometry[row['vertexOffset']:row['vertexOffset']+row['vertices']*16])==row['vertexSHA256']
assert sha(geometry[row['indexOffset']:row['indexOffset']+row['indices']*row['indexStride']])==row['indexSHA256']
receipt=(app/'CityAsterionFacades/AsterionFacadeReceipt.json').read_bytes()
assert sha(receipt)=='1f960c5123837cfc3d4b81702f0ac4e92642c0e5cb4ba0910ab4c5360648e76c'
assert 172 in json.loads(receipt)['conservative']
assert not any(r['id']==172 for r in json.loads(receipt)['records'])
print(json.dumps({'owner':172,'facadeVertices':2472,'facadeIndices':7692,'exactPackedMesh':True,'conservativeBaseNotReplaced':True,'invisibleChallengePosts':[7962,7964,7965,7966]}))
