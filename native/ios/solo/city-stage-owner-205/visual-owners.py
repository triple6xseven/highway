#!/usr/bin/env python3
"""Read-only comparison of exact packaged 205 street visibility rows to typed source."""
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
first,count=struct.unpack_from('<II',b,32+205*56);start=32+324*56
ids=[]
for i in range(count):
 off=start+(first+i)*64
 id,kind=struct.unpack_from('<HB',b,off);ids.append(id)
 record=source['streetRecords'][id]
 assert record['kind']==meta['kinds'][kind]
 assert struct.pack('<3d',record['x'],record['y'],record['z'])==b[off+8:off+32]
 assert struct.pack('<f',record['cs'])==b[off+40:off+44]
 assert struct.pack('<f',record['sn'])==b[off+48:off+52]
assert ids==source['tiles'][205]['streetOwned']
print(json.dumps({'owner':205,'exactVisualStreetRecords':count,'sameStableIDs':True,'exactCoordsAndOrientation':True,'first':first,'visualOnly':True}))
