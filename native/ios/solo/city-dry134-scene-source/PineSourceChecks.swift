import Foundation
@main enum PineSourceChecks {
    enum Failure:Error {case check(String)}
    struct Camera:Decodable{let x,z:Double;let planes:[[Double]];let tick,owner:Int;let palette:[Float]}
    struct Selection:Decodable{let tick:Int;let ids:[Int]}
    struct MatrixWitness:Decodable{struct Frame:Decodable{let tick:Int;let ids:[Int];let rows:[[UInt32]]};let frames:[Frame]}
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func reject(_ body:()throws->Void)throws{do{try body()}catch{if error is Failure{throw error};return};throw Failure.check("unexpected success")}
    static func main()throws {
        let d=URL(fileURLWithPath:CommandLine.arguments[1]);func read(_ n:String,_ sha:String)throws->Data{let b=try Data(contentsOf:d.appendingPathComponent(n));try require(CityArchiveDigest.hex(b)==sha,n);return b}
        let catalogue=try read("CityOriginalPinePlacements.generated.json",CityDry134PineSource.catalogueSHA),geometry=try read("DrySouthOriginalPine.native-source.bin",CityDry134PineSource.geometrySHA)
        let model=try CityDry134PineSource.load(catalogue:catalogue,geometry:geometry)
        let cameras=try JSONDecoder().decode([Camera].self,from:read("actual-camera.json","f7cf6766c80ea7da1f6fe601c96694fb0b9dffd28fef85981cad81bf566d5fcc"))
        let source=try JSONDecoder().decode([Selection].self,from:read("DrySouthActualPineSelections.generated.json","8c31ce188f4658e27eddc7a13fa529c2129175f656865d39e1ce3949c7c41efc"))
        let matrixWitness=try JSONDecoder().decode(MatrixWitness.self,from:read("CityOriginalPineMatrixWitness.generated.json","474547766d9b84eefcca7a64f7ebe31c65f0fb203df8b47fd0ac865580ab55cb"))
        try require(cameras.count==6890&&source.count==2834&&matrixWitness.frames.count==57,"exact witnesses")
        let expected=Dictionary(uniqueKeysWithValues:source.map{($0.tick,$0.ids)}),matrix=Dictionary(uniqueKeysWithValues:matrixWitness.frames.map{($0.tick,$0)})
        var rows=0,peak=0,unique=Set<Int>(),words=0,negative=0
        for f in cameras[4056...] {
            let p=try model.inspect(x:f.x,z:f.z,planes:f.planes,activeStreetIDs:[],eco:true,reduced:true)
            let ids=p.rows.map(\.id);try require(ids==expected[f.tick],"ordered original pine IDs tick \(f.tick) expected \(expected[f.tick]?.count ?? 0) got \(ids.count)")
            rows+=ids.count;peak=max(peak,ids.count);unique.formUnion(ids)
            if let m=matrix[f.tick]{try require(ids==m.ids&&p.rows.map(\.words)==m.rows,"original matrix bit mismatch \(f.tick)");words+=m.rows.count*16}
        }
        try require(rows==93317&&peak==42&&unique.count==86&&words==30656,"exact source coverage")
        for (c,g) in [(catalogue,geometry.dropLast()),(catalogue.dropLast(),geometry),(catalogue,Data(repeating:0,count:geometry.count)),(Data(repeating:0,count:catalogue.count),geometry)] {
            try reject{_=try CityDry134PineSource.load(catalogue:Data(c),geometry:Data(g))};negative+=1
        }
        let a=cameras[4056]
        for (x,z,planes,ids,eco,reduced) in [(a.x,a.z,a.planes,[6614],true,true),(a.x,a.z,a.planes,[7944],true,true),(a.x,a.z,a.planes,[],false,true),(a.x,a.z,a.planes,[],true,false),(Double.nan,a.z,a.planes,[],true,true),(a.x,1080,a.planes,[],true,true),(a.x,a.z,[[0,0,0,0]],[],true,true)] {
            try reject{_=try model.inspect(x:x,z:z,planes:planes,activeStreetIDs:ids,eco:eco,reduced:reduced)};negative+=1
        }
        print("DRY134_PINE_SOURCE_PASS frames=2834 orderedRows=\(rows) maxRows=\(peak) ids=\(unique.count) matrixFrames=57 exactMatrixWords=\(words) negative=\(negative) noDamage=true noDraw=true noPhysicalPineQualification=true")
    }
}
