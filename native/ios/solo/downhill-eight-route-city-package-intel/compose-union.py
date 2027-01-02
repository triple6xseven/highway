#!/usr/bin/env python3
"""Compose exact disjoint #88 downhill and #85 camera owner overlays; no file changes to predecessors."""
from pathlib import Path
import hashlib,json,shutil,sys
assert __debug__
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
here=Path(__file__).resolve().parent;p=json.loads((here/'GRAPH.json').read_bytes())
base,eight,camera,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
def roster(root):
 r={q.name:H(q.read_bytes()) for q in root.glob('*.swift') if q.is_file() and not q.is_symlink()};assert len(r)==len(list(root.iterdir()));return r
b,e,c=(roster(d)for d in (base,eight,camera));assert len(b)==len(c)==460 and len(e)==474 and H(C(b))==p['base'] and H(C(e))==p['eightRouteGraph'] and H(C(c))==p['cameraHUDGraph']
assert set(c)==set(b)<=set(e) and {n:v for n,v in e.items() if b.get(n)!=v}==p['changed'] and {n:v for n,v in c.items() if b[n]!=v}==p['cameraNetOverlays'] and not set(p['changed'])&set(p['cameraNetOverlays'])
u=e|p['cameraNetOverlays'];assert len(u)==474 and H(C(u))==p['candidate']
out.mkdir()
for n in sorted(u):shutil.copyfile((camera if n in p['cameraNetOverlays'] else eight)/n,out/n)
assert roster(out)==u and roster(base)==b and roster(camera)==c and roster(eight)==e
print('BUILD70_CITY_EIGHT_ROUTE_COMPOSE_PASS',p['candidate'],len(u),p['flagsSHA256'],flush=True)
