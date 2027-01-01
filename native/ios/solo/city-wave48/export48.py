#!/usr/bin/env python3
"""One exact original 48-owner wave from the immutable hardened41 archive.
No runtime geography selection, no replacement of old bytes or records.
"""
from pathlib import Path
import base64,collections,hashlib,json,sys
old,corridors,source,height,out=map(Path,sys.argv[1:]); sha=lambda x:hashlib.sha256(x).hexdigest()
pins={old:'3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69',corridors:'1ee2a70bde738b42210f05ecdb74d70c758894415e69575f382f3de868ed349a',source:'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48',height:'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a',height.with_suffix('.json'):'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'}
raw={p:p.read_bytes() for p in pins};assert all(sha(raw[p])==v for p,v in pins.items());a=json.loads(raw[old]);full=json.loads(raw[source]);h=raw[height];manifest=json.loads(raw[height.with_suffix('.json')]);w=next(x for x in json.loads(raw[corridors])['waves'] if x['name']=='first-wave48')
assert a['schema']==8 and len(a['tiles'])==41 and len(a['staticRecords'])==172 and len(a['streetRecords'])==1519 and len(h)==2178592 and h[:8]==b'HWYHGT01'
assert w['ids']==[137,155,173,191,206,208,209] and w['newFlags']=={} and w['newPhysicalPalms']==list(range(6538,6543)) and w['newStatic']==22 and w['newStreet']==278 and len(w['allNewSeams'])==12
assert all(k in a and a[k]==full[k] for k in ('sourceRevision','sourceTree'))
keys={'tiles':'id','staticRecords':'serial','streetRecords':'id'};oldMaps={k:{v[f]:v for v in a[k]}for k,f in keys.items()};union={k:dict(v)for k,v in oldMaps.items()};newStatic=set();newStreet=set()
def heightbytes(i):
 b=h[16+i*6724:16+(i+1)*6724];assert len(b)==6724 and sha(b)==manifest['tiles'][i]['sha256'];return b
for i in w['ids']:
 t=full['tiles'][i];assert i==t['id'] and i not in union['tiles'] and t['pool'] is None and not t['floorRamps'] and t['staticOwned']==t['staticNearby']
 union['tiles'][i]=dict(t,heights=base64.b64encode(heightbytes(i)).decode())
 newStatic.update(t['staticNearby']);newStreet.update(t['streetOwned']);newStreet.update(v for b in t['contactBins'] for v in b)
newStatic-=set(oldMaps['staticRecords']);newStreet-=set(oldMaps['streetRecords'])
assert sorted(newStatic)==w['newStaticIDs'] and sorted(newStreet)==w['newStreetIDs']
assert collections.Counter(full['staticRecords'][i]['kind']for i in newStatic)==w['newStaticKinds']
assert collections.Counter(full['streetRecords'][i]['kind']for i in newStreet)==w['newStreetKinds']
assert all(sorted(i for i in newStreet if full['streetRecords'][i]['kind']==k)==v for k,v in w['newStreetVariants'].items())
assert sorted(i for i in newStreet if full['streetRecords'][i]['kind']=='palm')==w['newPhysicalPalms']
for i in sorted(newStatic):
 r=full['staticRecords'][i];assert r['serial']==i and not set(r)-{'serial','kind','area','x','y','z','w','d','h','top'}
 union['staticRecords'][i]=r
for i in sorted(newStreet):
 r=full['streetRecords'][i];assert r['id']==i;union['streetRecords'][i]=r
assert [len(union[k])for k in keys]==[48,194,1797]
for k,v in union.items():
 assert all(v[id]==r for id,r in oldMaps[k].items()),k
 for id,r in v.items():
  p=dict(full[k][id])
  if k=='tiles':assert base64.b64decode(r['heights'],validate=True)==heightbytes(id) and {n:x for n,x in r.items()if n!='heights'}==p
  else:
   if 'mouthRail' in p:
    assert k=='staticRecords' and id in (1330,1331,1336,1337)
    m=dict(p.pop('mouthRail'));g=m.pop('g');m['gate']={key:g[key]for key in ('index','id','pose','layout','x','z','dir','roadWidth')};p['rail']=m
   assert r==p,(k,id)
ids=set(union['tiles']);stat=set();street=set();seams=0;newSeams=0
for id,t in union['tiles'].items():
 stat.update(t['staticNearby']);street.update(t['streetOwned']);street.update(i for b in t['contactBins'] for i in b);aa=heightbytes(id)
 for step in (1,18):
  other=id+step
  if other not in ids or (step==1 and id%18==17):continue
  bb=heightbytes(other)
  if step==1:assert all(aa[(j*41+40)*4:(j*41+41)*4]==bb[j*41*4:(j*41+1)*4]for j in range(41))
  else:assert aa[-164:]==bb[:164]
  seams+=41
  if id in w['ids'] or other in w['ids']:newSeams+=41
assert newSeams==492 and stat==set(union['staticRecords']) and street==set(union['streetRecords'])
# Prove every audited clear seam's complete exact 9m halo is present.
for row in w['allNewSeams']:
 assert row['clear'] and not any(row[k] for k in ('floorMiss','loose','solid','stunt')) and row['peak']<=4 and set(row['needed'])<=ids
for k,v in union.items():a[k]=[v[i]for i in sorted(v)]
a['schema']=9;blob=(json.dumps(a,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode();out.write_bytes(blob)
print(json.dumps({'bytes':len(blob),'sha256':sha(blob),'schema':9,'owners':48,'statics':194,'street':1797,'old41Exact':True,'newOwners':w['ids'],'heightWords':48*1681,'seamWords':seams,'newSeamWords':newSeams,'sourceRecords':48+194+1797,'newStatics':22,'newStreet':278,'newPalms':w['newPhysicalPalms']},sort_keys=True))
