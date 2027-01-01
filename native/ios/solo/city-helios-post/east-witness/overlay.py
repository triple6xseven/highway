"""Private host-only 38+172 road witness; no live app or post whitelist."""
import sys,hashlib
from pathlib import Path
src,dst=map(Path,sys.argv[1:])
pins={
 'CityTileArchive':'9434ef6eaff4f25ca22be2da615b5c6678c54388c929760c703451882226b4be',
 'CityVehicleSession':'981755e63c997c666ae554a3f7fe036eafa36a355b91941a645fd26e70c31dd0',
 'CityCheckpoint':'5c610719d8cbe810b2edead1957a76eac4b9963cb0de4f976a11895caeeac4bf',
 'CityHeliosAdmission':'b52e7e793b758dc74eda3044b92d254631fc609b26910f55605bd264de6419ad',
 'CityGreenStart':'62b49b5c86b9c0a828c61a29c75432f8575e693caee8fd718dd9c2ae0b5e86eb',
 'CityStreetResponse':'fb2d9542e2b22b14740589139b2c35ef9e16f3d164fcaac0079ae9686fe00bc1',
 'CityGroundedWallResponse':'1686303aa731e9ce0d7dd76508e49edabfc41bc7589bca52b8c66e6700102992'}
dst.mkdir(exist_ok=False)
def patch(name,edits):
 p=src/(name+'.swift');raw=p.read_bytes()
 assert hashlib.sha256(raw).hexdigest()==pins[name],name
 text=raw.decode()
 for old,new,count in edits:
  assert text.count(old)==count,(name,old[:120],text.count(old),count)
  text=text.replace(old,new)
 (dst/p.name).write_text(text)
patch('CityTileArchive',[
 ('    static let damageIDs = (qualifiedAsterionX44IDs+[148,167]).sorted()', '    static let damageIDs = (qualifiedAsterionX44IDs+[148,167]).sorted()\n    static let hostEast172IDs=(damageIDs+[172]).sorted()',1),
 ('case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42,qualifiedAsterionX44,qualifiedAsterionDamageX45','case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42,qualifiedAsterionX44,qualifiedAsterionDamageX45,hostEast172\n    var damageFamily:Bool { self == .qualifiedAsterionDamageX45 || self == .hostEast172 }',1),
 ('case .qualifiedAsterionDamageX45:return CityTileGrid.damageIDs}', 'case .qualifiedAsterionDamageX45:return CityTileGrid.damageIDs;case .hostEast172:return CityTileGrid.hostEast172IDs}',1),
 ('case .qualifiedAsterionDamageX45:return 6}', 'case .qualifiedAsterionDamageX45:return 6;case .hostEast172:return 7}',1),
 ('case .qualifiedAsterionDamageX45:return 160}', 'case .qualifiedAsterionDamageX45:return 160;case .hostEast172:return 169}',1),
 ('case .qualifiedAsterionDamageX45:return 1414}', 'case .qualifiedAsterionDamageX45:return 1414;case .hostEast172:return 1459}',1),
 ('self == .qualifiedAsterionDamageX45 ? 760816:', 'self == .hostEast172 ? 784951:self == .qualifiedAsterionDamageX45 ? 760816:',1),
 ('if heightRoot != nil && scope != .qualifiedAsterionDamageX45', 'if heightRoot != nil && !scope.damageFamily',1),
 ('        let wire:Wire\n', '''        if scope == .hostEast172 {
            guard data.count==784951,CityArchiveDigest.hex(data)=="b4a31d93f61f43e73377e0ac95660f934e460d75be61c9967cea05af13490d55" else{throw CityTileError.unsupportedSource}
        }
        let wire:Wire
''',1),
 ('scope == .qualifiedAsterionX44 || scope == .qualifiedAsterionDamageX45','scope == .qualifiedAsterionX44 || scope.damageFamily',4),
 ('allowDamage:scope == .qualifiedAsterionDamageX45)','allowDamage:scope.damageFamily)',2),
 ('''                let expected=t.id==170 ? CityPoolFeature(index:0,x:-52,y:0,z:76,r:12) :
                    CityPoolFeature(index:1,x:46,y:0,z:75,r:11)
                guard [170,171].contains(t.id),pool==expected else {throw CityTileError.invalidGeometry}
            } else if [170,171].contains(t.id){throw CityTileError.invalidGeometry}''',
  '''                let expected:CityPoolFeature
                switch t.id {
                case 170:expected = .init(index:0,x:-52,y:0,z:76,r:12)
                case 171:expected = .init(index:1,x:46,y:0,z:75,r:11)
                case 172 where scope == .hostEast172:expected = .init(index:4,x:202,y:0,z:63,r:8)
                default:throw CityTileError.invalidGeometry
                }
                guard pool==expected else {throw CityTileError.invalidGeometry}
            } else if [170,171].contains(t.id) || (scope == .hostEast172 && t.id==172){throw CityTileError.invalidGeometry}''',1),
 ('            if (scope == .qualifiedAsterionX44 || scope.damageFamily) && (CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) {','''            if scope == .hostEast172 && t.id==172 {
                guard nearby.map(\\.serial)==[429,430,431,432,1262,1263,1264,1265,1266],
                      nearby.allSatisfy({$0.area==4 && !$0.requiresMouthSolver &&
                      ((429...432).contains($0.serial) ? $0.kind=="tower" && $0.heliosPost==nil :
                       $0.kind=="sceneProp" && $0.heliosPost==true)}) else{throw CityTileError.invalidGeometry}
            }else if (scope == .qualifiedAsterionX44 || scope.damageFamily) && (CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) {''',1),
 ('scope == .qualifiedAsterionDamageX45 ? CityTileGrid.damageStaticIDs','scope.damageFamily ? CityTileGrid.damageStaticIDs',1),
])
patch('CityVehicleSession',[
 ('let damage=archive.scope == .qualifiedAsterionDamageX45','''let damage=archive.scope.damageFamily
        guard archive.scope != .hostEast172 || (damageOrbitalWitness && start == .orbital && tiles==CityTileGrid.scopeIDs)else{throw CityTileError.unsupportedSource}''',1),
])
patch('CityCheckpoint',[
 ('    private let asterion:Bool,damage:Bool','    private let asterion:Bool,damage:Bool,east:Bool',1),
 ('damage = archive.scope == .qualifiedAsterionDamageX45','damage = archive.scope.damageFamily\n        east = archive.scope == .hostEast172',1),
 ('damage ? CityTileGrid.damageIDs:CityTileGrid.qualifiedAsterionX44IDs','damage ? (east ? CityTileGrid.hostEast172IDs:CityTileGrid.damageIDs):CityTileGrid.qualifiedAsterionX44IDs',2),
])
patch('CityHeliosAdmission',[
 ('            if archive.scope == .qualifiedAsterionX44 {','''            if archive.scope == .hostEast172 {
                guard archive.tileIDs==CityTileGrid.hostEast172IDs else{throw CityHeliosAdmissionError.unsupportedScope}
                ids=Set(archive.tileIDs)
            } else if archive.scope == .qualifiedAsterionX44 {''',1)
])
patch('CityGreenStart',[
 ('(physicalScope == .qualifiedAsterionDamageX45 ? CityTileGrid.damageIDs : physicalScope == .qualifiedAsterionX44 ?','(physicalScope.damageFamily ? (physicalScope == .hostEast172 ? CityTileGrid.hostEast172IDs:CityTileGrid.damageIDs) : physicalScope == .qualifiedAsterionX44 ?',1)
])
patch('CityStreetResponse',[('archive.scope == .qualifiedAsterionDamageX45','archive.scope.damageFamily',2)])
# Preserve old actual wall shape gate; this clear-road test may not accept
# a new post strike, tip, pool support or unknown face.
patch('CityGroundedWallResponse',[('archive.scope == .qualifiedAsterionDamageX45','archive.scope.damageFamily',2)])
print("HOST_EAST172_OVERLAY_SOURCE_LOCKED",sorted(pins))
