#!/usr/bin/env python3
"""Extend actual Build65 UIKit view plan for Violet and the disjoint diagnostic graph."""
from pathlib import Path
import hashlib,json,shutil,sys,subprocess,re
assert __debug__
assert len(sys.argv) in (5,6)
graph,plan,scene,pb=map(lambda p:Path(p).resolve(),sys.argv[1:5]);here=Path(__file__).resolve().parent
fresh=Path(sys.argv[5]).resolve() if len(sys.argv)==6 else None
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
p=json.loads((here/'GRAPH.json').read_bytes());r={f.name:H(f.read_bytes())for f in graph.glob('*.swift')};assert len(r)==451 and H(C(r))==p['candidate']
g=json.loads((plan/'GRAPH.json').read_bytes());assert g['sourceCount']==443 and g['productGraph']==p['base'];g['sourceCount']=451;g['productGraph']=p['candidate'];(plan/'GRAPH.json').write_bytes(C(g))
flags=json.loads((plan/'PRODUCT-FLAGS.json').read_bytes());new=json.loads((here/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==72 and flags==new[:72] and len(new)==74;(plan/'PRODUCT-FLAGS.json').write_bytes(C(new))
res=json.loads((plan/'RESOURCE-PINS.json').read_bytes());assert len(res['files'])==285 and res['sourceGraph']==p['base']
for n,h in [('VioletFullScenery.json','1203cde34f49b7f010f204345f26edf6b6a7f63c765c79f40b96ac435e8865ad'),('VioletFullScenery.bin','d6c5e4475dfc6c5feeb58f0c25daba1cdddd17802f0105634f9c842e5ae3f3a0'),('VioletSourceAppearance.json','fa410af4629c7c348d4628f5c4f519092694a4e4771a80fb13d8874ef88af9cf')]:
 raw=(scene/n).read_bytes();assert H(raw)==h and n not in res['files'] and not (plan/'assets'/n).exists();(plan/'assets'/n).write_bytes(raw);res['files'][n]={'bytes':len(raw),'sha256':h}
res['sourceGraph']=p['candidate'];(plan/'RESOURCE-PINS.json').write_bytes(C(res));assert len(res['files'])==288
w=plan/'ui-witness';oldpb=json.loads((w/'practice-pb.json').read_bytes());newpb=json.loads(pb.read_bytes());assert H(pb.read_bytes())=='d111355fc8b49dc1b2fde0b589417f992e81c7bf368ee65b03c59f1c5696e40c' and len(newpb['cases'])==7 and newpb['cases'][:5]==oldpb['cases'];shutil.copyfile(pb,w/'practice-pb.json')
shutil.copyfile(here/'VioletPBUIKitChecks.swift',w/'VioletPBUIKitChecks.swift')
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
f=w/'OriginalMenuUIKitChecks.swift';s=f.read_text()
needle='        count += try missingPearl(parent:parent,build:build)\n        let owner=NativeModeSwitchOwner()'
s=exact(s,needle,'        count += try missingPearl(parent:parent,build:build)\n        let violet=VioletRuntimeSceneRenderer.packageResourcesReady()\n        try require(violet,"actual simulator-compatible Violet library symbol and exact resources")\n        count += try missingViolet(parent:parent,build:build)\n        let owner=NativeModeSwitchOwner()')
s=exact(s,'pearlResourcesReady:pearl),eligible=true','pearlResourcesReady:pearl,violetResourcesReady:violet),eligible=true')
s=exact(s,'(pearl && route.index==3)),','(pearl && route.index==3) || (violet && route.index==4)),')
s=exact(s,'oldPearl=try b("original.pass.ridge3")','oldPearl=try b("original.pass.ridge3"),oldViolet=try b("original.pass.ridge4")')
s=exact(s,'oldPearl.sendActions(for:.primaryActionTriggered)\n','oldPearl.sendActions(for:.primaryActionTriggered);oldViolet.sendActions(for:.primaryActionTriggered)\n')
s=exact(s,'        try tap("events")','''        try tap("original.downhill");try tap("original.pass.ridge4")
        guard effects.count==1,case .prepare(let violetLease)=effects[0]else{throw Failure.check("no actual Violet preparation effect")}
        try require(violetLease.mode == .downhill && choice == .downhill(try NativeSoloPassChoice(index:4,layout:1,direction:1)) && !owner.acceptsInteraction(violetLease),"actual Violet identity no active result")
        try require(owner.prepared(violetLease,result:.neverConstructed)==[.showMenu],"negative Violet preparation returns Home")
        effects=[];try require(pub.publish(eligible:true,owner:owner),"real owner republishes again after Violet")
        menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded()
        try tap("events")''')
a=s.index('    private static func missingPearl(');b=s.index('\n    #endif',a);m=s[a:b].replace('missingPearl','missingViolet').replace('missing-pearl','missing-violet').replace('Missing Pearl library','Missing Violet library')
m=exact(m,'"PearlFullScenery.json","PearlFullScenery.bin","PearlSourceAppearance.json"]','"PearlFullScenery.json","PearlFullScenery.bin","PearlSourceAppearance.json","PearlScene.metallib",\n                     "VioletFullScenery.json","VioletFullScenery.bin","VioletSourceAppearance.json"]')
m=exact(m,'        try require(saffron && foxfire && !pearl,"actual Pearl omission only")','        let violet=VioletRuntimeSceneRenderer.packageResourcesReady(bundle:missing)\n        try require(saffron && foxfire && pearl && !violet,"actual Violet omission only")')
m=exact(m,'pearlResourcesReady:pearl),effects:','pearlResourcesReady:pearl,violetResourcesReady:violet),effects:')
m=exact(m,'pearlChoice=try b("original.pass.ridge3")','pearlChoice=try b("original.pass.ridge3"),violetChoice=try b("original.pass.ridge4")')
m=exact(m,'steps.isEnabled && !pearlChoice.isEnabled,"actual Pearl card denied on missing source library only"','steps.isEnabled && pearlChoice.isEnabled && !violetChoice.isEnabled,"actual Violet card denied on missing source library only"')
m=exact(m,'pearlChoice.sendActions(for:.primaryActionTriggered)','violetChoice.sendActions(for:.primaryActionTriggered)');s=s[:b]+'\n'+m+s[b:]
# Preserve the old Pearl omission as an independent control: now the other
# four routes include the actual simulator-compatible Violet bundle library.
a=s.index('    private static func missingPearl(');b=s.index('    private static func missingViolet(',a);old=s[a:b]
fixed=exact(old,'"PearlFullScenery.json","PearlFullScenery.bin","PearlSourceAppearance.json"]','"PearlFullScenery.json","PearlFullScenery.bin","PearlSourceAppearance.json",\n                     "VioletFullScenery.json","VioletFullScenery.bin","VioletSourceAppearance.json","VioletScene.metallib"]')
fixed=exact(fixed,'        try require(saffron && foxfire && !pearl,"actual Pearl omission only")','        let violet=VioletRuntimeSceneRenderer.packageResourcesReady(bundle:missing)\n        try require(saffron && foxfire && !pearl && violet,"actual Pearl omission only")')
fixed=exact(fixed,'pearlResourcesReady:pearl),effects:','pearlResourcesReady:pearl,violetResourcesReady:violet),effects:')
fixed=exact(fixed,'pearlChoice=try b("original.pass.ridge3")','pearlChoice=try b("original.pass.ridge3"),violetChoice=try b("original.pass.ridge4")')
fixed=exact(fixed,'steps.isEnabled && !pearlChoice.isEnabled,','steps.isEnabled && !pearlChoice.isEnabled && violetChoice.isEnabled,')
s=s[:a]+fixed+s[b:];f.write_text(s)
f=w/'UIKitWitnessHost.swift';s=f.read_text();s=exact(s,'            suites["practicePB"]=try PBUIKitChecks.run(parent:parent)','            suites["practicePB"]=try PBUIKitChecks.run(parent:parent)\n            suites["practicePBViolet"]=try VioletPBUIKitChecks.run(parent:parent)');f.write_text(s)
f=w/'run-ui-witness.py';s=f.read_text()
if fresh is not None:
 receipt=json.loads(fresh.read_bytes());rev=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip();assert receipt['sourceGraph']==p['candidate'] and receipt['sourceRevision']==rev and receipt['actualAppleLink']
 match=re.search(r'^source_revision="([a-f0-9]{40})"$',s,re.M);assert match and match.group(1)==rev
 s=exact(s,'source_revision="'+match.group(1)+'"','source_revision="'+rev+'"')

s=exact(s,'len(resource_pins["files"])==285','len(resource_pins["files"])==288')
s=exact(s,'suite_names["practicePB"]=21619;witness_files.append(here/"PBUIKitChecks.swift")','suite_names["practicePB"]=21619;witness_files.append(here/"PBUIKitChecks.swift")\nsuite_names["practicePBViolet"]=25000;witness_files.append(here/"VioletPBUIKitChecks.swift")')
s=exact(s,'180bb7c07569f3a7ef5801f675f3d22afb1abcfcd626e26b08ca7c7d62830b5d','d111355fc8b49dc1b2fde0b589417f992e81c7bf368ee65b03c59f1c5696e40c')
s=exact(s,'"PearlSourceAppearance.json"):', '"PearlSourceAppearance.json","VioletFullScenery.json","VioletFullScenery.bin","VioletSourceAppearance.json"):')
s=exact(s,'pearl=link/"PearlScene.metallib";assert pearl.read_bytes()[:4]==b"MTLB";shutil.copyfile(pearl,app/pearl.name)','''pearl=link/"PearlScene.metallib";assert pearl.read_bytes()[:4]==b"MTLB";shutil.copyfile(pearl,app/pearl.name)
# Unlike older magic-only choices, Violet really loads its fragment symbol.
# Compile the same pinned source for the simulator separately; driver-specific
# simulator bytes are not substituted into the actual iPhoneOS package.
violet=link/"VioletScene.metallib";assert violet.read_bytes()[:4]==b"MTLB"
shutil.copyfile(violet,app/violet.name)
''')
s=exact(s,'"pearlShaderSHA256":digest(pearl.read_bytes()),"fixtureVersionOnly"','"pearlShaderSHA256":digest(pearl.read_bytes()),"violetSimulatorLibrarySHA256":digest(violet.read_bytes()),"fixtureVersionOnly"')
f.write_text(s)
print('VIOLET_COMBINED_UI_PLAN_PASS',p['candidate'],451,288,74)
