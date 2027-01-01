"""Exact Build54 (+ previously qualified command latency) -> isolated product55.
No host-only start flag/new app, no new save key, no package or push.
"""
from pathlib import Path
import hashlib,json,sys
BASE="d9a296d777543843914d2e63e5f16d56e4af7e4db7d678ff0f72491d1bf1ab15"
def digest(f):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def transform(f):
 assert len(f)==344 and digest(f)==BASE,"requires Build54+qualified command latency"
 out=dict(f)
 def patch(name,*edits):
  n=name+'.swift';s=out[n].decode()
  for a,b,*count in edits:
   want=count[0] if count else 1
   assert s.count(a)==want,(name,a[:110],s.count(a),want)
   s=s.replace(a,b)
  out[n]=s.encode()
 patch('CityTileArchive',
  ('    static var asterionSceneIDs:[Int] {\n        #if HIGHWAY_CITY_STAGE_HOST_ONLY','''    static var asterionSceneIDs:[Int] {
        #if HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE
        return CityExpandedScopeSeal.north115.ids
        #elseif HIGHWAY_CITY_STAGE_HOST_ONLY'''),
  ('enum CityPhysicalArchiveScope:Equatable {\n    case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42,qualifiedAsterionX44,qualifiedAsterionDamageX45','''/// Immutable qualification descriptor; future scope additions need their own
/// exact schema/digest, owners, static/shape witnesses and range envelope.
/// No runtime construction from arbitrary IDs or a remotely supplied pack.
struct CityExpandedScopeSeal {
    let ids:[Int],schema,staticCount,streetCount,bytes:Int
    let leaf,sha:String
    let checkpointMinZ:Double
    private let additionalOwnerRegion:[Int:Int],additionalStreetKinds:[Int:String]
    private init(ids:[Int],schema:Int,staticCount:Int,streetCount:Int,bytes:Int,leaf:String,sha:String,checkpointMinZ:Double,
                 additionalOwnerRegion:[Int:Int],additionalStreetKinds:[Int:String]){
        self.ids=ids;self.schema=schema;self.staticCount=staticCount;self.streetCount=streetCount;self.bytes=bytes;self.leaf=leaf;self.sha=sha
        self.checkpointMinZ=checkpointMinZ;self.additionalOwnerRegion=additionalOwnerRegion;self.additionalStreetKinds=additionalStreetKinds
    }
    static let north115=Self(ids:(CityTileGrid.damageIDs+[115]).sorted(),schema:7,staticCount:160,streetCount:1437,
        bytes:777003,leaf:"terrain-asterion-39.json",sha:"df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22",
        checkpointMinZ:-360,additionalOwnerRegion:[115:1],additionalStreetKinds:[1905:"urn",1906:"crates",1907:"cone",1908:"urn",1909:"urn",1910:"crates",1911:"cone"])
    func region(_ id:Int)->Int?{additionalOwnerRegion[id]}
    func acceptsStreet(id:Int,kind:String)->Bool{additionalStreetKinds[id]==kind}
}
enum CityPhysicalArchiveScope:Equatable {
    case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42,qualifiedAsterionX44,qualifiedAsterionDamageX45,qualifiedAsterionNorthX46
    var extraSeal:CityExpandedScopeSeal?{
        switch self{case .qualifiedAsterionNorthX46:return .north115;default:return nil}
    }
    var damageFamily:Bool{self == .qualifiedAsterionDamageX45 || extraSeal != nil}
    var damageFamilyIDs:[Int]{extraSeal?.ids ?? CityTileGrid.damageIDs}
    var checkpointMinZ:Double{extraSeal?.checkpointMinZ ?? -240}
    var extraEnabled:Bool{
        if extraSeal==nil{return true}
        #if HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE
        return self == .qualifiedAsterionNorthX46
        #else
        return false
        #endif
    }'''),
  ('case .qualifiedAsterionDamageX45:return CityTileGrid.damageIDs}','case .qualifiedAsterionDamageX45:return CityTileGrid.damageIDs;case .qualifiedAsterionNorthX46:return CityExpandedScopeSeal.north115.ids}'),
  ('case .qualifiedAsterionDamageX45:return 6}','case .qualifiedAsterionDamageX45:return 6;case .qualifiedAsterionNorthX46:return CityExpandedScopeSeal.north115.schema}'),
  ('case .qualifiedAsterionDamageX45:return 160}','case .qualifiedAsterionDamageX45:return 160;case .qualifiedAsterionNorthX46:return CityExpandedScopeSeal.north115.staticCount}'),
  ('case .qualifiedAsterionDamageX45:return 1414}','case .qualifiedAsterionDamageX45:return 1414;case .qualifiedAsterionNorthX46:return CityExpandedScopeSeal.north115.streetCount}'),
  ('fileprivate var payloadLimit:Int {self == .qualifiedAsterionDamageX45 ? 760816:', 'fileprivate var payloadLimit:Int {if let seal=extraSeal{return seal.bytes};return self == .qualifiedAsterionDamageX45 ? 760816:'),
  ('        if heightRoot != nil && scope != .qualifiedAsterionDamageX45 {throw CityTileError.unsupportedSource}', '''        guard scope.extraEnabled else{throw CityTileError.unsupportedSource}
        if heightRoot != nil && !scope.damageFamily {throw CityTileError.unsupportedSource}
        // New product scope must use the authenticated seekable height file.
        // Old scopes retain their exact prior load/inline qualification paths.
        if let seal=scope.extraSeal{
            guard heightRoot != nil,data.count==seal.bytes,CityArchiveDigest.hex(data)==seal.sha else{throw CityTileError.unsupportedSource}
        }'''),
  ('scope == .qualifiedAsterionX44 || scope == .qualifiedAsterionDamageX45','scope == .qualifiedAsterionX44 || scope.damageFamily',4),
  ('allowDamage:scope == .qualifiedAsterionDamageX45)','allowDamage:scope.damageFamily)',2),
  ('func validate(allowMarble:Bool=false,allowAsterion:Bool=false,allowDamage:Bool=false) throws {','func validate(allowMarble:Bool=false,allowAsterion:Bool=false,allowDamage:Bool=false,additional:CityExpandedScopeSeal?=nil) throws {',2),
  ('        guard kinds.contains(kind) || marbleShape || asterionShape || damage,','''        let additionalStreet=additional?.acceptsStreet(id:id,kind:kind) ?? false
        guard kinds.contains(kind) || marbleShape || asterionShape || damage || additionalStreet,'''),
  ('for s in wire.streetRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42,allowAsterion:scope == .qualifiedAsterionX44 || scope.damageFamily,allowDamage:scope.damageFamily)}',
   'for s in wire.streetRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42,allowAsterion:scope == .qualifiedAsterionX44 || scope.damageFamily,allowDamage:scope.damageFamily,additional:scope.extraSeal)}'),
  ('t.region==((CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) ? 3:4)','t.region==(scope.extraSeal?.region(t.id) ?? ((CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) ? 3:4))'),
  ('scope == .qualifiedAsterionDamageX45 ? CityTileGrid.damageStaticIDs','scope.damageFamily ? CityTileGrid.damageStaticIDs'))
 patch('CityVehicleSession',
  ('let damage=archive.scope == .qualifiedAsterionDamageX45','''let damage=archive.scope.damageFamily
        if archive.scope.extraSeal != nil {
            // The product launch is the actual original Orbital constructor.
            // No host travel witness/developer start is admitted by this scope.
            guard archive.scope.extraEnabled,damageOrbitalWitness,start == .orbital,tiles==CityTileGrid.scopeIDs else{throw CityTileError.unsupportedSource}
        }'''))
 patch('CityCheckpoint',
  ('    private let asterion:Bool,damage:Bool','    private let asterion:Bool,damage:Bool\n    private let damageIDs:[Int],checkpointMinZ:Double'),
  ('damage = archive.scope == .qualifiedAsterionDamageX45','damage = archive.scope.damageFamily\n        damageIDs=archive.scope.damageFamilyIDs;checkpointMinZ=archive.scope.checkpointMinZ'),
  ('damage ? CityTileGrid.damageIDs:CityTileGrid.qualifiedAsterionX44IDs','damage ? damageIDs:CityTileGrid.qualifiedAsterionX44IDs',2),
  ('let zRange:ClosedRange<Double> = wide13 ? -240...240 : 0...240','let zRange:ClosedRange<Double> = wide13 ? checkpointMinZ...240 : 0...240'),
  ('(-240..<240).contains(z)','(checkpointMinZ..<240).contains(z)'))
 patch('CityHeliosAdmission',
  ('            } else if archive.scope == .qualifiedAsterionDamageX45 {','''            } else if let seal=archive.scope.extraSeal{
                guard archive.scope.extraEnabled,archive.tileIDs==seal.ids else{throw CityHeliosAdmissionError.unsupportedScope}
                ids=Set(seal.ids)
            } else if archive.scope == .qualifiedAsterionDamageX45 {'''))
 patch('CityGreenStart',
  ('(physicalScope == .qualifiedAsterionDamageX45 ? CityTileGrid.damageIDs : physicalScope == .qualifiedAsterionX44 ?','(physicalScope.damageFamily ? physicalScope.damageFamilyIDs : physicalScope == .qualifiedAsterionX44 ?'))
 patch('CityStreetResponse',('archive.scope == .qualifiedAsterionDamageX45','archive.scope.damageFamily',2))
 # Keep Build54's qualified pool/portal lanes and existing shape restrictions.
 patch('CityGroundedWallResponse',('archive.scope == .qualifiedAsterionDamageX45','archive.scope.damageFamily',4))
 patch('CityPracticeStage',
  ('guard start == .orbital,helios.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}\n                admitted.append(.qualifiedAsterionDamageX45)','guard start == .orbital,helios.scope.damageFamily,helios.scope.extraEnabled else{throw CityStageError.unsupportedScope}\n                admitted.append(helios.scope)'),
  ('recoveryResources?.archive.scope == .qualifiedAsterionDamageX45 && recoveryResources?.extendedOrbital==true','recoveryResources?.archive.scope.damageFamily==true && recoveryResources?.archive.scope.extraEnabled==true && recoveryResources?.extendedOrbital==true'),
  ('recovery.archive.scope == .qualifiedAsterionDamageX45 && start == .orbital && recovery.extendedOrbital','recovery.archive.scope.damageFamily && recovery.archive.scope.extraEnabled && start == .orbital && recovery.extendedOrbital'),
  ('guard physical.scope==domain.scope else{throw Failure.invalidStage}','guard domain.available,physical.scope==domain.scope else{throw Failure.invalidStage}',2),
  ('recoveryResources?.archive.scope != .qualifiedAsterionDamageX45,!heliosX43SeenInterval','recoveryResources?.archive.scope.damageFamily != true,!heliosX43SeenInterval'),
  ('let damage=scope == .qualifiedAsterionDamageX45','let damage=scope?.damageFamily==true && scope?.extraEnabled==true'))
 patch('CityAdvancedPalmCatalogue',
  ('(archive.scope == .qualifiedAsterionDamageX45 && archive.tileIDs==CityTileGrid.damageIDs && archive.streetCount==1414))','(archive.scope == .qualifiedAsterionDamageX45 && archive.tileIDs==CityTileGrid.damageIDs && archive.streetCount==1414) ||\n               (archive.scope.extraEnabled && archive.scope.extraSeal.map{archive.tileIDs==$0.ids && archive.streetCount==$0.streetCount}==true))'),
  ('expectedPhysical:Set<Int>=archive.scope == .qualifiedAsterionDamageX45 ?','expectedPhysical:Set<Int>=archive.scope.damageFamily ?'))
 patch('CityHeliosProductBindingX44',
  ('case base36,extended38\n    static var product:Self {\n        #if HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','''case base36,extended38,extended39
    static var product:Self {
        #if HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE
        return .extended39
        #elseif HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE'''),
  ('    var scope:CityPhysicalArchiveScope{self == .base36 ? .qualifiedAsterionX44:.qualifiedAsterionDamageX45}\n    var tileIDs:[Int]{self == .base36 ? CityTileGrid.qualifiedAsterionX44IDs:CityTileGrid.damageIDs}\n    var label:String{self == .base36 ? "36-owner":"38-owner"}','''    var scope:CityPhysicalArchiveScope{
        switch self{case .base36:return .qualifiedAsterionX44;case .extended38:return .qualifiedAsterionDamageX45;case .extended39:return .qualifiedAsterionNorthX46}
    }
    var available:Bool{
        switch self {
        case .base36:return true
        case .extended38:
            #if HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
            return true
            #else
            return false
            #endif
        case .extended39:return scope.extraEnabled
        }
    }
    var tileIDs:[Int]{self == .base36 ? CityTileGrid.qualifiedAsterionX44IDs:scope.damageFamilyIDs}
    var label:String{"\(tileIDs.count)-owner"}'''),
  ('        if let heightRoot {\n            guard domain == .extended38,heightRoot.isFileURL,','''        guard domain.available else{throw Failure.invalidRoot}
        if domain.scope.extraSeal != nil && heightRoot==nil{throw Failure.invalidRoot}
        if let heightRoot {
            guard domain != .base36,heightRoot.isFileURL,'''),
  ('        let full=base.union([expandedTerrain.name])\n        #if HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n        guard domain == .base36 ? (actual==base || actual==full):actual==full else{throw Failure.invalidRoot}','''        let full=base.union([expandedTerrain.name])
        #if HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE
        let more=full.union([CityExpandedScopeSeal.north115.leaf])
        let admitted:Bool
        switch domain{
        case .base36:admitted=actual==base || actual==full || actual==more
        case .extended38:admitted=actual==full || actual==more
        case .extended39:admitted=actual==more
        }
        guard admitted else{throw Failure.invalidRoot}
        #elseif HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        guard domain == .base36 ? (actual==base || actual==full):actual==full else{throw Failure.invalidRoot}'''),
  ('        let chosen=domain == .base36 ? leaves:[expandedTerrain]+Array(leaves.dropFirst())','''        let chosen:[(name:String,bytes:Int,digest:String)]
        if let seal=domain.scope.extraSeal{chosen=[(seal.leaf,seal.bytes,seal.sha)]+Array(leaves.dropFirst())}
        else {chosen=domain == .base36 ? leaves:[expandedTerrain]+Array(leaves.dropFirst())}'''))
 patch('CityAsterionProductController',
  ('heightRoot:selected == .extended38 ? root.appendingPathComponent','heightRoot:selected != .base36 ? root.appendingPathComponent'),
  ('let archive=try CityTileArchive(data:p.terrain,scope:p.scope)','let archive=try CityTileArchive(data:p.terrain,scope:p.scope,heightRoot:p.scope.extraSeal != nil ? p.heightRoot:nil)'))
 # New product flag must be supplied along with prior 38 gate and actual
 # native product preview flags. Keep the 344-file graph and old lane owners.
 changed={n for n in f if f[n]!=out[n]}
 assert changed=={n+'.swift' for n in ['CityTileArchive','CityVehicleSession','CityCheckpoint','CityHeliosAdmission','CityGreenStart','CityStreetResponse','CityGroundedWallResponse','CityPracticeStage','CityAdvancedPalmCatalogue','CityHeliosProductBindingX44','CityAsterionProductController']}
 assert len(out)==344
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);assert not b.exists()
 f={p.name:p.read_bytes() for p in a.iterdir()};out=transform(f)
 b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_CITY_PRODUCT39_GRAPH_PASS baseline='+digest(f)+' candidate='+digest(out)+' inputs='+str(len(out))+' actualProductFlag=HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE oldOtherOwnersUnchanged=true noIPA=true')
