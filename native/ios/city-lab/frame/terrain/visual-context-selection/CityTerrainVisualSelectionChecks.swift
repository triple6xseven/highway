import Foundation
private enum Failure:Error {case missing(String),invariant(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw Failure.invariant(what)}}
private func require<T>(_ x:T?,_ what:String)throws->T {guard let x else{throw Failure.missing(what)};return x}
private func refused<T>(_ label:String,_ body:()throws->T)throws {
    do{_=try body()}catch let e as CityTerrainVisualSelectionError {
        _=e;return
    }catch{throw error}
    throw Failure.invariant("unexpected admission "+label)
}
private struct Witness:Decodable {
    let schema:Int,sourceRevision,sourceTree,three,node,v8,regionsSHA256:String
    let templateRows:[[Int]],coverage:[Int],steps:[Step]
    struct Step:Decodable {
        let label:String
        let tick,width,height:Int
        let x,z,reach:Double
        let eye:[Double],planes:[[Double]],bins:[[[UInt32]]]
        var input:CityTerrainVisualInput {.init(x:x,z:z,eye:eye,planes:planes,reach:reach,width:width,height:height,tick:tick)}
    }
}
private func changed(_ v:CityTerrainVisualInput,x:Double?=nil,eye:[Double]?=nil,planes:[[Double]]?=nil,reach:Double?=nil,width:Int?=nil,height:Int?=nil)->CityTerrainVisualInput {
    .init(x:x ?? v.x,z:v.z,eye:eye ?? v.eye,planes:planes ?? v.planes,reach:reach ?? v.reach,width:width ?? v.width,height:height ?? v.height,tick:v.tick)
}
private func p(_ values:[UInt64],_ percent:Int)->UInt64 {
    values.sorted()[(values.count*percent+99)/100-1]
}
@main struct CityTerrainVisualSelectionChecks {
    @MainActor static func main() {
        do{try run()}catch{
            FileHandle.standardError.write(Data(("CITY_TERRAIN_SELECTION_FAIL "+String(describing:error)+"\n").utf8))
            exit(1)
        }
    }
    @MainActor static func run()throws {
        let args=CommandLine.arguments
        guard args.count==3 else{throw Failure.missing("regions and original source witness")}
        let bytes=try Data(contentsOf:URL(fileURLWithPath:args[1])),witness=try Data(contentsOf:URL(fileURLWithPath:args[2])),
            w=try JSONDecoder().decode(Witness.self,from:witness)
        try need(w.schema==1 && w.sourceRevision==CityTerrainVisualContext.sourceRevision && w.sourceTree==CityTerrainVisualContext.sourceTree &&
                 w.regionsSHA256==CityTerrainVisualContext.regionSHA256 && w.templateRows==[[4,6],[441,2400],[197,936],[112,426]] &&
                 w.three=="187" && w.node=="v24.24.0" && w.v8=="13.6.233.17-node.66" && w.steps.count==151 && CityArchiveDigest.hex(witness)=="48706aad2dc5173322eb88cd4b081704e75027a0f9abf53820671a1435ee2f14","source fixture contract")
        let context=try CityTerrainVisualContext(bytes),cache=CityTerrainVisualSelectionCache(context)
        let run=try require(cache.begin(),"first CPU selection run")
        try need(cache.begin()==nil,"begin not an implicit owner replacement")
        var coverage=[Int](repeating:0,count:8),prior:CityTerrainVisualSelectionCache.Receipt?
        for step in w.steps {
            let frame=try require(cache.select(step.input,run:run),"actual projection "+step.label)
            try need(frame.bins.count==8 && step.bins.count==8 && cache.isCurrentSelection(frame),"eight exact bin identities / current receipt")
            if let prior,prior.input != step.input{try need(!cache.isCurrentSelection(prior),"previous changed view retired")}
            for (bin,expected) in zip(frame.bins,step.bins) {
                try need(bin.template.rawValue==bin.index%4 && bin.outer==(bin.index>=4) && bin.rows.count==expected.count,"source ordered bin parity "+step.label+" bin "+String(bin.index))
                let actual=bin.rows.map{[UInt32($0.patch),UInt32($0.owner),$0.worldXWord,$0.worldZWord]}
                try need(actual==expected,"source ordered bin parity "+step.label+" bin "+String(bin.index))
                for row in bin.rows {
                    let flagOffset=row.patch*32+24
                    try need(row.districtFinish==(bytes[flagOffset]&4 != 0),"source district flag")
                }
                coverage[bin.index]+=bin.rows.count
            }
            try need(Set(frame.bins.flatMap{$0.rows.map(\.patch)}).count==frame.bins.flatMap(\.rows).count,"no duplicated wrapped identity")
            let count=cache.projectionCount
            let hit=try require(cache.select(step.input,run:run),"same request numerical repeat")
            try need(cache.projectionCount==count && cache.isCurrentSelection(frame) && cache.isCurrentSelection(hit) && frame.bins==hit.bins,"reuse exact unchanged camera only")
            prior=frame
        }
        try need(coverage==w.coverage && coverage.reduce(0,+)==5765 && coverage.allSatisfy{$0>0},"actual source all bin coverage")
        // Last four actual source observations use same tick, dimensions
        // change, camera turns, then returns. A real Stage event is needed
        // to call cut; this test is the CPU consumer's same-clock contract.
        let a=w.steps[w.steps.count-4].input,b=w.steps[w.steps.count-3].input,c=w.steps[w.steps.count-2].input,d=w.steps.last!.input
        try need(a==d && a.tick==b.tick && b.tick==c.tick && a != b && b != c,"actual same-clock source views")
        let before=try require(cache.select(a,run:run),"before cut")
        let newRun=try require(cache.cut(run),"same-clock explicit cut")
        try need(newRun != run && !cache.isCurrentSelection(before),"same-clock cut did not retire previous selection")
        try need(cache.cut(run)==nil && !cache.retire(run),"stale cut leaves replacement alone")
        let new=try require(cache.select(d,run:newRun),"same-clock current source")
        try need(new.input==before.input && new.bins==before.bins && !cache.isCurrentSelection(before) && cache.isCurrentSelection(new),"same-clock cut preserved values not authority")
        try need(try cache.select(changed(a,x:.nan),run:run)==nil,"old run checked before invalid view")
        try need(cache.isCurrentSelection(new),"old run cannot invalidate replacement")
        let foreignCache=CityTerrainVisualSelectionCache(context),foreignRun=try require(foreignCache.begin(),"independent binding")
        let foreign=try require(foreignCache.select(a,run:foreignRun),"foreign exact same numerical selection")
        try need(!cache.isCurrentSelection(foreign) && !foreignCache.isCurrentSelection(new),"foreign same-numbers never current")
        try need(try cache.select(a,run:foreignRun)==nil && !cache.retire(foreignRun) && cache.cut(foreignRun)==nil && cache.isCurrentSelection(new),"foreign run cannot change current CPU receipt")
        // Actual sealed data fails closed on mutation before parsing.
        var mutated=bytes;mutated[32]^=1
        try refused("same-length changed original region bytes"){try CityTerrainVisualContext(mutated)}
        try refused("short original region bytes"){try CityTerrainVisualContext(Data(bytes.dropLast()))}
        let invalid=[changed(a,x:.nan),changed(a,eye:[0,0]),changed(a,planes:[[0,0,0,0]]),
                     changed(a,planes:[[0,0,0,0]]+Array(a.planes.dropFirst())),changed(a,reach:465),
                     changed(a,reach:.infinity),changed(a,width:0),changed(a,height:16385)]
        for (i,v) in invalid.enumerated(){
            let prev=try require(cache.select(a,run:newRun),"fresh good before invalid")
            try refused("invalid view "+String(i)){try cache.select(v,run:newRun)}
            try need(!cache.isCurrentSelection(prev),"bad current input retires previous receipt")
        }
        let ending=try require(cache.select(a,run:newRun),"current before retire")
        try need(cache.retire(newRun) && !cache.isCurrentSelection(ending),"retired logical owner no current evidence")
        let fresh=try require(cache.begin(),"fresh selection owner")
        let reopened=try require(cache.select(a,run:fresh),"same numbers new run")
        try need(!cache.isCurrentSelection(ending) && cache.isCurrentSelection(reopened) && ending.bins==reopened.bins,"one metadata instance, new owner, no old receipt revival")
        print("CITY_TERRAIN_NATIVE_SELECTION_PASS sourceCases=\(w.steps.count) rows=\(coverage.reduce(0,+)) binCoverage=\(coverage) metadataBytes=\(bytes.count) exactF32Origins=1 sameClockCut=1 invalidViews=8 foreign/stale=1 noGPU=1")
        // Screening only. Different views traverse the actual original
        // region table with a full box test; an identical request reuses
        // CPU rows. No comparison to rendered/device frame times.
        let inputs=w.steps.prefix(147).map(\.input)
        var checksum=0,projections=[UInt64](),hits=[UInt64]()
        for i in 0..<1536 {
            let input=inputs[i%inputs.count],start=DispatchTime.now().uptimeNanoseconds
            let first=try require(cache.select(input,run:fresh),"host projection sample")
            var dt=DispatchTime.now().uptimeNanoseconds-start
            if i>=64{projections.append(dt)}
            let secondStart=DispatchTime.now().uptimeNanoseconds
            let second=try require(cache.select(input,run:fresh),"host exact repeat")
            dt=DispatchTime.now().uptimeNanoseconds-secondStart
            if i>=64{hits.append(dt)}
            checksum &+= first.bins[i%8].rows.count;checksum &+= second.bins[i%8].rows.count
        }
        print("CITY_TERRAIN_SELECTION_HOST_SCREEN n=\(projections.count) projection_p50_ns=\(p(projections,50)) projection_p95_ns=\(p(projections,95)) identical_hit_p50_ns=\(p(hits,50)) identical_hit_p95_ns=\(p(hits,95)) checksum=\(checksum)")
    }
}
