import Foundation
@main struct EastRouteChecks {
    struct Witness:Decodable {
        struct Row:Decodable{
            struct State:Decodable {let x,z,y,a,mx,mz,yaw,s:Double,owner,gear,hits,streetTotal:Int,reverse:Bool,ground:String}
            let command:PassAssistCommand,state:State
        }
        let rows:[Row],owners:[Int],firstEntry,firstHalo,poolTicks,firstPool,firstFlight,firstLeave:Int
    }
    static func require(_ yes:Bool,_ what:String){if !yes{fatalError(what)}}
    @MainActor static func main()throws{
        let a=CommandLine.arguments;require(a.count==7,"prior candidate heights collision physicalAssets route")
        let prior=try Data(contentsOf:URL(fileURLWithPath:a[1])),east=try Data(contentsOf:URL(fileURLWithPath:a[2]))
        let height=URL(fileURLWithPath:a[3]),cooked=URL(fileURLWithPath:a[4]),phys=URL(fileURLWithPath:a[5])
        let old=try CityTileArchive(data:prior,scope:.qualifiedAsterionDamageX45,heightRoot:height)
        let next=try CityTileArchive(data:east,scope:.hostEast172,heightRoot:height)
        require(Set(next.tileIDs).subtracting(old.tileIDs)==[172]&&next.tileIDs.count==39&&next.staticCount==169&&next.streetCount==1459,"only east source owner")
        let packed=try CityFullCollisionStore(fileURL:cooked.appendingPathComponent("collision.bin"),manifestURL:cooked.appendingPathComponent("collision.json")),projection=CityCollisionSourceProjection(source:try packed.verifiedTile(172))
        for s in projection.source.staticRecords{require(next.staticCollider(s.serial)==projection.staticGeometry(s.serial),"actual new static geometry")}
        for s in projection.source.streetRecords{require(next.streetCollider(s.id)==projection.streetGeometry(s.id),"actual new street geometry")}
        let contact=try CityContactOwner(archive:next),cl=contact.begin()
        _=try contact.admit([172],lease:cl)
        let actualFloor=try contact.floor(x:202,z:63,altitude:0.36,lease:cl)
        require(actualFloor.kind == .pool(4),"actual center pool4 support")
        let positive=try contact.stockWallContact(serial:1262,x:202,z:63,altitude:actualFloor.y,azimuth:0,lease:cl)
        require(positive != nil,"actual Helios post overlap witness")
        let wall=try CityGroundedWallResponseOwner(archive:next),wl=wall.begin()
        _=try wall.admit([172],lease:wl)
        let body=CityWallBody(x:202,z:63,altitude:actualFloor.y,mx:0,mz:0,azimuth:0,s:0,yawRate:0,rollRate:0,pitchRate:0,airV:0,airborne:false,reverse:false,tumbleRoll:0,tumblePitch:0,bankRate:0,endRate:0)
        let state=CityWallState(body:body,history:.fresh)
        do{_=try wall.candidate(state,previousY:actualFloor.y,lease:wl);fatalError("pool4 hit ignored")}
        catch CityWallError.unsupportedCollider(let id){require(id==1262,"specific actual pool4 overlap refused")}
        var wrong=state;wrong.body.altitude+=0.01
        do{_=try wall.candidate(wrong,previousY:actualFloor.y,lease:wl);fatalError("inconsistent pool4 floor accepted")}
        catch CityWallError.inconsistentGround{}
        require(wall.retire(wl)&&contact.retire(cl),"current query owners retire")
        print("HELIOS_EAST_POOL4_NEGATIVE_PASS authenticPost=1262 hitRefused=true wrongFloorRefused=true")
        let witness=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:URL(fileURLWithPath:a[6])))
        require(witness.rows.count==3998&&witness.firstEntry==1341&&witness.firstHalo==1251&&witness.poolTicks==360&&witness.firstPool==3638&&witness.firstFlight==3998&&witness.firstLeave==3998&&witness.owners==[189,171,172],"exact source route witness")
        let registry=try CityTrafficRegistry(data:Data(contentsOf:phys.appendingPathComponent("traffic-registry.json")))
        let terrain=try CityTrafficOnlyTerrain(data:Data(contentsOf:phys.appendingPathComponent("traffic-only-elevation.bin")))
        for archive in [old,next]{
            let s=try CityVehicleSession(archive:archive,start:.orbital,tiles:CityTileGrid.scopeIDs,capacity:4,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:terrain,damageOrbitalWitness:true)
            try s.resume(lease:s.lease)
            let gate=try CityHeliosSessionAdmission(session:s,archive:archive,run:1)
            var visited=[189],failure=0,entry=0,peak=s.tileIDs.count,error=0.0,pool=0,firstPool=0
            let candidate=archive.scope == .hostEast172
            for (i,r) in witness.rows.enumerated(){
                let before=s.snapshot
                do{
                    _=try gate.admit(request:1,liveRun:1,lease:s.lease)
                    let v=try s.step(r.command,lease:s.lease),p=v.pose.body,q=r.state,owner=try CityTileGrid.owner(p.x,p.z)
                    if visited.last != owner{visited.append(owner)}
                    if owner==172&&entry==0{entry=i+1}
                    require(owner==q.owner && v.pose.gear==q.gear && v.pose.reverse==q.reverse && (v.ground.kind == .terrain && q.ground=="terrain" || v.ground.kind == .pool(4) && q.ground=="pool:4") && !p.airborne && v.wallHistory.gameHits==q.hits && v.streetHistory.total==q.streetTotal,"actual discrete source tick \(i+1)")
                    require(v.wallStrike==nil,"east passage encountered actual wall")
                    if v.ground.kind == .pool(4) {pool+=1;if firstPool==0{firstPool=i+1}}
                    peak=max(peak,s.tileIDs.count);require(peak<=4&&s.residentHeightBytes==s.tileIDs.count*6724,"bounded physical owner")
                    for (n,w) in zip([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,v.pose.yawRate,v.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){
                        let e=abs(n-w);require(e<=max(2e-12,abs(w)*2e-13),"actual source numerical mismatch tick \(i+1) \(e)");error=max(error,e)
                    }
                }catch{
                    require(s.snapshot==before,"atomic refusal changed state")
                    if candidate {
                        guard i+1==witness.firstFlight,let e=error as? CityMotionError,e == .unsupportedFlight else{fatalError("candidate failed before genuine source pool4 flight tick \(i+1), \(error)")}
                    } else {
                        guard let e=error as? CityHeliosAdmissionError,e == .unsupportedFootprint else{fatalError("old refusal not scope gate \(i+1), \(error)")}
                    }
                    failure=i+1;break
                }
            }
            if candidate{require(failure==3998&&entry==1341&&visited==witness.owners&&s.snapshot.ticks==3997&&pool==360&&firstPool==3638,"candidate clear source route not finished")}
            else{require(failure==1252&&entry==0&&s.snapshot.ticks==1251&&pool==0,"old limit not reproduced")}
            let p=s.snapshot.pose.body
            print("HELIOS_EAST_POOL4_\(candidate ? "CANDIDATE":"OLD") ticks=\(s.snapshot.ticks) refusal=\(failure) owners=\(visited) firstEntry=\(entry) peak=\(peak) distance=\(s.snapshot.pose.s) endX=\(p.x) maxError=\(error) poolTicks=\(pool) firstPool=\(firstPool) actualLowerSession=true liveStage=false unsupportedFlightRefused=\(candidate)")
            try s.retire(lease:s.lease)
        }
    }
}
