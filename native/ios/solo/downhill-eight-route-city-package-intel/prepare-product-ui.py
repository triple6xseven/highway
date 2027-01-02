#!/usr/bin/env python3
"""Exact private Build70 Intel UIKit plan: inherited real Build67/Orchard controls and actual new route6/7 Stage and practice boards. No predecessor Build69 package assumed."""
from pathlib import Path
import hashlib,json,re,shutil,sys
here=Path(__file__).resolve().parent
graph,plan,link,tapes,orchard,ember,aurora,dualPB,cityOwner=map(Path,sys.argv[1:]);H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
p=json.loads((here/'GRAPH.json').read_bytes());r={f.name:H(f.read_bytes()) for f in graph.glob('*.swift')};assert len(r)==474 and H(C(r))==p['candidate']
base='f8bd60cfd278e01bafab290b86bb1de2aacf0fbffa8a87dbfd783aa884d87df9'
g=json.loads((plan/'GRAPH.json').read_bytes());assert g['sourceCount']==452 and g['productGraph']==base;g['sourceCount']=474;g['productGraph']=p['candidate'];(plan/'GRAPH.json').write_bytes(C(g))
flags=json.loads((plan/'PRODUCT-FLAGS.json').read_bytes());new=json.loads((here/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==75 and new==flags+['HIGHWAY_NATIVE_ATTACK_GHOST','HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION','HIGHWAY_NATIVE_ORCHARD_ROUTE','HIGHWAY_NATIVE_ORCHARD_PERIODIC_RENDER','HIGHWAY_NATIVE_EMBER_ROUTE','HIGHWAY_NATIVE_EMBER_PERIODIC_RENDER','HIGHWAY_NATIVE_AURORA_ROUTE','HIGHWAY_NATIVE_AURORA_PERIODIC_RENDER','HIGHWAY_CITY_CLOSE_CHASE_SOURCE'];(plan/'PRODUCT-FLAGS.json').write_bytes(C(new))
res=json.loads((plan/'RESOURCE-PINS.json').read_bytes());assert res['sourceGraph']==base and len(res['files'])==288;res['sourceGraph']=p['candidate']
for n,h in [('OrchardFullScenery.json','d6ab3c4ef5760a0e782e9b5f1aac8806b006fb1bc05e3bde1211440bb3ec48d1'),('OrchardFullScenery.bin','006b870d46a645011da0a9686ccf49342bf9007a06c8c1e9d9524961a7b41fde'),('OrchardSourceAppearance.json','078547f76cd3d1c4b81a9516e81f3853e95baf64cdb805cadc5b086480be50b7')]:
 raw=(orchard/'scene'/n).read_bytes();assert H(raw)==h and n not in res['files'];res['files'][n]={'bytes':len(raw),'sha256':h};(plan/'assets'/n).write_bytes(raw)
assert len(res['files'])==291
for root,items in [(ember,[('EmberFullScenery.json','a2efde3efbe3c72e76290d3de09f03b86192736657c0f817e5ff75ab4485c780'),('EmberFullScenery.bin','8116b515a0568eb08406529738fa391a4a5a26aa9a7e811cdeceff407f52fec2'),('EmberSourceAppearance.json','7a45b556968c41cfb65b3186fb39c8c5eb8cc8d363a7ebd8b38faf91662522c2')]),(aurora,[('AuroraFullScenery.json','539ecae3037ae5669cf2890638a836055c279e930a3a99b696c25d91ddd3395c'),('AuroraFullScenery.bin','9ba01e9fed6cd0165b92062644f916cbe2d5c7ba03ad5139762d17b3e52afe34'),('AuroraSourceAppearance.json','796711fbd5ec1a4a45f0133f0e6a5190d42dc09335889c6c7546c38a04e07f40')])]:
 for n,h in items:
  raw=(root/'scene'/n).read_bytes();assert H(raw)==h and n not in res['files'];res['files'][n]={'bytes':len(raw),'sha256':h};(plan/'assets'/n).write_bytes(raw)
assert len(res['files'])==297;(plan/'RESOURCE-PINS.json').write_bytes(C(res))
actual=json.loads((link/'LINK-RECEIPT.json').read_bytes());assert actual['sourceGraph']==p['candidate'] and actual['actualAppleLink'] and actual['sourceCount']==474 and actual['flags']==new
w=plan/'ui-witness';shutil.copyfile(here.parent/'downhill-attack-ghost-product/GhostStageUIKitChecks.swift',w/'GhostStageUIKitChecks.swift');shutil.copyfile(here/'OrchardStageUIKitChecks.swift',w/'OrchardStageUIKitChecks.swift')
for filename in ('EmberStageUIKitChecks.swift','AuroraStageUIKitChecks.swift','DualMenuUIKitChecks.swift','DualPracticePBUIKitChecks.swift'):shutil.copyfile(here/filename,w/filename)
cityFixtures={'CityCloseUIKitChecks.swift':(cityOwner/'city-camera-close-source/CityCloseUIKitChecks.swift','053e580fdf54dbe1ca0846ff37ded3f89395223cda40aa915a12749eb042ef3d'),'CityCameraShortcutUIKitChecks.swift':(cityOwner/'city-camera-hud-shortcut/CityCameraShortcutUIKitChecks.swift','00d22ed9fec64fb65c92c198089cf4cb15ca79b03e0d1967baf570ff31a9d26b')}
for n,(fixture,pin) in cityFixtures.items():assert H(fixture.read_bytes())==pin;shutil.copyfile(fixture,w/n)
shutil.copyfile(here/'timed.py',w/'timed.py');shutil.copyfile(here/'swift_identity.py',w/'swift_identity.py')
assert H(dualPB.read_bytes())=='b216d93db0bcf3226f2d3e4b6ed31a0776683dc753e03c424ceedc0c95216e16';shutil.copyfile(dualPB,w/'dual-practice-pb.json')
priorTapes=[('route0-attack-drift.attack.json','d694db0a4f3479f5b0376f58355afb5e65980105cb809bf5a4fee56ffdbcab6f'),('route0-attack-clean.attack.json','a96b81a6c3d875be27f29c5adf77805c3200bdf7379950526ded5f7db6f47383')]
orchardTapes=[('route5-attack-drift.attack.json','396e041a38d4dccbc0c902b5f7ac7e73202f7842beca3f9716c2f5dd207a9746'),('route5-attack-clean.attack.json','08d3896625c6f30bea0cbe957eea30a4dccedd957c71641963154ab23c4e9391')]
emberTapes=[('route6-attack-drift.attack.json','02a441f4becdb51b9e7f734bdacfa2cad882a326747c9a58c858a7d7bad2baec'),('route6-attack-clean.attack.json','92f63b9ed867a8b3182b54474669cd8891cfc95b37ba214157c11d5559ea2c6f')]
auroraTapes=[('route7-attack-drift.attack.json','05bb73c68f85b90f4306e003b1db21e69cb92a74c948a3d0a1e41ed34068a043'),('route7-attack-clean.attack.json','a23ca833e456340005b0dbb23c80df5d88d9818a8523751610a58accb48cd8ef')]
for root,items in [(tapes,priorTapes),(orchard/'trials',orchardTapes),(ember/'trials-alternate',emberTapes),(aurora/'trials',auroraTapes)]:
 for name,pin in items:
  raw=(root/name).read_bytes();assert H(raw)==pin;(w/name).write_bytes(raw)
shutil.copyfile(link/'LINK-RECEIPT.json',plan/'link/BUILD70-LINK-RECEIPT.json')
for name in ('default','DownhillGhost','VioletScene','OrchardScene','SaffronScene','EmberScene','AuroraScene'):
 raw=(link/(name+'-simulator.metallib')).read_bytes();assert H(raw)==actual['simulatorLibraries'][name]
 # Keep prior device Saffron link file; run witness checks it before override.
 (plan/'link'/(name+('-simulator.metallib' if name=='SaffronScene' else '.metallib'))).write_bytes(raw)
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b,1)
f=w/'OriginalMenuUIKitChecks.swift';s=f.read_text()
s=exact(s,'import UIKit','import UIKit\nimport Metal')
s=exact(s,'        count += try missingViolet(parent:parent,build:build)','''        count += try missingViolet(parent:parent,build:build)
        let orchard=OrchardRuntimeSceneRenderer.packageResourcesReady()
        try require(orchard,"actual Orchard library and exact resources")
        count += try missingOrchard(parent:parent,build:build)''')
s=exact(s,'violetResourcesReady:violet),eligible=true','violetResourcesReady:violet,orchardResourcesReady:orchard),eligible=true')
s=exact(s,'(violet && route.index==4)),','(violet && route.index==4) || (orchard && route.index==5)),')
s=exact(s,'oldViolet=try b("original.pass.ridge4")','oldViolet=try b("original.pass.ridge4"),oldOrchard=try b("original.pass.ridge5")')
s=exact(s,'oldViolet.sendActions(for:.primaryActionTriggered)','oldViolet.sendActions(for:.primaryActionTriggered);oldOrchard.sendActions(for:.primaryActionTriggered)')
anchor='        effects=[];try require(pub.publish(eligible:true,owner:owner),"real owner republishes again after Violet")\n        menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded()'
# Add actual route5 practice preparation using same owner.
s=exact(s,anchor,anchor+'''
        try tap("original.downhill");try tap("original.pass.ridge5")
        guard effects.count==1,case .prepare(let orchardLease)=effects[0]else{throw Failure.check("actual Orchard preparation")}
        try require(orchardLease.mode == .downhill && choice == .downhill(try NativeSoloPassChoice(index:5,layout:1,direction:1)) && !owner.acceptsInteraction(orchardLease),"actual Orchard exact identity")
        try require(owner.prepared(orchardLease,result:.neverConstructed)==[.showMenu],"Orchard negative prepare returns menu")
        effects=[];try require(pub.publish(eligible:true,owner:owner),"republish after Orchard")
        menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded()''')
s=exact(s,'        try tap("objective.attack")','''        try tap("objective.attack")
        func labels(_ v:UIView)->[String]{var result:[String]=[];if let label=v as? UILabel,let text=label.text{result.append(text)};return result+v.subviews.flatMap{labels($0)}}
        try require(labels(panel).contains(where:{$0.contains("Race your verified local best")}),"actual ghost-enabled menu copy")''')
s=exact(s,'for i in 0..<5{try require((try b("trials.route.\\(i)")).isEnabled','for i in 0..<6{try require((try b("trials.route.\\(i)")).isEnabled')
# Keep old Violet trial, then add all three genuine Orchard offers through actual menu.
anchor='        effects=[];try require(pub.publish(eligible:true,owner:owner),"trial republish")\n        menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded()'
s=exact(s,anchor,anchor+'''
        for objective in NativeSoloObjective.allCases {
            try tap("events");try tap("page.tougeEvents");try tap("trials.route.5");try tap("objective."+objective.rawValue)
            let old=try b("trials.drive");try tap("direction.-1");try require(!(try b("trials.drive")).isEnabled,"Orchard uphill disabled");old.sendActions(for:.primaryActionTriggered);try require(effects.isEmpty && owner.heldLease==nil,"stale Orchard trial blocked")
            try tap("direction.1");try tap("trials.drive")
            guard effects.count==1,case .prepare(let lease)=effects[0]else{throw Failure.check("actual Orchard trial preparation")}
            try require(choice == .mountainTrials(try NativeSoloPassChoice(index:5,layout:1,direction:1),objective) && lease.mode == .downhill,"actual Orchard trial objective")
            try require(owner.prepared(lease,result:.neverConstructed)==[.showMenu],"Orchard trial negative prepare")
            effects=[];try require(pub.publish(eligible:true,owner:owner),"Orchard trial republish");menu.refreshOwner(resetToHome:true);panel.layoutIfNeeded()
        }''')
# Reuse exact original missing-resource view checks with previous all routes maintained.
i=s.index('    private static func missingViolet(');j=s.index('    #endif',i);old=s[i:j];missing=old.replace('missingViolet','missingOrchard').replace('missing-violet','missing-orchard').replace('Missing Violet library','Missing Orchard library')
missing=missing.replace('"VioletSourceAppearance.json"]','"VioletSourceAppearance.json","VioletScene.metallib","OrchardFullScenery.json","OrchardFullScenery.bin","OrchardSourceAppearance.json"]')
missing=missing.replace('try require(saffron && foxfire && pearl && !violet,"actual Violet omission only")','''let orchard=OrchardRuntimeSceneRenderer.packageResourcesReady(bundle:missing)
        try require(saffron && foxfire && pearl && violet && !orchard,"actual Orchard omission only")''').replace('violetResourcesReady:violet),effects','violetResourcesReady:violet,orchardResourcesReady:orchard),effects')
missing=missing.replace('violetChoice=try b("original.pass.ridge4")','violetChoice=try b("original.pass.ridge4"),orchardChoice=try b("original.pass.ridge5")').replace('pearlChoice.isEnabled && !violetChoice.isEnabled,"actual Violet card','pearlChoice.isEnabled && violetChoice.isEnabled && !orchardChoice.isEnabled,"actual Orchard card').replace('violetChoice.sendActions','orchardChoice.sendActions')
# Check all three Trials not admitted by true missing-resource publication before actual view.
# Distinct private test bundles avoid stale resource URL caches. One
# valid foreign actual simulator shader and a tampered authentic binary.
missing=missing.replace('        let owner=NativeModeSwitchOwner()','''        guard let authentic=Bundle.main.resourceURL,let device=MTLCreateSystemDefaultDevice()else{throw Failure.check("actual negative bundle device")}
        for variant in ["foreign-library","damaged-scene"] {
            let v=FileManager.default.temporaryDirectory.appendingPathComponent("hwy-orchard-negative-"+UUID().uuidString+".bundle",isDirectory:true)
            try FileManager.default.copyItem(at:folder,to:v);defer{try? FileManager.default.removeItem(at:v)}
            var identity=info;identity["CFBundleIdentifier"]="io.github.triple6xseven.highway.orchard-negative."+UUID().uuidString.lowercased()
            try PropertyListSerialization.data(fromPropertyList:identity,format:.xml,options:0).write(to:v.appendingPathComponent("Info.plist"))
            let shader=v.appendingPathComponent("OrchardScene.metallib")
            try FileManager.default.copyItem(at:authentic.appendingPathComponent(variant=="foreign-library" ? "VioletScene.metallib":"OrchardScene.metallib"),to:shader)
            let actualLib=try device.makeLibrary(URL:shader)
            try require((actualLib.makeFunction(name:"orchardSkyFragment") != nil)==(variant=="damaged-scene"),"actual wrong valid shader distinguished")
            if variant=="damaged-scene" {let asset=v.appendingPathComponent("OrchardFullScenery.bin");var raw=try Data(contentsOf:asset);raw[raw.count-1] ^= 1;try raw.write(to:asset)}
            guard let negative=Bundle(url:v)else{throw Failure.check("negative actual Orchard bundle")}
            try require(SaffronRuntimeSceneRenderer.packageResourcesReady(bundle:negative) && FoxfireRuntimeSceneRenderer.packageResourcesReady(bundle:negative) && PearlRuntimeSceneRenderer.packageResourcesReady(bundle:negative) && VioletRuntimeSceneRenderer.packageResourcesReady(bundle:negative) && !OrchardRuntimeSceneRenderer.packageResourcesReady(bundle:negative),"only Orchard refused for exact "+variant)
        }
        let owner=NativeModeSwitchOwner()''')
missing=missing.replace('menu.refreshOwner(resetToHome:true);parent.view.layoutIfNeeded();panel.layoutIfNeeded()','''let testPass=try NativeSoloPassChoice(index:5,layout:1,direction:1)
        guard let snapshot=pub.current(eligible:true,owner:owner)else{throw Failure.check("missing Orchard snapshot")}
        for objective in NativeSoloObjective.allCases{try require(snapshot.offers[.mountainTrials(testPass,objective)]==nil,"missing Orchard Trials offer")}
        menu.refreshOwner(resetToHome:true);parent.view.layoutIfNeeded();panel.layoutIfNeeded()''')
s=s[:j]+missing+s[j:];f.write_text(s)
f=w/'UIKitWitnessHost.swift';s=f.read_text()
s=exact(s,'            guard parent.view.subviews.isEmpty,parent.children.isEmpty,let s=window?.windowScene,s===scene,s.activationState == .foregroundActive,UIApplication.shared.applicationState == .active,s.interfaceOrientation.isLandscape','''            guard let stageWindow=window else{throw NSError(domain:"Stage witness window unavailable",code:1)}
            suites["ghostStage"]=try await GhostStageUIKitChecks.run(window:stageWindow,parent:parent)
            suites["dualMenu"]=try DualMenuUIKitChecks.run(parent:parent)
            suites["dualPracticePB"]=try DualPracticePBUIKitChecks.run(parent:parent)
            suites["orchardStage"]=try await OrchardStageUIKitChecks.run(window:stageWindow,parent:parent)
            suites["emberStage"]=try await EmberStageUIKitChecks.run(window:stageWindow,parent:parent)
            suites["auroraStage"]=try await AuroraStageUIKitChecks.run(window:stageWindow,parent:parent)
            guard parent.view.subviews.isEmpty,parent.children.isEmpty,let cityScene=window?.windowScene,cityScene===scene,cityScene.activationState == .foregroundActive,UIApplication.shared.applicationState == .active,cityScene.interfaceOrientation.isLandscape else{throw NSError(domain:"City camera witness before suite not clear/foreground/landscape",code:1)}
            suites["cityClose"]=try CityCloseUIKitChecks.run(in:parent.view)
            guard parent.view.subviews.isEmpty,parent.children.isEmpty,window?.windowScene===cityScene,cityScene.activationState == .foregroundActive,UIApplication.shared.applicationState == .active,cityScene.interfaceOrientation.isLandscape else{throw NSError(domain:"City camera witness after Close not clear/foreground/landscape",code:1)}
            suites["cityCameraShortcut"]=try CityCameraShortcutUIKitChecks.run(in:parent.view)
            guard parent.view.subviews.isEmpty,parent.children.isEmpty,let s=window?.windowScene,s===scene,s.activationState == .foregroundActive,UIApplication.shared.applicationState == .active,s.interfaceOrientation.isLandscape''')
s=exact(s,'"actualStage":false','"actualStage":suites["ghostStage"] != nil && suites["orchardStage"] != nil && suites["emberStage"] != nil && suites["auroraStage"] != nil');f.write_text(s)
f=w/'run-ui-witness.py';s=f.read_text()
s=exact(s,'len(resource_pins["files"])==288','len(resource_pins["files"])==297')
s=exact(s,'suite_names["trialResult"]=10;witness_files.append(here/"TrialResultUIKitChecks.swift")','''suite_names["trialResult"]=10;witness_files.append(here/"TrialResultUIKitChecks.swift")
suite_names["ghostStage"]=18;witness_files.append(here/"GhostStageUIKitChecks.swift")
suite_names["orchardStage"]=18;witness_files.append(here/"OrchardStageUIKitChecks.swift")
suite_names["emberStage"]=18;witness_files.append(here/"EmberStageUIKitChecks.swift")
suite_names["auroraStage"]=18;witness_files.append(here/"AuroraStageUIKitChecks.swift")
suite_names["dualMenu"]=100;witness_files.append(here/"DualMenuUIKitChecks.swift")
suite_names["dualPracticePB"]=73020;witness_files.append(here/"DualPracticePBUIKitChecks.swift")
suite_names["cityClose"]=15;witness_files.append(here/"CityCloseUIKitChecks.swift")
suite_names["cityCameraShortcut"]=16;witness_files.append(here/"CityCameraShortcutUIKitChecks.swift")''')
m=re.search(r'^source_revision="([a-f0-9]{40})"$',s,re.M);assert m;s=exact(s,m.group(0),'source_revision="'+actual['sourceRevision']+'"')
s=exact(s,'app=out/"PrivateUIKitViewWitness.app";app.mkdir()','''app=out/"PrivateUIKitViewWitness.app";app.mkdir()
build70=json.loads((link/"BUILD70-LINK-RECEIPT.json").read_bytes());assert build70["sourceGraph"]==graph_id and build70["sourceRevision"]==source_revision
for name,pin in '''+repr(priorTapes+orchardTapes+emberTapes+auroraTapes)+''':
    raw=(here/name).read_bytes();assert digest(raw)==pin;(app/name).write_bytes(raw)
dualpb=here/"dual-practice-pb.json";assert digest(dualpb.read_bytes())=="b216d93db0bcf3226f2d3e4b6ed31a0776683dc753e03c424ceedc0c95216e16";shutil.copyfile(dualpb,app/dualpb.name)
for name in ("ZxcSlice.json","ZxcMobile.json","ZxcMobile.materials.json","CanyonFullScenery.json","CanyonFullScenery.bin","OrchardFullScenery.json","OrchardFullScenery.bin","OrchardSourceAppearance.json","EmberFullScenery.json","EmberFullScenery.bin","EmberSourceAppearance.json","AuroraFullScenery.json","AuroraFullScenery.bin","AuroraSourceAppearance.json"):
    raw=(resources/name).read_bytes();assert resource_pins["files"][name]=={"bytes":len(raw),"sha256":digest(raw)};(app/name).write_bytes(raw)
for name in ("default","DownhillGhost","OrchardScene","EmberScene","AuroraScene"):
    raw=(link/(name+".metallib")).read_bytes();assert digest(raw)==build70["simulatorLibraries"][name];(app/(name+".metallib")).write_bytes(raw)''')
# Actual simulator Saffron common shader override ONLY after device pin check.
s=exact(s,'    shutil.copyfile(metal,app/metal.name) # real package pin only; never loaded by simulator','''    shutil.copyfile(metal,app/metal.name) # exact device provenance
saffron_sim=(link/"SaffronScene-simulator.metallib").read_bytes();assert digest(saffron_sim)==build70["simulatorLibraries"]["SaffronScene"];(app/"SaffronScene.metallib").write_bytes(saffron_sim)''')
s=exact(s,'"WitnessProductVersion":"0.0.0","WitnessProductBuild":"1"}','"WitnessProductVersion":"0.0.0","WitnessProductBuild":"1","HighwayNativeSourceRevision":source_revision,"HighwaySourceRevision":source_revision}')
s=exact(s,'assert all(result[k] is False for k in ("productAppStarted","actualStage","actualMetalDisplayedFrame","physicalTouch","physicalIPhone"))','assert result["actualStage"] is True and all(result[k] is False for k in ("productAppStarted","actualMetalDisplayedFrame","physicalTouch","physicalIPhone"))')
s=exact(s,'deadline=time.monotonic()+300','deadline=time.monotonic()+1500')
s=exact(s,'"fixtureVersionOnly":True,"releaseQualified":False','"ghostSimulatorLibrarySHA256":build70["simulatorLibraries"]["DownhillGhost"],"stockSimulatorLibrarySHA256":build70["simulatorLibraries"]["default"],"orchardSimulatorLibrarySHA256":build70["simulatorLibraries"]["OrchardScene"],"saffronSimulatorLibrarySHA256":build70["simulatorLibraries"]["SaffronScene"],"emberSimulatorLibrarySHA256":build70["simulatorLibraries"]["EmberScene"],"auroraSimulatorLibrarySHA256":build70["simulatorLibraries"]["AuroraScene"],"dualPracticeSourceSHA256":digest(dualpb.read_bytes()),"cityCameraFixtureSHA256":digest((here/"CityCloseUIKitChecks.swift").read_bytes()),"cityCameraShortcutFixtureSHA256":digest((here/"CityCameraShortcutUIKitChecks.swift").read_bytes()),"cityUIKitComponentOnly":True,"fixtureVersionOnly":True,"releaseQualified":False')
# This lane specifically exercises *native x86_64* CoreSimulator. Keep all UIKit, Stage, foreground, proof and fail-closed requirements. No architecture emulation.
s=exact(s,'assert sys.platform=="darwin" and platform.machine()=="arm64", "this witness requires the standard Apple Silicon macos-26 simulator runner"','assert sys.platform=="darwin" and platform.machine()=="x86_64", "this private lane requires a real Intel CoreSimulator runner"')
s=exact(s,'target="arm64-apple-ios16.0-simulator"','target="x86_64-apple-ios16.0-simulator"')
s=exact(s,'assert binary=="arm64",binary','assert binary=="x86_64",binary')
s=exact(s,'import hashlib,json,math,plistlib,platform,re,shutil,subprocess,sys,time','import hashlib,json,math,os,plistlib,platform,re,shutil,subprocess,sys,time')
s=exact(s,'_,runtime,device=max(options,key=lambda e:e[0]);udid=device["udid"]','_,runtime,device=max(options,key=lambda e:e[0]);udid=device["udid"]\nprobe=json.loads(Path(os.environ["BUILD70_INTEL_PREFLIGHT"]).read_bytes());assert probe["actualSimulatorBoot"] and probe["actualDeviceAndSimulatorMetalCompiler"] and probe["runnerArchitecture"]=="x86_64" and probe["simulatorTarget"]==target and probe["udid"]==udid and probe["runtime"]==runtime and device["state"]=="Booted"')
# Record independently from lipo and real host; verify in package gate, not inferred from runner label.
s=exact(s,'"simulatorTarget":target,"simulatorCompiler":compiler,','"simulatorTarget":target,"simulatorCompiler":compiler,"simulatorBinaryArchitecture":binary,"simulatorRunnerArchitecture":platform.machine(),')
s=exact(s,'    # Prior Intel infrastructure failed before real UIKit execution twice:\n    # system app boot and then simctl inventory. Use native Apple Silicon\n    # simulator and overlap the actual boot with compilation of exact graph.\n    # Never skip boot status or substitute a receipt.','    # Historic Intel simulator startup failures are not passes. This exact\n    # runner must genuinely boot, install and launch and return a real fresh\n    # foreground UIKit + all four Stage results. Never infer from link or skip boot.')
s=exact(s,'str(app/"UIKitWitness")],1800)','str(app/"UIKitWitness")],2400)')
# All suites share exactly one fresh actual simulator compile. Time link and each actual simulator RPC without reporting commands or private data.
s=exact(s,'import hashlib,json,math,os,plistlib,platform,re,shutil,subprocess,sys,time','import hashlib,json,math,os,plistlib,platform,re,shutil,subprocess,sys,time\nfrom timed import run_timed, PhaseTimer\nfrom swift_identity import verify_toolchain')
s=exact(s,'sdk=query(["xcrun","--sdk","iphonesimulator","--show-sdk-path"])\ncompiler=query(["xcrun","--sdk","iphonesimulator","swiftc","--version"])','probePath=Path(os.environ["BUILD70_INTEL_PREFLIGHT"]);probeRaw=probePath.read_bytes();toolProbe=json.loads(probeRaw)\nassert toolProbe["actualSwiftIdentityPreBoot"] and toolProbe["actualSimulatorBoot"] and toolProbe["actualDeviceAndSimulatorMetalCompiler"]\nsdk,swiftDriver,compiler,swiftIdentitySHA=verify_toolchain(toolProbe["swiftToolchainIdentity"],"iphonesimulator")\nassert swiftIdentitySHA==toolProbe["swiftToolchainIdentitySHA256"]==build70["swiftToolchainIdentitySHA256"] and digest(probeRaw)==build70["preflightSHA256"]')
s=exact(s,'    run(["xcrun","--sdk","iphonesimulator","swiftc","-sdk",sdk,"-target",target,','    run_timed("current-simulator-x86_64-full-WMO-link",3600,[swiftDriver,"-sdk",sdk,"-target",target,')
s=exact(s,'"simulatorCompiler":compiler,"simulatorBinaryArchitecture":binary,','"simulatorCompiler":compiler,"swiftToolchainIdentitySHA256":swiftIdentitySHA,"actualSimulatorCompilerFromPreflight":True,"preflightSHA256":digest(probeRaw),"simulatorBinaryArchitecture":binary,')
s=exact(s,'str(app/"UIKitWitness")],2400)','str(app/"UIKitWitness")])')
s=exact(s,'    sim("bootstatus",udid,"-b",timeout=960)','    run_timed("current-simulator-actual-bootstatus",960,["xcrun","simctl","bootstatus",udid,"-b"])')
s=exact(s,'    sim("install",udid,str(app),timeout=120);installed=True','    run_timed("current-simulator-actual-install",120,["xcrun","simctl","install",udid,str(app)]);installed=True')
s=exact(s,'        sim("launch","--terminate-running-process",udid,bundle_id,timeout=180)','        run_timed("current-simulator-actual-launch",180,["xcrun","simctl","launch","--terminate-running-process",udid,bundle_id])')
s=exact(s,'    deadline=time.monotonic()+1500\n    while not result_path.is_file() and time.monotonic()<deadline:time.sleep(1)','    with PhaseTimer("current-simulator-fresh-result",1500) as measure:\n        while not result_path.is_file() and not measure.expired():time.sleep(1);measure.heartbeat()\n        if not result_path.is_file():measure.fail()')
f.write_text(s);print("BUILD70_ACTUAL_CITY_EIGHT_ROUTE_STAGE_UI_PLAN",p['candidate'],474,84,297)
