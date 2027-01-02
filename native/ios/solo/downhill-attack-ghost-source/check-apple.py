#!/usr/bin/env python3
"""Actual iPhoneOS SDK + separate device Metal compilation; no IPA/artifact binary."""
import hashlib,json,subprocess,sys
from pathlib import Path
here=Path(__file__).resolve().parent
graph,out=map(Path,sys.argv[1:]);assert not out.exists();out.mkdir()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
pinned=json.loads((here/'GRAPH.json').read_bytes());roster={p.name:H(p.read_bytes()) for p in graph.glob('*.swift')};assert len(roster)==453 and H(C(roster))==pinned['candidate']
flags=json.loads((here.parent/'downhill-mountain-trials-source/PRODUCT-FLAGS.json').read_bytes())+['HIGHWAY_NATIVE_ATTACK_GHOST'];assert len(flags)==len(set(flags))==76
shader=out/'DownhillGhost.metal'
subprocess.run([sys.executable,str(here/'make-ghost-shader.py'),str(here.parent/'original-gameplay-downhill-apple/default-metal/ZxcMaterialShaders.metal'),str(shader)],check=True)
assert H(shader.read_bytes())=='90f975f97dad87021bf2b8ad073cf86d2d1307c11aad85a6e2476f5b2e426a21'
libs={}
for platform in ('iphoneos','iphonesimulator'):
 air=out/(platform+'.air');lib=out/(platform+'.metallib');args=['-mios-version-min=16.0'] if platform=='iphoneos' else []
 subprocess.run(['xcrun','--sdk',platform,'metal','-c',*args,str(shader),'-o',str(air)],check=True)
 subprocess.run(['xcrun','--sdk',platform,'metallib',str(air),'-o',str(lib)],check=True)
 raw=lib.read_bytes();assert raw[:4]==b'MTLB';libs[platform]=H(raw)
sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip();exe=out/'HighwayNative'
subprocess.run(['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-name','HighwayNative','-swift-version','5','-parse-as-library','-module-cache-path',str(out/'sdk-cache'),*[a for flag in flags for a in ('-D',flag)],*map(str,sorted(graph.glob('*.swift'))),'-O','-whole-module-optimization','-emit-executable','-Xlinker','-no_adhoc_codesign','-o',str(exe)],check=True)
assert exe.read_bytes()[:4]==b'\xcf\xfa\xed\xfe'
(out/'SDK-RECEIPT.json').write_bytes(C({'sourceGraph':pinned['candidate'],'actualAppleLink':True,'deviceShader':libs['iphoneos'],'simulatorShader':libs['iphonesimulator'],'physicalIPhone':False,'IPA':False}))
