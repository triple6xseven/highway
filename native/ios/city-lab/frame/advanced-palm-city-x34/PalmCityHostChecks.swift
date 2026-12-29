import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ what:String)throws {if !yes{throw Fail(what)}}
private struct Controlled:Decodable {
    struct Case:Decodable {
        struct Row:Decodable {let id:Int,words:[UInt32]}
        let label:String,x,z,time,reach:Double,eye:[Double],planes:[[Double]],width,height:Int
        let hits:[NativePalmVisualHit],rows:[Row]
        let pineCount:Int,controlled:Bool
        var input:CityTerrainVisualInput {.init(x:x,z:z,eye:eye,planes:planes,reach:reach,width:width,height:height,tick:0)}
    }
    let schema:Int,sourceRevision,sourceTree,fixtureSHA256:String,cases:[Case]
}
private struct Actual:Decodable {
    struct Trace:Decodable {
        struct Row:Decodable {
            struct State:Decodable {let x,z:Double,owner:Int}
            struct Camera:Decodable {let eye:[Double],planes:[[Double]]}
            struct Terrain:Decodable {let reach:Double}
            let tick,warp:Int,width,height:Int?,time:Double,phase:String,actionIndex:Int?,supported:Bool,state:State?,camera:Camera?,terrain:Terrain?
        }
        let name:String,rows:[Row]
    }
    let pin,tree:String,traces:[Trace]
}
private struct Population:Decodable {
    struct Row:Decodable {
        struct Batch:Decodable {let ids:[Int],matrixSHA256:String}
        let trace,phase:String,tick,warp:Int,actionIndex:Int?,time:Double,palmHits:[NativePalmVisualHit],instances:[String:Batch]
    }
    let pin,tree,advancedSHA:String,rows:[Row]
}
private func matrixWords(_ m:NativePalmInstanceMatrix)->[UInt32] {m.elements.map(\.bitPattern)}
private func digest(_ batch:NativePalmDrawBatch)->String {
    var data=Data();data.reserveCapacity(batch.count*64)
    for m in batch.models {for word in matrixWords(m){var x=word.littleEndian;withUnsafeBytes(of:&x){data.append(contentsOf:$0)}}}
    return CityArchiveDigest.hex(data)
}
@main enum PalmCityHostChecks {
    static func main(){do{try run()}catch{print("X34_PALM_HOST_FAIL \(error)");exit(1)}}
    static func run()throws {
        let a=CommandLine.arguments
        try require(a.count==5 || a.count==7,"usage: placement fixture, controlled witness, exact west archive, exact legacy archive [actual X32 source, actual X34 population]")
        func bytes(_ i:Int)throws->Data {try Data(contentsOf:URL(fileURLWithPath:a[i]))}
        let fixture=try bytes(1),west=try CityTileArchive(data:bytes(3),scope:.qualifiedWest),east=try CityTileArchive(data:bytes(4))
        let catalogue=try CityAdvancedPalmCatalogue.load(data:fixture,archive:west)
        try require(catalogue.count==76&&catalogue.tileCount==22&&catalogue.physicalIDs.count==12,"original catalogue identity")
        let sourceBytes=try bytes(2),src=try JSONDecoder().decode(Controlled.self,from:sourceBytes)
        try require(CityArchiveDigest.hex(sourceBytes)=="fff31479a68752395528fed688c3494ba0bdf6191eac40653ac7afb08107aeba"&&src.schema==1&&src.sourceRevision==CityTileGrid.sourceRevision&&src.sourceTree==CityTileGrid.sourceTree&&src.fixtureSHA256==CityAdvancedPalmCatalogue.sourceSHA256,"actual controlled original source")
        var rows=0,context=0,seen=Set<Int>(),over=0,maxVisited=0,maxTiles=0,hidden=0,zeroRegrow=0
        for c in src.cases {
            let got=try catalogue.project(c.input,time:c.time,hits:c.hits)
            try require(got.batch.siteIDs==c.rows.map(\.id),"exact ordered source rows \(c.label) want \(c.rows.map(\.id)) got \(got.batch.siteIDs)")
            // Every packed matrix word, including signs of zero; no sorted
            // comparison or float tolerance hides a wrong source instance.
            for (m,o) in zip(got.batch.models,c.rows){try require(matrixWords(m)==o.words,"exact source matrix \(c.label) ID \(o.id) got \(matrixWords(m)) want \(o.words)")}
            rows+=got.batch.count;context+=got.contextIDs.count;seen.formUnion(got.batch.siteIDs);maxVisited=max(maxVisited,got.visitedSites);maxTiles=max(maxTiles,got.visitedTiles)
            if got.visibleBeforeBudget>31{over+=1;try require(got.batch.count==31,"source Eco capacity")}
            if c.label.hasPrefix("damage-"),let hit=c.hits.first {
                if c.time<16{try require(!got.batch.siteIDs.contains(hit.id),"actual reduced damage hide");hidden+=1}
                if c.time==16,let i=got.batch.siteIDs.firstIndex(of:hit.id){try require(got.batch.models[i].right.x==0&&got.batch.models[i].up.y==0&&got.batch.models[i].back.z==0,"exact zero first-regrow visible row");zeroRegrow+=1}
            }
        }
        try require(rows==6197&&context==4622&&seen.count==76&&over>0&&hidden==5&&zeroRegrow==1,"actual complete original preview/cap/hit coverage")
        print("X34_PALM_CONTROLLED_SOURCE_PASS cases=\(src.cases.count) rows=\(rows) words=\(rows*16) contextRows=\(context) unique=\(seen.count) overBudget=\(over) hidden=\(hidden) zeroRegrow=\(zeroRegrow) maxVisitedSites=\(maxVisited) maxVisitedTiles=\(maxTiles)")
        var denied=0
        func rejects(_ label:String,_ act:()throws->Void)throws {
            do{try act();throw Fail("invalid source admitted \(label)")}catch is CityAdvancedPalmError{denied+=1}catch is CityTerrainVisualSelectionError{denied+=1}
        }
        try rejects("legacy archive"){_=try CityAdvancedPalmCatalogue.load(data:fixture,archive:east)}
        var mutated=fixture;mutated[0] ^= 1
        try rejects("fixture changed"){_=try CityAdvancedPalmCatalogue.load(data:mutated,archive:west)}
        try rejects("fixture truncated"){_=try CityAdvancedPalmCatalogue.load(data:fixture.dropLast(),archive:west)}
        try rejects("fixture extra"){_=try CityAdvancedPalmCatalogue.load(data:fixture+Data([0]),archive:west)}
        // Syntactically valid changed source coordinate with same length must
        // fail, not merely a JSON decoder failure. This control catches a
        // compiled omitted-SHA mutant before other schema gates.
        let text=String(decoding:fixture,as:UTF8.self),anchor="\"angle\":"
        let i=text.range(of:anchor)!.upperBound;var chars=Array(text);let j=text.distance(from:text.startIndex,to:i);chars[j]=chars[j]=="1" ? "2":"1"
        let changed=Data(String(chars).utf8)
        try require(changed.count==fixture.count,"same source input length")
        try rejects("same-size changed visual metadata"){_=try CityAdvancedPalmCatalogue.load(data:changed,archive:west)}
        let base=src.cases.first!.input
        func input(x:Double?=nil,z:Double?=nil,planes:[[Double]]?=nil,reach:Double?=nil,width:Int?=nil,tick:Int?=nil)->CityTerrainVisualInput {
            .init(x:x ?? base.x,z:z ?? base.z,eye:base.eye,planes:planes ?? base.planes,reach:reach ?? base.reach,width:width ?? base.width,height:base.height,tick:tick ?? base.tick)
        }
        for (i,v) in [input(x:.nan),input(z:1_000_001),input(planes:[]),input(planes:Array(repeating:[0,0,0,0],count:6)),input(reach:464),input(width:0),input(tick:-1)].enumerated(){try rejects("view \(i)"){_=try catalogue.project(v,time:0,hits:[])}}
        for (i,hits) in [[NativePalmVisualHit(id:6538,at:0,vx:0,vz:0)],[.init(id:6559,at:0,vx:0,vz:0),.init(id:6559,at:0,vx:0,vz:0)],[.init(id:6559,at:1,vx:0,vz:0)],[.init(id:6559,at:0,vx:.nan,vz:0)],[.init(id:6559,at:0,vx:201,vz:0)],[.init(id:6559,at:0,vx:0.25,vz:0)],[.init(id:6559,at:-1,vx:0,vz:0)]].enumerated(){try rejects("event \(i)"){_=try catalogue.project(base,time:0,hits:hits)}}
        try rejects("invalid event clock"){_=try catalogue.project(base,time:.infinity,hits:[])}
        try rejects("uncommitted source clock"){_=try catalogue.palmEvents(.init(),time:1)}
        try require(try catalogue.palmEvents(.init(),time:0).isEmpty,"initial actual history clock")
        print("X34_PALM_NEGATIVES_PASS \(denied)")
        if a.count==7 {
            let original=try bytes(5),population=try bytes(6)
            try require(CityArchiveDigest.hex(original)=="af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e"&&CityArchiveDigest.hex(population)=="250e873d1e493b7291a8199239247b5bf3897fcbbb5d181244f79a1472cd7ef2","exact actual original source+population fixture")
            let actual=try JSONDecoder().decode(Actual.self,from:original),expected=try JSONDecoder().decode(Population.self,from:population)
            try require(actual.pin==CityTileGrid.sourceRevision&&expected.pin==actual.pin&&actual.tree==CityTileGrid.sourceTree&&expected.tree==actual.tree&&expected.advancedSHA==CityArchiveDigest.hex(original),"actual source identity")
            var idx=0,noCamera=0,rendered=0,total=0,outside=0,four=0,westOnly=0,unique=Set<Int>(),peak=0,visits=[Int]()
            for t in actual.traces {for r in t.rows {
                if !r.supported{try require(r.camera==nil,"unsupported original view remains absent");noCamera+=1;continue}
                guard let state=r.state,let cam=r.camera,let terrain=r.terrain,let width=r.width,let height=r.height,idx<expected.rows.count else{throw Fail("actual row unavailable")}
                let o=expected.rows[idx];idx+=1
                try require(o.trace==t.name&&o.tick==r.tick&&o.warp==r.warp&&o.phase==r.phase&&o.actionIndex==r.actionIndex&&o.time==r.time,"actual source row join")
                let input=CityTerrainVisualInput(x:state.x,z:state.z,eye:cam.eye,planes:cam.planes,reach:terrain.reach,width:width,height:height,tick:r.tick)
                let got=try catalogue.project(input,time:r.time,hits:o.palmHits),want=o.instances["tree.palm"]
                try require(got.batch.siteIDs==(want?.ids ?? []),"actual route exact source IDs \(t.name) tick \(r.tick) \(got.batch.siteIDs) != \(want?.ids ?? [])")
                if let want{try require(digest(got.batch)==want.matrixSHA256,"actual route exact source matrices \(t.name) tick \(r.tick)");rendered+=1}
                total+=got.batch.count;outside+=got.contextIDs.count;unique.formUnion(got.batch.siteIDs);peak=max(peak,got.batch.count);visits.append(got.visitedSites)
                if CityTileGrid.scopeIDs.contains(state.owner){four+=1}else{westOnly+=1}
            }}
            try require(idx==3080&&idx==expected.rows.count&&noCamera==4&&rendered==2297&&total==17766&&unique.count==32&&peak==18&&four==2702&&westOnly==378,"actual original route corpus coverage")
            let sorted=visits.sorted();print("X34_PALM_ACTUAL_ROUTE_PASS views=\(idx) visibleViews=\(rendered) rows=\(total) words=\(total*16) contextRows=\(outside) unique=\(unique.count) max=\(peak) fourTile=\(four) westOnlySource=\(westOnly) unsupported=\(noCamera) visitedSitesP50=\(sorted[sorted.count/2]) P95=\(sorted[sorted.count*95/100])")
        }
    }
}
