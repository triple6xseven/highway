#!/usr/bin/env python3
"""Exact 38+115 host projection. No changes to previous sealed archive."""
import json,hashlib,base64,sys
from pathlib import Path
src,prior,height,out=map(Path,sys.argv[1:])
sha=lambda x:hashlib.sha256(x).hexdigest()
raw=prior.read_bytes();sraw=src.read_bytes();h=height.read_bytes()
assert sha(raw)=='52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4'
assert sha(sraw)=='cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48'
manifest=json.loads(height.with_suffix('.json').read_bytes())
assert sha(height.with_suffix('.json').read_bytes())=='2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42'
assert len(h)==2178592 and h[:8]==b'HWYHGT01'
a=json.loads(raw);old=json.loads(raw);full=json.loads(sraw)
assert a['schema']==6 and len(a['tiles'])==38
source=full['tiles'][115];assert source['id']==115 and source['region']==1 and source['pool'] is None and not source['floorRamps'] and not source['staticNearby'] and not source['staticOwned']
def height_bytes(i):
 b=h[16+i*6724:16+(i+1)*6724];assert sha(b)==manifest['tiles'][i]['sha256'];return b
for t in old['tiles']:
 b=height_bytes(t['id']);assert b==base64.b64decode(t['heights'])
 assert {k:v for k,v in t.items() if k!='heights'}==full['tiles'][t['id']]
# Validate both directions of the exact 133->115 seam; no vertex averaging.
above=height_bytes(115);below=height_bytes(133)
assert above[40*41*4:41*41*4]==below[:41*4]
a['tiles'].append(dict(source,heights=base64.b64encode(above).decode()))
a['tiles'].sort(key=lambda q:q['id'])
ids=set(source['streetOwned']).union(*map(set,source['contactBins']))
prior_ids={s['id'] for s in a['streetRecords']}
new_ids=sorted(ids-prior_ids)
assert new_ids==[1905,1906,1907,1908,1909,1910,1911,1912,5838,5839,5840,5841,9292,9293,9294,9295,9296,9297,9298,9299,9300,9301,9302]
a['streetRecords'].extend(full['streetRecords'][i] for i in new_ids)
a['streetRecords'].sort(key=lambda q:q['id']);a['schema']=7
assert len(a['streetRecords'])==1437 and a['staticRecords']==old['staticRecords']
assert [t for t in a['tiles'] if t['id']!=115]==old['tiles']
assert [r for r in a['streetRecords'] if r['id'] not in new_ids]==old['streetRecords']
data=(json.dumps(a,separators=(',',':'),ensure_ascii=False,allow_nan=False)+'\n').encode()
out.write_bytes(data)
print(json.dumps({'bytes':len(data),'sha256':sha(data),'oldArchiveSHA':sha(raw),'schema':7,'newIDs':[115],'streetAdded':len(new_ids),'seamWords':41,'priorUnchanged':True}))
