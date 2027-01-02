#!/usr/bin/env python3
"""Exact R5 + qualified #83 source overlays; private eight-route selection only. No package/activation."""
from pathlib import Path
import hashlib,json,re,shutil,sys
assert __debug__ and len(sys.argv)==7
base,native,render,sourceLane,baseFlags,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
def roster(root):
 return {p.name:H(p.read_bytes()) for p in root.iterdir() if p.is_file() and not p.is_symlink() and p.suffix=='.swift'}
old=roster(base);assert len(old)==len(list(base.iterdir()))==460 and H(C(old))=='0c8ff2d1d95acb78b86325871607f1e0360c3ee937f948df34adefd641604207'
np=(sourceLane/'NATIVE-GRAPH.json').read_bytes();rp=(sourceLane/'RENDER-GRAPH.json').read_bytes()
assert H(np)=='2663eb82be410e204c367c147934b0e14168e8dd291b1b9b9473fada89b775e6' and H(rp)=='eb9ff0bb10f1311479079ee9db405a6a16cb2d065278ea81e9c5f3f8db13df50'
nplan=json.loads(np);rplan=json.loads(rp);assert nplan['base']==H(C(old)) and nplan['productActivation'] is False
assert len(roster(native))==len(list(native.iterdir()))==10 and roster(native)==nplan['privateLeaves']
assert len(roster(render))==len(list(render.iterdir()))==9 and roster(render)==rplan
flagsraw=baseFlags.read_bytes();assert H(flagsraw)=='513f7c7c19499adb53a486152adad9f72fff20f15bc83596214d787ec59a6022';flags=json.loads(flagsraw);assert len(flags)==len(set(flags))==79
routeFlags=['HIGHWAY_NATIVE_EMBER_ROUTE','HIGHWAY_NATIVE_EMBER_PERIODIC_RENDER','HIGHWAY_NATIVE_AURORA_ROUTE','HIGHWAY_NATIVE_AURORA_PERIODIC_RENDER'];assert not set(flags)&set(routeFlags)
assert not any(f in flags for f in ('HIGHWAY_NATIVE_ORCHARD_UPRIGHT','HIGHWAY_NATIVE_ORCHARD_PURE_ROLL','HIGHWAY_NATIVE_VIOLET_UPRIGHT','HIGHWAY_NATIVE_VIOLET_PURE_ROLL'))
rows=[(6,'Ember','Ember Circuit'),(7,'Aurora','Last Aurora')]
def nominal(s,index,name,title):
 return s.replace('HIGHWAY_NATIVE_ORCHARD','HIGHWAY_NATIVE_'+name.upper()).replace('Cloud Orchard',title).replace('Orchard',name).replace('orchard',name.lower()).replace('ridge5','ridge'+str(index)).replace('route.index==5','route.index=='+str(index)).replace('p.index==5','p.index=='+str(index)).replace('index:5,layout','index:'+str(index)+',layout').replace('if index==5{return true}',f'if index=={index}{{return true}}')
def precise(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b,1)
def branch(s):
 lines=s.splitlines(keepends=True);starts=[];i=0
 while i<len(lines):
  if re.match(r'^\s*#if HIGHWAY_NATIVE_ORCHARD_ROUTE(?:\s*&& HIGHWAY_NATIVE_ORCHARD_PERIODIC_RENDER)?\s*$',lines[i]):
   n=1;j=i+1
   while j<len(lines):
    z=lines[j].strip()
    if z.startswith('#if '):n+=1
    elif z=='#endif':
     n-=1
     if n==0:break
    j+=1
   assert n==0
   starts.append((i,j));i=j+1
  else:i+=1
 assert starts
 for i,j in reversed(starts):
  b=''.join(lines[i:j+1]);lines[j+1:j+1]=[nominal(b,*row) for row in rows]
 return ''.join(lines),len(starts)
shutil.copytree(base,out)
for p in native.iterdir():shutil.copyfile(p,out/p.name)
for p in render.iterdir():
 if p.name.startswith(('Ember','Aurora')):shutil.copyfile(p,out/p.name)
# Independent source witnesses omitted actual Stage-only state and package preflight. Restore the exact existing Orchard contracts, scoped to each original route.
src=(base/'OrchardRuntimePackets.swift').read_text();i=src.index('    static func make(state:');j=src.index('    static func validate',i)
pre=(base/'OrchardRuntimeSceneRenderer.swift').read_text();a=pre.index('    /// Real bundle preflight:');b=pre.index('    func draw(',a)
for index,name,title in rows:
 p=out/(name+'RuntimePackets.swift');s=p.read_text();i2=s.index('    static func validate');assert '    static func make(state:' not in s;p.write_text(s[:i2]+nominal(src[i:j],index,name,title)+s[i2:])
 p=out/(name+'RuntimeSceneRenderer.swift');s=p.read_text();i2=s.index('    func draw(');assert 'static func packageResourcesReady' not in s and 'static func load(device:' not in s;p.write_text(s[:i2]+nominal(pre[a:b],index,name,title)+s[i2:])
for name,count in {'GroundedFullSceneProjection.swift':7,'NativeRenderer.swift':3,'CanyonModeStageController.swift':1,'NativeSoloLaunchGate.swift':4,'NativeSoloEditionMenuPublication.swift':2,'OriginalNativeMenuModel.swift':1,'NativeDownhillPreparation.swift':1,'NativeOriginalDrivingCamera.swift':1}.items():
 p=out/name;s,n=branch(p.read_text());assert n==count,(name,n,count);p.write_text(s)
# Menu publication uses the existing real resource-ready checks independently; false means one route only is not offered.
p=out/'NativeSoloEditionMenuPublication.swift';s=p.read_text();s=precise(s,'    private let orchardResourcesReady:Bool','    private let orchardResourcesReady:Bool\n    private let emberResourcesReady:Bool\n    private let auroraResourcesReady:Bool');s=precise(s,'orchardResourcesReady:Bool=false){','orchardResourcesReady:Bool=false,emberResourcesReady:Bool=false,auroraResourcesReady:Bool=false){');s=precise(s,'self.orchardResourcesReady=orchardResourcesReady}','self.orchardResourcesReady=orchardResourcesReady;self.emberResourcesReady=emberResourcesReady;self.auroraResourcesReady=auroraResourcesReady}');p.write_text(s)
# Keep old compile configurations. New routes are admitted only when their respective real installed resources are verified.
p=out/'UnifiedNativeModeApplication.swift';s=p.read_text();start='        #if HIGHWAY_NATIVE_ORCHARD_ROUTE && HIGHWAY_NATIVE_VIOLET_ROUTE && HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE\n';assert s.count(start)==1;i=s.index(start);j=s.index('        #elseif',i);oldBranch=s[i:j];body=oldBranch[len(start):];assert body.count('orchardResourcesReady:OrchardRuntimeSceneRenderer.packageResourcesReady()')==1
branches=[]
for specs in [(('EMBER','Ember'),('AURORA','Aurora')),(('EMBER','Ember'),),(('AURORA','Aurora'),)]:
 flag=' && '.join('HIGHWAY_NATIVE_'+n+'_ROUTE' for n,_ in specs);header=start.replace('#if ','#if '+flag+' && ' if not branches else '#elseif '+flag+' && ');call=body.rstrip();assert call.endswith(')');call=call[:-1]+''.join(','+name.lower()+'ResourcesReady:'+name+'RuntimeSceneRenderer.packageResourcesReady()' for _,name in specs)+')\n';branches.append(header+call)
s=s[:i]+''.join(branches)+oldBranch.replace('#if ','#elseif ',1)+s[j:];p.write_text(s)
# No modifications to City camera, Saltglass, Academy or other product source. No witness-only helper enters product selection.
new=roster(out);delta={n:h for n,h in new.items() if old.get(n)!=h};assert len(new)==len(list(out.iterdir()))==474 and set(old)<=set(new)
allowed=set(nplan['privateLeaves'])|{n for n in rplan if n.startswith(('Ember','Aurora'))}|{'GroundedFullSceneProjection.swift','NativeRenderer.swift','CanyonModeStageController.swift','NativeSoloLaunchGate.swift','NativeSoloEditionMenuPublication.swift','OriginalNativeMenuModel.swift','NativeDownhillPreparation.swift','NativeOriginalDrivingCamera.swift','UnifiedNativeModeApplication.swift'}
assert set(delta)==allowed,(sorted(set(delta)-allowed),sorted(allowed-set(delta)))
assert not any(n.startswith(('City','Academy','Saltglass','Exact')) for n in delta)
assert roster(base)==old
print(json.dumps({'base':H(C(old)),'candidate':H(C(new)),'leaves':len(new),'changed':delta,'flags':flags+routeFlags,'sourcePR83':'f94d5e864c8f7a58cfd644943b546ace52573a73','productActivation':False},sort_keys=True,separators=(',',':')))
