#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,sys
G=json.loads(Path(__file__).with_name('PAIR-GRAPH-r1.json').read_text())
H=lambda b:hashlib.sha256(b).hexdigest()
def scan(p):return {f.name:H(f.read_bytes()) for f in Path(p).glob('*.swift')}
def graph(v):return H((json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode())
if len(sys.argv)==3 and sys.argv[1]=='--verify':
 s=scan(sys.argv[2]);assert len(s)==G['candidateLeaves'] and graph(s)==G['candidate'];print('PAIR_EXACT_GRAPH_PASS leaves=%d graph=%s'%(len(s),graph(s)));sys.exit(0)
# Permit direct use of exact verified Saltglass selected artifact, or local construction from same pinned three layers.
args=list(map(Path,sys.argv[1:]));assert len(args) in (3,5)
parents=args[:-2];overlay,out=args[-2:];assert not out.exists()
parent={}
for p in parents:parent.update(scan(p))
assert len(parent)==G['parentLeaves'] and graph(parent)==G['parent']
new=scan(overlay);assert new==G['privateLeaves'];candidate=parent|new;assert len(candidate)==G['candidateLeaves'] and graph(candidate)==G['candidate']
out.mkdir()
for n,h in candidate.items():
 p=next(x/n for x in (overlay,*reversed(parents)) if (x/n).is_file());b=p.read_bytes();assert H(b)==h;(out/n).write_bytes(b)
assert scan(out)==candidate
print('PAIR_EXACT_GRAPH_PASS leaves=%d graph=%s'%(len(candidate),graph(candidate)))
