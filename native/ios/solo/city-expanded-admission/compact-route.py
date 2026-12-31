"""Lossless command/selected-state receipt for actual Apple route replay.
The large full-source oracle remains host-only; no route fixture is packaged.
"""
from pathlib import Path
import hashlib,json,sys
source,target=map(Path,sys.argv[1:])
raw=source.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='9eeaf2c7293d0c3d9aca6968dcdb8a300b59ff0bc884280260b69ad54fab28f9'
d=json.loads(raw);trace=d['traces'][0]
def compact(s):
 p=s['pose'];b=p['body']
 return {'pose':[b[k] for k in ('x','z','altitude','mx','mz','v','azimuth')]+[p['yawRate']],
         'gear':p['gear'],'airborne':b['airborne'],'wall':s['source']['hits'],'street':s['source']['streetHits'],
         'traffic':s['trafficHistory']['destroyed']}
out={'sourceRevision':d['sourceRevision'],'sourceTree':d['sourceTree'],'initial':compact(trace['initial']),
     'rows':[{'command':r['command'],'expected':compact(r['expected'])} for r in trace['rows']]}
assert len(out['rows'])==11262
b=(json.dumps(out,separators=(',',':'),sort_keys=True)+'\n').encode()
with target.open('xb') as f:f.write(b)
print('ASHLEY_CITY_APPLE_ROUTE_RECEIPT ticks=11262 bytes='+str(len(b))+' sha='+hashlib.sha256(b).hexdigest())
