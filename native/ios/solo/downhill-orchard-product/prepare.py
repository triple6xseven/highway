#!/usr/bin/env python3
"""Deterministic draft projection. Run only on qualified Build68 graph; no repo writes."""
from pathlib import Path
import hashlib,json,re,sys,subprocess,shutil,tempfile
base,fixtures,lane,out=map(lambda p:Path(p).resolve(),sys.argv[1:]); assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes()) for p in base.iterdir() if p.is_file() and not p.is_symlink() and p.suffix=='.swift'}
assert len(files)==len(list(base.iterdir()))==453 and H(C(files))=='a1a63b0c5db2b62adddeee2af0186c6a1ad1bd0c218ba43ac1f9fb893dcb31b4'
def nominal(s):return s.replace('HIGHWAY_NATIVE_VIOLET','HIGHWAY_NATIVE_ORCHARD').replace('Violet Fang','Cloud Orchard').replace('Violet','Orchard').replace('violet','orchard').replace('ridge4','ridge5')
def precise(s,a,b):
 assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
def branch(s):
 lines=s.splitlines(keepends=True);starts=[];i=0
 while i<len(lines):
  if re.match(r'^\s*#if HIGHWAY_NATIVE_VIOLET_ROUTE(?:\s*&& HIGHWAY_NATIVE_VIOLET_PERIODIC_RENDER)?\s*$',lines[i]):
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
  b=nominal(''.join(lines[i:j+1])).replace('route.index==4','route.index==5').replace('p.index==4','p.index==5').replace('index:4,layout','index:5,layout')
  lines[j+1:j+1]=[b]
 return ''.join(lines),len(starts)
with tempfile.TemporaryDirectory(prefix='orchard-product-') as td:
 p=Path(td);subprocess.run([sys.executable,str(lane/'materialize-native.py'),str(base),str(fixtures/'geometry'),str(p/'native')],check=True)
 subprocess.run([sys.executable,str(lane/'prepare-metal.py'),str(base),str(fixtures/'scene'),str(p/'render')],check=True)
 out.mkdir();shutil.copytree(base,out,dirs_exist_ok=True)
 for x in (p/'native').iterdir():shutil.copy(x,out/x.name)
 for x in (p/'render').glob('Orchard*.swift'):shutil.copy(x,out/x.name)
 # Keep qualified geometry/appearance; use actual common Stage packet entry.
 src=(base/'VioletRuntimePackets.swift').read_text();i=src.index('    static func make(state:');j=src.index('    static func validate',i)
 dst=out/'OrchardRuntimePackets.swift';s=dst.read_text();i2=s.index('    static func validate')
 s=s[:i2]+nominal(src[i:j])+s[i2:]
 s=precise(s,'state.phase != .inactive,q.tick','state.phase != .inactive,state.ride.crest==nil,q.tick')
 s=precise(s,'guard route.id=="ridge5",f.routeID','guard !f.airborne,!f.backing,f.airY==0,f.airPitch==0,f.rigidRoll==0,route.id=="ridge5",f.routeID')
 s=precise(s,'(f.committedTick != 0 || (f.station==0 && f.time==0 && f.hits==0)),','(f.committedTick != 0 || (f.station==0 && f.time==0 && f.hits==0 && f.lateral==0 && f.relativeYaw==0 && f.brake==0)),')
 dst.write_text(s)
 src=(base/'VioletRuntimeSceneRenderer.swift').read_text();i=src.index('    /// Real bundle preflight:');j=src.index('    func draw(',i)
 dst=out/'OrchardRuntimeSceneRenderer.swift';s=dst.read_text();i2=s.index('    func draw(')
 preflight=nominal(src[i:j]);preflight=precise(preflight,'let device=MTLCreateSystemDefaultDevice(),let lib=try? device.makeLibrary(URL:u),lib.makeFunction(name:\"orchardSkyFragment\") != nil','let device=MTLCreateSystemDefaultDevice(),let lib=try? device.makeLibrary(URL:u),lib.makeFunction(name:\"orchardSkyFragment\") != nil,let sharedLibrary=try? device.makeLibrary(URL:shared),[\"saffronRidgeVertex\",\"saffronRidgeFragment\",\"saffronSkyVertex\",\"saffronRoadVertex\",\"saffronRoadFragment\",\"saffronHaloVertex\",\"saffronHaloFragment\"].allSatisfy({sharedLibrary.makeFunction(name:$0) != nil})')
 dst.write_text(s[:i2]+preflight+s[i2:])
for name,count in {'GroundedFullSceneProjection.swift':7,'NativeRenderer.swift':3,'CanyonModeStageController.swift':1,'NativeSoloLaunchGate.swift':3,'NativeSoloEditionMenuPublication.swift':2,'OriginalNativeMenuModel.swift':1,'NativeDownhillPreparation.swift':1,'NativeOriginalDrivingCamera.swift':1}.items():
 p=out/name;s,n=branch(p.read_text());assert n==count,(name,n,count);p.write_text(s)
# Preserve old compile configurations. Product advertises sixth route only with route flag and resources.
p=out/'NativeSoloEditionMenuPublication.swift';s=p.read_text();s=precise(s,'    private let violetResourcesReady:Bool','    private let violetResourcesReady:Bool\n    private let orchardResourcesReady:Bool');s=precise(s,'violetResourcesReady:Bool=false){','violetResourcesReady:Bool=false,orchardResourcesReady:Bool=false){');s=precise(s,'self.violetResourcesReady=violetResourcesReady}','self.violetResourcesReady=violetResourcesReady;self.orchardResourcesReady=orchardResourcesReady}');p.write_text(s)
p=out/'UnifiedNativeModeApplication.swift';s=p.read_text();a='        #if HIGHWAY_NATIVE_VIOLET_ROUTE && HIGHWAY_NATIVE_PEARL_ROUTE && HIGHWAY_NATIVE_FOXFIRE_ROUTE && HIGHWAY_NATIVE_SAFFRON_ROUTE\n';b=s[s.index(a)+len(a):s.index('        #elseif',s.index(a))];assert b.count('violetResourcesReady:')==1
s=precise(s,a+b,a.replace('#if ','#if HIGHWAY_NATIVE_ORCHARD_ROUTE && ')+b.rstrip().removesuffix(')')+',orchardResourcesReady:OrchardRuntimeSceneRenderer.packageResourcesReady())\n'+a.replace('#if','#elseif')+b);p.write_text(s)
# The catalog accepts original indices even for unavailable routes; restrict trial gate by compile-time admitted route.
p=out/'NativeSoloLaunchGate.swift';s=p.read_text();marker='    struct Scope: Equatable, Sendable';s=precise(s,marker,'''    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
    static func supportsMountainTrialRoute(_ index:Int)->Bool {
        #if HIGHWAY_NATIVE_ORCHARD_ROUTE
        if index==5{return true}
        #endif
        return (0...4).contains(index)
    }
    #endif
'''+marker);p.write_text(s)
for name in ['NativeSoloLaunchGate.swift','NativeSoloEditionMenuPublication.swift','OriginalNativeMenuModel.swift','OriginalNativeMenuController.swift']:
 p=out/name;s=p.read_text();a='(0...4).contains($0.index)' if name=='OriginalNativeMenuController.swift' else '(0...4).contains(p.index)';s=precise(s,a,'NativeSoloLaunchSnapshot.supportsMountainTrialRoute('+('$0.index' if name=='OriginalNativeMenuController.swift' else 'p.index')+')');p.write_text(s)
# No flight/upright/pure-roll flag is enabled; all old leaves byte-equivalent outside explicit changes.
new={p.name:H(p.read_bytes()) for p in out.iterdir()};delta=sorted(n for n,v in new.items() if files.get(n)!=v);print(json.dumps({'base':H(C(files)),'graph':H(C(new)),'leaves':len(new),'delta':delta},sort_keys=True))
