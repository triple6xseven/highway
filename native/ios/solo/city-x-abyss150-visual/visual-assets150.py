#!/usr/bin/env python3
"""Join actual immutable selected renderer asset bytes to the new physical owners.
No renderer or product activation; all checks compare existing source bytes.
"""
from pathlib import Path
import hashlib,json,struct,base64,sys
assert __debug__
H=lambda b:hashlib.sha256(b).hexdigest(); C=lambda a:(json.dumps(a,sort_keys=True,separators=(',',':'))+'\n').encode()
r,out=map(Path,sys.argv[1:]);assert not out.exists()
def read(p,h):
    p=r/p;assert p.is_file()and not p.is_symlink();b=p.read_bytes();assert H(b)==h,p;return b
p='CityHeliosPhysicalAssetsX44/'
old=json.loads(read(p+'terrain-city-x-glassline-149.json','2dba39472095a9c56163ab2e719727e7b2cc5539c1e958c4e2bba719803cab0e'))
new=json.loads(read(p+'terrain-city-x-abyss-150.json','35a781f26c87aa82456e9329acabb083de2ffe86c22f8032c77a701d1a9b6e71'))
assert old['schema']==16 and new['schema']==17
assert [len(new[k]) for k in ('tiles','staticRecords','streetRecords')]==[150,500,4862]
assert set(t['id'] for t in new['tiles'])-set(t['id'] for t in old['tiles'])=={43}
for k,i in [('tiles','id'),('staticRecords','serial'),('streetRecords','id')]:
    a={v[i]:v for v in old[k]};b={v[i]:v for v in new[k]};assert all(b[j]==v for j,v in a.items())
height=read('CityComposedVisualAssetsV1/CityTerrainVisualContextV1/HeightField.r32f','d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090');assert len(height)==720*720*4
m=json.loads(read('CityStreetPlacements/StreetPlacementsManifest.v1.json','5c9db23cac319d4165d5f766d2f84726d8a6e13ea3050a45f0b66460bf342cd7'));s=read('CityStreetPlacements/StreetPlacements.native.bin','e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960');assert len(s)==705752
ob=json.loads(read('CityAdvancedChaseObstacles.json','ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182'));obs={q['serial']:q for q in ob['obstacles']};street={v['id']:v for v in new['streetRecords']};statics={v['serial']:v for v in new['staticRecords']};details=[];allStatics=set();allStreets=set()
for id in [43]:
    t=next(v for v in new['tiles'] if v['id']==id);col,row=id%18,id//18
    indices=[((row*40+j)%720*720+(col*40+i)%720)*4 for j in range(41)for i in range(41)];raw=base64.b64decode(t['heights'],validate=True);assert raw==b''.join(height[k:k+4]for k in indices)
    first,count=struct.unpack_from('<II',s,32+id*56);ids=[]
    for i in range(first,first+count):
        o=32+324*56+i*64;sid,kind=struct.unpack_from('<HB',s,o);x,y,z=struct.unpack_from('<ddd',s,o+8);v=street[sid];assert m['kinds'][kind]==v['kind'] and x==v['x'] and y==v['y'] and z==v['z'] and s[o+40:o+44]==struct.pack('<f',v['cs']) and s[o+48:o+52]==struct.pack('<f',v['sn']) and struct.unpack_from('<d',s,o+32)[0]==v.get('delay',0) and bool(s[o+3])==v.get('across',False);ids.append(sid)
    assert len(set(ids))==count and ids==t['streetOwned'];allStreets.update(ids)
    glow=[struct.unpack_from('<H',s,32+324*56+m['rows']*64+i*24)[0]for i in range(m['glows'])];glowIDs=sorted(set(glow).intersection(ids));assert glowIDs==[5571,5572,5573,5574]
    towers=t['staticOwned'];allStatics.update(towers)
    for sid in towers:
        a=statics[sid];b=obs[sid];assert a['kind']=='tower' and b['profile']is None and all(a[x]==b[x]for x in ('x','y','z','w','d','h','top','area','kind')) and b.get('column')is None,'ordinary original camera obstruction'
    details.append({'owner':id,'heightWords':len(indices),'towerIDs':towers,'streetIDs':ids,'lampIDs':sorted(sid for sid in ids if street[sid]['kind']=='lamp'),'glowIDs':glowIDs})
assert allStatics==set() and len(allStreets)==24
report={'originalHeightWords':1681,'exactCameraTowers':sorted(allStatics),'exactVisualStreetRecords':len(allStreets),'originalGlowRecords':sum(len(q['glowIDs'])for q in details),'old149RecordsPreserved':True,'owners':details,'actualGPU':False,'productActivation':False};out.write_bytes(C(report));print('CITY150_WET_PHYSICAL_VISUAL_ASSET_JOIN',H(out.read_bytes()),json.dumps(report,sort_keys=True))
