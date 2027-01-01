"""Host-only narrow default-Orbital SW205. No Stage renderer or gameplay activation."""
from pathlib import Path
import hashlib,sys
src,dst=map(Path,sys.argv[1:]);dst.mkdir()
pins={
'CityTileArchive':'9434ef6eaff4f25ca22be2da615b5c6678c54388c929760c703451882226b4be',
'CityVehicleSession':'981755e63c997c666ae554a3f7fe036eafa36a355b91941a645fd26e70c31dd0',
'CityCheckpoint':'5c610719d8cbe810b2edead1957a76eac4b9963cb0de4f976a11895caeeac4bf',
'CityHeliosAdmission':'16821b8d16ffa90f50bee9cc147084d094004acb9d07eaa4ce10e6e5ce898b34',
'CityGreenStart':'62b49b5c86b9c0a828c61a29c75432f8575e693caee8fd718dd9c2ae0b5e86eb',
'CityStreetResponse':'fb2d9542e2b22b14740589139b2c35ef9e16f3d164fcaac0079ae9686fe00bc1',
'CityGroundedWallResponse':'72468241e0d170590c077c5ee2a01b036797bb6c1bedde0df4b38937c90790eb',
}
def patch(name,edits):
 p=src/(name+'.swift');raw=p.read_bytes();assert hashlib.sha256(raw).hexdigest()==pins[name],name
 s=raw.decode()
 for a,b,n in edits:
  assert s.count(a)==n,(name,a,s.count(a),n)
  s=s.replace(a,b)
 (dst/p.name).write_text(s)
patch('CityTileArchive',[
 ('    static let damageIDs = (qualifiedAsterionX44IDs+[148,167]).sorted()', '    static let damageIDs = (qualifiedAsterionX44IDs+[148,167]).sorted()\n    static let hostSW205IDs=(damageIDs+[205]).sorted()',1),
 ('case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42,qualifiedAsterionX44,qualifiedAsterionDamageX45','case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42,qualifiedAsterionX44,qualifiedAsterionDamageX45,hostSW205\n    var damageFamily:Bool {self == .qualifiedAsterionDamageX45 || self == .hostSW205}',1),
 ('case .qualifiedAsterionDamageX45:return CityTileGrid.damageIDs}', 'case .qualifiedAsterionDamageX45:return CityTileGrid.damageIDs;case .hostSW205:return CityTileGrid.hostSW205IDs}',1),
 ('case .qualifiedAsterionDamageX45:return 6}', 'case .qualifiedAsterionDamageX45:return 6;case .hostSW205:return 7}',1),
 ('case .qualifiedAsterionDamageX45:return 160}', 'case .qualifiedAsterionDamageX45:return 160;case .hostSW205:return 163}',1),
 ('case .qualifiedAsterionDamageX45:return 1414}', 'case .qualifiedAsterionDamageX45:return 1414;case .hostSW205:return 1451}',1),
 ('self == .qualifiedAsterionDamageX45 ? 760816:', 'self == .hostSW205 ? 781064:self == .qualifiedAsterionDamageX45 ? 760816:',1),
 ('if heightRoot != nil && scope != .qualifiedAsterionDamageX45','if heightRoot != nil && !scope.damageFamily',1),
 ('        let wire:Wire\n','''        if scope == .hostSW205{
            guard data.count==781064,CityArchiveDigest.hex(data)=="273fe6048b8a72ba8b9b907a3f2322700c02c95e966bbed3b668233a476e58c8" else{throw CityTileError.unsupportedSource}
        }
        let wire:Wire
''',1),
 ('scope == .qualifiedAsterionX44 || scope == .qualifiedAsterionDamageX45','scope == .qualifiedAsterionX44 || scope.damageFamily',4),
 ('func validate(allowMarble:Bool=false,allowAsterion:Bool=false,allowDamage:Bool=false) throws {','func validate(allowMarble:Bool=false,allowAsterion:Bool=false,allowDamage:Bool=false,allowSW:Bool=false) throws {',2),
 ('guard legacy || marble || ordinary || damage,','''let ordinaryHouse=allowSW && area==7 && kind=="house" && (527...529).contains(serial) &&
            rail==nil && extensionMouth==nil && heliosPost==nil && marketCounter==nil && meetGate==nil
        guard legacy || marble || ordinary || damage || ordinaryHouse,''',1),
 ('guard kinds.contains(kind) || marbleShape || asterionShape || damage,','''let south=allowSW && ((kind=="crates" && id==3864)||(kind=="cone" && id==3865)||(kind=="timber" && [10155,10156,10158,10159,10161].contains(id)))
        guard kinds.contains(kind) || marbleShape || asterionShape || damage || south,''',1),
 ('allowDamage:scope == .qualifiedAsterionDamageX45)}','allowDamage:scope.damageFamily,allowSW:scope == .hostSW205)}',2),
 ('t.region==((CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) ? 3:4)',
  't.region==(scope == .hostSW205 && t.id==205 ? 7:(CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) ? 3:4)',1),
 ('scope == .qualifiedAsterionDamageX45 ? CityTileGrid.damageStaticIDs','scope.damageFamily ? CityTileGrid.damageStaticIDs',1),
 ('            }else if t.id==132 {','''            }else if scope == .hostSW205 && t.id==205{
                guard nearby.map(\.serial)==[527,528,529] && nearby.allSatisfy({$0.kind=="house" && $0.area==7 && !$0.requiresMouthSolver})else{throw CityTileError.invalidGeometry}
            }else if t.id==132 {'''.replace('\x00',''),1)
])
patch('CityVehicleSession',[
 ('let damage=archive.scope == .qualifiedAsterionDamageX45','''let damage=archive.scope.damageFamily
        guard archive.scope != .hostSW205 || (start == .orbital && damageOrbitalWitness && tiles==CityTileGrid.scopeIDs)else{throw CityTileError.unsupportedSource}''',1)
])
patch('CityCheckpoint',[
 ('private let asterion:Bool,damage:Bool','private let asterion:Bool,damage:Bool,south:Bool',1),
 ('damage = archive.scope == .qualifiedAsterionDamageX45','damage = archive.scope.damageFamily\n        south = archive.scope == .hostSW205',1),
 ('damage ? CityTileGrid.damageIDs:CityTileGrid.qualifiedAsterionX44IDs','damage ? (south ? CityTileGrid.hostSW205IDs:CityTileGrid.damageIDs):CityTileGrid.qualifiedAsterionX44IDs',2),
 ('let zRange:ClosedRange<Double> = wide13 ? -240...240 : 0...240','let zRange:ClosedRange<Double> = south ? -240...360:(wide13 ? -240...240 : 0...240)',1),
 ('(-240..<240).contains(z)','(-240.0..<(south ? 360.0:240.0)).contains(z)',1)
])
patch('CityHeliosAdmission',[
 ('            if archive.scope == .qualifiedAsterionX44 {','''            if archive.scope == .hostSW205{
                guard archive.tileIDs==CityTileGrid.hostSW205IDs else{throw CityHeliosAdmissionError.unsupportedScope}
                ids=Set(archive.tileIDs)
            }else if archive.scope == .qualifiedAsterionX44 {''',1)
])
patch('CityGreenStart',[
 ('(physicalScope == .qualifiedAsterionDamageX45 ? CityTileGrid.damageIDs : physicalScope == .qualifiedAsterionX44 ?','(physicalScope.damageFamily ? (physicalScope == .hostSW205 ? CityTileGrid.hostSW205IDs:CityTileGrid.damageIDs) : physicalScope == .qualifiedAsterionX44 ?',1)
])
patch('CityStreetResponse',[
 ('archive.scope == .qualifiedAsterionDamageX45','archive.scope.damageFamily',2),
 # Newly retained cones/crates can appear in the actual broadphase, but
 # do not silently admit an unproved response. Existing ordered geometry
 # predicates still run first; actual contact is a genuine typed refusal.
 ('            let loss=min(0.12,','''            if archive.scope == .hostSW205 && [3864,3865].contains(o.id){throw CityStreetResponseError.unsupportedSite(o.id)}
            let loss=min(0.12,''',1)
])
patch('CityGroundedWallResponse',[
 ('archive.scope == .qualifiedAsterionDamageX45','archive.scope.damageFamily',4),
 ('guard (collider.kind=="tower" || marble || ordinary || damage || portal),collider.rail==nil','''let house=archive.scope == .hostSW205 && tile==205 && collider.kind=="house" && collider.area==7 && (527...529).contains(id)
            guard (collider.kind=="tower" || marble || ordinary || damage || portal || house),collider.rail==nil''',1)
])
print('ASHLEY_EXIT205_HOST_OVERLAY_SOURCE_LOCKED',sorted(pins))
