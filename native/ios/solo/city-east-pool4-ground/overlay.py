"""Private exact no-overlap pool4 wall qualification; no live graph writes."""
from pathlib import Path
import hashlib,sys
src,dst=map(Path,sys.argv[1:])
raw=src.read_bytes()
assert hashlib.sha256(raw).hexdigest()=="7f674533086cd31e990a4c3a804445114287f785ad721c1d1c5f22f1d9a85f3c"
s=raw.decode()
a='''        guard floor.kind == .terrain,floor.y==b.altitude else{throw CityWallError.inconsistentGround}
        let ids=try w.wallCandidateIDs(x:b.x,z:b.z),tile=try CityTileGrid.owner(b.x,b.z)'''
b='''        let tile=try CityTileGrid.owner(b.x,b.z)
        // Isolated exact no-overlap support lane, not a general pool or
        // arbitrary structure collision/flight admission.
        #if HIGHWAY_CITY_POOL4_CLEAR_HOST
        let pool4Clear:Bool
        if archive.scope == .hostEast172 && floor.kind == .pool(4) && tile==172 {
            pool4Clear=try w.tile(tile).pool==CityPoolFeature(index:4,x:202,y:0,z:63,r:8)
        }else{pool4Clear=false}
        #else
        let pool4Clear=false
        #endif
        guard (floor.kind == .terrain || pool4Clear),floor.y==b.altitude else{throw CityWallError.inconsistentGround}
        let ids=try w.wallCandidateIDs(x:b.x,z:b.z)'''
assert s.count(a)==1
s=s.replace(a,b)
a='''            guard let hit=try query(id,p)else{continue}
            if let strike'''
b='''            guard let hit=try query(id,p)else{continue}
            // No new actual wall hit is qualified on pool4. All original
            // candidate overlap queries above ran; no hit is suppressed.
            if pool4Clear{throw CityWallError.unsupportedCollider(id)}
            if let strike'''
assert s.count(a)==1
s=s.replace(a,b)
assert hashlib.sha256(s.encode()).hexdigest()=="6dc74faccb3ae1c6ca40a75eba27700f8467e7f9d5175d1a4500a6aa53560b72"
dst.write_text(s)
