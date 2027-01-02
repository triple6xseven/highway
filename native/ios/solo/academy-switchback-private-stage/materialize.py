#!/usr/bin/env python3
"""Materialize exact private 478-leaf actual Stage source graph; no repo writes."""
from pathlib import Path
import hashlib,json,shutil,sys,tempfile
here=Path(__file__).resolve().parent;M=json.loads((here/'GRAPH.json').read_text());H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def scan(d,k):
 p=list(d.iterdir());assert len(p)==M['baseLeaves' if k=='base' else 'leaves'] and all(x.is_file() and not x.is_symlink() and x.suffix=='.swift' for x in p)
 r={x.name:H(x.read_bytes())for x in p};assert H(C(r))==M[k]
 for n,v in M['changed'].items():assert r.get(n)==v['before' if k=='base' else 'after']
 return r
assert not M['productActivation'] and not M['sourceAcademyCameraQualified'] and not M['actualComposedUIKit'] and not M['actualComposedSDK']
if len(sys.argv)==3 and sys.argv[1]=='--verify':
 scan(Path(sys.argv[2]).resolve(),'candidate')
 print('PRIVATE_ACTUAL_ACADEMY_SOURCE_GRAPH_SHA_PASS',M['candidate'],M['leaves'],'notAppleSDK notUIKit notProduct')
else:
 base,out=map(lambda x:Path(x).resolve(),sys.argv[1:])
 assert not out.exists() and base not in out.parents and here not in out.parents
 old=scan(base,'base')
 changes={p.name:p for p in (here/'overlays').glob('*.swift')}
 assert set(changes)==set(M['changed']) and all(H(p.read_bytes())==M['changed'][n]['after']for n,p in changes.items())
 out.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='.private-academy-stage-',dir=out.parent)as tmp:
  selected=Path(tmp)/'selected';selected.mkdir()
  for name in set(old)|set(changes):shutil.copyfile(changes.get(name,base/name),selected/name)
  scan(selected,'candidate');assert scan(base,'base')==old
  selected.rename(out)
 print('PRIVATE_ACTUAL_ACADEMY_SOURCE_GRAPH_MATERIALIZED',M['candidate'],M['leaves'],'notAppleSDK notUIKit notProduct')
