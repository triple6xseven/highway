import Foundation
@main enum RibbonChecks {
    struct Bad:Error{}
    static func check(_ v:Bool) throws {if !v{throw Bad()}}
    static func main()throws {
        let base=URL(fileURLWithPath:CommandLine.arguments[1]),manifest=try Data(contentsOf:base.appendingPathComponent("SaffronRibbonPlan.json")),rows=try Data(contentsOf:base.appendingPathComponent("SaffronRibbonRows.bin"))
        let mode=try StockPassMode(handling:"sport",ruleset:StockPassMode.supportedRuleset,scope:"standalone-pass",stock:true)
        let route=try SaffronPassRoute(mode:mode),r=try SaffronRoadRibbon.build(route:route,planBytes:manifest,sourceRows:rows)
        try check(r.vertices.count==50_414 && r.indices.count==280_800 && r.sections.count==60)
        try check(r.lapTranslation.x==124.7631620864512 && r.lapTranslation.y == -139.20000000000002 && r.lapTranslation.z == -1887.282538577434)
        var checks=0
        for s in r.sections {
            try check(s.indices.count==4_680 && s.firstStation == -2400+checks*120)
            try check([s.min.x,s.min.y,s.min.z,s.max.x,s.max.y,s.max.z].allSatisfy{$0.isFinite})
            for i in s.indices {
                let p=r.vertices[Int(r.indices[i])].position
                try check(p.x>=s.min.x&&p.x<=s.max.x&&p.y>=s.min.y&&p.y<=s.max.y&&p.z>=s.min.z&&p.z<=s.max.z)
            };checks+=1
        }
        for seam in [1200,2400] {
            let edge=UInt32(seam*14)
            let previous=r.indices[(seam-1)*78..<seam*78],next=r.indices[seam*78..<(seam+1)*78]
            for col in 0..<14 {try check(previous.contains(edge+UInt32(col))&&next.contains(edge+UInt32(col)))}
        }
        var negatives=0
        var stale=rows;stale[8]^=1
        do{_=try SaffronRoadRibbon.build(route:route,planBytes:manifest,sourceRows:stale);throw Bad()}catch SaffronRoadRibbon.Failure.sourceRow{negatives+=1}
        do{_=try SaffronRoadRibbon.build(route:route,planBytes:manifest,sourceRows:rows.dropLast());throw Bad()}catch SaffronRoadRibbon.Failure.layout{negatives+=1}
        let raw=String(data:manifest,encoding:.utf8)!
        for (old,new) in [("\"ridge1\"","\"canyon\""),("\"index\": 1","\"index\": 0"),("\"direction\": 1","\"direction\": -1"),("\"layout\": 1","\"layout\": 2"),("124.7631620864512","67.41869679390788"),("6.399999618530273","6.0")] {
            let altered=Data(raw.replacingOccurrences(of:old,with:new).utf8)
            do{_=try SaffronRoadRibbon.build(route:route,planBytes:altered,sourceRows:rows);throw Bad()}catch SaffronRoadRibbon.Failure.identity{negatives+=1}catch SaffronRoadRibbon.Failure.layout{negatives+=1}
        }
        print("SAFFRON_NATIVE_RIBBON_PASS rows=3601 exactFloat32Words=151242 sourceRailColumns=14 vertices=50414 triangles=93600 originalIndexCorners=280800 sections=60 translatedSeams=2 negatives=\(negatives) originalShaderNotRendered=true")
    }
}
