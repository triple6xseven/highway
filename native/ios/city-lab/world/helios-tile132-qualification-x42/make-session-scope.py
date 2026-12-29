"""Add the exact sealed new scope to disposable source-only session gates.
No physics math or admission radii change; no app/renderer integration.
"""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
world=q.parent
out=Path(sys.argv[1])
def load(path,pin):
    global s
    raw=Path(path).read_bytes()
    assert sha256(raw).hexdigest()==pin,path
    s=raw.decode()
def change(old,new):
    global s
    assert s.count(old)==1,old
    s=s.replace(old,new,1)
def emit(name): (out/name).write_text(s)
load(out/'CityVehicleSessionX36.swift','09ab480fd591471969c997eed1c25b3d76fb68b67711e3cb7008d4aea13048db')
change('        let expanded = archive.scope == .qualifiedHeliosX36',
'''        let outer132 = archive.scope == .qualifiedHelios132X42
        if outer132 && start != .helios133 {throw CityTileError.unsupportedSource}
        let expanded = archive.scope == .qualifiedHeliosX36 || outer132''')
emit('CityVehicleSession.swift')
load(out/'CityGreenStartX36.swift','5a8c2087fb79b55ffcba08d4f019e747f127e1180f102b14a4a9c2afc639f924')
change('(physicalScope == .qualifiedWest ? CityTileGrid.qualifiedWestIDs:CityTileGrid.qualifiedHeliosX36IDs).contains',
'''(physicalScope == .qualifiedWest ? CityTileGrid.qualifiedWestIDs :
                (physicalScope == .qualifiedHelios132X42 ? CityTileGrid.qualifiedHelios132X42IDs : CityTileGrid.qualifiedHeliosX36IDs)).contains''')
emit('CityGreenStart.swift')
load(out/'CityCheckpointX36.swift','147222db315ec21af1d9abbde499aa26f35de9f88acd9e011b928a43e9ef234c')
change('    private let wide13:Bool','    private let outer132:Bool\n    private let wide13:Bool')
change('''        wide13 = archive.scope == .qualifiedHeliosX36
        guard (wide13 && archive.tileIDs==CityTileGrid.qualifiedHeliosX36IDs) ||
              (archive.scope == .qualifiedWest && archive.tileIDs==CityTileGrid.qualifiedWestIDs),''',
'''        outer132 = archive.scope == .qualifiedHelios132X42
        wide13 = archive.scope == .qualifiedHeliosX36 || outer132
        guard (outer132 && archive.tileIDs==CityTileGrid.qualifiedHelios132X42IDs) ||
              (!outer132 && wide13 && archive.tileIDs==CityTileGrid.qualifiedHeliosX36IDs) ||
              (archive.scope == .qualifiedWest && archive.tileIDs==CityTileGrid.qualifiedWestIDs),''')
change('let xRange:ClosedRange<Double> = wide13 ? -240...240 : -240...120','let xRange:ClosedRange<Double> = outer132 ? -360...240 : (wide13 ? -240...240 : -240...120)')
change('''            guard CityTileGrid.qualifiedHeliosX36IDs.contains(try CityTileGrid.owner(x,z)),
                  (-240..<240).contains(x),(-240..<240).contains(z) else{throw CityCheckpointError.invalidCandidate}''',
'''            let ids=outer132 ? CityTileGrid.qualifiedHelios132X42IDs : CityTileGrid.qualifiedHeliosX36IDs
            let west=outer132 ? -360.0 : -240.0
            guard ids.contains(try CityTileGrid.owner(x,z)),
                  (west..<240).contains(x),(-240..<240).contains(z) else{throw CityCheckpointError.invalidCandidate}''')
# Existing select still refuses unsupported Lyra hairpin fallback; no
# widening recovery search or bypass of actual floor/solid checks.
emit('CityCheckpoint.swift')
load(world/'helios-admission-x36/CityHeliosAdmission.swift','a9c0e7c5eec55346d03c0e039555f716f2595589158a7b8bbe682fc15fa72063')
change('static let candidates = [133,134,135,136,151,154,169,170,171,187,188,189,190]',
       'static let candidates = CityTileGrid.qualifiedHelios132X42IDs')
emit('CityHeliosAdmission.swift')
print('X42 disposable route scope gates only')
