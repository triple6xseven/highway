import Foundation
@main @MainActor enum ResidencyChecks {
    enum CheckFailure:Error{case mismatch(String)}
    struct Q:Decodable{let x,z:Double,owner,wallOwner,streetOwner:Int;let floor,wall,street:[Int]?;let error:String?}
    struct OwnerRows:Decodable{let wallRows,streetRows,boundaries:[Q]}
    struct Golden:Decodable{let sourceRevision,sourceTree:String,rows:[OwnerRows],invalid,aliases:[Q]}
    struct Directory:Decodable{struct Entry:Decodable{let id,offset,bytes:Int};let tiles:[Entry]}
    static func require(_ b:Bool,_ what:String)throws{if !b{throw CheckFailure.mismatch(what)}}
    static func check(_ q:Q,x:Double,z:Double,reader:CitySourceCollisionReadOwner,window:CitySourceCollisionReadOwner.Window)throws->CitySourceCollisionReadOwner.Candidates{
        let actual=try reader.candidates(x:x,z:z,window:window)
        try require(actual.centerOwner==q.owner&&actual.wallOwner==q.wallOwner&&actual.streetOwner==q.streetOwner&&actual.nearbyStatic==q.floor&&actual.wall==q.wall&&actual.street==q.street,"ordered source query owner=\(q.owner) coordinate \(x),\(z)")
        return actual
    }
    static func main()throws {
        let a=CommandLine.arguments
        let collision=URL(fileURLWithPath:a[1],isDirectory:true),resources=URL(fileURLWithPath:a[2],isDirectory:true),work=URL(fileURLWithPath:a[4],isDirectory:true)
        let golden=try JSONDecoder().decode(Golden.self,from:Data(contentsOf:URL(fileURLWithPath:a[3])))
        try require(golden.sourceRevision==CityTileGrid.sourceRevision&&golden.sourceTree==CityTileGrid.sourceTree&&golden.rows.count==324&&golden.invalid.count==38&&golden.aliases.count==34,"pinned source corpus")
        let file=collision.appendingPathComponent("collision.bin"),manifest=collision.appendingPathComponent("collision.json")
        let directory=try JSONDecoder().decode(Directory.self,from:Data(contentsOf:manifest))
        let sourceEncoded=Dictionary(uniqueKeysWithValues:directory.tiles.map{($0.id,$0.bytes)})
        let reader=try CitySourceCollisionReadOwner(fileURL:file,manifestURL:manifest),lease=try reader.begin()
        let archive=try CityTileArchive(data:Data(contentsOf:resources.appendingPathComponent("CityHeliosPhysicalAssetsX44/terrain-asterion-41.json")),scope:.qualifiedAsterionCombinedX47,heightRoot:resources.appendingPathComponent("CityFullHeightStoreV1"))
        let sealed=Set(archive.tileIDs);try require(sealed.count==41,"actual qualified drive archive")
        let physical=try CityContactOwner(archive:archive,capacity:4),physicalLease=physical.begin()
        var wall=0,street=0,borders=0,wraps=0,records=0,oldWall=0,oldStreet=0,oldBorders=0,oldStatic=0,oldStreetRecords=0,decoded=0,reused=0,retired=0,zeroReads=0
        var previousIDs=Set<Int>(),peak=0,peakTransient=0,expectedReadBytes=0,missing=0,nonCandidate=0,stale=0,qualifiedRefused=0,oldReceipt:CitySourceCollisionReadOwner.Window?,oldQuery:CitySourceCollisionReadOwner.Candidates?
        for id in 0..<324{
            let c=id%18,r=id/18,e=r*18+(c+1)%18,s=((r+1)%18)*18+c,se=((r+1)%18)*18+(c+1)%18
            let requested=[id,e,s,se],expected=Set(requested)
            let missingIDs=expected.subtracting(previousIDs)
            decoded+=missingIDs.count;reused+=expected.intersection(previousIDs).count;retired+=previousIDs.subtracting(expected).count
            expectedReadBytes+=missingIDs.reduce(0){$0+sourceEncoded[$1]!}
            peakTransient=max(peakTransient,expected.union(previousIDs).reduce(0){$0+sourceEncoded[$1]!})
            let window=try reader.install(requested,lease:lease)!
            try require(Set(window.tileIDs)==expected&&window.revision==UInt64(id+1)&&reader.residentIDs==window.tileIDs&&reader.verifiedReadCount==decoded&&reader.verifiedReadBytes==expectedReadBytes,"actual exact four-owner residency")
            try require(reader.metrics.decoded==decoded&&reader.metrics.reused==reused&&reader.metrics.retired==retired&&reader.metrics.commits==id+1&&reader.storeInternalResidentIDs.isEmpty,"one lazy resident set, not duplicated store cache")
            peak=max(peak,reader.residentEncodedBytes);try require(window.encodedBytes==reader.residentEncodedBytes&&reader.residentEncodedBytes==expected.reduce(0){$0+sourceEncoded[$1]!}&&peak<=4*CityFullCollisionStore.maxTileBytes&&reader.metrics.peakTransientEncodedBytes==peakTransient&&peakTransient<=8*CityFullCollisionStore.maxTileBytes,"bounded committed/temporary encoded bytes only")
            if let old=oldReceipt,let query=oldQuery{
                try require(!reader.accepts(old),"previous window revoked")
                do{_=try reader.candidates(x:0,z:0,window:old);throw CheckFailure.mismatch("stale window read")}
                catch CitySourceCollisionReadOwner.Failure.staleReceipt{stale+=1}
                do{_=try reader.streetRecord(-1,for:query);throw CheckFailure.mismatch("stale candidate read")}
                catch CitySourceCollisionReadOwner.Failure.staleReceipt{stale+=1}
            }
            let before=reader.verifiedReadCount,metrics=reader.metrics
            let repeated=try reader.install(Array(requested.reversed()),lease:lease)
            try require(repeated==window&&reader.verifiedReadCount==before&&reader.metrics==metrics,"same window reorder zero reads");zeroReads+=1
            let raw=try reader.inspect(id,window:window)
            try require(raw.id==id&&raw.staticRecords.map(\.serial)==raw.staticNearby,"authenticated ordered raw records")
            var oldWindow:CityTileWindow?
            if sealed.contains(id){
                oldWindow=try physical.admit([id],lease:physicalLease)!
                let tile=try oldWindow!.tile(id)
                try require(tile.staticOwned==raw.staticOwned&&tile.staticNearby==raw.staticNearby&&tile.wallRows==raw.wallRows&&tile.streetOwned==raw.streetOwned&&tile.contactBins==raw.contactBins&&tile.floorRamps==raw.ramps.map(\.id),"old41 exact ordered metadata owner=\(id)")
                try require(tile.pool?.index==raw.pool?.index&&tile.pool?.x==raw.pool?.x&&tile.pool?.y==raw.pool?.y&&tile.pool?.z==raw.pool?.z&&tile.pool?.r==raw.pool?.r,"old41 exact pool metadata")
                let projection=CityCollisionSourceProjection(source:raw)
                for x in raw.staticNearby{try require(archive.staticCollider(x)==projection.staticGeometry(x)&&projection.staticGeometry(x) != nil,"old41 exact static legacy descriptor \(x)");oldStatic+=1}
                for x in raw.streetRecords{try require(archive.streetCollider(x.id)==projection.streetGeometry(x.id)&&projection.streetGeometry(x.id) != nil,"old41 exact street legacy descriptor \(x.id)");oldStreetRecords+=1}
            }
            func legacy(_ q:Q,_ x:Double,_ z:Double,_ current:CityTileWindow)throws{
                try require(physical.accepts(current),"actual physical owner current")
                try require(try current.nearbyStaticIDs(x:x,z:z)==q.floor&&current.wallCandidateIDs(x:x,z:z)==q.wall&&current.streetCandidateIDs(x:x,z:z)==q.street,"old41 actual window source candidate equality id=\(id) coordinate \(x),\(z)")
            }
            let rows=golden.rows[id]
            for q in rows.wallRows{
                let v=try check(q,x:q.x,z:q.z,reader:reader,window:window)
                _=try check(q,x:q.x+2160,z:q.z-2160,reader:reader,window:window);wall+=1;wraps+=1
                // All actual wall candidate reads preserve source order and
                // cannot silently synthesize/miss a raw geometry record.
                for i in v.wall{let x=try reader.staticRecord(i,for:v,lane:.wall);try require(x.serial==i,"wall record identity");records+=1}
                if let oldWindow{try legacy(q,q.x,q.z,oldWindow);try legacy(q,q.x+2160,q.z-2160,oldWindow);oldWall+=1}
                if oldQuery==nil{oldQuery=v}
            }
            for q in rows.streetRows{
                let v=try check(q,x:q.x,z:q.z,reader:reader,window:window)
                _=try check(q,x:q.x-2160,z:q.z+2160,reader:reader,window:window);street+=1;wraps+=1
                for i in v.street{let x=try reader.streetRecord(i,for:v);try require(x.id==i,"street record identity");records+=1}
                if let oldWindow{try legacy(q,q.x,q.z,oldWindow);try legacy(q,q.x-2160,q.z+2160,oldWindow);oldStreet+=1}
                if let absent=raw.streetRecords.first(where:{!v.street.contains($0.id)}),nonCandidate<324{
                    do{_=try reader.streetRecord(absent.id,for:v);throw CheckFailure.mismatch("owned but non-candidate street record authorized")}
                    catch CitySourceCollisionReadOwner.Failure.missingCandidate{nonCandidate+=1}
                }
            }
            for q in rows.boundaries{
                _=try check(q,x:q.x,z:q.z,reader:reader,window:window);borders+=1
                if let oldWindow{try legacy(q,q.x,q.z,oldWindow);oldBorders+=1}
            }
            let v=try check(rows.wallRows[0],x:rows.wallRows[0].x,z:rows.wallRows[0].z,reader:reader,window:window)
            for i in v.nearbyStatic {let x=try reader.staticRecord(i,for:v,lane:.floorOrOccupancy);try require(x.serial==i,"floor candidate identity");records+=1}
            do{_=try reader.staticRecord(-1,for:v,lane:.wall);throw CheckFailure.mismatch("missing wall candidate")}
            catch CitySourceCollisionReadOwner.Failure.missingCandidate{missing+=1}
            let other=(0..<324).first{!expected.contains($0)}!,xy=CityTileGrid.origin(other)
            do{_=try reader.candidates(x:xy.0+60,z:xy.1+60,window:window);throw CheckFailure.mismatch("missing owner auto-fetched")}
            catch CitySourceCollisionReadOwner.Failure.missingOwner{missing+=1}
            try require(reader.verifiedReadCount==before&&reader.metrics==metrics&&reader.accepts(window),"all resident/wrapped/missing queries zero I/O/state changes")
            previousIDs=expected;oldReceipt=window;oldQuery=v
        }
        try require(wall==82944&&street==11664&&borders==11592&&wraps==94608&&oldWall==41*256&&oldStreet==41*36&&missing==648&&nonCandidate==324&&stale==646&&expectedReadBytes==3652794&&peak==33003&&peakTransient==45936,"exact full-map and old41 census")
        let final=oldReceipt!,before=reader.verifiedReadCount
        for q in golden.invalid+golden.aliases{
            do{_=try reader.candidates(x:q.x,z:q.z,window:final);throw CheckFailure.mismatch("unsafe source edge alias/throw accepted")}
            catch CitySourceCollisionReadOwner.Failure.invalidCoordinate{qualifiedRefused+=1}
        }
        try require(qualifiedRefused==72&&reader.verifiedReadCount==before,"unsafe source edge fail closed")
        // A whole-map read-only tile cannot authorize actual driving. A
        // real old41 physical owner independently rejects unsealed tile0.
        let noDrive=try reader.install([0],lease:lease)!,raw=try reader.inspect(0,window:noDrive)
        try require(raw.id==0 && !sealed.contains(0),"unqualified catalogue source readable, not a drive grant")
        let still=try physical.admit([189],lease:physicalLease)!
        do{_=try physical.admit([0],lease:physicalLease);throw CheckFailure.mismatch("full read granted actual drive owner")}
        catch CityTileError.invalidWindow{try require(physical.accepts(still),"unsupported owner changed physical window")}
        do{_=try still.tile(0);throw CheckFailure.mismatch("full read forged physical tile")}
        catch CityTileError.unavailableTile{}
        try require(physical.retire(physicalLease),"actual physical cache retirement")
        let badBefore=reader.verifiedReadCount,badMetrics=reader.metrics
        for ids in [[],[0,0],[0,1,2,3,4],[-1],[324]]{
            do{_=try reader.install(ids,lease:lease);throw CheckFailure.mismatch("invalid active window accepted")}
            catch CitySourceCollisionReadOwner.Failure.invalidWindow{try require(reader.accepts(noDrive)&&reader.verifiedReadCount==badBefore&&reader.metrics==badMetrics,"invalid active window mutated residency")}
        }
        let readsBeforeStale=reader.verifiedReadCount,newLease=try reader.begin()
        try require(try reader.install([-77,9999,3,3,4],lease:lease)==nil && reader.verifiedReadCount==0 && reader.residentIDs.isEmpty,"stale install before ID validation")
        try require(try !reader.retire(lease)&&reader.window(for:lease)==nil,"stale retire")
        do{_=try reader.inspect(0,window:noDrive);throw CheckFailure.mismatch("old read receipt crossed lease")}
        catch CitySourceCollisionReadOwner.Failure.staleReceipt{}
        try require(newLease != lease && readsBeforeStale>0 && reader.verifiedReadCount==0,"new read lease empty metrics")
        try require(try reader.retire(newLease)&&reader.residentIDs.isEmpty&&reader.storeInternalResidentIDs.isEmpty,"own cache released, no hidden duplicate")
        print("CITY_SOURCE_COLLISION_RESIDENCY_PASS owners=324 wall=\(wall) street=\(street) boundary=\(borders) wrapped=\(wraps) orderedRecordReads=\(records) decoded=\(decoded) reused=\(reused) retired=\(retired) peakEncoded=\(peak) peakTransientEncoded=\(peakTransient) verifiedEncodedBytes=\(expectedReadBytes) invalidActiveWindowsRefused=5 zeroReadReorders=\(zeroReads) staleRefused=\(stale) missingRefused=\(missing) nonCandidateRefused=\(nonCandidate) unsafeSourceEdgesRefused=\(qualifiedRefused) driveGrant=false noSecondStoreCache=true")
        print("CITY_SOURCE_COLLISION_OLD41_PASS owners=41 wall=\(oldWall) street=\(oldStreet) boundary=\(oldBorders) identicalStaticDescriptors=\(oldStatic) identicalStreetDescriptors=\(oldStreetRecords) sourceReadDoesNotAdmitDrive=true")
        // Pure value replacement rejects a different store instance and an
        // attempt to use the store's independent residency at the same time.
        let s1=try CityFullCollisionStore(fileURL:file,manifestURL:manifest),s2=try CityFullCollisionStore(fileURL:file,manifestURL:manifest)
        let empty=try CitySourceCollisionResidency.empty(store:s1,capacity:4)
        do{_=try empty.replacing([0],store:s2);throw CheckFailure.mismatch("foreign authenticated store instance")}
        catch CitySourceCollisionResidency.Failure.foreignStore{}
        try s1.install([0]);do{_=try empty.replacing([1],store:s1);throw CheckFailure.mismatch("second active store cache")}
        catch CitySourceCollisionResidency.Failure.duplicateCache{};s1.retire()
        // Corruption of the second missing owner in an actual mixed install.
        // First missing owner verifies before failure; no partial publish.
        let damaged=work.appendingPathComponent("collision-corrupt.bin");try FileManager.default.copyItem(at:file,to:damaged)
        let m=directory.tiles[3]
        let r=try CitySourceCollisionReadOwner(fileURL:damaged,manifestURL:manifest),l=try r.begin()
        let old=try r.install([0,1],lease:l)!,oldRaw=try r.inspect(0,window:old),oldMetrics=r.metrics
        let f=try FileHandle(forUpdating:damaged);defer{try? f.close()};let offset=UInt64(m.offset+m.bytes/2)
        try f.seek(toOffset:offset);let one=try f.read(upToCount:1)!;try f.seek(toOffset:offset);try f.write(contentsOf:Data([one[0]^0xff]));try f.synchronize()
        let priorReads=r.verifiedReadCount
        do{_=try r.install([0,2,3],lease:l);throw CheckFailure.mismatch("corrupt owner installed")}
        catch CityFullCollisionStore.Failure.tile{}
        try require(r.verifiedReadCount==priorReads+1&&r.window(for:l)==old&&r.residentIDs==[0,1]&&r.metrics==oldMetrics&&r.accepts(old)&&r.storeInternalResidentIDs.isEmpty,"atomic corrupt mixed install")
        try require(try r.inspect(0,window:old)==oldRaw,"old authenticated content remains")
        do{_=try r.inspect(2,window:old);throw CheckFailure.mismatch("verified first missing owner leaked")}
        catch CitySourceCollisionReadOwner.Failure.missingOwner{}
        try f.seek(toOffset:offset);try f.write(contentsOf:one);try f.synchronize()
        let repaired=try r.install([0,2,3],lease:l)!
        try require(r.verifiedReadCount==priorReads+3&&r.residentIDs==[0,2,3] && !r.accepts(old)&&r.accepts(repaired),"retry rereads both missing owners, no stale prepared bytes")
        print("CITY_SOURCE_COLLISION_ATOMIC_PASS originalWindowPreserved=true partialVerifiedReads=1 corruptOwnerRefused=true retryMissingReads=2 foreignStoreRefused=true independentStoreCacheRefused=true")
    }
}
