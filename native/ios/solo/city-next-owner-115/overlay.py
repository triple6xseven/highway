#!/usr/bin/env python3
"""Build a test-only source graph overlay. Never apply to live app or user tree."""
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
def patch(name, edits):
 p=src/(name+'.swift');raw=p.read_bytes()
 assert hashlib.sha256(raw).hexdigest()==pins[name],name
 text=raw.decode()
 for old,new,count in edits:
  assert text.count(old)==count,(name,old[:120],text.count(old),count)
  text=text.replace(old,new)
 (dst/p.name).write_text(text)
patch('CityTileArchive',[
 ('    static let damageIDs = (qualifiedAsterionX44IDs+[148,167]).sorted()', '    static let damageIDs = (qualifiedAsterionX44IDs+[148,167]).sorted()\n    static let hostNorth115IDs=(damageIDs+[115]).sorted()',1),
 ('case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42,qualifiedAsterionX44,qualifiedAsterionDamageX45','case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42,qualifiedAsterionX44,qualifiedAsterionDamageX45,hostNorth115\n    var damageFamily:Bool { self == .qualifiedAsterionDamageX45 || self == .hostNorth115 }',1),
 ('case .qualifiedAsterionDamageX45:return CityTileGrid.damageIDs}', 'case .qualifiedAsterionDamageX45:return CityTileGrid.damageIDs;case .hostNorth115:return CityTileGrid.hostNorth115IDs}',1),
 ('case .qualifiedAsterionDamageX45:return 6}', 'case .qualifiedAsterionDamageX45:return 6;case .hostNorth115:return 7}',1),
 ('case .qualifiedAsterionDamageX45:return 160}', 'case .qualifiedAsterionDamageX45:return 160;case .hostNorth115:return 160}',1),
 ('case .qualifiedAsterionDamageX45:return 1414}', 'case .qualifiedAsterionDamageX45:return 1414;case .hostNorth115:return 1437}',1),
 ('self == .qualifiedAsterionDamageX45 ? 760816:', 'self == .hostNorth115 ? 777003:self == .qualifiedAsterionDamageX45 ? 760816:',1),
 ('if heightRoot != nil && scope != .qualifiedAsterionDamageX45', 'if heightRoot != nil && !scope.damageFamily',1),
 ('        let wire:Wire\n', '''        if scope == .hostNorth115 {
            guard data.count==777003,CityArchiveDigest.hex(data)=="df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22" else{throw CityTileError.unsupportedSource}
        }
        let wire:Wire
''',1),
 ('scope == .qualifiedAsterionX44 || scope == .qualifiedAsterionDamageX45','scope == .qualifiedAsterionX44 || scope.damageFamily',4),
 ('allowDamage:scope == .qualifiedAsterionDamageX45)','allowDamage:scope.damageFamily)',2),
 ('func validate(allowMarble:Bool=false,allowAsterion:Bool=false,allowDamage:Bool=false) throws {','func validate(allowMarble:Bool=false,allowAsterion:Bool=false,allowDamage:Bool=false,allowNorth:Bool=false) throws {',2),
 ('        guard kinds.contains(kind) || marbleShape || asterionShape || damage,','''        let north=allowNorth && (kind=="urn" && [1905,1908,1909].contains(id) || kind=="crates" && [1906,1910].contains(id) || kind=="cone" && [1907,1911].contains(id))
        guard kinds.contains(kind) || marbleShape || asterionShape || damage || north,''',1),
 ('for s in wire.streetRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42,allowAsterion:scope == .qualifiedAsterionX44 || scope.damageFamily,allowDamage:scope.damageFamily)}',
  'for s in wire.streetRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42,allowAsterion:scope == .qualifiedAsterionX44 || scope.damageFamily,allowDamage:scope.damageFamily,allowNorth:scope == .hostNorth115)}',1),
 ('t.region==((CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) ? 3:4)','t.region==(scope == .hostNorth115 && t.id==115 ? 1:(CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) ? 3:4)',1),
 ('scope == .qualifiedAsterionDamageX45 ? CityTileGrid.damageStaticIDs','scope.damageFamily ? CityTileGrid.damageStaticIDs',1),
])
patch('CityVehicleSession',[
 ('    case damageCenter,damageFoot,damageShelter','    case damageCenter,damageFoot,damageShelter,north115Witness',1),
 ('        case .damageCenter:return','        case .north115Witness:return (-180,-199,0,0)\n        case .damageCenter:return',1),
 ('let damage=archive.scope == .qualifiedAsterionDamageX45','''let damage=archive.scope.damageFamily
        let northWitness=start == .north115Witness && damage && tiles==[133]
        guard archive.scope != .hostNorth115 || northWitness, start != .north115Witness || northWitness else{throw CityTileError.unsupportedSource}''',1),
 ('guard damage==damageStart || damageOrbitalWitness else','guard damage==damageStart || damageOrbitalWitness || northWitness else',1),
 ('if damage && !damageOrbitalWitness {','if damage && !damageOrbitalWitness && !northWitness {',1),
 ('guard (!damage && !damageStart) || damageOrbitalWitness else','guard (!damage && !damageStart) || damageOrbitalWitness || northWitness else',1),
 ('if outer132 && !damageStart && !orbitalWitness &&','if outer132 && !damageStart && !orbitalWitness && !northWitness &&',1),
 ('case .orbital where orbitalWitness:break','case .orbital where orbitalWitness:break\n            case .north115Witness where northWitness:break',1),
 ('case .helios133, .helios134, .helios135, .helios136, .helios151, .helios154, .helios190:\n            guard expanded','case .helios133, .helios134, .helios135, .helios136, .helios151, .helios154, .helios190, .north115Witness:\n            guard expanded',1)
])
patch('CityCheckpoint',[
 ('    private let asterion:Bool,damage:Bool','    private let asterion:Bool,damage:Bool,north:Bool',1),
 ('damage = archive.scope == .qualifiedAsterionDamageX45','damage = archive.scope.damageFamily\n        north = archive.scope == .hostNorth115',1),
 ('damage ? CityTileGrid.damageIDs:CityTileGrid.qualifiedAsterionX44IDs','damage ? (north ? CityTileGrid.hostNorth115IDs:CityTileGrid.damageIDs):CityTileGrid.qualifiedAsterionX44IDs',2),
 ('let zRange:ClosedRange<Double> = wide13 ? -240...240 : 0...240','let zRange:ClosedRange<Double> = north ? -360...240 : (wide13 ? -240...240 : 0...240)',1),
 ('(-240..<240).contains(z)','((north ? -360.0 : -240.0)..<240).contains(z)',1)
])
patch('CityHeliosAdmission',[
 ('            if archive.scope == .qualifiedAsterionX44 {','''            if archive.scope == .hostNorth115 {
                guard archive.tileIDs==CityTileGrid.hostNorth115IDs else{throw CityHeliosAdmissionError.unsupportedScope}
                ids=Set(archive.tileIDs)
            } else if archive.scope == .qualifiedAsterionX44 {''',1)
])
patch('CityGreenStart',[
 ('(physicalScope == .qualifiedAsterionDamageX45 ? CityTileGrid.damageIDs : physicalScope == .qualifiedAsterionX44 ?','(physicalScope.damageFamily ? (physicalScope == .hostNorth115 ? CityTileGrid.hostNorth115IDs:CityTileGrid.damageIDs) : physicalScope == .qualifiedAsterionX44 ?',1)
])
patch('CityStreetResponse',[
 ('archive.scope == .qualifiedAsterionDamageX45','archive.scope.damageFamily',2)
])
patch('CityGroundedWallResponse',[
 ('archive.scope == .qualifiedAsterionDamageX45','archive.scope.damageFamily',2)
])
print("HOST_NORTH115_OVERLAY_SOURCE_LOCKED",sorted(pins))
