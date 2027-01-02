"""Preserve all original exact 144 records; add only exact proven new source
owners 110/111/112 and ordered raw source columns, no renderer or scope grant."""
from pathlib import Path
import sys,json,hashlib,base64,collections
prior,ledger,full,height,out=map(Path,sys.argv[1:]);sha=lambda d:hashlib.sha256(d).hexdigest()
pins={prior:'ec3f906965df0ed52d99827288da196e8bcafd3531378b4e7d1aa772dbe1413d',ledger:'c442bac636cfc32f642d7fcfc65b0250157c26b0dfd7ffad21f1a307b741a788',full:'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48',height:'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a',height.with_suffix('.json'):'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'}
r={p:p.read_bytes()for p in pins};assert all(sha(r[p])==v for p,v in pins.items());a=json.loads(r[prior]);l=json.loads(r[ledger]);f=json.loads(r[full]);h=r[height];hm=json.loads(r[height.with_suffix('.json')])
assert a['schema']==14 and a['sourceRevision']==l['sourceRevision']==f['sourceRevision'] and a['sourceTree']==l['sourceTree']==f['sourceTree'];assert l['newOwners']==[110,111,112]
keys={'tiles':'id','staticRecords':'serial','streetRecords':'id'};old={k:{v[field]:v for v in a[k]}for k,field in keys.items()};union={k:dict(v)for k,v in old.items()};new=set(l['newOwners'])
def heightbytes(i):
 b=h[16+i*6724:16+(i+1)*6724];assert len(b)==6724 and sha(b)==hm['tiles'][i]['sha256'];return b
for q in l['owners']:
 i=q['id'];assert i in new and i not in old['tiles'];t=f['tiles'][i];assert t['pool'] is None and not t['floorRamps'] and t['staticOwned']==t['staticNearby'];raw=heightbytes(i);assert sha(raw)==q['heightSHA'] and base64.b64decode(q['heights'])==raw
 assert {k:v for k,v in q.items()if k not in ('heightSHA','heights')}==t
 union['tiles'][i]=dict(t,heights=q['heights'])
for x in l['statics']:
 i=x['serial'];assert i not in old['staticRecords'] and 1164<=i<=1170 and x==f['staticRecords'][i] and set(x)=={'serial','kind','area','x','y','z','w','d','h','top','orchidStem'};union['staticRecords'][i]=x
for x in l['streets']:
 i=x['id'];assert i not in old['streetRecords'] and x==f['streetRecords'][i] and x.get('sibling') is None;union['streetRecords'][i]=x
assert [len(union[k])for k in keys]==[147,492,4758]
for k,v in old.items():assert all(union[k][id]==r for id,r in v.items())
owner=lambda r:int((r['x']+1080)%2160//120)+18*int((r['z']+1080)%2160//120)
for i in new:
 t=union['tiles'][i];assert all(owner(union['staticRecords'][id])==i for id in t['staticOwned']);assert all(owner(union['streetRecords'][id])==i for id in t['streetOwned']);assert set(t['streetOwned'])==set(v for b in t['contactBins'] for v in b).union(t['streetOwned'])
 for axis,to in [('x',(i//18)*18+(i%18+1)%18),('z',((i//18+1)%18)*18+i%18)]:
  if to not in union['tiles']:continue
  x,y=heightbytes(i),heightbytes(to)
  if axis=='x':assert all(x[(j*41+40)*4:(j*41+41)*4]==y[j*41*4:(j*41+1)*4]for j in range(41))
  else:assert x[-164:]==y[:164]
assert 109 not in union['tiles'] and 166 not in union['tiles']
a['schema']=15
for k,v in union.items():a[k]=[v[i]for i in sorted(v)]
blob=(json.dumps(a,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode();out.write_bytes(blob)
print('WEST147_EXACT_SOURCE_ARCHIVE',len(blob),sha(blob),'owners=147 statics=492 street=4758 prior144Exact=true noNewProfiledRock=true sourceOnly=true')
