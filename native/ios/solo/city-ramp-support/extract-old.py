from pathlib import Path
import sys
a=Path(sys.argv[1])/'CityVehicleSupport.swift';p=Path(sys.argv[2])
s=a.read_text()
begin=s.index('    fileprivate static func clamp(')
end=s.index('\n}',begin)
helpers=s[begin:end].replace('fileprivate static','static')
a=s.index('        let span=CityVehicleSupportReference.clamp(0.104*v,4.5,9)')
b=s.index('        guard normal.isFinite,launch.isFinite',a)
tail=s[a:b]
# Drop only real owner queries. Golden source actual elevation values at both
# coordinates are passed to this extracted unmodified scalar math. This is
# not a second world model, and old terrain dispatch itself isn't changed.
preamble=tail[:tail.index('        // Independent source base-height queries')]
assert 'p.mx' in preamble and 'p.mz' in preamble
math=tail[tail.index('        let grade='):]
math=math.replace('floor.y','floorY')
source='import Foundation\nenum OldCityReference{\n'+helpers+'\nstatic func terrain(v:Double,floorY:Double,forward:Double,back:Double)->(normal:Double,launch:Double){\n'
source+=preamble.split('        let dx=')[0].replace('CityVehicleSupportReference','OldCityReference')+math.replace('CityVehicleSupportReference','OldCityReference')+'\nreturn (normal,launch)\n}\n}\n'
p.write_text(source)
