#!/usr/bin/env python3
"""Private actual Mac product scene witness, no app distribution/IPA/physical device."""
from pathlib import Path
import hashlib,json,os,platform,plistlib,shutil,subprocess,sys
assert __debug__
here=Path(__file__).resolve().parent;prior=here.parent/'original-gameplay-downhill-apple'
stage,qualification,assets,pearl_scene,scene,orchard_scene,ember_scene,aurora_scene,tapes,orchard_tapes,groups,ember_tapes,aurora_tapes,dual,proof_input,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
roster={p.name:H(p.read_bytes())for p in stage.glob('*.swift')};assert len(roster)==len(list(stage.iterdir()))==474 and H(C(roster))=='e67e4b191d2678fa8534adbc0f4252d1bc8be2a9b6a0fb8fd0dfb34ee5054d78'
old=json.loads((qualification/'GRAPH.json').read_bytes());assert old['productGraph']=='c8fef4c43d3218bd19638280945938255344a0ff47efd4fbf842c1f7ace48df3'
flags=json.loads((qualification/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==65 and len(set(flags))==65
flags=json.loads((here/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==len(set(flags))==83
names=list(json.loads((prior/'ROSTER-pins.json').read_text())['mac'])+['PearlPassRoute.swift','PearlRailContact.swift','PearlRouteData.generated.swift','GroundedPearlRide.swift','PearlRuntimePackets.swift','PearlRenderDomain.swift','PearlRuntimeSceneRenderer.swift','NativeOriginalDrivingCamera.swift','VioletPassRoute.swift','VioletRailContact.swift','VioletRouteData.generated.swift','GroundedVioletRide.swift','VioletRuntimePackets.swift','VioletRenderDomain.swift','VioletRuntimeSceneRenderer.swift','NativeDownhillTrialRun.swift','GhostVisibility.swift','NativeSoloTougeChallenge.swift','NativeSoloRecordContract.swift','NativeSoloRecordCatalog.generated.swift','SoloDrift.swift','GroundedOrchardRide.swift','OrchardPassRoute.swift','OrchardRailContact.swift','OrchardRouteData.generated.swift','OrchardRuntimePackets.swift','OrchardRenderDomain.swift','OrchardRuntimeSceneRenderer.swift']+[n+'.swift' for name in ('Ember','Aurora') for n in (name+'PassRoute',name+'RailContact',name+'RouteData.generated','Grounded'+name+'Ride',name+'RuntimePackets',name+'RenderDomain',name+'RuntimeSceneRenderer')];assert len(names)==len(set(names))==110 and all(n in roster for n in names)
leaf=[stage/n for n in names]
assert platform.system()=='Darwin' and platform.machine()=='x86_64'
out.mkdir();generated=out/'GeneratedProductEncoding.swift'
subprocess.run([sys.executable,str(here/'extract-renderer.py'),str(stage/'NativeRenderer.swift'),str(generated)],check=True)
assert H(generated.read_bytes())=='b6b93385a209464d0818a198dbce707a0b5b9e154cc169a7587db1655616cd49'
priorEvidence=json.loads(proof_input.read_bytes());assert priorEvidence['candidate']==H(C(roster)) and priorEvidence['historicalPriorGpuScope']=='0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207' and priorEvidence['newPairSourceSHA256']=='f020bf79c2dcab4908a882caf4c9bca3320e5b04a8b8755cb6cf3859efa47bfc' and not priorEvidence['actualCurrentProductGPU']
app=out/'GhostAcceptance.app'/'Contents';resources=app/'Resources';binaries=app/'MacOS';resources.mkdir(parents=True);binaries.mkdir();exe=binaries/'GhostAcceptance'
rev=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip()
(app/'Info.plist').write_bytes(plistlib.dumps({'CFBundlePackageType':'APPL','CFBundleExecutable':exe.name,'CFBundleIdentifier':'test.highway.native.ghost.stock.offscreen','CFBundleVersion':'70','CFBundleShortVersionString':'0.1.39','HighwaySourceRevision':rev,'HighwayNativeSourceRevision':rev}))
asset_pins=json.loads((prior/'RESOURCE-pins.json').read_text());assert len(asset_pins)==14
for n,h in asset_pins.items():raw=(assets/n).read_bytes();assert H(raw)==h;(resources/n).write_bytes(raw)
for n,h in [('PearlFullScenery.json','6abfb46441e81de86b9998f91e6245899a98b8a0d9f50b09833bc7a24f96dd8a'),('PearlFullScenery.bin','4dd8ba2e49669a3b8ebfaf100caa7eb7fd7bff9332e64ce81cbd7c667925b362'),('PearlSourceAppearance.json','5d8ff24165c9739416339213a65ac00fb09afea398b420cf2e2b0071190f252f')]:
 raw=(pearl_scene/n).read_bytes();assert H(raw)==h and n not in asset_pins;(resources/n).write_bytes(raw);asset_pins[n]=h
for n,h in [('VioletFullScenery.json','1203cde34f49b7f010f204345f26edf6b6a7f63c765c79f40b96ac435e8865ad'),('VioletFullScenery.bin','d6c5e4475dfc6c5feeb58f0c25daba1cdddd17802f0105634f9c842e5ae3f3a0'),('VioletSourceAppearance.json','fa410af4629c7c348d4628f5c4f519092694a4e4771a80fb13d8874ef88af9cf')]:
 raw=(scene/n).read_bytes();assert H(raw)==h and n not in asset_pins;(resources/n).write_bytes(raw);asset_pins[n]=h
for n,h in [('OrchardFullScenery.json','d6ab3c4ef5760a0e782e9b5f1aac8806b006fb1bc05e3bde1211440bb3ec48d1'),('OrchardFullScenery.bin','006b870d46a645011da0a9686ccf49342bf9007a06c8c1e9d9524961a7b41fde'),('OrchardSourceAppearance.json','078547f76cd3d1c4b81a9516e81f3853e95baf64cdb805cadc5b086480be50b7')]:
 raw=(orchard_scene/n).read_bytes();assert H(raw)==h and n not in asset_pins;(resources/n).write_bytes(raw);asset_pins[n]=h
for folder,entries in [(ember_scene,[('EmberFullScenery.json','a2efde3efbe3c72e76290d3de09f03b86192736657c0f817e5ff75ab4485c780'),('EmberFullScenery.bin','8116b515a0568eb08406529738fa391a4a5a26aa9a7e811cdeceff407f52fec2'),('EmberSourceAppearance.json','7a45b556968c41cfb65b3186fb39c8c5eb8cc8d363a7ebd8b38faf91662522c2')]),(aurora_scene,[('AuroraFullScenery.json','539ecae3037ae5669cf2890638a836055c279e930a3a99b696c25d91ddd3395c'),('AuroraFullScenery.bin','9ba01e9fed6cd0165b92062644f916cbe2d5c7ba03ad5139762d17b3e52afe34'),('AuroraSourceAppearance.json','796711fbd5ec1a4a45f0133f0e6a5190d42dc09335889c6c7546c38a04e07f40')])]:
 for n,h in entries:
  raw=(folder/n).read_bytes();assert H(raw)==h and n not in asset_pins;(resources/n).write_bytes(raw);asset_pins[n]=h
assert len(asset_pins)==29
default_pins={'NativeShaders.metal':'52de3744dcdf199fb519d5d65a841b478beb748961662de5fcf04519fb787ccf','ZxcMaterialShaders.metal':'067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659','CanyonScenery.metal':'d876131cedb4ac8f4e6c7225fe8f75115f1bbef38c62a90b26f1e00062ca48d4'}
plan={'default':[(prior/'default-metal'/n,h)for n,h in default_pins.items()]}
actual={r['library']:r for r in json.loads((qualification/'METAL-SOURCES.json').read_text())}
for n,h in [('SaffronScene','a425e4992856c5fa58408bf9d8a56057e9ef822c15fefd69b8b40ac3aeb898cd'),('FoxfireScene','f81dee1e988c90d36a2879fa324feed28cc7bf885753c8f0d46917b3a3e29db3')]:
 spec=actual[n];assert spec['sha256']==h and not spec.get('includes') and not spec.get('additionalSources');plan[n]=[(qualification/spec['source'],h)]
pearl=here.parent/'downhill-pearl-metal/PearlScene.metal';plan['PearlScene']=[(pearl,H(pearl.read_bytes()))]
violet=here.parent/'downhill-violet-metal/VioletScene.metal';plan['VioletScene']=[(violet,H(violet.read_bytes()))]
orchard=here.parent/'downhill-orchard-source/OrchardScene.metal';plan['OrchardScene']=[(orchard,'01b017e6cf1459d7dc99fcc40ea938b94a2d7391851902b961d0b94e4284eae7')]
for name,pin in [('EmberScene','a50b62a825a2d68b2e8efbc98d34948d76da67cf9ce418d3afe2df37d7f66950'),('AuroraScene','ad6c475e4aedbfcc7c91fb624e93492d484094cf0e6520f0bc6449fdcd0e7f81')]:
 plan[name]=[(here.parent/'downhill-ember-aurora-source'/(name+'.metal'),pin)]
ghost=out/'DownhillGhost-source.metal'
subprocess.run([sys.executable,str(here.parent/'downhill-attack-ghost-source/make-ghost-shader.py'),str(prior/'default-metal/ZxcMaterialShaders.metal'),str(ghost)],check=True)
plan['DownhillGhost']=[(ghost,'90f975f97dad87021bf2b8ad073cf86d2d1307c11aad85a6e2476f5b2e426a21')]
libs={}
for n,paths in plan.items():
 airs=[]
 for i,(p,h) in enumerate(paths):
  raw=p.read_bytes();assert H(raw)==h;s=out/(n+'-'+str(i)+'.metal');s.write_bytes(raw);air=out/(n+'-'+str(i)+'.air');airs.append(air)
  subprocess.run(['xcrun','--sdk','macosx','metal','-c',str(s),'-o',str(air)],check=True)
 lib=resources/(n+'.metallib');subprocess.run(['xcrun','--sdk','macosx','metallib',*map(str,airs),'-o',str(lib)],check=True);raw=lib.read_bytes();assert raw[:4]==b'MTLB';libs[n]=H(raw)
receipt={'schema':'eight-route-private-product-stock-ghost-mac-v1','graph':H(C(roster)),'revision':rev,'flags':flags,'sourcePins':{n:roster[n]for n in names},'exactEncoding':H(generated.read_bytes()),'resourcePins':asset_pins,'actualMacLibraryPins':libs,'historicalEvidenceSHA256':H(proof_input.read_bytes()),'currentHostRevision':priorEvidence['currentHostRevision'],'newPairSourceSHA256':priorEvidence['newPairSourceSHA256'],'actualGPU':False,'actualUIKit':False,'physicalIPhone':False,'productActivation':False}
(out/'PLAN.json').write_bytes(C(receipt))
cmd=['xcrun','--sdk','macosx','swiftc','-target','x86_64-apple-macos13.0','-O','-whole-module-optimization','-swift-version','5','-parse-as-library','-module-name','GhostAcceptance','-module-cache-path',str(out/'cache'),*[x for f in flags for x in ('-D',f)],*map(str,leaf),str(generated),str(here/'DigitalPairs.swift'),str(here/'EightRouteBundleMetal.swift'),'-o',str(exe)]
subprocess.run(cmd,check=True);subprocess.run([str(exe),str(out/'evidence'),str(tapes),str(orchard_tapes),str(groups),str(ember_tapes),str(aurora_tapes),str(dual)],check=True)
proof=json.loads((out/'evidence/RECEIPT.json').read_bytes());assert proof['actualMetal'] and not proof['physicalIPhone'] and proof['routes']==8 and proof['orchardActualDigitalTicks']==11013 and (proof['orchardSeamBefore'] or proof['orchardSeamAfter']) and len([r for r in proof['rows'] if r['route']==5 and r.get('carDiff',0)>0])>=5 and all(any(r['route']==i and r['pixelDiff']>0 for r in proof['rows']) for i in range(8)) and [x['route'] for x in proof['newRoutes']]==[6,7] and [x['actualDigitalTicks'] for x in proof['newRoutes']]==[12086,12406] and all(x['actualPhysicalTwin'] and x['visible'] and (x['seamBefore'] or x['seamAfter']) and x['stockRows']>=4 for x in proof['newRoutes']) and not proof['actualStage'] and not proof['actualPresentation']
subprocess.run([sys.executable,str(here/'verify-readback.py'),str(out/'evidence')],check=True)
receipt.update(actualGPU=True,actualProofSHA256=H((out/'evidence/RECEIPT.json').read_bytes()),independentReadbackSHA256=H((out/'evidence/INDEPENDENT-READBACK.json').read_bytes()));(out/'RUN-RECEIPT.json').write_bytes(C(receipt))
shutil.rmtree(out/'GhostAcceptance.app');shutil.rmtree(out/'cache',ignore_errors=True)
