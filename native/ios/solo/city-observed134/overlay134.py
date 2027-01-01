#!/usr/bin/env python3
"""Frozen observed91 -> isolated 134-source archive, actual matched Stage; no visual/product activation."""
from pathlib import Path
import hashlib,json,sys,collections,re
old,archive,plans,out=map(Path,sys.argv[1:]);assert not out.exists();sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:p.read_bytes()for p in old.iterdir()};digest=lambda f:sha((json.dumps({n:sha(b)for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode());assert len(files)==347 and digest(files)=='f18f728311cf16e38f44bfd7788115e9b8905a1bcd73971c89254c4e507478c2'
a=json.loads(archive.read_bytes());d=json.loads(plans.read_bytes());assert sha(archive.read_bytes())=='868e348315dec2126c056b4448300fbc10ed34bc4dc57be9e63088983ec170d1' and sha(plans.read_bytes())=='7b5411caa85ec0d2540d1a8baefde4eb3c36ca27d384b61765c6728932b5326c'
new=d['newFootprint'];assert len(new)==43;stat={r['serial']:r for r in a['staticRecords']};street={r['id']:r for r in a['streetRecords']};tiles={r['id']:r for r in a['tiles']}
def arr(v):return '['+','.join(map(str,sorted(v)))+']'
def q(v):return json.dumps(v) if v is not None else 'nil'
def edit(s,x,y,count=1):assert s.count(x)==count,(x[:170],s.count(x));return s.replace(x,y)
def patch(name,*edits):
 n=name+'.swift';s=files[n].decode()
 for x,y,*count in edits:s=edit(s,x,y,*count)
 files[n]=s.encode()
lines=[]
for id in new:
 t=tiles[id];assert t['pool'] is None and not t['floorRamps'];statGroups=collections.defaultdict(list);streetGroups=collections.defaultdict(list)
 for sid in t['staticNearby']:
  r=stat[sid];assert r['kind'] in ('house','spire','keep','orbit','pier','dome','sceneProp') and not set(r)-{'serial','kind','area','x','y','z','w','d','h','top','districtFixture','vistaSupport'};statGroups[r['kind'],r['area'],r.get('districtFixture'),r.get('vistaSupport')].append(sid)
 for sid in sorted(set(t['streetOwned']).union(*map(set,t['contactBins']))):
  r=street[sid]
  if r['kind'] in ('cone','crates','urn','timber','pine','palm'):streetGroups[r['kind']].append(sid)
 sr=','.join(f'("{k}",{area},{q(fixture)},{q(vista)},{arr(ids)})'for (k,area,fixture,vista),ids in sorted(statGroups.items(),key=lambda x:str(x[0])))
 st=','.join(f'("{k}",{arr(ids)},true)'for k,ids in sorted(streetGroups.items()))
 lines.append(f'    private static let southObserved{id}=Owner(id:{id},region:{t["region"]},pool:nil,statics:southObservedStaticRules([{sr}]),streets:streets([{st}]))')
s=files['CityTileArchive.swift'].decode();prior=re.search(r'static let observed91=Self\(schema:10,.*?owners:\[([^\]]+)\]',s,flags=re.S).group(1);own=prior+','+','.join('southObserved'+str(i)for i in new)
flag='HIGHWAY_CITY_EXPANDED_134_SCOPE_QUALIFICATION && HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE && HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE'
patch('CityTileArchive',
 ('    var districtFixture:String?=nil // retained exact source-only tag; does not grant contact authority','    var districtFixture:String?=nil // retained exact source-only tags; no contact authority\n    var vistaSupport:String?=nil'),
 ('              districtFixture==nil || additional?.acceptsStatic(self)==true else','              districtFixture==nil || additional?.acceptsStatic(self)==true,\n              vistaSupport==nil || additional?.acceptsStatic(self)==true else'),
 ('        var meetGate:String?=nil,districtFixture:String?=nil','        var meetGate:String?=nil,districtFixture:String?=nil,vistaSupport:String?=nil'),
 ('q.districtFixture==districtFixture && q.tapeBeachShelter==nil','q.districtFixture==districtFixture && q.vistaSupport==vistaSupport && q.tapeBeachShelter==nil'),
 ('    private static let north=Owner', '''    private static func southObservedStaticRules(_ rows:[(String,Int,String?,String?,[Int])])->[Int:StaticRule]{
        Dictionary(uniqueKeysWithValues:rows.flatMap{kind,area,fixture,vista,ids in ids.map{($0,.init(kind:kind,area:area,heliosPost:nil,groundedFace:false,meetGate:nil,districtFixture:fixture,vistaSupport:vista))}})
    }
    private static let north=Owner'''),
 ('    // Build55 bytes and its already selected defaults remain unchanged.','\n'.join(lines)+'\n    // Build55 bytes and its already selected defaults remain unchanged.'),
 ('    static let observedNewIDs:Set<Int>',f'''    static let observed134=Self(schema:11,staticCount:446,streetCount:4490,bytes:2511593,
        leaf:"terrain-observed-134.json",sha:"868e348315dec2126c056b4448300fbc10ed34bc4dc57be9e63088983ec170d1",
        checkpointZ:-1080...1080,checkpointXMax:1080,owners:[{own}],refusesUnqualifiedStreetContacts:true)
    static let southObservedNewIDs:Set<Int>={arr(new)}
    static let observedNewIDs:Set<Int>'''),
 ('        schema==10 && Self.observedNewIDs.contains(owner) && owners[owner]?.statics[q.serial]?.accepts(q)==true','        ((schema==10 && Self.observedNewIDs.contains(owner)) || (schema==11 && (Self.observedNewIDs.contains(owner) || Self.southObservedNewIDs.contains(owner)))) && owners[owner]?.statics[q.serial]?.accepts(q)==true'),
 ('qualifiedAsterionWaveX48,qualifiedAsterionObserved91X49\n','qualifiedAsterionWaveX48,qualifiedAsterionObserved91X49,qualifiedAsterionObservedSouthX50\n'),
 ('case .qualifiedAsterionObserved91X49:return .observed91;default:return nil','case .qualifiedAsterionObserved91X49:return .observed91;case .qualifiedAsterionObservedSouthX50:return .observed134;default:return nil'),
 ('        if extraSeal==nil{return true}\n','        if extraSeal==nil{return true}\n        #if '+flag+'\n        if self == .qualifiedAsterionObservedSouthX50{return true}\n        #endif\n'),
 ('.qualifiedAsterionWaveX48,.qualifiedAsterionObserved91X49:preconditionFailure','.qualifiedAsterionWaveX48,.qualifiedAsterionObserved91X49,.qualifiedAsterionObservedSouthX50:preconditionFailure',4),
 ('guard scope == .qualifiedAsterionObserved91X49,receipt.matchesHeightRoot(heightRoot)','guard (scope == .qualifiedAsterionObserved91X49 || scope == .qualifiedAsterionObservedSouthX50),receipt.matchesHeightRoot(heightRoot)'),
 ('guard archive.scope == .qualifiedAsterionObserved91X49 else','guard archive.scope == .qualifiedAsterionObserved91X49 || archive.scope == .qualifiedAsterionObservedSouthX50 else'),
 ('guard (1...4).contains(capacity),archive.scope == .qualifiedAsterionObserved91X49 else','guard (1...4).contains(capacity),(archive.scope == .qualifiedAsterionObserved91X49 || archive.scope == .qualifiedAsterionObservedSouthX50) else'),
 ('projection.observed91MatchedGeometry(serial)==prior','projection.observed91MatchedGeometry(serial,seal:archive.scope.extraSeal ?? .observed91)==prior'))
patch('CityHeliosProductBindingX44',('case base36,extended38,extended39,extended41,extended48,observed91','case base36,extended38,extended39,extended41,extended48,observed91,observed134'),('case .observed91:return .qualifiedAsterionObserved91X49}','case .observed91:return .qualifiedAsterionObserved91X49;case .observed134:return .qualifiedAsterionObservedSouthX50}'),('case .extended39,.extended41,.extended48,.observed91:return scope.extraEnabled','case .extended39,.extended41,.extended48,.observed91,.observed134:return scope.extraEnabled'),('[.base36,.extended38,.extended39,.extended41,.extended48,.observed91].filter','[.base36,.extended38,.extended39,.extended41,.extended48,.observed91,.observed134].filter'),('if domain == .observed91{','if domain == .observed91 || domain == .observed134{'))
patch('CityPracticeStage',('if helios.scope == .qualifiedAsterionObserved91X49{','if helios.scope == .qualifiedAsterionObserved91X49 || helios.scope == .qualifiedAsterionObservedSouthX50{'),('guard domain != .observed91,domain.available','guard domain != .observed91,domain != .observed134,domain.available',2))
patch('CityStreetResponse',('archive.scope == .qualifiedAsterionObserved91X49),','archive.scope == .qualifiedAsterionObserved91X49 || archive.scope == .qualifiedAsterionObservedSouthX50),'))
patch('CityCollisionSourceProjection',('func observed91MatchedGeometry(_ serial:Int)->CityStaticCollider?','func observed91MatchedGeometry(_ serial:Int,seal:CityExpandedScopeSeal = .observed91)->CityStaticCollider?'),('b.vistaSupport==nil,b.shelterId==nil,b.stage==nil,b.mouthRail==nil,b.orchidStem==nil,b.copperStem==nil else{return nil}','b.shelterId==nil,b.stage==nil,b.mouthRail==nil,b.orchidStem==nil,b.copperStem==nil else{return nil}'),('districtFixture:b.districtFixture)\n        return CityExpandedScopeSeal.observed91.observedLocalStatic(value,owner:source.id)','districtFixture:b.districtFixture,vistaSupport:b.vistaSupport)\n        return seal.observedLocalStatic(value,owner:source.id)'))
# Actual old91 geometry and behavior retained; existing selected48 still
# default, all model additions are in isolated candidate. New unknown static
# contact and slab support remain explicitly refused by existing seal check.
out.mkdir();[(out/n).write_bytes(b)for n,b in files.items()];print('CITY_OBSERVED134_ARCHIVE_MATCHED_STAGE_CANDIDATE',digest(files),'inputs',len(files),'sourceOnly=true selected48Unchanged=true observed91Unchanged=true noNewProfiledRock=true visualOwnerUnchanged=true')
