#!/usr/bin/env python3
from pathlib import Path
import hashlib,json,shutil,sys
assert __debug__
here=Path(__file__).resolve().parent;p=json.loads((here/'GRAPH.json').read_bytes());base,overlay,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def roster(root):
    a={x.name:H(x.read_bytes())for x in root.glob('*.swift')if x.is_file()and not x.is_symlink()};assert len(a)==len(list(root.iterdir()));return a
r,o=roster(base),roster(overlay);assert len(r)==460 and H(C(r))==p['base'] and o==p['overlayLeaves'] and set(o)<=set(r) and H(C(r|o))==p['candidate'];assert r['CityFirstPresentationGate.swift']==p['unchangedGate'] and r['CityPracticeStage.swift']==p['unchangedStage'] and r['CityAdvancedChaseCamera.swift']==p['unchangedCamera']
out.mkdir()
for n in r:shutil.copyfile((overlay if n in o else base)/n,out/n)
assert roster(out)==r|o and roster(base)==r and roster(overlay)==o
print(json.dumps({'base':p['base'],'candidate':p['candidate'],'leaves':len(r),'overlayLeaves':o,'productActivation':False},sort_keys=True))
