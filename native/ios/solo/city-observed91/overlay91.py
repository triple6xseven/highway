#!/usr/bin/env python3
"""Selected48 -> source-only exact91 physical archive. No visual or product activation."""
from pathlib import Path
import hashlib,json,sys,collections
here=Path(__file__).resolve().parent; graph,archive,descriptor,out=map(Path,sys.argv[1:]);assert not out.exists()
sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:p.read_bytes() for p in graph.iterdir()};digest=lambda f:sha((json.dumps({n:sha(b)for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode());assert len(files)==344 and digest(files)=='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
a=json.loads(archive.read_bytes());d=json.loads(descriptor.read_bytes());assert sha(archive.read_bytes())=='11612369ff57eb6bcf5e37d962666b23a2ec2f186aecf44a04c65f1cab492f3a' and sha(descriptor.read_bytes())=='2a103e56e094ffb8174131e96733631ac55d4a342d9e45244c5549200e3df94a'
new=d['newRouteFootprintOwners'];assert len(new)==43 and len(a['tiles'])==91;stat={r['serial']:r for r in a['staticRecords']};street={r['id']:r for r in a['streetRecords']};tiles={r['id']:r for r in a['tiles']};rules={r['serial']:r for r in d['newStaticRules']};streets={r[0]:r for r in d['newStreetRules']}
def arr(v):return '['+','.join(map(str,sorted(v)))+']'
def q(v):return json.dumps(v) if v is not None else 'nil'
def edit(s,x,y,count=1):assert s.count(x)==count,(x[:170],s.count(x));return s.replace(x,y)
def patch(name,*edits):
 n=name+'.swift';s=files[n].decode()
 for x,y,*count in edits:s=edit(s,x,y,*count)
 files[n]=s.encode()
# Generated exact owner/record descriptors. Conservative: all new physical
# wall impacts and nonterrain slab support not yet promoted, ordinary source
# street primitive kernels preserved but unknown exact light-prop IDs refused.
lines=[]
for id in new:
 t=tiles[id];assert t['pool'] is None and not t['floorRamps'] and t['staticOwned']==t['staticNearby'];statGroups=collections.defaultdict(list);streetGroups=collections.defaultdict(list)
 for sid in t['staticNearby']:
  r=stat[sid];w=rules[sid];assert w['owner']==id and w['kind']==r['kind'];assert r['kind']!='rock' or w['review']=='nullRockComponent';statGroups[r['kind'],r['area'],r.get('meetGate'),r.get('districtFixture')].append(sid)
 for sid in sorted(set(t['streetOwned']).union(*map(set,t['contactBins']))):
  r=street[sid]
  if sid in streets and streets[sid][3]=='contactRefused':
   assert r['kind'] in ('cone','crates','urn');streetGroups[r['kind']].append(sid)
 # Some referenced IDs are markers outside physical scope, preserved but never contacted.
 sr=','.join(f'("{k}",{area},{q(gate)},{q(fixture)},{arr(ids)})'for (k,area,gate,fixture),ids in sorted(statGroups.items(),key=lambda x:str(x[0])))
 st=','.join(f'("{k}",{arr(ids)},true)'for k,ids in sorted(streetGroups.items()))
 lines.append(f'    private static let observed{id}=Owner(id:{id},region:{t["region"]},pool:nil,statics:observedStaticRules([{sr}]),streets:streets([{st}]))')
prior='north,east,south,wave137,wave155,wave173,wave191,wave206,wave208,wave209';own=prior+','+','.join('observed'+str(i) for i in new)
flag='HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE && HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE'
patch('CityTileArchive',
 ('    let shelterId:Int?\n    var requiresMouthSolver','    let shelterId:Int?\n    var districtFixture:String?=nil // retained exact source-only tag; does not grant contact authority\n    var requiresMouthSolver'),
 ('              meetGate==nil || meetGate=="solar-court" else','              meetGate==nil || meetGate=="solar-court" || additional?.acceptsStatic(self)==true,\n              districtFixture==nil || additional?.acceptsStatic(self)==true else'),
 ('        let kind:String,area:Int,heliosPost:Bool?,groundedFace:Bool\n','        let kind:String,area:Int,heliosPost:Bool?,groundedFace:Bool\n        var meetGate:String?=nil,districtFixture:String?=nil\n'),
 ('q.extensionMouth==nil && q.marketCounter==nil && q.meetGate==nil && q.tapeBeachShelter==nil && q.shelterId==nil','q.extensionMouth==nil && q.marketCounter==nil && q.meetGate==meetGate && q.districtFixture==districtFixture && q.tapeBeachShelter==nil && q.shelterId==nil'),
 ('    private static let north=Owner', '''    private static func observedStaticRules(_ rows:[(String,Int,String?,String?,[Int])])->[Int:StaticRule]{
        Dictionary(uniqueKeysWithValues:rows.flatMap{kind,area,gate,fixture,ids in ids.map{($0,.init(kind:kind,area:area,heliosPost:nil,groundedFace:false,meetGate:gate,districtFixture:fixture))}})
    }
    private static let north=Owner'''),
 ('    // Build55 bytes and its already selected defaults remain unchanged.','\n'.join(lines)+'\n    // Build55 bytes and its already selected defaults remain unchanged.'),
 ('    func region(_ id:Int)->Int?{owners[id]?.region}',f'''    static let observed91=Self(schema:10,staticCount:350,streetCount:3275,bytes:1778410,
        leaf:"terrain-observed-91.json",sha:"11612369ff57eb6bcf5e37d962666b23a2ec2f186aecf44a04c65f1cab492f3a",
        checkpointZ:-1080...360,checkpointXMax:1080,owners:[{own}],refusesUnqualifiedStreetContacts:true)
    static let observedNewIDs:Set<Int>={arr(new)}
    // Read-only geometry verification; actual support/wall/jump responses
    // remain gated at the point of attempted effect. No blanket permission.
    func observedLocalStatic(_ q:CityStaticCollider,owner:Int)->Bool{{
        schema==10 && Self.observedNewIDs.contains(owner) && owners[owner]?.statics[q.serial]?.accepts(q)==true
    }}
    func region(_ id:Int)->Int?{{owners[id]?.region}}'''),
 ('qualifiedAsterionCombinedX47,qualifiedAsterionWaveX48\n','qualifiedAsterionCombinedX47,qualifiedAsterionWaveX48,qualifiedAsterionObserved91X49\n'),
 ('case .qualifiedAsterionWaveX48:return .wave48;default:return nil','case .qualifiedAsterionWaveX48:return .wave48;case .qualifiedAsterionObserved91X49:return .observed91;default:return nil'),
 ('        if extraSeal==nil{return true}\n','        if extraSeal==nil{return true}\n        #if '+flag+'\n        if self == .qualifiedAsterionObserved91X49{return true}\n        #endif\n'),
 ('.qualifiedAsterionCombinedX47,.qualifiedAsterionWaveX48:preconditionFailure','.qualifiedAsterionCombinedX47,.qualifiedAsterionWaveX48,.qualifiedAsterionObserved91X49:preconditionFailure',4),
 ('if let b=rawTiles[id+1] {','if let b=rawTiles[(id/18)*18+(id%18+1)%18] {'),
 ('if let b=rawTiles[id+18] {','if let b=rawTiles[((id/18+1)%18)*18+id%18] {'),
 ('            let w=CityTileGrid.wallHull+b.w*0.5+trim,d=CityTileGrid.wallHull+b.d*0.5+trim', '''            // Exact source walls.js broadphase: even null-profile rocks
            // use .66 extents. Lyra spurs remain excluded by this seal.
            let w=CityTileGrid.wallHull+(b.kind=="rock" ? b.w*0.66:b.w*0.5+trim)
            let d=CityTileGrid.wallHull+(b.kind=="rock" ? (b.area==6 ? max(b.d*0.66,0.37*b.d+0.275*b.w):b.d*0.66):b.d*0.5+trim)'''))
patch('CityHeliosProductBindingX44',('case base36,extended38,extended39,extended41,extended48','case base36,extended38,extended39,extended41,extended48,observed91'),('case .extended48:return .qualifiedAsterionWaveX48}','case .extended48:return .qualifiedAsterionWaveX48;case .observed91:return .qualifiedAsterionObserved91X49}'),('case .extended39,.extended41,.extended48:return scope.extraEnabled','case .extended39,.extended41,.extended48,.observed91:return scope.extraEnabled'),('[.base36,.extended38,.extended39,.extended41,.extended48].filter','[.base36,.extended38,.extended39,.extended41,.extended48,.observed91].filter'))
patch('CityGroundedWallResponse',('            if let strike{throw CityWallError.unsupportedMultiple(strike.serial,id)}','            if archive.scope.extraSeal?.observedLocalStatic(collider,owner:tile)==true{throw CityWallError.unsupportedCollider(id)}\n            if let strike{throw CityWallError.unsupportedMultiple(strike.serial,id)}'))
patch('CityContact',('        let gradient=kind == .terrain ? try window.baseGradient(x:x,z:z):(gx:0.0,gz:0.0)','''        if case .solid(let id)=kind,let slab=archive.staticCollider(id),archive.scope.extraSeal?.observedLocalStatic(slab,owner:tile.id)==true{throw CityContactError.unsupportedScope}
        let gradient=kind == .terrain ? try window.baseGradient(x:x,z:z):(gx:0.0,gz:0.0)'''))
patch('CityStreetResponse',('archive.scope == .qualifiedAsterionCombinedX47 || archive.scope == .qualifiedAsterionWaveX48','archive.scope == .qualifiedAsterionCombinedX47 || archive.scope == .qualifiedAsterionWaveX48 || archive.scope == .qualifiedAsterionObserved91X49'))
# No visual scope widened. Product selection remains explicit selected48;
# source91 is not an available product menu even when qualifying its archive.
out.mkdir();[(out/n).write_bytes(b)for n,b in files.items()]
print('CITY_OBSERVED91_ARCHIVE_OVERLAY',digest(files),'inputs',len(files),'sourceOnly=true selected48Unchanged=true visualOwnerUnchanged=true')
