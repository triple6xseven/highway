#!/usr/bin/env python3
"""Run the exact existing previous-build transcript assertions WITHOUT emitting a false Build69 graph receipt."""
from pathlib import Path
import hashlib,json,sys
repo,out,prior,stage=map(lambda x:Path(x).resolve(),sys.argv[1:])
here=Path(__file__).resolve().parent;M=json.loads((here/'GRAPH.json').read_text());H=lambda b:hashlib.sha256(b).hexdigest()
name='native/ios/solo/downhill-orchard-product/verify-host.py'
script=repo/name;raw=script.read_bytes();assert H(raw)==M['oldTests'][name]
source=raw.decode();boundary="rev=subprocess.check_output(";assert source.count(boundary)==1
# Exact previous independent assertions; discard its old graph receipt and
# write a new truthful typed source-only graph receipt for this lane.
args=sys.argv;sys.argv=[str(script),str(out),str(prior)]
try:exec(compile(source[:source.index(boundary)],str(script),'exec'),{'__file__':str(script)})
finally:sys.argv=args
names=('old-trials.txt','old-ghost.txt','orchard-trials.txt','orchard-paired.txt','orchard-product.txt','orchard-pb.txt')
r={'candidateGraph':M['candidate'],'oldSixRouteActualHostRegression':True,'originalTrialTicks':252115,'originalAttackReplays':15,'originalSlideCases':6,'oldGhostCommittedTicks':12827,'orchardPairedTicks':22431,'allTenPB':True,'orchardFlightRefusalCommitted':320,'hostOnly':True,'productActivation':False,'actualUIKit':False,'actualGPU':False,'rawHashes':{n:H((out/n).read_bytes())for n in names}}
(out/'ACADEMY-OLD-REGRESSION-RECEIPT.json').write_text(json.dumps(r,sort_keys=True,separators=(',',':'))+'\n')
print('ACADEMY_OLD_PRODUCT_FEATURE_OFF_ALL_PASS',r)
