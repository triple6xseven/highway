import Foundation
@main @MainActor enum North118Checks {
    static func require(_ yes:Bool,_ what:@autoclosure ()->String){if !yes{fatalError(what())}}
    static func word(_ d:Data,_ i:Int)->UInt32{
        d.withUnsafeBytes{UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:i*4,as:UInt32.self))}
    }
    static func main()throws{
        let a=CommandLine.arguments;require(a.count==6,"catalogue collisionRoot heightRoot old41 old48")
        let bytes=try Data(contentsOf:URL(fileURLWithPath:a[1])),catalogue=try CityNorth118Capabilities(data:bytes),collision=URL(fileURLWithPath:a[2]),height=URL(fileURLWithPath:a[3])
        let store=try CityFullCollisionStore(fileURL:collision.appendingPathComponent("collision.bin"),manifestURL:collision.appendingPathComponent("collision.json"))
        let heightStore=try CityFullHeightStore(fileURL:height.appendingPathComponent("height.bin"),manifestURL:height.appendingPathComponent("height.json"))
        let old41=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[4])),scope:.qualifiedAsterionCombinedX47,heightRoot:height)
        let old48=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[5])),scope:.qualifiedAsterionWaveX48,heightRoot:height)
        require(old41.tileIDs.count==41&&old41.staticCount==172&&old41.streetCount==1519&&old48.tileIDs.count==48&&old48.staticCount==194&&old48.streetCount==1797,"unchanged existing archives")
        let cache41=try CityTileCache(archive:old41,capacity:4),lease41=cache41.begin(),cache48=try CityTileCache(archive:old48,capacity:4),lease48=cache48.begin()
        var verified=[Int:CityNorth118Capabilities.VerifiedOwner](),sRecords=Set<Int>(),pRecords=Set<Int>(),static41=Set<Int>(),street41=Set<Int>(),static48=Set<Int>(),street48=Set<Int>(),oldHeight41=0,oldHeight48=0,oldTile41=0,oldTile48=0,maskCells=0,maskPositive=0
        for row in catalogue.ownersInReview {
            let v=try catalogue.verifyOwner(row.id,collision:store,height:heightStore)
            require(v.source.id==row.id&&verified.updateValue(v,forKey:row.id)==nil,"source authenticated owner")
            sRecords.formUnion(v.source.staticNearby);pRecords.formUnion(v.source.streetOwned);pRecords.formUnion(v.source.contactBins.joined())
            let mask=try CitySourceWallBroadphase(source:v.source)
            require(mask.rows==row.wallRows&&mask.nearby==row.staticNearby,"original source negative wall mask")
            for j in 0..<16{for i in 0..<16 {let ids=try mask.candidates(x:Double(row.x)+7.5*(Double(i)+0.5),z:Double(row.z)+7.5*(Double(j)+0.5))
                let ref=row.wallRows[j]&(UInt16(1)<<i) != 0 ? row.staticNearby:[]
                require(ids==ref,"source candidate ordering");maskCells+=1;if !ids.isEmpty{maskPositive+=1}
            }}
            if row.prior != .northPending {
                guard let window=try cache48.admit([row.id],lease:lease48)else{fatalError("existing48 owner unavailable")}
                let tile=try window.tile(row.id);oldTile48+=1
                require(tile.staticOwned==v.source.staticOwned&&tile.staticNearby==v.source.staticNearby&&tile.wallRows==v.source.wallRows&&tile.streetOwned==v.source.streetOwned&&tile.contactBins==v.source.contactBins,"existing48 typed source metadata")
                for j in 0..<41{for i in 0..<41{require(try tile.heightWord(i:i,j:j)==word(v.height,j*41+i),"unchanged48 exact height");oldHeight48+=1}}
                for b in v.source.staticRecords{let prior=old48.staticCollider(b.serial)!;require(prior.serial==b.serial&&prior.kind==b.kind.rawValue&&prior.area==b.area&&[prior.x,prior.y,prior.z,prior.w,prior.d,prior.h,prior.top].map(\.bitPattern)==[b.x,b.y,b.z,b.w,b.d,b.h,b.top].map(\.bitPattern),"old48 projected static exact");static48.insert(b.serial)}
                for b in v.source.streetRecords{let prior=old48.streetCollider(b.id)!;require(prior.id==b.id&&prior.kind==b.kind.rawValue&&prior.sound==b.sound.rawValue&&[prior.x,prior.y,prior.z,prior.w,prior.d,prior.h,prior.mass,prior.sn,prior.cs,prior.queryRange].map(\.bitPattern)==[b.x,b.y,b.z,b.w,b.d,b.h,b.mass,b.sn,b.cs,b.queryRange].map(\.bitPattern)&&prior.yaw==b.yaw&&prior.radius==b.radius&&prior.gx==b.gx&&prior.gz==b.gz&&prior.seed==b.seed&&prior.delay==b.delay&&prior.zone==b.zone&&prior.across==b.across&&prior.sibling==b.sibling,"old48 original street identity");street48.insert(b.id)}
                if row.prior == .combined41 {
                    guard let prior=try cache41.admit([row.id],lease:lease41)else{fatalError("existing41 owner unavailable")}
                    let t=try prior.tile(row.id);oldTile41+=1
                    require(t.staticOwned==tile.staticOwned&&t.staticNearby==tile.staticNearby&&t.wallRows==tile.wallRows&&t.streetOwned==tile.streetOwned&&t.contactBins==tile.contactBins&&t.pool==tile.pool&&t.floorRamps==tile.floorRamps,"existing41 and48 identical typed metadata")
                    for j in 0..<41{for i in 0..<41{require(try t.heightWord(i:i,j:j)==tile.heightWord(i:i,j:j),"old decoded exact heights");oldHeight41+=1}}
                    for q in t.staticNearby{require(old41.staticCollider(q)==old48.staticCollider(q),"prior static immutable");static41.insert(q)}
                    for q in Set(t.streetOwned).union(t.contactBins.joined()){require(old41.streetCollider(q)==old48.streetCollider(q),"prior street immutable");street41.insert(q)}
                }
            }
        }
        require(verified.count==118&&sRecords.count==439&&pRecords.count==4158&&static41.count==172&&street41.count==1519&&static48.count==194&&street48.count==1797&&oldTile41==41&&oldTile48==48&&oldHeight41==68921&&oldHeight48==80688&&maskCells==30208,"exact full new/old inventory counts")
        require(cache41.retire(lease41)&&cache48.retire(lease48),"previous leases retired")
        // Authenticated source reference identity and exact flags; source
        // owners outside this proposed domain must not become drive owners.
        var totalStat=0,totalStreet=0,ordinary=0,flagged=0,nulls=0,towers=0,wave=0,refused=0,markers=0,palms=0,previousStreet=0,otherStreet=0
        let actualNullProof=Set(CityNullRockProof.records.map(\.serial))
        for q in catalogue.staticReviewRows {
            let owner=verified[q.owner]!,b=owner.source.staticRecords.first{$0.serial==q.serial}!
            require(try owner.source.staticOwned.contains(q.serial)&&q.matches(b),"exact owner record and geometry flags");totalStat+=1
            for ref in q.refs {
                if let v=verified[ref] {require(try catalogue.staticReference(q.serial,from:ref)?.owner==q.owner&&v.source.staticRecords.first{$0.serial==q.serial}==b,"exact same referenced source static record")}
                else {let other=try store.verifiedTile(ref);require(other.staticRecords.first{$0.serial==q.serial}==b,"static source reference beyond planning domain")}
            }
            switch q.review {
            case .wave48FaceReceipt:wave+=1;require(old48.staticCollider(q.serial) != nil,"previous wave48 receipt")
            case .towerFacePrimitive:towers+=1;require(q.kind=="tower"&&q.flags.isEmpty&&old48.staticCollider(q.serial)==nil,"exact pending tower")
            case .nullRockComponent:nulls+=1;require(actualNullProof.contains(q.serial)&&q.kind=="rock"&&old48.staticCollider(q.serial)==nil,"proved null record exact")
            case .ordinaryRectComponent:ordinary+=1;require(q.flags.isEmpty&&old48.staticCollider(q.serial)==nil,"ordinary pending exact ID")
            case .flaggedRectPlacementSkip:flagged+=1;require(q.flags.count==1&&q.kind=="sceneProp"&&old48.staticCollider(q.serial)==nil,"flagged raw record exact")
            }
        }
        for q in catalogue.streetReviewRows {
            let own:CityFullCollisionTile
            if let v=verified[q.owner]{own=v.source}else{own=try store.verifiedTile(q.owner)}
            guard let b=own.streetRecords.first(where:{$0.id==q.id})else{fatalError("missing exact source owned street")}
            require(try own.streetOwned.contains(q.id)&&q.matches(b),"exact owned street identity");totalStreet+=1
            for ref in q.refs {
                if let v=verified[ref] {require(try catalogue.streetReference(q.id,from:ref)?.owner==q.owner&&v.source.streetRecords.first{$0.id==q.id}==b,"exact same referenced street record")}
                else{let other=try store.verifiedTile(ref);require(other.streetRecords.first{$0.id==q.id}==b,"outside source reference exact, not drive scope")}
            }
            switch q.review {
            case .contactRefused:refused+=1;require(["cone","crates","urn"].contains(q.kind),"true unqualified street contact category")
            case .invisibleLocalMarker:markers+=1;require(q.kind=="post","original local marker skip")
            case .wave48PalmReceipt:palms+=1;require(old48.streetCollider(q.id) != nil,"old wave48 palm")
            case .wave48PrimitiveReceipt:previousStreet+=1;require(old48.streetCollider(q.id) != nil,"old48 source member")
            case .existingPrimitiveCandidate:otherStreet+=1;require(old48.streetCollider(q.id)==nil,"pending exact source identity")
            }
        }
        let counts:[Int]=[totalStat,totalStreet,ordinary,flagged,nulls,towers,wave,refused,markers,palms,previousStreet,otherStreet]
        require(counts==[267,2639,63,18,23,141,22,439,27,5,234,1934],"typed review partition")
        require(try catalogue.staticReference(9,from:25)?.owner==26&&catalogue.staticReference(9,from:46)==nil,"not generic same-kind admission")
        require(try catalogue.streetReference(7986,from:85)?.owner==84&&catalogue.streetReference(7982,from:103)?.owner==102,"outside source ownership retained")
        do{_=try catalogue.verifyOwner(84,collision:store,height:heightStore);fatalError("external street owner silently admitted")}catch CityNorth118Capabilities.Failure.unlistedOwner{}
        var modified=bytes;modified[modified.startIndex+10] ^= 1
        do{_=try CityNorth118Capabilities(data:modified);fatalError("descriptor byte tamper accepted")}catch CityNorth118Capabilities.Failure.seal{}
        // Directly verify that wrong linear comparisons can look numerically
        // valid and remain false topology. Verify all real selected height
        // seams, including a true same-row wrap, with the original words.
        var seamWords=0,wraps=0
        for e in catalogue.heightSeams {
            let left=verified[e.a]!.height,right=verified[e.b]!.height
            for i in 0..<41 {
                let a=e.axis=="E" ? i*41+40:40*41+i,b=e.axis=="E" ? i*41:i
                require(word(left,a)==word(right,b),"actual source height seam");seamWords+=1
            }
            if e.wrap {require(e.a==143&&e.b==126,"true modular wrap");wraps+=1}
        }
        for e in catalogue.misleadingLinearAdjacency {
            require(e[0]%18==17&&e[1]==e[0]+1 && !catalogue.heightSeams.contains(where:{$0.a==e[0]&&$0.b==e[1]}),"false cross-row neighbor")
            var diff=0;for i in 0..<41{if word(verified[e[0]]!.height,i*41+40) != word(verified[e[1]]!.height,i*41){diff+=1}}
            require(diff==e[2],"false adjacency may match data")
        }
        require(seamWords==7790&&wraps==1&&catalogue.originalSampledLanes.count==130&&heightStore.residentIDs.isEmpty&&store.residentIDs.isEmpty,"catalogue no second resident cache")
        print("NORTH118_CATALOGUE_PASS owners=118 newVs41=77 newVs48=70 static=439 street=4158 sourceStaticRules=267 sourceStreetRules=2639 old41=\(static41.count)/\(street41.count)/\(oldHeight41) old48=\(static48.count)/\(street48.count)/\(oldHeight48) sourceMaskCells=\(maskCells) positiveMaskCells=\(maskPositive) sourceHeightSeamWords=\(seamWords) trueWrap=\(wraps) falseLinear=2 sampledRoadLanes=130 externalStreetOwnerRefs=3 flagged=18 refusedStreetContacts=439 actualOldScopesUnchanged=true descriptorTamperRejected=true noActivation=true")
    }
}
