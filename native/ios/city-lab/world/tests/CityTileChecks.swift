import Foundation

@main @MainActor
enum CityTileChecks {
    struct Failure:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
    struct Oracle:Decodable {
        struct Lattice:Decodable {let id:Int,words:[UInt32]}
        struct Probe:Decodable {
            struct Gradient:Decodable {let gx,gz:Double}
            let x,z:Double,id:Int,height,street:Double
            let gradient:Gradient?
            let nearby,walls,contacts:[Int]
        }
        let pin,tree,fixtureSHA256:String,bytes:Int
        struct Road:Decodable{let tile:Int,key:String,x0,z0,x1,z1:Double,words:[UInt32]}
        let probes:[Probe],lattice:[Lattice],roadCentrelines:[Road]
    }
    nonisolated static func require(_ yes:Bool,_ why:@autoclosure ()->String)throws {
        if !yes{throw Failure(why())}
    }
    static func expect(_ error:CityTileError,_ why:String,_ run:()throws->Void)throws {
        do{try run();throw Failure("accepted "+why)}
        catch let e as CityTileError{try require(e==error,"wrong rejection \(why): \(e) expected \(error)")}
    }
    static func source(_ archive:CityTileArchive,_ oracle:Oracle)throws {
        try require(oracle.pin==CityTileGrid.sourceRevision && oracle.tree==CityTileGrid.sourceTree &&
                    oracle.bytes==archive.inputBytes && archive.tileIDs==[170,171,188,189],"exact source identity")
        let cache=try CityTileCache(archive:archive,capacity:4),lease=cache.begin()
        guard let window=try cache.admit(archive.tileIDs,lease:lease)else{throw Failure("load all actual tiles")}
        try require(cache.accepts(window) && archive.archiveHeightBytes==26896 && window.residentHeightBytes==26896,"bounded terrain storage")
        var words=0,wallCells=0,streetOwned=0,staticOwned=0,sharedStreet=[Int:Set<Int>]()
        for t in oracle.lattice {
            let tile=try window.tile(t.id)
            try require(tile.heightCount==1681 && t.words.count==1681,"complete height lattice")
            for j in 0..<41{for i in 0..<41 {
                try require(try tile.heightWord(i:i,j:j)==t.words[j*41+i],"actual Float32 lattice word \(t.id)/\(i)/\(j)")
                words+=1
            }}
            wallCells+=tile.wallRows.reduce(0){$0+$1.nonzeroBitCount}
            streetOwned+=tile.streetOwned.count;staticOwned+=tile.staticOwned.count
            for row in tile.contactBins{for id in row{sharedStreet[id,default:[]].insert(t.id)}}
        }
        try require(words==6724 && staticOwned==38 && streetOwned==157 && wallCells==296 &&
                    sharedStreet[7961]==Set([171,189]),"real ownership/shared seam evidence")
        var sharedRoads=[String:CityRoadCentreline]()
        for r in oracle.roadCentrelines{
            let tile=try window.tile(r.tile)
            guard let native=tile.roadCentrelines().first(where:{$0.key==r.key})else{throw Failure("missing actual road edge")}
            try require(native.x0==r.x0 && native.z0==r.z0 && native.x1==r.x1 && native.z1==r.z1 &&
                        native.heightWords==r.words,"actual zero-distance centreline geometry")
            if let prior=sharedRoads[r.key]{try require(prior==native,"centreline identity/height seam")}
            sharedRoads[r.key]=native
        }
        try require(oracle.roadCentrelines.count==16 && sharedRoads.count==12,"real four shared road seams")
        let poolA=try window.tile(170).pool,poolB=try window.tile(171).pool
        try require(poolA==CityPoolFeature(index:0,x:-52,y:0,z:76,r:12) &&
                    poolB==CityPoolFeature(index:1,x:46,y:0,z:75,r:11),"actual special floor contexts")
        for serial in [1330,1331,1336,1337] {
            guard let rail=archive.staticCollider(serial)else{throw Failure("missing real mouth collider")}
            try require(rail.requiresMouthSolver && rail.rail?.gate.id=="ridge14","no flattened mouth rail")
        }
        for id in [7964,7965] {
            guard let o=archive.streetCollider(id)else{throw Failure("missing external broad-phase prop")}
            let owner=try CityTileGrid.owner(o.x,o.z)
            try require(owner==172,"external collision candidate must not be re-owned")
        }
        var maxHeight=0.0,maxStreet=0.0,maxGradient=0.0,gradients=0,empty=0,active=0
        for p in oracle.probes {
            let id=try CityTileGrid.owner(p.x,p.z)
            try require(id==p.id,"source owner/seam \(p.x),\(p.z)")
            let h=try window.baseHeight(x:p.x,z:p.z)
            let d=try window.streetDistance(x:p.x,z:p.z)
            maxHeight=max(maxHeight,abs(h-p.height));maxStreet=max(maxStreet,abs(d-p.street))
            try require(abs(h-p.height)<=1e-12  &&  abs(d-p.street)<=1e-12,"source terrain or road distance at \(p.x),\(p.z)")
            let nearby=try window.nearbyStaticIDs(x:p.x,z:p.z),walls=try window.wallCandidateIDs(x:p.x,z:p.z),
                contacts=try window.streetCandidateIDs(x:p.x,z:p.z)
            try require(nearby==p.nearby && walls==p.walls && contacts==p.contacts,"ordered source collision membership at \(p.x),\(p.z)")
            if walls.isEmpty{empty+=1}else{active+=1}
            if let g=p.gradient{
                let got=try window.baseGradient(x:p.x,z:p.z)
                maxGradient=max(maxGradient,max(abs(got.gx-g.gx),abs(got.gz-g.gz)))
                try require(abs(got.gx-g.gx)<=1e-12 && abs(got.gz-g.gz)<=1e-12,"source gradient at \(p.x),\(p.z)")
                gradients+=1
            } else {
                try expect(.unavailableTile,"unavailable gradient outside actual district"){_=try window.baseGradient(x:p.x,z:p.z)}
            }
        }
        try require(oracle.probes.count==5332 && gradients==5227 && empty==3966 && active==1366,"actual source coverage")
        let spawn=archive.spawn
        let spawnHeight=try window.baseHeight(x:spawn.x,z:spawn.z)
        try require(spawn.id=="orbital" && spawn.x==0 && spawn.z==127 && spawn.heading==0 && spawnHeight==0,
                    "actual default City spawn")
        print("CITY_SOURCE_PARITY_PASS words=\(words) probes=\(oracle.probes.count) gradients=\(gradients) emptyWall=\(empty) nonemptyWall=\(active) wallCells=\(wallCells) sharedRoadCentrelines=12 maxHeight=\(maxHeight) maxStreet=\(maxStreet) maxGradient=\(maxGradient)")
    }
    static func cacheChecks(_ archive:CityTileArchive)throws {
        try expect(.invalidWindow,"capacity >4"){_=try CityTileCache(archive:archive,capacity:5)}
        let cache=try CityTileCache(archive:archive,capacity:2),first=cache.begin()
        guard let a=try cache.admit([188,189],lease:first)else{throw Failure("first owner")}
        let point=(x:0.0,z:127.0),prior=try a.baseHeight(x:point.x,z:point.z)
        let savedStreet=try a.streetCandidateIDs(x:point.x,z:point.z)
        let savedStatic=try a.nearbyStaticIDs(x:point.x,z:point.z)
        let savedDistance=try a.streetDistance(x:point.x,z:point.z)
        try require(cache.residentTiles==2 && cache.metrics.decoded==2 && cache.accepts(a),"initial decode/accounting")
        try expect(.unavailableTile,"missing north gradient seam"){_=try a.baseGradient(x:0,z:120)}
        for bad in [[],[189,189],[170,171,189],[172],[Int.max]] {
            try expect(.invalidWindow,"invalid requested set \(bad)"){_=try cache.admit(bad,lease:first)}
            try require(cache.accepts(a) && cache.metrics.decoded==2 && cache.residentHeightBytes==13448,"failed admission changed committed window")
        }
        guard let same=try cache.admit([189,188],lease:first)else{throw Failure("same set")}
        try require(same.revision==a.revision && cache.metrics.decoded==2,"idempotent canonical order")
        guard let b=try cache.admit([171,189],lease:first)else{throw Failure("second window")}
        try require(!cache.accepts(a) && cache.accepts(b) && b.revision==a.revision+1 && cache.metrics.reused==1 &&
                    cache.metrics.decoded==3 && cache.metrics.retired==1 && cache.metrics.peakTransientHeightBytes==20172,"single tile reuse/retire")
        let gradient=try b.baseGradient(x:6,z:120)
        try require(gradient.gx.isFinite && gradient.gz.isFinite,"two actual tiles resolve seam difference")
        try require(try a.baseHeight(x:point.x,z:point.z)==prior,"captured snapshot mutated after eviction")
        try expect(.unavailableTile,"evicted tile cannot be sampled"){_=try b.baseHeight(x:-60,z:180)}
        try expect(.invalidCoordinate,"NaN coordinate"){_=try b.baseHeight(x:.nan,z:0)}
        try expect(.invalidCoordinate,"domain overflow"){_=try b.baseHeight(x:10_000_001,z:0)}
        // Cross and re-cross the real shared north/south road seam without
        // changing world identity; unload/re-enter the saved spatial sample.
        let north=try CityTileGrid.owner(6,119.5),south=try CityTileGrid.owner(6,120.5)
        let hn=try b.baseHeight(x:6,z:119.5),hs=try b.baseHeight(x:6,z:120.5)
        let again=try b.baseHeight(x:6,z:119.5)
        try require(north==171 && south==189 && hn.isFinite && hs.isFinite && again==hn,"authentic seam crossing/re-cross")
        guard let reentered=try cache.admit([188,189],lease:first)else{throw Failure("re-enter previous tile")}
        let restoredHeight=try reentered.baseHeight(x:point.x,z:point.z)
        let restoredStreet=try reentered.streetCandidateIDs(x:point.x,z:point.z)
        let restoredStatic=try reentered.nearbyStaticIDs(x:point.x,z:point.z)
        let restoredDistance=try reentered.streetDistance(x:point.x,z:point.z)
        try require(restoredHeight==prior && restoredStreet==savedStreet && restoredStatic==savedStatic &&
                    restoredDistance==savedDistance && cache.accepts(reentered) && !cache.accepts(b),
                    "unload/re-enter altered saved world pose membership")
        let fresh=cache.begin()
        let stale=try cache.admit([Int.max],lease:first)
        try require(stale==nil && !cache.retire(first) && cache.residentTiles==0 && !cache.accepts(reentered),"stale work mutated fresh owner")
        guard let c=try cache.admit([170,171],lease:fresh)else{throw Failure("fresh owner")}
        try require(cache.accepts(c) && c.revision==1 && cache.metrics.decoded==2 && cache.retire(fresh) && cache.residentTiles==0 &&
                    !cache.accepts(c) && cache.window(for:fresh)==nil,"retire clears current owner")
        print("CITY_CACHE_OWNER_PASS capacity=2 residentTerrainBytes=13448 transientOneTransferBytes=20172 maxBoundBytes=26896 staleAndAtomic=true reenterPoseAndIDsExact=true")
    }
    static func mutations(_ data:Data)throws {
        typealias J=[String:Any]
        let original=try JSONSerialization.jsonObject(with:data) as! J
        func change(_ reason:String,_ error:CityTileError,_ mutate:(inout J)->Void)throws{
            var json=original;mutate(&json)
            let bytes=try JSONSerialization.data(withJSONObject:json)
            // Mutation is still a valid JSON container; semantic admission
            // must reject, not merely a parser error.
            try expect(error,reason){_=try CityTileArchive(data:bytes)}
        }
        func tile(_ json:inout J,_ mutate:(inout J)->Void){
            var rows=json["tiles"] as! [J];mutate(&rows[0]);json["tiles"]=rows
        }
        try change("wrong pinned tree",.unsupportedSource){$0["sourceTree"]="wrong"}
        try change("wrong tile ID",.invalidIdentity){tile(&$0){$0["id"]=171}}
        try change("duplicate static serial",.invalidIdentity){
            var s=$0["staticRecords"] as! [J];s[1]["serial"]=s[0]["serial"];$0["staticRecords"]=s
        }
        try change("wrong extent",.invalidGeometry){
            var s=$0["staticRecords"] as! [J];s[0]["w"] = -1;$0["staticRecords"]=s
        }
        try change("wrong origin",.invalidGeometry){tile(&$0){$0["x"] = -119}}
        try change("truncated base64",.invalidGeometry){tile(&$0){$0["heights"]="AAAA"}}
        try change("nonfinite terrain",.invalidGeometry){tile(&$0){t in
            var raw=Data(base64Encoded:t["heights"] as! String)!;raw.replaceSubrange(0..<4,with:[0,0,192,127]);t["heights"]=raw.base64EncodedString()
        }}
        try change("finite one-bit broken seam",.invalidSeam){tile(&$0){t in
            var raw=Data(base64Encoded:t["heights"] as! String)!
            let k=(20*41+40)*4;raw[k] ^= 1;t["heights"]=raw.base64EncodedString()
        }}
        try change("missing owned collider",.invalidMembership){tile(&$0){t in
            var xs=t["staticOwned"] as! [Int];xs.removeLast();t["staticOwned"]=xs
        }}
        try change("zeroed nonempty wall cell",.invalidMembership){tile(&$0){t in
            var xs=t["wallRows"] as! [Int];xs[0]=0;t["wallRows"]=xs
        }}
        try change("duplicate ordered contact ID",.invalidMembership){tile(&$0){t in
            var xs=t["contactBins"] as! [[Int]];let i=xs.firstIndex{!$0.isEmpty}!;xs[i].append(xs[i][0]);t["contactBins"]=xs
        }}
        try change("missing actual pool",.invalidGeometry){tile(&$0){$0.removeValue(forKey:"pool")}}
        try expect(.invalidPayload,"too large payload"){_=try CityTileArchive(data:Data(repeating:32,count:CityTileArchive.maxPayloadBytes+1))}
        let url=FileManager.default.temporaryDirectory.appendingPathComponent("city-bounded-test-"+UUID().uuidString)
        defer{try? FileManager.default.removeItem(at:url)}
        try Data(repeating:32,count:CityTileArchive.maxPayloadBytes+1).write(to:url)
        try expect(.invalidPayload,"bounded disk read"){_=try CityTileArchive.load(from:url)}
        print("CITY_ADMISSION_NEGATIVES_PASS malformed=14 seamWord=true membershipAndWallMask=true boundedFile=true")
    }
    static func profile(_ archive:CityTileArchive)throws {
        // Same requested immutable tiles and same physical sample, with and
        // without resident reuse. CPU host wall time only; no iPhone/GPU claim.
        let route=[[188,189],[171,189],[170,171],[170,188]]
        func run(reuse:Bool)throws->(Double,Int,Double,Int) {
            let cache=try CityTileCache(archive:archive,capacity:2)
            var lease=cache.begin(),decoded=0,checksum=0.0,peak=0
            let t=DispatchTime.now().uptimeNanoseconds
            for _ in 0..<200{for ids in route {
                if !reuse{lease=cache.begin()}
                guard let window=try cache.admit(ids,lease:lease)else{throw Failure("profile owner")}
                let (x,z)=CityTileGrid.origin(ids[0])
                checksum += try window.baseHeight(x:x+60,z:z+60)
                if !reuse{decoded+=cache.metrics.decoded}
                peak=max(peak,cache.metrics.peakTransientHeightBytes)
            }}
            return (Double(DispatchTime.now().uptimeNanoseconds-t)/1e6,reuse ? cache.metrics.decoded:decoded,checksum,peak)
        }
        var warm=[Double](),cold=[Double](),last:(Int,Int,Int,Int)=(0,0,0,0)
        _=try run(reuse:true);_=try run(reuse:false)
        for i in 0..<20 {
            let a,b:(Double,Int,Double,Int)
            if i%2==0{a=try run(reuse:true);b=try run(reuse:false)}
            else{b=try run(reuse:false);a=try run(reuse:true)}
            try require(a.2==b.2 && a.1==801 && b.1==1600,"equal physical sampled results and exact decode count")
            warm.append(a.0);cold.append(b.0);last=(a.1,b.1,a.3,b.3)
        }
        func quantiles(_ xs:[Double])->(Double,Double){let s=xs.sorted();return ((s[9]+s[10])/2,s[18])}
        let a=quantiles(warm),b=quantiles(cold)
        print("CITY_CACHE_CPU_PROFILE samples=20 windows=800 reusedDecodes=\(last.0) coldDecodes=\(last.1) reusedP50ms=\(a.0) reusedP95ms=\(a.1) coldP50ms=\(b.0) coldP95ms=\(b.1) reusedPeakHeightBytes=\(last.2) coldPeakHeightBytes=\(last.3); host only, not device FPS")
    }
    static func main()throws {
        let args=CommandLine.arguments,fixture=URL(fileURLWithPath:args[1])
        let data=try Data(contentsOf:fixture),oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[2])))
        let archive=try CityTileArchive.load(from:fixture)
        try source(archive,oracle);try cacheChecks(archive);try mutations(data);try profile(archive)
    }
}
