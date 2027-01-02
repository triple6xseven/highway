#!/usr/bin/env python3
import hashlib,json,shutil,sys,tempfile
from pathlib import Path
here=Path(__file__).resolve().parent;m=json.loads((here/'GRAPH.json').read_bytes());H=lambda b:hashlib.sha256(b).hexdigest();C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def scan(root,kind):
 p=list(root.iterdir());assert len(p)==m['baseLeaves' if kind=='base' else 'leaves'] and all(x.is_file()and not x.is_symlink()and x.suffix=='.swift' for x in p)
 r={x.name:H(x.read_bytes())for x in p};assert H(C(r))==m[kind]
 for n,v in m['changes'].items():assert r.get(n)==v['before' if kind=='base' else 'after']
 return r
assert not m['productActivation'] and not m['actualAppleSDK'] and not m['actualAppleStage']
if sys.argv[1]=='--verify':
 scan(Path(sys.argv[2]).resolve(),'candidate');print('PRIVATE_ACADEMY_SOURCE_CAMERA_EXACT_GRAPH_PASS',m['candidate'],m['leaves']);sys.exit()
base,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists() and base not in out.parents and here not in out.parents
old=scan(base,'base');changes={p.name:p for p in (here/'overlays').glob('*.swift')};assert set(changes)==set(m['changes']) and all(H(p.read_bytes())==m['changes'][n]['after']for n,p in changes.items());out.parent.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='.academy-source-camera-',dir=out.parent)as tmp:
 selected=Path(tmp)/'selected';selected.mkdir()
 for n in set(old)|set(changes):shutil.copyfile(changes.get(n,base/n),selected/n)
 scan(selected,'candidate');assert scan(base,'base')==old;selected.rename(out)
print('PRIVATE_ACADEMY_SOURCE_CAMERA_EXACT_GRAPH_MATERIALIZED',m['candidate'],m['leaves'])
