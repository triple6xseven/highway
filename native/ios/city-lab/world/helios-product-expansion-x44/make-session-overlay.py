"""Preserve prior gates, extend only authenticated 36-owner domain."""
from pathlib import Path
from hashlib import sha256
import sys
out=Path(sys.argv[1])
def load(name,pin):
 global s
 raw=(out/name).read_bytes();pins=(pin,) if isinstance(pin,str) else pin;assert sha256(raw).hexdigest() in pins,name;s=raw.decode()
def change(a,b):
 global s
 assert s.count(a)==1,a;s=s.replace(a,b,1)
def emit(name): (out/name).write_text(s)
load('CityVehicleSession.swift','fb52a467e302432d132b34d2b7baf194eabd6b243aaf0ef402f297aae6f67f7b')
change('''        let outer132 = archive.scope == .qualifiedHelios132X42
        if outer132 && ![CitySessionStart.helios133,.helios134,.helios135].contains(start) {throw CityTileError.unsupportedSource}
        let expanded = archive.scope == .qualifiedHeliosX36 || outer132''',
'''        let asterion = archive.scope == .qualifiedAsterionX44
        let outer132 = archive.scope == .qualifiedHelios132X42 || asterion
        if outer132 && ![CitySessionStart.helios133,.helios134,.helios135].contains(start) {throw CityTileError.unsupportedSource}
        let expanded = archive.scope == .qualifiedHeliosX36 || outer132''')
emit('CityVehicleSession.swift')
load('CityGreenStart.swift','0b7b4fdc776f0c80e8c2a019345f3893f799445702c9a7a0f50c86d90b4d4ed4')
change('(physicalScope == .qualifiedHelios132X42 ? CityTileGrid.qualifiedHelios132X42IDs : CityTileGrid.qualifiedHeliosX36IDs)).contains',
'''(physicalScope == .qualifiedAsterionX44 ? CityTileGrid.qualifiedAsterionX44IDs :
                 (physicalScope == .qualifiedHelios132X42 ? CityTileGrid.qualifiedHelios132X42IDs : CityTileGrid.qualifiedHeliosX36IDs))).contains''')
emit('CityGreenStart.swift')
load('CityCheckpoint.swift','fec2f98b62645d538e0e766994a15eab30b1a38ffa8c085266ae97b3ad5878b5')
change('    private let outer132:Bool','    private let asterion:Bool\n    private let outer132:Bool')
change('''        outer132 = archive.scope == .qualifiedHelios132X42
        wide13 = archive.scope == .qualifiedHeliosX36 || outer132
        guard (outer132 && archive.tileIDs==CityTileGrid.qualifiedHelios132X42IDs) ||
              (!outer132 && wide13 && archive.tileIDs==CityTileGrid.qualifiedHeliosX36IDs) ||''',
'''        asterion = archive.scope == .qualifiedAsterionX44
        outer132 = archive.scope == .qualifiedHelios132X42 || asterion
        wide13 = archive.scope == .qualifiedHeliosX36 || outer132
        guard (asterion && archive.tileIDs==CityTileGrid.qualifiedAsterionX44IDs) ||
              (!asterion && outer132 && archive.tileIDs==CityTileGrid.qualifiedHelios132X42IDs) ||
              (!outer132 && wide13 && archive.tileIDs==CityTileGrid.qualifiedHeliosX36IDs) ||''')
change('let xRange:ClosedRange<Double> = outer132 ? -360...240 : (wide13 ? -240...240 : -240...120)',
       'let xRange:ClosedRange<Double> = asterion ? -1080...240 : (outer132 ? -360...240 : (wide13 ? -240...240 : -240...120))')
change('''            let ids=outer132 ? CityTileGrid.qualifiedHelios132X42IDs : CityTileGrid.qualifiedHeliosX36IDs
            let west=outer132 ? -360.0 : -240.0''',
'''            let ids=asterion ? CityTileGrid.qualifiedAsterionX44IDs : (outer132 ? CityTileGrid.qualifiedHelios132X42IDs : CityTileGrid.qualifiedHeliosX36IDs)
            let west=asterion ? -1080.0 : (outer132 ? -360.0 : -240.0)''')
# Preserve precise original unsupported fallback recovery near Lyra.
# Source cached safe-point and ordinary grid fallback remain unchanged.
emit('CityCheckpoint.swift')
load('CityHeliosAdmission.swift','edd0637c0be041ac0881c388dbb2c27c5916e2098e2f52887aa6d2aae3a7d72a')
change('static let candidates = CityTileGrid.qualifiedHelios132X42IDs','static let candidates = CityTileGrid.qualifiedAsterionX44IDs')
emit('CityHeliosAdmission.swift')
# Exact X43 Stage source and its private actual binder (no shell edit).
load('CityPracticeStage.swift',('9400c28b72d7350f72141f8259d26cf64185cba6ee325035bca9c7247501abd0','716354243c147640a2352e6a66f052133f0a553c55fb592b8c2bd61ea22803fa'))
change('[.qualifiedHeliosX36,.qualifiedHelios132X42].contains(helios.scope)','[.qualifiedHeliosX36,.qualifiedHelios132X42,.qualifiedAsterionX44].contains(helios.scope)')
change('guard recovery.archive.scope == .qualifiedHelios132X42 else{throw CityStageError.unsupportedScope}',
       'guard [.qualifiedHelios132X42,.qualifiedAsterionX44].contains(recovery.archive.scope) else{throw CityStageError.unsupportedScope}')
old='guard route != .heliosOuterWest || physical.scope == .qualifiedHelios132X42 else{throw Failure.invalidStage}'
assert s.count(old)==3
s=s.replace(old,'guard route != .heliosOuterWest || [.qualifiedHelios132X42,.qualifiedAsterionX44].contains(physical.scope) else{throw Failure.invalidStage}')
emit('CityPracticeStage.swift')
# Keep old X43 binding intact for actual negative control. New host-only
# copy imports the exact new sealed archive via a distinct scope.
load('CityHeliosProductBindingX43.swift','d335d0f7aaed0ccfcfb05be02919c17c85f9a3ac9eae397cd67ed15f33191d8d')
s=s.replace('X43','X44').replace('--highway-helios-x43','--highway-helios-x44')
change('("terrain-helios-14.json",298858,"a29098fcd95edcd384287ac67f7e42e2a57a3c5f5d8b97f5ba40a3b0b1ad3528")',
       '("terrain-asterion-36.json",722350,"d4cda080d15b0de3d7356ff642bd624a6c1ad571cfdbe9e4233e80946275e055")')
s=s.replace('.qualifiedHelios132X42','.qualifiedAsterionX44')
emit('CityHeliosProductBindingX44.swift')
print('X44 session/Stage scopes',*(sha256((out/f).read_bytes()).hexdigest() for f in ['CityVehicleSession.swift','CityGreenStart.swift','CityCheckpoint.swift','CityHeliosAdmission.swift','CityPracticeStage.swift','CityHeliosProductBindingX44.swift']))
