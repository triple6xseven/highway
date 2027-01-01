#!/usr/bin/env python3
"""Source-only build of a fixed-size 324-row index over existing exact sibling packs.
The 134 guard compatibility catalog is the existing archive without tile/height duplication.
No new drive permission, no new geometry, no runtime source fetch."""
from pathlib import Path
import base64, hashlib, json, struct, sys
short,full,height,coll,out=map(Path,sys.argv[1:])
sha=lambda d:hashlib.sha256(d).hexdigest()
pins={short:'868e348315dec2126c056b4448300fbc10ed34bc4dc57be9e63088983ec170d1',full:'cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48',height:'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a',height.with_suffix('.json'):'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42',coll:'891fdd5f3ea9117d4f81c0d7b79fd572d0085e34dff1720ea6164f06accb56ed',coll.with_suffix('.json'):'64ed390baf2db1f2df44d612d9bc46c82f7246e9727bca11ce198051fb0c5cc6'}
data={p:p.read_bytes() for p in pins};assert all(sha(data[p])==v for p,v in pins.items())
a,s=json.loads(data[short]),json.loads(data[full]);h,c=data[height],data[coll];hm,cm=json.loads(data[height.with_suffix('.json')]),json.loads(data[coll.with_suffix('.json')])
out.mkdir(parents=True,exist_ok=True)
selected={t['id']:t for t in a['tiles']};assert len(selected)==134 and len(s['tiles'])==324
assert a['sourceRevision']==s['sourceRevision']==hm['sourceRevision']==cm['sourceRevision'] and a['sourceTree']==s['sourceTree']==hm['sourceTree']==cm['sourceTree']
assert len(h)==hm['fileBytes'] and len(c)==cm['fileBytes']
catalog=dict(a);del catalog['tiles'];catalog['qualifiedSourceArchiveSHA']=pins[short];catalog['qualifiedTileIDs']=sorted(selected)
catalog=json.dumps(catalog,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode()+b'\n'
for k,identity in [('staticRecords','serial'),('streetRecords','id')]:
 # Exact old serialized record table bytes (not approximate numeric equality).
 original=(json.dumps(k)+':'+json.dumps(a[k],separators=(',',':'),ensure_ascii=False,allow_nan=False)).encode()
 assert original in data[short] and original in catalog
 for r in a[k]:
  raw=dict(s[k][r[identity]])
  if 'mouthRail' in raw:
   m=dict(raw.pop('mouthRail'));g=m.pop('g');m['gate']={key:g[key]for key in ('index','id','pose','layout','x','z','dir','roadWidth')};raw['rail']=m
  assert r==raw,(k,r[identity])
header=struct.pack('<8sIIIII',b'HWMETA01',1,324,88,len(h),len(c))+bytes.fromhex(a['sourceRevision']+a['sourceTree']+pins[height.with_suffix('.json')]+pins[coll.with_suffix('.json')]+pins[short]+sha(catalog))
assert len(header)==196
rows=[];end=16;seams=0
def hb(id):return h[16+id*6724:16+(id+1)*6724]
for id,(t,hd,cd) in enumerate(zip(s['tiles'],hm['tiles'],cm['tiles'])):
 assert t['id']==id==hd['id']==cd['id'] and t['x']==id%18*120-1080 and t['z']==id//18*120-1080
 assert cd['offset']==end and 1<=cd['bytes']<=10022 and sha(c[end:end+cd['bytes']])==cd['sha256']
 assert len(hb(id))==6724 and sha(hb(id))==hd['sha256']
 assert t['seed']==int(t['seed']) and 0<=t['seed']<=467 and 0<=t['region']<9
 if id in selected:
  old=dict(selected[id]);assert base64.b64decode(old.pop('heights'),validate=True)==hb(id) and old==t,(id,'old indexed metadata')
  # all guarded records preserved, all source read refs can be satisfied by
  # prior compatibility catalogue including six cross-mask source markers.
  assert all(x in {q['serial'] for q in a['staticRecords']} for x in t['staticNearby'])
  assert set(t['streetOwned']).union(*map(set,t['contactBins'])) <= {q['id'] for q in a['streetRecords']}
  assert not t['floorRamps']
 row=struct.pack('<HBBHHIIII',id,int(id in selected),t['region'],int(t['seed']),0,16+id*6724,6724,end,cd['bytes'])+bytes.fromhex(hd['sha256']+cd['sha256'])
 assert len(row)==88;rows.append(row);end+=cd['bytes']
 # prove all 324 source tile seams, even wrap follows original stored data.
 aa=hb(id);bb=hb(id//18*18+(id%18+1)%18);cc=hb(((id//18+1)%18)*18+id%18)
 assert all(aa[(j*41+40)*4:(j*41+41)*4]==bb[j*41*4:(j*41+1)*4] for j in range(41))
 assert aa[-164:]==cc[:164];seams+=82
assert end==len(c)
index=header+b''.join(rows);assert len(index)==196+324*88
(out/'physical-index.bin').write_bytes(index);(out/'guarded134-catalog.json').write_bytes(catalog)
print(json.dumps({'indexBytes':len(index),'indexSHA':sha(index),'catalogBytes':len(catalog),'catalogSHA':sha(catalog),'oldBytes':len(data[short]),'old134Exact':True,'sourceHeightWords':324*1681,'sourceSeamWords':seams,'guardOwners':134,'sourceOnlyOwners':190,'noNewResources':True},sort_keys=True))
