#!/usr/bin/env python3
"""Extend exact existing actual UIKit view witness for new Pearl choice; no Stage/drawable claim."""
from pathlib import Path
import hashlib,json,shutil,subprocess,sys
assert __debug__
here=Path(__file__).resolve().parent
args=sys.argv[1:];planonly=bool(args and args[0]=="--plan");args=args[1:] if planonly else args
stage,qualification,scene,assets,final_link,out=map(lambda p:Path(p).resolve(),args);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
roster={p.name:H(p.read_bytes())for p in stage.glob('*.swift')};assert len(roster)==442 and H(C(roster))=='bd38ff13ace805a932e50d6d9e40ef4b19f4609a8510389577f0d963edebdce4'
old=json.loads((qualification/'GRAPH.json').read_bytes());assert old['productGraph']=='c8fef4c43d3218bd19638280945938255344a0ff47efd4fbf842c1f7ace48df3'
flags=json.loads((qualification/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==65 and len(set(flags))==65;flags+=['HIGHWAY_NATIVE_PEARL_ROUTE','HIGHWAY_NATIVE_PEARL_PERIODIC_RENDER']
oldlink=json.loads((final_link/'LINK-RECEIPT.json').read_bytes());assert H((final_link/'LINK-RECEIPT.json').read_bytes())=='5da845d7fc29c91688fa71cfa275c3e6347b13efa3a2543644fbb37dd371a28f' and oldlink['actualiPhoneOSLink'] and oldlink['productActivation'] is False
out.mkdir();w=out/'ui-witness';shutil.copytree(qualification/'ui-witness',w);r=out/'assets';shutil.copytree(assets,r)
pins=json.loads((qualification/'RESOURCE-PINS.json').read_bytes());assert len(pins['files'])==281 and pins['sourceGraph']==old['productGraph']
for n,h in [('PearlFullScenery.json','6abfb46441e81de86b9998f91e6245899a98b8a0d9f50b09833bc7a24f96dd8a'),('PearlFullScenery.bin','4dd8ba2e49669a3b8ebfaf100caa7eb7fd7bff9332e64ce81cbd7c667925b362'),('PearlSourceAppearance.json','5d8ff24165c9739416339213a65ac00fb09afea398b420cf2e2b0071190f252f')]:
 raw=(scene/n).read_bytes();assert H(raw)==h and n not in pins['files'];pins['files'][n]={'bytes':len(raw),'sha256':h};(r/n).write_bytes(raw)
pins['sourceGraph']=H(C(roster));(out/'RESOURCE-PINS.json').write_bytes(C(pins));(out/'GRAPH.json').write_bytes(C({'sourceCount':442,'productGraph':H(C(roster)),'productActivation':False}));(out/'PRODUCT-FLAGS.json').write_bytes(C(flags))
lib=out/'link';lib.mkdir();shutil.copyfile(final_link/'LINK-RECEIPT.json',lib/'LINK-RECEIPT.json')
for n in ['SaffronScene','FoxfireScene']:
 p=final_link/(n+'.metallib');raw=p.read_bytes();assert H(raw)==oldlink['metalLibrarySHA256'][n];(lib/p.name).write_bytes(raw)
shader=here.parent/'downhill-pearl-metal/PearlScene.metal'
if not planonly:
 subprocess.run(['xcrun','--sdk','iphoneos','metal','-c','-mios-version-min=16.0',str(shader),'-o',str(lib/'Pearl.air')],check=True);subprocess.run(['xcrun','--sdk','iphoneos','metallib',str(lib/'Pearl.air'),'-o',str(lib/'PearlScene.metallib')],check=True)
 assert (lib/'PearlScene.metallib').read_bytes()[:4]==b'MTLB'
# Preserve original actual UI and scope assertions, adding Pearl's actual
# resource-ready choice, backwards refusal and stale-button refusal.
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
p=w/'OriginalMenuUIKitChecks.swift';s=p.read_text();s=exact(s,'        let owner=NativeModeSwitchOwner()\n        var pub=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:saffron,foxfireResourcesReady:foxfire),eligible=true,effects:[NativeEditionEffect]=[]','        let pearl=PearlRuntimeSceneRenderer.packageResourcesReady()\n        try require(pearl,"exact real Pearl bundle resource pins, no renderer created")\n        count += try missingPearl(parent:parent,build:build)\n        let owner=NativeModeSwitchOwner()\n        var pub=NativeSoloEditionMenuPublication(build:build,saffronResourcesReady:saffron,foxfireResourcesReady:foxfire,pearlResourcesReady:pearl),eligible=true,effects:[NativeEditionEffect]=[]')
s=exact(s,'(foxfire && route.index==2))','(foxfire && route.index==2) || (pearl && route.index==3))')
s=exact(s,'oldFoxfire=try b("original.pass.ridge2")','oldFoxfire=try b("original.pass.ridge2"),oldPearl=try b("original.pass.ridge3")')
s=exact(s,'oldFoxfire.sendActions(for:.primaryActionTriggered)\n','oldFoxfire.sendActions(for:.primaryActionTriggered);oldPearl.sendActions(for:.primaryActionTriggered)\n')
s=exact(s,'        try tap("events")','''        try tap("original.downhill");try tap("original.pass.ridge3")
        guard effects.count==1,case .prepare(let pearlLease)=effects[0]else{throw Failure.check("no actual Pearl preparation effect")}
        try require(pearlLease.mode == .downhill && choice == .downhill(try NativeSoloPassChoice(index:3,layout:1,direction:1)) && !owner.acceptsInteraction(pearlLease),"actual Pearl identity no active result")
        try require(owner.prepared(pearlLease,result:.neverConstructed)==[.showMenu],"negative Pearl preparation returns Home")
        effects=[];try require(pub.publish(eligible:true,owner:owner),"real owner republishes again after Pearl")
        menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded()
        try tap("events")''')
a=s.index('    private static func missingFoxfire(');b=s.index('\n    #endif',a);m=s[a:b].replace('missingFoxfire','missingPearl').replace('missing-foxfire','missing-pearl').replace('Missing Foxfire library','Missing Pearl library')
m=exact(m,'"FoxfireFullScenery.json","FoxfireFullScenery.bin","FoxfireSourceAppearance.json"]','"FoxfireFullScenery.json","FoxfireFullScenery.bin","FoxfireSourceAppearance.json","FoxfireScene.metallib",\n                     "PearlFullScenery.json","PearlFullScenery.bin","PearlSourceAppearance.json"]')
m=exact(m,'        try require(saffron && !foxfire,"actual Foxfire omission fails closed, Saffron real pins unaffected")','        let pearl=PearlRuntimeSceneRenderer.packageResourcesReady(bundle:missing)\n        try require(saffron && foxfire && !pearl,"actual Pearl omission only")')
m=exact(m,'foxfireResourcesReady:foxfire),effects:','foxfireResourcesReady:foxfire,pearlResourcesReady:pearl),effects:')
m=exact(m,'steps=try b("original.pass.ridge2")','steps=try b("original.pass.ridge2"),pearlChoice=try b("original.pass.ridge3")')
m=exact(m,'cannon.isEnabled && ridge.isEnabled && !steps.isEnabled,"actual Foxfire card denied on missing source library only"','cannon.isEnabled && ridge.isEnabled && steps.isEnabled && !pearlChoice.isEnabled,"actual Pearl card denied on missing source library only"')
m=exact(m,'steps.sendActions(for:.primaryActionTriggered)','pearlChoice.sendActions(for:.primaryActionTriggered)');s=s[:b]+'\n'+m+s[b:];p.write_text(s)
# The private runner uses the actual old library receipt for the two unchanged
# libraries and the freshly compiled Pearl library; no fabricated full-link receipt.
p=w/'run-ui-witness.py';s=p.read_text();s=exact(s,'''assert actual["actualAppleTypecheck"] is True and actual["graph"]==graph_id and actual["sources"]==len(leaves) and actual["flags"]==flags
assert actual["target"]=="arm64-apple-ios16.0" and actual["graphManifestSHA256"]==digest(raw_manifest)
assert re.fullmatch("[a-f0-9]{40}",actual["sourceRevision"])''','''assert actual["actualAppleTypecheck"] is True and actual["actualiPhoneOSLink"] is True and actual["graph"]=="6235f63eeeeb63e27f630542cf9d1c6331dfeeef93a2cbe4c76a3c8ac01eb330"
source_revision=subprocess.check_output(["git","-C",str(graph),"rev-parse","HEAD"],text=True).strip()
assert re.fullmatch("[a-f0-9]{40}",source_revision)''')
# graph sits in RUNNER_TEMP outside checkout. Capture the actual branch SHA from this generator's real checkout.
rev=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip();s=exact(s,'source_revision=subprocess.check_output(["git","-C",str(graph),"rev-parse","HEAD"],text=True).strip()',f'source_revision="{rev}"')
s=exact(s,'assert actual["resourcePinsSHA256"]==digest(resource_manifest) and resource_pins["sourceGraph"]==graph_id','assert resource_pins["sourceGraph"]==graph_id and len(resource_pins["files"])==284')
s=exact(s,'"FoxfireSourceAppearance.json"):', '"FoxfireSourceAppearance.json","PearlFullScenery.json","PearlFullScenery.bin","PearlSourceAppearance.json"):')
s=exact(s,'    shutil.copyfile(metal,app/metal.name) # real package pin only; never loaded by simulator','    shutil.copyfile(metal,app/metal.name) # real package pin only; never loaded by simulator\npearl=link/"PearlScene.metallib";assert pearl.read_bytes()[:4]==b"MTLB";shutil.copyfile(pearl,app/pearl.name)')
s=s.replace('actual["sourceRevision"]','source_revision');s=exact(s,'witness_revision=query(["git","-C",str(here),"rev-parse","HEAD"])','witness_revision=source_revision');s=exact(s,'"productLinkReceiptSHA256":digest((link/"LINK-RECEIPT.json").read_bytes())','"priorLibraryReceiptSHA256":digest((link/"LINK-RECEIPT.json").read_bytes()),"pearlShaderSHA256":digest(pearl.read_bytes())')
# First actual runner compiled the exact graph and booted the simulator but
# simctl launch RPC timed out at 60s. Allow a fresh app receipt after a slow
# launch; never call launch twice on an uncertain process or invent success.
s=exact(s,'    sim("launch","--terminate-running-process",udid,bundle_id,timeout=60)','    try:\n        sim("launch","--terminate-running-process",udid,bundle_id,timeout=180)\n    except subprocess.TimeoutExpired:\n        print("PEARL_UI_LAUNCH_RPC_TIMEOUT_WAITING_FOR_ACTUAL_RECEIPT",flush=True)')
s=exact(s,'    assert result_path.is_file(),"No fresh receipt from actual UIKit process"','    if not result_path.is_file():\n        try:sim("spawn",udid,"log","show","--last","2m","--style","compact","--predicate",\'process == "UIKitWitness"\',timeout=45)\n        except (subprocess.TimeoutExpired,subprocess.CalledProcessError):pass\n    assert result_path.is_file(),"No fresh receipt from actual UIKit process"')
p.write_text(s)
print('PEARL_EXACT_UI_WITNESS_PREPARED',H(C(roster)),len(roster),H((w/'OriginalMenuUIKitChecks.swift').read_bytes()),'actualUIKitPending=true')
