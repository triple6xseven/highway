#!/usr/bin/env python3
"""Private Build58 copy-log evidence candidate; exact controller and route-stop type only."""
from pathlib import Path
import hashlib,json,sys
H=lambda b:hashlib.sha256(b).hexdigest()
def digest(files):return H((json.dumps({n:H(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def once(s,a,b):
 assert s.count(a)==1,(a[:100],s.count(a));return s.replace(a,b,1)
base,out=map(Path,sys.argv[1:]);assert not out.exists()
files={p.name:p.read_bytes() for p in base.iterdir()};assert len(files)==344 and digest(files)=='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617'
route='CityRouteStopEvidence.swift';ctrl='CityAsterionProductController.swift';before={n:H(files[n]) for n in (route,ctrl)}
files[route]+=Path(__file__).with_name('CityRouteStopTrail.swift.txt').read_bytes()
s=files[ctrl].decode();s=once(s,'    private var resourceTrace=CityResourceTrace()','    private var resourceTrace=CityResourceTrace()\n    private var routeStopTrail=CityRouteStopTrail()')
s=once(s,'            drawCadence.reset();budget = .init();','            routeStopTrail.beginRun()\n            drawCadence.reset();budget = .init();')
s=once(s,'                    budget.record(.interrupted)\n                    pause(session.routeStopEvidence?.notice','                    budget.record(.interrupted)\n                    if let stop=session.routeStopEvidence{routeStopTrail.record(stop,priorPresentedTick:lastPresentedTick)}\n                    pause(session.routeStopEvidence?.notice')
s=once(s,'        pause("Paused · Copy log")\n        if diagnostics.recording {sampleResources();resourceTrace.stop();diagnostics.stop(performance:perf)}','        // Explicit Copy log only; use one sample even when opt-in recording is off.\n        let copyTime=CACurrentMediaTime(),healthAtCopy=NativePracticeDeviceSampler.sample(device:queue?.device)\n        pause("Paused · Copy log")\n        if diagnostics.recording {resourceTrace.observe(at:copyTime,force:true){healthAtCopy};resourceTrace.stop();diagnostics.stop(performance:perf)}')
s=once(s,'            report["metalAllocatedBytes"]=queue?.device.currentAllocatedSize ?? 0','            if let bytes=try? JSONEncoder().encode(healthAtCopy),let object=try? JSONSerialization.jsonObject(with:bytes){report["cityHealthAtCopy"]=object}\n            if !routeStopTrail.entries.isEmpty,let bytes=try? JSONEncoder().encode(routeStopTrail),let object=try? JSONSerialization.jsonObject(with:bytes){report["cityRouteStopTrail"]=object}\n            report["metalAllocatedBytes"]=queue?.device.currentAllocatedSize ?? 0')
files[ctrl]=s.encode();after={n:H(files[n]) for n in before}
assert all(before[n]!=after[n] for n in before)
out.mkdir();[(out/n).write_bytes(b)for n,b in files.items()]
print(json.dumps({'base':'342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617','candidate':digest(files),'sources':len(files),'before':before,'after':after,'noProductActivation':True,'resourceSampleOnlyExplicitCopy':True,'routeTrailOnlyRealRefusal':True},sort_keys=True))
