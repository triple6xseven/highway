#!/usr/bin/env python3
"""Only a private offscreen/SDK test graph. Never changes the product selector."""
from pathlib import Path
import subprocess,sys,hashlib,json
graph,physical,stage,dst=map(Path,sys.argv[1:])
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
files={p.name:p.read_bytes() for p in graph.iterdir()}
assert len(files)==316 and digest(files)=='379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408'
subprocess.run([sys.executable,str(stage),str(graph),str(physical),str(dst)],check=True)
def patch(n,edits):
 p=dst/n;s=p.read_text()
 for a,b in edits:
  assert s.count(a)==1,(n,a,s.count(a))
  s=s.replace(a,b)
 p.write_text(s)
patch('CityTileArchive.swift',[
 ('#if HIGHWAY_CITY_STAGE_NORTH115_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY','#if HIGHWAY_CITY_STAGE_NORTH115_METAL && HIGHWAY_CITY_STAGE_METAL_TEST'),
])
patch('CityVehicleSession.swift',[
 ('guard archive.scope != .hostNorth115 || northWitness, !northStart || northWitness else{throw CityTileError.unsupportedSource}', '''#if HIGHWAY_CITY_STAGE_NORTH115_METAL && HIGHWAY_CITY_STAGE_METAL_TEST
        let orbitalNorth=archive.scope == .hostNorth115 && damageOrbitalWitness && start == .orbital && tiles==CityTileGrid.scopeIDs
        #else
        let orbitalNorth=false
        #endif
        guard archive.scope != .hostNorth115 || northWitness || orbitalNorth,!northStart || northWitness else{throw CityTileError.unsupportedSource}'''),
])
patch('CityPracticeStage.swift',[
 ('#if HIGHWAY_CITY_STAGE_NORTH115_HOST && HIGHWAY_CITY_STAGE_HOST_ONLY','#if HIGHWAY_CITY_STAGE_NORTH115_METAL && HIGHWAY_CITY_STAGE_METAL_TEST'),
 ('#if HIGHWAY_CITY_STAGE_NORTH115_HOST\n            if start == .north115RoadWitness','#if HIGHWAY_CITY_STAGE_NORTH115_METAL && HIGHWAY_CITY_STAGE_METAL_TEST\n            if start == .north115RoadWitness'),
 ('#if HIGHWAY_CITY_STAGE_NORTH115_HOST\n            case .north115RoadWitness:','#if HIGHWAY_CITY_STAGE_NORTH115_METAL && HIGHWAY_CITY_STAGE_METAL_TEST\n            case .north115RoadWitness:'),
 ('''                guard start == .orbital,helios.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}
                admitted.append(.qualifiedAsterionDamageX45)''','''                #if HIGHWAY_CITY_STAGE_NORTH115_METAL && HIGHWAY_CITY_STAGE_METAL_TEST
                guard start == .orbital,helios.scope.damageFamily else{throw CityStageError.unsupportedScope}
                admitted.append(helios.scope)
                #else
                guard start == .orbital,helios.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}
                admitted.append(.qualifiedAsterionDamageX45)
                #endif'''),
 ('            let damageOrbital=recovery.archive.scope == .qualifiedAsterionDamageX45 && start == .orbital && recovery.extendedOrbital',
 '''            #if HIGHWAY_CITY_STAGE_NORTH115_METAL && HIGHWAY_CITY_STAGE_METAL_TEST
            let damageOrbital=recovery.archive.scope.damageFamily && start == .orbital && recovery.extendedOrbital
            #else
            let damageOrbital=recovery.archive.scope == .qualifiedAsterionDamageX45 && start == .orbital && recovery.extendedOrbital
            #endif'''),
])
p=dst/'CityPracticeStage.swift'
p.write_text(p.read_text()+'''
#if HIGHWAY_CITY_STAGE_NORTH115_METAL && HIGHWAY_CITY_STAGE_METAL_TEST && canImport(CryptoKit)
extension CityPracticeStage {
    fileprivate var physicalOwnerForNorth115MetalTest:ObjectIdentifier {ObjectIdentifier(session)}
}
extension CityHeliosProductSession {
    static func qualificationForNorth115MetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets,orbital:Bool)throws->CityHeliosProductSession {
        guard physical.scope == .hostNorth115 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:orbital ? .orbital : .north115RoadWitness,damageOrbitalWitness:orbital)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:orbital ? 189 : 133,orbitalWitness:orbital)
    }
    var physicalOwnerForNorth115MetalTest:ObjectIdentifier {stage.physicalOwnerForNorth115MetalTest}
    func observeNorth115MetalTest(run captured:CityStageRun,width:Int,height:Int)throws->Bool {
        guard gate == .physicalQualificationOnly,run==captured,!presentationAvailable else{return false}
        return try stage.observeDrawableInterval(run:captured,width:width,height:height)
    }
}
#endif
''')
assert {p.name for p in dst.iterdir()} <= files.keys()
print('NORTH115_METAL_TEST_OVERLAY_PLAN_PASS',len(list(dst.iterdir())), 'noProductionSelector=true')
