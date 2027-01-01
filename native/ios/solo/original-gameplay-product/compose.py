#!/usr/bin/env python3
"""Materialize the one original-UI Native Lab product source graph.
This is source integration, not an IPA, GPU or physical-device claim.
"""
from pathlib import Path
import gzip, hashlib, json, shutil, subprocess, sys
here=Path(__file__).resolve().parent
base,output=map(Path,sys.argv[1:])
manifest=json.loads((here/'GRAPH.json').read_text())
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda d:(json.dumps(d,sort_keys=True,separators=(',',':'))+'\n').encode()
def leaves(root):
    assert root.is_dir()
    rows={p.name:H(p.read_bytes()) for p in root.iterdir() if p.is_file()}
    assert len(rows)==len(list(root.iterdir())) and all(n.endswith('.swift') and '/' not in n for n in rows)
    return rows
before=leaves(base)
assert H(C(before))==manifest['baseGraph']
assert not output.exists()
compressed=(here/'source-overlay.patch.gz').read_bytes()
assert len(compressed)==manifest['overlayGzipBytes'] and H(compressed)==manifest['overlayGzipSHA256']
raw=gzip.decompress(compressed)
assert len(raw)==manifest['overlayRawBytes'] and H(raw)==manifest['overlayRawSHA256']
owners=manifest['owners']
for n,v in owners.items():
    assert n.endswith('.swift') and '/' not in n and before.get(n)==v['before']
shutil.copytree(base,output)
subprocess.run(['patch','-p1','--fuzz=0','--no-backup-if-mismatch'],cwd=output,input=raw,check=True)
after=leaves(output)
assert len(after)==manifest['sourceCount'] and H(C(after))==manifest['productGraph']
assert {n for n in after if before.get(n)!=after[n]}==set(owners)
assert all(after[n]==v['after'] for n,v in owners.items())
assert leaves(base)==before
print('ORIGINAL_GAMEPLAY_PRODUCT_SOURCE_PASS',manifest['productGraph'],len(after),'actualApple=false')
