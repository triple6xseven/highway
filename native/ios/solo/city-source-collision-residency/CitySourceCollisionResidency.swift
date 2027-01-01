import Foundation

/// Authenticated immutable collision bytes retained by exactly one owner.
/// Full map data is READ-ONLY, not the set of drivable centers. Do not pass
/// these values into a floor/response solver or mint a CityTileLease.
/// For eventual physical integration, the existing CityTileCache can call
/// replacing() privately while preparing its height+collision replacement,
/// then commit both in its own existing lease transaction. Never install a
/// second CityFullCollisionStore cache, or publish this read receipt as a
/// drive permit. No product integration or common graph mutation here.
@MainActor struct CitySourceCollisionResidency {
    enum Failure:Error,Equatable {case invalidWindow,foreignStore,duplicateCache,missingOwner,staleReceipt,invalidCoordinate,missingCandidate,exhaustedRevision}
    struct Delta:Equatable {
        let decoded,reused,retired,peakTransientEncodedBytes:Int
    }
    private let sourceStore:CityFullCollisionStore
    private let tiles:[Int:CityFullCollisionTile]
    let capacity:Int
    var tileIDs:[Int]{tiles.keys.sorted()}
    var encodedBytes:Int{tiles.values.reduce(0){$0+$1.encodedBytes}}
    private init(sourceStore:CityFullCollisionStore,capacity:Int,tiles:[Int:CityFullCollisionTile]){
        self.sourceStore=sourceStore;self.capacity=capacity;self.tiles=tiles
    }
    static func empty(store:CityFullCollisionStore,capacity:Int)throws->Self{
        guard (1...CityFullCollisionStore.maxWindow).contains(capacity) else{throw Failure.invalidWindow}
        guard store.residentIDs.isEmpty else{throw Failure.duplicateCache}
        return .init(sourceStore:store,capacity:capacity,tiles:[:])
    }
    /// Value-only preparation. No resident state is changed until the owner
    /// chooses the returned value. Verified I/O counts on the store describe
    /// actual reads, not committed residency. Throwing means no publication.
    func replacing(_ requested:[Int],store:CityFullCollisionStore)throws->(value:Self,delta:Delta){
        guard sourceStore===store else{throw Failure.foreignStore}
        guard store.residentIDs.isEmpty else{throw Failure.duplicateCache}
        guard !requested.isEmpty,requested.count<=capacity,Set(requested).count==requested.count,
              requested.allSatisfy({(0..<CityFullCollisionStore.tileCount).contains($0)}) else{throw Failure.invalidWindow}
        let ids=requested.sorted()
        if ids==tileIDs{return(self,.init(decoded:0,reused:0,retired:0,peakTransientEncodedBytes:encodedBytes))}
        var next:[Int:CityFullCollisionTile]=[:],missingBytes=0,decoded=0,reused=0
        next.reserveCapacity(ids.count)
        for id in ids{
            if let t=tiles[id]{next[id]=t;reused+=1}
            else{
                let t=try store.verifiedTile(id)
                guard t.id==id,t.x==id%18*120-1080,t.z==id/18*120-1080 else{throw Failure.missingOwner}
                next[id]=t;decoded+=1;missingBytes+=t.encodedBytes
            }
        }
        let retired=tiles.keys.filter{next[$0]==nil}.count
        return(.init(sourceStore:sourceStore,capacity:capacity,tiles:next),
               .init(decoded:decoded,reused:reused,retired:retired,peakTransientEncodedBytes:encodedBytes+missingBytes))
    }
    fileprivate func tile(_ id:Int)throws->CityFullCollisionTile{
        guard let t=tiles[id]else{throw Failure.missingOwner};return t
    }
}

/// Separate process-local read capability. It deliberately has no physical
/// lease or any API to authorize a center; it can inspect unsupported owners.
@MainActor final class CitySourceCollisionReadOwner {
    typealias Failure=CitySourceCollisionResidency.Failure
    struct Lease:Equatable{fileprivate let token:UUID}
    struct Window:Equatable{
        fileprivate let owner:UUID,lease:Lease
        let revision:UInt64,tileIDs:[Int]
        let encodedBytes:Int
    }
    struct Candidates:Equatable {
        fileprivate let window:Window
        let centerOwner,wallOwner,streetOwner:Int
        /// Exact original ordered candidate IDs; no distance sort,
        /// dedup/reordering, visible-only pruning or shape projection.
        let nearbyStatic,wall,street:[Int]
    }
    enum StaticLane{case floorOrOccupancy,wall}
    struct Metrics:Equatable{
        fileprivate(set) var commits=0,decoded=0,reused=0,retired=0,peakTransientEncodedBytes=0
    }
    private let store:CityFullCollisionStore,identity=UUID(),capacity:Int
    private var residents:CitySourceCollisionResidency,lease:Lease?,current:Window?
    private(set) var metrics=Metrics()
    private var readsAtBegin=0,bytesAtBegin=0
    var verifiedReadCount:Int{store.verifiedReads-readsAtBegin}
    var verifiedReadBytes:Int{store.verifiedEncodedBytes-bytesAtBegin}
    var storeInternalResidentIDs:[Int]{store.residentIDs}
    var residentIDs:[Int]{residents.tileIDs}
    var residentEncodedBytes:Int{residents.encodedBytes}
    init(fileURL:URL,manifestURL:URL,capacity:Int=4)throws{
        let store=try CityFullCollisionStore(fileURL:fileURL,manifestURL:manifestURL)
        self.residents=try .empty(store:store,capacity:capacity);self.capacity=capacity;self.store=store
    }
    @discardableResult func begin()throws->Lease{
        let empty=try CitySourceCollisionResidency.empty(store:store,capacity:capacity),l=Lease(token:UUID())
        residents=empty;lease=l;current=nil;metrics=Metrics();readsAtBegin=store.verifiedReads;bytesAtBegin=store.verifiedEncodedBytes
        return l
    }
    func accepts(_ window:Window)->Bool{window.owner==identity&&lease==window.lease&&current==window}
    func window(for request:Lease)->Window?{lease==request ? current:nil}
    @discardableResult func install(_ ids:[Int],lease request:Lease)throws->Window?{
        // Exactly like actual CityTileCache, stale request returns before
        // inspecting IDs, seeking bytes, mutating metrics or residency.
        guard request==lease else{return nil}
        let previous=current?.revision ?? 0
        guard previous<UInt64.max,metrics.commits<Int.max,metrics.decoded<Int.max-4,metrics.reused<Int.max-4,metrics.retired<Int.max-4 else{throw Failure.exhaustedRevision}
        let prepared=try residents.replacing(ids,store:store)
        if let current,current.tileIDs==prepared.value.tileIDs{return current}
        let d=prepared.delta
        let next=Window(owner:identity,lease:request,revision:previous+1,tileIDs:prepared.value.tileIDs,encodedBytes:prepared.value.encodedBytes)
        // No throw after the private, fully authenticated replacement.
        residents=prepared.value;current=next;metrics.commits+=1;metrics.decoded+=d.decoded;metrics.reused+=d.reused;metrics.retired+=d.retired
        metrics.peakTransientEncodedBytes=max(metrics.peakTransientEncodedBytes,d.peakTransientEncodedBytes)
        return next
    }
    @discardableResult func retire(_ request:Lease)throws->Bool{
        guard lease==request else{return false}
        let empty=try CitySourceCollisionResidency.empty(store:store,capacity:capacity)
        residents=empty;lease=nil;current=nil;return true
    }
    /// Original full raw metadata, not a narrow projected collider or a
    /// physical contact. Returning immutable values grants no live authority.
    func inspect(_ id:Int,window:Window)throws->CityFullCollisionTile{
        guard accepts(window)else{throw Failure.staleReceipt};return try residents.tile(id)
    }
    func candidates(x:Double,z:Double,window:Window)throws->Candidates{
        guard accepts(window)else{throw Failure.staleReceipt}
        let p:(x:Double,z:Double,id:Int)
        do{p=try CityTileGrid.canonical(x,z)}catch{throw Failure.invalidCoordinate}
        // Actual JS wall cell and street global bin determine their own
        // addresses. Valid source probes agree with center owner, but do
        // not infer one from the other or permit rounding into next row.
        let wi=Int(floor((p.x+1080)/7.5)),wj=Int(floor((p.z+1080)/7.5))
        let si=Int(floor((p.x+1080)/20)),sj=Int(floor((p.z+1080)/20))
        guard (0..<288).contains(wi),(0..<288).contains(wj),(0..<108).contains(si),(0..<108).contains(sj)else{throw Failure.invalidCoordinate}
        let wallOwner=(wi>>4)+(wj>>4)*18,streetOwner=si/6+(sj/6)*18
        // Every actual addressed owner must be present. No automatic I/O
        // on a query and no dropping a missing candidate or neighboring tile.
        let center=try residents.tile(p.id),wallTile=try residents.tile(wallOwner),streetTile=try residents.tile(streetOwner)
        guard let walls=wallTile.wallCandidates(column:wi&15,row:wj&15),
              let street=streetTile.streetCandidates(column:si%6,row:sj%6)else{throw Failure.invalidCoordinate}
        return .init(window:window,centerOwner:p.id,wallOwner:wallOwner,streetOwner:streetOwner,nearbyStatic:center.staticNearby,wall:walls,street:street)
    }
    /// Candidate-specific exact record read. A raw owned record isn't a
    /// member of a particular wall mask or street bin by implication.
    func staticRecord(_ id:Int,for query:Candidates,lane:StaticLane)throws->CityFullStaticRecord{
        guard accepts(query.window)else{throw Failure.staleReceipt}
        let owner:Int,ids:[Int]
        switch lane{case .floorOrOccupancy:owner=query.centerOwner;ids=query.nearbyStatic;case .wall:owner=query.wallOwner;ids=query.wall}
        guard ids.contains(id)else{throw Failure.missingCandidate}
        let raw=try residents.tile(owner)
        guard let r=raw.staticRecords.first(where:{$0.serial==id})else{throw Failure.missingCandidate};return r
    }
    func streetRecord(_ id:Int,for query:Candidates)throws->CityFullStreetRecord{
        guard accepts(query.window)else{throw Failure.staleReceipt}
        guard query.street.contains(id)else{throw Failure.missingCandidate}
        let raw=try residents.tile(query.streetOwner)
        guard let r=raw.streetRecords.first(where:{$0.id==id})else{throw Failure.missingCandidate};return r
    }
}
