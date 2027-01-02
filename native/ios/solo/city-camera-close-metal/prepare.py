#!/usr/bin/env python3
"""One exact private selected #85 composition, no edits to predecessor graphs."""
from pathlib import Path
import hashlib,json,shutil,sys
assert __debug__
here=Path(__file__).resolve().parent
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def roster(root):
    d={p.name:H(p.read_bytes()) for p in root.glob('*.swift') if p.is_file()and not p.is_symlink()}
    assert len(d)==len(list(root.iterdir()))
    return d
p=json.loads((here/'GRAPH.json').read_bytes())
base,overlay,output=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not output.exists()
a,b=roster(base),roster(overlay)
assert len(a)==460 and H(C(a))==p['base'] and b==p['overlays'] and set(b)<=set(a) and all(a[k]!=v for k,v in b.items())
assert H(C(a|b))==p['candidate']
output.mkdir()
for n in a:shutil.copyfile((overlay if n in b else base)/n,output/n)
assert roster(output)==a|b and roster(base)==a and roster(overlay)==b
print(json.dumps({'base':p['base'],'candidate':p['candidate'],'leaves':len(a),'overlays':b,'productActivation':False},sort_keys=True))
