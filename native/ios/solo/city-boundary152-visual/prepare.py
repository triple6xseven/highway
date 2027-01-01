"""Private scene source qualification; no mutable global scene list or product gate change."""
from pathlib import Path
import hashlib,json,sys
sha=lambda b:hashlib.sha256(b).hexdigest()
digest=lambda g:sha((json.dumps({k:sha(v) for k,v in g.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
src,out=map(Path,sys.argv[1:]);assert not out.exists(); files={p.name:p.read_bytes() for p in src.iterdir()};assert digest(files)=='6eec6cdfbe6976f6a10bd14b29de7b56dc60e1bc56513696020eb8656b0f69f1'
def patch(file,a,b,count=1):
    n=file+'.swift';s=files[n].decode();assert s.count(a)==count,(n,a,s.count(a));files[n]=s.replace(a,b).encode()
p='CityAsterionSourcePalette'
patch(p,'enum CityAsterionSourcePalette {','''/// The selected scene continuously consumes the actual physical archive's
/// authenticated scope. The default remains the existing product domain.
/// Only the deliberately host-only 152 candidate receives an extra centre.
struct CityAsterionSceneScope:Equatable {
    private let isPrivate152:Bool
    private init(isPrivate152:Bool){self.isPrivate152=isPrivate152}
    static let product=Self(isPrivate152:false)
    init(archive:CityTileArchive)throws {
        if archive.scope == .source152 {
            #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_BOUNDARY152_QUALIFICATION && HIGHWAY_CITY_BOUNDARY152_VISUAL_SOURCE_QUALIFICATION
            guard archive.scope.extraEnabled,
                  archive.tileIDs==CityExpandedScopeSeal.source152.ids,
                  Set(archive.tileIDs).subtracting(CityTileGrid.asterionSceneIDs)==[152],
                  CityTileGrid.asterionSceneIDs.count==48 else{throw CityAsterionSourcePalette.Failure.scope}
            isPrivate152=true
            #else
            throw CityAsterionSourcePalette.Failure.scope
            #endif
        }else{isPrivate152=false}
    }
    func contains(_ id:Int)->Bool {
        CityTileGrid.asterionSceneIDs.contains(id) || (isPrivate152 && id==152)
    }
}
enum CityAsterionSourcePalette {''')
patch(p,'static func sample(snapshot:CitySessionSnapshot)throws->Value {','static func sample(snapshot:CitySessionSnapshot,scope:CityAsterionSceneScope = .product)throws->Value {')
patch(p,'return try sample(x:b.x,z:b.z)','return try sample(x:b.x,z:b.z,scope:scope)')
patch(p,'static func sample(x:Double,z:Double)throws->Value {','static func sample(x:Double,z:Double,scope:CityAsterionSceneScope = .product)throws->Value {')
patch(p,'CityTileGrid.asterionSceneIDs.contains(id) else','scope.contains(id) else')
patch('CityHeliosFacadeHostPlan','asterion:Bool=false)throws{','asterion:Bool=false,scope:CityAsterionSceneScope = .product)throws{')
patch('CityHeliosFacadeHostPlan','CityTileGrid.asterionSceneIDs.contains(owner)','scope.contains(owner)')
patch('CityStockTerrainContract','CityTileGrid.asterionSceneIDs.contains(try CityTileGrid.owner(b.x,b.z))','f.sceneScope.contains(try CityTileGrid.owner(b.x,b.z))')
p='CityPracticeStage'
patch(p,'    let palette:CityAsterionSourcePalette.Value\n','    let palette:CityAsterionSourcePalette.Value\n    let sceneScope:CityAsterionSceneScope\n')
patch(p,'        let population:CityAsterionPopulationOwner?\n','        let population:CityAsterionPopulationOwner?\n        let sceneScope:CityAsterionSceneScope\n')
patch(p,'world:CityAdvancedChaseWorld,population:CityAsterionPopulationOwner?,qualifiedShelters:Bool=false)throws{','world:CityAdvancedChaseWorld,population:CityAsterionPopulationOwner?,sceneScope:CityAsterionSceneScope,qualifiedShelters:Bool=false)throws{')
patch(p,'self.run=run;self.pose=pose;self.terrain=terrain;self.population=population','self.run=run;self.pose=pose;self.terrain=terrain;self.population=population;self.sceneScope=sceneScope')
patch(p,'CityAsterionSourcePalette.sample(snapshot:s)','CityAsterionSourcePalette.sample(snapshot:s,scope:sceneScope)')
patch(p,'camera:actual,palette:palette,population:','camera:actual,palette:palette,sceneScope:sceneScope,population:')
patch(p,'let owner=try population.map{try CityAsterionPopulationOwner','let sceneScope=try CityAsterionSceneScope(archive:physical.archive)\n        let owner=try population.map{try CityAsterionPopulationOwner')
patch(p,'terrain:terrain,world:world)}\n        asterionFrameSource=','terrain:terrain,world:world,sceneScope:sceneScope)}\n        asterionFrameSource=')
patch(p,'world:world,population:owner,qualifiedShelters:damage)','world:world,population:owner,sceneScope:sceneScope,qualifiedShelters:damage)')
patch(p,'    private let assets:CityAsterionPopulationAssets,skyline:CitySkylineSelector,traffic:CityTrafficFullContextAuthority','    private let sceneScope:CityAsterionSceneScope\n    private let assets:CityAsterionPopulationAssets,skyline:CitySkylineSelector,traffic:CityTrafficFullContextAuthority')
patch(p,'terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld)throws {\n        guard assets.facades.asterion','terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld,sceneScope:CityAsterionSceneScope)throws {\n        guard try sceneScope==CityAsterionSceneScope(archive:physicalArchive) else{throw CityHeliosRenderFailureX43.scope}\n        guard assets.facades.asterion')
patch(p,'self.assets=assets;skyline=CitySkylineSelector','self.sceneScope=sceneScope;self.assets=assets;skyline=CitySkylineSelector')
patch(p,'clip:view.glClip,asterion:true)','clip:view.glClip,asterion:true,scope:sceneScope)')
assert digest(files)=='ade563322a8a869ea1386687587bbe1edbcac7b8bb14f7dc86c241a833daaa61'
out.mkdir();[(out/k).write_bytes(v) for k,v in files.items()];print('HOST152_VISUAL_GRAPH',digest(files))
