import Foundation
@main struct StreetChecks {
    struct Row:Decodable {
        let tile,id:Int,kind:String,dx,dz,f,c,reach:Double,touches:Bool
    }
    static func main()throws{
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let store=try CityFullCollisionStore(fileURL:root.appendingPathComponent("collision.bin"),manifestURL:root.appendingPathComponent("collision.json"))
        let rows=try JSONDecoder().decode([Row].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2])))
        var hits=0,misses=0,kinds=Set<String>(),ids=Set<Int>()
        var tileID:Int?=nil,owner:CityCollisionSourceProjection?=nil
        for row in rows{
            if row.tile != tileID{owner=CityCollisionSourceProjection(source:try store.verifiedTile(row.tile));tileID=row.tile}
            guard let site=owner?.streetGeometry(row.id),site.kind==row.kind else{fatalError("projected street identity")}
            let result=CityStreetFootprint.touches(site,row.dx,row.dz,row.f,row.c,row.reach)
            guard result==row.touches else{fatalError("actual native footprint mismatch")}
            if result{hits+=1}else{misses+=1}
            kinds.insert(row.kind);ids.insert(row.id)
        }
        guard kinds==["cone","crates","pine"],hits>0,misses>0 else{fatalError("missing witness")}
        print("ASHLEY_CITY_PROJECTION_STREET_FOOTPRINT_PASS samples=\(rows.count) distinct=\(ids.count) kinds=\(kinds.sorted()) hits=\(hits) misses=\(misses) noResponseAdmission=true")
    }
}
