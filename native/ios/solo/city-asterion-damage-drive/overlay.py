"""Named source-drive qualification starts only; no shipping scope admission."""
from pathlib import Path
import hashlib,json,sys
BASE='933b8287904955b125e890766af39657fd2dd5e83ee344997e54560fcc834a4d'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'seam '+a);return s.replace(a,b,1)
def transform(out):
 need(len(out)==305 and digest(out)==BASE,'exact prior damage graph');out=dict(out)
 def patch(n,ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 patch('CityTileArchive.swift',[
 ('    static let damageStaticIDs =','''    static var asterionSceneIDs:[Int] {
        #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST
        return damageIDs
        #else
        return qualifiedAsterionX44IDs
        #endif
    }
    static let damageStaticIDs =''')])
 patch('CityVehicleSession.swift',[
 ('    case helios133, helios134, helios135, helios136, helios151, helios154, helios190','    case helios133, helios134, helios135, helios136, helios151, helios154, helios190\n    case damageCenter,damageFoot,damageShelter'),
 ('        case .orbital:return (archive.spawn.x,archive.spawn.z,archive.spawn.heading,0)','''        case .orbital:return (archive.spawn.x,archive.spawn.z,archive.spawn.heading,0)
        case .damageCenter:return (-447,75,0,0)
        case .damageFoot:return (-452.9,75,0,0)
        case .damageShelter:return (-555,-24,Double.pi/2,0)'''),
 ('        let asterion = archive.scope == .qualifiedAsterionX44','''        let damage=archive.scope == .qualifiedAsterionDamageX45
        let damageStart=[CitySessionStart.damageCenter,.damageFoot,.damageShelter].contains(start)
        #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST
        guard damage==damageStart else{throw CityTileError.unsupportedSource}
        if damage {
            guard tiles==(start == .damageShelter ? [148]:[167]) else{throw CityTileError.unsupportedSource}
        }
        #else
        guard !damage && !damageStart else{throw CityTileError.unsupportedSource}
        #endif
        let asterion = archive.scope == .qualifiedAsterionX44 || damage'''),
 ('if outer132 && !orbitalWitness && ![CitySessionStart.helios133','if outer132 && !damageStart && !orbitalWitness && ![CitySessionStart.helios133'),
 ('            case .orbital where orbitalWitness:break','            case .orbital where orbitalWitness:break\n            case .damageCenter where damage, .damageFoot where damage, .damageShelter where damage:break')])
 patch('CityHeliosAdmission.swift',[
 ('            } else {ids = try Scope(sealedIDs: archive.tileIDs).ids}','''            } else if archive.scope == .qualifiedAsterionDamageX45 {
                #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST
                guard archive.tileIDs==CityTileGrid.damageIDs else{throw CityHeliosAdmissionError.unsupportedScope}
                ids=Set(archive.tileIDs)
                #else
                throw CityHeliosAdmissionError.unsupportedScope
                #endif
            } else {ids = try Scope(sealedIDs: archive.tileIDs).ids}''')])
 patch('CityCheckpoint.swift',[
 ('    private let asterion:Bool','    private let asterion:Bool,damage:Bool'),
 ('        asterion = archive.scope == .qualifiedAsterionX44','        damage = archive.scope == .qualifiedAsterionDamageX45\n        asterion = archive.scope == .qualifiedAsterionX44 || damage'),
 ('archive.tileIDs==CityTileGrid.qualifiedAsterionX44IDs','archive.tileIDs==(damage ? CityTileGrid.damageIDs:CityTileGrid.qualifiedAsterionX44IDs)'),
 ('let ids=asterion ? CityTileGrid.qualifiedAsterionX44IDs','let ids=asterion ? (damage ? CityTileGrid.damageIDs:CityTileGrid.qualifiedAsterionX44IDs)')])
 patch('CityGreenStart.swift',[('physicalScope == .qualifiedAsterionX44 ? CityTileGrid.qualifiedAsterionX44IDs :','physicalScope == .qualifiedAsterionDamageX45 ? CityTileGrid.damageIDs : physicalScope == .qualifiedAsterionX44 ? CityTileGrid.qualifiedAsterionX44IDs :')])
 patch('CityAdvancedPalmCatalogue.swift',[
 ('(archive.scope == .qualifiedAsterionX44 && archive.tileIDs==CityTileGrid.qualifiedAsterionX44IDs && archive.streetCount==1340))','(archive.scope == .qualifiedAsterionX44 && archive.tileIDs==CityTileGrid.qualifiedAsterionX44IDs && archive.streetCount==1340) ||\n               (archive.scope == .qualifiedAsterionDamageX45 && archive.tileIDs==CityTileGrid.damageIDs && archive.streetCount==1414))'),
 ('let expectedPhysical:Set<Int>=archive.scope == .qualifiedAsterionX44 ?','let expectedPhysical:Set<Int>=archive.scope == .qualifiedAsterionDamageX45 ? [6559,6561,6562,6564,6566,6567,6569,6570,6574,6597,6599,6600,6602,6604,6605,6607,6608,6610,6611,6612,6613] : archive.scope == .qualifiedAsterionX44 ?')])
 for n in ('CityAsterionSourcePalette.swift','CityHeliosFacadeHostPlan.swift','CityStockTerrainContract.swift'):
  patch(n,[('CityTileGrid.qualifiedAsterionX44IDs.contains','CityTileGrid.asterionSceneIDs.contains')])
 patch('CityPracticeStage.swift',[
 ('            guard [.qualifiedHeliosX36,.qualifiedHelios132X42,.qualifiedAsterionX44].contains(helios.scope) else{throw CityStageError.unsupportedScope}','''            var admitted:[CityPhysicalArchiveScope]=[.qualifiedHeliosX36,.qualifiedHelios132X42,.qualifiedAsterionX44]
            #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST
            if [.damageCenter,.damageFoot,.damageShelter].contains(start){admitted.append(.qualifiedAsterionDamageX45)}
            #endif
            guard admitted.contains(helios.scope) else{throw CityStageError.unsupportedScope}'''),
 ('            case .helios134:initial=134','''            #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST
            case .damageCenter,.damageFoot:
                guard recovery.archive.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}
                initial=167
            case .damageShelter:
                guard recovery.archive.scope == .qualifiedAsterionDamageX45 else{throw CityStageError.unsupportedScope}
                initial=148
            #endif
            case .helios134:initial=134'''),
 ('recoveryResources?.archive.scope != .qualifiedAsterionX44,!heliosX43SeenInterval','recoveryResources?.archive.scope != .qualifiedAsterionX44,recoveryResources?.archive.scope != .qualifiedAsterionDamageX45,!heliosX43SeenInterval'),
 ('        guard live(request),recoveryResources?.archive.scope == .qualifiedAsterionX44,','''        let scope=recoveryResources?.archive.scope
        #if HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST
        let damage=scope == .qualifiedAsterionDamageX45
        #else
        let damage=false
        #endif
        guard live(request),scope == .qualifiedAsterionX44 || damage,'''),
 ('guard assets.facades.asterion != nil,assets.palms.physicalIDs.count==17','guard assets.facades.asterion != nil,assets.palms.physicalIDs.count==17 || assets.palms.physicalIDs.count==21'),
 ('    static func qualificationForAsterionOrbitalHost','''    static func qualificationForDamageHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionDamageX45,[.damageCenter,.damageFoot,.damageShelter].contains(start) else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:start,streamDigest:streamDigest,digest:digest)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:start == .damageShelter ? 148:167)
    }
    static func qualificationForAsterionOrbitalHost'''),
 ('    static func qualificationForAsterionOrbitalMetalTest','''    static func qualificationForDamageMetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart)throws->CityHeliosProductSession {
        guard physical.scope == .qualifiedAsterionDamageX45,[.damageCenter,.damageFoot,.damageShelter].contains(start) else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalProduct(a,physical:physical,start:start)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:start == .damageShelter ? 148:167)
    }
    static func qualificationForAsterionOrbitalMetalTest''')])
 patch('CityHeliosProductBindingX44.swift',[
 ('    static func qualificationForAsterionOrbitalHost','''    static func qualificationForDamageHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart,streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductBindingX44 {
        try .init(CityHeliosProductSession.qualificationForDamageHost(a,physical:physical,start:start,streamDigest:streamDigest,digest:digest))
    }
    static func qualificationForAsterionOrbitalHost'''),
 ('    static func qualificationForAsterionOrbitalMetalTest','''    static func qualificationForDamageMetalTest(_ a:CityStageAssets,physical:CityHeliosProductAssets,start:CitySessionStart)throws->CityHeliosProductBindingX44 {
        try .init(CityHeliosProductSession.qualificationForDamageMetalTest(a,physical:physical,start:start))
    }
    static func qualificationForAsterionOrbitalMetalTest''')])
 patch('CityBuildingsVisualMetal.swift',[('    private let dynamicPipeline:MTLRenderPipelineState?', '    private let dynamicPipeline:MTLRenderPipelineState?\n    #if HIGHWAY_CITY_STAGE_METAL_TEST\n    private var intactComparison=false\n    func setIntactComparison(_ value:Bool){intactComparison=value}\n    #endif'), ('            decor.matrices.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:3)}', '            #if HIGHWAY_CITY_STAGE_METAL_TEST\n            let matrices=intactComparison ? try CityFacadeDynamic.packet(arch:Array(repeating:.identity,count:3),shelters:Array(repeating:Array(repeating:.identity,count:4),count:7)):decor.matrices\n            #else\n            let matrices=decor.matrices\n            #endif\n            matrices.withUnsafeBytes{e.setVertexBytes($0.baseAddress!,length:$0.count,index:3)}')])
 patch('CityAsterionSceneMetal.swift',[('    func disableParkedForOffscreenComparison(){parkedComparisonDisabled=true}', '    func disableParkedForOffscreenComparison(){parkedComparisonDisabled=true}\n    func setIntactDamageComparison(_ value:Bool){facade.setIntactComparison(value)}')])
 patch('CityAdvancedChaseWorld.swift',[('func boom(_ ray:CityChaseRay)throws->CityChaseRayReceipt', 'func boom(_ ray:CityChaseRay,shelters:CityShelterLedger?=nil)throws->CityChaseRayReceipt'), ('            if b.dynamic && abs(x)<=b.w*0.5+0.37+allowed && abs(z)<=b.d*0.5+0.37+allowed {\n                throw CityAdvancedChaseWorldError.unavailableShelterState\n            }', '            if b.dynamic {\n                if let shelters,(1172...1180).contains(id) {\n                    // Authenticated source members of shade3 only.\n                    if shelters.events[3] != nil{continue}\n                }else if abs(x)<=b.w*0.5+0.37+allowed && abs(z)<=b.d*0.5+0.37+allowed {\n                    throw CityAdvancedChaseWorldError.unavailableShelterState\n                }\n            }')])
 patch('CityAdvancedChaseCamera.swift',[('dt:Double,reset:Bool,priorBoom:Double?,width:Int,height:Int,reach:Double,tick:Int)throws->Result', 'dt:Double,reset:Bool,priorBoom:Double?,width:Int,height:Int,reach:Double,tick:Int,shelters:CityShelterLedger?=nil)throws->Result'), ('rise:eyeHeight-grade*want-1.12,length:want))', 'rise:eyeHeight-grade*want-1.12,length:want),shelters:shelters)'), ('if squeezed>0{\n            let hit=try world.boom(.init(x:x,z:z,sn:sn,cs:cs,y:base+1.12,rise:rise-1.12,length:length))', 'if squeezed>0{\n            let hit=try world.boom(.init(x:x,z:z,sn:sn,cs:cs,y:base+1.12,rise:rise-1.12,length:length),shelters:shelters)'), ('private let world:CityAdvancedChaseWorld,owner=UUID()', 'private let world:CityAdvancedChaseWorld,owner=UUID()\n    private let qualifiedShelters:Bool'), ('init(binding:CityAdvancedVehiclePoseBinding,world:CityAdvancedChaseWorld){\n        self.binding=binding;self.world=world', 'init(binding:CityAdvancedVehiclePoseBinding,world:CityAdvancedChaseWorld,qualifiedShelters:Bool=false){\n        self.binding=binding;self.world=world;self.qualifiedShelters=qualifiedShelters'), ('dt:dt,reset:requested.didReset,priorBoom:priorBoom,width:width,height:height,reach:reach,tick:actual.snapshot.ticks)', 'dt:dt,reset:requested.didReset,priorBoom:priorBoom,width:width,height:height,reach:reach,tick:actual.snapshot.ticks,shelters:qualifiedShelters ? actual.snapshot.streetHistory.shelters:nil)')])
 patch('CityPracticeStage.swift',[('world:CityAdvancedChaseWorld,population:CityAsterionPopulationOwner?)throws{', 'world:CityAdvancedChaseWorld,population:CityAsterionPopulationOwner?,qualifiedShelters:Bool=false)throws{'), ('poseRun=try pose.begin();camera=CityAdvancedChaseCamera(binding:pose,world:world)', 'poseRun=try pose.begin();camera=CityAdvancedChaseCamera(binding:pose,world:world,qualifiedShelters:qualifiedShelters)'), ('terrain:terrain,world:world,population:owner)', 'terrain:terrain,world:world,population:owner,qualifiedShelters:damage)')])
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);need(not b.exists(),'fresh destination')
 result=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in result.items():(b/n).write_bytes(v)
 print('ASHLEY_DAMAGE_DRIVE_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' activation=false')
