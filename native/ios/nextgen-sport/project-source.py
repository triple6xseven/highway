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
helpers=m[m.index('    private static let dt=1.0/120.0'):m.index('    private func validate(',m.index('    private static let dt=1.0/120.0'))]
write('TidalSignedMotion','import Foundation\n'+error+free+'''struct TidalSignedMotion {
    struct Source {let x,z,azimuth:Double}
    private let setup=PassMotionData.profiles[31]
    let trig:PassReferenceTrig
'''+helpers+'''    func finish(initial:PassMotionState,source:Source,stationBefore:Double,crossSlope:Double,after:PassMotionAfterForces)throws->CityFreeMotion {
        let cosine=trig.cos(source.azimuth),sine=trig.sin(source.azimuth)
'''+body+'}\n')
names=['PassReferenceTrig','Node24RelaxationExp','PassMotion','PassMotionData.generated','PassAssists','PassAssistData.generated','PassDrivetrain','StockPassData.generated','TickClock','PassTires','StockPassTireData.generated','PassSuspension','PassSuspensionData.generated','GroundedPassSession','PassSessionData.generated','CanyonPassRoute','CanyonRouteData.generated','CanyonRailContact','StockRailData.generated']
for n in names:(dst/(n+'.swift')).write_bytes(files[n+'.swift'])
print('ASHLEY_TIDAL_SPORT_SOURCE_PROJECTION_PASS graph='+graph+' forceMathUnchanged=true')
