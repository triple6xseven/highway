"""Private host-only adapter using the selected Combined41 actual strike
response tail. The source profiled branch supplies no solid/bottom/top, so
its rollable=false. Existing grounded validation is reused. No change to
actual candidate/lease/scope or existing rectangle response implementation.
"""
from pathlib import Path
import sys,hashlib
g,out=map(Path,sys.argv[1:])
def exact(name,sha):
 b=(g/name).read_bytes();assert hashlib.sha256(b).hexdigest()==sha,name
 return b.decode()
s=exact('CityGroundedWallResponse.swift','26e91b3ed4ebf7f46dee95bed23b8336b223fc1e5ca112808b60a6dae8683908')
start=s.index('        p.x=CityTileGrid.wrap(p.x+nx*depth);p.z=CityTileGrid.wrap(p.z+nz*depth)',s.index('    private func apply('))
end=s.index('\n    }\n}',start)
tail=s[start:end]
a=tail.index('        let hitY=');b=tail.index('        let push=',a)
tail=tail[:a]+'''        // Original shaped rock call omitted optional solid,bottom,top.
        // Number.isFinite(top) was false, so no vertical impulse or trip.
        let heightArm=0.0,rotMass=0.0
'''+tail[b:]
a=tail.index('        // Exact grounded original endStrike');b=tail.index('        p.mx+=',a)
tail=tail[:a]+tail[b:]
tail=tail.replace('hit.serial','source.serial')
assert 'hit.' not in tail
adapter='''    /// Test-only actual numeric strike tail with source pressure. An
    /// isolated record cannot authorize a multi-wall sequence or live mode.
    func profiledRockComponentProbe(_ old:CityWallState,rock:CityProfiledRockContact)throws->(CityWallState,CityWallStrike?) {
        try validate(old,previousY:old.body.altitude)
        let oldBody=old.body
        guard let source=try rock.query(x:oldBody.x,z:oldBody.z,altitude:oldBody.altitude,azimuth:oldBody.azimuth,trig:trig)else{return (old,nil)}
        var next=old
        let receipt=try profiledRockApply(&next,pressure:source)
        return (next,receipt)
    }
    private func profiledRockApply(_ state:inout CityWallState,pressure source:CityProfiledRockContact.Pressure)throws->CityWallStrike {
        var p=state.body,h=state.history
        let L=Self.length,W=Self.width
        let nx=source.nx,nz=source.nz,depth=source.depth,forward=source.forward,right=source.right,low=source.low,high=source.high
'''+tail+'\n    }\n'
idx=s.index('    private func apply(');s=s[:idx]+adapter+s[idx:]
out.mkdir(exist_ok=False)
(out/'CityGroundedWallResponse.swift').write_text(s)
f=exact('CityFacadeDynamic.swift','b6555b079236e0f21edd4d6e9cbb862310fcddcb14b67cf30c645acbef9fb9c6')
error=f[f.index('enum CityFacadeDynamicError'):f.index('struct CityFacadeMatrix')]
shade=f[f.index('    struct Shade {'):f.index('    struct Tag:')]
(out/'HostFacade.swift').write_text('import Foundation\n'+error+'enum CityFacadeDynamic {\n'+shade+'}\n')
