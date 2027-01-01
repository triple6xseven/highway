#!/usr/bin/env python3
"""Exact original reef road dependency, owners 98/99. No blanket driving grant."""
from pathlib import Path
import base64,hashlib,json,sys,math
sha=lambda b:hashlib.sha256(b).hexdigest()
raw=lambda x:(json.dumps(x,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n').encode()
old,root,out=map(Path,sys.argv[1:]);assert not out.exists();oldBytes=old.read_bytes()
assert sha(oldBytes)=='230e462749eb84c54a60c22d27611e67713939daececd687f7237ceb1a41adf7'
pins={'collision-source.json':'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48','height.bin':'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a','height.json':'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'}
r={k:(root/k).read_bytes() for k in pins};assert all(sha(r[k])==v for k,v in pins.items())
a=json.loads(oldBytes);f=json.loads(r['collision-source.json']);h=r['height.bin'];hm=json.loads(r['height.json'])
assert a['schema']==116117 and (len(a['tiles']),len(a['staticRecords']),len(a['streetRecords']))==(52,219,1896)
assert a['sourceRevision']==f['sourceRevision']==hm['sourceRevision']=='9c9b6057e748332cb172de3b7a96a4158debb9c6'
assert a['sourceTree']==f['sourceTree']==hm['sourceTree']=='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
ids={t['id'] for t in a['tiles']};assert {98,99,80,81}.isdisjoint(ids)
rows={v['id']:v for v in a['tiles']}
def height(i):
 y=h[16+6724*i:16+6724*(i+1)]
 assert len(y)==6724 and sha(y)==hm['tiles'][i]['sha256'];return y
for i,oldTile in rows.items():
 assert {k:v for k,v in oldTile.items() if k!='heights'}==f['tiles'][i]
 assert base64.b64decode(oldTile['heights'],validate=True)==height(i)
source={i:f['tiles'][i] for i in [98,99]}
staticIDs=[];streetIDs=set()
for i,t in source.items():
 assert t['region']==1 and t['floorRamps']==[] and t['pool'] is None
 assert t['staticOwned']==t['staticNearby'];staticIDs+=t['staticOwned']
 owned=set(t['streetOwned']);refs=owned|set(sum(t['contactBins'],[]))
 assert refs-owned==({8003} if i==99 else set())
 streetIDs|=refs
assert sorted(staticIDs)==[239,240,701,702,709,710] and len(streetIDs)==43
assert not set(staticIDs)&{x['serial'] for x in a['staticRecords']}
assert not set(streetIDs)&{x['id'] for x in a['streetRecords']}
for i in staticIDs:
 q=f['staticRecords'][i];assert q['serial']==i and q['area']==1
 assert set(q)=={'serial','kind','area','x','y','z','w','d','h','top'}
 assert q['kind']==('rock' if i<300 else 'column')
pairs=[(98,99,'E'),(98,116,'S'),(99,117,'S')]
for i,j,axis in pairs:
 assert {i,j}<=(ids|{98,99});x,y=height(i),height(j)
 if axis=='E': assert all(x[k*164+160:k*164+164]==y[k*164:k*164+4] for k in range(41))
 else: assert x[-164:]==y[:164]
original={k:list(a[k]) for k in ('tiles','staticRecords','streetRecords')}
a['schema']=9899
a['tiles']=sorted(a['tiles']+[dict(t,heights=base64.b64encode(height(i)).decode()) for i,t in source.items()],key=lambda q:q['id'])
a['staticRecords']=sorted(a['staticRecords']+[f['staticRecords'][i] for i in staticIDs],key=lambda q:q['serial'])
a['streetRecords']=sorted(a['streetRecords']+[f['streetRecords'][i] for i in sorted(streetIDs)],key=lambda q:q['id'])
for k,key in [('tiles','id'),('staticRecords','serial'),('streetRecords','id')]:
 byID={v[key]:v for v in a[k]};assert len(byID)==len(a[k]);assert all(byID[v[key]]==v for v in original[k])
assert (len(a['tiles']),len(a['staticRecords']),len(a['streetRecords']))==(54,225,1939)
# Exact source wall broad-phase only. Five specific region1 rocks need
# .66 dimensions, never an approximate rock narrow/contact solver.
wrap=lambda n:n-2160*math.floor((n+1080)/2160)
hull=.135+max(math.hypot(l-.135,w-.135) for l,w in [(2.38,1.14),(1.21,.44),(2.67,.95),(2.65,1.76)])+1e-6
for t in a['tiles']:
 cx,cz=t['x']+60,t['z']+60;maskRows=[0]*16
 near=[q for q in a['staticRecords'] if abs(wrap(q['x']-cx))<q['w']*.5+65 and abs(wrap(q['z']-cz))<q['d']*.5+65]
 assert [q['serial'] for q in near]==t['staticNearby']
 for b in near:
  x,z=wrap(b['x']-cx)+60,wrap(b['z']-cz)+60
  trim=.21 if b['kind']=='tower' else 0
  rock=b['kind']=='rock' and b['area']==1 and b['serial'] in [239,240,273,274,275]
  if b['kind']=='rock':assert rock
  w=hull+(b['w']*.66 if rock else b['w']*.5+trim);d=hull+(b['d']*.66 if rock else b['d']*.5+trim)
  i0=max(0,math.floor((x-w)/7.5));i1=min(15,math.floor((x+w)/7.5))
  j0=max(0,math.floor((z-d)/7.5));j1=min(15,math.floor((z+d)/7.5))
  if i0>i1 or j0>j1:continue
  mask=((0xffff<<i0)&(0xffff>>(15-i1)))
  for j in range(j0,j1+1):maskRows[j]|=mask
 assert maskRows==t['wallRows'],t['id']
blob=raw(a);out.write_bytes(blob)
print(json.dumps({'schema':9899,'bytes':len(blob),'archiveSHA':sha(blob),'scopeOwners':54,'newOwners':source,'seamWords':123,'newStatics':sorted(staticIDs),'newStreet':sorted(streetIDs),'prior52Exact':True,'exactWallRows':864,'region1RockBroadPhaseFactor':0.66,'blanketCenterGrant':False,'heightSHAs':{i:sha(height(i)) for i in source}},sort_keys=True,indent=2))
