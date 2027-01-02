#!/usr/bin/env python3
"""Join Violet to the existing native owner graph without activating an installed product."""
from pathlib import Path
import hashlib,json,re,sys
assert __debug__
base,physics,render,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes()) for p in base.iterdir() if p.is_file()and p.suffix=='.swift'}
assert len(files)==443 and H(C(files))=='2f8fdc2845c85de4d01c641d1b1312dfd40b0a13c600dd7b84027303738e4a8a'
# Duplicate only exact conditional branches for the SAME existing owner; not a new app/session.
def violet(s):
 return s.replace('HIGHWAY_NATIVE_PEARL','HIGHWAY_NATIVE_VIOLET').replace('Pearl Viaduct','Violet Fang').replace('Pearl','Violet').replace('pearl','violet').replace('ridge3','ridge4').replace('index==3','index==4').replace('index:3','index:4').replace('violet=3','violet=4')
def add_blocks(s):
 # Preserve nested flags and indentation; unrelated compound camera/setup blocks are not touched.
 lines=s.splitlines(keepends=True);result=[];i=0
 while i<len(lines):
  l=lines[i]
  if re.match(r'^\s*#if HIGHWAY_NATIVE_PEARL_ROUTE(?:\s*&& HIGHWAY_NATIVE_PEARL_PERIODIC_RENDER)?\s*$',l):
   j=i+1;depth=1
   while depth:
    x=lines[j].strip();depth+=x.startswith('#if ');depth-=x=='#endif';j+=1
   chunk=''.join(lines[i:j]);result.extend([chunk,violet(chunk)]);i=j
  else:result.append(l);i+=1
 return ''.join(result)
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
changed={}
for n in ['NativeDownhillPracticeRoute','NativeDownhillPreparation','NativeSoloLaunchGate','OriginalNativeMenuModel','GroundedFullSceneProjection','NativeRenderer','NativeSoloEditionMenuPublication','NativeOriginalDrivingCamera']:
 p=base/(n+'.swift');old=p.read_text();new=add_blocks(old);assert new!=old,n
 if n=='NativeOriginalDrivingCamera':assert new.count('case .violet:return .chase')==1
 if n=='NativeSoloEditionMenuPublication':
  new=exact(new,'    private let pearlResourcesReady:Bool','    private let pearlResourcesReady:Bool\n    private let violetResourcesReady:Bool')
  new=exact(new,'pearlResourcesReady:Bool=false){','pearlResourcesReady:Bool=false,violetResourcesReady:Bool=false){')
  new=exact(new,'self.pearlResourcesReady=pearlResourcesReady}','self.pearlResourcesReady=pearlResourcesReady;self.violetResourcesReady=violetResourcesReady}')
 changed[p.name]=new
# Initial frame must use actual existing committed snapshot (not private tape replay).
packets=violet((base/'PearlRuntimePackets.swift').read_text());assert 'static func make(state:GroundedRideFrameState' in packets and '.violet' in packets
changed['VioletRuntimePackets.swift']=packets
# Reuse the qualified private shader/data renderer, restore the actual stock-reference + package preflight.
raw=(render/'VioletRuntimeSceneRenderer.swift').read_text();orig=(base/'PearlRuntimeSceneRenderer.swift').read_text();a=orig.index('    /// Real bundle preflight:');b=orig.index('    func draw(',a);load=violet(orig[a:b]);load=exact(load,'        return true\n    }','        guard let device=MTLCreateSystemDefaultDevice(),let lib=try? device.makeLibrary(URL:u),lib.makeFunction(name:"violetSkyFragment") != nil else{return false}\n        return true\n    }')
raw=exact(raw,'    func draw(',load+'    func draw(')
changed['VioletRuntimeSceneRenderer.swift']=raw
changed['VioletRenderDomain.swift']=(render/'VioletRenderDomain.swift').read_text()
for n in ['GroundedPassSession','GroundedVioletRide','VioletPassRoute','VioletRailContact','VioletRouteData.generated']:
 changed[n+'.swift']=(physics/(n+'.swift')).read_text()
# Violet intentionally remains grounded and chase-only. The existing qualified unrestricted routes keep their flight flags.
p=base/'CanyonModeStageController.swift';s=p.read_text();needle='        let candidate=ResourceSlot(generation);slot=candidate'
s=exact(s,needle,'        #if HIGHWAY_NATIVE_VIOLET_ROUTE\n        if practiceRoute == .violet && generation.mode != .zxcSportPractice {\n            apply(coordinator.prepared(generation,result:.failed(.invalidScene)));return\n        }\n        #endif\n'+needle);changed[p.name]=s
p=base/'UnifiedNativeModeApplication.swift';s=p.read_text();needle='        #if HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE\n        menuPublication='
s=exact(s,needle,'        #if HIGHWAY_NATIVE_VIOLET_ROUTE && HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE\n        menuPublication=NativeSoloEditionMenuPublication(build:identity,saffronResourcesReady:SaffronRuntimeSceneRenderer.packageResourcesReady(),foxfireResourcesReady:FoxfireRuntimeSceneRenderer.packageResourcesReady(),pearlResourcesReady:PearlRuntimeSceneRenderer.packageResourcesReady(),violetResourcesReady:VioletRuntimeSceneRenderer.packageResourcesReady())\n        #elseif HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE\n        menuPublication=');changed[p.name]=s
# This graph is private candidate code, no flags, resource manifest or release changes to prior product.
out.mkdir()
for p in base.iterdir():(out/p.name).write_bytes(p.read_bytes())
for n,s in changed.items():(out/n).write_text(s)
new={p.name:H(p.read_bytes())for p in out.iterdir()};assert len(new)==450 and {p.name:H(p.read_bytes())for p in base.iterdir()}==files
assert set(changed)=={n for n in set(files)|set(new) if files.get(n)!=new.get(n)}
print('VIOLET_EXISTING_STAGE_CANDIDATE_GRAPH',H(C(new)),len(new),json.dumps(sorted(changed)), 'productActivation=false')
