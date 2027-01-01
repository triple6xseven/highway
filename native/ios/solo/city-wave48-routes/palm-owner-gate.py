#!/usr/bin/env python3
"""Minimal actual Stage fix for authenticated expanded palm catalogue ownership.
Not a test-only bypass. Source graph only, no repo or release edits.
"""
from pathlib import Path
import hashlib,json,sys
old,new=map(Path,sys.argv[1:]);f={p.name:p.read_bytes()for p in old.iterdir()};sha=lambda b:hashlib.sha256(b).hexdigest();digest=lambda f:sha((json.dumps({n:sha(b)for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode());assert digest(f)=='2fc1c1868c215a4375690bea7032a847db086ef2f3b4550b2ff9affab6f15698' and not new.exists()
def patch(n,*edits):
 n+='.swift';s=f[n].decode()
 for a,b in edits:
  assert s.count(a)==1,(n,a[:100],s.count(a));s=s.replace(a,b)
 f[n]=s.encode()
patch('CityAdvancedPalmCatalogue',('    func palmEvents(_ history:CityStreetHistory,time:Double)throws->[NativePalmVisualHit] {','''    // The independently authenticated render catalogue must correspond
    // to the actual physical archive of this Stage. This is stronger
    // than accepting a historical palm *count* or a foreign archive.
    func matchesPhysicalArchive(_ actual:CityTileArchive)->Bool{
        guard archive.scope==actual.scope,actual.scope.extraEnabled,archive.tileIDs==actual.tileIDs,
              archive.streetCount==actual.streetCount else{return false}
        return physicalIDs.allSatisfy{archive.streetCollider($0)==actual.streetCollider($0)}
    }
    func palmEvents(_ history:CityStreetHistory,time:Double)throws->[NativePalmVisualHit] {'''))
patch('CityPracticeStage',('CityAsterionPopulationOwner(assets:$0,session:session,registry:physical.registry,terrain:terrain,world:world)','CityAsterionPopulationOwner(assets:$0,session:session,physicalArchive:physical.archive,registry:physical.registry,terrain:terrain,world:world)'),('init(assets:CityAsterionPopulationAssets,session:CityVehicleSession,registry:CityTrafficRegistry,terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld)throws {\n        guard assets.facades.asterion != nil,assets.palms.physicalIDs.count==17 || assets.palms.physicalIDs.count==21 else{throw CityHeliosRenderFailureX43.scope}','''init(assets:CityAsterionPopulationAssets,session:CityVehicleSession,physicalArchive:CityTileArchive,registry:CityTrafficRegistry,terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld)throws {
        guard assets.facades.asterion != nil,physicalArchive.scope == .qualifiedAsterionX44 || physicalArchive.scope.damageFamily,
              assets.palms.matchesPhysicalArchive(physicalArchive) else{throw CityHeliosRenderFailureX43.scope}'''))
new.mkdir();[(new/n).write_bytes(b)for n,b in f.items()];print('WAVE48_TYPED_PALM_OWNER_GRAPH_PASS base=2fc1c1868c215a4375690bea7032a847db086ef2f3b4550b2ff9affab6f15698 candidate='+digest(f))
