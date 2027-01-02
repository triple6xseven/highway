#!/usr/bin/env python3
"""Exact Build68 SDK link, separately compile required device and simulator Metal."""
from pathlib import Path
import hashlib,json,struct,subprocess,sys
assert __debug__
graph,prior,ghostGPU,ghostSDK,cityGPU,host,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
here=Path(__file__).resolve().parent
plan=json.loads((here/'GRAPH.json').read_bytes());roster={p.name:H(p.read_bytes()) for p in graph.glob('*.swift')};assert len(roster)==453 and H(C(roster))==plan['candidate']
flags=json.loads((here/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==len(set(flags))==77
assert not any(f in flags for f in ['HIGHWAY_NATIVE_VIOLET_UPRIGHT','HIGHWAY_NATIVE_VIOLET_PURE_ROLL'])
priorLink=prior/'product-link/LINK-RECEIPT.json';priorUIKit=prior/'ui-result/UIKIT-WITNESS-RECEIPT.json'
assert H(priorLink.read_bytes())=='42a3535535ca164dab4ecb635dec4701ac321ae663d06ee91ed95d95f7aad605' and H(priorUIKit.read_bytes())=='44afe3329d59fa8fed0c17eab83700b499b5eec0f3e6294ee2144367dad5f611'
pl=json.loads(priorLink.read_bytes());pu=json.loads(priorUIKit.read_bytes());assert pl['actualAppleLink'] and pu['ok'] and pu['actualUIKitSimulator'] and pl['sourceGraph']==pu['graph']=='f8bd60cfd278e01bafab290b86bb1de2aacf0fbffa8a87dbfd783aa884d87df9' and pl['sourceRevision']==pu['sourceRevision']=='9a2507882742766af67d188c34386989070b5765'
gplan=ghostGPU/'RUN-RECEIPT.json';graw=ghostGPU/'evidence/RECEIPT.json';gsdk=ghostSDK/'SDK-RECEIPT.json'
assert H(gplan.read_bytes())=='293406027e21822f61f09cc1729184dff64f36c4a75f847f95b21e04641c5db8' and H(graw.read_bytes())=='cbacba86ac6c8de7155a6a31f1a6b72f120718182a022d54917083a949c8eecd' and H(gsdk.read_bytes())=='9415d6976630271d7f917eb156f75e4c8fcaa680d90501814d3f8b09a566e8fc'
gp=json.loads(gplan.read_bytes());gr=json.loads(graw.read_bytes());gs=json.loads(gsdk.read_bytes())
assert gp['graph']==gs['sourceGraph']==plan['baseGhost'] and gp['actualGPU'] and gs['actualAppleLink'] and gr['actualMetal'] and not gr['physicalIPhone'] and gr['routes']==5 and gr['commands']==90 and gp['actualProofSHA256']==H(graw.read_bytes())
assert len(gp['sourcePins'])==89 and all(roster[n]==v for n,v in gp['sourcePins'].items())
assert gp['flags']==flags[:-1] and gp['exactEncoding']=='6d5929e45d2f7f30af359299bd2423430b364be912d0536f66d770ddc2976837'
assert len(gr['rows'])==30 and all(any(x['route']==i and x['pixelDiff']>0 for x in gr['rows']) for i in range(5))
cityProof=cityGPU/'verified/VERIFIED-APPLE.json';cityPlan=cityGPU/'metal/PLAN.json'
assert H(cityProof.read_bytes())=='27722ad2cf8d86474dafdd64b131e7b0d3a9ac61170b636141bbb9a144e69ad8' and H(cityPlan.read_bytes())=='469cee86bd0a3025427c9454a56a162e4493a611d34e664f09eaf693b4c07e2f'
cp=json.loads(cityProof.read_bytes());cpp=json.loads(cityPlan.read_bytes())
assert cp['sourceGraph']==cpp['graph']==plan['candidate'] and cp['nativeSharedColorDepthFrames']==29 and cp['actualGPU'] and not cp['physicalIPhone'] and not cp['drawablePresented'] and not cp['productActivation']
assert len(cpp['actualSwiftPins'])==274 and cpp['physicalProductSelection']==147 and 'HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION' in cpp['flags']
# CityPracticeStage in scoped proof adds an independently pinned test extension;
# the other non-product helper and harness are not product leaves.
for n,v in cpp['actualSwiftPins'].items():
 if n in roster and n not in ('CityPracticeStage.swift','CityHeliosProductVisualAdmission.swift'):assert roster[n]==v,n
assert H(host.read_bytes())=='e149989f6a987b5909ecfcd7f4806572846e035fcf3e47a0dddd39a699f57de3'
h=json.loads(host.read_bytes());assert h['sourceGraph']==plan['candidate'] and h['fullGhostTouch'] and h['ghostCommittedTicks']==12827 and h['nativeGhostNegativeReplays']==4 and h['city1166Host'] and h['allSevenPB'] and h['originalTrialTicks']==207999
assert roster['CityGroundedWallResponse.swift']=='0266f2c18bfbcac6e1f1c6af27a678d4c2abf9f8777aa332cb0801c1f806111e'
solo=here.parent
out.mkdir();libs={}
ghost=out/'DownhillGhost.metal'
subprocess.run([sys.executable,str(solo/'downhill-attack-ghost-source/make-ghost-shader.py'),str(solo/'original-gameplay-downhill-apple/default-metal/ZxcMaterialShaders.metal'),str(ghost)],check=True)
shaderPins={'PearlScene':(solo/'downhill-pearl-metal/PearlScene.metal','8390d7fc5cedd593a1d90370fc9fd15270769c8cece69d659565886eea683b12'),'VioletScene':(solo/'downhill-violet-metal/VioletScene.metal','24354851ebe536b74dd73d43f6148108bb117712bc827e36eca78e43fd426144'),'DownhillGhost':(ghost,'90f975f97dad87021bf2b8ad073cf86d2d1307c11aad85a6e2476f5b2e426a21')}
for name,(p,pin) in shaderPins.items():
 assert H(p.read_bytes())==pin
 subprocess.run(['xcrun','--sdk','iphoneos','metal','-c','-mios-version-min=16.0',str(p),'-o',str(out/(name+'.air'))],check=True)
 lib=out/(name+'.metallib');subprocess.run(['xcrun','--sdk','iphoneos','metallib',str(out/(name+'.air')),'-o',str(lib)],check=True);raw=lib.read_bytes();assert raw[:4]==b'MTLB'
 libs[name]={'sha256':H(raw),'bytes':len(raw),'shaderSHA256':pin}
# Separate real simulator default library for the real Stage Canyon witness.
stock=solo/'original-gameplay-downhill-apple/default-metal'
stockPins={'NativeShaders.metal':'52de3744dcdf199fb519d5d65a841b478beb748961662de5fcf04519fb787ccf','ZxcMaterialShaders.metal':'067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659','CanyonScenery.metal':'d876131cedb4ac8f4e6c7225fe8f75115f1bbef38c62a90b26f1e00062ca48d4'}
for name,pin in stockPins.items():assert H((stock/name).read_bytes())==pin
sims={}
for name,paths in [('default',[stock/n for n in stockPins]),('VioletScene',[shaderPins['VioletScene'][0]]),('DownhillGhost',[ghost])]:
 airs=[]
 for i,p in enumerate(paths):
  a=out/f'{name}-simulator-{i}.air';subprocess.run(['xcrun','--sdk','iphonesimulator','metal','-c',str(p),'-o',str(a)],check=True);airs.append(a)
 lib=out/(name+'-simulator.metallib');subprocess.run(['xcrun','--sdk','iphonesimulator','metallib',*map(str,airs),'-o',str(lib)],check=True);assert lib.read_bytes()[:4]==b'MTLB';sims[name]=H(lib.read_bytes())
 assert name not in libs or sims[name]!=libs[name]['sha256']
sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip();exe=out/'HighwayNative';leaves=sorted(graph.glob('*.swift'))
subprocess.run(['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),*[a for flag in flags for a in ('-D',flag)],*map(str,leaves),'-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign','-o',str(exe)],check=True)
raw=exe.read_bytes();magic,cpu,sub,kind,count,size,flagsword,res=struct.unpack_from('<8I',raw);assert magic==0xfeedfacf and cpu==0x0100000c and kind==2
i=32;build=[]
for _ in range(count):
 c,n=struct.unpack_from('<II',raw,i);assert n>=8 and i+n<=32+size and c!=0x1d
 if c==0x32:build.append(struct.unpack_from('<III',raw,i+8))
 i+=n
assert i==32+size and len(build)==1 and build[0][0]==2 and build[0][1]==0x00100000
revision=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip();assert len(revision)==40
receipt={'sourceRevision':revision,'sourceGraph':plan['candidate'],'flags':flags,'sourceCount':453,'actualAppleLink':True,'unsigned':True,'physicalIPhone':False,'executableSHA256':H(raw),'executableBytes':len(raw),'libraries':libs,'simulatorLibraries':sims,
'stockOffscreen':pl['stockOffscreen'],'citySelectedFirstFrame':pl['citySelectedFirstFrame'],'diagnosticsLinkSHA256':pl['diagnosticsLinkSHA256'],
'priorBuild67LinkSHA256':H(priorLink.read_bytes()),'priorBuild67UIKitSHA256':H(priorUIKit.read_bytes()),'ghostGPU':{'scope':gp['graph'],'receiptSHA256':H(graw.read_bytes()),'runReceiptSHA256':H(gplan.read_bytes()),'sdkReceiptSHA256':H(gsdk.read_bytes()),'sameSelectedSourceInputs':89,'actualMetal':True,'routes':5,'commands':90,'physicalIPhone':False},'city1166GPU':{'sourceGraph':cp['sourceGraph'],'receiptSHA256':H(cityProof.read_bytes()),'actualGPU':True,'frames':29,'physicalIPhone':False,'drawablePresented':False},'combinedHostSHA256':H(host.read_bytes()),'actualTrialSourceHost':True,'actualTrialTouchHost':True}
(out/'LINK-RECEIPT.json').write_bytes(C(receipt));print('BUILD68_FULL_IPHONEOS_LINK_PASS',plan['candidate'],flush=True)
