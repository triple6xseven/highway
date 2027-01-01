"""Private host/Metal Stage probe; separate East scope, no product selection."""
from pathlib import Path
import sys,hashlib,subprocess
src,previous,dst=map(Path,sys.argv[1:])
# Prior exact East lower owner graph; no modification to its inputs.
subprocess.run([sys.executable,'-B',str(previous),str(src),str(dst)],check=True)
def patch(p,edits):
 s=p.read_text()
 for a,b,n in edits:
  assert s.count(a)==n,(p.name,a[:120],s.count(a),n)
  s=s.replace(a,b)
 p.write_text(s)
def exact(name,sha):
 p=src/(name+'.swift')
 assert hashlib.sha256(p.read_bytes()).hexdigest()==sha,name
 q=dst/p.name;q.write_bytes(p.read_bytes());return q
patch(dst/'CityTileArchive.swift',[
 ('#if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n        return damageIDs','#if HIGHWAY_CITY_STAGE_EAST172_TEST && (HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST)\n        return hostEast172IDs\n        #elseif HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n        return damageIDs',1)
])
stage=exact('CityPracticeStage','630e0743b7f03c939018fc71801211b8da51dc4a72a43c6ced4909d5114b3e71')
patch(stage,[
 ('''                guard start == .orbital,helios.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}
                admitted.append(.qualifiedAsterionDamageX45)''',
 '''                #if HIGHWAY_CITY_STAGE_EAST172_TEST && (HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST)
                guard start == .orbital,helios.scope.damageFamily else{throw CityStageError.unsupportedScope}
                admitted.append(helios.scope)
                #else
                guard start == .orbital,helios.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}
                admitted.append(.qualifiedAsterionDamageX45)
                #endif''',1),
 ('''            let damageOrbital=recovery.archive.scope == .qualifiedAsterionDamageX45 && start == .orbital && recovery.extendedOrbital''',
 '''            #if HIGHWAY_CITY_STAGE_EAST172_TEST && (HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST)
            let damageOrbital=recovery.archive.scope.damageFamily && start == .orbital && recovery.extendedOrbital
            #else
            let damageOrbital=recovery.archive.scope == .qualifiedAsterionDamageX45 && start == .orbital && recovery.extendedOrbital
            #endif''',1),
 ('        let damage=scope == .qualifiedAsterionDamageX45',
 '''        #if HIGHWAY_CITY_STAGE_EAST172_TEST && (HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST)
        let damage=scope?.damageFamily==true
        #else
        let damage=scope == .qualifiedAsterionDamageX45
        #endif''',1),
 ('recoveryResources?.archive.scope != .qualifiedAsterionDamageX45,!heliosX43SeenInterval','recoveryResources?.archive.scope != .qualifiedAsterionDamageX45,recoveryResources?.archive.scope != .hostEast172,!heliosX43SeenInterval',1),
 ('    static func qualificationForDamageHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {',
 '''    #if HIGHWAY_CITY_STAGE_EAST172_TEST
    static func qualificationForEast172Host(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard physical.scope.damageFamily else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.orbital,streamDigest:streamDigest,digest:digest,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:189,orbitalWitness:true)
    }
    func observeEast172SourceHost(run captured:CityStageRun,width:Int,height:Int)throws->Bool {
        guard gate == .physicalQualificationOnly,run==captured,!presentationAvailable else{return false}
        return try stage.observeDrawableInterval(run:captured,width:width,height:height)
    }
    #endif
    static func qualificationForDamageHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {''',1),
 ('    static func qualificationForDamageMetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart)throws->CityHeliosProductSession {',
 '''    #if HIGHWAY_CITY_STAGE_EAST172_TEST
    static func qualificationForEast172MetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets)throws->CityHeliosProductSession {
        guard physical.scope.damageFamily else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:.orbital,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:189,orbitalWitness:true)
    }
    func observeEast172SourceMetalTest(run captured:CityStageRun,width:Int,height:Int)throws->Bool {
        guard gate == .physicalQualificationOnly,run==captured,!presentationAvailable else{return false}
        return try stage.observeDrawableInterval(run:captured,width:width,height:height)
    }
    #endif
    static func qualificationForDamageMetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart)throws->CityHeliosProductSession {''',1),
])
palms=exact('CityAdvancedPalmCatalogue','b69bf2764732e37dea2863180313625883cb00c507aa04455807843d09cda668')
patch(palms,[
 ('(archive.scope == .qualifiedAsterionDamageX45 && archive.tileIDs==CityTileGrid.damageIDs && archive.streetCount==1414))','(archive.scope == .qualifiedAsterionDamageX45 && archive.tileIDs==CityTileGrid.damageIDs && archive.streetCount==1414) ||\n               (archive.scope == .hostEast172 && archive.tileIDs==CityTileGrid.hostEast172IDs && archive.streetCount==1459))',1),
 ('expectedPhysical:Set<Int>=archive.scope == .qualifiedAsterionDamageX45 ?','expectedPhysical:Set<Int>=archive.scope.damageFamily ?',1),
])
print("HOST_EAST172_STAGE_OVERLAY_PASS noDrawableActivation=true")
