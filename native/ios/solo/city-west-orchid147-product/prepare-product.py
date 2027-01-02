#!/usr/bin/env python3
"""Compose disjoint PB and West native graphs, only after actual GPU evidence."""
from pathlib import Path
import hashlib,json,subprocess,sys
assert __debug__
here=Path(__file__).resolve().parent;base,west,pb,verified,out=map(lambda p:Path(p).resolve(),sys.argv[1:6]);receiptHash=sys.argv[6];assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();read=lambda d:{p.name:p.read_bytes()for p in d.glob('*.swift')};digest=lambda f:H(C({n:H(v)for n,v in f.items()}))
plan=json.loads((here/'SOURCE-PLAN.json').read_bytes());r=verified.read_bytes();assert H(r)==receiptHash;proof=json.loads(r)
assert proof['sourceGraph']==plan['westSourceGraph'] and proof['actualApple'] and proof['actualGPU'] and not proof['physicalIPhone'] and not proof['drawablePresented'] and not proof['productActivation'] and proof['nativeSharedColorDepthFrames']==26
b,w,p=map(read,(base,west,pb));assert digest(b)==plan['commonPearl'] and digest(w)==plan['westSourceGraph'] and digest(p)==plan['pbSourceGraph']
ps={n for n in p.keys()|b.keys()if p.get(n)!=b.get(n)};ws={n for n in w.keys()|b.keys()if w.get(n)!=b.get(n)};assert sorted(ps)==plan['pbOwners'] and sorted(ws)==plan['westOwners'] and not ps&ws
src={**w,**{n:p[n]for n in ps}};assert len(src)==443 and digest(src)==plan['combinedUnactivatedGraph']
patch=(here/'product-activation.patch').read_bytes();assert H(patch)==plan['patchSHA256'];out.mkdir()
for n,v in src.items():(out/n).write_bytes(v)
subprocess.run(['patch','-p1','--fuzz=0','--no-backup-if-mismatch'],cwd=out,input=patch,check=True);actual=read(out)
assert len(actual)==443 and digest(actual)==plan['candidateProductGraph'] and {n:{'before':H(src[n]),'after':H(v)}for n,v in actual.items()if src[n]!=v}==plan['sourceChanges']
print('WEST147_PRODUCT_LINK_CANDIDATE_PREPARED',digest(actual),'independentActualAppleReceipt',receiptHash,'notInstalled=true')
