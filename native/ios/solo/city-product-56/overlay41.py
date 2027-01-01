#!/usr/bin/env python3
"""Build55 exact source -> candidate41. No default activation, no repo writes."""
from pathlib import Path
import hashlib,json,sys
BASE='726f201c42a31b5f60e9b18d2a44eaba1ee976405d16334557adb81ba1772591'
def digest(f):return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
FLAG41='(HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION || HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE) && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE'
def transform(f):
 assert len(f)==344 and digest(f)==BASE
 out=dict(f)
 def patch(name,*edits):
  n=name+'.swift';s=out[n].decode()
  for a,b,*count in edits:
   assert s.count(a)==(count[0] if count else 1),(n,a[:100],s.count(a))
   s=s.replace(a,b)
  out[n]=s.encode()
 # All new owner-specific geography, pool, static and street admission
 # lives here once. Other typed owners query the exact immutable descriptor.
 n='CityTileArchive.swift';s=out[n].decode();a=s.index('struct CityExpandedScopeSeal {');b=s.index('enum CityPhysicalArchiveScope:',a)
 s=s[:a]+'''struct CityExpandedScopeSeal {
    private struct StaticRule {
        let kind:String,area:Int,heliosPost:Bool?,houseFace:Bool
        func accepts(_ q:CityStaticCollider)->Bool{
            q.kind==kind && q.area==area && q.heliosPost==heliosPost && q.rail==nil &&
            q.extensionMouth==nil && q.marketCounter==nil && q.meetGate==nil && q.tapeBeachShelter==nil && q.shelterId==nil
        }
    }
    private struct StreetRule {
        let kind:String,contactUnqualified:Bool
    }
    private struct Owner {
        let id,region:Int,pool:CityPoolFeature?,statics:[Int:StaticRule],streets:[Int:StreetRule]
    }
    let schema,staticCount,streetCount,bytes:Int
    let leaf,sha:String
    let checkpointZ:ClosedRange<Double>
    let ids:[Int]
    private let owners:[Int:Owner],refusesUnqualifiedStreetContacts:Bool
    private init(schema:Int,staticCount:Int,streetCount:Int,bytes:Int,leaf:String,sha:String,checkpointZ:ClosedRange<Double>,
                 owners:[Owner],refusesUnqualifiedStreetContacts:Bool){
        self.ids=(CityTileGrid.damageIDs+owners.map(\\.id)).sorted()
        self.schema=schema;self.staticCount=staticCount;self.streetCount=streetCount;self.bytes=bytes;self.leaf=leaf;self.sha=sha
        self.checkpointZ=checkpointZ;self.owners=Dictionary(uniqueKeysWithValues:owners.map{($0.id,$0)})
        self.refusesUnqualifiedStreetContacts=refusesUnqualifiedStreetContacts
    }
    private static func streets(_ rows:[(String,[Int],Bool)])->[Int:StreetRule]{
        Dictionary(uniqueKeysWithValues:rows.flatMap{kind,ids,unqualified in ids.map{($0,.init(kind:kind,contactUnqualified:unqualified))}})
    }
    private static func staticRules(_ rows:[(String,Int,Bool?,Bool,[Int])])->[Int:StaticRule]{
        Dictionary(uniqueKeysWithValues:rows.flatMap{kind,area,post,house,ids in ids.map{($0,.init(kind:kind,area:area,heliosPost:post,houseFace:house))}})
    }
    private static let north=Owner(id:115,region:1,pool:nil,statics:[:],streets:streets([
        ("urn",[1905,1908,1909],false),("crates",[1906,1910],true),("cone",[1907,1911],true)]))
    private static let east=Owner(id:172,region:4,pool:.init(index:4,x:202,y:0,z:63,r:8),statics:staticRules([
        ("tower",4,nil,false,[429,430,431,432]),("sceneProp",4,true,false,[1262,1263,1264,1265,1266])]),streets:[:])
    private static let south=Owner(id:205,region:7,pool:nil,statics:staticRules([
        ("house",7,nil,true,[527,528,529])]),streets:streets([
        ("crates",[3864],true),("cone",[3865],true),("timber",[10155,10156,10158,10159,10161],false)]))
    // Build55 bytes and its already selected defaults remain unchanged.
    static let north115=Self(schema:7,staticCount:160,streetCount:1437,bytes:777003,
        leaf:"terrain-asterion-39.json",sha:"df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22",
        checkpointZ:-360...240,owners:[north],refusesUnqualifiedStreetContacts:false)
    // Source-only candidate; no flag enabling it is added to a shipping build.
    static let combined41=Self(schema:8,staticCount:172,streetCount:1519,bytes:821448,
        leaf:"terrain-asterion-41.json",sha:"3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69",
        checkpointZ:-360...360,owners:[north,east,south],refusesUnqualifiedStreetContacts:true)
    func region(_ id:Int)->Int?{owners[id]?.region}
    func pool(_ id:Int)->CityPoolFeature?{owners[id]?.pool}
    func acceptsStreet(id:Int,kind:String)->Bool{owners.values.contains{$0.streets[id]?.kind==kind}}
    func refusesStreetContact(id:Int,kind:String)->Bool{
        refusesUnqualifiedStreetContacts && owners.values.contains{owner in
            guard let rule=owner.streets[id]else{return false}
            return rule.kind==kind && rule.contactUnqualified
        }
    }
    fileprivate func acceptsStatic(_ q:CityStaticCollider)->Bool{owners.values.contains{$0.statics[q.serial]?.accepts(q)==true}}
    fileprivate func validatesNearby(owner:Int,statics:[CityStaticCollider])->Bool{
        guard let entry=owners[owner]else{return false}
        return statics.map(\\.serial)==entry.statics.keys.sorted() && statics.allSatisfy{entry.statics[$0.serial]?.accepts($0)==true}
    }
    fileprivate func qualifiedHouseFace(_ q:CityStaticCollider,owner:Int)->Bool{
        guard let rule=owners[owner]?.statics[q.serial]else{return false}
        return rule.houseFace && rule.accepts(q)
    }
}
''' +s[b:];out[n]=s.encode()
 patch('CityTileArchive',
  ('        #if HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE\n        return CityExpandedScopeSeal.north115.ids','        #if '+FLAG41+'\n        return CityExpandedScopeSeal.combined41.ids\n        #elseif HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE\n        return CityExpandedScopeSeal.north115.ids'),
  ('qualifiedAsterionDamageX45,qualifiedAsterionNorthX46\n','qualifiedAsterionDamageX45,qualifiedAsterionNorthX46,qualifiedAsterionCombinedX47\n'),
  ('switch self{case .qualifiedAsterionNorthX46:return .north115;default:return nil}','switch self{case .qualifiedAsterionNorthX46:return .north115;case .qualifiedAsterionCombinedX47:return .combined41;default:return nil}'),
  ('    var checkpointMinZ:Double{extraSeal?.checkpointMinZ ?? -240}','    var checkpointZ:ClosedRange<Double>{extraSeal?.checkpointZ ?? -240...240}'),
  ('''        if extraSeal==nil{return true}
        #if HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE
        return self == .qualifiedAsterionNorthX46
        #else
        return false
        #endif''','''        if extraSeal==nil{return true}
        #if '''+FLAG41+'''
        if self == .qualifiedAsterionCombinedX47{return true}
        #endif
        #if HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE
        return self == .qualifiedAsterionNorthX46
        #else
        return false
        #endif'''),
  ('    fileprivate var ids:[Int] {','    fileprivate var ids:[Int] {\n        if let seal=extraSeal{return seal.ids}'),
  ('    fileprivate var schema:Int {','    fileprivate var schema:Int {\n        if let seal=extraSeal{return seal.schema}'),
  ('    fileprivate var staticCount:Int {','    fileprivate var staticCount:Int {\n        if let seal=extraSeal{return seal.staticCount}'),
  ('    fileprivate var streetCount:Int {','    fileprivate var streetCount:Int {\n        if let seal=extraSeal{return seal.streetCount}'),
  *[(f'case .qualifiedAsterionNorthX46:return CityExpandedScopeSeal.north115.{key}}}', 'case .qualifiedAsterionNorthX46,.qualifiedAsterionCombinedX47:preconditionFailure("missing sealed scope")}')for key in ('ids','schema','staticCount','streetCount')],
  ('    fileprivate func qualifiedHouseFace(_ q:CityStaticCollider,owner:Int)->Bool{','    func qualifiedHouseFace(_ q:CityStaticCollider,owner:Int)->Bool{'),
  ('guard legacy || marble || ordinary || damage,','guard legacy || marble || ordinary || damage || additional?.acceptsStatic(self)==true,'),
  ('allowDamage:scope.damageFamily)}\n        for s in wire.streetRecords','allowDamage:scope.damageFamily,additional:scope.extraSeal)}\n        for s in wire.streetRecords'),
  ('''            if let pool=t.pool {
                let expected=t.id==170 ? CityPoolFeature(index:0,x:-52,y:0,z:76,r:12) :
                    CityPoolFeature(index:1,x:46,y:0,z:75,r:11)
                guard [170,171].contains(t.id),pool==expected else {throw CityTileError.invalidGeometry}
            } else if [170,171].contains(t.id){throw CityTileError.invalidGeometry}''','''            let expectedPool:CityPoolFeature?
            switch t.id{
            case 170:expectedPool = .init(index:0,x:-52,y:0,z:76,r:12)
            case 171:expectedPool = .init(index:1,x:46,y:0,z:75,r:11)
            default:expectedPool=scope.extraSeal?.pool(t.id)
            }
            guard t.pool==expectedPool else{throw CityTileError.invalidGeometry}'''),
  ('            if (scope == .qualifiedAsterionX44 || scope.damageFamily) && (CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) {','''            if let seal=scope.extraSeal,seal.region(t.id) != nil{
                guard seal.validatesNearby(owner:t.id,statics:nearby)else{throw CityTileError.invalidGeometry}
            }else if (scope == .qualifiedAsterionX44 || scope.damageFamily) && (CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) {'''))
 patch('CityCheckpoint',('checkpointMinZ:Double','checkpointZ:ClosedRange<Double>'),('checkpointMinZ=archive.scope.checkpointMinZ','checkpointZ=archive.scope.checkpointZ'),('wide13 ? checkpointMinZ...240 : 0...240','wide13 ? checkpointZ : 0...240'),('(checkpointMinZ..<240).contains(z)','(checkpointZ.lowerBound..<checkpointZ.upperBound).contains(z)'))
 patch('CityStreetResponse',('''            guard CityStreetFootprint.touches(o,dx,dz,f,c,reach),try knock(o,time,p.support,&next)else{continue}''','''            guard CityStreetFootprint.touches(o,dx,dz,f,c,reach)else{continue}
            // Source footprint was hit, but unqualified crates/cones have
            // no committed response in the 41-owner candidate.
            if archive.scope.extraSeal?.refusesStreetContact(id:o.id,kind:o.kind)==true{throw CityStreetResponseError.unsupportedSite(o.id)}
            guard try knock(o,time,p.support,&next)else{continue}'''))
 patch('CityGroundedWallResponse',('            guard (collider.kind=="tower" || marble || ordinary || damage || portal),collider.rail==nil','''            let house=archive.scope.extraSeal?.qualifiedHouseFace(collider,owner:tile)==true
            guard (collider.kind=="tower" || marble || ordinary || damage || portal || house),collider.rail==nil'''))
 patch('CityHeliosProductBindingX44',
  ('    case base36,extended38,extended39','    case base36,extended38,extended39,extended41'),
  ('        #if HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE\n        return .extended39','        #if HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n        return .extended41\n        #elseif HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE\n        return .extended39'),
  ('case .extended39:return .qualifiedAsterionNorthX46}','case .extended39:return .qualifiedAsterionNorthX46;case .extended41:return .qualifiedAsterionCombinedX47}'),
  ('case .extended39:return scope.extraEnabled','case .extended39,.extended41:return scope.extraEnabled'),
  ('    var tileIDs:[Int]{self == .base36 ? CityTileGrid.qualifiedAsterionX44IDs:scope.damageFamilyIDs}', '''    static var catalogue:[Self]{[.base36,.extended38,.extended39,.extended41].filter(\\.available)}
    var tileIDs:[Int]{self == .base36 ? CityTileGrid.qualifiedAsterionX44IDs:scope.damageFamilyIDs}'''),
  ('''        let full=base.union([expandedTerrain.name])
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
        guard domain == .base36 ? (actual==base || actual==full):actual==full else{throw Failure.invalidRoot}
        #else
        guard domain == .base36,actual==base else{throw Failure.invalidRoot}
        #endif''','''        // Inventory is a monotonic prefix of the same typed domain
        // catalogue. Old loaders can read their exact previous bytes if
        // the approved newer sibling also exists; cannot skip a sibling,
        // read unselected bytes, or admit any unverified extra file.
        var inventory=base,reached=(domain == .base36),admitted=reached && actual==base
        for candidate in CityExpandedWorldDomain.catalogue.dropFirst(){
            if candidate == .extended38{inventory.insert(expandedTerrain.name)}
            else if let seal=candidate.scope.extraSeal{inventory.insert(seal.leaf)}
            else{throw Failure.invalidRoot}
            if candidate==domain{reached=true}
            if reached && actual==inventory{admitted=true}
        }
        guard admitted else{throw Failure.invalidRoot}'''))
 changed={n for n in f if f[n]!=out[n]}
 assert changed=={n+'.swift' for n in ['CityTileArchive','CityCheckpoint','CityStreetResponse','CityGroundedWallResponse','CityHeliosProductBindingX44']},changed
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);assert not b.exists()
 f={p.name:p.read_bytes() for p in a.iterdir()};out=transform(f);b.mkdir();[(b/n).write_bytes(v) for n,v in out.items()]
 print('ASHLEY_CITY_SCOPE41_GRAPH_PASS baseline='+digest(f)+' candidate='+digest(out)+' inputs='+str(len(out))+' newScopeQualificationOnly=true existingDepthAndLatencyUnchanged=true noIPA=true')
