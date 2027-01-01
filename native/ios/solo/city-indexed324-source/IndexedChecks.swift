import Foundation

@main @MainActor enum IndexedChecks {
    enum Failure:Error {case check(String)}
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.check(label)};return x}
    static func reject(_ label:String,_ read:()throws->Void)throws {
        do{try read()}catch{if error is Failure{throw error};return}
        throw Failure.check("expected rejection "+label)
    }
    static func url(_ root:URL,_ leaf:String)->URL{root.appendingPathComponent(leaf)}
    static let mask=CityExpandedScopeSeal.observed134.ids
    struct SourceWire:Decodable {
        struct Tile:Decodable {
            let id,x,z,region,seed:Int
            let staticOwned,staticNearby:[Int],wallRows:[UInt16],streetOwned:[Int],contactBins:[[Int]]
            let pool:CityFullCollisionPool?,floorRamps:[Int]
        }
        let sourceRevision,sourceTree:String
        let tiles:[Tile],staticRecords:[CityFullStaticRecord],streetRecords:[CityFullStreetRecord],ramps:[CityFullCollisionRamp]
    }
    static func main()throws {
        let path=CommandLine.arguments,root=URL(fileURLWithPath:path[1]),assets=URL(fileURLWithPath:path[2]),source=URL(fileURLWithPath:path[3]),scratch=URL(fileURLWithPath:path[4])
        let p=url(root,"CityHeliosPhysicalAssetsX44"),h=url(root,"CityFullHeightStoreV1"),c=url(root,"CityFullCollisionStoreV1")
        let idxURL=url(assets,"physical-index.bin"),catURL=url(assets,"guarded134-catalog.json")
        let index=try CityIndexedPhysicalDirectory.load(idxURL)
        try require(index.sourceIDs==Array(0..<324)&&index.guardedIDs==mask&&mask.count==134,"directory source vs guard identities")
        try malformed(indexURL:idxURL,catalogURL:catURL,scratch:scratch)
        try allSourceReads(index,height:h,collision:c,source:source)
        let receipt=try CityMatchedCollisionAssetReceipt.load(physicalRoot:p)
        let coldStart=DispatchTime.now().uptimeNanoseconds
        let oldBytes=try Data(contentsOf:url(p,"terrain-observed-134.json"))
        let old=try CityTileArchive(data:oldBytes,scope:.qualifiedAsterionObservedSouthX50,heightRoot:h,matchedCollision:receipt)
        let oldNS=DispatchTime.now().uptimeNanoseconds-coldStart
        let indexedStart=DispatchTime.now().uptimeNanoseconds
        let new=try CityTileArchive(indexURL:idxURL,catalogURL:catURL,scope:.qualifiedAsterionObservedSouthX50,heightRoot:h,matchedCollision:receipt)
        let newNS=DispatchTime.now().uptimeNanoseconds-indexedStart
        try require(old.seekReads==134 && new.seekReads==0 && old.inputBytes==2_511_593 && new.inputBytes==1_234_757 && old.tileIDs==new.tileIDs && old.scope==new.scope&&old.spawn==new.spawn&&old.staticCount==new.staticCount&&old.streetCount==new.streetCount,"cold/no duplicate decoded metadata")
        print("INDEXED324_COLD_PASS baselineBytes=\(old.inputBytes) indexedBytes=\(new.inputBytes) baselineColdHeightReads=\(old.seekReads) indexedColdHeightReads=\(new.seekReads) baselineHostNS=\(oldNS) indexedHostNS=\(newNS) physicalScopesEqual=true")
        for id in 0..<1369 {try require(old.staticCollider(id)==new.staticCollider(id),"all guarded static map exact including nil")}
        for id in 0..<11310 {try require(old.streetCollider(id)==new.streetCollider(id),"all guarded street map exact including nil")}
        try pairedCache(old,new)
        try sameContact(old,new)
        try atomicCorruption(root:root,assets:assets,index:index,scratch:scratch)
        do{_=try CityTileArchive(indexURL:idxURL,catalogURL:catURL,scope:.qualifiedAsterionObserved91X49,heightRoot:h,matchedCollision:receipt);throw Failure.check("wrong scope accepted")}
        catch CityTileError.unsupportedSource{}
        print("INDEXED324_SOURCE_CACHE_ALL_PASS sourceOwners=324 guardOwners=134 sourceOnly=190 old134Exact=true noNewDriveGrant=true noRenderer=true physicalDevice=false")
    }
    /// Read all source owners only through existing read-only twin stores.
    /// Full original source DTO comparisons include every named extra flag,
    /// weighted street record, ramp, pool and ordered candidate.
    static func allSourceReads(_ index:CityIndexedPhysicalDirectory,height:URL,collision:URL,source:URL)throws {
        let hd=try CityFullHeightStore(fileURL:url(height,"height.bin"),manifestURL:url(height,"height.json"))
        let cd=try CityFullCollisionStore(fileURL:url(collision,"collision.bin"),manifestURL:url(collision,"collision.json"))
        try require(index.matches(hd)&&index.matches(cd)&&hd.verifiedReads==0&&cd.verifiedReads==0,"match all indexed entries to authenticated stores without payload IO")
        let s=try Data(contentsOf:source)
        try require(CityArchiveDigest.hex(s)==CityFullCollisionStore.sourceSHA,"pinned source")
        let w=try JSONDecoder().decode(SourceWire.self,from:s)
        let rawHeight=try Data(contentsOf:url(height,"height.bin")),rawCollision=try Data(contentsOf:url(collision,"collision.bin"))
        try require(w.tiles.count==324&&w.staticRecords.count==1369&&w.streetRecords.count==11310&&w.ramps.count==7,"source dimensions")
        var hw=0,wall=0,bins=0,statics=0,streets=0
        for id in 0..<324 {
            let row=try index.entry(id),t=try cd.verifiedTile(id),h=try hd.verifiedTile(id),q=w.tiles[id]
            try require(h==rawHeight.subdata(in:row.heightOffset..<(row.heightOffset+row.heightBytes)) && CityFullHeightDigest.hex(rawCollision.subdata(in:row.collisionOffset..<(row.collisionOffset+row.collisionBytes)))==row.collisionSHA,"byte-exact indexed source payload (id)")
            try require(t.id==q.id&&t.x==q.x&&t.z==q.z&&t.region==q.region&&t.seed==q.seed&&row.region==q.region&&row.seed==q.seed&&t.encodedBytes==row.collisionBytes&&t.staticOwned==q.staticOwned&&t.staticNearby==q.staticNearby&&t.wallRows==q.wallRows&&t.streetOwned==q.streetOwned&&t.contactBins==q.contactBins&&t.pool==q.pool&&t.ramps.map(\.id)==q.floorRamps,"decoded source metadata (id)")
            try require(t.staticRecords==q.staticNearby.map{w.staticRecords[$0]},"decoded actual original static records")
            let ids=Set(q.streetOwned).union(q.contactBins.joined()).sorted()
            try require(t.streetRecords==ids.map{w.streetRecords[$0]} && t.ramps.allSatisfy{w.ramps[$0.id]==$0.record},"decoded original source street/ramp records")
            hw+=h.count/4;wall+=256;bins+=t.contactBins.count;statics+=t.staticRecords.count;streets+=t.streetRecords.count
        }
        try require(hd.residentIDs.isEmpty&&cd.residentIDs.isEmpty&&hd.verifiedReads==324&&cd.verifiedReads==324,"source read-only stores retain no cache")
        print("INDEXED324_ALL_SOURCE_READ_PASS exactHeightWords=\(hw) wallCells=\(wall) streetCells=\(bins) staticRefs=\(statics) streetRefs=\(streets) readOwners=324 sourceCache=0")
    }
    static func equalTile(_ a:CityTileWindow,_ b:CityTileWindow,_ id:Int)throws{
        let t=try a.tile(id),n=try b.tile(id),r=try a.readOnlyCollisionTile(id),s=try b.readOnlyCollisionTile(id)
        try require(t.id==n.id&&t.heightCount==n.heightCount&&t.staticOwned==n.staticOwned&&t.staticNearby==n.staticNearby&&t.wallRows==n.wallRows&&t.streetOwned==n.streetOwned&&t.contactBins==n.contactBins&&t.pool==n.pool&&t.floorRamps==n.floorRamps&&r==s,"selected guarded immutable metadata exact (id)")
        for j in 0..<41{for i in 0..<41{try require(try t.heightWord(i:i,j:j)==n.heightWord(i:i,j:j),"all height words exact")}}
        let (x,z)=CityTileGrid.origin(id)
        for j in 0..<16{for i in 0..<16{
            let u=x+(Double(i)+0.5)*7.5,v=z+(Double(j)+0.5)*7.5
            try require(try a.wallCandidateIDs(x:u,z:v)==b.wallCandidateIDs(x:u,z:v),"matched wall query order")
        }}
        for j in 0..<6{for i in 0..<6{
            let u=x+(Double(i)+0.5)*20,v=z+(Double(j)+0.5)*20
            try require(try a.streetCandidateIDs(x:u,z:v)==b.streetCandidateIDs(x:u,z:v),"matched street query order")
        }}
        try require(t.roadCentrelines()==n.roadCentrelines(),"derived same source grid road edge")
    }
    static func pairedCache(_ old:CityTileArchive,_ new:CityTileArchive)throws{
        let a=try CityTileCache(archive:old,capacity:4),b=try CityTileCache(archive:new,capacity:4)
        let la=a.begin(),lb=b.begin()
        for id in mask{
            let w=try need(try a.admit([id],lease:la),"previous window"),v=try need(try b.admit([id],lease:lb),"lazy window")
            let io=(old.seekReads,new.seekReads,a.collisionSeekReads,b.collisionSeekReads)
            try equalTile(w,v,id)
            try require(a.accepts(w)&&b.accepts(v)&&w.revision==v.revision&&w.tileIDs==v.tileIDs&&new.seekReads==io.1&&old.seekReads==io.0&&a.collisionSeekReads==io.2&&b.collisionSeekReads==io.3&&new.matchedHeightStoreInternalIDs.isEmpty&&b.collisionStoreInternalIDs.isEmpty,"current exact owner no query IO")
        }
        try require(old.seekReads==268&&new.seekReads==134&&a.collisionSeekReads==134&&b.collisionSeekReads==134,"only 134 active reads each, no cold indexed source reads")
        // Real source windows, overlap and disjoint four owner transactions.
        var last:CityTileWindow?
        for ids in [[169,170,187,188],[170,171,188,189],[170,171,188,189],[315,316,317,318]]{
            let previous=last?.tileIDs ?? [323]
            let a0=(old.seekReads,a.collisionSeekReads),b0=(new.seekReads,b.collisionSeekReads),missing=ids.filter{!previous.contains($0)}.count
            let w=try need(try a.admit(ids,lease:la),"old 4-window"),v=try need(try b.admit(ids,lease:lb),"indexed 4-window")
            try require(old.seekReads-a0.0==missing&&a.collisionSeekReads-a0.1==missing&&new.seekReads-b0.0==missing&&b.collisionSeekReads-b0.1==missing,"exact active pair I/O only missing rows")
            for id in ids {try equalTile(w,v,id)}
            if let last{
                try require(b.accepts(last)==(ids==last.tileIDs),"same/stale owner identity")
            }
            try require(w.revision==v.revision&&v.tileIDs==ids&&v.collisionTileIDs==ids&&b.residentTiles==4&&b.residentHeightBytes==4*6724&&b.metrics==a.metrics,"one matched four-owner lease and identical metrics")
            last=v
        }
        let current=try need(last,"last exact matched"),m=b.metrics,h0=new.seekReads,c0=b.collisionSeekReads
        for ids in [[0],[170,0],[170,170],[169,170,171,187,188],[]]{
            try reject("unproved, duplicate, oversized owner scope"){_=try b.admit(ids,lease:lb)}
            try require(b.accepts(current)&&b.metrics==m&&new.seekReads==h0&&b.collisionSeekReads==c0,"unknown owner atomic and no read")
        }
        // Every one of the 190 source-only rows must refuse actual cache admission.
        for id in 0..<324 where !mask.contains(id){try reject("source-only owner (id)"){_=try b.admit([id],lease:lb)}}
        try require(b.accepts(current)&&b.metrics==m&&new.seekReads==h0&&b.collisionSeekReads==c0,"all 190 unqualified source-only rows refused without IO")
        let next=b.begin()
        try require(try b.admit([170,0],lease:lb)==nil && b.window(for:next)==nil && !b.accepts(current) && new.seekReads==h0 && b.collisionSeekReads==c0,"stale lease refused before IO")
        print("INDEXED324_PAIRED_CACHE_PASS guardedOwners=134 exactHeightWords=225254 mapReads=12679 allOldOrderedBins=true twoToFourOverlap=true fourDisjoint=true sourceOnly190Refused=true peakTransientHeight=\(m.peakTransientHeightBytes) peakTransientCollision=\(m.peakTransientCollisionEncodedBytes) oldHeightReads=\(old.seekReads) indexedRead=\(h0) collisionReads=\(c0) noQueryIO=true")
    }
    static func sameContact(_ old:CityTileArchive,_ new:CityTileArchive)throws{
        let a=try CityContactOwner(archive:old,capacity:4),b=try CityContactOwner(archive:new,capacity:4),la=a.begin(),lb=b.begin()
        let w=try need(try a.admit([170,171,188,189],lease:la),"old contact"),v=try need(try b.admit([170,171,188,189],lease:lb),"new contact")
        for (x,z) in [(0.0,127.0),(-52,76),(46,75),(0,150)]{
            try require(try a.floor(x:x,z:z,altitude:2,lease:la)==b.floor(x:x,z:z,altitude:2,lease:lb),"same original pool and terrain kernel")
        }
        try require(a.accepts(w)&&b.accepts(v),"matched contacts remain same owner")
        let oldBad=try need(try a.admit([284],lease:la),"old slab"),newBad=try need(try b.admit([284],lease:lb),"new slab")
        do{_=try a.floor(x:702,z:754,altitude:0.33,lease:la);throw Failure.check("old tagged slab incorrectly granted")}catch CityContactError.unsupportedScope{}
        do{_=try b.floor(x:702,z:754,altitude:0.33,lease:lb);throw Failure.check("new tagged slab incorrectly granted")}catch CityContactError.unsupportedScope{}
        try require(a.accepts(oldBad)&&b.accepts(newBad),"same guarded source tagged slab refusal")
        print("INDEXED324_CONTACT_PASS terrainPoolSame=true exactOriginalTaggedSlabRefusal=true")
    }
    static func malformed(indexURL:URL,catalogURL:URL,scratch:URL)throws{
        let original=try Data(contentsOf:indexURL),catalog=try Data(contentsOf:catalogURL),badURL=url(scratch,"bad-index.bin"),badCatalog=url(scratch,"bad-catalog.json")
        var checks=0
        // Structural decoder catches malformed offsets/lengths/headers even
        // independently of the exact public authenticated load gate.
        var offsets:[(Int,UInt8)]=[(0,1),(8,1),(12,1),(16,1),(24,1),(60,1),(196,1),(198,2),(199,9),(200,255),(203,1),
            (204,1),(208,1),(212,1),(216,255),(196+88+8,1),(196+88+16,1)]
        // Deliberate insertion or removal of guarded owner bits, no offset
        // change: old134 scope list may never be widened by a source index.
        offsets.append((198,1))
        for (offset,byte) in offsets{
            var b=original;b[offset] ^= byte
            // Some offset XORs could create a defined semantic enum; those
            // fields are chosen above to violate a locked header or invariant.
            try reject("index exact pin (offset)"){try b.write(to:badURL);_=try CityIndexedPhysicalDirectory.load(badURL)}
            checks+=1
        }
        var structural:[Data]=[]
        for (offset,x):(Int,[UInt8]) in [(204,[255,255,255,255]),(208,[0,0,0,0]),(212,[0,0,0,0]),(216,[255,255,255,255]),(196+88+16,[16,0,0,0]),(196+88,[0,0]),(196+2,[1]),(196+3,[9]),(196+6,[1,0])]{
            var b=original;b.replaceSubrange(offset..<(offset+x.count),with:x);structural.append(b)
        }
        structural.append(Data(original.dropLast()));structural.append(original+Data([0]))
        for b in structural {
            try reject("malformed structural bounds/header/scope"){try CityIndexedPhysicalDirectory.validateStructureForHost(b)};checks+=1
        }
        var bc=catalog;bc[42] ^= 1
        try bc.write(to:badCatalog);try reject("catalogue digest"){_=try CityIndexedPhysicalDirectory.guardedCatalog(badCatalog)};checks+=1
        print("INDEXED324_MALFORMED_PASS negatives=\(checks) offsetsOverlapOutOfRangeZeroLength=true duplicateOwner=true forgedGuard=true exactCatalogPin=true")
    }
    static func flip(_ u:URL,at offset:Int)throws{
        let h=try FileHandle(forUpdating:u);defer{try? h.close()}
        try h.seek(toOffset:UInt64(offset))
        guard let d=try h.read(upToCount:1),d.count==1 else{throw Failure.check("exact corrupt fixture byte")}
        try h.seek(toOffset:UInt64(offset));try h.write(contentsOf:Data([d[d.startIndex]^1]))
    }
    static func atomicCorruption(root:URL,assets:URL,index:CityIndexedPhysicalDirectory,scratch:URL)throws {
        let fm=FileManager.default,fixture=url(scratch,"corruption")
        try fm.createDirectory(at:fixture,withIntermediateDirectories:true)
        for name in ["CityHeliosPhysicalAssetsX44","CityFullHeightStoreV1","CityFullCollisionStoreV1"]{
            let next=url(fixture,name);try fm.createDirectory(at:next,withIntermediateDirectories:true)
            if name=="CityFullHeightStoreV1"{
                for leaf in ["height.bin","height.json"]{try fm.copyItem(at:url(url(root,name),leaf),to:url(next,leaf))}
            } else if name=="CityFullCollisionStoreV1"{
                for leaf in ["collision.bin","collision.json"]{try fm.copyItem(at:url(url(root,name),leaf),to:url(next,leaf))}
            }
        }
        let p=url(fixture,"CityHeliosPhysicalAssetsX44"),h=url(fixture,"CityFullHeightStoreV1"),c=url(fixture,"CityFullCollisionStoreV1")
        let receipt=try CityMatchedCollisionAssetReceipt.load(physicalRoot:p)
        let archive=try CityTileArchive(indexURL:url(assets,"physical-index.bin"),catalogURL:url(assets,"guarded134-catalog.json"),scope:.qualifiedAsterionObservedSouthX50,heightRoot:h,matchedCollision:receipt)
        let cache=try CityTileCache(archive:archive,capacity:4),lease=cache.begin()
        let old=try need(try cache.admit([170,171],lease:lease),"atomic failure previous owner"),m=cache.metrics
        let row=try index.entry(284),collision=url(c,"collision.bin"),height=url(h,"height.bin")
        let before=(archive.seekReads,cache.collisionSeekReads)
        // Actual source pack has authenticated manifest. Corrupt missing
        // row AFTER owner opened, so a partially prepared mixed transaction
        // must not publish. Existing window/lease/hash and metrics survive.
        try flip(collision,at:row.collisionOffset+12)
        do{_=try cache.admit([170,223,284],lease:lease);throw Failure.check("corrupt actual collision admitted")}
        catch CityFullCollisionStore.Failure.tile{}
        try require(cache.accepts(old)&&cache.metrics==m&&archive.seekReads==before.0&&cache.collisionSeekReads==before.1+1,"atomic collision failure after 223 read, no candidate heights")
        try flip(collision,at:row.collisionOffset+12)
        let after=(archive.seekReads,cache.collisionSeekReads)
        try flip(height,at:row.heightOffset+12)
        do{_=try cache.admit([170,223,284],lease:lease);throw Failure.check("corrupt actual height admitted")}
        catch CityFullHeightStore.Failure.tile{}
        try require(cache.accepts(old)&&cache.metrics==m&&archive.seekReads==after.0+1&&cache.collisionSeekReads==after.1+2,"atomic height failure after both collision reads and one new height")
        try flip(height,at:row.heightOffset+12)
        let recovered=try need(try cache.admit([170,223,284],lease:lease),"same owner retry authentic bytes")
        try require(cache.accepts(recovered) && !cache.accepts(old)&&recovered.tileIDs==[170,223,284]&&recovered.collisionTileIDs==recovered.tileIDs&&recovered.revision==old.revision+1,"same atomic lease retry")
        print("INDEXED324_CORRUPTED_PACK_ATOMIC_PASS mixedCollisionVerifiedOne=true mixedHeightVerifiedOne=true oldWindowAndMetricsPreserved=true validRetry=true")
    }
}
