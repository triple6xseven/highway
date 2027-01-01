"""Private matched height+collision transaction on exact hardened41 graph.
No product activation, no archive scope/center permission expansion.
"""
from pathlib import Path
import hashlib,json,sys
repo,graph,component,out=map(Path,sys.argv[1:]);assert not out.exists()
sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:p.read_bytes() for p in graph.iterdir()}
assert len(files)==344 and sha((json.dumps({n:sha(b)for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())=='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
assert sha(files['CityTileArchive.swift'])=='9147f9134dfe1439ca908dbb6d011e34c76bb435abc0fa4766497296e808010a'
assert sha(files['CityContact.swift'])=='26981ea2102fc6b8bb7420eb5cb845cad90dc6d7783cd3010d2b631b32cee5d5'
def edit(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
raw=component.read_bytes();assert sha(raw)=='6afb8d139ab33b8b05aec052dfdad97ac90fed11ae1001769275d08913c87aa0'
# Retain only pure residency transaction, not the standalone catalogue
# owner/capability. Actual CityTileCache is the only mutable owner.
s=raw.decode();i=s.index('/// Separate process-local read capability.');s=s[:i]
s=edit(s,'@MainActor struct CitySourceCollisionResidency','struct CitySourceCollisionResidency')
s=edit(s,'    static func empty(store:CityFullCollisionStore,capacity:Int)throws->Self{','    @MainActor static func empty(store:CityFullCollisionStore,capacity:Int)throws->Self{')
s=edit(s,'    func replacing(_ requested:[Int],store:CityFullCollisionStore)throws->(value:Self,delta:Delta){','    @MainActor func replacing(_ requested:[Int],store:CityFullCollisionStore)throws->(value:Self,delta:Delta){')
s=edit(s,'    fileprivate func tile(_ id:Int)throws->CityFullCollisionTile{','    /// Pure immutable read, no store I/O, no lease or drive permit.\n    func readOnlyTile(_ id:Int)throws->CityFullCollisionTile{')
files['CitySourceCollisionResidency.swift']=s.encode()
for file,h in [('city-full-collision-store/CityFullCollisionStore.swift','9521612086b9d197c060188fb4cc80455ac820b48dc66af87643a895a3ef2812'),('city-collision-projection/CityCollisionSourceProjection.swift','5affd18d530894cc9c013bd49c8ba63a963e3632f510a6bd12198bf819000bd6')]:
 p=repo/'native/ios/solo'/file;b=p.read_bytes();assert sha(b)==h;files[p.name]=b
n='CityTileArchive.swift';s=files[n].decode()
s=edit(s,'    var seekReadNS:UInt64 {heightSource?.verifiedReadNS ?? 0}',
'''    var seekReadNS:UInt64 {heightSource?.verifiedReadNS ?? 0}
    #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    var matchedHeightStoreInternalIDs:[Int]{heightSource?.residentIDs ?? []}
    #endif''')
s=edit(s,'''    fileprivate let tiles:[Int:CityTileSnapshot]
    var tileIDs:[Int]{tiles.keys.sorted()}''','''    fileprivate let tiles:[Int:CityTileSnapshot]
    #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    // Same physical lease/revision, one committed immutable value. The
    // pure residency carries verified raw source bytes, not a second owner.
    fileprivate let sourceCollision:CitySourceCollisionResidency?
    var collisionTileIDs:[Int]{sourceCollision?.tileIDs ?? []}
    var residentCollisionEncodedBytes:Int{sourceCollision?.encodedBytes ?? 0}
    func readOnlyCollisionTile(_ id:Int)throws->CityFullCollisionTile{
        _=try tile(id) // only an already admitted height owner
        guard let sourceCollision else{throw CityTileError.unavailableTile}
        return try sourceCollision.readOnlyTile(id)
    }
    func matchedNearbyStaticIDs(ownerID id:Int)throws->[Int]{
        let t=try tile(id)
        if let sourceCollision{return try sourceCollision.readOnlyTile(id).staticNearby}
        return t.staticNearby
    }
    #endif
    var tileIDs:[Int]{tiles.keys.sorted()}''')
s=edit(s,'''    func nearbyStaticIDs(x:Double,z:Double)throws->[Int] {let (t,_)=try local(x,z);return t.staticNearby}
    func wallCandidateIDs(x:Double,z:Double)throws->[Int]{let (t,p)=try local(x,z);return try t.staticWalls(p)}
    func streetCandidateIDs(x:Double,z:Double)throws->[Int]{let (t,p)=try local(x,z);return try t.streets(p)}''','''    func nearbyStaticIDs(x:Double,z:Double)throws->[Int] {
        let (t,_)=try local(x,z)
        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        if let sourceCollision{return try sourceCollision.readOnlyTile(t.id).staticNearby}
        #endif
        return t.staticNearby
    }
    func wallCandidateIDs(x:Double,z:Double)throws->[Int]{
        let (t,p)=try local(x,z)
        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        if let sourceCollision{
            let raw=try sourceCollision.readOnlyTile(t.id)
            let i=Int(floor((p.x+1080)/7.5))&15,j=Int(floor((p.z+1080)/7.5))&15
            guard let ids=raw.wallCandidates(column:i,row:j)else{throw CityTileError.invalidCoordinate}
            return ids
        }
        #endif
        return try t.staticWalls(p)
    }
    func streetCandidateIDs(x:Double,z:Double)throws->[Int]{
        let (t,p)=try local(x,z)
        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        if let sourceCollision{
            let raw=try sourceCollision.readOnlyTile(t.id)
            let i=Int(floor((p.x+1080)/20))-(t.id%18)*6,j=Int(floor((p.z+1080)/20))-(t.id/18)*6
            guard let ids=raw.streetCandidates(column:i,row:j)else{throw CityTileError.invalidCoordinate}
            return ids
        }
        #endif
        return try t.streets(p)
    }''')
s=edit(s,'''        fileprivate(set) var peakTransientHeightBytes=0
    }
    let capacity:Int
    private let archive:CityTileArchive''','''        fileprivate(set) var peakTransientHeightBytes=0
        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        fileprivate(set) var collisionDecoded=0,collisionReused=0,collisionRetired=0,peakTransientCollisionEncodedBytes=0
        #endif
    }
    let capacity:Int
    private let archive:CityTileArchive
    #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    private let collisionStore:CityFullCollisionStore?
    var collisionSeekReads:Int{collisionStore?.verifiedReads ?? 0}
    var collisionSeekBytes:Int{collisionStore?.verifiedEncodedBytes ?? 0}
    var collisionStoreInternalIDs:[Int]{collisionStore?.residentIDs ?? []}
    #endif''')
s=edit(s,'''        self.archive=archive;self.capacity=capacity
    }
    @discardableResult func begin()->CityTileLease''','''        self.archive=archive;self.capacity=capacity
        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        collisionStore=nil
        #endif
    }
    #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    /// Explicit qualification constructor, exact existing combined41 seal.
    /// A complete source pack never authorizes a new physical center. The
    /// store is private so no caller can populate its independent cache.
    init(archive:CityTileArchive,capacity:Int=2,collisionFileURL:URL,collisionManifestURL:URL)throws{
        guard (1...4).contains(capacity),archive.scope == .qualifiedAsterionCombinedX47 else{throw CityTileError.unsupportedSource}
        self.archive=archive;self.capacity=capacity
        collisionStore=try CityFullCollisionStore(fileURL:collisionFileURL,manifestURL:collisionManifestURL)
    }
    #endif
    @discardableResult func begin()->CityTileLease''')
s=edit(s,'''        // All validation/decodes succeeded. During an atomic transition the
        // cache itself can own old+new only (<=2*capacity height payloads).''','''        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        // All missing height snapshots are still only prepared locally.
        // Prepare the same exact collision set (old immutable overlap +
        // authenticated missing packs) under THIS physical lease/revision.
        // No new cache or query IO. Any throw leaves both prior windows
        // and committed metrics exactly unchanged; verified I/O counters
        // still describe real attempted reads, not resident publication.
        var collisionNext:(value:CitySourceCollisionResidency,delta:CitySourceCollisionResidency.Delta)?
        if let store=collisionStore{
            guard metrics.collisionDecoded<Int.max-4,metrics.collisionReused<Int.max-4,metrics.collisionRetired<Int.max-4 else{throw CityTileError.exhaustedRevision}
            let base:CitySourceCollisionResidency
            if let current{
                guard let existing=current.sourceCollision,existing.tileIDs==current.tileIDs else{throw CityTileError.invalidMembership}
                base=existing
            }else{base=try .empty(store:store,capacity:capacity)}
            let prepared=try base.replacing(ids,store:store)
            guard prepared.value.tileIDs==ids else{throw CityTileError.invalidMembership}
            for id in ids where old[id]==nil{
                guard let physical=next[id]else{throw CityTileError.invalidMembership}
                let raw=try prepared.value.readOnlyTile(id)
                guard physical.id==raw.id,physical.staticOwned==raw.staticOwned,physical.staticNearby==raw.staticNearby,
                      physical.wallRows==raw.wallRows,physical.streetOwned==raw.streetOwned,physical.contactBins==raw.contactBins,
                      physical.floorRamps==raw.ramps.map(\\.id),physical.pool?.index==raw.pool?.index,
                      physical.pool?.x==raw.pool?.x,physical.pool?.y==raw.pool?.y,physical.pool?.z==raw.pool?.z,physical.pool?.r==raw.pool?.r
                else{throw CityTileError.invalidMembership}
                // Validate supported narrow records ONCE when this owner
                // enters. The actual solver still uses its existing sealed
                // geometry authority. Source read candidates do not waive
                // unsupported wall/street/ramp response restrictions.
                let projection=CityCollisionSourceProjection(source:raw)
                for serial in raw.staticNearby{
                    guard let prior=archive.staticCollider(serial),projection.staticGeometry(serial)==prior else{throw CityTileError.invalidMembership}
                }
                for record in raw.streetRecords{
                    guard let prior=archive.streetCollider(record.id),projection.streetGeometry(record.id)==prior else{throw CityTileError.invalidMembership}
                }
            }
            collisionNext=prepared
        }
        #endif
        // All validation/decodes succeeded. During an atomic transition the
        // cache itself can own old+new only (<=2*capacity height payloads).''')
s=edit(s,'''        let now=CityTileWindow(lease:candidate,revision:revision+1,tiles:next)
        current=now''','''        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        if let d=collisionNext?.delta{
            metrics.collisionDecoded+=d.decoded;metrics.collisionReused+=d.reused;metrics.collisionRetired+=d.retired
            metrics.peakTransientCollisionEncodedBytes=max(metrics.peakTransientCollisionEncodedBytes,d.peakTransientEncodedBytes)
        }
        let now=CityTileWindow(lease:candidate,revision:revision+1,tiles:next,sourceCollision:collisionNext?.value)
        #else
        let now=CityTileWindow(lease:candidate,revision:revision+1,tiles:next)
        #endif
        current=now''')
s=edit(s,'''        metrics.retired=overflow ? Int.max:total
        lease=nil;current=nil''','''        metrics.retired=overflow ? Int.max:total
        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        let (collisionTotal,collisionOverflow)=metrics.collisionRetired.addingReportingOverflow(current?.sourceCollision?.tileIDs.count ?? 0)
        metrics.collisionRetired=collisionOverflow ? Int.max:collisionTotal
        #endif
        lease=nil;current=nil''')
files[n]=s.encode()
n='CityContact.swift';s=files[n].decode()
s=edit(s,'''        self.archive=archive;cache=try CityTileCache(archive:archive,capacity:capacity)
    }
    @discardableResult func begin()->CityTileLease''','''        self.archive=archive;cache=try CityTileCache(archive:archive,capacity:capacity)
    }
    #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    /// Explicit qualification only; actual ContactOwner/CityTileCache and
    /// actual CityTileLease. No separate source-collision Stage or lease.
    init(archive:CityTileArchive,capacity:Int=2,scope:CityContactScope = .stockStreet,collisionFileURL:URL,collisionManifestURL:URL)throws{
        guard scope == .stockStreet else{throw CityContactError.unsupportedScope}
        self.archive=archive;cache=try CityTileCache(archive:archive,capacity:capacity,collisionFileURL:collisionFileURL,collisionManifestURL:collisionManifestURL)
    }
    var matchedCollisionMetrics:CityTileCache.Metrics{cache.metrics}
    var collisionSeekReads:Int{cache.collisionSeekReads}
    var collisionSeekBytes:Int{cache.collisionSeekBytes}
    var collisionStoreInternalIDs:[Int]{cache.collisionStoreInternalIDs}
    #endif
    @discardableResult func begin()->CityTileLease''')
s=edit(s,'        for serial in tile.staticNearby{',
'''        #if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
        let nearby=try window.matchedNearbyStaticIDs(ownerID:id)
        #else
        let nearby=tile.staticNearby
        #endif
        for serial in nearby{''')
files[n]=s.encode()
out.mkdir();[(out/n).write_bytes(b)for n,b in files.items()]
print('CITY_MATCHED_COLLISION_CANDIDATE',len(files),sha((json.dumps({n:sha(b)for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()),'explicitOld41Only=true sourceStorePrivate=true actualWindowLease=true productDefaultOff=true')
