import Foundation
@main struct CollisionStoreChecks {
    struct Witness:Decodable {
        struct Tile:Decodable {
            let id,x,z,region,seed:Int
            let staticOwned,staticNearby,streetOwned:[Int],contactBins:[[Int]],wallRows:[UInt16]
            let pool:CityFullCollisionPool?,floorRamps:[Int]
        }
        let sourceRevision,sourceTree:String
        let tiles:[Tile],staticRecords:[CityFullStaticRecord],streetRecords:[CityFullStreetRecord],ramps:[CityFullCollisionRamp]
    }
    struct Directory:Decodable {
        struct Row:Decodable{let id,offset,bytes:Int}
        let tiles:[Row]
    }
    static func require(_ b:Bool,_ why:String) {if !b{fatalError(why)}}
    static func refuse(_ expected:CityFullCollisionStore.Failure,_ body:()throws->Void) {
        do{try body();fatalError("accepted invalid input: \(expected)")}
        catch let e as CityFullCollisionStore.Failure{require(e==expected,"incorrect refusal: \(e)")}
        catch{fatalError("unexpected failure: \(error)")}
    }
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let file=root.appendingPathComponent("collision.bin"),manifest=root.appendingPathComponent("collision.json")
        let witnessBytes=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2]))
        require(CityFullHeightDigest.hex(witnessBytes)==CityFullCollisionStore.sourceSHA,"wrong witness")
        let witness=try JSONDecoder().decode(Witness.self,from:witnessBytes)
        require(witness.staticRecords.count==1369 && witness.streetRecords.count==11310 && witness.ramps.count==7 && witness.tiles.count==324,"wrong inventory")
        let s=try CityFullCollisionStore(fileURL:file,manifestURL:manifest)
        require(s.verifiedReads==0 && s.residentEncodedBytes==0,"cold store loaded tiles")
        let borrow=try s.verifiedTile(0)
        require(s.verifiedReads==1 && s.residentIDs.isEmpty && borrow.id==0,"borrow must not install")
        refuse(.tile){_ = try s.verifiedTile(-1)}
        refuse(.tile){_ = try s.verifiedTile(324)}
        require(s.verifiedReads==1,"invalid ID did work")
        var distinctStatic=Set<Int>(),distinctStreet=Set<Int>(),distinctRamps=Set<Int>(),pools=Set<Int>()
        var maxCommitted=0,wallBins=0,streetBins=0,staticRows=0,streetRows=0
        for start in stride(from:0,to:324,by:4) {
            let ids=Array(start..<start+4)
            try s.install(ids)
            require(s.residentIDs==ids,"wrong installed window")
            maxCommitted=max(maxCommitted,s.residentEncodedBytes)
            for id in ids {
                let t=try s.tile(id),w=witness.tiles[id]
                require(t.id==w.id && t.x==w.x && t.z==w.z && t.region==w.region && t.seed==w.seed,"owner identity mismatch")
                require(t.staticOwned==w.staticOwned && t.staticNearby==w.staticNearby && t.wallRows==w.wallRows && t.streetOwned==w.streetOwned && t.contactBins==w.contactBins,"ordered membership mismatch: \(id)")
                for row in 0..<16{for col in 0..<16 {
                    let expected=(w.wallRows[row] & (UInt16(1)<<col) != 0 ? w.staticNearby:[])
                    require(t.wallCandidates(column:col,row:row)==expected,"wall bin mismatch");wallBins+=1
                }}
                for row in 0..<6{for col in 0..<6 {
                    require(t.streetCandidates(column:col,row:row)==w.contactBins[row*6+col],"street bin mismatch");streetBins+=1
                }}
                require(t.wallCandidates(column:16,row:0)==nil && t.streetCandidates(column:0,row:-1)==nil,"invalid bin")
                require(t.pool==w.pool && t.ramps.map(\.id)==w.floorRamps,"pool/ramp identity mismatch")
                if let p=t.pool{pools.insert(p.index)}
                for r in t.ramps{require(r.record==witness.ramps[r.id],"ramp geometry mismatch");distinctRamps.insert(r.id)}
                require(t.staticRecords==w.staticNearby.map{witness.staticRecords[$0]},"full static geometry mismatch")
                distinctStatic.formUnion(t.staticRecords.map(\.serial))
                staticRows+=t.staticRecords.count
                let expectedStreet=Set(w.streetOwned).union(w.contactBins.joined()).sorted()
                require(t.streetRecords==expectedStreet.map{witness.streetRecords[$0]},"street record mismatch: \(id)")
                // Optional values and each numeric word preserved; direct
                // source comparison uses JSONDecoder independently of pack.
                for (a,recordID) in zip(t.streetRecords,expectedStreet){
                    let b=witness.streetRecords[recordID]
                    let actual:[Double?]=[a.x,a.y,a.z,a.w,a.d,a.h,a.mass,a.sn,a.cs,a.queryRange,a.yaw,a.radius,a.gx,a.gz,a.seed,a.delay]
                    let expected:[Double?]=[b.x,b.y,b.z,b.w,b.d,b.h,b.mass,b.sn,b.cs,b.queryRange,b.yaw,b.radius,b.gx,b.gz,b.seed,b.delay]
                    require(actual.map{$0?.bitPattern}==expected.map{$0?.bitPattern},"street Float64 word mismatch")
                }
                distinctStreet.formUnion(t.streetRecords.map(\.id));streetRows+=t.streetRecords.count
            }
        }
        require(distinctStatic==Set(0..<1369) && distinctStreet==Set(0..<11310) && distinctRamps==Set(0..<7) && pools==Set(0..<5),"incomplete inventory")
        require(wallBins==82944 && streetBins==11664 && staticRows==1419 && streetRows==11352 && s.verifiedReads==325,"unexpected membership/read count")
        let reads=s.verifiedReads
        try s.install([323,322,321,320]);require(s.verifiedReads==reads,"reorder read")
        try s.install([0,1,320,321]);require(s.verifiedReads==reads+2,"overlap not reused")
        for _ in 0..<10_000{_ = try s.tile(0).streetCandidates(column:5,row:5)}
        require(s.verifiedReads==reads+2 && s.residentIDs==[0,1,320,321],"read on sampling")
        for bad in [[],[0,0],[0,1,2,3,4],[-1],[324]]{refuse(.window){try s.install(bad)}}
        require(s.residentIDs==[0,1,320,321] && s.verifiedReads==reads+2,"bad window mutated state")

        let dir=try JSONDecoder().decode(Directory.self,from:Data(contentsOf:manifest))
        let original=try Data(contentsOf:file)
        let tmp=root.appendingPathComponent("negative-\(UUID().uuidString)",isDirectory:true)
        try FileManager.default.createDirectory(at:tmp,withIntermediateDirectories:false)
        defer{try? FileManager.default.removeItem(at:tmp)}
        let corrupt=tmp.appendingPathComponent("collision.bin"),badManifest=tmp.appendingPathComponent("collision.json")
        var altered=original;altered[0]^=1;try altered.write(to:corrupt)
        refuse(.header){_ = try CityFullCollisionStore(fileURL:corrupt,manifestURL:manifest)}
        try original.dropLast().write(to:corrupt)
        refuse(.size){_ = try CityFullCollisionStore(fileURL:corrupt,manifestURL:manifest)}
        var alteredManifest=try Data(contentsOf:manifest);alteredManifest[0]^=1;try alteredManifest.write(to:badManifest)
        refuse(.manifest){_ = try CityFullCollisionStore(fileURL:file,manifestURL:badManifest)}
        try original.write(to:corrupt)
        let fault=try CityFullCollisionStore(fileURL:corrupt,manifestURL:manifest)
        try fault.install([0,1]);let before=try fault.tile(0)
        let writer=try FileHandle(forWritingTo:corrupt)
        let offset=dir.tiles[7].offset+dir.tiles[7].bytes-1
        try writer.seek(toOffset:UInt64(offset));try writer.write(contentsOf:Data([original[offset]^1]));try writer.close()
        refuse(.tile){try fault.install([0,6,7])}
        let after=try fault.tile(0)
        require(fault.residentIDs==[0,1] && before==after && fault.verifiedReads==3,"partial failed swap committed")
        refuse(.tile){_ = try fault.tile(6)}
        let peak=s.peakTransientEncodedBytes
        require(maxCommitted<=4*CityFullCollisionStore.maxTileBytes && peak<=8*CityFullCollisionStore.maxTileBytes,"payload bound")
        s.retire();fault.retire()
        require(s.residentIDs.isEmpty && fault.residentEncodedBytes==0,"retirement")
        print("ASHLEY_CITY_FULL_COLLISION_STORAGE_PASS tiles=324 static=1369 street=11310 ramps=7 pools=5 staticRows=\(staticRows) streetRows=\(streetRows) wallBins=\(wallBins) streetBins=\(streetBins) allWords=true atomic=true overlapReadCount=2 sampleReads=0 maxCommittedSerializedBytes=\(maxCommitted) peakTransientSerializedBytes=\(peak) verifiedReadMS=\(Double(s.verifiedReadNS)/1e6) gameplayAdmission=false physicalDevice=false")
    }
}
