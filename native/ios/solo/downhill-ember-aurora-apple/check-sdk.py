#!/usr/bin/env python3
"""Full actual Apple ARM64 iPhoneOS SDK typecheck and genuine device Metal compilation; no link/IPA/UI claims."""
import hashlib,json,platform,re,struct,subprocess,sys,pathlib,shutil
assert __debug__ and len(sys.argv)==4 and platform.system()=='Darwin' and platform.machine()=='x86_64'
graph,proof,out=map(lambda p:pathlib.Path(p).resolve(),sys.argv[1:]);assert not out.exists();out.mkdir()
here=pathlib.Path(__file__).resolve().parent;H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();r={p.name:H(p.read_bytes())for p in graph.glob('*.swift')};assert len(r)==len(list(graph.iterdir()))==474 and H(C(r))=='e67e4b191d2678fa8534adbc0f4252d1bc8be2a9b6a0fb8fd0dfb34ee5054d78'
f=json.loads((here/'PRODUCT-FLAGS.json').read_bytes());assert len(f)==len(set(f))==83;prior=json.loads(proof.read_bytes());assert prior['candidate']==H(C(r)) and not prior['actualCurrentSDK']
rev=subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD'],text=True).strip();assert re.fullmatch('[a-f0-9]{40}',rev)
sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip();assert pathlib.Path(sdk).is_dir()
compiler=subprocess.check_output(['xcrun','--sdk','iphoneos','swiftc','--version'],text=True).strip();cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),*[a for flag in f for a in ('-D',flag)],*map(str,sorted(graph.glob('*.swift'))),'-typecheck'];subprocess.run(cmd,check=True)
shaders={name:(here.parent/'downhill-ember-aurora-source'/(name+'.metal'),pin)for name,pin in [('EmberScene','a50b62a825a2d68b2e8efbc98d34948d76da67cf9ce418d3afe2df37d7f66950'),('AuroraScene','ad6c475e4aedbfcc7c91fb624e93492d484094cf0e6520f0bc6449fdcd0e7f81')]}
ghost=out/'DownhillGhost.metal';subprocess.run([sys.executable,str(here.parent/'downhill-attack-ghost-source/make-ghost-shader.py'),str(here.parent/'original-gameplay-downhill-apple/default-metal/ZxcMaterialShaders.metal'),str(ghost)],check=True);shaders['DownhillGhost']=(ghost,'90f975f97dad87021bf2b8ad073cf86d2d1307c11aad85a6e2476f5b2e426a21');libs={}
for name,(source,pin) in shaders.items():
 assert H(source.read_bytes())==pin
 air=out/(name+'.air');lib=out/(name+'.metallib');subprocess.run(['xcrun','--sdk','iphoneos','metal','-c','-mios-version-min=16.0',str(source),'-o',str(air)],check=True);subprocess.run(['xcrun','--sdk','iphoneos','metallib',str(air),'-o',str(lib)],check=True);b=lib.read_bytes()
 assert b[:4]==b'MTLB' and len(b)>=88 and struct.unpack_from('<Q',b,16)[0]==len(b) and struct.unpack_from('<HH',b,12)==(16,0) and not re.search(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios[0-9]+\.[0-9]+(?:\.[0-9]+)?-simulator',b)
 builds=re.findall(rb'air64(?:_[A-Za-z0-9]+)?-apple-ios([0-9]+)\.([0-9]+)(?:\.([0-9]+))?',b);assert builds and all(tuple(int(v or b'0')for v in x)==(16,0,0)for x in builds)
 libs[name]={'sha256':H(b),'bytes':len(b),'sourceSHA256':pin};air.unlink();lib.unlink()
ghost.unlink();shutil.rmtree(out/'sdk-cache',ignore_errors=True)
receipt={'sourceRevision':rev,'sourceGraph':H(C(r)),'sourceCount':474,'flags':f,'actualAppleSDKTypecheck':True,'actualAppleLink':False,'target':'arm64-apple-ios16.0','runnerArchitecture':'x86_64','swiftCompiler':compiler,'actualDeviceMetalCompile':True,'deviceShaderReceipts':libs,'historicalEvidenceSHA256':H(proof.read_bytes()),'actualUIKit':False,'actualStage':False,'physicalIPhone':False,'IPA':False,'productActivation':False};(out/'SDK-RECEIPT.json').write_bytes(C(receipt));print('EIGHT_ROUTE_ACTUAL_IPHONEOS_SDK_TYPECHECK_AND_DEVICE_SHADERS_PASS',H(C(r)))
