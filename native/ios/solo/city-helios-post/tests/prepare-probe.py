"""Private host-only hook into actual old wall impulse implementation.
The existing tip/underside/multiple/cross-owner gates remain outside this
one-record test and are not lifted in any game graph."""
from pathlib import Path
import sys,hashlib
g,out=map(Path,sys.argv[1:])
def exact(name,sha):
 b=(g/name).read_bytes();assert hashlib.sha256(b).hexdigest()==sha,name
 return b.decode()
def edit(s,a,b):
 assert s.count(a)==1,a[:140];return s.replace(a,b,1)
s=exact('CityGroundedWallResponse.swift','1686303aa731e9ce0d7dd76508e49edabfc41bc7589bca52b8c66e6700102992')
s=edit(s,'private func apply(_ state:inout CityWallState,hit:CityStockWallContact,collider:CityStaticCollider)throws->CityWallStrike{',
'''// Test-only entry: actual authenticated full-catalogue post, no live
    // support/response admission or hidden mutation. Use the existing
    // impulse below; rounded pressure values come from the qualified seam.
    func postComponentProbe(_ old:CityWallState,post:CityHeliosPostContact)throws->(CityWallState,CityWallStrike?) {
        try validate(old,previousY:old.body.altitude)
        let b=old.body
        guard let pressure=try post.query(x:b.x,z:b.z,altitude:b.altitude,azimuth:b.azimuth,trig:trig)else{return (old,nil)}
        var next=old
        let hit=try apply(&next,hit:pressure.hit,collider:post.collider,postPressure:pressure)
        return (next,hit)
    }
    private func apply(_ state:inout CityWallState,hit:CityStockWallContact,collider:CityStaticCollider,
                       postPressure:CityHeliosPostContact.Pressure?=nil)throws->CityWallStrike{''')
s=edit(s,'        let depth=min(dx,dz,du,dv)','        var depth=min(dx,dz,du,dv)')
s=edit(s,'''        guard depth>0,abs(depth-hit.depth)<=2e-12,abs(nx-hit.nx)<=2e-12,abs(nz-hit.nz)<=2e-12 else{throw CityWallError.inconsistentGeometry(hit.serial)}
        let forward=sn*nx-cs*nz,right=cs*nx+sn*nz
        let centre=z*nx-x*nz,span=hw*abs(nz)+hd*abs(nx)
        let corner=depth<min(dx,dz),pin=centre+hw*sign(nx)*nz-hd*sign(nz)*nx
        let low=corner ? pin:centre-span,high=corner ? pin:centre+span''',
'''        let forward,right,low,high:Double
        if let source=postPressure {
            guard source.hit==hit,hit.serial==collider.serial,hit.depth>0 else{throw CityWallError.inconsistentGeometry(hit.serial)}
            nx=hit.nx;nz=hit.nz;depth=hit.depth
            forward=source.forward;right=source.right;low=source.low;high=source.high
        }else{
            guard depth>0,abs(depth-hit.depth)<=2e-12,abs(nx-hit.nx)<=2e-12,abs(nz-hit.nz)<=2e-12 else{throw CityWallError.inconsistentGeometry(hit.serial)}
            forward=sn*nx-cs*nz;right=cs*nx+sn*nz
            let centre=z*nx-x*nz,span=hw*abs(nz)+hd*abs(nx)
            let corner=depth<min(dx,dz),pin=centre+hw*sign(nx)*nz-hd*sign(nz)*nx
            low=corner ? pin:centre-span;high=corner ? pin:centre+span
        }''')
out.mkdir(exist_ok=False)
(out/'CityGroundedWallResponse.swift').write_text(s)
f=exact('CityFacadeDynamic.swift','b6555b079236e0f21edd4d6e9cbb862310fcddcb14b67cf30c645acbef9fb9c6')
error=f[f.index('enum CityFacadeDynamicError'):f.index('struct CityFacadeMatrix')]
shade=f[f.index('    struct Shade {'):f.index('    struct Tag:')]
(out/'HostFacade.swift').write_text('import Foundation\n'+error+'enum CityFacadeDynamic {\n'+shade+'}\n')
