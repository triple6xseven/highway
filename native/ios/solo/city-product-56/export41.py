#!/usr/bin/env python3
"""Union the independently qualified 38+115/+172/+205 archives without re-deriving any record."""
from pathlib import Path
import base64,collections,hashlib,json,sys
old,north,east,south,src,height,out=map(Path,sys.argv[1:]); sha=lambda x:hashlib.sha256(x).hexdigest()
pins={old:'52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4', north:'df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22', east:'b4a31d93f61f43e73377e0ac95660f934e460d75be61c9967cea05af13490d55',south:'273fe6048b8a72ba8b9b907a3f2322700c02c95e966bbed3b668233a476e58c8',src:'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48',height:'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a',height.with_suffix('.json'):'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'}
raw={p:p.read_bytes() for p in pins};assert all(sha(raw[p])==h for p,h in pins.items());a=json.loads(raw[old]);full=json.loads(raw[src]);h=raw[height];manifest=json.loads(raw[height.with_suffix('.json')]); assert len(h)==2178592 and h[:8]==b'HWYHGT01'
keys={'tiles':'id','staticRecords':'serial','streetRecords':'id'};meta=lambda v:{k:i for k,i in v.items() if k not in {*keys,'schema'}}
assert a['schema']==6 and all(a[k]==full[k] for k in ('sourceRevision','sourceTree')) and [len(full[k]) for k in keys]==[324,1369,11310]
oldMaps={k:{v[f]:v for v in a[k]} for k,f in keys.items()};union={k:dict(v) for k,v in oldMaps.items()};addCounts={}
for owner,p in [(115,north),(172,east),(205,south)]:
 b=json.loads(raw[p]);assert b['schema']==7 and meta(b)==meta(a)
 assert len(b['tiles'])==39
 counts={}
 for k,f in keys.items():
  records={v[f]:v for v in b[k]};assert len(records)==len(b[k]);assert all(records[kid]==v for kid,v in oldMaps[k].items())
  added=set(records)-set(oldMaps[k]);counts[k]=len(added)
  if k=='tiles':assert added=={owner}
  for rid in added:
   assert rid not in union[k] or union[k][rid]==records[rid],(k,rid)
   union[k][rid]=records[rid]
 addCounts[owner]=counts
assert addCounts=={115:{'tiles':1,'staticRecords':0,'streetRecords':23},172:{'tiles':1,'staticRecords':9,'streetRecords':45},205:{'tiles':1,'staticRecords':3,'streetRecords':37}}
assert [len(union[k]) for k in keys]==[41,172,1519]
for k,v in union.items():
 for rid,r in v.items():
  if k!='tiles':
   source=dict(full[k][rid])
   if 'mouthRail' in source:
    assert k=='staticRecords' and rid in (1330,1331,1336,1337)
    rail=dict(source.pop('mouthRail'));g=rail.pop('g');rail['gate']={key:g[key] for key in ('index','id','pose','layout','x','z','dir','roadWidth')};source['rail']=rail
   assert r==source,(k,rid)
  else:
   rh=h[16+rid*6724:16+(rid+1)*6724];assert rh==base64.b64decode(r['heights'],validate=True) and sha(rh)==manifest['tiles'][rid]['sha256']
   assert {n:x for n,x in r.items() if n!='heights'}==full[k][rid]
# Independently verify all owner membership references and all adjacent border words.
ids=set(union['tiles']);stat=set();street=set();seams=0
for rid,r in union['tiles'].items():
 stat.update(r['staticNearby']);street.update(r['streetOwned']);street.update(x for row in r['contactBins'] for x in row)
 aa=base64.b64decode(r['heights']);
 for step in (1,18):
  if rid+step not in ids or (step==1 and rid%18==17):continue
  bb=base64.b64decode(union['tiles'][rid+step]['heights'])
  if step==1: assert all(aa[(j*41+40)*4:(j*41+41)*4]==bb[j*41*4:(j*41+1)*4] for j in range(41))
  else: assert aa[-164:]==bb[:164]
  seams+=41
assert stat==set(union['staticRecords']) and street==set(union['streetRecords'])
for k,v in union.items():a[k]=[v[i] for i in sorted(v)]
a['schema']=8
blob=(json.dumps(a,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode();out.write_bytes(blob)
print(json.dumps({'schema':8,'tiles':41,'statics':172,'street':1519,'newOwners':sorted(ids-set(oldMaps['tiles'])),'exactOld38':True,'exactIndependent39':True,'sourceRecords':41+172+1519,'heightWords':41*1681,'seamWords':seams,'adds':addCounts,'bytes':len(blob),'sha256':sha(blob)},sort_keys=True))
