import Foundation
@main struct Checks {
    struct Witness:Decodable {let pin,tree:String;let rows:[[Double]]}
    static func main()throws {
        let w=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        precondition(w.pin==CityTileGrid.sourceRevision&&w.tree==CityTileGrid.sourceTree)
        let old=Set(CityTileGrid.damageIDs+[115,172,205])
        var count=0,oldCount=0,oldRefusal=0,oldResidual=0.0,maximum=0.0,owners=Set<Int>(),different=0
        for row in w.rows {
            precondition(row.count==4)
            let x=row[0],z=row[1],id=Int(row[2]),expected=row[3]
            let p=try CityTileGrid.canonical(x,z)
            precondition(p.id==id)
            let actual=try CityTileGrid.sourceStreetDistance(x,z)
            let e=abs(actual-expected);maximum=max(maximum,e);precondition(e<=1e-12 && actual.isFinite)
            if old.contains(id) {
                do {
                    let before=try CityTileGrid.admittedStreetDistance(x,z,canonicalX:p.x,ownerID:p.id)
                    oldCount+=1;let err=abs(before-actual)
                    oldResidual=max(oldResidual,err);if err>1e-12 {different+=1}
                } catch {oldRefusal+=1}
            }
            owners.insert(id);count+=1
        }
        for x in [Double.nan,Double.infinity,-10_000_001] {
            do{_=try CityTileGrid.sourceStreetDistance(x,0);fatalError("invalid input accepted")}catch{}
        }
        precondition(owners.count==324&&different==0&&oldRefusal==0)
        print("ASHLEY_CITY_GLOBAL_STREET_MATH_PASS samples=\(count) owners=\(owners.count) maxResidual=\(maximum) old41Samples=\(oldCount) oldResidual=\(oldResidual) oldRefusal=\(oldRefusal) invalid=3 admissionChanged=false")
    }
}
