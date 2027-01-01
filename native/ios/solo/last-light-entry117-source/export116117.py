#!/usr/bin/env python3
"""Exact original reef shore halo cohort, no physical center authority."""
from pathlib import Path
import base64,hashlib,json,sys,math
sha=lambda b:hashlib.sha256(b).hexdigest()
raw=lambda x:(json.dumps(x,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n').encode()
old,root,out=map(Path,sys.argv[1:]);assert not out.exists();oldBytes=old.read_bytes()
assert sha(oldBytes)=='29e822afea119626c34d417c9261cb1e6120bfe32e33242f80ee2fba12df3b48'
pins={'collision-source.json':'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48','height.bin':'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a','height.json':'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'}
r={k:(root/k).read_bytes() for k in pins};assert all(sha(r[k])==v for k,v in pins.items())
a=json.loads(oldBytes);f=json.loads(r['collision-source.json']);h=r['height.bin'];hm=json.loads(r['height.json'])
assert a['schema']==153 and (len(a['tiles']),len(a['staticRecords']),len(a['streetRecords']))==(50,206,1856)
assert a['sourceRevision']==f['sourceRevision']==hm['sourceRevision']=='9c9b6057e748332cb172de3b7a96a4158debb9c6'
assert a['sourceTree']==f['sourceTree']==hm['sourceTree']=='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
ids={t['id'] for t in a['tiles']};assert {116,117}.isdisjoint(ids)
rows={v['id']:v for v in a['tiles']}
def height(i):
 y=h[16+6724*i:16+6724*(i+1)]
 assert len(y)==6724 and sha(y)==hm['tiles'][i]['sha256'];return y
for i,oldTile in rows.items():
 assert {k:v for k,v in oldTile.items() if k!='heights'}==f['tiles'][i]
 assert base64.b64decode(oldTile['heights'],validate=True)==height(i)
source={i:f['tiles'][i] for i in [116,117]}
staticIDs=[];streetIDs=[]
for i,t in source.items():
 assert t['region']==1 and t['floorRamps']==[] and t['pool'] is None
 assert t['staticOwned']==t['staticNearby']
 assert set(t['streetOwned'])==set(t['streetOwned'])|set(sum(t['contactBins'],[]))
 staticIDs+=t['staticOwned'];streetIDs+=t['streetOwned']
assert sorted(staticIDs)==[273,274,275,699,700,707,708,1274,1275,1276,1277,1278,1279]
assert len(streetIDs)==40 and len(set(streetIDs))==40
assert not set(staticIDs)&{x['serial'] for x in a['staticRecords']}
assert not set(streetIDs)&{x['id'] for x in a['streetRecords']}
for i in staticIDs:
 q=f['staticRecords'][i];assert q['serial']==i and q['area']==1
 assert set(q)=={'serial','kind','area','x','y','z','w','d','h','top'}|({'districtFixture'} if i>=1274 else set())
 if i>=1274:assert q['kind']=='sceneProp' and q['districtFixture']=='reef-lock'
 elif i<300:assert q['kind']=='rock'
 else:assert q['kind']=='column'
pairs=[(115,116,'E'),(116,117,'E'),(116,134,'S'),(117,135,'S')]
for i,j,axis in pairs:
 assert {i,j}<=(ids|{116,117});x,y=height(i),height(j)
 if axis=='E': assert all(x[k*164+160:k*164+164]==y[k*164:k*164+4] for k in range(41))
 else: assert x[-164:]==y[:164]
original={k:list(a[k]) for k in ('tiles','staticRecords','streetRecords')}
a['schema']=116117
a['tiles']=sorted(a['tiles']+[dict(t,heights=base64.b64encode(height(i)).decode()) for i,t in source.items()],key=lambda q:q['id'])
a['staticRecords']=sorted(a['staticRecords']+[f['staticRecords'][i] for i in staticIDs],key=lambda q:q['serial'])
a['streetRecords']=sorted(a['streetRecords']+[f['streetRecords'][i] for i in streetIDs],key=lambda q:q['id'])
for k,key in [('tiles','id'),('staticRecords','serial'),('streetRecords','id')]:
 byID={v[key]:v for v in a[k]};assert len(byID)==len(a[k]);assert all(byID[v[key]]==v for v in original[k])
assert (len(a['tiles']),len(a['staticRecords']),len(a['streetRecords']))==(52,219,1896)
# Independently verify the exact original markWalls negative broad phase.
# Region1 rock bound is .66 * full dimension, not the rectangular .5;
# shape/contact remain unqualified. Every prior wall row remains exact.
wrap=lambda n:n-2160*math.floor((n+1080)/2160)
hull=.135+max(math.hypot(l-.135,w-.135) for l,w in [(2.38,1.14),(1.21,.44),(2.67,.95),(2.65,1.76)])+1e-6
for t in a['tiles']:
 cx,cz=t['x']+60,t['z']+60;maskRows=[0]*16
 near=[q for q in a['staticRecords'] if abs(wrap(q['x']-cx))<q['w']*.5+65 and abs(wrap(q['z']-cz))<q['d']*.5+65]
 assert [q['serial'] for q in near]==t['staticNearby']
 for b in near:
  x,z=wrap(b['x']-cx)+60,wrap(b['z']-cz)+60
  trim=.21 if b['kind']=='tower' else 0
  rock=b['kind']=='rock' and b['area']==1 and b['serial'] in [273,274,275]
  if b['kind']=='rock':assert rock
  w=hull+(b['w']*.66 if rock else b['w']*.5+trim);d=hull+(b['d']*.66 if rock else b['d']*.5+trim)
  i0=max(0,math.floor((x-w)/7.5));i1=min(15,math.floor((x+w)/7.5))
  j0=max(0,math.floor((z-d)/7.5));j1=min(15,math.floor((z+d)/7.5))
  if i0>i1 or j0>j1:continue
  mask=((0xffff<<i0)&(0xffff>>(15-i1)))
  for j in range(j0,j1+1):maskRows[j]|=mask
 assert maskRows==t['wallRows'],t['id']

blob=raw(a);out.write_bytes(blob)
print(json.dumps({'schema':116117,'bytes':len(blob),'archiveSHA':sha(blob),'scopeOwners':52,'newOwners':source,'seamWords':164,'newStatics':sorted(staticIDs),'newStreet':sorted(streetIDs),'prior50Exact':True,'exactWallRows':832,'region1RockBroadPhaseFactor':0.66,'haloOnly':[116,117,153],'physicalCenterGrant':False,'heightSHAs':{i:sha(height(i)) for i in source}},sort_keys=True,indent=2))
