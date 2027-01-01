import Foundation
@main struct ProjectionChecks {
    struct Witness:Decodable {
        struct Row:Decodable {let id:Int,x,z,altitude,y,gx,gz:Double,kind:String,key:Int,inside,insideMargin:Bool}
        struct Tile:Decodable {let id:Int,wallRows:[UInt16],contactBins:[[Int]]}
        let sourceRevision,sourceTree:String,rows:[Row],tiles:[Tile]
    }
    static func require(_ yes:Bool,_ why:String){if !yes{fatalError(why)}}
    static func describe(_ k:CitySupportKind)->(String,Int) {
        switch k{case .terrain:return ("terrain",-1);case .pool(let id):return ("pool",id);case .solid(let id):return ("solid",id);case .mouthRail(let id):return ("mouthRail",id)}
    }
    static func ownerHalo(_ x:Double,_ z:Double)throws->[Int]{
        var ids=Set<Int>();for dx in [-9.0,9.0]{for dz in [-9.0,9.0]{ids.insert(try CityTileGrid.owner(x+dx,z+dz))}}
        return ids.sorted()
    }
    @MainActor static func main()throws {
        let cRoot=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true),hRoot=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
        let prior=URL(fileURLWithPath:CommandLine.arguments[3]),source=URL(fileURLWithPath:CommandLine.arguments[4]),report=URL(fileURLWithPath:CommandLine.arguments[5])
        let store=try CityFullCollisionStore(fileURL:cRoot.appendingPathComponent("collision.bin"),manifestURL:cRoot.appendingPathComponent("collision.json"))
        let height=try CityFullHeightStore(fileURL:hRoot.appendingPathComponent("height.bin"),manifestURL:hRoot.appendingPathComponent("height.json"))
        let ground=try CityFullGroundSampler(store:height,bendsURL:hRoot.appendingPathComponent("bends.bin"))
        let old=try CityTileArchive.load(from:prior,scope:.qualifiedAsterionDamageX45)
        // Test harness only: actual existing physical owner, NOT part of
        // projection or future Stage design.
        let contact=try CityContactOwner(archive:old,capacity:4),lease=contact.begin()
        let oldIDs=Set(old.tileIDs)
        let w=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:source))
        require(w.sourceRevision==CityTileGrid.sourceRevision && w.sourceTree==CityTileGrid.sourceTree && w.tiles.count==324,"wrong witness")
        let rowsByID=Dictionary(grouping:w.rows,by:{ $0.id })
        var audits=[CityCollisionSourceProjection.Audit](),wallCount=0,streetCount=0,heightWords=0,oldFloorCount=0,sourceFloorCount=0,refused=0,oldStatic=0,oldStreet=0
        var compatible=Set<Int>(),comparedOld=Set<Int>(),poolCounts=[Int:Int](),maxResidual:Double=0
        for id in 0..<324 {
            let raw=try store.verifiedTile(id),p=CityCollisionSourceProjection(source:raw),a=p.audit()
            audits.append(a)
            if a.floorCompatible{compatible.insert(id)}
            require(a.priorOwner==oldIDs.contains(id),"prior owner identity")
            let meta=w.tiles[id]
            require(meta.id==id && meta.wallRows==raw.wallRows && meta.contactBins==raw.contactBins,"source broadphase metadata")
            for z in 0..<16{for x in 0..<16{
                let wx=Double(raw.x)+(Double(x)+0.5)*7.5,wz=Double(raw.z)+(Double(z)+0.5)*7.5
                let before=meta.wallRows[z]&(UInt16(1)<<x) != 0 ? raw.staticNearby:[]
                let v=try p.wallCandidates(x:wx,z:wz),wrapped=try p.wallCandidates(x:wx+2160,z:wz-2160)
                require(v==before && wrapped==v,"wall query mismatch");wallCount+=1
            }}
            for z in 0..<6{for x in 0..<6{
                let wx=Double(raw.x)+(Double(x)+0.5)*20,wz=Double(raw.z)+(Double(z)+0.5)*20
                let v=try p.streetCandidates(x:wx,z:wz),wrapped=try p.streetCandidates(x:wx-2160,z:wz+2160)
                require(v==meta.contactBins[z*6+x] && wrapped==v,"street query mismatch");streetCount+=1
            }}
            if oldIDs.contains(id) {
                guard let window=try contact.admit([id],lease:lease)else{fatalError("legacy owner")}
                let tile=try window.tile(id)
                require(tile.staticOwned==raw.staticOwned && tile.staticNearby==raw.staticNearby && tile.wallRows==raw.wallRows && tile.streetOwned==raw.streetOwned && tile.contactBins==raw.contactBins && tile.floorRamps==raw.ramps.map(\.id),"legacy ordered membership")
                require(tile.pool?.index==raw.pool?.index && tile.pool?.x==raw.pool?.x && tile.pool?.y==raw.pool?.y && tile.pool?.z==raw.pool?.z && tile.pool?.r==raw.pool?.r,"pool projection mismatch")
                for id in raw.staticNearby {
                    require(old.staticCollider(id)==p.staticGeometry(id) && p.staticGeometry(id) != nil,"old static descriptor mismatch");oldStatic+=1
                }
                for o in raw.streetRecords {
                    require(old.streetCollider(o.id)==p.streetGeometry(o.id),"old street descriptor mismatch");oldStreet+=1
                }
                let hr=try height.verifiedTile(id)
                for r in 0..<41{for c in 0..<41{
                    let n=(r*41+c)*4
                    let ref=hr.withUnsafeBytes{UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:n,as:UInt32.self))}
                    let actual=try tile.heightWord(i:c,j:r);require(ref==actual,"old height word");heightWords+=1
                }}
            }
            for row in rowsByID[id] ?? [] {
                if !a.floorCompatible {
                    do{_ = try p.support(x:row.x,z:row.z,altitude:row.altitude,elevation:{_,_ in fatalError("unsupported floor consulted height")});fatalError("unsupported floor accepted")}
                    catch CityCollisionSourceProjection.Failure.unsupportedFloor {}
                    refused+=1;continue
                }
                try ground.prepare(x:row.x,z:row.z)
                let elev:CityCollisionSourceProjection.Elevation={x,z in try ground.elevation(x:x,z:z)}
                let result=try p.support(x:row.x,z:row.z,altitude:row.altitude,elevation:elev)
                let (kind,key)=describe(result.kind)
                let residual=max(abs(result.y-row.y),max(abs(result.gx-row.gx),abs(result.gz-row.gz)))
                require(kind==row.kind && key==row.key && residual<=1e-10,"original floor parity at \(id) \(row.x),\(row.z) \(kind),\(key) vs \(row.kind),\(row.key) residual \(residual)")
                maxResidual=max(maxResidual,residual);sourceFloorCount+=1
                if kind=="pool"{poolCounts[key,default:0]+=1}
                let inside=try p.insideSolid(x:row.x,y:row.altitude,z:row.z,elevation:elev),margin=try p.insideSolid(x:row.x,y:row.altitude,z:row.z,margin:2.5,elevation:elev)
                require(inside==row.inside && margin==row.insideMargin,"source occupancy parity at \(id)")
                let halo=try ownerHalo(row.x,row.z)
                if oldIDs.contains(id),halo.allSatisfy({oldIDs.contains($0)}) {
                    _=try contact.admit(halo,lease:lease)
                    let existing=try contact.floor(x:row.x,z:row.z,altitude:row.altitude,lease:lease)
                    let existingInside=try contact.insideSolid(x:row.x,y:row.altitude,z:row.z,lease:lease)
                    let existingMargin=try contact.insideSolid(x:row.x,y:row.altitude,z:row.z,margin:2.5,lease:lease)
                    require(existing==result && existingInside==inside && existingMargin==margin,"legacy floor/inside mismatch")
                    oldFloorCount+=1;comparedOld.insert(id)
                }
            }
        }
        require(comparedOld==oldIDs && heightWords==38*1681,"all prior owner comparisons")
        require(wallCount==82944 && streetCount==11664 && refused+sourceFloorCount==w.rows.count,"query inventory")
        require(poolCounts.keys.sorted()==[0,1,3,4],"exact generic 4 pools x ramp tile153 intentionally refused")
        require(audits[166].floorBlockers.contains("dawn-octagon-floor") && audits[153].floorBlockers.contains("ramp-floor") && audits[184].floorBlockers.contains("mouth-top:ridge1") && audits[207].floorBlockers.contains("mouth-top:ridge11"),"missing user-boundary refusal")
        require(audits[115].adjacentCandidate && audits[115].streetCohorts==["cone","crates"],"lowest-risk candidate drift")
        let out=try JSONEncoder().encode(audits);try out.write(to:report)
        print("ASHLEY_CITY_COLLISION_PROJECTION_PASS wallBins=\(wallCount) streetBins=\(streetCount) floorCompatibleTiles=\(compatible.count) originalFloor=\(sourceFloorCount) occupancyChecks=\(sourceFloorCount*2) unsupportedRefusals=\(refused) priorTiles=\(comparedOld.count) priorHeightWords=\(heightWords) priorStaticMembership=\(oldStatic) priorStreetMembership=\(oldStreet) priorFloor=\(oldFloorCount) poolIndices=\(poolCounts.keys.sorted()) maxResidual=\(maxResidual) gameplayAdmission=false")
    }
}
