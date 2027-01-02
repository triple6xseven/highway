#!/usr/bin/env python3
"""Build69 exact linked Apple device and genuine separate simulator resources. Require Build67 package/UIKit, retained Build68 host/City GPU scope, current exact Orchard host/GPU. Actual runner link, never a package/UI claim."""
from pathlib import Path
import hashlib,json,struct,subprocess,sys,platform,os
from swift_identity import verify_toolchain
from timed import run_timed
assert __debug__
graph,baseGraph,prior,priorHost,cityGPU,ghostGPU,ghostSDK,orchardGPU,host,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
assert sys.platform=="darwin" and platform.machine()=="x86_64"
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
here=Path(__file__).resolve().parent
plan=json.loads((here/'GRAPH.json').read_bytes());roster={p.name:H(p.read_bytes()) for p in graph.glob('*.swift')};assert len(roster)==460 and H(C(roster))==plan['candidate']
flags=json.loads((here/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==len(set(flags))==79 and 'HIGHWAY_NATIVE_ORCHARD_ROUTE' in flags and 'HIGHWAY_NATIVE_ORCHARD_PERIODIC_RENDER' in flags
assert not any(f in flags for f in ['HIGHWAY_NATIVE_VIOLET_UPRIGHT','HIGHWAY_NATIVE_VIOLET_PURE_ROLL','HIGHWAY_NATIVE_ORCHARD_UPRIGHT','HIGHWAY_NATIVE_ORCHARD_PURE_ROLL'])
# Independently qualify historical predecessors, not a fictional Build68 package.
BASE67='f8bd60cfd278e01bafab290b86bb1de2aacf0fbffa8a87dbfd783aa884d87df9'
BASE68='a1a63b0c5db2b62adddeee2af0186c6a1ad1bd0c218ba43ac1f9fb893dcb31b4'
HOST_REV='e485482ddcb153bd059ec31437873683d6684bd1'
GPU_REV='a42b2c40d4bd25c36e2855d0bbe72d66a037689f'
baseRoster={p.name:H(p.read_bytes()) for p in baseGraph.glob('*.swift')};assert len(baseRoster)==len(list(baseGraph.iterdir()))==453 and H(C(baseRoster))==plan['base']==BASE68
assert len(roster)==len(list(graph.iterdir()))==460 and {n:v for n,v in roster.items() if baseRoster.get(n)!=v}==plan['changed'] and set(baseRoster)<=set(roster)
priorLink=prior/'product-link/LINK-RECEIPT.json';priorUIKit=prior/'ui-result/UIKIT-WITNESS-RECEIPT.json'
assert H(priorLink.read_bytes())=='42a3535535ca164dab4ecb635dec4701ac321ae663d06ee91ed95d95f7aad605' and H(priorUIKit.read_bytes())=='44afe3329d59fa8fed0c17eab83700b499b5eec0f3e6294ee2144367dad5f611'
pl=json.loads(priorLink.read_bytes());pu=json.loads(priorUIKit.read_bytes());assert pl['actualAppleLink'] and pl['unsigned'] and pu['ok'] and pu['actualUIKitSimulator'] and pu['foregroundActive'] and not pu['actualStage'] and not pu['physicalIPhone'] and pl['sourceGraph']==pu['graph']==BASE67 and pl['sourceRevision']==pu['sourceRevision']=='9a2507882742766af67d188c34386989070b5765' and pl['flags']==flags[:-4] and pl['sourceCount']==pu['sourceCount']==452 and pu['suites']['menu']>=130 and pu['suites']['trialResult']>=10
# Build68's *actual old* City scopes are tied to the independently reconstructed old roster. Never re-label them as current GPU frames or current Stage.
cityProof=cityGPU/'verified/VERIFIED-APPLE.json';cityPlan=cityGPU/'metal/PLAN.json'
cp=json.loads(cityProof.read_bytes());cpp=json.loads(cityPlan.read_bytes())
assert cp['sourceGraph']==cpp['graph']==BASE68 and cp['nativeSharedColorDepthFrames']==29 and cp['actualGPU'] and not cp['physicalIPhone'] and not cp['drawablePresented'] and not cp['productActivation']
assert len(cpp['actualSwiftPins'])==274 and cpp['physicalProductSelection']==147 and 'HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION' in cpp['flags']
for n,v in cpp['actualSwiftPins'].items():
 if n in baseRoster and n not in ('CityPracticeStage.swift','CityHeliosProductVisualAdmission.swift'):assert baseRoster[n]==v,n
h68raw=(priorHost/'HOST-RECEIPT.json').read_bytes();assert H(h68raw)=='e149989f6a987b5909ecfcd7f4806572846e035fcf3e47a0dddd39a699f57de3'
h68=json.loads(h68raw);assert h68['sourceGraph']==BASE68 and h68['fullGhostTouch'] and h68['ghostCommittedTicks']==12827 and h68['nativeGhostNegativeReplays']==4 and h68['city1166Host'] and h68['allSevenPB'] and h68['originalTrialTicks']==207999
oldGP=ghostGPU/'RUN-RECEIPT.json';oldGR=ghostGPU/'evidence/RECEIPT.json';oldGS=ghostSDK/'SDK-RECEIPT.json'
assert H(oldGP.read_bytes())=='293406027e21822f61f09cc1729184dff64f36c4a75f847f95b21e04641c5db8' and H(oldGR.read_bytes())=='cbacba86ac6c8de7155a6a31f1a6b72f120718182a022d54917083a949c8eecd' and H(oldGS.read_bytes())=='9415d6976630271d7f917eb156f75e4c8fcaa680d90501814d3f8b09a566e8fc'
ogp,ogr,ogs=(json.loads(p.read_bytes()) for p in (oldGP,oldGR,oldGS))
assert ogp['graph']==ogs['sourceGraph']=='74b431775b0a92584f88992542dcf4b8336e66282c02074cadb7b61b08be5cd0' and ogp['actualGPU'] and ogs['actualAppleLink'] and ogr['actualMetal'] and not ogr['physicalIPhone'] and ogr['routes']==5 and ogr['commands']==90 and ogp['actualProofSHA256']==H(oldGR.read_bytes())
assert len(ogp['sourcePins'])==89 and all(baseRoster[n]==v for n,v in ogp['sourcePins'].items()) and ogp['flags']==flags[:-3] and ogp['exactEncoding']=='6d5929e45d2f7f30af359299bd2423430b364be912d0536f66d770ddc2976837'
assert len(ogr['rows'])==30 and all(any(x['route']==i and x['pixelDiff']>0 for x in ogr['rows']) for i in range(5))
assert roster['CityGroundedWallResponse.swift']=='0266f2c18bfbcac6e1f1c6af27a678d4c2abf9f8777aa332cb0801c1f806111e'
gplan=orchardGPU/'RUN-RECEIPT.json';graw=orchardGPU/'evidence/RECEIPT.json';gp=json.loads(gplan.read_bytes());gr=json.loads(graw.read_bytes())
revision=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip();assert len(revision)==40
assert gp['revision']==GPU_REV and gp['graph']==plan['candidate'] and gp['actualGPU'] and gr['actualMetal'] and not gr['physicalIPhone'] and gr['routes']==6 and gp['actualProofSHA256']==H(graw.read_bytes())
assert len(gp['sourcePins'])==96 and all(roster[n]==v for n,v in gp['sourcePins'].items()) and gp['flags']==flags and gp['exactEncoding']=='fe3bd06be71cb8d88fc8e1eef18b99c4bba11ecbe33172e8d0d76366279a3210'
assert gr['orchardActualDigitalTicks']==11013 and (gr['orchardSeamBefore'] or gr['orchardSeamAfter']) and len([r for r in gr['rows'] if r['route']==5 and r.get('carDiff',0)>0])>=5 and all(any(r['route']==i and r['pixelDiff']>0 for r in gr['rows']) for i in range(6))
hraw=host.read_bytes();assert H(hraw)=='f6bef71437d79ff464c9c4dbfaac6130d4c0b0533ef0009086207c5376154f04'
h=json.loads(hraw);assert all(H((host.parent/n).read_bytes())==v for n,v in h['rawHashes'].items()) and h['priorBuild68HostSHA256']==H(h68raw) and h['city1166InheritedExactGraph'] and h['sourceRevision']==HOST_REV and h['sourceGraph']==plan['candidate'] and h['allTenPB'] and h['orchardPairedTicks']==22431 and h['priorFivePracticeFilesUnchanged'] and h['actualOrchardMenuGrid'] and h['orchardFlightRefusalCommitted']==320 and h['originalTrialTicks']==252115 and h['previousFiveTrialTicks']==207999
solo=here.parent
out.mkdir();libs={}
ghost=out/'DownhillGhost.metal'
subprocess.run([sys.executable,str(solo/'downhill-attack-ghost-source/make-ghost-shader.py'),str(solo/'original-gameplay-downhill-apple/default-metal/ZxcMaterialShaders.metal'),str(ghost)],check=True)
shaderPins={'PearlScene':(solo/'downhill-pearl-metal/PearlScene.metal','8390d7fc5cedd593a1d90370fc9fd15270769c8cece69d659565886eea683b12'),'VioletScene':(solo/'downhill-violet-metal/VioletScene.metal','24354851ebe536b74dd73d43f6148108bb117712bc827e36eca78e43fd426144'),'OrchardScene':(solo/'downhill-orchard-source/OrchardScene.metal','01b017e6cf1459d7dc99fcc40ea938b94a2d7391851902b961d0b94e4284eae7'),'DownhillGhost':(ghost,'90f975f97dad87021bf2b8ad073cf86d2d1307c11aad85a6e2476f5b2e426a21')}
for name,(p,pin) in shaderPins.items():
 assert H(p.read_bytes())==pin
 run_timed('device-metal-'+name,600,['xcrun','--sdk','iphoneos','metal','-c','-mios-version-min=16.0',str(p),'-o',str(out/(name+'.air'))])
 lib=out/(name+'.metallib');run_timed('device-metallib-'+name,180,['xcrun','--sdk','iphoneos','metallib',str(out/(name+'.air')),'-o',str(lib)]);raw=lib.read_bytes();assert raw[:4]==b'MTLB'
 libs[name]={'sha256':H(raw),'bytes':len(raw),'shaderSHA256':pin}
# Separate real simulator default library for the real Stage Canyon witness.
stock=solo/'original-gameplay-downhill-apple/default-metal'
stockPins={'NativeShaders.metal':'52de3744dcdf199fb519d5d65a841b478beb748961662de5fcf04519fb787ccf','ZxcMaterialShaders.metal':'067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659','CanyonScenery.metal':'d876131cedb4ac8f4e6c7225fe8f75115f1bbef38c62a90b26f1e00062ca48d4'}
for name,pin in stockPins.items():assert H((stock/name).read_bytes())==pin
sims={}
saffronSource=solo/'original-gameplay-product/SaffronScene.metal.txt';assert H(saffronSource.read_bytes())=='a425e4992856c5fa58408bf9d8a56057e9ef822c15fefd69b8b40ac3aeb898cd'
saffron=out/'SaffronScene-simulator-source.metal';saffron.write_bytes(saffronSource.read_bytes())
for name,paths in [('default',[stock/n for n in stockPins]),('VioletScene',[shaderPins['VioletScene'][0]]),('OrchardScene',[shaderPins['OrchardScene'][0]]),('SaffronScene',[saffron]),('DownhillGhost',[ghost])]:
 airs=[]
 for i,p in enumerate(paths):
  a=out/f'{name}-simulator-{i}.air';run_timed('sim-metal-'+name+'-'+str(i),600,['xcrun','--sdk','iphonesimulator','metal','-c',str(p),'-o',str(a)]);airs.append(a)
 lib=out/(name+'-simulator.metallib');run_timed('sim-metallib-'+name,180,['xcrun','--sdk','iphonesimulator','metallib',*map(str,airs),'-o',str(lib)]);assert lib.read_bytes()[:4]==b'MTLB';sims[name]=H(lib.read_bytes())
 assert name not in libs or sims[name]!=libs[name]['sha256']
probePath=Path(os.environ['BUILD69_INTEL_PREFLIGHT']);probeRaw=probePath.read_bytes();probe=json.loads(probeRaw)
assert probe['actualSwiftIdentityPreBoot'] and probe['actualSimulatorBoot'] and probe['actualDeviceAndSimulatorMetalCompiler']
sdk,driver,compiler,identity=verify_toolchain(probe['swiftToolchainIdentity'],'iphoneos');assert identity==probe['swiftToolchainIdentitySHA256']
# Preserve proven r3 xcrun device link and full optimization flags. The same actual selected Developer dir and pinned SDK/Swift files are verified immediately before it.
exe=out/'HighwayNative';leaves=sorted(graph.glob('*.swift'))
run_timed('current-device-arm64-full-WMO-link',4500,['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),*[a for flag in flags for a in ('-D',flag)],*map(str,leaves),'-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign','-o',str(exe)])
raw=exe.read_bytes();magic,cpu,sub,kind,count,size,flagsword,res=struct.unpack_from('<8I',raw);assert magic==0xfeedfacf and cpu==0x0100000c and kind==2
i=32;build=[]
for _ in range(count):
 c,n=struct.unpack_from('<II',raw,i);assert n>=8 and i+n<=32+size and c!=0x1d
 if c==0x32:build.append(struct.unpack_from('<III',raw,i+8))
 i+=n
assert i==32+size and len(build)==1 and build[0][0]==2 and build[0][1]==0x00100000
revision=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip();assert len(revision)==40
receipt={'sourceRevision':revision,'sourceGraph':plan['candidate'],'flags':flags,'sourceCount':460,'actualAppleLink':True,'swiftToolchainIdentitySHA256':identity,'preflightSHA256':H(probeRaw),'actualVerifiedDeviceCompilerIdentity':True,'unsigned':True,'physicalIPhone':False,'executableSHA256':H(raw),'executableBytes':len(raw),'libraries':libs,'simulatorLibraries':sims,
'stockOffscreen':pl['stockOffscreen'],'citySelectedFirstFrame':pl['citySelectedFirstFrame'],'diagnosticsLinkSHA256':pl['diagnosticsLinkSHA256'],'priorBuild67LinkSHA256':H(priorLink.read_bytes()),'priorBuild67UIKitSHA256':H(priorUIKit.read_bytes()),'priorBuild67IPASHA256':'ceab5b5342fba6180b1ff0112b76519c2026d666b606225e1d78567f7a353c11','priorBuild68HostSHA256':H(h68raw),'priorGhostGPU':{'scope':ogp['graph'],'receiptSHA256':H(oldGR.read_bytes()),'runReceiptSHA256':H(oldGP.read_bytes()),'sdkReceiptSHA256':H(oldGS.read_bytes()),'sameSelectedSourceInputs':89,'actualMetal':True,'routes':5,'commands':90,'physicalIPhone':False},'city1166GPU':{'sourceGraph':cp['sourceGraph'],'receiptSHA256':H(cityProof.read_bytes()),'planSHA256':H(cityPlan.read_bytes()),'actualGPU':True,'frames':29,'physicalIPhone':False,'drawablePresented':False,'inheritedHistoricalScope':True},'orchardGPU':{'scope':gp['graph'],'evidenceRevision':GPU_REV,'receiptSHA256':H(graw.read_bytes()),'runReceiptSHA256':H(gplan.read_bytes()),'sameSelectedSourceInputs':96,'actualMetal':True,'routes':6,'commands':gr['commands'],'physicalIPhone':False,'orchardActualDigitalTicks':gr['orchardActualDigitalTicks'],'orchardSeamBefore':gr['orchardSeamBefore'],'orchardSeamAfter':gr['orchardSeamAfter']},'combinedHostSHA256':H(hraw),'combinedHostEvidenceRevision':HOST_REV,'linkRunnerArchitecture':'x86_64','deviceLinkTarget':'arm64-apple-ios16.0','actualTrialSourceHost':True,'actualTrialTouchHost':True}
(out/'LINK-RECEIPT.json').write_bytes(C(receipt));print('BUILD69_FULL_IPHONEOS_LINK_PASS',plan['candidate'],flush=True)
