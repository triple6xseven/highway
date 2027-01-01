#!/usr/bin/env python3
"""Only isolated host Stage qualification. No shipped scope or drawable permit."""
import hashlib,sys,subprocess
from pathlib import Path
src,previous,dst=map(Path,sys.argv[1:])
# Build the already-qualified scope39 host graph in an independent directory.
subprocess.run([sys.executable,str(previous),str(src),str(dst)],check=True)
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
patch(dst/'CityVehicleSession.swift',[
 ('case damageCenter,damageFoot,damageShelter,north115Witness','case damageCenter,damageFoot,damageShelter,north115Witness,north115RoadWitness',1),
 ('case .north115Witness:return (-180,-199,0,0)','case .north115Witness:return (-180,-199,0,0)\n        case .north115RoadWitness:return (-199,-229,Double.pi/3,0)',1),
 ('let northWitness=start == .north115Witness && damage && tiles==[133]','let northStart=[CitySessionStart.north115Witness,.north115RoadWitness].contains(start)\n        let northWitness=northStart && damage && tiles==[133]',1),
 ('start != .north115Witness || northWitness','!northStart || northWitness',1),
 ('case .north115Witness where northWitness:break','case .north115Witness where northWitness,.north115RoadWitness where northWitness:break',1),
 ('case .helios133, .helios134, .helios135, .helios136, .helios151, .helios154, .helios190, .north115Witness:', 'case .helios133, .helios134, .helios135, .helios136, .helios151, .helios154, .helios190, .north115Witness,.north115RoadWitness:',1),
])
patch(dst/'CityTileArchive.swift',[
 ('#if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n        return damageIDs','#if HIGHWAY_CITY_STAGE_NORTH115_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY\n        return hostNorth115IDs\n        #elseif HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n        return damageIDs',1)
])
stage=exact('CityPracticeStage','630e0743b7f03c939018fc71801211b8da51dc4a72a43c6ced4909d5114b3e71')
patch(stage,[
 ('            if [.damageCenter,.damageFoot,.damageShelter].contains(start){admitted.append(.qualifiedAsterionDamageX45)}','''            if [.damageCenter,.damageFoot,.damageShelter].contains(start){admitted.append(.qualifiedAsterionDamageX45)}
            #if HIGHWAY_CITY_STAGE_NORTH115_HOST
            if start == .north115RoadWitness{admitted.append(contentsOf:[.qualifiedAsterionDamageX45,.hostNorth115])}
            #endif''',1),
 ('            case .damageShelter:\n                guard recovery.archive.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}\n                initial=148','''            case .damageShelter:
                guard recovery.archive.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}
                initial=148
            #if HIGHWAY_CITY_STAGE_NORTH115_HOST
            case .north115RoadWitness:
                guard recovery.archive.scope.damageFamily else{throw CityStageError.unsupportedScope}
                initial=133
            #endif''',1),
 ('    static func qualificationForDamageHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {','''    #if HIGHWAY_CITY_STAGE_NORTH115_HOST
    static func qualificationForNorthRoadHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard physical.scope.damageFamily else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.north115RoadWitness,streamDigest:streamDigest,digest:digest)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:133)
    }
    // CPU-only source interval visibility. Physical qualification NEVER
    // produces a drawable permit/displayed frame, regardless of this probe.
    func observeNorthRoadSourceHost(run captured:CityStageRun,width:Int,height:Int)throws->Bool {
        guard gate == .physicalQualificationOnly,run==captured,!presentationAvailable else{return false}
        return try stage.observeDrawableInterval(run:captured,width:width,height:height)
    }
    #endif
    static func qualificationForDamageHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {''',1),
 ('        let damage=scope == .qualifiedAsterionDamageX45','''        #if HIGHWAY_CITY_STAGE_NORTH115_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY
        let damage=scope?.damageFamily==true
        #else
        let damage=scope == .qualifiedAsterionDamageX45
        #endif''',1),
 ('recoveryResources?.archive.scope != .qualifiedAsterionDamageX45,!heliosX43SeenInterval','recoveryResources?.archive.scope != .qualifiedAsterionDamageX45,recoveryResources?.archive.scope != .hostNorth115,!heliosX43SeenInterval',1),
])
palms=exact('CityAdvancedPalmCatalogue','b69bf2764732e37dea2863180313625883cb00c507aa04455807843d09cda668')
patch(palms,[
 ('(archive.scope == .qualifiedAsterionDamageX45 && archive.tileIDs==CityTileGrid.damageIDs && archive.streetCount==1414))','(archive.scope == .qualifiedAsterionDamageX45 && archive.tileIDs==CityTileGrid.damageIDs && archive.streetCount==1414) ||\n               (archive.scope == .hostNorth115 && archive.tileIDs==CityTileGrid.hostNorth115IDs && archive.streetCount==1437))',1),
 ('expectedPhysical:Set<Int>=archive.scope == .qualifiedAsterionDamageX45 ?','expectedPhysical:Set<Int>=archive.scope.damageFamily ?',1),
])
print("HOST_NORTH115_STAGE_OVERLAY_PASS noDrawableActivation=true")
