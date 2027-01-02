#!/usr/bin/env python3
"""Extend exact existing actual UIKit view witness for new practice PB board."""
from pathlib import Path
import hashlib,json,shutil,sys
assert __debug__
here=Path(__file__).resolve().parent;pb,plan,tape=map(lambda p:Path(p).resolve(),sys.argv[1:]);H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
roster={p.name:H(p.read_bytes())for p in pb.glob('*.swift')};assert len(roster)==443 and H(C(roster))=='db5e29d72aa7cc8e5425bb1ef8dbb948c8a20ec50b0751f0cd55e83fffedbb0c'
old=json.loads((plan/'GRAPH.json').read_bytes());assert old['productGraph']=='bd38ff13ace805a932e50d6d9e40ef4b19f4609a8510389577f0d963edebdce4'
old.update(sourceCount=443,productGraph=H(C(roster)));(plan/'GRAPH.json').write_bytes(C(old));flags=json.loads((plan/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==67;flags.append('HIGHWAY_NATIVE_PRACTICE_PB');(plan/'PRODUCT-FLAGS.json').write_bytes(C(flags))
r=json.loads((plan/'RESOURCE-PINS.json').read_bytes());assert len(r['files'])==284;r['sourceGraph']=H(C(roster));(plan/'RESOURCE-PINS.json').write_bytes(C(r));assert H(tape.read_bytes())=='180bb7c07569f3a7ef5801f675f3d22afb1abcfcd626e26b08ca7c7d62830b5d'
w=plan/'ui-witness';shutil.copyfile(here/'PBUIKitChecks.swift',w/'PBUIKitChecks.swift');shutil.copyfile(tape,w/'practice-pb.json')
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
p=w/'UIKitWitnessHost.swift';s=p.read_text();s=exact(s,'            suites["menu"]=try OriginalMenuUIKitChecks.run(parent:parent)','            suites["menu"]=try OriginalMenuUIKitChecks.run(parent:parent)\n            suites["practicePB"]=try PBUIKitChecks.run(parent:parent)');p.write_text(s)
p=w/'run-ui-witness.py';s=p.read_text();s=exact(s,'assert all(p.is_file() for p in witness_files)','suite_names["practicePB"]=21619;witness_files.append(here/"PBUIKitChecks.swift")\nassert all(p.is_file() for p in witness_files)');s=exact(s,'app=out/"PrivateUIKitViewWitness.app";app.mkdir()','app=out/"PrivateUIKitViewWitness.app";app.mkdir()\ntape=here/"practice-pb.json";assert digest(tape.read_bytes())=="180bb7c07569f3a7ef5801f675f3d22afb1abcfcd626e26b08ca7c7d62830b5d";shutil.copyfile(tape,app/tape.name)');p.write_text(s)
print('PRACTICE_PB_ACTUAL_UIKIT_PLAN_PREPARED',H(C(roster)),len(roster),'actualUIKitPending=true')
