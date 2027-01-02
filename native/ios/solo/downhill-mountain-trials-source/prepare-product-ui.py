#!/usr/bin/env python3
"""Extend exact Build66 UIKit plan for current actual trial menu and result."""
from pathlib import Path
import hashlib,json,shutil,re,sys
here=Path(__file__).resolve().parent; graph,plan=map(Path,sys.argv[1:3]);link=Path(sys.argv[3]) if len(sys.argv)==4 else None
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
p=json.loads((here/'GRAPH.json').read_bytes());r={f.name:H(f.read_bytes())for f in graph.glob('*.swift')};assert len(r)==452 and H(C(r))==p['candidate']
g=json.loads((plan/'GRAPH.json').read_bytes());assert g['sourceCount']==451 and g['productGraph']==p['base'];g['sourceCount']=452;g['productGraph']=p['candidate'];(plan/'GRAPH.json').write_bytes(C(g))
flags=json.loads((plan/'PRODUCT-FLAGS.json').read_bytes());new=json.loads((here/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==74 and new==flags+['HIGHWAY_NATIVE_MOUNTAIN_TRIALS'];(plan/'PRODUCT-FLAGS.json').write_bytes(C(new))
res=json.loads((plan/'RESOURCE-PINS.json').read_bytes());assert res['sourceGraph']==p['base'] and len(res['files'])==288;res['sourceGraph']=p['candidate'];(plan/'RESOURCE-PINS.json').write_bytes(C(res))
w=plan/'ui-witness';shutil.copyfile(here/'TrialResultUIKitChecks.swift',w/'TrialResultUIKitChecks.swift')
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b,1)
f=w/'OriginalMenuUIKitChecks.swift';s=f.read_text()
s=exact(s,'        try tap("back")\n        try tap("original.city")','''        try tap("page.tougeEvents")
        try tap("objective.attack")
        for i in 0..<5{try require((try b("trials.route.\\(i)")).isEnabled,"actual selectable trial route")}
        try tap("trials.route.4");let staleAttack=try b("trials.drive")
        try tap("direction.-1");try require(!(try b("trials.drive")).isEnabled,"no uphill trial alias")
        staleAttack.sendActions(for:.primaryActionTriggered);try require(effects.isEmpty && owner.heldLease==nil,"old exact route action revoked")
        try tap("direction.1");try tap("trials.drive")
        guard effects.count==1,case .prepare(let attackLease)=effects[0]else{throw Failure.check("actual trial preparation")}
        try require(attackLease.mode == .downhill && choice == .mountainTrials(try NativeSoloPassChoice(index:4,layout:1,direction:1),.attack) && !owner.acceptsInteraction(attackLease),"actual Violet Time Attack owner")
        try require(owner.prepared(attackLease,result:.neverConstructed)==[.showMenu],"trial negative prepare")
        effects=[];try require(pub.publish(eligible:true,owner:owner),"trial republish")
        menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded()
        try tap("events");try tap("page.tougeEvents");try tap("trials.route.0");try tap("objective.slide");try tap("trials.drive")
        guard effects.count==1,case .prepare(let slideLease)=effects[0]else{throw Failure.check("actual drift trial preparation")}
        try require(slideLease.mode == .downhill && choice == .mountainTrials(try NativeSoloPassChoice(index:0,layout:1,direction:1),.slide),"actual Canyon Drift Challenge identity")
        try require(owner.prepared(slideLease,result:.neverConstructed)==[.showMenu],"slide negative prepare")
        effects=[];try require(pub.publish(eligible:true,owner:owner),"slide republish")
        menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded()
        try tap("original.city")''');f.write_text(s)
f=w/'UIKitWitnessHost.swift';s=f.read_text();s=exact(s,'            suites["practicePBViolet"]=try VioletPBUIKitChecks.run(parent:parent)','            suites["practicePBViolet"]=try VioletPBUIKitChecks.run(parent:parent)\n            suites["trialResult"]=try TrialResultUIKitChecks.run(parent:parent)');f.write_text(s)
f=w/'run-ui-witness.py';s=f.read_text();s=exact(s,'suite_names["practicePBViolet"]=25000;witness_files.append(here/"VioletPBUIKitChecks.swift")','suite_names["practicePBViolet"]=25000;witness_files.append(here/"VioletPBUIKitChecks.swift")\nsuite_names["trialResult"]=10;witness_files.append(here/"TrialResultUIKitChecks.swift")')
if link:
 actual=json.loads(link.read_bytes());assert actual['sourceGraph']==p['candidate'] and actual['actualAppleLink'] and actual['sourceCount']==452 and actual['flags']==new
 m=re.search(r'^source_revision="([a-f0-9]{40})"$',s,re.M);assert m;s=exact(s,m.group(0),'source_revision="'+actual['sourceRevision']+'"')
f.write_text(s);print('MOUNTAIN_TRIALS_UI_PLAN',p['candidate'],452,75,288)
