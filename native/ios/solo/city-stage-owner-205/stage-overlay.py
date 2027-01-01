"""Actual host Stage, no product/drawable permission and only hostSW205."""
import hashlib,sys,subprocess
from pathlib import Path
src,previous,dst=map(Path,sys.argv[1:])
subprocess.run([sys.executable,str(previous),str(src),str(dst)],check=True)
def exact(n,h):
 p=src/(n+'.swift');raw=p.read_bytes();assert hashlib.sha256(raw).hexdigest()==h,n
 q=dst/p.name;q.write_bytes(raw);return q
def patch(p,edits):
 s=p.read_text()
 for a,b,n in edits:
  assert s.count(a)==n,(p.name,a[:120],s.count(a),n)
  s=s.replace(a,b)
 p.write_text(s)
patch(dst/'CityTileArchive.swift',[
 ('#if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n        return damageIDs','#if HIGHWAY_CITY_STAGE_SW205_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY\n        return hostSW205IDs\n        #elseif HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n        return damageIDs',1)
])
stage=exact('CityPracticeStage','15392183ae72df8ba94da36402c2eef385e55dfcbf10b0605e3e07433dc060c4')
patch(stage,[
 ('                guard start == .orbital,helios.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}\n                admitted.append(.qualifiedAsterionDamageX45)',
  '''                #if HIGHWAY_CITY_STAGE_SW205_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY
                guard start == .orbital,helios.scope.damageFamily else{throw CityStageError.unsupportedScope}
                admitted.append(helios.scope)
                #else
                guard start == .orbital,helios.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}
                admitted.append(.qualifiedAsterionDamageX45)
                #endif''',1),
 ('            let damageOrbital=recovery.archive.scope == .qualifiedAsterionDamageX45 && start == .orbital && recovery.extendedOrbital',
  '''            #if HIGHWAY_CITY_STAGE_SW205_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY
            let damageOrbital=recovery.archive.scope.damageFamily && start == .orbital && recovery.extendedOrbital
            #else
            let damageOrbital=recovery.archive.scope == .qualifiedAsterionDamageX45 && start == .orbital && recovery.extendedOrbital
            #endif''',1),
 ('    static func qualificationForDamageHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {',
  '''    #if HIGHWAY_CITY_STAGE_SW205_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY
    static func qualificationForSW205RoadHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard physical.scope.damageFamily else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.orbital,streamDigest:streamDigest,digest:digest,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:189,orbitalWitness:true)
    }
    func observeSW205RoadSourceHost(run captured:CityStageRun,width:Int,height:Int)throws->Bool {
        guard gate == .physicalQualificationOnly,run==captured,!presentationAvailable else{return false}
        return try stage.observeDrawableInterval(run:captured,width:width,height:height)
    }
    #endif
    static func qualificationForDamageHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {''',1),
 ('        let damage=scope == .qualifiedAsterionDamageX45', '''        #if HIGHWAY_CITY_STAGE_SW205_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY
        let damage=scope?.damageFamily==true
        #else
        let damage=scope == .qualifiedAsterionDamageX45
        #endif''',1),
 ('recoveryResources?.archive.scope != .qualifiedAsterionDamageX45,!heliosX43SeenInterval','recoveryResources?.archive.scope != .qualifiedAsterionDamageX45,recoveryResources?.archive.scope != .hostSW205,!heliosX43SeenInterval',1)
])
palms=exact('CityAdvancedPalmCatalogue','b69bf2764732e37dea2863180313625883cb00c507aa04455807843d09cda668')
patch(palms,[
 ('(archive.scope == .qualifiedAsterionDamageX45 && archive.tileIDs==CityTileGrid.damageIDs && archive.streetCount==1414))','(archive.scope == .qualifiedAsterionDamageX45 && archive.tileIDs==CityTileGrid.damageIDs && archive.streetCount==1414) ||\n               (archive.scope == .hostSW205 && archive.tileIDs==CityTileGrid.hostSW205IDs && archive.streetCount==1451))',1),
 ('expectedPhysical:Set<Int>=archive.scope == .qualifiedAsterionDamageX45 ?','expectedPhysical:Set<Int>=archive.scope.damageFamily ?',1),
])
print("ASHLEY_EXIT205_STAGE_HOST_OVERLAY noDrawableActivation=true")
