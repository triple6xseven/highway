#!/usr/bin/env python3
"""Exact incremental source-only graph reconstruction; no activation or packaging."""
import hashlib,json,shutil,subprocess,sys
from pathlib import Path
assert __debug__
here=Path(__file__).resolve().parent;base,out=map(Path,sys.argv[1:]);m=json.loads((here/'GRAPH.json').read_bytes()); H=lambda b:hashlib.sha256(b).hexdigest();C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def leaves(p):
 return {f.name:H(f.read_bytes()) for f in p.iterdir() if f.is_file() and not f.is_symlink() and f.suffix=='.swift'}
old=leaves(base);assert not out.exists() and len(old)==m['baseCount'] and H(C(old))==m['baseGraph'] and old==json.loads((here/'FULL-BASE.json').read_bytes());assert len(list(base.iterdir()))==len(old)
patch=(here/'source-overlay.patch').read_bytes();assert H(patch)==m['sourcePatchSHA256'];assert m['productActivation'] is False and m['releaseQualified'] is False
assert all(old.get(n)==pin['before'] for n,pin in m['changes'].items())
shutil.copytree(base,out);subprocess.run(['patch','-p1','--fuzz=0','--no-backup-if-mismatch'],cwd=out,input=patch,check=True)
now=leaves(out);assert len(now)==m['candidateCount'] and H(C(now))==m['candidateGraph'] and now==json.loads((here/'FULL-CANDIDATE.json').read_bytes());assert len(list(out.iterdir()))==len(now)
assert {n for n in now if old.get(n)!=now[n]}==set(m['changes']);assert all(now[n]==pin['after'] for n,pin in m['changes'].items());assert leaves(base)==old
print('NEXT_AGGREGATE_EXACT_SOURCE_RECONSTRUCTION',m['candidateGraph'],len(now),'zeroFuzz=true noProductActivation=true')
