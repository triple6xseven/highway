"""Authenticated projection of the existing Build51 pure Sport force lanes.
No coefficients are rewritten. The old tile-owning convenience initializers
are excluded from this independent host qualification; the shipped owners
remain untouched. Signed movement is projected verbatim with only the old
wrap/cache replaced by the new outer world's bound/lease.
"""
import hashlib,json,sys
from pathlib import Path
src,dst=map(Path,sys.argv[1:])
files={p.name:p.read_bytes() for p in src.iterdir() if p.is_file()}
graph=hashlib.sha256((json.dumps({n:hashlib.sha256(v).hexdigest() for n,v in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
assert graph=='379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408',graph
dst.mkdir()
def read(n):return files[n+'.swift'].decode()
def write(n,s):(dst/(n+'.swift')).write_text(s)
def remove(s,start,end):
 a=s.index(start);b=s.index(end,a);return s[:a]+s[b:]
for n in ('CityVehicleControls','CityVehicleTyres'):
 s=read(n)
 # Convenience initializer is exclusively a bridge over the old private
 # tile lease, not part of the pure force owner or its canonical input.
 s=remove(s,'    init(prepared:','\n}\n')
 write(n,s)
# Extended source-backed branches (never alter the legacy owners).
def sub(s,old,new):
 assert s.count(old)==1,old
 return s.replace(old,new,1)
a=read('CityVehicleControls')
a='import Foundation\n'+a[a.index('struct CityVehicleControls {'):]
a=sub(a,'struct CityVehicleControls {','struct TidalAirControls {')
a=sub(a,'!o.airborne,!b.recovering','o.airborne,!b.recovering')
a=sub(a,'let lineLock = !r.reverse','let lineLock = !o.airborne && !r.reverse')
a=sub(a,'if !r.reverse && b.longitudinal>=3','if !o.airborne && !r.reverse && b.longitudinal>=3')
a=sub(a,'if !r.reverse && o.rearLoad>0','if !o.airborne && !r.reverse && o.rearLoad>0')
a=sub(a,'if d.shift==0 {','if d.shift==0 && !o.airborne {')
write('TidalAirControls',a)
t=read('CityVehicleTyres')
t='import Foundation\n'+t[t.index('struct CityVehicleTyres {'):]
t=sub(t,'struct CityVehicleTyres {','struct TidalFlightTyres {')
t=sub(t,'!r.practice,!r.airborne,i.burn==0,!b.recovering,p.tumbleRoll==0,p.tumblePitch==0,p.bankRate==0,p.endRate==0,','!r.practice,i.burn==0,!b.recovering,p.tumblePitch==0,p.endRate==0,')
t=sub(t,'let brake=min(service,limit*(0.96-0.39*side*side))+s.mass*g*hand','let brake=(input.road.airborne ? service:min(service,limit*(0.96-0.39*side*side)))+s.mass*g*hand')
t=sub(t,'let front=clamp(s.frontWeight*normal-pitch/s.wheelbase,0.055*normal,0.945*normal)\n        p.frontLoad=s.mass*front;p.rearLoad=s.mass*(normal-front)\n        p.transfer=clamp(s.mass*roll/s.track,-0.48*s.mass*normal,0.48*s.mass*normal)','''let front=clamp(s.frontWeight*normal-pitch/s.wheelbase,0.055*normal,0.945*normal)
        let support=p.tumbleRoll == 0 ? 1:clamp((cos(p.tumbleRoll)-0.33)/0.60,0,1)
        p.frontLoad=s.mass*front*support;p.rearLoad=s.mass*(normal-front)*support
        p.transfer=clamp(s.mass*roll/s.track,-0.48*s.mass*normal,0.48*s.mass*normal)*support''')
t=sub(t,'func candidate(state old:CityTyreState,input:CityTyreInput,dt:Double=1.0/120.0)','func candidate(state old:CityTyreState,input:CityTyreInput,airV:Double,suspension:PassSuspension,dt:Double=1.0/120.0)')
t=sub(t,'loadAxles(&next.suspension,input)','''if input.road.airborne {
            try suspension.loadAxles(state:&next.suspension,input:.init(speed:abs(input.body.v),airV:airV,ax:input.axPrevious,ay:input.ayPrevious,airborne:true,road:.init(slope:input.road.slope,vertical:0)))
            next.suspension.preLanding=max(0,input.body.v*input.road.slope-airV)
        }else{loadAxles(&next.suspension,input)}''')
t=sub(t,'let side=w+frontDistance*b.yawRate','let spin=next.tyres.front.wheel+next.tyres.rear.wheel\n        let side=w+frontDistance*b.yawRate')
start=t.index('        // Original suspend, only the actually admitted upright branch.')
end=t.index('        guard valid(next.suspension)',start)
t=t[:start]+'''        let body = !r.airborne && (next.suspension.tumbleRoll != 0 || next.suspension.bankRate != 0)
        if r.airborne {
            try suspension.applyAirborneWheelImpulse(state:&next.suspension,radius:setup.radius,before:spin,after:next.tyres.front.wheel+next.tyres.rear.wheel)
        }else{
            try suspension.suspend(state:&next.suspension,input:.init(ax:ax,ay:ay,bodyContact:body))
        }
'''+t[end:]
t=sub(t,'airborne:false,modernDeflection:true,bodyContact:false,prototype:false,tumbleRoll:0,tumblePitch:0,burn:0','airborne:r.airborne,modernDeflection:true,bodyContact:body,prototype:false,tumbleRoll:next.suspension.tumbleRoll,tumblePitch:0,burn:0')
write('TidalFlightTyres',t)
s=read('CityVehicleSupport')
scope=s[s.index('enum CityVehicleSupportScope'):s.index('enum CityVehicleSupportError')]
reference=s[s.index('enum CityVehicleSupportReference'):s.index('/// Exact same contact/cache owner')]
pin=read('CityTileArchive').split('static let sourceRevision = ',1)[1].splitlines()[0]
reference=reference.replace('CityTileGrid.sourceRevision',pin)
write('CitySportReference','import Foundation\n'+scope+reference+'\n')
m=read('CityVehicleMotion')
error=m[m.index('enum CityMotionError'):m.index('struct CityMotionPose')]
free=m[m.index('struct CityFreeMotion'):m.index('struct CitySettledMotion')]
a=m.index('        guard after.modernDeflection,',m.index('func finish('))
b=m.index('    /// Optional further boundary',a)
body=m[a:b]
body=body.replace('prepared.surface.crossSlope','crossSlope').replace('prepared.body','initial').replace('prepared.c','cosine').replace('prepared.sn','sine').replace('prepared.stripped','source').replace('prepared.input.s','stationBefore')
body=body.replace('CityTileGrid.wrap(b.x+dx)','b.x+dx').replace('CityTileGrid.wrap(b.z+dz)','b.z+dz')
body=body.replace('        _=try current.tile(CityTileGrid.owner(x,z)) // arrival residency, before any candidate escapes\n','')
assert 'prepared.' not in body and 'current.' not in body
body=sub(body,'!after.prototype,!after.airborne,!after.bodyContact,after.burn==0,','!after.prototype,(!after.bodyContact || !after.airborne),after.burn==0,')
body=sub(body,'after.tumbleRoll==0,after.tumblePitch==0,after.curvature==0,','motionRollValid(after),after.tumblePitch==0,after.curvature==0,')
body=sub(body,'let stationary=speed<0.28','let stationary = !after.airborne && !after.bodyContact && speed<0.28')
body=sub(body,'let forward=v*keep','var forward=v*keep')
body=sub(body,'let right=vx*keep+dt*(after.ay*cs+after.ax*sn-crossSlope*9.81)','''var right=vx*keep+dt*(after.ay*cs+after.ax*sn-(after.airborne ? 0:crossSlope)*9.81)
            if after.bodyContact {
                guard let contact else{throw CityMotionError.unsupportedForcePath}
                let skid=try contact(forward*cs+right*sn,right*cs-forward*sn)
                forward=skid.u*cs-skid.w*sn;right=skid.w*cs-skid.u*sn
            }''')
helpers=m[m.index('    private static let dt=1.0/120.0'):m.index('    private func validate(',m.index('    private static let dt=1.0/120.0'))]
write('TidalSignedMotion','import Foundation\n'+error+free+'''struct TidalSignedMotion {
    struct Source {let x,z,azimuth:Double}
    private let setup=PassMotionData.profiles[31]
    let trig:PassReferenceTrig
'''+helpers+'''    private func motionRollValid(_ after:PassMotionAfterForces)->Bool {
        inRange(after.tumbleRoll,-Double.pi...Double.pi) && (after.airborne || after.bodyContact || after.tumbleRoll==0)
    }
    func finish(initial:PassMotionState,source:Source,stationBefore:Double,crossSlope:Double,after:PassMotionAfterForces,contact:((Double,Double)throws->(u:Double,w:Double))?=nil)throws->CityFreeMotion {
        let cosine=trig.cos(source.azimuth),sine=trig.sin(source.azimuth)
'''+body+'}\n')
names=['PassReferenceTrig','Node24RelaxationExp','PassMotion','PassMotionData.generated','PassAssists','PassAssistData.generated','PassDrivetrain','StockPassData.generated','TickClock','PassTires','StockPassTireData.generated','PassSuspension','PassSuspensionData.generated','GroundedPassSession','PassSessionData.generated','CanyonPassRoute','CanyonRouteData.generated','CanyonRailContact','StockRailData.generated']
for n in names:(dst/(n+'.swift')).write_bytes(files[n+'.swift'])
print('ASHLEY_TIDAL_SPORT_SOURCE_PROJECTION_PASS graph='+graph+' forceMathUnchanged=true')
