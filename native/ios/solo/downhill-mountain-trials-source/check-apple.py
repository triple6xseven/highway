#!/usr/bin/env python3
"""Actual iPhoneOS SDK full combined native graph link, before private packaging."""
from pathlib import Path
import hashlib,json,struct,subprocess,sys
assert __debug__
graph,stockplan,stockproof,diagplan,diagproof,diaglink,host,pearlShader,violetShader,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
here=Path(__file__).resolve().parent
plan=json.loads((here/'GRAPH.json').read_bytes());roster={p.name:H(p.read_bytes()) for p in graph.glob('*.swift')};assert len(roster)==452 and H(C(roster))==plan['candidate']
base=graph.parent/'combined-selected';oldRoster={p.name:H(p.read_bytes())for p in base.glob('*.swift')};assert len(oldRoster)==451 and H(C(oldRoster))==plan['base']
changed=sorted(n for n,v in roster.items()if oldRoster.get(n)!=v);assert changed==plan['changed'] and all(n in roster for n in oldRoster)
flags=json.loads((here/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==len(set(flags))==75
assert not any(f in flags for f in ['HIGHWAY_NATIVE_VIOLET_UPRIGHT','HIGHWAY_NATIVE_VIOLET_PURE_ROLL'])
assert H(stockplan.read_bytes())=='0ab82028c1bcc50ee6cd659c4070de75417b1ea7feb4f1d2fdd171261d11b937' and H(stockproof.read_bytes())=='7844547df1a05f8a85ea8d01187cc0c87ce7d74ffa55d57f0992359e65116f89'
stock=json.loads(stockplan.read_bytes());proof=json.loads(stockproof.read_bytes())
assert stock['graph']==proof['graph']==plan['violet'] and stock['actualGPU'] and proof['actualAppleMac'] and proof['actualMetal'] and proof['realStockZXC'] and not proof['physicalIPhone'] and stock['actualProofSHA256']==H(stockproof.read_bytes()) and proof['drive']['ticks']==12866 and proof['drive']['station']>=2500
assert len(stock['sourcePins'])==83 and all(oldRoster[n]==v for n,v in stock['sourcePins'].items())
stockChanged=sorted(n for n,v in stock['sourcePins'].items()if roster[n]!=v);assert set(stockChanged)<=set(changed) and stockChanged==sorted(['GroundedCanyonRide.swift','GroundedFoxfireRide.swift','GroundedPearlRide.swift','GroundedRideFrameAdapter.swift','GroundedSaffronRide.swift','GroundedVioletRide.swift','GroundedZxcSportLab.swift','NativeDownhillPracticeRoute.swift','NativeDownhillPreparation.swift','NativeSoloEditionMenuPublication.swift','NativeSoloLaunchGate.swift','OriginalNativeMenuModel.swift','ZxcSportTouchBinding.swift'])
assert all(roster[n]==oldRoster[n] for n in ('NativeRenderer.swift','NativeOriginalDrivingCamera.swift','VioletRuntimeSceneRenderer.swift','VioletRenderDomain.swift','VioletRuntimePackets.swift','PearlRuntimeSceneRenderer.swift','PearlRenderDomain.swift','PearlRuntimePackets.swift','CityAsterionSceneMetal.swift','CityTrafficComposedMetal.swift','TidalSportSession.swift'))
assert H(diagplan.read_bytes())=='5ac5247335e1bc916f00506f4c6adc2da7f14020f6b996b191aeec4f81349b60' and H(diagproof.read_bytes())=='5ca11bf86094a9468f8579ab8ecb5925cee0957827661c16366aaf6feb3d17ba' and H(diaglink.read_bytes())=='2c6620351d5cd50a900c765696f7b630054f6780569fc07e6e66d797356bef03'
diag=json.loads(diagplan.read_bytes());draw=json.loads(diagproof.read_bytes());dl=json.loads(diaglink.read_bytes())
assert diag['graph']==draw['graph']==dl['graph']==plan['diagnostics'] and dl['actualUnsignedARM64'] and dl['actualAppleSDK'] and len(dl['flags'])==72 and not dl['physicalIPhone']
assert draw['actualMetal'] and draw['scope']==147 and not draw['physicalIPhone'] and not draw['actualPresentation'] and draw['frames'][0]['nonBlack']>400000 and all(f['terminal'] and not f['actualPresentation'] for f in draw['frames'])
assert len(draw['frames'])==(2 if draw['realLayerAvailable'] else 1)
for n in plan['diagnosticsOwners']:
 if n in diag['actualSwiftPins']:assert roster[n]==diag['actualSwiftPins'][n]
h=json.loads(host.read_bytes());assert h['sourceGraph']==plan['candidate'] and h['allSevenPB'] and h['actualTrialsHost'] and h['digitalTrialTouch'] and h['originalTrialTicks']==207999 and h['originalAttackReplays']==12 and h['originalSlideCases']==5 and h['priorBaseGraph']==plan['base']
shaderPins={'PearlScene':(pearlShader,'8390d7fc5cedd593a1d90370fc9fd15270769c8cece69d659565886eea683b12'),'VioletScene':(violetShader,'24354851ebe536b74dd73d43f6148108bb117712bc827e36eca78e43fd426144')}
out.mkdir();libs={}
for name,(p,pin) in shaderPins.items():
 assert H(p.read_bytes())==pin
 subprocess.run(['xcrun','--sdk','iphoneos','metal','-c','-mios-version-min=16.0',str(p),'-o',str(out/(name+'.air'))],check=True)
 lib=out/(name+'.metallib');subprocess.run(['xcrun','--sdk','iphoneos','metallib',str(out/(name+'.air')),'-o',str(lib)],check=True);raw=lib.read_bytes();assert raw[:4]==b'MTLB'
 libs[name]={'sha256':H(raw),'bytes':len(raw),'shaderSHA256':pin}
# Separate real simulator-compatible build of the exact same Violet source:
# only the view fixture loads it; never put simulator AIR in the device IPA.
sim=out/'VioletScene-simulator.metallib'
subprocess.run(['xcrun','--sdk','iphonesimulator','metal','-c',str(violetShader),'-o',str(out/'VioletScene-simulator.air')],check=True)
subprocess.run(['xcrun','--sdk','iphonesimulator','metallib',str(out/'VioletScene-simulator.air'),'-o',str(sim)],check=True)
assert sim.read_bytes()[:4]==b'MTLB'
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
receipt={'sourceRevision':revision,'sourceGraph':plan['candidate'],'flags':flags,'sourceCount':452,'actualAppleLink':True,'unsigned':True,'physicalIPhone':False,'executableSHA256':H(raw),'executableBytes':len(raw),'libraries':libs,'violetSimulatorLibrarySHA256':H(sim.read_bytes()),'violetSimulatorShaderSHA256':shaderPins['VioletScene'][1],
 'stockOffscreen':{'sourceGraph':stock['graph'],'baseSourceCount':83,'unchangedSourceCount':83-len(stockChanged),'changedNonVisualOwners':stockChanged,'inheritedFromBuild66':True,'receiptSHA256':H(stockproof.read_bytes()),'actualAppleGPU':True,'physicalIPhone':False},
 'citySelectedFirstFrame':{'sourceGraph':draw['graph'],'receiptSHA256':H(diagproof.read_bytes()),'actualAppleGPU':True,'realLayerAvailable':draw['realLayerAvailable'],'oldRawUsageAccepted':draw['frames'][-1]['oldRawUsageAccepted'],'actualPresentation':False,'physicalIPhone':False},'diagnosticsLinkSHA256':H(diaglink.read_bytes()),'combinedHostSHA256':H(host.read_bytes()),'actualTrialSourceHost':True,'actualTrialTouchHost':True}
(out/'LINK-RECEIPT.json').write_bytes(C(receipt));print('MOUNTAIN_TRIALS_ACTUAL_IPHONEOS_LINK_PASS',plan['candidate'],flush=True)
