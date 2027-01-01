"""Authenticated 38 + exactly owner205 ordinary house route candidate."""
import json,hashlib,base64,sys
from pathlib import Path
src,prior,height,out=map(Path,sys.argv[1:])
sha=lambda x:hashlib.sha256(x).hexdigest()
raw=prior.read_bytes();sraw=src.read_bytes();h=height.read_bytes()
assert sha(raw)=='52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4'
assert sha(sraw)=='cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48'
mraw=height.with_suffix('.json').read_bytes();assert sha(mraw)=='2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'
manifest=json.loads(mraw);assert len(h)==2178592 and h[:8]==b'HWYHGT01'
a=json.loads(raw);old=json.loads(raw);full=json.loads(sraw)
assert a['schema']==6 and len(a['tiles'])==38
source=full['tiles'][205]
assert source['id']==205 and source['region']==7 and source['pool'] is None and not source['floorRamps'] and source['staticNearby']==source['staticOwned']==[527,528,529]
def height_bytes(i):
 b=h[16+i*6724:16+(i+1)*6724];assert sha(b)==manifest['tiles'][i]['sha256'];return b
for t in old['tiles']:
 b=height_bytes(t['id']);assert b==base64.b64decode(t['heights'])
 assert {k:v for k,v in t.items() if k!='heights'}==full['tiles'][t['id']]
# Exact north seam into existing owner187.
above=height_bytes(187);below=height_bytes(205)
assert above[40*41*4:41*41*4]==below[:41*4]
a['tiles'].append(dict(source,heights=base64.b64encode(below).decode()))
a['tiles'].sort(key=lambda q:q['id'])
for b in source['staticNearby']:
 v=full['staticRecords'][b]
 assert v['serial']==b and v['kind']=='house' and v['area']==7
 assert not set(v)-{'serial','kind','area','x','y','z','w','d','h','top'}
 a['staticRecords'].append(v)
a['staticRecords'].sort(key=lambda q:q['serial'])
ids=set(source['streetOwned']).union(*map(set,source['contactBins']))
prior_ids={s['id'] for s in a['streetRecords']}
new_ids=sorted(ids-prior_ids)
assert new_ids==list(range(3859,3883))+list(range(6163,6167))+list(range(10155,10163))+[11223]
a['streetRecords'].extend(full['streetRecords'][i] for i in new_ids)
a['streetRecords'].sort(key=lambda q:q['id']);a['schema']=7
assert len(a['streetRecords'])==1451 and len(a['staticRecords'])==163
assert [t for t in a['tiles'] if t['id']!=205]==old['tiles']
assert [r for r in a['staticRecords'] if r['serial'] not in source['staticNearby']]==old['staticRecords']
assert [r for r in a['streetRecords'] if r['id'] not in new_ids]==old['streetRecords']
data=(json.dumps(a,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode()
out.write_bytes(data)
print('ASHLEY_EXIT205_ARCHIVE_CANDIDATE',len(data),sha(data),'old38Unchanged=true exactHouseRecords=3 exactStreetRecords=37 seamWords=41')
