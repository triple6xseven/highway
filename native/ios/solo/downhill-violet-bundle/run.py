#!/usr/bin/env python3
"""Private actual Mac product scene witness, no app distribution/IPA/physical device."""
from pathlib import Path
import hashlib,json,os,platform,plistlib,shutil,subprocess,sys
assert __debug__
here=Path(__file__).resolve().parent;prior=here.parent/'original-gameplay-downhill-apple'
stage,qualification,assets,pearl_scene,scene,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
roster={p.name:H(p.read_bytes())for p in stage.glob('*.swift')};assert len(roster)==450 and H(C(roster))=='05e27495d3e1fc12595396423a2c6eac2274031c1d498f74bc1dcdcba273ee44'
old=json.loads((qualification/'GRAPH.json').read_bytes());assert old['productGraph']=='c8fef4c43d3218bd19638280945938255344a0ff47efd4fbf842c1f7ace48df3'
flags=json.loads((qualification/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==65 and len(set(flags))==65
flags=json.loads((here.parent/'city-west-orchid147-product/PRODUCT-FLAGS.json').read_bytes())+['HIGHWAY_NATIVE_VIOLET_ROUTE','HIGHWAY_NATIVE_VIOLET_PERIODIC_RENDER'];assert len(set(flags))==74
names=list(json.loads((prior/'ROSTER-pins.json').read_text())['mac'])+['PearlPassRoute.swift','PearlRailContact.swift','PearlRouteData.generated.swift','GroundedPearlRide.swift','PearlRuntimePackets.swift','PearlRenderDomain.swift','PearlRuntimeSceneRenderer.swift','NativeOriginalDrivingCamera.swift','VioletPassRoute.swift','VioletRailContact.swift','VioletRouteData.generated.swift','GroundedVioletRide.swift','VioletRuntimePackets.swift','VioletRenderDomain.swift','VioletRuntimeSceneRenderer.swift'];assert len(names)==len(set(names))==83 and all(n in roster for n in names)
leaf=[stage/n for n in names]
assert platform.system()=='Darwin' and platform.machine()=='x86_64'
out.mkdir();generated=out/'GeneratedProductEncoding.swift'
subprocess.run([sys.executable,str(here/'extract-renderer.py'),str(stage/'NativeRenderer.swift'),str(generated)],check=True)
assert H(generated.read_bytes())=='51ad79d5f6811026c3b2cea31e17aa8ec6a8f7029e0181c57e9f7d72a72aba37'
app=out/'VioletAcceptance.app'/'Contents';resources=app/'Resources';binaries=app/'MacOS';resources.mkdir(parents=True);binaries.mkdir();exe=binaries/'VioletAcceptance'
rev=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip()
(app/'Info.plist').write_bytes(plistlib.dumps({'CFBundlePackageType':'APPL','CFBundleExecutable':exe.name,'CFBundleIdentifier':'test.highway.native.violet.stock.offscreen','CFBundleVersion':'66','CFBundleShortVersionString':'0.1.35','HighwaySourceRevision':rev,'HighwayNativeSourceRevision':rev}))
asset_pins=json.loads((prior/'RESOURCE-pins.json').read_text());assert len(asset_pins)==14
for n,h in asset_pins.items():raw=(assets/n).read_bytes();assert H(raw)==h;(resources/n).write_bytes(raw)
for n,h in [('PearlFullScenery.json','6abfb46441e81de86b9998f91e6245899a98b8a0d9f50b09833bc7a24f96dd8a'),('PearlFullScenery.bin','4dd8ba2e49669a3b8ebfaf100caa7eb7fd7bff9332e64ce81cbd7c667925b362'),('PearlSourceAppearance.json','5d8ff24165c9739416339213a65ac00fb09afea398b420cf2e2b0071190f252f')]:
 raw=(pearl_scene/n).read_bytes();assert H(raw)==h and n not in asset_pins;(resources/n).write_bytes(raw);asset_pins[n]=h
for n,h in [('VioletFullScenery.json','1203cde34f49b7f010f204345f26edf6b6a7f63c765c79f40b96ac435e8865ad'),('VioletFullScenery.bin','d6c5e4475dfc6c5feeb58f0c25daba1cdddd17802f0105634f9c842e5ae3f3a0'),('VioletSourceAppearance.json','fa410af4629c7c348d4628f5c4f519092694a4e4771a80fb13d8874ef88af9cf')]:
 raw=(scene/n).read_bytes();assert H(raw)==h and n not in asset_pins;(resources/n).write_bytes(raw);asset_pins[n]=h
default_pins={'NativeShaders.metal':'52de3744dcdf199fb519d5d65a841b478beb748961662de5fcf04519fb787ccf','ZxcMaterialShaders.metal':'067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659','CanyonScenery.metal':'d876131cedb4ac8f4e6c7225fe8f75115f1bbef38c62a90b26f1e00062ca48d4'}
plan={'default':[(prior/'default-metal'/n,h)for n,h in default_pins.items()]}
actual={r['library']:r for r in json.loads((qualification/'METAL-SOURCES.json').read_text())}
for n,h in [('SaffronScene','a425e4992856c5fa58408bf9d8a56057e9ef822c15fefd69b8b40ac3aeb898cd'),('FoxfireScene','f81dee1e988c90d36a2879fa324feed28cc7bf885753c8f0d46917b3a3e29db3')]:
 spec=actual[n];assert spec['sha256']==h and not spec.get('includes') and not spec.get('additionalSources');plan[n]=[(qualification/spec['source'],h)]
pearl=here.parent/'downhill-pearl-metal/PearlScene.metal';plan['PearlScene']=[(pearl,H(pearl.read_bytes()))]
violet=here.parent/'downhill-violet-metal/VioletScene.metal';plan['VioletScene']=[(violet,H(violet.read_bytes()))]
libs={}
for n,paths in plan.items():
 airs=[]
 for i,(p,h) in enumerate(paths):
  raw=p.read_bytes();assert H(raw)==h;s=out/(n+'-'+str(i)+'.metal');s.write_bytes(raw);air=out/(n+'-'+str(i)+'.air');airs.append(air)
  subprocess.run(['xcrun','--sdk','macosx','metal','-c',str(s),'-o',str(air)],check=True)
 lib=resources/(n+'.metallib');subprocess.run(['xcrun','--sdk','macosx','metallib',*map(str,airs),'-o',str(lib)],check=True);raw=lib.read_bytes();assert raw[:4]==b'MTLB';libs[n]=H(raw)
receipt={'schema':'violet-private-product-stock-mac-v1','graph':H(C(roster)),'revision':rev,'flags':flags,'sourcePins':{n:roster[n]for n in names},'exactEncoding':H(generated.read_bytes()),'resourcePins':asset_pins,'actualMacLibraryPins':libs,'actualGPU':False,'actualUIKit':False,'physicalIPhone':False,'productActivation':False}
(out/'PLAN.json').write_bytes(C(receipt))
cmd=['xcrun','--sdk','macosx','swiftc','-target','x86_64-apple-macos13.0','-O','-whole-module-optimization','-swift-version','5','-parse-as-library','-module-name','VioletAcceptance','-module-cache-path',str(out/'cache'),*[x for f in flags for x in ('-D',f)],*map(str,leaf),str(generated),str(here/'VioletBundleDrive.swift'),str(here/'VioletBundleMetal.swift'),'-o',str(exe)]
subprocess.run(cmd,check=True);subprocess.run([str(exe),str(out/'evidence')],check=True)
proof=json.loads((out/'evidence/RECEIPT.json').read_bytes());assert proof['graph']==receipt['graph'] and proof['actualAppleMac'] and proof['actualMetal'] and proof['realStockZXC'] and not proof['physicalIPhone'] and proof['drive']['station']>=2500
receipt.update(actualGPU=True,actualProofSHA256=H((out/'evidence/RECEIPT.json').read_bytes()));(out/'RUN-RECEIPT.json').write_bytes(C(receipt))
