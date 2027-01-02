#!/usr/bin/env python3
"""Rehydrate exactly frozen private City144 witness from old immutable source files and new delta.
No physical or product admission, only private test sources; reject any missing/altered bytes.
"""
from pathlib import Path
import hashlib,json,shutil,sys
assert __debug__
here=Path(__file__).resolve().parent;base,out=map(Path,sys.argv[1:]);m=json.loads((here/'CITY-OVERLAY.json').read_bytes());H=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert m['sourceOnly'] is True and m['privateScene']==144 and m['productSelection']==136 and not out.exists()
old={p.name:H(p)for p in base.iterdir()if p.is_file() and not p.is_symlink()};assert old==m['priorBaseFiles']
assert set(m['unchangedFiles'])&set(m['changedFiles'])==set() and set(m['unchangedFiles'])|set(m['changedFiles'])==set(m['resultFiles'])
assert set(p.name for p in (here/'overlay').iterdir())==set(m['changedFiles'])
for n,q in m['changedFiles'].items():p=here/'overlay'/n;assert p.is_file() and not p.is_symlink() and H(p)==q['after'] and old.get(n)==q['before'],n
out.mkdir()
for n,h in m['unchangedFiles'].items():assert old[n]==h;shutil.copyfile(base/n,out/n)
for n,q in m['changedFiles'].items():shutil.copyfile(here/'overlay'/n,out/n)
assert {p.name:H(p)for p in out.iterdir()}==m['resultFiles'] and H(out/'SHA256SUMS')==m['sourceManifestSHA256']
print('PRIVATE_CITY144_WITNESS_RECONSTRUCTION_PASS',m['graph'],len(m['resultFiles']),'noAdmission=true')
