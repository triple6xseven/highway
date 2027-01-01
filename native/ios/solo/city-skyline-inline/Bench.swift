import Foundation
@_silgen_name("skylineConsume") func consume(_ pointer:UnsafeRawPointer,_ bytes:Int)->UInt64
@_silgen_name("skylineCountBegin") func countBegin()
@_silgen_name("skylineCountEnd") func countEnd()->UInt64

@main @MainActor enum Bench {
    struct Sample:Decodable{let tick,owner:Int;let eye,planes:[UInt64];let reach,horizon:UInt64;let serials:[Int],instanceWords,uniformWords:[UInt32];let packetSHA:String}
    struct Receipt:Decodable{let source,graph:String,ticks:Int,sampleCount,sourceInstances,originalInlineCalls,candidateInlineCalls,exactWords:Int;let originalQueueRebuilds,candidateQueueRebuilds:Int;let sourceAppearanceFixtureOnly,actualGPU,actualDisplay:Bool;let samples:[Sample]}
    static func require(_ yes:Bool,_ what:String){if !yes{fatalError(what)}}
    static func words(_ rows:[CitySkylineInstance])->[UInt32]{rows.flatMap{[$0.scale.x.bitPattern,$0.scale.y.bitPattern,$0.scale.z.bitPattern,$0.scale.w.bitPattern,$0.center.x.bitPattern,$0.center.y.bitPattern,$0.center.z.bitPattern,$0.center.w.bitPattern]}}
    static func med(_ x:[Double])->Double{let v=x.sorted();return v.count%2==1 ? v[v.count/2]:(v[v.count/2-1]+v[v.count/2])*0.5}
    static func summarize(_ a:[Double],_ b:[Double])->[String:Any]{["A":a,"B":b,"medianA":med(a),"medianB":med(b),"medianSpeedup":med(a)/max(1e-12,med(b)),"pairedMedianDelta":med(zip(a,b).map{$1-$0})]}
    static func main()throws {
        let a=CommandLine.arguments;require(a.count==5,"source fixture, witness, --time/--count, result")
        let countMode=a[3]=="--count";require(countMode||a[3]=="--time","valid mode")
        let resource=try CitySkylineVisualResources.load(root:URL(fileURLWithPath:a[1],isDirectory:true)),data=try Data(contentsOf:URL(fileURLWithPath:a[2])),r=try JSONDecoder().decode(Receipt.self,from:data)
        require(r.source=="1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293"&&r.graph=="cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22"&&r.ticks==11262&&r.sampleCount==r.samples.count&&r.sampleCount>180&&r.sourceAppearanceFixtureOnly && !r.actualGPU && !r.actualDisplay,"actual qualified source witness")
        let queries=r.samples.map{q -> CitySkylineQuery in
            require(q.eye.count==3&&q.planes.count==24&&q.uniformWords.count==52,"actual packet ABI")
            let e=q.eye.map(Double.init(bitPattern:)),p=q.planes.map(Double.init(bitPattern:))
            return .init(eye:.init(e[0],e[1],e[2]),planes:stride(from:0,to:p.count,by:4).map{Array(p[$0..<$0+4])},reach:Double(bitPattern:q.reach),horizon:Double(bitPattern:q.horizon))
        }
        let old=CitySkylineSelector(resource:resource),fixed=CitySkylineFixedSelector(resource:resource)
        var all=[[CitySkylineInstance]]();var instances=0
        for (i,q) in queries.enumerated(){let x=try old.select(q),y=try fixed.select(q),w=r.samples[i];require(x.map(\.serial)==w.serials&&y.map(\.serial)==w.serials&&words(x)==w.instanceWords&&words(y)==w.instanceWords,"optimized candidate exact actual Stage witness \(w.tick)");all.append(x);instances+=x.count}
        require(instances==r.sourceInstances&&old.queueRebuilds==r.originalQueueRebuilds&&fixed.queueRebuilds==r.candidateQueueRebuilds,"exact queue count and actual rows")
        // Negative and exact-plane boundary primitive test on values (not a
        // claimed scene/packet). Original scalar support test identical.
        let p:[[Double]]=[[1,0,0,0],[-1,0,0,10],[0,1,0,10],[0,-1,0,10],[0,0,1,10],[0,0,-1,10]],planes=CitySkylineFixedPlanes(validated:p)
        let points=[-Double.ulpOfOne,-0.0,0.0,Double.ulpOfOne,10.0,10+10*Double.ulpOfOne]
        for x in points{let mn=SIMD3<Double>(x,-1,-1),mx=SIMD3<Double>(x,1,1);let exact=p.allSatisfy{v in !(v[0]*(v[0]>0 ? mx.x:mn.x)+v[1]*(v[1]>0 ? mx.y:mn.y)+v[2]*(v[2]>0 ? mx.z:mn.z)+v[3]<0)};require(planes.intersects(mn,mx)==exact,"strict zero/tie frustum support")}
        // Warm both paths; all candidate selectors are separate instances
        // initialized outside each timed sample, with identical query order.
        let reps=countMode ? 1:15,rounds=countMode ? 2:9,packedReps=countMode ? 2:60
        @MainActor func select(_ candidate:Bool)throws->(Double,UInt64,UInt64) {
            var elapsed=0.0,allocated:UInt64=0,checksum:UInt64=0
            for _ in 0..<reps{
                let a=CitySkylineSelector(resource:resource),b=CitySkylineFixedSelector(resource:resource)
                if countMode{countBegin()};let start=DispatchTime.now().uptimeNanoseconds
                for q in queries {
                    let rows=try (candidate ? b.select(q):a.select(q))
                    checksum &+= UInt64(rows.count)
                    if let first=rows.first,let last=rows.last{checksum &+= UInt64(first.serial)&*31&+UInt64(last.serial)&+UInt64(first.scale.x.bitPattern)}
                }
                elapsed+=Double(DispatchTime.now().uptimeNanoseconds-start)/1000
                if countMode{allocated &+= countEnd()}
            }
            return (elapsed/Double(reps*queries.count),allocated,checksum)
        }
        @MainActor func pack(_ candidate:Bool)throws->(Double,UInt64,UInt64) {
            let scratch=CitySkylineInlineWords();var checksum:UInt64=0
            if countMode{countBegin()};let start=DispatchTime.now().uptimeNanoseconds
            for _ in 0..<packedReps{for rows in all{for s in stride(from:0,to:rows.count,by:128){let e=min(s+128,rows.count)
                if candidate{checksum &+= try scratch.withBatch(rows,s..<e){raw in consume(raw.baseAddress!,raw.count)}}
                else{let words=rows[s..<e].flatMap{[$0.scale,$0.center]};checksum &+= words.withUnsafeBytes{consume($0.baseAddress!,$0.count)}}
            }}}
            let elapsed=Double(DispatchTime.now().uptimeNanoseconds-start)/1000,allocated=countMode ? countEnd():0
            return (elapsed/Double(packedReps*all.count),allocated,checksum)
        }
        _=try select(false);_=try select(true);_=try pack(false);_=try pack(true)
        var sa=[Double](),sb=[Double](),pa=[Double](),pb=[Double](),saa=[UInt64](),sba=[UInt64](),paa=[UInt64](),pba=[UInt64]()
        for i in 0..<rounds {
            let x,y:(Double,UInt64,UInt64),c,d:(Double,UInt64,UInt64)
            if i%2==0{x=try select(false);y=try select(true);c=try pack(false);d=try pack(true)}else{y=try select(true);x=try select(false);d=try pack(true);c=try pack(false)}
            require(x.2==y.2&&c.2==d.2,"identical actual route consumed in measurement")
            sa.append(x.0);sb.append(y.0);pa.append(c.0);pb.append(d.0);saa.append(x.1);sba.append(y.1);paa.append(c.1);pba.append(d.1)
        }
        let report:[String:Any]=["graph":r.graph,"sourceWitnessSHA":CityArchiveDigest.hex(data),"mode":countMode ? "linuxGlbicObservedMallocFamilyCalls":"optimizedLinuxHostTiming","sourceQueries":queries.count,"sourceInstances":instances,"queueRebuilds":old.queueRebuilds,"rounds":rounds,"selectRepsPerRound":reps,"packRepsPerRound":packedReps,"selectUSPerFrame":summarize(sa,sb),"packUSPerFrame":summarize(pa,pb),"selectMallocCallsA":saa,"selectMallocCallsB":sba,"packMallocCallsA":paa,"packMallocCallsB":pba,"timingValid":!countMode,"actualMetal":false,"physicalDevice":false]
        try JSONSerialization.data(withJSONObject:report,options:[.sortedKeys,.prettyPrinted]).write(to:URL(fileURLWithPath:a[4]),options:.atomic)
        print("SKYLINE_HOST_BENCH mode=\(countMode ? "count":"time") queries=\(queries.count) instances=\(instances) selectUS=\(med(sa))->\(med(sb)) packUS=\(med(pa))->\(med(pb)) selectAlloc=\(saa)->\(sba) packAlloc=\(paa)->\(pba) actualGPU=false")
    }
}
