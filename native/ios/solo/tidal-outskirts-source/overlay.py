"""Generate one private mesh owner; never modify a checkout or release."""
from pathlib import Path
import hashlib,sys
def sha(x):return hashlib.sha256(x).hexdigest()
here=Path(__file__).resolve().parent
def apply(source,output):
    if output.exists(): raise ValueError('new file required')
    if sha(source.read_bytes())!='cc8b81449a92189fb858c1534403acdf0c331ae0d77081a96a90ba7b56e87706': raise ValueError('unknown mesh owner')
    s=source.read_text()
    anchor='        guard fabric.count>=18 else{throw TidalDistrictMesh.Failure.geometry}'
    if s.count(anchor)!=1: raise ValueError('mesh tail changed')
    output.write_text(s.replace(anchor,(here/'SoilApron.swift.txt').read_text()+anchor))
def surface(source,output):
    if output.exists(): raise ValueError('new file required')
    if sha(source.read_bytes())!='39516c9175351a8d6208d710bce96b1620a82febb9ae00de897fda2fee9d1807': raise ValueError('unknown surface owner')
    s=source.read_text()
    anchor='            if result==nil || y>result!.height {'
    if s.count(anchor)!=1: raise ValueError('ambiguous floor authority')
    output.write_text(s.replace(anchor,anchor+'''
                // Two faces can interpolate one shared border vertex/edge
                // with a one-ULP difference. Original floor owns that seam;
                // do not let an appended outside face replace its normal.
                if let prior=result,t.id=="terrain.tidal-outskirts",prior.sectionID != t.id{continue}'''))
if __name__=='__main__':
    args=list(map(Path,sys.argv[1:]))
    if len(args)==2:apply(*args)
    elif len(args)==4:apply(*args[:2]);surface(*args[2:])
    else: raise SystemExit('MESH OUT_MESH [SURFACE OUT_SURFACE]')
