#!/usr/bin/env python3
"""One exact source graph assembled from independent, non-overlapping qualified owners."""
from pathlib import Path
import hashlib,json,shutil,sys
assert __debug__
here=Path(__file__).resolve().parent;p=json.loads((here/'GRAPH.json').read_bytes());base,eight,camera,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def roster(root):
    a={x.name:H(x.read_bytes())for x in root.glob('*.swift')if x.is_file()and not x.is_symlink()};assert len(a)==len(list(root.iterdir()));return a
b,e,c=roster(base),roster(eight),roster(camera)
assert len(b)==len(c)==460 and len(e)==474 and H(C(b))==p['base'] and H(C(e))==p['eightRouteGraph'] and H(C(c))==p['cameraHUDGraph'] and set(c)==set(b) and set(b)<=set(e)
changes={n:h for n,h in e.items()if b.get(n)!=h};overlays={n:h for n,h in c.items()if b[n]!=h};assert changes==p['eightRouteChanges'] and overlays==p['cameraNetOverlays'] and len(changes)==25 and len(overlays)==8 and not changes.keys()&overlays.keys() and all(e[n]==b[n]for n in overlays) and H(C(e|overlays))==p['candidate']
out.mkdir()
for n in e:shutil.copyfile((camera if n in overlays else eight)/n,out/n)
assert roster(out)==e|overlays and roster(base)==b and roster(eight)==e and roster(camera)==c
print(json.dumps({'base':p['base'],'eightRouteGraph':p['eightRouteGraph'],'cameraHUDGraph':p['cameraHUDGraph'],'candidate':p['candidate'],'leaves':len(e),'cameraNetOverlays':overlays,'flagsSHA256':p['flagsSHA256'],'productActivation':False},sort_keys=True))
