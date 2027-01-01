#!/usr/bin/env python3
"""Source-only private 50 archive. 153 is exact base-height halo data, never a driving owner."""
from pathlib import Path
import base64,hashlib,json,sys
sha=lambda b:hashlib.sha256(b).hexdigest()
raw=lambda x:(json.dumps(x,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n').encode()
old,root,out=map(Path,sys.argv[1:]);assert not out.exists();oldBytes=old.read_bytes()
assert sha(oldBytes)=='6ddca7e3190643742c1082875e61dd58796282ab7755d1655cf3e3f0cfef2063'
pins={'collision-source.json':'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48','height.bin':'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a','height.json':'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'}
r={k:(root/k).read_bytes() for k in pins};assert all(sha(r[k])==v for k,v in pins.items())
a=json.loads(oldBytes);f=json.loads(r['collision-source.json']);h=r['height.bin'];hm=json.loads(r['height.json'])
assert a['schema']==152 and (len(a['tiles']),len(a['staticRecords']),len(a['streetRecords']))==(49,200,1826)
assert a['sourceRevision']==f['sourceRevision']==hm['sourceRevision']=='9c9b6057e748332cb172de3b7a96a4158debb9c6'
assert a['sourceTree']==f['sourceTree']==hm['sourceTree']=='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
ids={t['id'] for t in a['tiles']};assert 152 in ids and 153 not in ids and 154 in ids
t=f['tiles'][153];assert t['region']==4 and t['floorRamps']==[4] and t['pool']=={'index':2,'x':46,'y':0,'z':-76,'r':10}
assert f['ramps'][4]=={'name':'Sunrise','x':6,'z':-58,'w':8,'d':33,'h':5.7,'base':0,'dir':-1}
assert t['staticOwned']==t['staticNearby']==[380,1252,1253,1254,1255,1256]
for i in t['staticOwned']:
 q=f['staticRecords'][i];assert q['serial']==i and q['area']==4 and set(q)=={'serial','kind','area','x','y','z','w','d','h','top'}|({'heliosPost'} if i!=380 else set())
 assert q['kind']==('tower' if i==380 else 'sceneProp')
refs=set(t['streetOwned'])|set(x for row in t['contactBins'] for x in row)
sids={x['id'] for x in a['streetRecords']};assert len(refs)==33 and len(t['streetOwned'])==32 and refs-set(t['streetOwned'])=={7968}
assert refs&sids=={7968,7969,7972}
newStreet=sorted(refs-sids);assert len(newStreet)==30
def height(i):
 y=h[16+6724*i:16+6724*(i+1)]
 assert len(y)==6724 and sha(y)==hm['tiles'][i]['sha256'];return y
rows={v['id']:v for v in a['tiles']}
for i,oldTile in rows.items():
 assert {k:v for k,v in oldTile.items() if k!='heights'}==f['tiles'][i]
 assert base64.b64decode(oldTile['heights'],validate=True)==height(i)
y=height(153)
# No duplicate or mismatched edges. The prior 152/154/135/171 owners
# remain byte identical; exact source height words meet on every side.
neighbors={152:'W',154:'E',135:'N',171:'S'};assert set(neighbors)<=ids
for i,k in neighbors.items():
 q=height(i)
 if k=='W':assert all(q[j*164+160:j*164+164]==y[j*164:j*164+4] for j in range(41))
 if k=='E':assert all(y[j*164+160:j*164+164]==q[j*164:j*164+4] for j in range(41))
 if k=='N':assert q[-164:]==y[:164]
 if k=='S':assert y[-164:]==q[:164]
original={k:list(a[k]) for k in ('tiles','staticRecords','streetRecords')}
a['schema']=153;a['tiles']=sorted(a['tiles']+[dict(t,heights=base64.b64encode(y).decode())],key=lambda q:q['id'])
a['staticRecords']=sorted(a['staticRecords']+[f['staticRecords'][i] for i in t['staticOwned']],key=lambda q:q['serial'])
a['streetRecords']=sorted(a['streetRecords']+[f['streetRecords'][i] for i in newStreet],key=lambda q:q['id'])
for k,key in [('tiles','id'),('staticRecords','serial'),('streetRecords','id')]:
 byID={v[key]:v for v in a[k]};assert len(byID)==len(a[k]);assert all(byID[v[key]]==v for v in original[k])
assert (len(a['tiles']),len(a['staticRecords']),len(a['streetRecords']))==(50,206,1856)
blob=raw(a);out.write_bytes(blob)
print(json.dumps({'schema':153,'bytes':len(blob),'archiveSHA':sha(blob),'scopeOwners':50,'newOwner153':t,'heightSHA':sha(y),'seamWords':164,'newStreet':newStreet,'priorReferencedStreet':[7968,7969,7972],'prior49Exact':True,'haloOnly':True,'physicalCenterGrant':False},sort_keys=True,indent=2))
