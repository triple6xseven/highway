import Foundation
@main @MainActor enum NativeHairpinChecks {
    enum Failure:Error {case mismatch(String)}
    struct Query:Decodable{let x,z,y:Double,ramp,structure:Bool,street:Double?,solid,blocked:Bool?}
    struct Probe:Decodable{let label:String,p:CityRecoverySourceKernel.Point,last:CityRecoverySourceKernel.Last?,expected:CityRecoverySourceKernel.Point?,queries:[Query]}
    struct Corpus:Decodable{let cases:[Probe]}
    static func require(_ b:Bool,_ what:String)throws{if !b{throw Failure.mismatch(what)}}
    static func main()throws {
        let a=CommandLine.arguments
        let root=URL(fileURLWithPath:a[1],isDirectory:true),gold=try JSONDecoder().decode(Corpus.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        let archive=try CityTileArchive(data:Data(contentsOf:root.appendingPathComponent("CityHeliosPhysicalAssetsX44/terrain-asterion-41.json")),scope:.qualifiedAsterionCombinedX47,heightRoot:root.appendingPathComponent("CityFullHeightStoreV1"))
        let kernel=try CityCheckpointKernel(archive:archive,referenceTrig:.node24LinuxX64)
        let contact=try CityContactOwner(archive:archive,capacity:4),lease=contact.begin(),known=Set(archive.tileIDs)
        var cases=0,queries=0,solids=0,maxY=0.0,maxStreet=0.0,maxXY=0.0,maxAngle=0.0,missing=0
        for p in gold.cases where p.last==nil && abs(CityRecoverySourceKernel.sourceRound(p.p.x/120)*120+480)<=120 {
            let center=try CityTileGrid.owner(p.p.x,p.p.z)
            guard known.contains(center) else{continue}
            var required=Set([center])
            // Actual native floor uses center and four ±1 m gradient
            // samples. All competitive source addresses must fit the
            // existing bounded window; this is a read-only math/contact
            // harness, NOT permission to preload or travel in live game.
            for q in p.queries {
                for (dx,dz) in [(0.0,0.0),(-1,0),(1,0),(0,-1),(0,1)]{
                    required.insert(try CityTileGrid.owner(q.x+dx,q.z+dz))
                }
            }
            guard required.count<=4,required.isSubset(of:known) else{continue}
            let window=try contact.admit(required.sorted(),lease:lease)!
            let body=CitySupportVehicleBody(x:p.p.x,z:p.p.z,altitude:try window.baseHeight(x:p.p.x,z:p.p.z),mx:0,mz:0,v:0,vx:0,azimuth:p.p.azimuth,airborne:false,loose:0,kerbLift:0,heaveRate:0,deflection:0,strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false)
            var ix=0,cur:Query?
            let result=try kernel.select(body,history:.init(),window:window,floor:{x,z in
                try require(ix<p.queries.count,"extra query \(p.label)");let q=p.queries[ix];ix+=1;cur=q
                try require(abs(x-q.x)<=1e-10&&abs(z-q.z)<=1e-10,"competitive XY \(p.label) \(ix)")
                let floor=try contact.floor(x:x,z:z,altitude:window.baseHeight(x:x,z:z),lease:lease)
                let dy=abs(floor.y-q.y);maxY=max(maxY,dy)
                try require(dy<=1e-9 && !q.ramp&&((floor.kind != .terrain)==q.structure),"floor source \(p.label) \(ix) native \(floor.kind) y=\(floor.y) source structure=\(q.structure) ramp=\(q.ramp) y=\(q.y)")
                if let d=q.street{
                    let native=try window.streetDistance(x:x,z:z),e=abs(native-d);maxStreet=max(maxStreet,e)
                    try require(e<=1e-10,"street source \(p.label) \(ix) native=\(native) source=\(d)")
                }
                return floor
            },insideSolid:{x,y,z in
                guard let q=cur,let old=q.solid else{throw Failure.mismatch("unexpected occupancy")}
                let native=try contact.insideSolid(x:x,y:y,z:z,margin:2.5,lease:lease)
                try require(native==old&&abs(y-q.y-0.7)<1e-9,"source 2.5m occupancy \(p.label) \(ix)")
                solids+=1;return native
            })
            try require(ix==p.queries.count,"source query count \(p.label)")
            guard let actual=result,let expected=p.expected else{throw Failure.mismatch("source selection missing \(p.label)")}
            let e=max(abs(actual.point.x-expected.x),abs(actual.point.z-expected.z)),h=abs(actual.point.azimuth-expected.azimuth);maxXY=max(maxXY,e);maxAngle=max(maxAngle,h)
            try require(e<=1e-10&&h<=1e-12&&actual.point.s==expected.s&&actual.checked==ix,"source selected point \(p.label)")
            try require(contact.accepts(window),"query mutated physical cache")
            cases+=1;queries+=ix
            let competitiveOwners=Set(try p.queries.map{try CityTileGrid.owner($0.x,$0.z)})
            if missing<3,let absent=competitiveOwners.sorted().first(where:{$0 != center}){
                let small=try contact.admit(required.subtracting([absent]).sorted(),lease:lease)!
                do{
                    _=try kernel.select(body,history:.init(),window:small,floor:{x,z in try contact.floor(x:x,z:z,altitude:small.baseHeight(x:x,z:z),lease:lease)},insideSolid:{x,y,z in try contact.insideSolid(x:x,y:y,z:z,margin:2.5,lease:lease)})
                    throw Failure.mismatch("masked demonstrated competitive source owner \(absent) \(p.label)")
                }catch CityTileError.unavailableTile{try require(contact.accepts(small),"missing query changed cache");missing+=1}
            }
        }
        try require(cases==170&&queries==229&&solids==229&&missing==3,"exact actual read-only native Lyra probe corpus")
        try require(contact.retire(lease),"actual contact owner retirement")
        print("CITY_NATIVE_LYRA_RECOVERY_READ_ONLY_PASS cases=\(cases) safeQueries=\(queries) occupiedChecks=\(solids) maxFloorY=\(maxY) maxStreet=\(maxStreet) maxPointXY=\(maxXY) maxHeading=\(maxAngle) missingOwnerRefused=\(missing) noTravel=true")
    }
}
