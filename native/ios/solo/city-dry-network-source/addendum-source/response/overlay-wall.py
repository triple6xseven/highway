"""Private host-only path in exact current grounded kernel. Actual original
shaped branch omits vertical solid/bottom/top, no product grant. Reuse
selected kernel numeric response tail, keep normal apply unchanged."""
from pathlib import Path
import sys,hashlib
g,out=map(Path,sys.argv[1:]);out.mkdir(exist_ok=True)
def exact(name,sha):
 b=(g/name).read_bytes();assert hashlib.sha256(b).hexdigest()==sha,name;return b.decode()
s=exact('CityGroundedWallResponse.swift','e282fa365cce35db6af64303cd7f066d8c130916da36c0a9bec5c3444b7dd0fa')
start=s.index('        p.x=CityTileGrid.wrap(p.x+nx*depth);p.z=CityTileGrid.wrap(p.z+nz*depth)',s.index('    private func apply('))
end=s.index('\n    }\n}',start)
tail=s[start:end]
a=tail.index('        let hitY=');b=tail.index('        let push=',a)
tail=tail[:a]+'''        // Original shaped orchid strike omitted solid,bottom,top.
        // Number.isFinite(undefined) false; no vertical trip branch.
        let heightArm=0.0,rotMass=0.0
'''+tail[b:]
a=tail.index('        // Exact grounded original endStrike');b=tail.index('        p.mx+=',a)
tail=tail[:a]+tail[b:]
tail=tail.replace('hit.serial','source.serial')
assert 'hit.' not in tail
adapter='''    #if HIGHWAY_CITY_ORCHID_SOURCE_QUALIFICATION && HIGHWAY_CITY_STAGE_HOST_ONLY
    struct OrchidPressureSource {
        let serial:Int,nx,nz,depth,forward,right,low,high:Double
    }
    /// Exact source-only original shaped pressure in an isolated single
    /// record. Actual broadphase, altitude, owner and existing grounded
    /// body state validate. Never mutates the selected real session.
    func orchidComponentProbe(_ old:CityWallState,orchid:CityOrchidSourceKernel)throws->(CityWallState,CityWallStrike?,OrchidPressureSource?) {
        try validate(old,previousY:old.body.altitude)
        let p=old.body,b=orchid.record
        guard try CityTileGrid.owner(p.x,p.z)==orchid.owner else{throw CityWallError.unsupportedProjection}
        // Exact source walls.js broadphase before shaped SAT.
        if p.altitude+1.35<=b.y || p.altitude>=b.top-0.035{return (old,nil,nil)}
        let s=trig.sin(p.azimuth),c=trig.cos(p.azimuth),L=Self.length,W=Self.width,R=Self.radius
        let ex=reach(s,c),ez=reach(c,s),x=CityTileGrid.wrap(p.x-b.x),z=CityTileGrid.wrap(p.z-b.z),r=b.w*0.5
        guard abs(x)<r+ex,abs(z)<r+ez,let hit=try orchid.contact(x:x,y:p.altitude,z:z,s:s,c:c,length:L,width:W,radius:R)else{return (old,nil,nil)}
        let arm=norm(L,W),source=OrchidPressureSource(serial:b.serial,nx:hit.nx,nz:hit.nz,depth:hit.depth,forward:s*hit.nx-c*hit.nz,right:c*hit.nx+s*hit.nz,low:-arm,high:arm)
        var next=old
        let receipt=try orchidApply(&next,pressure:source)
        guard try CityTileGrid.owner(next.body.x,next.body.z)==orchid.owner,valid(next),next.body.bankRate==0,next.body.endRate==0 else{throw CityWallError.unsupportedProjection}
        return(next,receipt,source)
    }
    private func orchidApply(_ state:inout CityWallState,pressure source:OrchidPressureSource)throws->CityWallStrike{
        var p=state.body,h=state.history
        let L=Self.length,W=Self.width
        let nx=source.nx,nz=source.nz,depth=source.depth,forward=source.forward,right=source.right,low=source.low,high=source.high
'''+tail+'\n    }\n    #endif\n'
idx=s.index('    private func apply(');s=s[:idx]+adapter+s[idx:]
(out/'CityGroundedWallResponse.swift').write_text(s)
# Existing real generated stock profiles with exact independent profile definitions.
for name,marker in [('PassSuspension.swift','struct PassSuspensionProfile'),('GroundedPassSession.swift','struct PassSessionProfile')]:
 text=(g/name).read_text();i=text.index(marker);start=i; j=text.index('{',i);level=1;k=j+1
 while level:
  level+=(text[k]=='{')-(text[k]=='}');k+=1
 (out/(name.replace('.swift','ProfileProjection.swift'))).write_text('import Foundation\n'+text[start:k]+'\n')
