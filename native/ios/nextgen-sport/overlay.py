"""One real Native Lab graph, with Folio + candidate Tidal owner.
No runtime mode activation, no duplicate legacy force types, no IPA.
"""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
here=Path(__file__).resolve().parent
base,folio,out=map(Path,sys.argv[1:])
def digest(f):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
original={p.name:p.read_bytes() for p in base.iterdir()}
assert digest(original)=='379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408'
f={p.name:p.read_bytes() for p in folio.iterdir()}
assert digest(f)=='60c5be77bea5e0b10480c22084edf81b217ad620fbef6a3b0637091917546397'
before=dict(f)
with tempfile.TemporaryDirectory() as td:
 proj=Path(td)/'source'
 subprocess.run([sys.executable,'-B',str(here/'project-source.py'),str(base),str(proj)],check=True)
 # Projection already authenticated full graph. Reuse its signed motion
 # kernel only; the original schema, controls and tyres are already here.
 s=(proj/'TidalSignedMotion.swift').read_text()
 assert 'struct TidalSignedMotion {' in s
 f['TidalSignedMotion.swift']=('import Foundation\n'+s[s.index('struct TidalSignedMotion {'):]).encode()
 for n in ('TidalAirControls.swift','TidalFlightTyres.swift'):
  assert n not in f
  f[n]=(proj/n).read_bytes()
ng=here.parent/'nextgen'
new=[ng/'world-topology'/n for n in ('WorldTopology.swift','TidalSwitchyard.swift')]
new += [ng/'road-surface'/n for n in ('AfterglowRoadSurface.swift','AfterglowRoadMeshPatch.swift')]
new += [ng/'biomes'/'TidalBiomeField.swift',ng/'district'/'TidalDistrictMesh.swift']
new += [here.parent/'nextgen-contact'/n for n in ('TidalWorldSurface.swift','TidalObstacleField.swift')]
new += [here/n for n in ('TidalSportSession.swift','TidalGroundedImpact.swift')]
for p in new:
 assert p.name not in f
 f[p.name]=p.read_bytes()
assert len(f)==331 and all(f[k]==v for k,v in before.items())
out.mkdir()
for n,b in f.items():(out/n).write_bytes(b)
print('ASHLEY_TIDAL_SPORT_PRODUCT_GRAPH_PASS inputs=331 graphSHA='+digest(f)+' originalOwnersUnchanged=true activation=false noIPA=true')
