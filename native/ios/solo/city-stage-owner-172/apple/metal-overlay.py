#!/usr/bin/env python3
"""Only a private offscreen/SDK test graph. Never changes the product selector."""
from pathlib import Path
import subprocess,sys,hashlib,json
graph,physical,stage,dst=map(Path,sys.argv[1:])
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
files={p.name:p.read_bytes() for p in graph.iterdir()}
assert len(files)==316 and digest(files)=='379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408'
subprocess.run([sys.executable,str(stage),str(graph),str(physical),str(dst)],check=True)
def patch(n,edits):
 p=dst/n;s=p.read_text()
 for a,b in edits:
  assert s.count(a)==1,(n,a,s.count(a))
  s=s.replace(a,b)
 p.write_text(s)

p=dst/'CityPracticeStage.swift'
p.write_text(p.read_text()+"""
#if HIGHWAY_CITY_STAGE_EAST172_TEST && HIGHWAY_CITY_STAGE_METAL_TEST && canImport(CryptoKit)
extension CityPracticeStage {
    fileprivate var physicalOwnerForEast172MetalTest:ObjectIdentifier {ObjectIdentifier(session)}
}
extension CityHeliosProductSession {
    var physicalOwnerForEast172MetalTest:ObjectIdentifier {stage.physicalOwnerForEast172MetalTest}
}
#endif
""")
assert {p.name for p in dst.iterdir()} <= files.keys()
print('EAST172_METAL_TEST_OVERLAY_PLAN_PASS',len(list(dst.iterdir())), 'noProductionSelector=true')
