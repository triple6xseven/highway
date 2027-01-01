import Foundation
@main struct Route205 {
    @MainActor static func main()throws{
        let a=CommandLine.arguments,root=URL(fileURLWithPath:a[1]),r=root.appendingPathComponent("CityHeliosPhysicalAssetsX44")
        let mode=a[3],scope:CityPhysicalArchiveScope=mode=="old" ? .qualifiedAsterionDamageX45:.hostSW205
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[2])),scope:scope,heightRoot:root.appendingPathComponent("CityFullHeightStoreV1"))
        let registry=try CityTrafficRegistry(data:Data(contentsOf:r.appendingPathComponent("traffic-registry.json")))
        let terrain=try CityTrafficOnlyTerrain(data:Data(contentsOf:r.appendingPathComponent("traffic-only-elevation.bin")))
        let s=try CityVehicleSession(archive:archive,start:.orbital,tiles:CityTileGrid.scopeIDs,capacity:4,referenceTrig:.node24LinuxX64,
            wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:.qualifiedLocal(registry),
            greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:terrain,damageOrbitalWitness:true)
        try s.resume(lease:s.lease)
        let admission=try CityHeliosSessionAdmission(session:s,archive:archive,run:1)
        let start=s.snapshot.pose.body
        precondition(start.x==0&&start.z==127&&start.azimuth==0&&start.v==0&&s.snapshot.ticks==0)
        var tape=[[String:Any]](),owners=[try CityTileGrid.owner(start.x,start.z)],wallHits=[Int:Int]()
        var distance=0.0,first205=0,ticks205=0,peakWindow=0,firstHouse=0,countedHouse=0,failure="none",lane="unknown"
        let house=mode=="house" ? archive.staticCollider(529):nil
        for tick in 0..<12000 {
            let before=s.snapshot,p=before.pose.body
            // The identical previous eight-direction witness SW controller,
            // not a new route pose, teleport, waypoint overwrite or assist.
            let approachHouse=house != nil && tick>=1490
            let heading=approachHouse ? atan2(house!.x-p.x,-(house!.z-p.z)):-3*Double.pi/4
            let angle=atan2(sin(heading-p.azimuth),cos(heading-p.azimuth))
            let steer=max(-0.9,min(0.9,angle*1.35-before.pose.yawRate*0.1)),speed=hypot(p.mx,p.mz)
            let target=approachHouse ? 6.0:(abs(angle)>0.25 ? 8.0:35.0)
            let gas=max(0,min(1,(target-speed)*0.27)),brake=max(0,min(0.85,(speed-target)*0.35))
            do{
                lane="admission";_=try admission.admit(request:1,liveRun:1,lease:s.lease)
                lane="step";let q=try s.step(.init(steer:steer,throttle:gas,brake:brake,handbrake:0,nitro:false),lease:s.lease)
                let b=q.pose.body,owner=try CityTileGrid.owner(b.x,b.z)
                if owners.last != owner{owners.append(owner)}
                if owner==205{ticks205+=1;if first205==0{first205=q.ticks}}
                peakWindow=max(peakWindow,s.tileIDs.count)
                distance+=hypot(b.x-p.x,b.z-p.z)
                if let w=q.wallStrike{
                    wallHits[w.serial,default:0]+=1
                    if (527...529).contains(w.serial){
                        if firstHouse==0{firstHouse=q.ticks}
                        if w.countedHit && countedHouse==0{countedHouse=q.ticks}
                    }
                }
                let kind:String
                switch q.ground.kind {case .terrain:kind="terrain";case .pool(let n):kind="pool:"+String(n);case .solid(let n):kind="solid:"+String(n);case .mouthRail(let n):kind="rail:"+String(n)}
                tape.append(["command":["steer":steer,"throttle":gas,"brake":brake,"handbrake":0.0,"nitro":false],
                    "state":["x":b.x,"z":b.z,"y":b.altitude,"a":b.azimuth,"mx":b.mx,"mz":b.mz,"yaw":q.pose.yawRate,"s":q.pose.s,"ground":kind,
                             "hits":q.wallHistory.gameHits,"reverse":q.pose.reverse,"gear":q.pose.gear,"owner":owner,
                             "streetTotal":q.streetHistory.total,"streetActive":q.streetHistory.active.map(\.id),"trafficDestroyed":q.trafficHistory?.destroyed ?? -1]])
                if mode=="house" && countedHouse>0{failure="explicitTargetWitnessComplete";break}
            }catch{
                precondition(s.snapshot==before,"atomic failed tick")
                failure=String(describing:error)
                print("ASHLEY_EXIT205_LIMIT mode=\(mode) lane=\(lane) error=\(failure) tick=\(tick) x=\(p.x) z=\(p.z) resident=\(s.tileIDs) owner=\(try CityTileGrid.owner(p.x,p.z))")
                break
            }
        }
        let p=s.snapshot.pose.body
        print("ASHLEY_EXIT205_ROUTE mode=\(mode) ticks=\(s.snapshot.ticks) distance=\(distance) owners=\(owners) first205=\(first205) ticks205=\(ticks205) wallHits=\(wallHits) firstHouse=\(firstHouse) countedHouse=\(countedHouse) peakResident=\(peakWindow) terminal=\(failure) x=\(p.x) z=\(p.z)")
        let footprint=admission.routeStopFootprint()
        print("ASHLEY_EXIT205_FOOTPRINT required=\(footprint.required) missing=\(footprint.missing)")
        try JSONSerialization.data(withJSONObject:tape,options:[.sortedKeys]).write(to:URL(fileURLWithPath:a[4]))
        try s.retire(lease:s.lease)
    }
}
