import Foundation
@main @MainActor enum Archive137Checks{
    enum Failure:Error{case check(String)}
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func main()throws{
        let r=URL(fileURLWithPath:CommandLine.arguments[1]),p=r.appendingPathComponent("CityHeliosPhysicalAssetsX44"),h=r.appendingPathComponent("CityFullHeightStoreV1"),c=r.appendingPathComponent("CityFullCollisionStoreV1")
        let receipt=try CityMatchedCollisionAssetReceipt.load(physicalRoot:p)
        let a=try CityTileArchive(data:Data(contentsOf:p.appendingPathComponent("terrain-observed-137.json")),scope:.qualifiedAsterionObservedWestX51,heightRoot:h,matchedCollision:receipt)
        let old=try CityTileArchive(data:Data(contentsOf:p.appendingPathComponent("terrain-observed-134.json")),scope:.qualifiedAsterionObservedSouthX50,heightRoot:h,matchedCollision:receipt)
        try require(a.tileIDs.count==137&&a.staticCount==453&&a.streetCount==4570&&Set(a.tileIDs).subtracting(Set(old.tileIDs))==[110,111,112],"exact source set")
        let cache=try CityTileCache(archive:a,capacity:4),lease=cache.begin(),store=try CityFullCollisionStore(fileURL:c.appendingPathComponent("collision.bin"),manifestURL:c.appendingPathComponent("collision.json"))
        var st=0,street=0,heightWords=0,wallCells=0,streetCells=0
        for id in [110,111,112]{
            guard let w=try cache.admit([id],lease:lease)else{throw Failure.check("no new matched source window")}
            let raw=try store.verifiedTile(id),q=try w.readOnlyCollisionTile(id),t=try w.tile(id),(x,z)=CityTileGrid.origin(id)
            try require(raw==q&&q.staticNearby==t.staticNearby&&q.wallRows==t.wallRows&&q.contactBins==t.contactBins&&w.collisionTileIDs==w.tileIDs&&w.residentHeightBytes==6724,"single actual matched source owner")
            let reads=(a.seekReads,cache.collisionSeekReads)
            for s in raw.staticRecords{
                guard let b=a.staticCollider(s.serial),let source=s.orchidStem else{throw Failure.check("exact typed source stem")}
                try require(b.orchidStem==source&&b.kind=="sceneProp"&&b.top==s.top&&a.scope.extraSeal?.qualifiedOrchid(b,owner:id)==true&&old.staticCollider(b.serial)==nil,"sealed source heptagon identity")
                st+=1
            }
            for s in raw.streetRecords{
                try require(CityCollisionSourceProjection(source:raw).streetGeometry(s.id)==a.streetCollider(s.id),"exact original street record")
                street+=1
            }
            for j in 0..<41{for i in 0..<41{_=try t.heightWord(i:i,j:j);heightWords+=1}}
            for j in 0..<16{for i in 0..<16{try require(try w.wallCandidateIDs(x:x+(Double(i)+0.5)*7.5,z:z+(Double(j)+0.5)*7.5)==raw.wallCandidates(column:i,row:j),"exact wall mask order");wallCells+=1}}
            for j in 0..<6{for i in 0..<6{try require(try w.streetCandidateIDs(x:x+(Double(i)+0.5)*20,z:z+(Double(j)+0.5)*20)==raw.streetCandidates(column:i,row:j),"exact source street order");streetCells+=1}}
            try require(a.seekReads==reads.0&&cache.collisionSeekReads==reads.1&&a.matchedHeightStoreInternalIDs.isEmpty&&cache.collisionStoreInternalIDs.isEmpty,"no query I/O, no second residency")
        }
        try require(st==7&&street==80&&heightWords==5043&&wallCells==768&&streetCells==108,"all new source record/mask count")
        let owner=try CityContactOwner(archive:a,capacity:4),l=owner.begin();_=try owner.admit([110,111],lease:l)
        guard let b=a.staticCollider(1166),let s=b.orchidStem else{throw Failure.check("typed stem source")}
        let floor=try owner.floor(x:b.x,z:b.z,altitude:b.top+1,lease:l)
        try require(floor.kind == .terrain,"source original floor skip");try require(try owner.insideSolid(x:b.x,y:b.y+s.h*0.5,z:b.z,lease:l),"source rooted stem interior")
        try require(!(try owner.insideSolid(x:b.x+b.w*0.49,y:b.y+s.h*0.95,z:b.z+b.d*0.49,lease:l)),"exact source shape clears ordinary bounding box corner")
        do{_=try owner.stockWallContact(serial:1166,x:b.x,z:b.z,altitude:b.y+1,azimuth:0,lease:l);throw Failure.check("typed stem fell into ordinary stock contact")}catch CityContactError.unsupportedScope{}
        try require(owner.retire(l),"actual contact owner retire")
        print("OBSERVED137_ACTUAL_TYPED_ARCHIVE_CONTACT_PASS statics="+String(st)+" street="+String(street)+" heightWords="+String(heightWords)+" wallCells="+String(wallCells)+" streetCells="+String(streetCells)+" exactFloorSkip=true shapeNotBox=true noQueryIO=true noNewRenderer=true")
    }
}
