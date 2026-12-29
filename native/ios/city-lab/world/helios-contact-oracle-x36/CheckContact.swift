import Foundation

// Host-only differential over the production contact/cache queries, NOT a driving simulation.
@main @MainActor enum CheckHeliosSourceContact {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }
    struct P: Decodable {
        let x,z,altitude,elevation,gx,gz,street,floorY,floorGX,floorGZ:Double
        let tile:Int,resident:[Int],gradientAvailable:Bool,serial:Int?,label:String
    }
    struct B: Decodable { let x,z:Double,tile:Int,grid:String,nearby,walls,street:[Int] }
    struct V: Decodable { let x,y,z,margin:Double,tile:Int,hit:Bool }
    struct W: Decodable { let x,z,altitude,azimuth,px,pz:Double,tile,serial:Int,candidate,hit:Bool,label:String }
    struct E: Decodable { let x,z,altitude:Double,tile:Int,kind:String }
    struct T: Decodable { let id:Int,towers,streetOwned:[Int] }
    struct Oracle: Decodable {
        let pin,tree:String,scope:[Int],sourceTiles:[T],positions:[P],buckets:[B],volumes:[V],walls:[W],exceptions:[E]
    }
    static func check(_ condition:Bool,_ why:@autoclosure ()->String)throws {
        if !condition{throw Failure(why())}
    }
    static func unavailable(_ whereAt:String,_ run:()throws->Void)throws {
        do{try run();throw Failure("incorrectly admitted "+whereAt)}
        catch CityTileError.unavailableTile {}
    }
    static func run()throws {
        let args=CommandLine.arguments
        guard args.count==3 else{throw Failure("usage: check archive.json oracle.json")}
        let archive=try CityTileArchive.load(from:URL(fileURLWithPath:args[1]),scope:.qualifiedHeliosX36)
        let data=try Data(contentsOf:URL(fileURLWithPath:args[2]))
        let o=try JSONDecoder().decode(Oracle.self,from:data)
        try check(o.pin==CityTileGrid.sourceRevision && o.tree==CityTileGrid.sourceTree && o.scope==archive.tileIDs,"locked original and exact archive window")
        try check(o.sourceTiles.map(\.id)==[133,134,135,136,151,154,190],"expansion set")
        let owner=try CityContactOwner(archive:archive,capacity:4),lease=owner.begin()
        var window:CityTileWindow?,floorHit=0,gradientRefused=0,volumeHit=0,wallHit=0,maxFloor=0.0,maxGradient=0.0,maxProjection=0.0
        func admit(_ ids:[Int])throws->CityTileWindow {
            if let window,window.tileIDs==ids{return window}
            guard let w=try owner.admit(ids,lease:lease)else{throw Failure("lease lost")}
            try check(owner.accepts(w) && w.tileIDs==ids,"unexpected resident set")
            window=w;return w
        }
        for t in o.sourceTiles{
            let tile=try admit([t.id]).tile(t.id)
            try check(tile.staticNearby==t.towers && tile.streetOwned==t.streetOwned && tile.pool==nil && tile.floorRamps.isEmpty,"tile \(t.id) static and street identity")
        }
        for p in o.positions{
            let w=try admit(p.resident),id=try CityTileGrid.owner(p.x,p.z)
            let h=try w.baseHeight(x:p.x,z:p.z),s=try w.streetDistance(x:p.x,z:p.z)
            try check(id==p.tile && abs(h-p.elevation)<=1e-12 && abs(s-p.street)<=1e-12,"terrain/street \(p.tile):\(p.x),\(p.z) [\(p.label)]")
            if p.gradientAvailable {
                let g=try w.baseGradient(x:p.x,z:p.z)
                maxGradient=max(maxGradient,abs(g.gx-p.gx),abs(g.gz-p.gz))
                try check(abs(g.gx-p.gx)<=1e-12 && abs(g.gz-p.gz)<=1e-12,"terrain derivative \(p.tile) \(p.x),\(p.z)")
            }else{
                try unavailable("halo \(p.tile)") { _=try w.baseGradient(x:p.x,z:p.z) };gradientRefused+=1
                if p.serial==nil{
                    try unavailable("terrain floor halo \(p.tile)"){ _=try owner.floor(x:p.x,z:p.z,altitude:p.altitude,lease:lease) }
                    continue
                }
            }
            let f=try owner.floor(x:p.x,z:p.z,altitude:p.altitude,lease:lease)
            let expected:CitySupportKind=p.serial.map{.solid($0)} ?? .terrain
            maxFloor=max(maxFloor,abs(f.y-p.floorY),abs(f.gx-p.floorGX),abs(f.gz-p.floorGZ))
            try check(f.kind==expected && abs(f.y-p.floorY)<=1e-12 && abs(f.gx-p.floorGX)<=1e-12 && abs(f.gz-p.floorGZ)<=1e-12,"source floor \(p.tile) \(p.x),\(p.z) alt \(p.altitude): \(f.kind) vs \(expected)")
            if p.serial != nil {floorHit+=1}
        }
        for p in o.buckets{
            let w=try admit([p.tile]),stat=try w.nearbyStaticIDs(x:p.x,z:p.z),body=try w.wallCandidateIDs(x:p.x,z:p.z),street=try w.streetCandidateIDs(x:p.x,z:p.z)
            try check(stat==p.nearby && body==p.walls && street==p.street,"ordered source \(p.grid) bin \(p.tile)/\(p.x)/\(p.z)")
        }
        for p in o.volumes{
            _=try admit([p.tile])
            let h=try owner.insideSolid(x:p.x,y:p.y,z:p.z,margin:p.margin,lease:lease)
            try check(h==p.hit,"volume \(p.tile) \(p.x),\(p.y),\(p.z) m=\(p.margin)")
            if h{volumeHit+=1}
        }
        for p in o.walls{
            let w=try admit([p.tile]),c=try w.wallCandidateIDs(x:p.x,z:p.z).contains(p.serial)
            let h=try owner.stockWallContact(serial:p.serial,x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth,lease:lease)
            try check(c==p.candidate && (h != nil)==p.hit,"wall \(p.label) #\(p.serial): \(p.x),\(p.z) yaw \(p.azimuth) alt \(p.altitude)")
            if let h{
                let delta=max(abs(h.projectedX-p.px),abs(h.projectedZ-p.pz))
                maxProjection=max(maxProjection,delta);wallHit+=1
                try check(delta<=1e-10,"wall projected delta \(delta)")
            }
        }
        for e in o.exceptions{
            do{_=try owner.admit([e.tile],lease:lease);throw Failure("incorrectly admitted excluded \(e.kind) tile")}
            catch CityTileError.invalidWindow {}
            try unavailable("excluded source \(e.kind)"){ _=try owner.floor(x:e.x,z:e.z,altitude:e.altitude,lease:lease) }
        }
        try check(o.positions.count==23940 && floorHit==286 && gradientRefused==695 && o.buckets.count==2044 && o.volumes.count==3234 && volumeHit==1056 && o.walls.count==1980 && wallHit==594 && o.exceptions.count==4,"source coverage")
        print("X36_HELIOS_CONTACT_PASS positions=\(o.positions.count) roof=\(floorHit) haloRefused=\(gradientRefused) bins=\(o.buckets.count) volumes=\(o.volumes.count) volumeHits=\(volumeHit) walls=\(o.walls.count) wallHits=\(wallHit) excluded=\(o.exceptions.count) maxFloor=\(maxFloor) maxGradient=\(maxGradient) maxProjection=\(maxProjection)")
    }
    static func main(){do{try run()}catch{FileHandle.standardError.write(Data("X36_CONTACT_FAIL: \(error)\n".utf8));exit(1)}}
}
