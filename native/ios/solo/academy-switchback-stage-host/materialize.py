#!/usr/bin/env python3
"""Materialize only four replaced source leaves, never alter authenticated input."""
import hashlib,json,shutil,sys,tempfile
from pathlib import Path
here=Path(__file__).resolve().parent
M=json.loads((here/'GRAPH.json').read_text());H=lambda b:hashlib.sha256(b).hexdigest();C=lambda v:(json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
def scan(d):
 p=list(d.iterdir());assert len(p)==M['leaves'] and all(x.is_file() and not x.is_symlink() and x.suffix=='.swift' for x in p)
 return {x.name:H(x.read_bytes())for x in p}
def verify(d,key):
 actual=scan(d);assert H(C(actual))==M[key]
 assert not M['actualAppStageIntegration'] and not M['actualUIKit'] and not M['actualGPU'] and not M['productActivation'] and not M['actualMenuOffers']
 assert all(actual[n]==v['before' if key=='base' else 'after'] for n,v in M['replacements'].items())
 return actual
if len(sys.argv)==3 and sys.argv[1]=='--verify':
 verify(Path(sys.argv[2]).resolve(),'candidate')
 print('PRIVATE_ACADEMY_STAGE_HOST_GRAPH_SHA_PASS',M['candidate'],M['leaves'],'menuActivation=false')
else:
 base,out=map(lambda x:Path(x).resolve(),sys.argv[1:])
 assert not out.exists() and base!=out and base not in out.parents and here not in out.parents
 old=verify(base,'base')
 replacements={p.name:p for p in (here/'overlays').glob('*.swift')}
 assert set(replacements)==set(M['replacements']) and all(H(p.read_bytes())==M['replacements'][n]['after'] for n,p in replacements.items())
 out.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='.academy-stage-host-',dir=out.parent)as tmp:
  candidate=Path(tmp)/'selected';candidate.mkdir()
  for n in old:shutil.copyfile(replacements.get(n,base/n),candidate/n)
  verify(candidate,'candidate');assert scan(base)==old
  candidate.rename(out)
 print('PRIVATE_ACADEMY_STAGE_HOST_GRAPH_MATERIALIZED',M['candidate'],M['leaves'],'menuActivation=false physicalIPhone=false')
