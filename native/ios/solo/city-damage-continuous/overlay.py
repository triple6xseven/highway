"""Host-only explicit damage-archive Orbital witness; no production activation."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='09fecc521a9652fdbb24e92bd3738d4f00ca1db3f207140e01ecf0000ac198ef'
FLAG='HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS'
def digest(files):return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('continuous owner seam drift: '+a)
 return s.replace(a,b,1)
def transform(files):
 if len(files)!=314 or digest(files)!=BASE:raise ValueError('exact map47 graph required')
 out=dict(files)
 def patch(n,ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 patch('CityVehicleSession.swift',[
 ('recoverPolicy:CitySessionRecoverPolicy = .readOnly,trafficGround:CityTrafficOnlyTerrain?=nil)throws{',
  'recoverPolicy:CitySessionRecoverPolicy = .readOnly,trafficGround:CityTrafficOnlyTerrain?=nil,damageOrbitalWitness:Bool=false)throws{'),
 ('        let damageStart=[CitySessionStart.damageCenter,.damageFoot,.damageShelter].contains(start)',
  '''        let damageStart=[CitySessionStart.damageCenter,.damageFoot,.damageShelter].contains(start)
        #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS
        guard !damageOrbitalWitness || (damage && start == .orbital && tiles==CityTileGrid.scopeIDs)else{throw CityTileError.unsupportedSource}
        #else
        guard !damageOrbitalWitness else{throw CityTileError.unsupportedSource}
        #endif'''),
 ('        guard damage==damageStart else{throw CityTileError.unsupportedSource}\n        if damage {',
  '        guard damage==damageStart || damageOrbitalWitness else{throw CityTileError.unsupportedSource}\n        if damage && !damageOrbitalWitness {')])
 patch('CityPracticeStage.swift',[
 ('init(helios:CityHeliosProductAssets,start:CitySessionStart)throws{',
  'init(helios:CityHeliosProductAssets,start:CitySessionStart,damageOrbitalWitness:Bool=false)throws{'),
 ('            guard admitted.contains(helios.scope) else{throw CityStageError.unsupportedScope}',
  '''            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS
            if damageOrbitalWitness{
                guard start == .orbital,helios.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}
                admitted.append(.qualifiedAsterionDamageX45)
            }
            #else
            guard !damageOrbitalWitness else{throw CityStageError.unsupportedScope}
            #endif
            guard admitted.contains(helios.scope) else{throw CityStageError.unsupportedScope}'''),
 ('            start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityPracticeStage{\n        try checkResources(a,digest:digest)\n        let recovery=try RecoveryResources(helios:physical,start:start)',
  '            start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String,damageOrbitalWitness:Bool=false)throws->CityPracticeStage{\n        try checkResources(a,digest:digest)\n        let recovery=try RecoveryResources(helios:physical,start:start,damageOrbitalWitness:damageOrbitalWitness)'),
 ('            if start == .orbital && recovery.archive.scope == .qualifiedAsterionX44 {',
  '''            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS
            let damageOrbital=recovery.archive.scope == .qualifiedAsterionDamageX45 && start == .orbital
            #else
            let damageOrbital=false
            #endif
            if start == .orbital && (recovery.archive.scope == .qualifiedAsterionX44 || damageOrbital) {'''),
 ('                    checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:ground)\n            }\n            #endif',
  '                    checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:ground,damageOrbitalWitness:damageOrbital)\n            }\n            #endif'),
 ('    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && HIGHWAY_CITY_STAGE_HOST_ONLY\n    static func openDrawablePreviewHost',
  '''    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && HIGHWAY_CITY_STAGE_HOST_ONLY
    #if HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS
    static func openDamageOrbitalPreviewHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession{
        guard physical.scope == .qualifiedAsterionDamageX45 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.orbital,streamDigest:streamDigest,digest:digest,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.asterionDrawablePreview,sourceID:189,orbitalWitness:true)
    }
    #endif
    static func openDrawablePreviewHost''')])
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:])
 if b.exists():raise ValueError('fresh output required')
 out=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_CITY_CONTINUOUS_GRAPH_PASS inputs='+str(len(out))+' graphSHA='+digest(out)+' changedOwners=2 hostOnly=true productionActivation=false')
