"""Generate a host-only addition to the sealed actual checkpoint owner, not an app edit."""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
raw=(q/'../../world/vehicle-checkpoint/CityCheckpoint.swift').read_bytes()
assert sha256(raw).hexdigest()=='07efbb516619a1ff7fb39b67f49e34873411f35ae0c9fd40422ac3b58bd6f7d1'
s=raw.decode()
def change(old,new):
    global s
    assert s.count(old)==1,old
    s=s.replace(old,new)
change('    private let trig:PassReferenceTrig','    private let wide13:Bool\n    private let trig:PassReferenceTrig')
change('        guard archive.scope == .qualifiedWest,archive.tileIDs==CityTileGrid.qualifiedWestIDs,','''        wide13 = archive.scope == .qualifiedHeliosX36
        guard (wide13 && archive.tileIDs==CityTileGrid.qualifiedHeliosX36IDs) ||
              (archive.scope == .qualifiedWest && archive.tileIDs==CityTileGrid.qualifiedWestIDs),''')
change('            guard (-240...120).contains(xs.lowerBound),(-240...120).contains(xs.upperBound),\n                  (0...240).contains(zs.lowerBound),(0...240).contains(zs.upperBound),','''            let xRange:ClosedRange<Double> = wide13 ? -240...240 : -240...120
            let zRange:ClosedRange<Double> = wide13 ? -240...240 : 0...240
            guard xRange.contains(xs.lowerBound),xRange.contains(xs.upperBound),
                  zRange.contains(zs.lowerBound),zRange.contains(zs.upperBound),''')
change('        guard x.isFinite,z.isFinite,(-240..<120).contains(x),(0..<240).contains(z) else{throw CityCheckpointError.invalidCandidate}','''        guard x.isFinite,z.isFinite else{throw CityCheckpointError.invalidCandidate}
        if wide13 {
            // The ring has holes. Its bounding rectangle is NOT a qualified domain.
            guard CityTileGrid.qualifiedHeliosX36IDs.contains(try CityTileGrid.owner(x,z)),
                  (-240..<240).contains(x),(-240..<240).contains(z) else{throw CityCheckpointError.invalidCandidate}
        }else{
            guard (-240..<120).contains(x),(0..<240).contains(z) else{throw CityCheckpointError.invalidCandidate}
        }''')
out=Path(sys.argv[1])
with out.open('x') as f:f.write(s)
