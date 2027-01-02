#!/usr/bin/env python3
"""Compile/link actual 443-leaf native candidate; a local PB is not a release or IPA."""
from pathlib import Path
import hashlib,json,struct,subprocess,sys
assert __debug__
stage,qualification,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
leaves=sorted(stage.glob('*.swift'));roster={p.name:H(p.read_bytes())for p in leaves};assert len(leaves)==443 and H(C(roster))=='db5e29d72aa7cc8e5425bb1ef8dbb948c8a20ec50b0751f0cd55e83fffedbb0c'
flags=json.loads((qualification/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==65 and len(set(flags))==65
flags+=['HIGHWAY_NATIVE_PEARL_ROUTE','HIGHWAY_NATIVE_PEARL_PERIODIC_RENDER','HIGHWAY_NATIVE_PRACTICE_PB'];assert len(set(flags))==68
out.mkdir();sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip();exe=out/'HighwayNative'
cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),*[a for flag in flags for a in ('-D',flag)],*map(str,leaves),'-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign','-o',str(exe)]
subprocess.run(cmd,check=True);raw=exe.read_bytes();magic,cpu,sub,kind,count,size,flagsword,res=struct.unpack_from('<8I',raw);assert magic==0xfeedfacf and cpu==0x0100000c and kind==2 and size<=len(raw)-32
index=32;build=[]
for _ in range(count):
 c,sz=struct.unpack_from('<II',raw,index);assert sz>=8 and index+sz<=32+size and c!=0x1d
 if c==0x32:build.append(struct.unpack_from('<III',raw,index+8))
 index+=sz
assert index==32+size and len(build)==1 and build[0][0]==2 and build[0][1]==0x00100000
receipt={'sourceGraph':H(C(roster)),'sourceCount':443,'flags':flags,'actualAppleLink':True,'executableSHA256':H(raw),'executableBytes':len(raw),'unsigned':True,'productActivation':False,'physicalIPhone':False,'actualUIKitStage':False,'actualGPU':False,'noIPA':True}
(out/'LINK-RECEIPT.json').write_bytes(C(receipt));print('PRACTICE_PB_FULL_REAL_IPHONEOS_LINK_PASS',receipt['sourceGraph'],len(leaves),flush=True)
