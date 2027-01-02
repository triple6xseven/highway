#!/usr/bin/env python3
"""Join Pearl to the existing native owner graph without activating an installed product."""
from pathlib import Path
import hashlib,json,re,sys
assert __debug__
base,physics,render,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes()) for p in base.iterdir() if p.is_file()and p.suffix=='.swift'}
assert len(files)==435 and H(C(files))=='c8fef4c43d3218bd19638280945938255344a0ff47efd4fbf842c1f7ace48df3'
# Duplicate only exact conditional branches for the SAME existing owner; not a new app/session.
def pearl(s):
 return s.replace('HIGHWAY_NATIVE_FOXFIRE','HIGHWAY_NATIVE_PEARL').replace('Foxfire','Pearl').replace('foxfire','pearl').replace('ridge2','ridge3').replace('Foxfire Steps','Pearl Viaduct').replace('Pearl Steps','Pearl Viaduct').replace('index==2','index==3').replace('index:2','index:3').replace('foxfire=2','pearl=3').replace('pearl=2','pearl=3')
def add_blocks(s):
 # Preserve nested flags and indentation; unrelated compound camera/setup blocks are not touched.
 lines=s.splitlines(keepends=True);result=[];i=0
 while i<len(lines):
  l=lines[i]
  if re.match(r'^\s*#if HIGHWAY_NATIVE_FOXFIRE_ROUTE(?:\s*&& HIGHWAY_NATIVE_FOXFIRE_PERIODIC_RENDER)?\s*$',l):
   j=i+1;depth=1
   while depth:
    x=lines[j].strip();depth+=x.startswith('#if ');depth-=x=='#endif';j+=1
   chunk=''.join(lines[i:j]);result.extend([chunk,pearl(chunk)]);i=j
  else:result.append(l);i+=1
 return ''.join(result)
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
changed={}
for n in ['NativeDownhillPracticeRoute','NativeDownhillPreparation','NativeSoloLaunchGate','OriginalNativeMenuModel','GroundedFullSceneProjection','NativeRenderer','NativeSoloEditionMenuPublication','NativeOriginalDrivingCamera']:
 p=base/(n+'.swift');old=p.read_text();new=add_blocks(old);assert new!=old,n
 if n=='NativeOriginalDrivingCamera':new=exact(new,'case .pearl:return self','case .pearl:return .chase')
 if n=='NativeSoloEditionMenuPublication':
  new=exact(new,'    private let foxfireResourcesReady:Bool','    private let foxfireResourcesReady:Bool\n    private let pearlResourcesReady:Bool')
  new=exact(new,'foxfireResourcesReady:Bool=false){','foxfireResourcesReady:Bool=false,pearlResourcesReady:Bool=false){')
  new=exact(new,'self.foxfireResourcesReady=foxfireResourcesReady}','self.foxfireResourcesReady=foxfireResourcesReady;self.pearlResourcesReady=pearlResourcesReady}')
 changed[p.name]=new
# Initial frame must use actual existing committed snapshot (not private tape replay).
packets=pearl((base/'FoxfireRuntimePackets.swift').read_text());assert 'static func make(state:GroundedRideFrameState' in packets and '.pearl' in packets
changed['PearlRuntimePackets.swift']=packets
# Reuse the qualified private shader/data renderer, restore the actual stock-reference + package preflight.
raw=(render/'PearlRuntimeSceneRenderer.swift').read_text();orig=(base/'FoxfireRuntimeSceneRenderer.swift').read_text();a=orig.index('    /// Real bundle preflight:');b=orig.index('    func draw(',a);load=pearl(orig[a:b]);raw=exact(raw,'    func draw(',load+'    func draw(')
changed['PearlRuntimeSceneRenderer.swift']=raw
changed['PearlRenderDomain.swift']=(render/'PearlRenderDomain.swift').read_text()
for n in ['GroundedPassSession','GroundedPearlRide','PearlPassRoute','PearlRailContact','PearlRouteData.generated']:
 changed[n+'.swift']=(physics/(n+'.swift')).read_text()
# Pearl intentionally remains grounded and chase-only. The existing qualified unrestricted routes keep their flight flags.
p=base/'CanyonModeStageController.swift';s=p.read_text();needle='        let candidate=ResourceSlot(generation);slot=candidate'
s=exact(s,needle,'        #if HIGHWAY_NATIVE_PEARL_ROUTE\n        if practiceRoute == .pearl && generation.mode != .zxcSportPractice {\n            apply(coordinator.prepared(generation,result:.failed(.invalidScene)));return\n        }\n        #endif\n'+needle);changed[p.name]=s
p=base/'UnifiedNativeModeApplication.swift';s=p.read_text();needle='        #if HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE\n        menuPublication='
s=exact(s,needle,'        #if HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE\n        menuPublication=NativeSoloEditionMenuPublication(build:identity,saffronResourcesReady:SaffronRuntimeSceneRenderer.packageResourcesReady(),foxfireResourcesReady:FoxfireRuntimeSceneRenderer.packageResourcesReady(),pearlResourcesReady:PearlRuntimeSceneRenderer.packageResourcesReady())\n        #elseif HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE\n        menuPublication=');changed[p.name]=s
# This graph is private candidate code, no flags, resource manifest or release changes to prior product.
out.mkdir()
for p in base.iterdir():(out/p.name).write_bytes(p.read_bytes())
for n,s in changed.items():(out/n).write_text(s)
new={p.name:H(p.read_bytes())for p in out.iterdir()};assert len(new)==442 and {p.name:H(p.read_bytes())for p in base.iterdir()}==files
assert set(changed)=={n for n in set(files)|set(new) if files.get(n)!=new.get(n)}
print('PEARL_EXISTING_STAGE_CANDIDATE_GRAPH',H(C(new)),len(new),json.dumps(sorted(changed)), 'productActivation=false')
