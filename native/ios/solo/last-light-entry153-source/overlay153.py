#!/usr/bin/env python3
"""Isolated test graph; no product availability or visual route."""
from pathlib import Path
import hashlib,json,sys,shutil
src,out,archive=map(Path,sys.argv[1:])
def graph(p):
 f={q.name:hashlib.sha256(q.read_bytes()).hexdigest() for q in p.iterdir()};assert len(f)==344
 return hashlib.sha256((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
assert not out.exists()
assert graph(src)=="6eec6cdfbe6976f6a10bd14b29de7b56dc60e1bc56513696020eb8656b0f69f1"
a=json.loads(archive.read_bytes());assert hashlib.sha256(archive.read_bytes()).hexdigest()=='29e822afea119626c34d417c9261cb1e6120bfe32e33242f80ee2fba12df3b48'
shutil.copytree(src,out)
def change(file,pairs):
 p=out/file;s=p.read_text()
 for old,new,count in pairs:
  assert s.count(old)==count,(file,old,s.count(old),count);s=s.replace(old,new)
 p.write_text(s)
def one(old,new):return old,new,1
rows={r['id']:r for r in a['streetRecords']}
tile=next(t for t in a['tiles'] if t['id']==153)
groups={}
for i in tile['streetOwned']:groups.setdefault(rows[i]['kind'],[]).append(i)
street=','.join(f'("{kind}",{ids},true)' for kind,ids in sorted(groups.items()))
change('CityTileArchive.swift',[
one('    func region(_ id:Int)->Int?',f'''    // Host-only base-height halo. Center occupancy/deck/contact is not qualified.
    private static let halo153=Owner(id:153,region:4,pool:.init(index:2,x:46,y:0,z:-76,r:10),statics:staticRules([("tower",4,nil,false,[380]),("sceneProp",4,true,false,[1252,1253,1254,1255,1256])]),streets:streets([{street}]))
    static let source153Halo=Self(schema:153,staticCount:206,streetCount:1856,bytes:1006560,
        leaf:"terrain-private-lastlight-halo153.json",sha:"29e822afea119626c34d417c9261cb1e6120bfe32e33242f80ee2fba12df3b48",checkpointZ:-360...360,checkpointXMax:360,owners:[north,east,south,wave137,wave155,wave173,wave191,wave206,wave208,wave209,halo152,halo153],refusesUnqualifiedStreetContacts:true)
    func region(_ id:Int)->Int?'''),
one('qualifiedAsterionWaveX48,source152','qualifiedAsterionWaveX48,source152,source153Halo'),
one('case .source152:return .source152;default','case .source152:return .source152;case .source153Halo:return .source153Halo;default'),
one('if self == .source152{return true}','''if self == .source152{return true}
        #if HIGHWAY_CITY_LASTLIGHT153_HALO_QUALIFICATION
        if self == .source153Halo{return true}
        #endif'''),
('.source152:preconditionFailure','.source152,.source153Halo:preconditionFailure',4),
one('t.floorRamps.isEmpty,','(t.floorRamps.isEmpty || (scope == .source153Halo && t.id==153 && t.floorRamps==[4])),')])
change('CityHeliosAdmission.swift',[
one('fileprivate let ids: Set<Int>','fileprivate let ids: Set<Int>\n        fileprivate let haloOnly153:Bool'),
one('ids = Set(sealedIDs)','ids = Set(sealedIDs)\n            haloOnly153=false'),
one('init(archive: CityTileArchive) throws {','init(archive: CityTileArchive) throws {\n            haloOnly153=archive.scope == .source153Halo'),
one('guard current.contains(p.id) else','guard !(scope.haloOnly153 && p.id==153),current.contains(p.id) else')])
for f,count in [('CityContact.swift',2),('CityGroundedWallResponse.swift',1),('CityCheckpoint.swift',2)]:
 change(f,[('archive.scope == .source152','(archive.scope == .source152 || archive.scope == .source153Halo)',count)])
change('CityStreetResponse.swift',[one('|| archive.scope == .source152)','|| archive.scope == .source152 || archive.scope == .source153Halo)')])
change('CityCheckpoint.swift',[
one('private let guardedSunrise:CityRecoveryRampExtent?','private let guardedSunrise:CityRecoveryRampExtent?\n    private let haloOnly153:Bool'),
one('trig=referenceTrig','trig=referenceTrig\n        haloOnly153=archive.scope == .source153Halo'),
one('(id==152 && $0==guardedSunrise)','((id==152 || (haloOnly153 && id==153)) && $0==guardedSunrise)'),
one('func admitRampClearPoint(_ x:Double,_ z:Double)throws{','func admitRampClearPoint(_ x:Double,_ z:Double)throws{\n        if haloOnly153,try CityTileGrid.owner(x,z)==153 {throw CityCheckpointError.unsupportedScope}')])
change('CityHeliosProductBindingX44.swift',[
one('extended48,source152','extended48,source152,source153Halo'),
one('case .source152:return .source152}','case .source152:return .source152;case .source153Halo:return .source153Halo}'),
one('.extended48,.source152:return scope.extraEnabled','.extended48,.source152,.source153Halo:return scope.extraEnabled'),
one('.extended48,.source152].filter','.extended48,.source152,.source153Halo].filter')])
change('CityVehicleSession.swift',[
one('case damageCenter,damageFoot,damageShelter','''case damageCenter,damageFoot,damageShelter
    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_LASTLIGHT153_HALO_QUALIFICATION
    case lastLightSlot0
    #endif'''),
one('case .orbital:return (archive.spawn.x,archive.spawn.z,archive.spawn.heading,0)','''case .orbital:return (archive.spawn.x,archive.spawn.z,archive.spawn.heading,0)
        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_LASTLIGHT153_HALO_QUALIFICATION
        case .lastLightSlot0:return (-3,-104,0,0)
        #endif'''),
one('let damage=archive.scope.damageFamily','''let damage=archive.scope.damageFamily
        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_LASTLIGHT153_HALO_QUALIFICATION
        let lastLightSlotWitness=archive.scope == .source153Halo && archive.scope.extraEnabled && start == .lastLightSlot0 && tiles == [152,153]
        #else
        let lastLightSlotWitness=false
        #endif
        if archive.scope == .source153Halo && !lastLightSlotWitness {throw CityTileError.unsupportedSource}'''),
one('guard archive.scope.extraEnabled,damageOrbitalWitness,start == .orbital,tiles==CityTileGrid.scopeIDs else','guard archive.scope.extraEnabled,(lastLightSlotWitness || (damageOrbitalWitness && start == .orbital && tiles==CityTileGrid.scopeIDs)) else'),
one('guard damage==damageStart || damageOrbitalWitness else','guard damage==damageStart || damageOrbitalWitness || lastLightSlotWitness else'),
one('if damage && !damageOrbitalWitness {','if damage && !damageOrbitalWitness && !lastLightSlotWitness {'),
one('if outer132 && !damageStart && !orbitalWitness && ![','if outer132 && !damageStart && !orbitalWitness && !lastLightSlotWitness && !['),
one('case .orbital where orbitalWitness:break','''case .orbital where orbitalWitness:break
            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_LASTLIGHT153_HALO_QUALIFICATION
            case .lastLightSlot0 where lastLightSlotWitness:break
            #endif''')])
change('CityPracticeStage.swift',[
one('var admitted:[CityPhysicalArchiveScope]=[.qualifiedHeliosX36,.qualifiedHelios132X42,.qualifiedAsterionX44]','''var admitted:[CityPhysicalArchiveScope]=[.qualifiedHeliosX36,.qualifiedHelios132X42,.qualifiedAsterionX44]
            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_LASTLIGHT153_HALO_QUALIFICATION
            if helios.scope == .source153Halo && start == .lastLightSlot0 && helios.scope.extraEnabled {admitted.append(helios.scope)}
            #endif'''),
one('guard recovery.expandedStart==start else{throw CityStageError.unsupportedScope}','''guard recovery.expandedStart==start else{throw CityStageError.unsupportedScope}
            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_LASTLIGHT153_HALO_QUALIFICATION
            if start == .lastLightSlot0 {
                guard recovery.archive.scope == .source153Halo && recovery.archive.scope.extraEnabled else{throw CityStageError.unsupportedScope}
                return try CityVehicleSession(archive:recovery.archive,start:start,tiles:[152,153],capacity:4,
                    referenceTrig:trig,wallPolicy:wallPolicy,streetPolicy:.qualifiedLocalProps,
                    trafficPolicy:.qualifiedLocal(recovery.registry),greenStartPolicy:.qualifiedLocalStock,
                    checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:ground)
            }
            #endif'''),
one('private init(stage:CityPracticeStage,gate:Gate,sourceID:Int,orbitalWitness:Bool=false)throws{','private init(stage:CityPracticeStage,gate:Gate,sourceID:Int,orbitalWitness:Bool=false,fixtureHalo:Bool=false)throws{'),
one('let expectedTiles=orbitalWitness ? CityTileGrid.scopeIDs:[sourceID]','''let expectedTiles=fixtureHalo ? [152,153] : (orbitalWitness ? CityTileGrid.scopeIDs:[sourceID])
        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_LASTLIGHT153_HALO_QUALIFICATION
        if fixtureHalo {guard gate == .physicalQualificationOnly,sourceID==152,r.snapshot.pose.body.x == -3,r.snapshot.pose.body.z == -104,r.snapshot.recoveryWarp==1 else{throw Failure.invalidStage}}
        #else
        guard !fixtureHalo else{throw Failure.invalidStage}
        #endif'''),
one('    static func qualificationForDamageHost(','''    #if HIGHWAY_CITY_LASTLIGHT153_HALO_QUALIFICATION
    static func qualificationForLastLightSlotHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard physical.scope == .source153Halo && physical.scope.extraEnabled else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.lastLightSlot0,streamDigest:streamDigest,digest:digest)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:152,fixtureHalo:true)
    }
    #endif
    static func qualificationForDamageHost(''')])
assert graph(out)=='acc3e3c66bf3db23678c0932147f6f75a8be4f698fea160fbfbca3e6d822b7aa'
print('graph',graph(out))
