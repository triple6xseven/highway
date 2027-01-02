#!/usr/bin/env python3
from pathlib import Path
import json,hashlib,sys
g=json.loads(Path(__file__).with_name('NATIVE-GRAPH.json').read_text());H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def scan(p):return {f.name:H(f.read_bytes()) for f in Path(p).glob('*.swift')}
if len(sys.argv)==3 and sys.argv[1]=='--verify':
    f=scan(sys.argv[2]);assert len(f)==g['candidateLeaves'] and H(C(f))==g['candidate'];print('COMPLEX_VISUAL_EXACT_GRAPH_PASS leaves=%d graph=%s'%(len(f),H(C(f))));sys.exit(0)
a,b,o=map(Path,sys.argv[1:]);assert not o.exists()
parent=scan(a);overlay=scan(b);assert len(parent)==g['parentLeaves'] and H(C(parent))==g['parent'] and overlay==g['privateLeaves']
assert {n:parent[n] for n in overlay if n in parent}==g['changedParentLeaves']
candidate=parent|overlay;assert len(candidate)==g['candidateLeaves'] and H(C(candidate))==g['candidate']
o.mkdir()
for n,h in candidate.items():
    p=b/n if n in overlay else a/n;raw=p.read_bytes();assert H(raw)==h;(o/n).write_bytes(raw)
assert scan(o)==candidate;print('COMPLEX_VISUAL_EXACT_GRAPH_PASS leaves=%d graph=%s'%(len(candidate),H(C(candidate))))
