#!/usr/bin/env python3
import json,sys
from pathlib import Path
root=Path(sys.argv[1]);a=json.loads((root/'straight.json').read_bytes());b=json.loads((root/'advance-source-r2/straight.json').read_bytes());assert a['initial']==b['initial'];assert a['steps'][:1200]==b['steps'][:1200]
for i,t in enumerate(b['steps'][1200:],1200):
 c=dict(t);c['expected']=dict(c['expected']);c['expected']['outer']=dict(c['expected']['outer']);c['expected']['outer']['traffic']=None;assert c==a['steps'][i],i
print('FREE_RIDE_EXTENDED_SOURCE_FULL_TRAFFIC_PASS overlap=2400')
