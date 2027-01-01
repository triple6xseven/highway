#!/usr/bin/env python3
"""One exact immutable selected48 CityTileWindow owner reduction. No repo edits.
Usage HEALTH_GRAPH QUALIFIED_POSE_OVERLAY FRESH_OUTPUT
"""
from pathlib import Path
import hashlib,json,sys
assert len(sys.argv)==4
health,pose,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists() and out.parent.is_dir() and health not in out.parents and pose not in out.parents
sha=lambda b:hashlib.sha256(b).hexdigest()
files={p.name:sha(p.read_bytes()) for p in health.iterdir()}
digest=lambda f:sha((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode())
assert len(files)==344 and digest(files)=='15cb9558c1f62531cc2492e03012250b7450bd8af8ee928c4a45082bfe28004e'
old={'CityVehiclePose.swift':'6468683c4c0a90b5f9d2e491bdeeea8c5ce5f23f69e2a626aaef51dce807d355','CityAdvancedVehiclePoseBinding.swift':'847b15d544fe59cc94e8b7450037208159b6174400c60526218ef86d7e2c723c'}
new={'CityVehiclePose.swift':'c47278570938fe08aa0734198e437db75cf7f57617a5638b3b630cab6c59b076','CityAdvancedVehiclePoseBinding.swift':'c9358dc9dc343ebd4a0059833c279945d2ace7875ae43e29ed6d2ed1a4eb8779'}
assert {p.name for p in pose.iterdir()}==set(new) and all(files[n]==h for n,h in old.items()) and all(sha((pose/n).read_bytes())==h for n,h in new.items());files.update(new)
base=digest(files);assert base=='8f7707f31b861dabbec95351a6421431d016039d8e9721cfc6aa5a9102385654'
owner='CityTileArchive.swift';b=(health/owner).read_bytes();assert sha(b)==files[owner]=='f2afd6ff75b8d9c5ae1797462060c9703ce960a8794141a563d4e5d6f7ec0963'
s=b.decode();a='''    fileprivate let tiles:[Int:CityTileSnapshot]
    var tileIDs:[Int]{tiles.keys.sorted()}
    var residentHeightBytes:Int {tiles.count*CityTileGrid.tileBytes}'''
r='''    fileprivate let tiles:[Int:CityTileSnapshot]
    // One immutable, ordered owner list per admitted window. Its dictionary
    // cannot change after construction, including retained historical windows.
    // Returning this COW value preserves sorted public output without sorting
    // and allocating on each actual pose/camera/source guard.
    private let sortedTileIDs:[Int]
    fileprivate init(lease:CityTileLease,revision:UInt64,tiles:[Int:CityTileSnapshot]) {
        self.lease=lease;self.revision=revision;self.tiles=tiles
        self.sortedTileIDs=tiles.keys.sorted()
    }
    var tileIDs:[Int]{sortedTileIDs}
    var residentHeightBytes:Int {tiles.count*CityTileGrid.tileBytes}'''
assert s.count(a)==1 and s.count('CityTileWindow(lease:candidate,revision:revision+1,tiles:next)')==1
s=s.replace(a,r);out.mkdir();(out/owner).write_text(s);files[owner]=sha(s.encode());plan={'baseGraph':base,'candidateGraph':digest(files),'sourceCount':344,'changedOwner':owner,'baseOwnerSHA':sha(b),'candidateOwnerSHA':files[owner], 'actualActivation':False}
print('WINDOW_OWNER_ID_PLAN',json.dumps(plan,sort_keys=True));(out/'PLAN.json').write_text(json.dumps(plan,sort_keys=True,indent=2)+'\n')
