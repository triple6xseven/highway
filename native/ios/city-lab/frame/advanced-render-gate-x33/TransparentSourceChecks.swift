import Foundation

/// Independently consumes real original source transforms and source order
/// from the authenticated joint witness. Calls the actual X33 sorter, not
/// a reimplemented look/algebra receipt, and never opens a live scene.
@main enum X33TransparentSourceChecks {
    struct Fault:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    struct Sphere:Decodable {let center:[Double];let radius:Double;let positionSHA256:String}
    struct Row:Decodable {let trace:String;let tick:Int;let clip,model:[Double];let glowZ,opticsZ:Double;let order:String}
    struct Fixture:Decodable {let rows:[Row];let glow,optics:Sphere}
    static func require(_ yes:Bool,_ what:String)throws {if !yes{throw Fault(what)}}
    static func columns(_ flat:[Double])throws->[SIMD4<Double>] {
        try require(flat.count==16,"source matrix shape")
        return (0..<4).map {i in .init(flat[i*4],flat[i*4+1],flat[i*4+2],flat[i*4+3])}
    }
    static func main()throws {
        try require(CommandLine.arguments.count==2,"authenticated source joint witness required")
        let fixture=try JSONDecoder().decode(Fixture.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        try require(fixture.rows.count==3080,"all actual source rows admitted")
        let g=CityX33StockPlayerSource.glowCenter,o=CityX33StockPlayerSource.opticalCenter
        try require(fixture.glow.center==[g.x,g.y,g.z] && fixture.glow.radius==CityX33StockPlayerSource.glowRadius
          && fixture.glow.positionSHA256==CityX33StockPlayerSource.glowPositionSHA256,"full glow sphere identity")
        try require(fixture.optics.center==[o.x,o.y,o.z] && fixture.optics.radius==CityX33StockPlayerSource.opticalRadius
          && fixture.optics.positionSHA256==CityX33StockPlayerSource.opticalPositionSHA256,"full original optics sphere identity")
        var glowFirst=0,opticFirst=0,maximum=0.0
        for row in fixture.rows {
            let got=try CityX33TransparentSourceHost.measure(clip:columns(row.clip),model:columns(row.model))
            let e=max(abs(got.glowZ-row.glowZ),abs(got.opticalZ-row.opticsZ))
            maximum=max(maximum,e)
            try require(e<=2e-8*max(1,max(abs(row.glowZ),abs(row.opticsZ))),"actual source clip Z mismatch \(row.trace)/\(row.tick)")
            let actual=got.order == .glowThenOptics ? "glowThenOptics":"opticsThenGlow"
            try require(actual==row.order,"actual source transparent order mismatch \(row.trace)/\(row.tick)")
            if got.order == .glowThenOptics {glowFirst+=1}else{opticFirst+=1}
        }
        try require(glowFirst==1814 && opticFirst==1266,"all cases in both real orders")
        let id:[SIMD4<Double>]=[.init(1,0,0,0),.init(0,1,0,0),.init(0,0,1,0),.init(0,0,0,1)]
        var tieModel=id;tieModel[3].z=g.z-o.z
        do{_=try CityX33TransparentSourceHost.measure(clip:id,model:tieModel);throw Fault("unproven tie accepted")}
        catch CityX33TransparentOrderError.ambiguous {}
        var badClip=id;badClip[2].z = .nan
        var badModel=id;badModel[3].w=2
        for (c,m) in [(badClip,id),(id,badModel),(Array(id.dropLast()),id)] {
            do{_=try CityX33TransparentSourceHost.measure(clip:c,model:m);throw Fault("malformed source accepted")}
            catch CityX33TransparentOrderError.invalidSource {}
        }
        print("X33_ACTUAL_SOURCE_SORT_PASS rows=3080 glowFirst=\(glowFirst) opticsFirst=\(opticFirst) maxAbsClipZError=\(maximum) four malformed/ambiguous controls; host sorter only")
    }
}
