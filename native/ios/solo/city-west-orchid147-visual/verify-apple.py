#!/usr/bin/env python3
"""Independent receipt and raw color/depth validation of actual Mac offscreen frames."""
from pathlib import Path
import hashlib,json,math,struct,subprocess,sys,array
assert __debug__
here=Path(__file__).resolve().parent;source,resources,tapes,actual,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists();out.mkdir()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
plan=json.loads((here/'SOURCE-GRAPH.json').read_bytes());r=json.loads((actual/'RECEIPT.json').read_bytes());assert r['graph']==plan['candidate'] and r['actualApple'] and r['actualGPU'] and not r['physicalIPhone'] and not r['drawablePresented'] and r['productSelection']==144 and r['newOwners']==[110,111,112] and r['completedGPUCommands']==26 and r['negative1166']==1 and r['staleRefusals']==3 and r['recoverOwners']==[111,112]
fs=r['frames'];assert len(fs)==26 and len({(f['route'],f['label'])for f in fs})==26 and len({f['actualSource'] for f in fs})==26 and len({f['actualCamera'] for f in fs})==26
expected={'west-three-orchid-final':set(map(str,[0,9565,9566,9699,9700,9791,9882,9883,10665,10666,10667,11382,11383,11653,11922]))|{'recover'},'west-stem-contact':set(map(str,[0,9700,9883,11607,11608]))|{'recover'},'west-other-stem-contact':set(map(str,[0,9700,9883,11563]))}
for route,labels in expected.items():assert {f['label']for f in fs if f['route']==route}==labels
names=set();rows=[]
for f in fs:
 assert f['actualTerminal'] and not f['physicalDisplay'] and f['owner'] in f['physical'] and len(f['physical'])<=4 and len(f['counts'])==13 and f['counts'][0]>0 and f['counts'][1]==len(f['facade']) and f['counts'][6]>=5 and f['counts'][7]==1
 planes=[]
 for kind in ('color','depth'):
  n=f[kind];assert Path(n).name==n and n not in names and n.endswith('-'+kind+'.bin');names.add(n);p=actual/n;assert p.is_file()and not p.is_symlink();b=p.read_bytes();assert len(b)==986*455*4 and H(b)==f[kind+'SHA'];planes.append(b)
 c,z=planes;nonblack=sum(bool(c[i]or c[i+1]or c[i+2])for i in range(0,len(c),4));depth=array.array('f');depth.frombytes(z)
 if sys.byteorder!='little':depth.byteswap()
 assert all(math.isfinite(x)and 0<=x<=1 for x in depth);covered=sum(x<1 for x in depth);assert nonblack==f['nonBlack']>0 and covered==f['coveredDepth']>0
 rows.append({'route':f['route'],'label':f['label'],'owner':f['owner'],'colorSHA':f['colorSHA'],'depthSHA':f['depthSHA'],'coveredDepth':covered,'nonblack':nonblack})
assert {p.name for p in actual.iterdir()}==names|{'RECEIPT.json'}
clean=[f for f in fs if f['route']=='west-three-orchid-final'and f['owner']in(110,111,112)];framepath=out/'ACTUAL-CLEAN-FRAMES.json';framepath.write_bytes(C(clean))
subprocess.run(['node',str(here/'verify-original-frames.mjs'),str(source),str(resources),str(tapes/'west-three-orchid-final.json'),str(framepath),str(out/'ORIGINAL-FRAMES-RECEIPT.json'),plan['candidate'],'apple'],check=True)
proof={'sourceGraph':plan['candidate'],'actualApple':True,'actualGPU':True,'physicalIPhone':False,'drawablePresented':False,'productActivation':False,'nativeSharedColorDepthFrames':len(rows),'originalSourceIndependentWindowReceiptSHA256':H((out/'ORIGINAL-FRAMES-RECEIPT.json').read_bytes()),'actualSourceReceiptSHA256':H((actual/'RECEIPT.json').read_bytes()),'rows':rows};(out/'VERIFIED-APPLE.json').write_bytes(C(proof));print('WEST147_APPLE_RAW_AND_ORIGINAL_WINDOWS_PASS',len(rows))
