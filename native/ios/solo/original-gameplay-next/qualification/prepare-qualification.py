#!/usr/bin/env python3
"""Materialize exact private next Apple qualification sources. No release or product activation."""
from pathlib import Path
import hashlib,json,shutil,sys
assert __debug__
here=Path(__file__).resolve().parent;base,out,nextroot=map(Path,sys.argv[1:]);m=json.loads((here/'QUALIFICATION-OVERLAY.json').read_bytes());n=json.loads((nextroot/'GRAPH.json').read_bytes());H=lambda x:hashlib.sha256(x).hexdigest();C=lambda x:(json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
assert not out.exists() and m['sourceGraph']==n['candidateGraph'] and n['candidateCount']==m['sourceCount']==432 and m['productActivation'] is False
for name,q in m['files'].items():
 p=base/name;raw=(here/'overlay'/name).read_bytes();assert (H(p.read_bytes()) if p.exists() else None)==q['before'] and H(raw)==q['after'],name
shutil.copytree(base,out)
for name,q in m['files'].items():
 p=out/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes((here/'overlay'/name).read_bytes());assert H(p.read_bytes())==q['after']
# Candidate manifest uses explicit no-activation schema. Do not copy previous review as approval.
g={'schema':'highway-native-next-candidate-apple-v1','sourceCount':n['candidateCount'],'productGraph':n['candidateGraph'],'baseGraph':n['baseGraph'],'readyForIntegratedLink':False,'productActivation':False,'releaseQualified':False,'physicalIPhone':False}
(out/'GRAPH.json').write_bytes(C(g));(out/'PRODUCT-FLAGS.json').write_text(json.dumps(n['candidateFlags'],indent=2)+'\n')
baseassets=json.loads((nextroot/'assets/BASE-ASSET-PINS.json').read_bytes());delta=json.loads((nextroot/'assets/ASSET-PINS.json').read_bytes());assert len(baseassets)==278 and not set(baseassets)&set(delta['files']);assets={**baseassets,**{k:{'bytes':v['bytes'],'sha256':v['sha256']}for k,v in delta['files'].items()}}
(out/'RESOURCE-PINS.json').write_bytes(C({'schema':'highway-native-next-qualification-resource-pins-v1','sourceGraph':n['candidateGraph'],'files':assets,'qualificationOnly':True}));assert len(assets)==281
# The prior release review is deliberately not reused as a new gate.
(out/'REVIEWED-ACTIVATION.json').unlink();ui=out/'ui-witness';frozen=json.loads((ui/'FROZEN.json').read_bytes());assert all(H((ui/name).read_bytes())==sha for name,sha in frozen['sourceFiles'].items());print('NEXT_QUALIFICATION_PRIVATE_OVERLAY_PASS',n['candidateGraph'],len(m['files']),len(assets),'actualApple=false productActivation=false')
