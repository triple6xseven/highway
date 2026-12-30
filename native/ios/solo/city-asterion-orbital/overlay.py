"""Named original Orbital spawn in the existing authenticated 36-tile owner.
Qualification only; no public new destination or start permission."""
from pathlib import Path
import hashlib,json,sys
BASE='d57ee2a54d54056a79b0f44c449923d4e44b37a16f875014b42bb64bacd49b49'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'seam '+a);return s.replace(a,b,1)
def transform(out):
 need(len(out)==304 and digest(out)==BASE,'exact prior decoration graph');out=dict(out)
 def patch(n,ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 patch('CityVehicleSession.swift',[
 ('        if outer132 && ![CitySessionStart.helios133,.helios134,.helios135].contains(start) {throw CityTileError.unsupportedSource}', '''        #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST
        let orbitalWitness=asterion && start == .orbital && tiles==CityTileGrid.scopeIDs
        #else
        let orbitalWitness=false
        #endif
        if outer132 && !orbitalWitness && ![CitySessionStart.helios133,.helios134,.helios135].contains(start) {throw CityTileError.unsupportedSource}'''),
 ('            case .helios133, .helios134, .helios135, .helios136, .helios151, .helios154, .helios190:break\n            default:throw CityTileError.unsupportedSource','            case .helios133, .helios134, .helios135, .helios136, .helios151, .helios154, .helios190:break\n            case .orbital where orbitalWitness:break\n            default:throw CityTileError.unsupportedSource')])
 patch('CityPracticeStage.swift',[
 ('            let initial:Int\n            switch start{', '''            #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST
            if start == .orbital && recovery.archive.scope == .qualifiedAsterionX44 {
                guard recovery.archive.spawn.x==0,recovery.archive.spawn.z==127,recovery.archive.spawn.heading==0,
                    CityTileGrid.scopeIDs.allSatisfy(recovery.archive.tileIDs.contains) else{throw CityStageError.unsupportedScope}
                return try CityVehicleSession(archive:recovery.archive,start:start,tiles:CityTileGrid.scopeIDs,capacity:4,
                    referenceTrig:trig,wallPolicy:wallPolicy,streetPolicy:.qualifiedLocalProps,
                    trafficPolicy:.qualifiedLocal(recovery.registry),greenStartPolicy:.qualifiedLocalStock,
                    checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:ground)
            }
            #endif
            let initial:Int
            switch start{'''),
 ('private init(stage:CityPracticeStage,gate:Gate,sourceID:Int)throws{\n        let r=stage.readout', '''private init(stage:CityPracticeStage,gate:Gate,sourceID:Int,orbitalWitness:Bool=false)throws{
        let r=stage.readout
        let expectedTiles=orbitalWitness ? CityTileGrid.scopeIDs:[sourceID]
        let expectedVisual:CityStageVisualAvailability=orbitalWitness ? .unavailableAdvancedDynamics:.unavailableOutsideQualifiedZone
        #if !(HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST)
        guard !orbitalWitness else{throw Failure.invalidStage}
        #endif'''),
 ('r.snapshot.recoveryWarp != nil,r.physicsTileIDs==[sourceID],\n              r.visualAvailability == .unavailableOutsideQualifiedZone','r.snapshot.recoveryWarp != nil,r.physicsTileIDs==expectedTiles,\n              r.visualAvailability == expectedVisual'),
 ('    #if HIGHWAY_CITY_STAGE_METAL_TEST && canImport(CryptoKit)\n    static func qualificationForAsterionMetalTest','''    #if HIGHWAY_CITY_STAGE_METAL_TEST && canImport(CryptoKit)
    static func qualificationForAsterionOrbitalMetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionX44 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:.orbital)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:189,orbitalWitness:true)
    }
    static func qualificationForAsterionMetalTest'''),
 ('    #if HIGHWAY_CITY_STAGE_HOST_ONLY\n    static func qualificationForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute,','''    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    static func qualificationForAsterionOrbitalHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionX44 else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.orbital,streamDigest:streamDigest,digest:digest)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:189,orbitalWitness:true)
    }
    static func qualificationForHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,route:CityHeliosPreviewRoute,''')])
 patch('CityHeliosProductBindingX44.swift',[
 ('    #if HIGHWAY_CITY_STAGE_METAL_TEST && canImport(CryptoKit)\n    static func qualificationForAsterionMetalTest','''    #if HIGHWAY_CITY_STAGE_METAL_TEST && canImport(CryptoKit)
    static func qualificationForAsterionOrbitalMetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets)throws->CityHeliosProductBindingX44 {
        try .init(CityHeliosProductSession.qualificationForAsterionOrbitalMetalTest(a,physical:physical))
    }
    static func qualificationForAsterionMetalTest'''),
 ('    #if HIGHWAY_CITY_STAGE_HOST_ONLY\n    static func qualificationForHost','''    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    static func qualificationForAsterionOrbitalHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductBindingX44 {
        try .init(CityHeliosProductSession.qualificationForAsterionOrbitalHost(a,physical:physical,streamDigest:streamDigest,digest:digest))
    }
    static func qualificationForHost''')])
 patch('CityAsterionSceneMetal.swift',[
 ('    private let queue:MTLCommandQueue','''    #if HIGHWAY_CITY_STAGE_METAL_TEST
    private var parkedComparisonDisabled=false
    func disableParkedForOffscreenComparison(){parkedComparisonDisabled=true}
    #endif
    private let queue:MTLCommandQueue'''),
 ('case .parked:return try core.parked.encodeAsterion(e,plan:parked,source:full,current:{current()},railInsertion:insertion,rail:{','''case .parked:
                        #if HIGHWAY_CITY_STAGE_METAL_TEST
                        if self.parkedComparisonDisabled{
                            if insertion != nil{
                                guard let owners=self.decoration else{throw CityHeliosRenderFailureX43.scope}
                                rail=try owners.landmarks.encodeAsterionRail(p,on:e,current:{current()})
                            }
                            return 0
                        }
                        #endif
                        return try core.parked.encodeAsterion(e,plan:parked,source:full,current:{current()},railInsertion:insertion,rail:{''')])
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);need(not b.exists(),'fresh destination')
 result=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in result.items():(b/n).write_bytes(v)
 print('ASHLEY_ASTERION_ORBITAL_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' activation=false')
