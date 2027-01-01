import Foundation
@main struct RouteChecks {
    struct Witness:Decodable {
        struct Spawn:Decodable{let x,z,azimuth:Double}
        struct Row:Decodable{
            struct State:Decodable{
                let x,z,y,a,mx,mz,yaw,s:Double,ground:String, hits:Int, reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int
            }
            let command:PassAssistCommand,state:State
        }
        let spawn:Spawn,owners:[Int],firstEntry,returnTick:Int,rows:[Row]
    }
    static func require(_ yes:Bool,_ why:String){if !yes{fatalError(why)}}
    static func kind(_ floor:CityFloorSupport)->String{
        switch floor.kind{case .terrain:return "terrain";case .pool(let id):return "pool:"+String(id);case .solid(let id):return "solid:"+String(id);case .mouthRail(let id):return "rail:"+String(id)}
    }
    @MainActor static func main()throws {
        let args=Array(CommandLine.arguments.dropFirst())
        require(args.count==6,"prior candidate heights collision assets route")
        let priorBytes=try Data(contentsOf:URL(fileURLWithPath:args[0])),candidateBytes=try Data(contentsOf:URL(fileURLWithPath:args[1]))
        let heights=URL(fileURLWithPath:args[2]),collision=URL(fileURLWithPath:args[3]),assets=URL(fileURLWithPath:args[4]),route=URL(fileURLWithPath:args[5])
        let old=try CityTileArchive(data:priorBytes,scope:.qualifiedAsterionDamageX45,heightRoot:heights)
        let candidate=try CityTileArchive(data:candidateBytes,scope:.hostNorth115,heightRoot:heights)
        require(old.tileIDs==CityTileGrid.damageIDs && candidate.tileIDs==CityTileGrid.hostNorth115IDs && Set(candidate.tileIDs).subtracting(old.tileIDs)==[115],"nonmonotonic domain")
        require(old.staticCount==candidate.staticCount && candidate.streetCount-old.streetCount==23 && candidate.archiveHeightBytes==0,"incorrect record/height transport")
        for (bytes,scope) in [(priorBytes,CityPhysicalArchiveScope.hostNorth115),(candidateBytes,CityPhysicalArchiveScope.qualifiedAsterionDamageX45)]{
            do{_ = try CityTileArchive(data:bytes,scope:scope,heightRoot:heights);fatalError("cross-scope accepted")}
            catch CityTileError.invalidPayload{}catch CityTileError.unsupportedSource{}
        }
        var corrupt=candidateBytes;corrupt[corrupt.count/2]^=1
        do{_ = try CityTileArchive(data:corrupt,scope:.hostNorth115,heightRoot:heights);fatalError("tampered archive accepted")}
        catch CityTileError.unsupportedSource{}
        // Both prior and new graph consume exactly authenticated full-store
        // source values. All comparison caches test-only, retired before drive.
        let packed=try CityFullCollisionStore(fileURL:collision.appendingPathComponent("collision.bin"),manifestURL:collision.appendingPathComponent("collision.json"))
        let oldCache=try CityTileCache(archive:old,capacity:4),newCache=try CityTileCache(archive:candidate,capacity:4)
        let a=oldCache.begin(),b=newCache.begin()
        var priorWords=0,sourceStreet=0
        for id in candidate.tileIDs{
            let src=try packed.verifiedTile(id),projection=CityCollisionSourceProjection(source:src)
            guard let fresh=try newCache.admit([id],lease:b)else{fatalError("new cache")}
            let tile=try fresh.tile(id)
            require(tile.staticOwned==src.staticOwned && tile.staticNearby==src.staticNearby && tile.streetOwned==src.streetOwned && tile.contactBins==src.contactBins && tile.wallRows==src.wallRows,"packed membership mismatch")
            for s in src.staticNearby{require(candidate.staticCollider(s)==projection.staticGeometry(s) && projection.staticGeometry(s) != nil,"packed static projection")}
            for s in src.streetRecords{require(candidate.streetCollider(s.id)==projection.streetGeometry(s.id),"packed street projection");sourceStreet+=1}
            if old.tileIDs.contains(id),let before=try oldCache.admit([id],lease:a){
                let oldTile=try before.tile(id)
                require(oldTile.staticOwned==tile.staticOwned && oldTile.streetOwned==tile.streetOwned && oldTile.staticNearby==tile.staticNearby && oldTile.wallRows==tile.wallRows && oldTile.contactBins==tile.contactBins && oldTile.floorRamps==tile.floorRamps && oldTile.pool==tile.pool,"old tile changed")
                for r in 0..<41{for c in 0..<41{
                    let x=try oldTile.heightWord(i:c,j:r),y=try tile.heightWord(i:c,j:r)
                    require(x==y,"old height changed");priorWords+=1
                }}
            }
        }
        // Real cache transaction with four admitted source tiles and then
        // a real swap to the new seam, with old lease invalidation.
        guard let four=try newCache.admit([132,133,150,151],lease:b)else{fatalError("four")}
        require(newCache.residentHeightBytes==4*6724 && newCache.accepts(four),"four-tile bound")
        guard let seam=try newCache.admit([115,133],lease:b)else{fatalError("seam")}
        require(!newCache.accepts(four) && newCache.accepts(seam) && newCache.residentHeightBytes==2*6724,"stale window")
        let north=try seam.tile(115),south=try seam.tile(133)
        for i in 0..<41 {let x=try north.heightWord(i:i,j:40),y=try south.heightWord(i:i,j:0);require(x==y,"height seam")}
        do{_=try newCache.admit([114,115,133],lease:b);fatalError("unsupported neighbour entered")}
        catch CityTileError.invalidWindow{}
        require(newCache.accepts(seam),"bad neighbor mutated window")
        require(oldCache.retire(a) && newCache.retire(b) && newCache.residentHeightBytes==0,"retirement")
        print("NORTH115_ARCHIVE_PACK_PASS priorTiles=38 priorWords=\(priorWords) newOwner=115 streetMembership=\(sourceStreet) fourTileBytes=26896 seamWords=41 sourceCatalogueReads=\(packed.verifiedReads) actualStage=false")
        let registry=try CityTrafficRegistry(data:Data(contentsOf:assets.appendingPathComponent("traffic-registry.json")))
        let terrain=try CityTrafficOnlyTerrain.load(from:assets.appendingPathComponent("traffic-only-elevation.bin"))
        let witness=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:route))
        require(witness.rows.count==2541 && witness.owners==[133,115,133] && witness.spawn.x == -180 && witness.spawn.z == -199,"wrong route")
        var lowerError=0.0,upperError=0.0,strictExceeded=0,firstStrict=0
        for archive in [old,candidate]{
            let s=try CityVehicleSession(archive:archive,start:.north115Witness,tiles:[133],capacity:4,
                         referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
                         trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,
                         checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:terrain)
            let token=s.lease
            try s.resume(lease:token)
            let gate=try CityHeliosSessionAdmission(session:s,archive:archive,run:1)
            var visited=[133],peak=1,changes=0,reverseTicks=0,refusedAt:Int?=nil,firstEntry=0,returnTick=0,maxError=0.0
            let compare=(archive.scope == .hostNorth115)
            for (i,row) in witness.rows.enumerated(){
                let before=s.snapshot,oldWindow=s.tileIDs
                let snap:CitySessionSnapshot
                do{
                    _=try gate.admit(request:1,liveRun:1,lease:token)
                    snap=try s.step(row.command,lease:token)
                }catch{
                    require(s.snapshot==before,"source refusal committed state")
                    guard !compare,let failure=error as? CityHeliosAdmissionError,failure == .unsupportedFootprint else{
                        fatalError("unexpected physical refusal tick \(i+1): \(error), state \(before.pose.body.x),\(before.pose.body.z), window \(s.tileIDs)")
                    }
                    refusedAt=i+1;break
                }
                if oldWindow != s.tileIDs{changes+=1}
                peak=max(peak,s.tileIDs.count)
                require(peak<=4 && s.residentHeightBytes==s.tileIDs.count*6724,"physical capacity")
                let p=snap.pose.body,q=row.state,id=try CityTileGrid.owner(p.x,p.z)
                if visited.last != id{visited.append(id)}
                if id==115 && firstEntry==0{firstEntry=i+1}
                if firstEntry>0 && id==133 && returnTick==0{returnTick=i+1}
                if snap.pose.reverse{reverseTicks+=1}
                require(snap.ticks==i+1 && id==q.owner && kind(snap.ground)==q.ground && snap.wallHistory.gameHits==q.hits &&
                        snap.pose.reverse==q.reverse && p.airborne==q.airborne && snap.pose.gear==q.gear &&
                        snap.streetHistory.total==q.streetTotal && snap.streetHistory.active.map(\.id)==q.streetActive &&
                        snap.trafficHistory?.destroyed==q.trafficDestroyed && snap.closePasses==q.closePasses,"source discrete mismatch at tick \(i+1)")
                for (v,w) in zip([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,snap.pose.yawRate,snap.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){
                    let err=abs(v-w)
                    let bound=max(2e-12,abs(w)*2e-13)
                    require(err<=bound,"inherited source continuous mismatch at tick \(i+1): \(err) > \(bound)")
                    maxError=max(maxError,err)
                    if compare && err>bound{strictExceeded+=1;if firstStrict==0{firstStrict=i+1}}
                }
            }
            if compare{
                require(visited==witness.owners && firstEntry==witness.firstEntry && returnTick==witness.returnTick && s.snapshot.ticks==witness.rows.count && refusedAt==nil && reverseTicks==1196,"round-trip did not finish")
                upperError=maxError
            }else{
                require(visited==[133] && refusedAt != nil && refusedAt! < witness.firstEntry && s.snapshot.ticks==refusedAt!-1,"old control didn't preserve boundary")
                lowerError=maxError
            }
            print("NORTH115_DRIVE_\(compare ? "CANDIDATE" : "BASELINE") ticks=\(s.snapshot.ticks) refusal=\(refusedAt ?? -1) owners=\(visited) firstEntry=\(firstEntry) returnTick=\(returnTick) reverseTicks=\(reverseTicks) peakActiveOwners=\(peak) windowChanges=\(changes) maxNumericError=\(maxError) streetHits=\(s.snapshot.streetHistory.total)")
            try s.retire(lease:token)
        }
        print("NORTH115_DRIVE_HOST_PASS sourceTolerance=max(2e-12,abs(source)*2e-13) baselineMax=\(lowerError) candidateMax=\(upperError) inheritedDiagnosticStrictExceeded=\(strictExceeded) firstStrict=\(firstStrict) sourceContinuous=true noTeleport=true actualStage=false apple=false")
    }
}
