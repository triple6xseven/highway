import Foundation
@main struct DigitalOwner {
    struct Witness:Decodable {
        struct Row:Decodable {
            struct State:Decodable {
                let x,z,y,a,mx,mz,yaw,s:Double,ground:String,owner,hits,gear,streetTotal,trafficDestroyed,closePasses:Int,reverse,airborne:Bool,streetActive:[Int]
            }
            let command:PassAssistCommand,state:State
        }
        struct Point:Decodable {let x,z,azimuth,s:Double}
        let rows:[Row],oldRefusal,first205,recovery205:Int,recovery:Point
    }
    static func ground(_ h:CityFloorSupport)->String{
        switch h.kind{case .terrain:return "terrain";case .pool(let n):return "pool:"+String(n);case .solid(let n):return "solid:"+String(n);case .mouthRail(let n):return "rail:"+String(n)}
    }
    @MainActor static func main()throws{
        let a=CommandLine.arguments,root=URL(fileURLWithPath:a[1]),r=root.appendingPathComponent("CityHeliosPhysicalAssetsX44")
        let tape=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:URL(fileURLWithPath:a[4])))
        let registry=try CityTrafficRegistry(data:Data(contentsOf:r.appendingPathComponent("traffic-registry.json")))
        let terrain=try CityTrafficOnlyTerrain(data:Data(contentsOf:r.appendingPathComponent("traffic-only-elevation.bin")))
        for (isNew,archiveFile) in [(false,a[2]),(true,a[3])]{
            let scope:CityPhysicalArchiveScope=isNew ? .hostSW205:.qualifiedAsterionDamageX45
            let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:archiveFile)),scope:scope,heightRoot:root.appendingPathComponent("CityFullHeightStoreV1"))
            let s=try CityVehicleSession(archive:archive,start:.orbital,tiles:CityTileGrid.scopeIDs,capacity:4,referenceTrig:.node24LinuxX64,
                wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:.qualifiedLocal(registry),
                greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:terrain,damageOrbitalWitness:true)
            try s.resume(lease:s.lease)
            let admission=try CityHeliosSessionAdmission(session:s,archive:archive,run:1)
            var stop=0,words=0,first205=0,peak=0,maxResidual=0.0
            for (i,row) in tape.rows.enumerated(){
                let prev=s.snapshot
                do{
                    _=try admission.admit(request:1,liveRun:1,lease:s.lease)
                    let actual=try s.step(row.command,lease:s.lease),p=actual.pose.body,q=row.state
                    let id=try CityTileGrid.owner(p.x,p.z)
                    if id==205 && first205==0{first205=i+1}
                    let expected:[Double]=[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]
                    let actualWords:[Double]=[p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,actual.pose.yawRate,actual.pose.s]
                    for (n,m) in zip(actualWords,expected){ maxResidual=max(maxResidual,abs(n-m));precondition(n==m,"numeric mismatch at \(i+1) \(n) != \(m)");words+=1 }
                    precondition(actual.ticks==i+1 && id==q.owner && ground(actual.ground)==q.ground && actual.wallHistory.gameHits==q.hits)
                    precondition(actual.pose.gear==q.gear && actual.pose.reverse==q.reverse && actual.pose.body.airborne==q.airborne)
                    precondition(actual.streetHistory.total==q.streetTotal && actual.streetHistory.active.map(\.id)==q.streetActive)
                    precondition(actual.trafficHistory?.destroyed==q.trafficDestroyed && actual.closePasses==q.closePasses)
                    peak=max(peak,s.tileIDs.count)
                    precondition(peak<=4)
                    if isNew && i+1==tape.recovery205 {
                        let found=actual.checkpointHistory?.point
                        precondition(found?.x==tape.recovery.x && found?.z==tape.recovery.z && found?.azimuth==tape.recovery.azimuth && found?.s==tape.recovery.s,"exact original checkpoint")
                    }
                }catch{
                    precondition(s.snapshot==prev)
                    print("SW205_DIGITAL_OWNER_STOP new=\(isNew) tick=\(i+1) error=\(error) required=\(admission.routeStopFootprint().required) missing=\(admission.routeStopFootprint().missing)")
                    stop=i+1;break
                }
            }
            if isNew {
                precondition(stop==0 && s.snapshot.ticks==2067 && first205==tape.first205)
                let before=s.snapshot
                let receipt=try s.recoveryPoint(lease:s.lease)!
                precondition(s.acceptsRecovery(receipt,lease:s.lease))
                let recovered=try s.recover(receipt,lease:s.lease),p=recovered.pose.body
                precondition(p.x==tape.recovery.x && p.z==tape.recovery.z && p.azimuth==tape.recovery.azimuth && p.v==0)
                precondition(recovered.ticks==before.ticks && recovered.pose.time==before.pose.time && recovered.pose.s==before.pose.s)
                precondition(!s.acceptsRecovery(receipt,lease:s.lease))
                print("SW205_DIGITAL_OWNER_RECOVER_PASS exactCheckpoint=true recovered=\(p.x),\(p.z) odometerPreserved=true staleReceiptRejected=true")
            }else{
                precondition(stop==tape.oldRefusal && first205==0 && admission.routeStopFootprint().missing==[205])
            }
            print("SW205_DIGITAL_OWNER_PASS new=\(isNew) ticks=\(s.snapshot.ticks) first205=\(first205) words=\(words) max=\(maxResidual) peak=\(peak) stageTouch=false")
            try s.retire(lease:s.lease)
        }
    }
}
