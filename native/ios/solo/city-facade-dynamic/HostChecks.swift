import Foundation
private enum Failure:Error{case mismatch(String)}
private func need(_ ok:Bool,_ what:String)throws{if !ok{throw Failure.mismatch(what)}}
private struct Wire:Decodable {
    struct ShadeRow:Decodable{let id,tile:Int;let x,z,side:Double;let points:[[Double]]}
    struct ArchRow:Decodable{let time:Double,reduced:Bool,hits:[CityFacadeDynamic.Hit],matrices:[[Double]]}
    struct ShelterRow:Decodable{let id:Int,time:Double,reduced:Bool,event:CityFacadeDynamic.Hit?,matrices:[[Double]]}
    let heightSHA:String,shades:[ShadeRow],archCases:[ArchRow],shelterCases:[ShelterRow]
}
private struct Population:Decodable{struct Row:Decodable{let tick:Int,dynamicRanges:[[Double]]};let rows:[Row]}
@main enum HostChecks{
    static func main()throws{
        let a=CommandLine.arguments;try need(a.count==6,"arguments")
        let prior=URL(fileURLWithPath:a[1]),base=try CityBuildingsVisualPack.load(root:prior.appendingPathComponent("base"))
        let pack=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:prior.appendingPathComponent("supplement"),asterionRoot:URL(fileURLWithPath:a[2]))
        let witness=try Data(contentsOf:URL(fileURLWithPath:a[3]))
        try need(CityArchiveDigest.hex(witness)=="3e78509974e663508aea6987dec328ffbea8346872fc66a89c3ad1b5269fc21a","source witness")
        let w=try JSONDecoder().decode(Wire.self,from:witness)
        let terrain=try CityTrafficOnlyTerrain.load(from:URL(fileURLWithPath:a[4]))
        try need(w.heightSHA==CityTrafficOnlyTerrain.originalSHA256,"original height field")
        let pieces=try CityFacadeDynamic.Shade.source.map{try CityFacadeDynamic.pieces(pack:pack,shade:$0)}
        var sourcePoints=0
        for(s,d)in zip(CityFacadeDynamic.Shade.source,w.shades){
            try need(s.id==d.id && s.tile==d.tile && s.x==d.x && s.z==d.z && s.side==d.side,"original shade anchors")
            for(p,q)in zip(pieces[s.id],d.points){let flat=p.flatMap{[$0.x,$0.y,$0.z]};try need(flat==q,"original indexed point order");sourcePoints+=p.count}
        }
        var words=0,exact=0,maximum=0.0,floatMax=0.0
        func compare(_ m:[CityFacadeMatrix],_ expected:[[Double]])throws{
            try need(m.count==expected.count,"matrix count")
            for (p,q) in zip(m,expected){
                for(x,y)in zip(p.words,q){
                    words+=1;if x.bitPattern==y.bitPattern{exact+=1};maximum=max(maximum,abs(x-y))
                    floatMax=max(floatMax,Double(abs(Float(x)-Float(y))))
                    try need(abs(x-y)<=1e-10*max(1,abs(y)),"original matrix word \(x) != \(y)")
                }
            }
        }
        for r in w.archCases{try compare(CityFacadeDynamic.arch(r.hits,time:r.time,reduced:r.reduced),r.matrices)}
        for r in w.shelterCases{
            let s=CityFacadeDynamic.Shade.source[r.id]
            try compare(CityFacadeDynamic.shelter(s,pieces:pieces[s.id],event:r.event,time:r.time,reduced:r.reduced,elevation:{try terrain.baseElevation(x:$0,z:$1)}),r.matrices)
        }
        let identity=try CityFacadeDynamic.packet(arch:Array(repeating:.identity,count:3),shelters:Array(repeating:Array(repeating:.identity,count:4),count:7))
        try need(identity.count==124 && identity.count*MemoryLayout<SIMD4<Float>>.stride==1984,"31 matrix ABI")
        for t in 0...255{
            let valid=CityBuildingsVisualPack.supportedKind(t)||(160..<184).contains(t)||(200..<228).contains(t)
            let tag=try? CityFacadeDynamic.Tag.decode(t);try need((tag != nil)==valid,"tag domain")
            if let tag{if (160..<184).contains(t){try need(tag.slot==(t-160)/8&&tag.material==(t-160)%8,"arch tag")}
                else if (200..<228).contains(t){try need(tag.slot==3+t-200&&tag.material==4,"shelter tag")}
                else{try need(tag.slot==nil&&tag.material==t,"static tag")}}
        }
        let pop=try Data(contentsOf:URL(fileURLWithPath:a[5]));try need(CityArchiveDigest.hex(pop)=="661f68da18df32e80c5d6b757592eb06b358fedc73cb6115059cc0ffbdac6498","actual source population")
        let p=try JSONDecoder().decode(Population.self,from:pop)
        var windows=0,restored=0,tiles=Set<Int>(),full=0
        for f in p.rows{for r in f.dynamicRanges{
            let id=Int(r[0]),start=Int(r[1]),count=Int(r[2]),old=Int(r[3])
            let row=try CityFacadeDynamic.completeWindow(pack:pack,id:id,indices:start..<(start+count))
            try need(row.formerOmitted==old&&row.full.count==count&&row.mesh.id==id,"original dynamic window")
            windows+=1;full+=row.full.count;restored+=old;if old>0{tiles.insert(id)}
        }}
        try need(windows==28439&&restored==654630&&tiles==[148,167]&&p.rows.count==2461,"actual source dynamic coverage")
        var rejected=0
        for id in [-1,324]{do{_=try CityFacadeDynamic.completeWindow(pack:pack,id:id,indices:0..<3)}catch{rejected+=1}}
        do{_=try CityFacadeDynamic.completeWindow(pack:pack,id:148,indices:1..<4)}catch{rejected+=1}
        do{_=try CityFacadeDynamic.arch([],time:Double.nan,reduced:true)}catch{rejected+=1}
        do{_=try CityFacadeDynamic.packet(arch:[],shelters:[])}catch{rejected+=1}
        try need(rejected==5,"negative checks")
        print("ASHLEY_FACADE_DYNAMIC_HOST_PASS shelterPoints=\(sourcePoints) archCases=\(w.archCases.count) shelterCases=\(w.shelterCases.count) matrixWords=\(words) exact=\(exact) max=\(maximum) floatMax=\(floatMax) windows=\(windows) restoredIndices=\(restored) fullIndices=\(full) refusals=\(rejected) packetBytes=1984 GPU=false activation=false")
    }
}
