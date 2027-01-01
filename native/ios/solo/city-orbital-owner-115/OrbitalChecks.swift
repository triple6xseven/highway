import Foundation
@main @MainActor enum OrbitalChecks {
    struct Witness:Decodable {
        struct State:Decodable {
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double
        }
        struct Row:Decodable{let command:PassAssistCommand,state:State}
        let owners:[Int],first133:Int,rows:[Row],sourceNoTravel:Bool
    }
    static func require(_ yes:Bool,_ what:String){if !yes{fatalError(what)}}
    static func main()throws{
        let a=CommandLine.arguments;require(a.count==6,"old new fullheight physical route")
        let heights=URL(fileURLWithPath:a[3]),physical=URL(fileURLWithPath:a[4])
        let old=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[1])),scope:.qualifiedAsterionDamageX45,heightRoot:heights)
        let candidate=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[2])),scope:.hostNorth115,heightRoot:heights)
        let registry=try CityTrafficRegistry(data:Data(contentsOf:physical.appendingPathComponent("traffic-registry.json")))
        let terrain=try CityTrafficOnlyTerrain.load(from:physical.appendingPathComponent("traffic-only-elevation.bin"))
        let ref=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:URL(fileURLWithPath:a[5])))
        require(ref.rows.count==10134 && ref.sourceNoTravel && ref.owners==[189,188,170,169,151,133,115] && ref.first133==7722,"original route identity")
        for archive in [old,candidate]{
            let expanded=archive.scope == .hostNorth115
            let session=try CityVehicleSession(archive:archive,start:.orbital,tiles:CityTileGrid.scopeIDs,capacity:4,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
                          trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:terrain,damageOrbitalWitness:true)
            try session.resume(lease:session.lease)
            let gate=try CityHeliosSessionAdmission(session:session,archive:archive,run:1)
            var seen=[189],first133=0,first115=0,peak=session.tileIDs.count,swaps=0,stopped:Int?=nil,maxResidual=0.0,strictExceeded=0,firstStrict=0
            let originalWarp=session.snapshot.recoveryWarp
            for (i,row) in ref.rows.enumerated(){
                let previous=session.snapshot,preWindow=session.tileIDs
                let s:CitySessionSnapshot
                do{_=try gate.admit(request:1,liveRun:1,lease:session.lease);s=try session.step(row.command,lease:session.lease)}
                catch{
                    require(session.snapshot==previous,"failed tick modified state")
                    guard !expanded,let issue=error as? CityHeliosAdmissionError,issue == .unsupportedFootprint else{fatalError("unexpected refusal \(i+1) \(error) at \(previous.pose.body.x),\(previous.pose.body.z) window \(session.tileIDs)")}
                    stopped=i+1;break
                }
                let p=s.pose.body,q=row.state,id=try CityTileGrid.owner(p.x,p.z)
                if seen.last != id{seen.append(id)}
                if id==133 && first133==0{first133=i+1}
                if id==115 && first115==0{first115=i+1}
                peak=max(peak,session.tileIDs.count)
                if preWindow != session.tileIDs{swaps+=1}
                require(s.ticks==i+1 && s.ground.kind == .terrain && q.ground=="terrain" && id==q.owner && s.recoveryWarp==originalWarp &&
                        s.wallHistory.gameHits==q.hits && s.streetHistory.total==q.streetTotal && s.streetHistory.active.map(\.id)==q.streetActive &&
                        s.trafficHistory?.destroyed==q.trafficDestroyed && s.closePasses==q.closePasses && s.pose.reverse==q.reverse &&
                        s.pose.gear==q.gear && p.airborne==q.airborne && q.roadDistance<13 && peak<=4,"original route discrete mismatch \(i+1)")
                for (v,w) in zip([p.x,p.z,p.altitude,p.azimuth,p.mx,p.mz,s.pose.yawRate,s.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){
                    let e=abs(v-w)
                    // Existing actual gameplay bound from qualified 38
                    // product source route; record inherited stringent
                    // numerical envelope separately, never conceal drift.
                    require(e<=1e-5,"qualified gameplay continuity bound exceeded \(i+1): \(e)")
                    maxResidual=max(maxResidual,e)
                    if e>max(2e-12,abs(w)*2e-13){strictExceeded+=1;if firstStrict==0{firstStrict=i+1}}
                }
            }
            if expanded {require(seen==ref.owners && session.snapshot.ticks==ref.rows.count && stopped==nil && first115>first133,"new owner not reached")}
            else{require(seen==Array(ref.owners.dropLast()) && first133==ref.first133 && stopped != nil,"old owner133 not actually reached")}
            print("ORBITAL115_\(expanded ? "CANDIDATE" : "BASELINE") ticks=\(session.snapshot.ticks) refusal=\(stopped ?? -1) owners=\(seen) first133=\(first133) first115=\(first115) peak=\(peak) windows=\(swaps) maxResidual=\(maxResidual) strictExceeded=\(strictExceeded) firstStrict=\(firstStrict) noWarp=true")
            try session.retire(lease:session.lease)
        }
        print("ORBITAL115_ACTUAL_PHYSICAL_PASS routeAllSourceStreet=true production=false actualGPU=false")
    }
}
