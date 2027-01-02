#!/usr/bin/env python3
"""Exact current 144 selected native graph → private West147 physical candidate. No product/drawable grant."""
from pathlib import Path
import hashlib,json,subprocess,sys
assert __debug__
here=Path(__file__).resolve().parent;base,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();roster=lambda d:{p.name:H(p.read_bytes())for p in d.glob('*.swift')}
plan=json.loads((here/'SOURCE-GRAPH.json').read_bytes());before=roster(base);assert len(before)==442 and H(C(before))==plan['base']=='09771558a6db3c2c59c5b04324a518c6aceb309a0d0584ae4ea364a17520f466' and not plan['productActivation']
patch=(here/'west147-visual.patch').read_bytes();assert H(patch)==plan['patchSHA256'];out.mkdir()
for p in base.glob('*.swift'):(out/p.name).write_bytes(p.read_bytes())
subprocess.run(['patch','-p1','--fuzz=0','--no-backup-if-mismatch'],cwd=out,input=patch,check=True)
after=roster(out);assert len(after)==442 and H(C(after))==plan['candidate'] and roster(base)==before
assert {n:{'before':before[n],'after':after[n]}for n in before if before[n]!=after[n]}==plan['changes']
print('WEST147_CURRENT_NATIVE_VISUAL_SOURCE_GRAPH',plan['candidate'],442,sorted(plan['changes']),'productActivation=false')
