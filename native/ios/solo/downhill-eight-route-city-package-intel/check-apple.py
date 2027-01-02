#!/usr/bin/env python3
"""Build70 exact full unsigned ARM64 iPhoneOS SDK link, separately compiled real simulator shaders; actual Build67 prior, #80 old City, #82 six-route host/GPU, #88/#90 historical exact eight-route subset; current union City actual proof mandatory. No Build68/69 IPA or UI claim."""
from pathlib import Path
import hashlib,json,struct,subprocess,sys,platform,os
from timed import run_timed
from swift_identity import verify_toolchain
from city_evidence import verify_city_receipts
assert __debug__
graph,eightGraph,base68Graph,base69Graph,prior,priorHost,cityGPU,ghostGPU,ghostSDK,orchardGPU,host69,host88,gpu90,pair90,cityCore,cityCorePortrait,cityUnion,cityUnionHost,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
assert sys.platform=="darwin" and platform.machine()=="x86_64"
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
here=Path(__file__).resolve().parent
plan=json.loads((here/'GRAPH.json').read_bytes());roster={p.name:H(p.read_bytes()) for p in graph.glob('*.swift')};assert len(roster)==474 and H(C(roster))==plan['candidate']
flags=json.loads((here/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==len(set(flags))==84 and H(C(flags))==plan['flagsSHA256'] and flags[-1]=='HIGHWAY_CITY_CLOSE_CHASE_SOURCE' and 'HIGHWAY_NATIVE_ORCHARD_ROUTE' in flags and 'HIGHWAY_NATIVE_ORCHARD_PERIODIC_RENDER' in flags and flags[-5:-1]==['HIGHWAY_NATIVE_EMBER_ROUTE','HIGHWAY_NATIVE_EMBER_PERIODIC_RENDER','HIGHWAY_NATIVE_AURORA_ROUTE','HIGHWAY_NATIVE_AURORA_PERIODIC_RENDER']
assert not any(f in flags for f in ['HIGHWAY_NATIVE_VIOLET_UPRIGHT','HIGHWAY_NATIVE_VIOLET_PURE_ROLL','HIGHWAY_NATIVE_ORCHARD_UPRIGHT','HIGHWAY_NATIVE_ORCHARD_PURE_ROLL','HIGHWAY_NATIVE_EMBER_UPRIGHT','HIGHWAY_NATIVE_EMBER_PURE_ROLL','HIGHWAY_NATIVE_AURORA_UPRIGHT','HIGHWAY_NATIVE_AURORA_PURE_ROLL'])
routeFlags=flags[:-1]
# Independently qualify historical predecessors, not a fictional Build68 package.
BASE67='f8bd60cfd278e01bafab290b86bb1de2aacf0fbffa8a87dbfd783aa884d87df9'
BASE68='a1a63b0c5db2b62adddeee2af0186c6a1ad1bd0c218ba43ac1f9fb893dcb31b4'
HOST_REV='e485482ddcb153bd059ec31437873683d6684bd1'
GPU_REV='a42b2c40d4bd25c36e2855d0bbe72d66a037689f'
BASE69='0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207'
HOST88_REV='4c6b1a04c1a13cef8e2179d723d900e117f16832'
GPU90_REV='29f8a56ecc8bcce459e2ad86c60d1c679d1f1592'
baseRoster={p.name:H(p.read_bytes()) for p in base68Graph.glob('*.swift')};assert len(baseRoster)==len(list(base68Graph.iterdir()))==453 and H(C(baseRoster))==BASE68
r5Roster={p.name:H(p.read_bytes()) for p in base69Graph.glob('*.swift')};assert len(r5Roster)==len(list(base69Graph.iterdir()))==460 and H(C(r5Roster))==plan['base']==BASE69
eightRoster={p.name:H(p.read_bytes()) for p in eightGraph.glob('*.swift')};assert len(eightRoster)==len(list(eightGraph.iterdir()))==474 and H(C(eightRoster))==plan['eightRouteGraph']== 'e67e4b191d2678fa8534adbc0f4252d1bc8be2a9b6a0fb8fd0dfb34ee5054d78'
assert {n:v for n,v in eightRoster.items() if r5Roster.get(n)!=v}==plan['changed'] and set(r5Roster)<=set(eightRoster)
assert len(roster)==len(list(graph.iterdir()))==474 and set(roster)==set(eightRoster) and {n:v for n,v in roster.items() if eightRoster[n]!=v}==plan['cameraNetOverlays'] and not set(plan['cameraNetOverlays'])&set(plan['changed'])
priorLink=prior/'product-link/LINK-RECEIPT.json';priorUIKit=prior/'ui-result/UIKIT-WITNESS-RECEIPT.json'
assert H(priorLink.read_bytes())=='42a3535535ca164dab4ecb635dec4701ac321ae663d06ee91ed95d95f7aad605' and H(priorUIKit.read_bytes())=='44afe3329d59fa8fed0c17eab83700b499b5eec0f3e6294ee2144367dad5f611'
pl=json.loads(priorLink.read_bytes());pu=json.loads(priorUIKit.read_bytes());assert pl['actualAppleLink'] and pl['unsigned'] and pu['ok'] and pu['actualUIKitSimulator'] and pu['foregroundActive'] and not pu['actualStage'] and not pu['physicalIPhone'] and pl['sourceGraph']==pu['graph']==BASE67 and pl['sourceRevision']==pu['sourceRevision']=='9a2507882742766af67d188c34386989070b5765' and pl['flags']==routeFlags[:-8] and pl['sourceCount']==pu['sourceCount']==452 and pu['suites']['menu']>=130 and pu['suites']['trialResult']>=10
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
assert len(ogp['sourcePins'])==89 and all(baseRoster[n]==v for n,v in ogp['sourcePins'].items()) and ogp['flags']==routeFlags[:-7] and ogp['exactEncoding']=='6d5929e45d2f7f30af359299bd2423430b364be912d0536f66d770ddc2976837'
assert len(ogr['rows'])==30 and all(any(x['route']==i and x['pixelDiff']>0 for x in ogr['rows']) for i in range(5))
assert roster['CityGroundedWallResponse.swift']=='0266f2c18bfbcac6e1f1c6af27a678d4c2abf9f8777aa332cb0801c1f806111e'
# Retained precise old #82 actual GPU/host scopes, never represented as a delivered Build69 package.
gplan=orchardGPU/'RUN-RECEIPT.json';graw=orchardGPU/'evidence/RECEIPT.json';gp=json.loads(gplan.read_bytes());gr=json.loads(graw.read_bytes())
assert gp['revision']==GPU_REV and gp['graph']==BASE69 and gp['actualGPU'] and gr['actualMetal'] and not gr['physicalIPhone'] and gr['routes']==6 and gp['actualProofSHA256']==H(graw.read_bytes())
assert len(gp['sourcePins'])==96 and all(r5Roster[n]==v for n,v in gp['sourcePins'].items()) and gp['flags']==routeFlags[:-4] and gp['exactEncoding']=='fe3bd06be71cb8d88fc8e1eef18b99c4bba11ecbe33172e8d0d76366279a3210'
assert gr['orchardActualDigitalTicks']==11013 and (gr['orchardSeamBefore'] or gr['orchardSeamAfter']) and all(any(r['route']==i and r['pixelDiff']>0 for r in gr['rows']) for i in range(6))
h69Path=host69/'HOST-RECEIPT.json';hraw=h69Path.read_bytes();assert H(hraw)=='f6bef71437d79ff464c9c4dbfaac6130d4c0b0533ef0009086207c5376154f04'
h=json.loads(hraw);assert all(H((host69/n).read_bytes())==v for n,v in h['rawHashes'].items()) and h['priorBuild68HostSHA256']==H(h68raw) and h['city1166InheritedExactGraph'] and h['sourceRevision']==HOST_REV and h['sourceGraph']==BASE69 and h['allTenPB'] and h['orchardPairedTicks']==22431 and h['priorFivePracticeFilesUnchanged'] and h['actualOrchardMenuGrid'] and h['orchardFlightRefusalCommitted']==320 and h['originalTrialTicks']==252115 and h['previousFiveTrialTicks']==207999
# Exact #88 full current product host, including rerun old controls. Actual #90 same selected 474 leaves.
h88Path=host88/'HOST-RECEIPT.json';h88raw=h88Path.read_bytes();h88=json.loads(h88raw)
assert h88['sourceRevision']==HOST88_REV and h88['sourceGraph']==plan['eightRouteGraph'] and h88['baseGraph']==BASE69 and h88['originalTrialTicks']==349772 and h88['attackReplays']==21 and h88['slideCases']==8 and h88['numericComparisons']==27430944 and h88['practicePBCases']==16 and h88['practicePBTicks']==189547 and h88['practicePBComparisons']==30696 and h88['actualPriorFullGhostHostTicks']==12827 and h88['actualPriorOrchardPairedHostTicks']==22431 and h88['priorPracticePBNegatives'] and h88['priorOrchardMenuGrid'] and h88['sixOldPracticeFilesByteUnchanged'] and h88['auroraDidNotChangeEmberPractice'] and h88['unsupportedFirstFlightCommittedTicks']=={'ridge6':320,'ridge7':320} and not h88['actualUIKit'] and not h88['actualProductGPU']
assert H((host88/'CORE-HOST-RECEIPT.json').read_bytes())==h88['localCoreHostReceiptSHA256'] and all(H((host88/n).read_bytes())==v for n,v in {**h88['rawHashes'],**h88['retainedCurrentGraphRawHashes']}.items())
# Actual full-current #90 independent source + selected Mac pixels, prior exact historical scope cross-bind.
appInputs=gpu90/'APPLE-INPUTS.json';e=json.loads(appInputs.read_bytes());assert e['candidate']==plan['eightRouteGraph'] and e['base']==BASE69 and e['currentHostRevision']==HOST88_REV and e['currentHostSHA256']==H(h88raw) and e['historicalPriorGpuRevision']==GPU_REV and e['historicalPriorGpuRunReceiptSHA256']==H(gplan.read_bytes()) and e['historicalPriorGpuRawReceiptSHA256']==H(graw.read_bytes())
assert all(e['historicalSourceEnvironments'][n]['actualEnvironmentMetal'] and not e['historicalSourceEnvironments'][n]['actualProductStockOrGhost'] and e['historicalSourceEnvironments'][n]['sourceRevision']=='f94d5e864c8f7a58cfd644943b546ace52573a73' for n in ('ember','aurora'))
pa=pair90/'PAIR-HOST-RECEIPT.json';pr=json.loads(pa.read_bytes());assert pr['sourceRevision']==GPU90_REV and pr['sourceGraph']==plan['eightRouteGraph'] and pr['originalPairTicks']==48924 and pr['originalPairSHA256']=='f020bf79c2dcab4908a882caf4c9bca3320e5b04a8b8755cb6cf3859efa47bfc' and pr['actualNativeDigitalPhysicalTwin'] and pr['actualNativeGhostSampleAndFreeze'] and pr['exactOriginalPressureAndTape'] and not pr['actualAppleGPU'] and not pr['actualUIKit'] and H(pa.read_bytes())==e['newPairedHostSHA256']
assert H((pair90/'MANIFEST.json').read_bytes())==pr['originalPairSHA256']==e['newPairSourceSHA256'] and H((pair90/'results.log').read_bytes())==pr['rawHostSHA256'] and all(H((pair90/n).read_bytes())==v for n,v in pr['fixturePins'].items())
g90Plan=gpu90/'eight-metal/RUN-RECEIPT.json';g90Raw=gpu90/'eight-metal/evidence/RECEIPT.json';g90Independent=gpu90/'eight-metal/evidence/INDEPENDENT-READBACK.json';ng=json.loads(g90Plan.read_bytes());nr=json.loads(g90Raw.read_bytes());ni=json.loads(g90Independent.read_bytes())
assert ng['revision']==GPU90_REV and ng['graph']==plan['eightRouteGraph'] and ng['flags']==routeFlags and len(ng['sourcePins'])==110 and all(roster[n]==v for n,v in ng['sourcePins'].items()) and ng['exactEncoding']=='b6b93385a209464d0818a198dbce707a0b5b9e154cc169a7587db1655616cd49' and ng['actualGPU'] and ng['actualProofSHA256']==H(g90Raw.read_bytes()) and ng['independentReadbackSHA256']==H(g90Independent.read_bytes()) and ng['historicalEvidenceSHA256']==H(appInputs.read_bytes())
assert nr['actualMetal'] and nr['routes']==8 and nr['orchardActualDigitalTicks']==11013 and (nr['orchardSeamBefore'] or nr['orchardSeamAfter']) and not any(nr[k]for k in ('actualStage','actualUIKit','actualPresentation','physicalIPhone')) and [r['route']for r in nr['newRoutes']]==[6,7] and [r['actualDigitalTicks']for r in nr['newRoutes']]==[12086,12406] and all(x['actualPhysicalTwin'] and x['visible'] and (x['seamBefore'] or x['seamAfter']) and x['stockRows']>=4 for x in nr['newRoutes'])
assert ni['actualGPUReadbacksVerified'] and ni['routes']==8 and ni['actualVisibleNewGhostDepth'] and ni['actualNewSeamGhostDepth'] and ni['actualColorPairsVerified']==69 and ni['actualDepthPairsVerified']==25 and ni['actualStockOmissionPairsVerified']==15 and ni['rawGPUReceiptSHA256']==H(g90Raw.read_bytes()) and not ni['actualUIKit'] and not ni['physicalIPhone']
# Exact scope identity: all 110 source pins, plus no effect of the additional define in the actual prior source or generated helpers.
assert H(C(ng['sourcePins']))=='2690eba892bd53a5e8dc4437caf2c4b8086c0d6973ddc574b69153cbe09cad3d'
assert all(eightRoster[n]==roster[n]==v and b'HIGHWAY_CITY_CLOSE_CHASE_SOURCE' not in (graph/n).read_bytes() for n,v in ng['sourcePins'].items())
routes=here.parent/'downhill-ember-aurora-apple'
for n,pin in [('DigitalPairs.swift','7990a24de6aa06d29b45fe2419518bb3268b8546b9941cb13a262831c3a868e5'),('EightRouteBundleMetal.swift','bfbfe47899cd4edb648179605e7713ee1009aaa24ec44d904da146f900c3de26'),('extract-renderer.py','2c016bf94d9837bcd564e14d48c5993bd7cbb78b3a8ba600994c10b5044eb3c0')]:
    q=routes/n;assert H(q.read_bytes())==pin and b'HIGHWAY_CITY_CLOSE_CHASE_SOURCE' not in q.read_bytes(),n
# #90 supplied *typecheck only*, never a full executable. Fresh private full link below is mandatory.
sdk90Path=gpu90/'eight-sdk/SDK-RECEIPT.json';s90=json.loads(sdk90Path.read_bytes());assert s90['sourceRevision']==GPU90_REV and s90['sourceGraph']==plan['eightRouteGraph'] and s90['sourceCount']==474 and s90['flags']==routeFlags and s90['actualAppleSDKTypecheck'] and not s90['actualAppleLink'] and s90['target']=='arm64-apple-ios16.0' and s90['actualDeviceMetalCompile'] and s90['historicalEvidenceSHA256']==H(appInputs.read_bytes()) and not s90['IPA'] and not s90['actualUIKit']
for n,pin in [('EmberScene','a50b62a825a2d68b2e8efbc98d34948d76da67cf9ce418d3afe2df37d7f66950'),('AuroraScene','ad6c475e4aedbfcc7c91fb624e93492d484094cf0e6520f0bc6449fdcd0e7f81'),('DownhillGhost','90f975f97dad87021bf2b8ad073cf86d2d1307c11aad85a6e2476f5b2e426a21')]:assert s90['deviceShaderReceipts'][n]['sourceSHA256']==pin
revision=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip();assert len(revision)==40
solo=here.parent
city=verify_city_receipts(here,graph,cityCore,cityCorePortrait,cityUnion,cityUnionHost)
print('BUILD70_CURRENT_UNION_CITY_EVIDENCE_PASS',plan['candidate'],flush=True)
out.mkdir();libs={}
telemetry=os.environ['BUILD70_CITY_TIMING']
# Re-extract the original 110-input offscreen encoding from the *current* renderer; prove exact same bytes, no new flag branch. No new GPU is claimed.
encoding=out/'GeneratedProductEncoding.swift'
run_timed('verify-historical-route-encoding',120,[sys.executable,str(routes/'extract-renderer.py'),str(graph/'NativeRenderer.swift'),str(encoding)])
assert H(encoding.read_bytes())==ng['exactEncoding']=='b6b93385a209464d0818a198dbce707a0b5b9e154cc169a7587db1655616cd49' and b'HIGHWAY_CITY_CLOSE_CHASE_SOURCE' not in encoding.read_bytes()
ghost=out/'DownhillGhost.metal'
run_timed('ghost-shader-source',120,[sys.executable,str(solo/'downhill-attack-ghost-source/make-ghost-shader.py'),str(solo/'original-gameplay-downhill-apple/default-metal/ZxcMaterialShaders.metal'),str(ghost)])
shaderPins={'PearlScene':(solo/'downhill-pearl-metal/PearlScene.metal','8390d7fc5cedd593a1d90370fc9fd15270769c8cece69d659565886eea683b12'),'VioletScene':(solo/'downhill-violet-metal/VioletScene.metal','24354851ebe536b74dd73d43f6148108bb117712bc827e36eca78e43fd426144'),'OrchardScene':(solo/'downhill-orchard-source/OrchardScene.metal','01b017e6cf1459d7dc99fcc40ea938b94a2d7391851902b961d0b94e4284eae7'),'EmberScene':(solo/'downhill-ember-aurora-source/EmberScene.metal','a50b62a825a2d68b2e8efbc98d34948d76da67cf9ce418d3afe2df37d7f66950'),'AuroraScene':(solo/'downhill-ember-aurora-source/AuroraScene.metal','ad6c475e4aedbfcc7c91fb624e93492d484094cf0e6520f0bc6449fdcd0e7f81'),'DownhillGhost':(ghost,'90f975f97dad87021bf2b8ad073cf86d2d1307c11aad85a6e2476f5b2e426a21')}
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
for name,paths in [('default',[stock/n for n in stockPins]),('VioletScene',[shaderPins['VioletScene'][0]]),('OrchardScene',[shaderPins['OrchardScene'][0]]),('EmberScene',[shaderPins['EmberScene'][0]]),('AuroraScene',[shaderPins['AuroraScene'][0]]),('SaffronScene',[saffron]),('DownhillGhost',[ghost])]:
 airs=[]
 for i,p in enumerate(paths):
  a=out/f'{name}-simulator-{i}.air';run_timed('sim-metal-'+name+'-'+str(i),600,['xcrun','--sdk','iphonesimulator','metal','-c',str(p),'-o',str(a)]);airs.append(a)
 lib=out/(name+'-simulator.metallib');run_timed('sim-metallib-'+name,180,['xcrun','--sdk','iphonesimulator','metallib',*map(str,airs),'-o',str(lib)]);assert lib.read_bytes()[:4]==b'MTLB';sims[name]=H(lib.read_bytes())
 assert name not in libs or sims[name]!=libs[name]['sha256']
probePath=Path(os.environ['BUILD70_INTEL_PREFLIGHT']);probeRaw=probePath.read_bytes();probe=json.loads(probeRaw)
assert probe['actualSwiftIdentityPreBoot'] and probe['actualSimulatorBoot'] and probe['actualDeviceAndSimulatorMetalCompiler']
sdk,driver,compiler,identity=verify_toolchain(probe['swiftToolchainIdentity'],'iphoneos');assert identity==probe['swiftToolchainIdentitySHA256']
# Preserve proven r3 xcrun device full link and real optimization; verify exact selected SDK/driver/frontend files first.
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
receipt={'sourceRevision':revision,'sourceGraph':plan['candidate'],'flags':flags,'sourceCount':474,'actualAppleLink':True,'swiftToolchainIdentitySHA256':identity,'preflightSHA256':H(probeRaw),'actualVerifiedDeviceCompilerIdentity':True,'unsigned':True,'physicalIPhone':False,'executableSHA256':H(raw),'executableBytes':len(raw),'libraries':libs,'simulatorLibraries':sims,
'stockOffscreen':pl['stockOffscreen'],'citySelectedFirstFrame':pl['citySelectedFirstFrame'],'diagnosticsLinkSHA256':pl['diagnosticsLinkSHA256'],'priorBuild67LinkSHA256':H(priorLink.read_bytes()),'priorBuild67UIKitSHA256':H(priorUIKit.read_bytes()),'priorBuild67IPASHA256':'ceab5b5342fba6180b1ff0112b76519c2026d666b606225e1d78567f7a353c11','priorBuild68HostSHA256':H(h68raw),'priorGhostGPU':{'scope':ogp['graph'],'receiptSHA256':H(oldGR.read_bytes()),'runReceiptSHA256':H(oldGP.read_bytes()),'sdkReceiptSHA256':H(oldGS.read_bytes()),'sameSelectedSourceInputs':89,'actualMetal':True,'routes':5,'commands':90,'physicalIPhone':False},'city1166GPU':{'sourceGraph':cp['sourceGraph'],'receiptSHA256':H(cityProof.read_bytes()),'planSHA256':H(cityPlan.read_bytes()),'actualGPU':True,'frames':29,'physicalIPhone':False,'drawablePresented':False,'inheritedHistoricalScope':True},'orchardGPU':{'scope':gp['graph'],'evidenceRevision':GPU_REV,'receiptSHA256':H(graw.read_bytes()),'runReceiptSHA256':H(gplan.read_bytes()),'sameSelectedSourceInputs':96,'actualMetal':True,'routes':6,'commands':gr['commands'],'physicalIPhone':False,'orchardActualDigitalTicks':gr['orchardActualDigitalTicks'],'orchardSeamBefore':gr['orchardSeamBefore'],'orchardSeamAfter':gr['orchardSeamAfter']},'priorBuild69HostSHA256':H(hraw),'currentUnionCity':city,'combinedHostHistoricalScope':plan['eightRouteGraph'],'combinedHostSHA256':H(h88raw),'combinedHostEvidenceRevision':HOST88_REV,'eightRouteGPU':{'scope':ng['graph'],'evidenceRevision':GPU90_REV,'receiptSHA256':H(g90Raw.read_bytes()),'runReceiptSHA256':H(g90Plan.read_bytes()),'independentReadbackSHA256':H(g90Independent.read_bytes()),'sameSelectedSourceInputs':110,'inheritedHistoricalScope':True,'freshUnionRouteGPU':False,'unionSelectedSourceGraph':plan['candidate'],'newFlagAbsentFromAllPriorRouteGPUAndHelpers':True,'actualMetal':True,'routes':8,'commands':nr['commands'],'orchardActualDigitalTicks':nr['orchardActualDigitalTicks'],'orchardSeamBefore':nr['orchardSeamBefore'],'orchardSeamAfter':nr['orchardSeamAfter'],'newRoutes':nr['newRoutes'],'actualColorPairsVerified':ni['actualColorPairsVerified'],'actualDepthPairsVerified':ni['actualDepthPairsVerified'],'actualStockOmissionPairsVerified':ni['actualStockOmissionPairsVerified'],'actualUIKit':False,'physicalIPhone':False},'eightRouteSourcePairSHA256':pr['originalPairSHA256'],'eightRoutePairHostSHA256':H(pa.read_bytes()),'eightRoutePairTicks':pr['originalPairTicks'],'priorActualTypecheckSHA256':H(sdk90Path.read_bytes()),'priorActualTypecheckRevision':GPU90_REV,'priorAppleInputsSHA256':H(appInputs.read_bytes()),'linkRunnerArchitecture':'x86_64','deviceLinkTarget':'arm64-apple-ios16.0','actualTrialSourceHost':True,'actualTrialTouchHost':True}
(out/'LINK-RECEIPT.json').write_bytes(C(receipt));print('BUILD70_FULL_IPHONEOS_LINK_PASS',plan['candidate'],flush=True)
