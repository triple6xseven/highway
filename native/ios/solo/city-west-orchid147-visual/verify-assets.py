#!/usr/bin/env python3
"""Independent physical/visual correspondence for the exact three new source sectors."""
from pathlib import Path
import hashlib,json,struct,base64,math,sys
assert __debug__
r,out=map(Path,sys.argv[1:]);assert not out.exists();H=lambda b:hashlib.sha256(b).hexdigest();C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def read(p,h):b=(r/p).read_bytes();assert H(b)==h,p;return b
p='CityHeliosPhysicalAssetsX44/';old=json.loads(read(p+'terrain-observed-north-corridor-144.json','ec3f906965df0ed52d99827288da196e8bcafd3531378b4e7d1aa772dbe1413d'));new=json.loads(read(p+'terrain-observed-west-orchid-147.json','06b0659d0c8cc4592720bcfeeba8aef6a0fc8360f1749c944c46236d0ae81a5c'));assert old['schema']==14 and new['schema']==15
for k,i in [('tiles','id'),('staticRecords','serial'),('streetRecords','id')]:
 a={v[i]:v for v in old[k]};b={v[i]:v for v in new[k]};assert all(b[j]==v for j,v in a.items())
height=read('CityComposedVisualAssetsV1/CityTerrainVisualContextV1/HeightField.r32f','d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090');assert len(height)==720*720*4
m=json.loads(read('CityStreetPlacements/StreetPlacementsManifest.v1.json','5c9db23cac319d4165d5f766d2f84726d8a6e13ea3050a45f0b66460bf342cd7'));s=read('CityStreetPlacements/StreetPlacements.native.bin','e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960');assert len(s)==705752
ob=json.loads(read('CityAdvancedChaseObstacles.json','ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182'));obs={q['serial']:q for q in ob['obstacles']};street={v['id']:v for v in new['streetRecords']};statics={v['serial']:v for v in new['staticRecords']};details=[];allStems=set();allStreets=set()
for id in [110,111,112]:
 t=next(v for v in new['tiles'] if v['id']==id);col,row=id%18,id//18
 indices=[((row*40+j)%720*720+(col*40+i)%720)*4 for j in range(41)for i in range(41)];raw=base64.b64decode(t['heights'],validate=True);assert raw==b''.join(height[k:k+4]for k in indices)
 first,count=struct.unpack_from('<II',s,32+id*56);ids=[]
 for i in range(first,first+count):
  o=32+324*56+i*64;sid,kind=struct.unpack_from('<HB',s,o);x,y,z=struct.unpack_from('<ddd',s,o+8);v=street[sid];assert m['kinds'][kind]==v['kind'] and x==v['x'] and z==v['z'];ids.append(sid)
 assert len(set(ids))==count and set(ids)==set(t['streetOwned']);allStreets.update(ids)
 glow=[struct.unpack_from('<H',s,32+324*56+m['rows']*64+i*24)[0]for i in range(m['glows'])];glowIDs=sorted(set(glow).intersection(ids));assert len(glowIDs)=={110:7,111:7,112:6}[id]
 stemIDs=t['staticOwned'];allStems.update(stemIDs)
 for sid in stemIDs:
  a=statics[sid];b=obs[sid];k=a['orchidStem'];c=b['column'];assert b['shape']=='orchid' and b['profile']is None and all(a[x]==b[x]for x in ('x','y','z','w','d','h','top','area','kind')) and c['height']==k['h'] and c['base']==k['base'] and c['tip']==k['tip'] and c['dx']==c['dz']==0 and len(c['faces'])==7 and all(abs(x*x+z*z-1)<2e-15 for x,z in c['faces'])
 details.append({'owner':id,'heightWords':len(indices),'stemIDs':stemIDs,'streetIDs':ids,'glowIDs':glowIDs})
assert allStems==set(range(1164,1171))and len(allStreets)==80
report={'originalHeightWords':5043,'exactTypedCameraStems':sorted(allStems),'exactVisualStreetRecords':len(allStreets),'originalGlowRecords':sum(len(q['glowIDs'])for q in details),'old144RecordsPreserved':True,'owners':details,'actualGPU':False,'productActivation':False};out.write_bytes(C(report));print('WEST147_SOURCE_PHYSICAL_VISUAL_ASSET_JOIN_PASS',5043,7,80,20,H(out.read_bytes()))
