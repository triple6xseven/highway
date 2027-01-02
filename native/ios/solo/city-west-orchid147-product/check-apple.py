#!/usr/bin/env python3
"""Actual full candidate iPhoneOS link; no app assembly, installed product, IPA or signing."""
from pathlib import Path
import hashlib,json,struct,subprocess,sys
assert __debug__
base,stage,qualification,scene,shader,stockplan,stockproof,westproof,westarchive,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
leaves=sorted(stage.glob('*.swift'));roster={p.name:H(p.read_bytes())for p in leaves}
assert len(leaves)==443 and H(C(roster))=='2f8fdc2845c85de4d01c641d1b1312dfd40b0a13c600dd7b84027303738e4a8a'
prior={p.name:H(p.read_bytes())for p in base.glob('*.swift')};assert len(prior)==442 and H(C(prior))=='bd38ff13ace805a932e50d6d9e40ef4b19f4609a8510389577f0d963edebdce4'
plan=json.loads(Path(__file__).with_name('SOURCE-PLAN.json').read_bytes());changed={n for n in prior.keys()|roster.keys()if prior.get(n)!=roster.get(n)};assert changed==set(plan['pbOwners'])|set(plan['westOwners'])
assert H(westproof.read_bytes())=='87cbd457e1d873a2d0a998eea8829bda1b4c39dbb6dcb0fe3c04338d0416951b';w=json.loads(westproof.read_bytes());assert w['sourceGraph']=='ec0118be89b1ecef3ba165f6c358e0a5472282d6c7dc819a5999e40b514ae204' and w['actualGPU'] and w['actualApple'] and w['nativeSharedColorDepthFrames']==26 and not w['physicalIPhone'] and not w['drawablePresented'] and not w['productActivation']
assert all(b'HIGHWAY_NATIVE_PRACTICE_PB' not in p.read_bytes() for p in leaves if p.name not in changed)
stock=json.loads(stockplan.read_bytes());assert stock['graph']==H(C(prior)) and stock['actualGPU'] and not stock['physicalIPhone'] and stock['actualProofSHA256']==H(stockproof.read_bytes())
assert len(stock['sourcePins'])==76 and all(prior[n]==roster[n]==h for n,h in stock['sourcePins'].items()) and prior['NativeRenderer.swift']==roster['NativeRenderer.swift']
stock_scope={'sourceGraph':stock['graph'],'unchangedSourceCount':76,'originalProofSHA256':H(stockproof.read_bytes()),'originalRunReceiptSHA256':H(stockplan.read_bytes()),'actualRendererSHA256':roster['NativeRenderer.swift'],'changedOwners':sorted(changed),'actualDeviceDrawable':False}

old=json.loads((qualification/'GRAPH.json').read_bytes());assert old['sourceCount']==435 and old['productGraph']=='c8fef4c43d3218bd19638280945938255344a0ff47efd4fbf842c1f7ace48df3' and old['productActivation'] is False
flags=json.loads((qualification/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==65 and len(set(flags))==65
flags+=['HIGHWAY_NATIVE_PEARL_ROUTE','HIGHWAY_NATIVE_PEARL_PERIODIC_RENDER','HIGHWAY_NATIVE_PRACTICE_PB']+['HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_SCOPE_QUALIFICATION','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_SHAPED_CONTACT_QUALIFICATION','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED'];assert flags==json.loads(Path(__file__).with_name('PRODUCT-FLAGS.json').read_bytes()) and len(set(flags))==72 and 'HIGHWAY_NATIVE_PEARL_UPRIGHT'not in flags and 'HIGHWAY_NATIVE_PEARL_PURE_ROLL'not in flags
oldpins=json.loads((qualification/'RESOURCE-PINS.json').read_bytes());assert len(oldpins['files'])==281 and oldpins['sourceGraph']==old['productGraph']
resources={}
for name,expected in [('PearlFullScenery.json','6abfb46441e81de86b9998f91e6245899a98b8a0d9f50b09833bc7a24f96dd8a'),('PearlFullScenery.bin','4dd8ba2e49669a3b8ebfaf100caa7eb7fd7bff9332e64ce81cbd7c667925b362'),('PearlSourceAppearance.json','5d8ff24165c9739416339213a65ac00fb09afea398b420cf2e2b0071190f252f')]:
 raw=(scene/name).read_bytes();assert H(raw)==expected and name not in oldpins['files'];resources[name]={'sha256':expected,'bytes':len(raw)}
raw=westarchive.read_bytes();assert H(raw)=='06b0659d0c8cc4592720bcfeeba8aef6a0fc8360f1749c944c46236d0ae81a5c' and len(raw)==2719101;resources['CityHeliosPhysicalAssetsX44/terrain-observed-west-orchid-147.json']={'sha256':H(raw),'bytes':len(raw)}
assert H(shader.read_bytes())=='8390d7fc5cedd593a1d90370fc9fd15270769c8cece69d659565886eea683b12'
out.mkdir();sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
subprocess.run(['xcrun','--sdk','iphoneos','metal','-c','-mios-version-min=16.0',str(shader),'-o',str(out/'Pearl.air')],check=True)
subprocess.run(['xcrun','--sdk','iphoneos','metallib',str(out/'Pearl.air'),'-o',str(out/'PearlScene.metallib')],check=True)
raw=(out/'PearlScene.metallib').read_bytes();assert raw[:4]==b'MTLB';resources['PearlScene.metallib']={'sha256':H(raw),'bytes':len(raw)}
revision=subprocess.check_output(['git','-C',str(Path(__file__).resolve().parent),'rev-parse','HEAD'],text=True).strip();assert len(revision)==40
receipt={'sourceRevision':revision,'schema':'highway-west147-private-stage-link-v1','configuredProductScope':147,'inheritedWestActualPrivateGPU':{'sourceGraph':w['sourceGraph'],'receiptSHA256':H(westproof.read_bytes()),'actualApple':True,'actualGPU':True,'privateFrames':26,'actualDeviceDrawable':False},'inheritedStockOffscreenScope':stock_scope,'sourceGraph':H(C(roster)),'sourceCount':443,'flags':flags,'priorResourcesPreserved':281,'additionalResources':resources,'pearlShaderSHA256':H(shader.read_bytes()),'actualAppleLink':False,'actualGPU':False,'physicalIPhone':False,'productActivation':False,'releaseQualified':False}
(out/'LINK-RECEIPT.json').write_bytes(C(receipt));print('WEST147_REAL_IPHONEOS_METAL_COMPILE_PASS',flush=True)
exe=out/'HighwayNative'
cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),*[a for flag in flags for a in ('-D',flag)],*map(str,leaves),'-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign','-o',str(exe)]
subprocess.run(cmd,check=True);raw=exe.read_bytes();magic,cpu,sub,kind,count,size,flagsword,res=struct.unpack_from('<8I',raw)
assert magic==0xfeedfacf and cpu==0x0100000c and kind==2 and size<=len(raw)-32
index=32;build=[]
for _ in range(count):
 c,sz=struct.unpack_from('<II',raw,index);assert sz>=8 and index+sz<=32+size and c!=0x1d
 if c==0x32:build.append(struct.unpack_from('<III',raw,index+8))
 index+=sz
assert index==32+size and len(build)==1 and build[0][0]==2 and build[0][1]==0x00100000
receipt.update(actualAppleLink=True,executableSHA256=H(raw),executableBytes=len(raw),unsigned=True)
(out/'LINK-RECEIPT.json').write_bytes(C(receipt));print('WEST147_ACTUAL_FULL_IPHONEOS_LINK_PASS',receipt['sourceGraph'],len(leaves),'productActivation=false',flush=True)
