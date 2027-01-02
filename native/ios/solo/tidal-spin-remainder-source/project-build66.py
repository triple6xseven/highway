"""Read-only exact Build66 host projection. No force equations substituted."""
from pathlib import Path
import sys,json,hashlib
src,out=map(Path,sys.argv[1:]); H=lambda b:hashlib.sha256(b).hexdigest()
f={p.name:H(p.read_bytes())for p in src.iterdir()};assert len(f)==451 and H((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode())=='93fdc7529d72c942fdd3abca3ec6173c7e9df73b44dcdd6f7196f659762b1e1d'
assert not out.exists();out.mkdir()
def read(n):return (src/(n+'.swift')).read_text()
def write(n,s):(out/(n+'.swift')).write_text(s)
for n in ('CityVehicleControls','CityVehicleTyres'):
 s=read(n);start=s.index('    init(prepared:');end=s.index('\n}\n',start);write(n,s[:start]+s[end:])
for n in ('TidalAirControls','TidalFlightTyres','PassReferenceTrig','Node24RelaxationExp','PassMotion','PassMotionData.generated','PassAssists','PassAssistData.generated','PassDrivetrain','StockPassData.generated','TickClock','PassTires','StockPassTireData.generated','PassSuspension','PassSuspensionData.generated','GroundedPassSession','PassSessionData.generated','CanyonPassRoute','CanyonRouteData.generated','CanyonRailContact','StockRailData.generated'):
 (out/(n+'.swift')).write_bytes((src/(n+'.swift')).read_bytes())
s=read('CityVehicleSupport');scope=s[s.index('enum CityVehicleSupportScope'):s.index('enum CityVehicleSupportError')];reference=s[s.index('enum CityVehicleSupportReference'):s.index('/// Exact same contact/cache owner')];pin=read('CityTileArchive').split('static let sourceRevision = ',1)[1].splitlines()[0];reference=reference.replace('CityTileGrid.sourceRevision',pin);write('CitySportReference','import Foundation\n'+scope+reference+'\n')
m=read('CityVehicleMotion');error=m[m.index('enum CityMotionError'):m.index('struct CityMotionPose')];free=m[m.index('struct CityFreeMotion'):m.index('struct CitySettledMotion')];s=read('TidalSignedMotion');write('TidalSignedMotion','import Foundation\n'+error+free+s[s.index('struct TidalSignedMotion {'):]);
a={p.name:H(p.read_bytes())for p in out.iterdir()};assert len(a)==25;print('BUILD66_TIDAL_HOST_PROJECTION',H((json.dumps(a,sort_keys=True,separators=(',',':'))+'\n').encode()))
