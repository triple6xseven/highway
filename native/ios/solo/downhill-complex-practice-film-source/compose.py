#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,sys
p=Path(__file__).with_name('NATIVE-GRAPH.json');g=json.loads(p.read_bytes());H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();scan=lambda a:{f.name:H(f.read_bytes()) for f in Path(a).glob('*.swift')}
if len(sys.argv)==3 and sys.argv[1]=='--verify':
 a=scan(sys.argv[2]);assert len(a)==g['candidateLeaves']==481 and H(C(a))==g['candidate'];print('COMPLEX_PRACTICE_FILM_EXACT_GRAPH_PASS leaves=%d graph=%s'%(len(a),H(C(a))));sys.exit(0)
a,b,o=map(Path,sys.argv[1:]);assert not o.exists();parent=scan(a);overlay=scan(b);assert len(parent)==g['parentLeaves']==480 and H(C(parent))==g['parent'] and overlay==g['privateLeaves'];assert {n:parent[n] for n in overlay if n in parent}==g['changedParentLeaves'];candidate=parent|overlay;assert len(candidate)==g['candidateLeaves']==481 and H(C(candidate))==g['candidate'];assert set(overlay)=={'GroundedOrbitalRide.swift','GroundedEclipseRide.swift','NativeComplexPracticeFilm.swift'};o.mkdir()
for n,h in candidate.items():
 q=b/n if n in overlay else a/n;raw=q.read_bytes();assert H(raw)==h;(o/n).write_bytes(raw)
assert scan(o)==candidate;print('COMPLEX_PRACTICE_FILM_EXACT_GRAPH_PASS leaves=%d graph=%s'%(len(candidate),H(C(candidate))))
