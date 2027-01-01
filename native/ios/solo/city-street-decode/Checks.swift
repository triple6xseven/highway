import Foundation
@main @MainActor enum Check {
    struct Source:Decodable{struct Camera:Decodable{let eye:[Double],planes:[[Double]]};struct Body:Decodable{let x,z,altitude:Double};let trace:String,tick:Int,time:Double,camera:Camera,state:Body}
    struct SourceWire:Decodable{let rows:[Source]}
    struct Expected:Decodable{struct Batch:Decodable{let kind:String,ids:[Int],matrixTintEventSHA:String};let trace:String,tick:Int,batches:[Batch],glowIDs:[Int],dx,dz:Double?}
    struct Oracle:Decodable{let rows,controls:[Expected]}
    struct Query{let input:X44StreetInput,time:Double,hits:[CityStreetHit],expected:Expected?}
    static func fail(_ b:Bool,_ what:String){if !b{fatalError(what)}}
    static func bytes(_ a:[SIMD4<Float>])->Data {a.withUnsafeBytes{(r:UnsafeRawBufferPointer)->Data in Data(r)}}
    static func same(_ a:X44StreetPlan,_ b:X44StreetPlan){
        fail(a.batches.count==b.batches.count && a.glowIDs==b.glowIDs&&bytes(a.glowWords)==bytes(b.glowWords),"glow/batch difference")
        for (u,v) in zip(a.batches,b.batches){fail(u.model==v.model&&u.ids==v.ids&&bytes(u.words)==bytes(v.words),"ordered original batch mismatch")}
    }
    static func oracle(_ a:X44StreetPlan,_ expected:Expected){
        fail(a.glowIDs==expected.glowIDs&&a.batches.map(\.model.kind)==expected.batches.map(\.kind),"source ordered batch/glow")
        for (b,e) in zip(a.batches,expected.batches){fail(b.ids==e.ids&&CityArchiveDigest.hex(bytes(b.words))==e.matrixTintEventSHA,"source original words mismatch \(expected.trace)/\(expected.tick)/\(e.kind)")}
    }
    static func query(_ r:Source,dx:Double=0,dz:Double=0,expected:Expected?)->Query{
        let c=r.camera,b=r.state
        let planes=c.planes.map{q in [q[0],q[1],q[2],q[3]-q[0]*dx-q[2]*dz]}
        return .init(input:.init(eye:SIMD3(c.eye[0]+dx,c.eye[1],c.eye[2]+dz),planes:planes,body:SIMD3(b.x+dx,b.altitude,b.z+dz),trafficClock:r.time,reach:305.76),time:r.time,hits:[],expected:expected)
    }
    static func checkedData(_ p:String,_ h:String)throws->Data{let d=try Data(contentsOf:URL(fileURLWithPath:p));fail(CityArchiveDigest.hex(d)==h,"pinned source file \(p)");return d}
    static func main()throws {
        let a=CommandLine.arguments
        let source=try JSONDecoder().decode(SourceWire.self,from:checkedData(a[1],"9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7"))
        let original=try JSONDecoder().decode(Oracle.self,from:checkedData(a[2],"628eb7e70e788089abe100fd8bfc267983bab2d16fe0306ca80730b4f5b91888"))
        fail(source.rows.count==1202&&original.rows.count==1202&&original.controls.count==5,"source inventory")
        let root=URL(fileURLWithPath:a[3]),mesh=try CityStreetMeshPack(Data(contentsOf:URL(fileURLWithPath:a[4])))
        let base=try BaselineStreetPlacements.load(root:root),candidate=try CityX44StreetPlacements.load(root:root)
        let old=try BaselineStreetSelector(pack:base,mesh:mesh),new=try CityX44StreetSelector(pack:candidate,mesh:mesh)
        var queries=[Query](),wordChecks=0,rows=0,glows=0,damageQueries=0
        for (r,e) in zip(source.rows,original.rows){fail(r.trace==e.trace&&r.tick==e.tick,"source trace order");queries.append(query(r,expected:e))}
        for e in original.controls{queries.append(query(source.rows[0],dx:e.dx!,dz:e.dz!,expected:e))}
        for q in queries{
            let x=try old.qualificationReduced(q.input,time:q.time,hits:q.hits),y=try new.qualificationReduced(q.input,time:q.time,hits:q.hits)
            same(x,y);oracle(y,q.expected!);rows+=y.opaqueRows;glows+=y.glowIDs.count
            wordChecks+=(y.batches.reduce(0){$0+$1.words.count}+y.glowWords.count)*4
        }
        // Controlled synthetic histories use actual source-visible IDs. Both
        // hide/restore and glow-extinguish branches, not fabricated live hits.
        for i in stride(from:0,to:queries.count,by:17){
            let q=queries[i],p=try old.select(q.input)
            guard let id=p.batches.flatMap(\.ids).first else{continue}
            let ids=Array(Set([id]+Array(p.glowIDs.prefix(1)))).sorted()
            for age in [0.0,15.999,16.0,16.1,16.56,19.0]{
                let time=25.0+q.time,hits=ids.enumerated().map{CityStreetHit(id:$0.element,at:time-age,sound:"cpuFixture",vx:-3.0,vz:6.0,seq:$0.offset+1)}
                let x=try old.qualificationReduced(q.input,time:time,hits:hits),y=try new.qualificationReduced(q.input,time:time,hits:hits)
                same(x,y);damageQueries+=1;rows+=y.opaqueRows;glows+=y.glowIDs.count;wordChecks+=(y.batches.reduce(0){$0+$1.words.count}+y.glowWords.count)*4
            }
        }
        // Wrong bytes and stale impossible history remain rejected.
        let manifest=try Data(contentsOf:root.appendingPathComponent("StreetPlacementsManifest.v1.json")),payload=try Data(contentsOf:root.appendingPathComponent("StreetPlacements.native.bin"))
        var negatives=0
        for offset in [0,32,1044,payload.count-1]{var b=payload;b[offset]^=1;do{_=try CityX44StreetPlacements(manifest:manifest,payload:b);fatalError("tampered pack admitted")}catch X44StreetError.source{negatives+=1}}
        for malformed in [[CityStreetHit(id:11310,at:0,sound:"fixture",vx:0,vz:0,seq:1)],[CityStreetHit(id:1,at:25,sound:"fixture",vx:0,vz:0,seq:1),CityStreetHit(id:1,at:25,sound:"fixture",vx:0,vz:0,seq:2)]]{
            do{_=try new.qualificationReduced(queries[0].input,time:25,hits:malformed);fatalError("invalid history admitted")}catch X44StreetError.dynamicContact{negatives+=1}
        }
        print("STREET_DECODE_EXACT_PASS originalSourceViews=1202 controls=5 damageFixtures=\(damageQueries) rows=\(rows) glows=\(glows) floatWords=\(wordChecks) byteIdentical=true negatives=\(negatives) extraResidentBytes=0 Metal=false physicalDevice=false")
        // Same-process alternating ABBA/BAAB repeated batches. Exact parity
        // checked separately, no SHA or Data word copying in timing loop.
        let benchmark=Array(queries.prefix(1202))
        var timesA=[Double](),timesB=[Double](),totalWordGuard=0
        for (pass,variant) in [0,1,1,0,1,0,0,1,0,1,1,0].enumerated(){
            let x=try BaselineStreetSelector(pack:base,mesh:mesh),y=try CityX44StreetSelector(pack:candidate,mesh:mesh)
            var guardCount=0
            let begin=DispatchTime.now().uptimeNanoseconds
            // Separate loops: avoid a per-frame branch/type erasure.
            if variant==0{
                for q in benchmark{let v=try x.qualificationReduced(q.input,time:q.time,hits:q.hits);guardCount += v.opaqueRows+v.glowIDs.count}
            }else{
                for q in benchmark{let v=try y.qualificationReduced(q.input,time:q.time,hits:q.hits);guardCount += v.opaqueRows+v.glowIDs.count}
            }
            let elapsed=Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6
            totalWordGuard += guardCount
            if variant==0{timesA.append(elapsed)}else{timesB.append(elapsed)}
            print("STREET_DECODE_BENCH pass=\(pass) variant=\(variant==0 ? "baseline":"deferred") views=\(benchmark.count) totalMs=\(elapsed) observedRows=\(guardCount)")
        }
        func median(_ a:[Double])->Double{let s=a.sorted();return (s[(s.count-1)/2]+s[s.count/2])*0.5}
        let aa=median(timesA),bb=median(timesB)
        print("STREET_DECODE_HOST_BENCHMARK baselineMedianMs=\(aa) deferredMedianMs=\(bb) relativePercent=\((aa-bb)/aa*100) perViewSavedMs=\((aa-bb)/Double(benchmark.count)) checksum=\(totalWordGuard) hostOnly=true FPSClaim=false")
    }
}
