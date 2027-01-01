#!/usr/bin/env python3
"""Exact observed source 91-owner data seal. No runtime admission; caller-owned output only."""
from pathlib import Path
import base64,collections,hashlib,json,sys,struct
old,descriptor,source,height,out=map(Path,sys.argv[1:]);sha=lambda d:hashlib.sha256(d).hexdigest()
pins={old:'1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949',descriptor:'2a103e56e094ffb8174131e96733631ac55d4a342d9e45244c5549200e3df94a',source:'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48',height:'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a',height.with_suffix('.json'):'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'}
raw={p:p.read_bytes() for p in pins};assert all(sha(raw[p])==v for p,v in pins.items());a=json.loads(raw[old]);d=json.loads(raw[descriptor]);full=json.loads(raw[source]);h=raw[height];manifest=json.loads(raw[height.with_suffix('.json')]);print('descriptor',d.keys())
new=[10,11,28,29,46,47,48,49,50,61,62,63,64,65,66,67,68,79,80,81,82,83,85,86,87,88,89,97,98,100,101,103,104,105,106,107,116,118,119,124,125,142,143]
assert a['schema']==9 and len(a['tiles'])==48 and len(a['staticRecords'])==194 and len(a['streetRecords'])==1797 and len(h)==2178592 and h[:8]==b'HWYHGT01'
assert a['sourceRevision']==full['sourceRevision']==d['sourceRevision'] and a['sourceTree']==full['sourceTree']==d['sourceTree']
keys={'tiles':'id','staticRecords':'serial','streetRecords':'id'};oldMaps={k:{v[f]:v for v in a[k]}for k,f in keys.items()};union={k:dict(v)for k,v in oldMaps.items()};newStatic=set();newStreet=set()
def heightbytes(i):
 b=h[16+i*6724:16+(i+1)*6724];assert len(b)==6724 and sha(b)==manifest['tiles'][i]['sha256'];return b
for i in new:
 t=full['tiles'][i];assert i==t['id'] and i not in union['tiles'] and t['pool'] is None and not t['floorRamps'] and t['staticOwned']==t['staticNearby']
 union['tiles'][i]=dict(t,heights=base64.b64encode(heightbytes(i)).decode());newStatic.update(t['staticNearby']);newStreet.update(t['streetOwned']);newStreet.update(v for b in t['contactBins'] for v in b)
newStatic-=set(oldMaps['staticRecords']);newStreet-=set(oldMaps['streetRecords'])
assert (len(newStatic),len(newStreet))==(156,1478) and new==d['newRouteFootprintOwners']
assert {r['serial'] for r in d['newStaticRules']}==newStatic and {r[0]for r in d['newStreetRules']}==newStreet
for r in d['newStaticRules']:
 q=full['staticRecords'][r['serial']];assert q['kind']==r['kind'] and q['area']==r['area'] and [struct.pack('>d',q[k]).hex()for k in ('x','y','z','w','d','h','top')]==r['geometry']
 assert {k:q[k]for k in ('meetGate','districtFixture')if k in q}==r['flags']
for i in sorted(newStatic):
 r=full['staticRecords'][i];assert r['serial']==i and not set(r)-{'serial','kind','area','x','y','z','w','d','h','top','meetGate','districtFixture'};union['staticRecords'][i]=r
for i in sorted(newStreet):
 r=full['streetRecords'][i];assert r['id']==i;union['streetRecords'][i]=r
assert [len(union[k])for k in keys]==[91,350,3275]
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
ids=set(union['tiles']);stat=set();street=set();seams=0;newSeams=0;wrapEdges=[];edges=[]
assert ids=={r['id']for r in d['owners']}
for r in d['owners']:
 t=union['tiles'][r['id']];assert all(t[k]==r[k]for k in ('id','x','z','region','seed','staticOwned','staticNearby','wallRows','streetOwned','contactBins'))
 assert (t['pool']['index'] if t['pool'] else None)==r['pool']
 assert t['floorRamps']==r['ramps'] and sha(heightbytes(r['id']))==r['heightSHA']
 assert sorted(set(t['streetOwned']).union(*map(set,t['contactBins'])))==r['streetReferences']
for id,t in union['tiles'].items():
 stat.update(t['staticNearby']);street.update(t['streetOwned']);street.update(i for b in t['contactBins'] for i in b);aa=heightbytes(id)
 for axis,other in [('x',(id//18)*18+(id%18+1)%18),('z',((id//18+1)%18)*18+id%18)]:
  if other not in ids:continue
  bb=heightbytes(other)
  if axis=='x':assert all(aa[(j*41+40)*4:(j*41+41)*4]==bb[j*41*4:(j*41+1)*4]for j in range(41))
  else:assert aa[-164:]==bb[:164]
  seams+=41;edges.append([id,other,'E' if axis=='x' else 'S',other<id])
  if id in new or other in new:newSeams+=41
  if other<id:wrapEdges.append([id,other])
assert sorted(edges)==sorted(d['sourceHeightEdges'])
assert seams==139*41 and wrapEdges==[[143,126]] and stat==set(union['staticRecords']) and street==set(union['streetRecords'])
foreign=[i for i in union["streetRecords"] if full['streetRecords'][i]['kind']=='post' and (int((full['streetRecords'][i]['x']+1080)//120)+18*int((full['streetRecords'][i]['z']+1080)//120)) not in ids];assert sorted(foreign)==[7969,7972,7982,7986,7990,7997]
for k,v in union.items():a[k]=[v[i]for i in sorted(v)]
a['schema']=10;blob=(json.dumps(a,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode();out.write_bytes(blob)
print(json.dumps({'bytes':len(blob),'sha256':sha(blob),'schema':10,'owners':91,'statics':350,'street':3275,'old48Exact':True,'newOwners':new,'heightWords':91*1681,'seamWords':seams,'newSeamWords':newSeams,'sourceRecords':91+350+3275,'newStatics':156,'newStreet':1478,'trueWrapDataEdges':wrapEdges,'noWrapDrivePermission':True,'foreignNonphysicalMarkers':sorted(foreign)},sort_keys=True))
