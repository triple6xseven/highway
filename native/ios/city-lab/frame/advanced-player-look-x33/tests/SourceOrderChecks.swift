import Foundation
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ what:String)throws {if !yes{throw Failure(what)}}
private struct Advanced:Decodable {
    struct Camera:Decodable{let permitted:Bool;let glClip:[Double]}
    struct Pose:Decodable{let matrices:[[Double]]}
    struct Row:Decodable{let tick,warp:Int;let phase:String;let actionIndex:Int?;let supported:Bool;let camera:Camera?;let pose:Pose?}
    struct Trace:Decodable{let name:String;let rows:[Row]}
    let pin,tree:String;let traces:[Trace]
}
struct X33ActualOrder:Decodable {
    struct Row:Decodable{let trace:String;let tick,warp:Int;let phase:String;let actionIndex:Int?;let glowZ,opticsZ:Double;let order:String}
    struct Sphere:Decodable{let vertices:Int;let positionSHA256:String;let center:[Double];let radius:Double}
    struct Geometry:Decodable{struct Mode:Decodable{let optic:Sphere};let mobileLive:Mode}
    let pin,tree:String;let glow:Sphere;let geometry:Geometry;let rows:[Row]
}
@main private struct SourceOrderChecks {
    static func columns(_ raw:[Double])throws->[SIMD4<Double>] {
        try require(raw.count==16,"source matrix length")
        return stride(from:0,to:16,by:4).map{SIMD4(raw[$0],raw[$0+1],raw[$0+2],raw[$0+3])}
    }
    static func main()throws {
        let a=CommandLine.arguments,d=JSONDecoder();try require(a.count==3,"source camera and actual Three RenderList oracle")
        let source=try d.decode(Advanced.self,from:Data(contentsOf:URL(fileURLWithPath:a[1]))),oracle=try d.decode(X33ActualOrder.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        try require(source.pin==CityX33StockPlayerSource.sourceRevision&&source.tree==CityX33StockPlayerSource.sourceTree&&oracle.pin==source.pin&&oracle.tree==source.tree,"source identity")
        try require(CityX33StockPlayerSource.opticalIndexRuns==[0..<1968,2736..<3564,1968..<2736,3564..<4392],"exact verified original optical sequence")
        let g=oracle.glow,o=oracle.geometry.mobileLive.optic,gc=CityX33StockPlayerSource.glowCenter,oc=CityX33StockPlayerSource.opticalCenter
        try require(g.vertices==2497&&o.vertices==919&&g.positionSHA256==CityX33StockPlayerSource.glowPositionSHA256&&o.positionSHA256==CityX33StockPlayerSource.opticalPositionSHA256&&g.center==[gc.x,gc.y,gc.z]&&o.center==[oc.x,oc.y,oc.z]&&g.radius==CityX33StockPlayerSource.glowRadius&&o.radius==CityX33StockPlayerSource.opticalRadius,"full original sphere, not current draw subset")
        var cursor=0,glowFirst=0,opticsFirst=0,largest=0.0,minGap=Double.infinity
        for trace in source.traces {for row in trace.rows where row.supported && row.camera?.permitted==true {
            let witness=oracle.rows[cursor];try require(witness.trace==trace.name&&witness.tick==row.tick&&witness.warp==row.warp&&witness.phase==row.phase&&witness.actionIndex==row.actionIndex,"actual RenderList identity")
            let m=try CityX33TransparentSourceHost.measure(clip:columns(row.camera!.glClip),model:columns(row.pose!.matrices[1]))
            let difference=max(abs(m.glowZ-witness.glowZ),abs(m.opticalZ-witness.opticsZ));largest=max(largest,difference);minGap=min(minGap,abs(m.glowZ-m.opticalZ))
            try require(difference<=1e-10,"actual Three clipZ mismatch \(cursor) \(difference)")
            if m.order == .glowThenOptics{glowFirst+=1;try require(witness.order=="glowThenOptics","actual dynamic order \(cursor)")}
            else{opticsFirst+=1;try require(witness.order=="opticsThenGlow","actual dynamic order \(cursor)")}
            cursor+=1
        }}
        try require(cursor==oracle.rows.count&&cursor==3080&&glowFirst==1814&&opticsFirst==1266&&minGap>3.29,"complete bidirectional original dynamic sort")
        let identity=try columns([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);var negative=0
        func reject(_ reason:CityX33TransparentOrderError,_ clip:[SIMD4<Double>],_ model:[SIMD4<Double>])throws {
            do{_=try CityX33TransparentSourceHost.measure(clip:clip,model:model);throw Failure("invalid pure source sort accepted")}
            catch let e as CityX33TransparentOrderError{try require(e==reason,"wrong refusal \(e)");negative+=1}
        }
        try reject(.invalidSource,[],identity);var nan=identity;nan[0].z = .nan;try reject(.invalidSource,nan,identity)
        var foreign=identity;foreign[3].w=0.5;try reject(.invalidSource,identity,foreign)
        var tie=identity;tie[2].z=0;try reject(.ambiguous,tie,identity)
        try require(negative==4,"negative source checks")
        print("X33 actual Three RenderList sort PASS rows=\(cursor) glow-first=\(glowFirst) optics-first=\(opticsFirst) max clipZ error=\(largest) min gap=\(minGap) negative=\(negative); CPU only")
    }
}
