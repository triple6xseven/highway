import Foundation
@main @MainActor enum ArchiveCheck {
    enum Failure:Error {case check(String)}
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.check(label)};return x}
    static func expectReject(_ label:String,_ read:()throws->Void)throws{
        do{try read()}catch{if error is Failure{throw error};return};throw Failure.check("expected rejection \(label)")
    }
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1]),physical=root.appendingPathComponent("CityHeliosPhysicalAssetsX44"),height=root.appendingPathComponent("CityFullHeightStoreV1")
        let old=try CityTileArchive(data:Data(contentsOf:physical.appendingPathComponent("terrain-asterion-48.json")),scope:.qualifiedAsterionWaveX48,heightRoot:height)
        let receipt=try CityMatchedCollisionAssetReceipt.load(physicalRoot:physical)
        let archive=try CityTileArchive(data:Data(contentsOf:physical.appendingPathComponent("terrain-observed-91.json")),scope:.qualifiedAsterionObserved91X49,heightRoot:height,matchedCollision:receipt)
        try require(archive.tileIDs.count==91&&archive.staticCount==350&&archive.streetCount==3275&&archive.seekReads==91&&archive.archiveHeightBytes==0,"actual exact archive")
        try archiveSamples(archive,height:height,prior:old)
        // Actual original floorAt selects pier11 at top, and stock wall
        // geometry overlaps its right face. Read/admission does not waive
        // new static response or slab support in the qualification graph.
        let owner=try CityContactOwner(archive:archive,capacity:4),lease=owner.begin()
        let window=try need(try owner.admit([46],lease:lease),"actual new46 matched contact window")
        let y=try window.baseHeight(x:146.8,z:-780)
        try require(y == -9.260596084594725,"actual original terrain at pier face")
        let floor=try owner.floor(x:146.8,z:-780,altitude:y,lease:lease)
        try require(floor.kind == .terrain&&floor.y==y,"exact original off-slab floor")
        let hit=try need(try owner.stockWallContact(serial:11,x:146.8,z:-780,altitude:y,azimuth:0,lease:lease),"real new pier wall overlap")
        try require(hit.serial==11 && archive.scope.extraSeal?.observedLocalStatic(try need(archive.staticCollider(11),"exact pier"),owner:46)==true,"contact witness exists but new response gated")
        do{_=try owner.floor(x:139,z:-780,altitude:1,lease:lease);throw Failure.check("unqualified slab support accepted")}
        catch CityContactError.unsupportedScope{}
        try require(owner.accepts(window),"slab refusal leaves exact current contact window")
        try require(owner.retire(lease) && !owner.accepts(window),"actual contact retirement")
        print("OBSERVED91_SOURCE_NEW_SLAB_GUARD_PASS candidatePier=11 sourceTop=1 actualWallGeometry=true unsupportedSlabRefused=true sameWindow=true")
    }
    // Pure archive/cache witness only. Independent original binary height
    // bytes and authenticated raw collision values; do not create a Stage or
    // pretend scattered archive admission is a gameplay trajectory.
    static func archiveSamples(_ archive:CityTileArchive,height:URL,prior:CityTileArchive)throws{
        let h=try Data(contentsOf:height.appendingPathComponent("height.bin"))
        let c=try CityTileCache(archive:archive,capacity:4),lease=c.begin()
        var heightWords=0,wallSamples=0,streetSamples=0,staticRecords=0,streetRecords=0
        for id in archive.tileIDs{
            let w=try need(try c.admit([id],lease:lease),"matched source data window")
            let tile=try w.tile(id),raw=try w.readOnlyCollisionTile(id),(x,z)=CityTileGrid.origin(id)
            try require(c.accepts(w)&&w.collisionTileIDs==[id]&&w.tileIDs==[id]&&w.residentHeightBytes==6724&&raw.staticNearby==tile.staticNearby&&raw.wallRows==tile.wallRows&&raw.contactBins==tile.contactBins&&raw.ramps.map(\.id)==tile.floorRamps,"exact physical archive identity")
            let io=(archive.seekReads,c.collisionSeekReads)
            for j in 0..<41{for i in 0..<41{
                let k=16+id*6724+(j*41+i)*4
                let v=UInt32(h[k])|UInt32(h[k+1])<<8|UInt32(h[k+2])<<16|UInt32(h[k+3])<<24
                try require(try tile.heightWord(i:i,j:j)==v,"source height word id \(id)");heightWords+=1
            }}
            for j in 0..<16{for i in 0..<16{
                try require(try w.wallCandidateIDs(x:x+(Double(i)+0.5)*7.5,z:z+(Double(j)+0.5)*7.5)==raw.wallCandidates(column:i,row:j),"ordered source wall query");wallSamples+=1
            }}
            for j in 0..<6{for i in 0..<6{
                try require(try w.streetCandidateIDs(x:x+(Double(i)+0.5)*20,z:z+(Double(j)+0.5)*20)==raw.streetCandidates(column:i,row:j),"ordered source street query");streetSamples+=1
            }}
            let projection=CityCollisionSourceProjection(source:raw)
            for r in raw.staticRecords{try require(projection.observed91MatchedGeometry(r.serial)==archive.staticCollider(r.serial),"exact geometry and source flags");if prior.tileIDs.contains(id){try require(prior.staticCollider(r.serial)==archive.staticCollider(r.serial),"old48 same static")};staticRecords+=1}
            for r in raw.streetRecords{try require(projection.streetGeometry(r.id)==archive.streetCollider(r.id),"exact source street geometry");if prior.tileIDs.contains(id){try require(prior.streetCollider(r.id)==archive.streetCollider(r.id),"old48 same street")};streetRecords+=1}
            try require(archive.seekReads==io.0&&c.collisionSeekReads==io.1&&archive.matchedHeightStoreInternalIDs.isEmpty&&c.collisionStoreInternalIDs.isEmpty,"read queries no IO/cache")
        }
        let last=try need(c.window(for:lease),"actual final cache"),m=c.metrics,io=(archive.seekReads,c.collisionSeekReads)
        try expectReject("unknown owner") {_=try c.admit([0],lease:lease)}
        try require(c.accepts(last)&&c.metrics==m&&archive.seekReads==io.0&&c.collisionSeekReads==io.1,"atomic unknown owner refusal")
        let stale=lease;_=c.begin();try require(try c.admit([0],lease:stale)==nil,"stale lease returns no owner")
        try require(heightWords==91*1681&&wallSamples==91*256&&streetSamples==91*36,"all original source samples")
        print("OBSERVED91_ARCHIVE_ALL_SAMPLES_PASS owners=91 heights=\(heightWords) wallCells=\(wallSamples) streetCells=\(streetSamples) staticRefs=\(staticRecords) streetRefs=\(streetRecords) heightReads=\(io.0) collisionReads=\(io.1) old48Exact=true missingStaleAtomic=true noQueryIO=true noDriveGrant=true")
    }
}
