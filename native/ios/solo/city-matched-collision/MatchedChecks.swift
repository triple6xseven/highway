import Foundation
@main @MainActor enum MatchedChecks {
    enum Failure:Error{case mismatch(String)}
    struct Q:Decodable{let x,z:Double,owner,wallOwner,streetOwner:Int;let floor,wall,street:[Int]?;let error:String?}
    struct OwnerRows:Decodable{let wallRows,streetRows,boundaries:[Q]}
    struct Golden:Decodable{let sourceRevision,sourceTree:String,rows:[OwnerRows]}
    struct CollisionDirectory:Decodable{struct Entry:Decodable{let id,offset,bytes:Int};let tiles:[Entry]}
    static func require(_ b:Bool,_ what:String)throws{if !b{throw Failure.mismatch(what)}}
    static func compare(_ q:Q,x:Double,z:Double,a:CityTileWindow,b:CityTileWindow)throws{
        let af=try a.nearbyStaticIDs(x:x,z:z),bf=try b.nearbyStaticIDs(x:x,z:z)
        let aw=try a.wallCandidateIDs(x:x,z:z),bw=try b.wallCandidateIDs(x:x,z:z)
        let ast=try a.streetCandidateIDs(x:x,z:z),bst=try b.streetCandidateIDs(x:x,z:z)
        try require(af==bf && bf==q.floor && aw==bw && bw==q.wall && ast==bst && bst==q.street,"source+old+matched ordered candidates owner=\(q.owner) coordinate=\(x),\(z)")
    }
    static func corrupt(_ file:URL,_ offset:UInt64)throws->(FileHandle,Data){
        let f=try FileHandle(forUpdating:file);try f.seek(toOffset:offset);let one=try f.read(upToCount:1)!
        try f.seek(toOffset:offset);try f.write(contentsOf:Data([one[0]^0xff]));try f.synchronize();return(f,one)
    }
    static func restore(_ h:FileHandle,_ offset:UInt64,_ data:Data)throws{
        try h.seek(toOffset:offset);try h.write(contentsOf:data);try h.synchronize();try h.close()
    }
    static func main()throws {
        let a=CommandLine.arguments
        let resources=URL(fileURLWithPath:a[1],isDirectory:true),collision=URL(fileURLWithPath:a[2],isDirectory:true),work=URL(fileURLWithPath:a[4],isDirectory:true)
        let g=try JSONDecoder().decode(Golden.self,from:Data(contentsOf:URL(fileURLWithPath:a[3])))
        try require(g.sourceRevision==CityTileGrid.sourceRevision && g.sourceTree==CityTileGrid.sourceTree && g.rows.count==324,"actual original source queries")
        let terrain=try Data(contentsOf:resources.appendingPathComponent("CityHeliosPhysicalAssetsX44/terrain-asterion-41.json")),height=resources.appendingPathComponent("CityFullHeightStoreV1")
        let collFile=collision.appendingPathComponent("collision.bin"),manifest=collision.appendingPathComponent("collision.json")
        let directory=try JSONDecoder().decode(CollisionDirectory.self,from:Data(contentsOf:manifest)),sizes=Dictionary(uniqueKeysWithValues:directory.tiles.map{($0.id,$0.bytes)})
        // Independent legacy qualification reference, not a second cache
        // in candidate. Candidate owns one actual CityContactOwner/cache.
        let archiveA=try CityTileArchive(data:terrain,scope:.qualifiedAsterionCombinedX47,heightRoot:height)
        let archiveB=try CityTileArchive(data:terrain,scope:.qualifiedAsterionCombinedX47,heightRoot:height)
        let old=try CityContactOwner(archive:archiveA,capacity:4),oldLease=old.begin()
        let matched=try CityContactOwner(archive:archiveB,capacity:4,collisionFileURL:collFile,collisionManifestURL:manifest),lease=matched.begin()
        let ids=archiveA.tileIDs;try require(ids.count==41 && archiveB.tileIDs==ids && archiveB.archiveHeightBytes==0,"same exact old41 archive")
        let heightAtStart=archiveB.seekReads
        var previous=Set<Int>(),decoded=0,reused=0,retired=0,expectedReadBytes=0,peakTransient=0,peak=0
        var wall=0,street=0,border=0,wrapped=0,floor=0,inside=0,narrow=0,actualContacts=0,noops=0,stale=0,geometry=0
        var oldReceipt:CityTileWindow?,final:CityTileWindow?
        // Deterministic sliding actual old41 windows; never inspect a
        // physically unauthorized owner even if the full store has it.
        for (index,id) in ids.enumerated(){
            let requested=[id,ids[(index+1)%ids.count],ids[(index+2)%ids.count],ids[(index+3)%ids.count]],want=Set(requested),missing=want.subtracting(previous)
            decoded+=missing.count;reused+=want.intersection(previous).count;retired+=previous.subtracting(want).count
            expectedReadBytes+=missing.reduce(0){$0+sizes[$1]!};peakTransient=max(peakTransient,want.union(previous).reduce(0){$0+sizes[$1]!})
            let a=try old.admit(requested,lease:oldLease)!,b=try matched.admit(requested,lease:lease)!
            try require(a.tileIDs==b.tileIDs && b.tileIDs==b.collisionTileIDs && Set(b.tileIDs)==want && a.revision==b.revision && b.revision==UInt64(index+1),"actual same physical lease revision with matched owners")
            try require(matched.accepts(b) && old.accepts(a) && !matched.accepts(a) && !old.accepts(b),"actual owner-specific window receipt")
            if let oldReceipt{try require(!matched.accepts(oldReceipt),"previous matched window revoked");stale+=1}
            let m=matched.matchedCollisionMetrics
            try require(m.decoded==decoded && m.reused==reused && m.retired==retired && m.collisionDecoded==decoded && m.collisionReused==reused && m.collisionRetired==retired,"same height/collision install metrics")
            try require(archiveB.seekReads-heightAtStart==decoded && matched.collisionSeekReads==decoded && matched.collisionSeekBytes==expectedReadBytes && matched.collisionStoreInternalIDs.isEmpty && archiveB.matchedHeightStoreInternalIDs.isEmpty,"one read per missing tile in each source, no store internal cache")
            peak=max(peak,b.residentCollisionEncodedBytes)
            try require(b.residentHeightBytes==want.count*CityTileGrid.tileBytes && b.residentCollisionEncodedBytes==want.reduce(0){$0+sizes[$1]!} && m.peakTransientCollisionEncodedBytes==peakTransient,"same bounded resident height/collision payloads")
            let beforeHeight=archiveB.seekReads,beforeCollision=matched.collisionSeekReads,metrics=matched.matchedCollisionMetrics
            let same=try matched.admit(Array(requested.reversed()),lease:lease)!
            try require(same.revision==b.revision && matched.accepts(same) && archiveB.seekReads==beforeHeight && matched.collisionSeekReads==beforeCollision && matched.matchedCollisionMetrics==metrics,"same window reordered no-op, no source IO");noops+=1
            // Actual raw immutable source metadata and exact existing height
            // snapshot, both owned by the SAME committed physical window.
            let raw=try b.readOnlyCollisionTile(id),heightTile=try b.tile(id),legacyTile=try a.tile(id)
            try require(raw.id==heightTile.id && raw.staticNearby==heightTile.staticNearby && raw.wallRows==heightTile.wallRows && raw.contactBins==heightTile.contactBins,"same window source collision match")
            for i in 0..<41{for j in 0..<41{try require(try heightTile.heightWord(i:i,j:j)==legacyTile.heightWord(i:i,j:j),"actual height words unchanged")}}
            let projection=CityCollisionSourceProjection(source:raw)
            for x in raw.staticNearby{try require(projection.staticGeometry(x)==archiveA.staticCollider(x) && projection.staticGeometry(x) != nil,"existing authorized static shape");geometry+=1}
            for x in raw.streetRecords{try require(projection.streetGeometry(x.id)==archiveA.streetCollider(x.id) && projection.streetGeometry(x.id) != nil,"existing authorized street geometry");geometry+=1}
            let rows=g.rows[id]
            for q in rows.wallRows{
                try compare(q,x:q.x,z:q.z,a:a,b:b);try compare(q,x:q.x+2160,z:q.z-2160,a:a,b:b);wall+=1;wrapped+=1
                // Actual original ContactOwner narrow calls at immutable
                // source sample positions, no travel/body injection/impulse.
                let elevation=try a.baseHeight(x:q.x,z:q.z),altitude=elevation+0.12
                let f=try old.floor(x:q.x,z:q.z,altitude:altitude,lease:oldLease),h=try matched.floor(x:q.x,z:q.z,altitude:altitude,lease:lease)
                try require(f==h,"actual floor support exact \(id) \(q.x),\(q.z)");floor+=1
                for margin in [0.0,2.5]{
                    let original=try old.insideSolid(x:q.x,y:f.y+0.7,z:q.z,margin:margin,lease:oldLease),candidate=try matched.insideSolid(x:q.x,y:f.y+0.7,z:q.z,margin:margin,lease:lease)
                    try require(original==candidate,"actual insideSolid exact");inside+=1
                }
                for serial in q.wall!{
                    let angle=Double.pi*0.25,original=try old.stockWallContact(serial:serial,x:q.x,z:q.z,altitude:altitude,azimuth:angle,lease:oldLease),candidate=try matched.stockWallContact(serial:serial,x:q.x,z:q.z,altitude:altitude,azimuth:angle,lease:lease)
                    try require(original==candidate,"actual stock wall narrow contact exact serial=\(serial)")
                    narrow+=1;if original != nil{actualContacts+=1}
                }
            }
            for q in rows.streetRows{try compare(q,x:q.x,z:q.z,a:a,b:b);try compare(q,x:q.x-2160,z:q.z+2160,a:a,b:b);street+=1;wrapped+=1}
            for q in rows.boundaries{try compare(q,x:q.x,z:q.z,a:a,b:b);border+=1}
            try require(archiveB.seekReads==beforeHeight && matched.collisionSeekReads==beforeCollision && matched.matchedCollisionMetrics==metrics && matched.accepts(b) && archiveB.matchedHeightStoreInternalIDs.isEmpty && matched.collisionStoreInternalIDs.isEmpty,"no query I/O / matched state mutation")
            previous=want;oldReceipt=b;final=b
        }
        try require(wall==10496 && street==1476 && border==1472 && wrapped==11972 && floor==10496 && inside==20992 && narrow==11598 && actualContacts==1309 && geometry==1703 && stale==40 && noops==41 && decoded==44 && reused==120 && retired==40 && peak==29718 && peakTransient==35470 && expectedReadBytes==253079,"exact old41 cache/contact/source census")
        let last=final!,beforeHeight=archiveB.seekReads,beforeCollision=matched.collisionSeekReads,beforeMetrics=matched.matchedCollisionMetrics
        for requested in [[0],[ids[0],0],[ids[0],ids[0]],[],Array(ids.prefix(5))]{
            do{_=try matched.admit(requested,lease:lease);throw Failure.mismatch("unqualified owner/invalid window admitted")}
            catch CityTileError.invalidWindow{try require(matched.accepts(last) && archiveB.seekReads==beforeHeight && matched.collisionSeekReads==beforeCollision && matched.matchedCollisionMetrics==beforeMetrics,"invalid owner mutated physical window")}
        }
        do{_=try last.readOnlyCollisionTile(0);throw Failure.mismatch("unqualified source tile leaked")}
        catch CityTileError.unavailableTile{}
        try require(old.retire(oldLease) && matched.retire(lease) && !matched.accepts(last) && matched.collisionStoreInternalIDs.isEmpty,"actual matched owner retirement")
        print("CITY_MATCHED_PHYSICAL_WINDOW_PASS owners=41 wall=\(wall) street=\(street) boundary=\(border) wrapped=\(wrapped) floors=\(floor) occupancy=\(inside) stockWallSamples=\(narrow) actualContacts=\(actualContacts) matchedShapes=\(geometry) heightCollisionDecoded=\(decoded) reused=\(reused) retired=\(retired) peakEncoded=\(peak) peakTransientEncoded=\(peakTransient) verifiedCollisionBytes=\(expectedReadBytes) noQueryIO=true oldGeometryAuthority=true samePhysicalLease=true admissionUnchanged=true")
        // Both actual stores corrupt in isolated copies, after real archive
        // qualification (cold height validation). No product file writes.
        let tempHeight=work.appendingPathComponent("height-copy",isDirectory:true);try FileManager.default.createDirectory(at:tempHeight,withIntermediateDirectories:true)
        for n in ["height.bin","height.json"]{try FileManager.default.copyItem(at:height.appendingPathComponent(n),to:tempHeight.appendingPathComponent(n))}
        let badColl=work.appendingPathComponent("collision-copy.bin");try FileManager.default.copyItem(at:collFile,to:badColl)
        let badArchive=try CityTileArchive(data:terrain,scope:.qualifiedAsterionCombinedX47,heightRoot:tempHeight),owner=try CityContactOwner(archive:badArchive,capacity:4,collisionFileURL:badColl,collisionManifestURL:manifest),l=owner.begin()
        let first=try owner.admit([170,171],lease:l)!,oldRaw=try first.readOnlyCollisionTile(170),oldWord=try first.tile(170).heightWord(i:0,j:0),oldMetrics=owner.matchedCollisionMetrics
        let h0=badArchive.seekReads,c0=owner.collisionSeekReads
        let hOffset=UInt64(CityFullHeightStore.headerBytes+189*CityFullHeightStore.tileBytes+9),cOffset=UInt64(directory.tiles[189].offset+directory.tiles[189].bytes/2)
        // Ordered request [170,172,189] reuses170, verifies missing172,
        // then fails missing189. Height first, collision second.
        let (hf,hbyte)=try corrupt(tempHeight.appendingPathComponent("height.bin"),hOffset)
        do{_=try owner.admit([170,172,189],lease:l);throw Failure.mismatch("corrupt height published")}
        catch CityFullHeightStore.Failure.tile{}
        try require(owner.accepts(first) && badArchive.seekReads==h0+1 && owner.collisionSeekReads==c0 && owner.matchedCollisionMetrics==oldMetrics,"failed height mixed install preserves both previous windows")
        try require(try first.tile(170).heightWord(i:0,j:0)==oldWord && first.readOnlyCollisionTile(170)==oldRaw,"old matched data not mutated")
        try restore(hf,hOffset,hbyte)
        let (cf,cbyte)=try corrupt(badColl,cOffset)
        do{_=try owner.admit([170,172,189],lease:l);throw Failure.mismatch("corrupt collision published")}
        catch CityFullCollisionStore.Failure.tile{}
        try require(owner.accepts(first) && badArchive.seekReads==h0+3 && owner.collisionSeekReads==c0+1 && owner.matchedCollisionMetrics==oldMetrics,"verified height + partial collision does not publish")
        try require(try first.tile(170).heightWord(i:0,j:0)==oldWord && first.readOnlyCollisionTile(170)==oldRaw,"old matched bytes unchanged")
        do{_=try first.tile(172);throw Failure.mismatch("partial verified height leaked")}
        catch CityTileError.unavailableTile{}
        do{_=try first.readOnlyCollisionTile(172);throw Failure.mismatch("partial verified collision leaked")}
        catch CityTileError.unavailableTile{}
        try restore(cf,cOffset,cbyte)
        let next=try owner.admit([170,172,189],lease:l)!
        try require(owner.accepts(next) && !owner.accepts(first) && next.revision==first.revision+1 && next.tileIDs==[170,172,189] && next.collisionTileIDs==next.tileIDs && badArchive.seekReads==h0+5 && owner.collisionSeekReads==c0+3,"restored retry rereads both failed-preparation owners in both stores")
        let nm=owner.matchedCollisionMetrics
        try require(nm.decoded==4 && nm.collisionDecoded==4 && nm.reused==1 && nm.collisionReused==1 && nm.retired==1 && nm.collisionRetired==1,"only committed transaction metrics")
        let h1=badArchive.seekReads,c1=owner.collisionSeekReads,newLease=owner.begin()
        try require(try owner.admit([-1,324,0,0,0],lease:l)==nil && !owner.retire(l) && !owner.accepts(next) && badArchive.seekReads==h1 && owner.collisionSeekReads==c1,"stale physical lease before ID validation and IO")
        do{_=try owner.floor(x:0,z:127,altitude:0,lease:l);throw Failure.mismatch("stale contact use")}
        catch CityContactError.inactiveOwner{}
        try require(newLease != l && owner.matchedCollisionMetrics.decoded==0 && owner.matchedCollisionMetrics.collisionDecoded==0 && owner.retire(newLease),"same physical lease reset and retirement")
        print("CITY_MATCHED_PHYSICAL_ATOMIC_PASS failedHeightRead=1 failedCollisionHeightReads=2 failedCollisionReads=1 restoredRetryHeightReads=2 restoredRetryCollisionReads=2 oldWindowUnchanged=true oldMatchedBytesUnchanged=true stalePhysicalLeaseRefused=true committedMetricsOnly=true noSecondStageOwner=true")
    }
}
