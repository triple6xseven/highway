#!/usr/bin/env python3
"""Compose exact 469 Swift leaves from three pinned layers, or verify an existing composition."""
from pathlib import Path
import hashlib,json,sys
G=json.loads(Path(__file__).with_name('NATIVE-GRAPH.json').read_text())
H=lambda b:hashlib.sha256(b).hexdigest()
def scan(p):
    p=Path(p)
    return {f.name:H(f.read_bytes()) for f in p.glob('*.swift')}
def graph(v):return H((json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode())
if len(sys.argv)==3 and sys.argv[1]=='--verify':
    selected=scan(sys.argv[2])
    assert len(selected)==G['candidateLeaves'] and graph(selected)==G['candidate']
    print('SALTGLASS_EXACT_SELECTED_GRAPH_PASS leaves=%d graph=%s'%(len(selected),graph(selected)))
    sys.exit(0)
assert len(sys.argv)==5
base,prior,overlay,out=map(Path,sys.argv[1:])
assert not out.exists()
a,b,c=scan(base),scan(prior),scan(overlay)
assert len(a)==460 and graph(a)==G['base']
assert len({**a,**b})==G['priorLeaves'] and graph({**a,**b})==G['priorComposed']
assert c==G['privateLeaves']
selected={**a,**b,**c}
assert len(selected)==G['candidateLeaves'] and graph(selected)==G['candidate']
out.mkdir()
for name,hash in selected.items():
    path=next(p/name for p in (overlay,prior,base) if (p/name).is_file())
    raw=path.read_bytes();assert H(raw)==hash
    (out/name).write_bytes(raw)
assert scan(out)==selected
print('SALTGLASS_EXACT_SELECTED_GRAPH_PASS leaves=%d graph=%s'%(len(selected),graph(selected)))
