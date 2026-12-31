"""One explicitly selected 38-owner product candidate, still no release enable.

Derived from the verified host playability graph. All previous host gates
remain available; iPhoneOS must opt into the new candidate flag explicitly.
"""
import hashlib,json,sys
from pathlib import Path
BASE='98c9de2baa995703f39c6d8d00616ced6fd446b83d53644eeb266435deec5fdf'
FLAG='HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE'
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('owner seam drift: '+a[:120])
 return s.replace(a,b,1)
def transform(files):
 if len(files)!=314 or digest(files)!=BASE:raise ValueError('exact playable City host source required')
 out=dict(files)
 def patch(n,ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 patch('CityTileArchive.swift',[
 ('#if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST\n        return damageIDs','#if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n        return damageIDs')])
 patch('CityHeliosAdmission.swift',[
 ('#if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST','#if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE')])
 patch('CityVehicleSession.swift',[
 ('#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS','#if (HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS) || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE'),
 ('        guard !damage && !damageStart else{throw CityTileError.unsupportedSource}','        guard (!damage && !damageStart) || damageOrbitalWitness else{throw CityTileError.unsupportedSource}')])
 patch('CityHeliosProductBindingX44.swift',[
 ('enum CityHeliosPhysicalResourcesX44 {','''enum CityExpandedWorldDomain:Equatable {
    case base36,extended38
    static var product:Self {
        #if HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        return .extended38
        #else
        return .base36
        #endif
    }
    var scope:CityPhysicalArchiveScope{self == .base36 ? .qualifiedAsterionX44:.qualifiedAsterionDamageX45}
    var tileIDs:[Int]{self == .base36 ? CityTileGrid.qualifiedAsterionX44IDs:CityTileGrid.damageIDs}
    var label:String{self == .base36 ? "36-owner":"38-owner"}
}
enum CityHeliosPhysicalResourcesX44 {'''),
 ('    static func load(root:URL)throws->CityHeliosProductAssets {','''    static let expandedTerrain=(name:"terrain-asterion-38.json",bytes:760816,digest:"52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4")
    static func load(root:URL,domain:CityExpandedWorldDomain = .base36)throws->CityHeliosProductAssets {'''),
 ('        guard Set(try FileManager.default.contentsOfDirectory(atPath:root.path))==Set(leaves.map(\\.name)) else{throw Failure.invalidRoot}\n        var payloads:[Data]=[]\n        for leaf in leaves {','''        let actual=Set(try FileManager.default.contentsOfDirectory(atPath:root.path)),base=Set(leaves.map(\\.name))
        let full=base.union([expandedTerrain.name])
        #if HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        guard domain == .base36 ? (actual==base || actual==full):actual==full else{throw Failure.invalidRoot}
        #else
        guard domain == .base36,actual==base else{throw Failure.invalidRoot}
        #endif
        // Only the chosen terrain is read. Keep previous private 36
        // bytes available in the bundle without duplicating live buffers.
        let chosen=domain == .base36 ? leaves:[expandedTerrain]+Array(leaves.dropFirst())
        var payloads:[Data]=[]
        for leaf in chosen {'''),
 ('return .init(terrain:payloads[0],registry:payloads[1],npcGround:npc,scope:.qualifiedAsterionX44)','return .init(terrain:payloads[0],registry:payloads[1],npcGround:npc,scope:domain.scope)')])
 patch('CityPracticeStage.swift',[
 ('        let expandedStart:CitySessionStart?','        let expandedStart:CitySessionStart?\n        let extendedOrbital:Bool'),
 ('            npcGround=nil;expandedStart=nil','            npcGround=nil;expandedStart=nil;extendedOrbital=false'),
 ('#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS\n            if damageOrbitalWitness{','#if (HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS) || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n            if damageOrbitalWitness{'),
 ('            npcGround=helios.npcGround;expandedStart=start','            npcGround=helios.npcGround;expandedStart=start;extendedOrbital=damageOrbitalWitness'),
 ('        guard relicProgress==nil,recoveryResources?.archive.scope == .qualifiedAsterionX44,','''        let ordinary=recoveryResources?.archive.scope == .qualifiedAsterionX44
        #if HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        let extended=recoveryResources?.archive.scope == .qualifiedAsterionDamageX45 && recoveryResources?.extendedOrbital==true
        #else
        let extended=false
        #endif
        guard relicProgress==nil,ordinary || extended,'''),
 ('            start:CitySessionStart)throws->CityPracticeStage{\n        let digest:(Data)throws->String={SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()}\n        try checkResources(a,digest:digest)\n        let recovery=try RecoveryResources(helios:physical,start:start)','''            start:CitySessionStart,damageOrbitalWitness:Bool=false)throws->CityPracticeStage{
        let digest:(Data)throws->String={SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()}
        try checkResources(a,digest:digest)
        let recovery=try RecoveryResources(helios:physical,start:start,damageOrbitalWitness:damageOrbitalWitness)'''),
 ('#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS\n            let damageOrbital=recovery.archive.scope == .qualifiedAsterionDamageX45 && start == .orbital','#if (HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DAMAGE_CONTINUOUS_WITNESS) || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n            let damageOrbital=recovery.archive.scope == .qualifiedAsterionDamageX45 && start == .orbital && recovery.extendedOrbital'),
 ('        #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST\n        let damage=scope == .qualifiedAsterionDamageX45','        #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE\n        let damage=scope == .qualifiedAsterionDamageX45'),
 ('    static func openDrawablePreviewHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {','''    static func openSelectedDrawablePreviewHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,domain:CityExpandedWorldDomain,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard physical.scope==domain.scope else{throw Failure.invalidStage}
        if domain == .base36{return try openDrawablePreviewHost(a,physical:physical,streamDigest:streamDigest,digest:digest)}
        #if HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.orbital,streamDigest:streamDigest,digest:digest,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.asterionDrawablePreview,sourceID:189,orbitalWitness:true)
        #else
        throw Failure.invalidStage
        #endif
    }
    static func openDrawablePreviewHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {'''),
 ('    static func openDrawablePreview(_ a:CityStageAssets,physical:CityHeliosProductAssets)throws->CityHeliosProductSession {','''    static func openSelectedDrawablePreview(_ a:CityStageAssets,physical:CityHeliosProductAssets,domain:CityExpandedWorldDomain)throws->CityHeliosProductSession {
        guard physical.scope==domain.scope else{throw Failure.invalidStage}
        if domain == .base36{return try openDrawablePreview(a,physical:physical)}
        #if HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:.orbital,damageOrbitalWitness:true)
        return try .init(stage:actual,gate:.asterionDrawablePreview,sourceID:189,orbitalWitness:true)
        #else
        throw Failure.invalidStage
        #endif
    }
    static func openDrawablePreview(_ a:CityStageAssets,physical:CityHeliosProductAssets)throws->CityHeliosProductSession {''')])
 patch('CityAsterionProductController.swift',[
 ('    let source:CityX33PreviewResources,physical:CityHeliosProductAssets','    let source:CityX33PreviewResources,physical:CityHeliosProductAssets\n    let domain:CityExpandedWorldDomain'),
 ('        let p=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true))\n        let archive=try CityTileArchive(data:p.terrain,scope:.qualifiedAsterionX44)','''        let selected=CityExpandedWorldDomain.product
        let p=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),domain:selected)
        let archive=try CityTileArchive(data:p.terrain,scope:p.scope)
        domain=selected'''),
 ('let s=try CityHeliosProductSession.openDrawablePreview(r.source.stage.stageAssets,physical:r.physical)','let s=try CityHeliosProductSession.openSelectedDrawablePreview(r.source.stage.stageAssets,physical:r.physical,domain:r.domain)'),
 ('"physicalScope":"36-owner-clear-stock-eco-experimental"','"physicalScope":(resources?.domain.label ?? "unavailable")+"-clear-stock-eco-experimental"'),
 ('guard actualFocus,!uploadPending,mapOverlay==nil,mapAdmission.ticket==nil,let session else{return}','guard actualFocus,!uploadPending,mapOverlay==nil,mapAdmission.ticket==nil,let session,let resources else{return}'),
 ('sealed:CityTileGrid.qualifiedAsterionX44IDs,resident:readout.physicsTileIDs','sealed:resources.domain.tileIDs,resident:readout.physicsTileIDs')])
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:])
 if b.exists():raise ValueError('fresh output required')
 out=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_CITY_EXPANDED_ADMISSION_GRAPH_PASS inputs='+str(len(out))+' graphSHA='+digest(out)+' changedOwners=6 candidateFlag='+FLAG+' productionRelease=false')
