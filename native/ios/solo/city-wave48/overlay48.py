#!/usr/bin/env python3
"""Exact hardened41 graph -> isolated seven-owner wave48 qualification.
No product activation or source graph writes outside caller-owned output.
"""
from pathlib import Path
import hashlib,json,sys,collections
BASE='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22';ARCHIVE='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949';OWNERS=[137,155,173,191,206,208,209]
FLAG41='(HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION || HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE) && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE';FLAG48='HIGHWAY_CITY_EXPANDED_48_SCOPE_QUALIFICATION && '+FLAG41
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(f):return sha((json.dumps({n:sha(b)for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def owner_source(a):
 stat={r['serial']:r for r in a['staticRecords']};street={r['id']:r for r in a['streetRecords']};tiles={r['id']:r for r in a['tiles']}
 def array(ids):return '['+','.join(map(str,sorted(ids)))+']'
 lines=[]
 for id in OWNERS:
  t=tiles[id];assert t['pool'] is None and not t['floorRamps'] and t['staticOwned']==t['staticNearby'];statGroups=collections.defaultdict(list);streetGroups=collections.defaultdict(list)
  for sid in t['staticNearby']:
   q=stat[sid];assert q['kind'] in ('tower','house','keep','spire') and not set(q)-{'serial','kind','area','x','y','z','w','d','h','top'};statGroups[q['kind'],q['area']].append(sid)
  # Only additional variants and physical palms require a scope override.
  # Existing ordinary stock street kernels retain their authenticated type.
  for sid in sorted(set(t['streetOwned']).union(*map(set,t['contactBins']))):
   q=street[sid]
   if q['kind'] in ('cone','crates','urn','palm'):streetGroups[q['kind']].append(sid)
  sr=','.join(f'("{k}",{area},nil,true,{array(ids)})'for (k,area),ids in sorted(statGroups.items()))
  st=','.join(f'("{k}",{array(ids)},{str(k!="palm").lower()})'for k,ids in sorted(streetGroups.items()))
  lines.append(f'    private static let wave{id}=Owner(id:{id},region:{t["region"]},pool:nil,statics:staticRules([{sr}]),streets:streets([{st}]))')
 return '\n'.join(lines)+'\n'
def transform(f,archive):
 assert len(f)==344 and digest(f)==BASE and sha(archive)==ARCHIVE
 a=json.loads(archive);assert len(a['tiles'])==48 and len(a['staticRecords'])==194 and len(a['streetRecords'])==1797
 out=dict(f)
 def patch(name,*edits):
  n=name+'.swift';s=out[n].decode()
  for x,y,*count in edits:
   assert s.count(x)==(count[0] if count else 1),(n,x[:100],s.count(x));s=s.replace(x,y)
  out[n]=s.encode()
 patch('CityTileArchive',
  ('        #if '+FLAG41+'\n        return CityExpandedScopeSeal.combined41.ids','        #if '+FLAG48+'\n        return CityExpandedScopeSeal.wave48.ids\n        #elseif '+FLAG41+'\n        return CityExpandedScopeSeal.combined41.ids'),
  ('heliosPost:Bool?,houseFace:Bool','heliosPost:Bool?,groundedFace:Bool'),
  ('    let checkpointZ:ClosedRange<Double>','    let checkpointZ:ClosedRange<Double>\n    let checkpointXMax:Double,additionalPalmIDs:Set<Int>'),
  ('leaf:String,sha:String,checkpointZ:ClosedRange<Double>,\n                 owners:[Owner]','leaf:String,sha:String,checkpointZ:ClosedRange<Double>,checkpointXMax:Double=240,\n                 owners:[Owner]'),
  ('        self.checkpointZ=checkpointZ;self.owners=Dictionary(uniqueKeysWithValues:owners.map{($0.id,$0)})','''        self.checkpointZ=checkpointZ;self.checkpointXMax=checkpointXMax;self.owners=Dictionary(uniqueKeysWithValues:owners.map{($0.id,$0)})
        additionalPalmIDs=Set(owners.flatMap{owner in owner.streets.compactMap{$0.value.kind=="palm" ? $0.key:nil}})'''),
  ('kind,area,post,house,ids in ids.map{($0,.init(kind:kind,area:area,heliosPost:post,houseFace:house))}','kind,area,post,face,ids in ids.map{($0,.init(kind:kind,area:area,heliosPost:post,groundedFace:face))}'),
  ('    // Build55 bytes and its already selected defaults remain unchanged.',owner_source(a)+'    // Build55 bytes and its already selected defaults remain unchanged.'),
  ('    func region(_ id:Int)->Int?{owners[id]?.region}', '''    static let wave48=Self(schema:9,staticCount:194,streetCount:1797,bytes:970553,
        leaf:"terrain-asterion-48.json",sha:"1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949",
        checkpointZ:-360...360,checkpointXMax:360,owners:[north,east,south,wave137,wave155,wave173,wave191,wave206,wave208,wave209],refusesUnqualifiedStreetContacts:true)
    func region(_ id:Int)->Int?{owners[id]?.region}'''),
  ('''    func qualifiedHouseFace(_ q:CityStaticCollider,owner:Int)->Bool{
        guard let rule=owners[owner]?.statics[q.serial]else{return false}
        return rule.houseFace && rule.accepts(q)
    }''','''    func qualifiedGroundedFace(_ q:CityStaticCollider,owner:Int)->Bool{
        guard let rule=owners[owner]?.statics[q.serial]else{return false}
        return rule.groundedFace && rule.accepts(q)
    }
    func qualifiedHouseFace(_ q:CityStaticCollider,owner:Int)->Bool{q.kind=="house" && qualifiedGroundedFace(q,owner:owner)}'''),
  ('qualifiedAsterionNorthX46,qualifiedAsterionCombinedX47\n','qualifiedAsterionNorthX46,qualifiedAsterionCombinedX47,qualifiedAsterionWaveX48\n'),
  ('case .qualifiedAsterionCombinedX47:return .combined41;default:return nil','case .qualifiedAsterionCombinedX47:return .combined41;case .qualifiedAsterionWaveX48:return .wave48;default:return nil'),
  ('    var checkpointZ:ClosedRange<Double>{extraSeal?.checkpointZ ?? -240...240}','    var checkpointZ:ClosedRange<Double>{extraSeal?.checkpointZ ?? -240...240}\n    var checkpointXMax:Double{extraSeal?.checkpointXMax ?? 240}'),
  ('        #if '+FLAG41+'\n        if self == .qualifiedAsterionCombinedX47{return true}', '        #if '+FLAG48+'\n        if self == .qualifiedAsterionWaveX48{return true}\n        #endif\n        #if '+FLAG41+'\n        if self == .qualifiedAsterionCombinedX47{return true}'),
  ('.qualifiedAsterionNorthX46,.qualifiedAsterionCombinedX47:preconditionFailure','.qualifiedAsterionNorthX46,.qualifiedAsterionCombinedX47,.qualifiedAsterionWaveX48:preconditionFailure',4))
 patch('CityCheckpoint',('checkpointZ:ClosedRange<Double>','checkpointZ:ClosedRange<Double>,checkpointXMax:Double'),('checkpointZ=archive.scope.checkpointZ','checkpointZ=archive.scope.checkpointZ;checkpointXMax=archive.scope.checkpointXMax'),('asterion ? -1080...240 :','asterion ? -1080...checkpointXMax :'),('(west..<240).contains(x)','(west..<checkpointXMax).contains(x)'))
 patch('CityGroundedWallResponse',('let house=archive.scope.extraSeal?.qualifiedHouseFace(collider,owner:tile)==true','let primitive=archive.scope.extraSeal?.qualifiedGroundedFace(collider,owner:tile)==true'),('damage || portal || house)','damage || portal || primitive)'))
 patch('CityHeliosProductBindingX44',('case base36,extended38,extended39,extended41','case base36,extended38,extended39,extended41,extended48'),('case .extended41:return .qualifiedAsterionCombinedX47}','case .extended41:return .qualifiedAsterionCombinedX47;case .extended48:return .qualifiedAsterionWaveX48}'),('case .extended39,.extended41:return scope.extraEnabled','case .extended39,.extended41,.extended48:return scope.extraEnabled'),('[.base36,.extended38,.extended39,.extended41].filter','[.base36,.extended38,.extended39,.extended41,.extended48].filter'))
 patch('CityAdvancedPalmCatalogue',('        let expectedPhysical:Set<Int>=archive.scope.damageFamily ?','        let priorPhysical:Set<Int>=archive.scope.damageFamily ?'),('        guard groups.count==22,physical==expectedPhysical else','        let expectedPhysical=priorPhysical.union(archive.scope.extraSeal?.additionalPalmIDs ?? [])\n        guard groups.count==22,physical==expectedPhysical else'))
 names={n for n in f if f[n]!=out[n]};assert names=={n+'.swift'for n in ('CityTileArchive','CityCheckpoint','CityGroundedWallResponse','CityHeliosProductBindingX44','CityAdvancedPalmCatalogue')},names
 return out
if __name__=='__main__':
 old,archive,new=map(Path,sys.argv[1:]);assert not new.exists();f={p.name:p.read_bytes()for p in old.iterdir()};q=transform(f,archive.read_bytes());new.mkdir();[(new/n).write_bytes(b)for n,b in q.items()]
 print('ASHLEY_CITY_WAVE48_GRAPH_PASS baseline='+BASE+' candidate='+digest(q)+' inputs='+str(len(q))+' explicitQualificationOnly=true shipDefaultUnchanged=true noIPA=true')
