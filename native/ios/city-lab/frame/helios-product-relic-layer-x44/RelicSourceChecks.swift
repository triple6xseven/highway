import Foundation

struct RelicSourceRowsX44:Decodable {
    struct Relic:Decodable {let ids:[Int],count:Int,matrixSHA256,matrix:String}
    struct Row:Decodable {
        let trace:String,tick:Int,x,z,time:Double,planes:[[Double]],relic:Relic
        // Original X42 source row contains found/left inside `relic`.
        private enum CodingKeys:String,CodingKey{case trace,tick,x,z,time,planes,relic}
        private enum HuntKeys:String,CodingKey{case found,left}
        let found:[Int],left:Int
        init(from decoder:Decoder)throws{
            let c=try decoder.container(keyedBy:CodingKeys.self)
            trace=try c.decode(String.self,forKey:.trace);tick=try c.decode(Int.self,forKey:.tick);x=try c.decode(Double.self,forKey:.x);z=try c.decode(Double.self,forKey:.z);time=try c.decode(Double.self,forKey:.time);planes=try c.decode([[Double]].self,forKey:.planes);relic=try c.decode(Relic.self,forKey:.relic)
            let h=try c.nestedContainer(keyedBy:HuntKeys.self,forKey:.relic);found=try h.decode([Int].self,forKey:.found);left=try h.decode(Int.self,forKey:.left)
        }
    }
    let schema:Int,pin,tree:String,rows:[Row]
}
struct RelicControlX44:Decodable {
    struct Row:Decodable {
        let id,kind:String,reduced:Bool,x,z,time:Double,prototype:Bool,found:[Int]?,left:Int?,eye,view,projection:[Double],planes:[[Double]],relic:RelicSourceRowsX44.Relic
        let tick,target,hits:Int?
        func state()throws->CityRelicReadStateX44 {try .init(x:x,z:z,time:time,prototype:prototype,reduced:reduced,hunt:.init(found:found,left:left))}
        func camera()throws->CityRelicViewX44 {try .init(lane:.sourceControl,eye:eye,projection:projection,view:view,planes:planes,width:896,height:414)}
    }
    struct Pickup:Decodable {let id,tick:Int,start,before,after,found:[Int]}
    let schema:Int,pin,tree,three:String,rows:[Row],pickup:[Pickup]
}
private func requireX44(_ condition:Bool,_ what:String)throws {if !condition{print("X44_FAIL",what);throw CityRelicLayerErrorX44.source}}
private func refusesX44(_ expected:CityRelicLayerErrorX44,_ what:String,_ work:()throws->Void)throws{
    do{try work();throw CityRelicLayerErrorX44.source}catch let got as CityRelicLayerErrorX44{try requireX44(got==expected,what+" got \(got)")}
}
/// A source-qualification provider only. Not a real native Hunt owner.
/// Its mutable fixture cursor is never compiled into a product app.
@MainActor final class RelicFixtureReadSourceX44:CityRelicSessionReadSourceX44 {
    let isSourceFixture=true
    var current:CityRelicSessionReadX44?
    func currentRelicRead()throws->CityRelicSessionReadX44?{current}
}
#if X44_RELIC_SOURCE_CHECK
@main struct RelicSourceChecksX44 {
    @MainActor static func main()throws {
        let a=CommandLine.arguments
        let asset=try CityHeliosRailRelicAssets.load(from:URL(fileURLWithPath:a[1])),mesh=try CityRelicMeshX44(asset)
        let raw=try Data(contentsOf:URL(fileURLWithPath:a[2])),ctrl=try Data(contentsOf:URL(fileURLWithPath:a[3])),angles=try Data(contentsOf:URL(fileURLWithPath:a[4]))
        try requireX44(CityArchiveDigest.hex(raw)=="403b4ca1dd58f8cfd98d7737e473201c95d5abbadf9962380169e87722109e45"&&CityArchiveDigest.hex(ctrl)=="9243b48b1710bfa64ceb09d06b763e5efa91007927780fa984a991ff90fa5154"&&CityArchiveDigest.hex(angles)=="15ddef397548ff99fd975df5a77df1a88952ac40481cd8902fb40b9432889cda","exact original sources")
        let source=try JSONDecoder().decode(RelicSourceRowsX44.self,from:raw),controls=try JSONDecoder().decode(RelicControlX44.self,from:ctrl)
        try requireX44(source.rows.count==1202&&controls.rows.count==715&&source.pin==CityTileGrid.sourceRevision&&controls.pin==source.pin&&source.tree==CityTileGrid.sourceTree&&controls.tree==source.tree,"source envelope")
        // Independent source exact trig words, no platform fallback.
        var trigMismatch=0,maxTrig=0.0
        for i in stride(from:0,to:angles.count,by:24){
            func val(_ o:Int)->Double{angles.withUnsafeBytes{Double(bitPattern:UInt64(littleEndian:$0.loadUnaligned(fromByteOffset:i+o,as:UInt64.self)))}}
            let x=val(0),s=val(8),c=val(16),sn=CityRelicSpinTrigX44.sin(x),cs=CityRelicSpinTrigX44.cos(x)
            if s.bitPattern != sn.bitPattern||c.bitPattern != cs.bitPattern{trigMismatch+=1;maxTrig=max(maxTrig,abs(sn-s),abs(cs-c));if trigMismatch<4{print("X44_TRIG_DIFF",x,s.bitPattern,sn.bitPattern,c.bitPattern,cs.bitPattern)}}
        }
        try requireX44(angles.count==20860*24&&trigMismatch==0,"exact source spin trig mismatch \(trigMismatch) max \(maxTrig)")
        try requireX44(CityRelicSpinTrigX44.sin(8192.01).isNaN&&CityRelicSpinTrigX44.cos(-8192.01).isNaN,"spin outside medium envelope")
        func compare(_ s:CityRelicSelectionX44,_ expected:RelicSourceRowsX44.Relic,_ id:String)throws {
            let m=Data(base64Encoded:expected.matrix) ?? Data(),got=s.matrixBytes
            if s.rows.map(\.id) != expected.ids || got != m{if let first=zip(got,m).enumerated().first(where:{$0.element.0 != $0.element.1}){print("X44_MATRIX_DIFF",id,first.offset,first.element)};throw CityRelicLayerErrorX44.source}
            try requireX44(s.rows.count==expected.count&&CityArchiveDigest.hex(m)==expected.matrixSHA256,"source matrix seal \(id)")
        }
        var active=0,actualRows=0,actualIDs=Set<Int>()
        for r in source.rows {
            let s=try CityRelicReadStateX44(x:r.x,z:r.z,time:r.time,prototype:false,reduced:true,hunt:.init(found:r.found,left:r.left))
            let rows=try CityRelicSelectionX44.select(mesh:mesh,state:s,planes:r.planes);try compare(rows,r.relic,"\(r.trace)/\(r.tick)")
            if !rows.rows.isEmpty{active+=1};actualRows+=rows.rows.count;rows.rows.forEach{actualIDs.insert($0.id)}
        }
        try requireX44(active==687&&actualRows==687&&actualIDs==Set([23,60]),"all actual X41 source views")
        var n=0,ids=Set<Int>(),unknown=0,zeroScale=0
        for r in controls.rows {
            if r.found==nil{try refusesX44(.unknownHunt,"unknown is not empty"){_=try r.state()};unknown+=1;continue}
            let state=try r.state(),camera=try r.camera(),rows=try CityRelicSelectionX44.select(mesh:mesh,state:state,planes:camera.planes)
            try compare(rows,r.relic,r.id);n+=rows.rows.count;rows.rows.forEach{ids.insert($0.id);if $0.matrix.prefix(12).allSatisfy({$0==0}){zeroScale+=1}}
        }
        try requireX44(n==754&&ids.count==70&&unknown==1&&zeroScale>=140,"all original control rows")
        try requireX44(controls.pickup.map(\.id)==[50,60,68]&&controls.pickup.allSatisfy({$0.tick==251&&$0.before.contains($0.id)&&(!$0.after.contains($0.id))&&$0.found.contains($0.id)}),"actual original source drive collection")
        for (f,l) in [([1,1],68),([70],69),([2,1],68),([],69),([-1],69)]{try refusesX44(.hunt,"invalid collection registry"){_=try CityRelicHuntViewX44(found:f,left:l)}}
        for t in [-1,3600,Double.nan]{try refusesX44(.scope,"unsupported clock"){_=try CityRelicReadStateX44(x:0,z:0,time:t,prototype:false,reduced:false,hunt:.init(found:[],left:70))}}
        for (n,want) in [(0,[]),(1,[0..<1]),(60,[0..<60]),(61,[0..<60,60..<61]),(70,[0..<60,60..<70])]{let got=try CityRelicDrawPlanX44.ranges(n);try requireX44(got==want,"bounded original capacity")}
        try refusesX44(.scope,"invalid 71st relic"){_=try CityRelicDrawPlanX44.ranges(71)}
        // Only a test fixture provider; actual product provider not implemented.
        let r=controls.rows[0],sourceFixture=RelicFixtureReadSourceX44(),authority=CityRelicSessionReadAuthorityX44(source:sourceFixture),other=CityRelicSessionReadAuthorityX44(source:sourceFixture),run=UUID(),continuity=UUID()
        let current=try CityRelicSessionReadX44(run:run,continuity:continuity,presentation:1,sessionRevision:1,huntRevision:1,state:r.state(),view:r.camera())
        try refusesX44(.unknownHunt,"no signed source state"){_=try authority.signCurrent()}
        sourceFixture.current=current;let signed=try authority.signCurrent(),plan=try CityRelicDrawPlanX44(mesh:mesh,authority:authority,signed:signed)
        try compare(plan.selection,r.relic,r.id)
        try refusesX44(.stale,"foreign authority"){_=try other.accepted(signed)}
        let newer=CityRelicSessionReadX44(run:run,continuity:continuity,presentation:1,sessionRevision:1,huntRevision:2,state:current.state,view:current.view)
        sourceFixture.current=newer;try refusesX44(.stale,"hunt revision changed at same presentation"){_=try authority.accepted(signed)}
        sourceFixture.current=current;try refusesX44(.stale,"old state restored cannot resurrect token"){_=try authority.accepted(signed)};let next=try authority.signCurrent();try refusesX44(.stale,"replaced source signature"){_=try authority.accepted(signed)}
        sourceFixture.current=nil;try refusesX44(.stale,"lost current source"){_=try authority.accepted(next)}
        sourceFixture.current=current;let last=try authority.signCurrent();authority.invalidate();try refusesX44(.stale,"retired source"){_=try authority.accepted(last)}
        print("X44_RELIC_HOST 1202 actual source views, 687 active original, IDs23/60; 715 controls (1 unknown refused), 754 instances, 70 IDs, \(zeroScale) zero scale, 3 actual original pickups tick251, 20860 exact Node24 spin samples, signed current receipt negatives; no GPU or native collection claim")
    }
}

#endif
