"""Fresh host-only 38+172 archive, no live scope. All old records retained."""
import sys,json,hashlib,base64
from pathlib import Path
src,prior,height,out=map(Path,sys.argv[1:])
sha=lambda x:hashlib.sha256(x).hexdigest()
raw=prior.read_bytes();sraw=src.read_bytes();h=height.read_bytes()
assert sha(raw)=='52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4'
assert sha(sraw)=='cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48'
manifest=json.loads(height.with_suffix('.json').read_bytes())
assert sha(height.with_suffix('.json').read_bytes())=='2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'
assert sha(h)=='0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a'
a=json.loads(raw);old=json.loads(raw);full=json.loads(sraw)
assert a['schema']==6 and len(a['tiles'])==38
source=full['tiles'][172];assert source['id']==172 and source['region']==4 and source['pool']=={'index':4,'x':202,'y':0,'z':63,'r':8} and not source['floorRamps']
assert source['staticNearby']==source['staticOwned']==[429,430,431,432,1262,1263,1264,1265,1266]
def height_bytes(i):
 b=h[16+i*6724:16+(i+1)*6724];assert sha(b)==manifest['tiles'][i]['sha256'];return b
for t in old['tiles']:
 b=height_bytes(t['id']);assert b==base64.b64decode(t['heights'])
 assert {k:v for k,v in t.items() if k!='heights'}==full['tiles'][t['id']]
# Western and southern physical seam exactly, no averaging/rebake.
east=height_bytes(172);west=height_bytes(171);south=height_bytes(190)
for j in range(41):assert east[4*(j*41):4*(j*41+1)]==west[4*(j*41+40):4*(j*41+41)]
assert east[40*41*4:41*41*4]==south[:41*4]
a['tiles'].append(dict(source,heights=base64.b64encode(east).decode()));a['tiles'].sort(key=lambda q:q['id'])
ids=set(source['streetOwned']).union(*map(set,source['contactBins']))
prior_ids={s['id'] for s in a['streetRecords']}
new_ids=sorted(ids-prior_ids)
assert new_ids==list(range(3125,3150))+[6039,6040,6041,6042,7966]+list(range(9825,9838))+[11246,11263]
new_static=[i for i in source['staticNearby'] if i not in {s['serial'] for s in a['staticRecords']}]
assert new_static==source['staticNearby']
a['staticRecords'].extend(full['staticRecords'][i] for i in new_static);a['staticRecords'].sort(key=lambda q:q['serial'])
a['streetRecords'].extend(full['streetRecords'][i] for i in new_ids);a['streetRecords'].sort(key=lambda q:q['id']);a['schema']=7
assert len(a['staticRecords'])==169 and len(a['streetRecords'])==1459 and [t for t in a['tiles'] if t['id']!=172]==old['tiles']
assert [r for r in a['streetRecords'] if r['id'] not in new_ids]==old['streetRecords']
assert [r for r in a['staticRecords'] if r['serial'] not in new_static]==old['staticRecords']
data=(json.dumps(a,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode()
out.write_bytes(data)
print(json.dumps({'bytes':len(data),'sha256':sha(data),'schema':7,'owner':172,'newStatic':new_static,'newStreet':new_ids,'seamWords':82,'priorUnchanged':True}))
