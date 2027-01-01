#!/usr/bin/env python3
"""Exact observed south43 union with old91: source data only, no new shape/drive authorization."""
from pathlib import Path
import base64,collections,hashlib,json,sys
old,plans,source,height,out=map(Path,sys.argv[1:]);sha=lambda d:hashlib.sha256(d).hexdigest()
pins={old:'11612369ff57eb6bcf5e37d962666b23a2ec2f186aecf44a04c65f1cab492f3a',plans:'7b5411caa85ec0d2540d1a8baefde4eb3c36ca27d384b61765c6728932b5326c',source:'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48',height:'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a',height.with_suffix('.json'):'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'}
raw={p:p.read_bytes()for p in pins};assert all(sha(raw[p])==v for p,v in pins.items());a=json.loads(raw[old]);d=json.loads(raw[plans]);full=json.loads(raw[source]);h=raw[height];manifest=json.loads(raw[height.with_suffix('.json')]);new=d['newFootprint'];assert len(new)==43 and len(d['newCenters'])==32 and not set(new).intersection({204,222,240,258,276,294,312})
assert a['schema']==10 and len(a['tiles'])==91 and len(a['staticRecords'])==350 and len(a['streetRecords'])==3275
assert a['sourceRevision']==full['sourceRevision']==d['sourceRevision'] and a['sourceTree']==full['sourceTree']==d['sourceTree']
keys={'tiles':'id','staticRecords':'serial','streetRecords':'id'};oldMaps={k:{v[f]:v for v in a[k]}for k,f in keys.items()};union={k:dict(v)for k,v in oldMaps.items()};newStatic=set();newStreet=set()
def heightbytes(i):
 b=h[16+i*6724:16+(i+1)*6724];assert len(b)==6724 and sha(b)==manifest['tiles'][i]['sha256'];return b
for i in new:
 t=full['tiles'][i];assert i==t['id'] and i not in union['tiles'] and t['pool'] is None and not t['floorRamps'];assert t['staticOwned']==t['staticNearby'] or i==315
 union['tiles'][i]=dict(t,heights=base64.b64encode(heightbytes(i)).decode());newStatic.update(t['staticNearby']);newStreet.update(t['streetOwned']);newStreet.update(v for b in t['contactBins'] for v in b)
newStatic-=set(oldMaps['staticRecords']);newStreet-=set(oldMaps['streetRecords']);assert (len(newStatic),len(newStreet))==(96,1215)
for i in sorted(newStatic):
 r=full['staticRecords'][i];assert r['serial']==i and r['kind'] in ('house','spire','keep','orbit','pier','dome','sceneProp') and not set(r)-{'serial','kind','area','x','y','z','w','d','h','top','districtFixture','vistaSupport'};union['staticRecords'][i]=r
for i in sorted(newStreet):
 r=full['streetRecords'][i];assert r['id']==i and r.get('sibling') is None;union['streetRecords'][i]=r
assert [len(union[k])for k in keys]==[134,446,4490]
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
ids=set(union['tiles']);stat=set();street=set();seams=0;newSeams=0;wrapEdges=[];cross=[]
owner=lambda r:int((r['x']+1080)%2160//120)+18*int((r['z']+1080)%2160//120)
for id,t in union['tiles'].items():
 stat.update(t['staticNearby']);street.update(t['streetOwned']);street.update(i for b in t['contactBins'] for i in b);aa=heightbytes(id)
 for sid in t['staticNearby']:
  own=owner(union['staticRecords'][sid]);assert own in ids
  if id in new and own!=id:cross.append([id,sid,own])
 for axis,other in [('x',(id//18)*18+(id%18+1)%18),('z',((id//18+1)%18)*18+id%18)]:
  if other not in ids:continue
  bb=heightbytes(other)
  if axis=='x':assert all(aa[(j*41+40)*4:(j*41+41)*4]==bb[j*41*4:(j*41+1)*4]for j in range(41))
  else:assert aa[-164:]==bb[:164]
  seams+=41
  if id in new or other in new:newSeams+=41
  if other<id:wrapEdges.append([id,other])
assert stat==set(union['staticRecords']) and street==set(union['streetRecords']) and len(cross)==1 and cross[0][0]==315 and cross[0][2]==316
foreign=[i for i in union['streetRecords'] if owner(union['streetRecords'][i])not in ids];assert all(union['streetRecords'][i]['kind']=='post' for i in foreign) and sorted(foreign)==[7969,7972,7982,7986,7990,7997]
for k,v in union.items():a[k]=[v[i]for i in sorted(v)]
a['schema']=11;blob=(json.dumps(a,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode();out.write_bytes(blob)
print(json.dumps({'bytes':len(blob),'sha256':sha(blob),'schema':11,'owners':134,'statics':446,'street':4490,'old91Exact':True,'newOwners':new,'heightWords':134*1681,'seamWords':seams,'newSeamWords':newSeams,'newStatics':96,'newStreet':1215,'trueWrapDataEdges':wrapEdges,'crossStaticNearby':cross,'newProfiledRock':0,'noWrapDrivePermission':True,'foreignNonphysicalMarkers':sorted(foreign)},sort_keys=True))
