"""Private matched-source west road admission over exact prior graph4.
The original source hairpin table/formula already exists; old scopes retain all
road guards. Only source137 authentically admitted raw owner111/112 can use it."""
from pathlib import Path
import sys,hashlib,json
g,out=map(Path,sys.argv[1:]);assert not out.exists();sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:p.read_bytes()for p in g.iterdir()}
def digest(f):return sha((json.dumps({n:sha(b)for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
assert digest(files)=='3b93d1104b68e5be94ec8db1a9f350e2f444e7561662ef204a003c81e82e7bd2'
key='CityTileArchive.swift';s=files[key].decode()
def r(old,new):
 global s
 assert s.count(old)==1,old
 s=s.replace(old,new)
r('canonicalX:Double,ownerID:Int)throws->Double{','canonicalX:Double,ownerID:Int,matchedWestHairpin:Bool=false)throws->Double{')
r('(asterionOwnerIDs.contains(ownerID) || [148,167].contains(ownerID)) && ownerID != 132','(asterionOwnerIDs.contains(ownerID) || [148,167].contains(ownerID) || (matchedWestHairpin && [111,112].contains(ownerID))) && ownerID != 132')
r('fileprivate let sourceCollision:CitySourceCollisionResidency?','fileprivate let sourceCollision:CitySourceCollisionResidency?\n    fileprivate let matchedWestHairpin:Bool')
r('let (_,p)=try local(x,z);return try CityTileGrid.admittedStreetDistance(x,z,canonicalX:p.x,ownerID:p.id)', '''let (_,p)=try local(x,z)
        // The original atlas.street hairpin conditional uses geometry,
        // not an old hand-written district whitelist. The new clause is
        // admitted only on a matched exact137 physical source window;
        // other archive scope/read-only callers keep the prior boundary.
        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        let west=matchedWestHairpin && [111,112].contains(p.id) && sourceCollision?.tileIDs.contains(p.id)==true
        #else
        let west=false
        #endif
        return try CityTileGrid.admittedStreetDistance(x,z,canonicalX:p.x,ownerID:p.id,matchedWestHairpin:west)''')
r('sourceCollision:collisionNext?.value)','sourceCollision:collisionNext?.value,matchedWestHairpin:archive.scope == .qualifiedAsterionObservedWestX51)')
files[key]=s.encode();out.mkdir();[(out/n).write_bytes(b)for n,b in files.items()];print('OBSERVED137_MATCHED_WEST_ROAD',digest(files),'changed=CityTileArchive.swift sourceOwner111112=true oldScopeGuardUnchanged=true noProductFlag=true')
