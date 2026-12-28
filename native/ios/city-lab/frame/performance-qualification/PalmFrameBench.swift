import Foundation

private enum Problem:Error {case bad(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw Problem.bad(what)}}
private struct Input:Decodable {
    struct Pose:Decodable {let x,z:Double}
    let poses:[Pose]
}
private func equal(_ a:CityRenderFrame,_ b:CityRenderFrame,_ ga:CityVisualGeneration,_ gb:CityVisualGeneration)throws {
    try need(ga != gb && a.pose==b.pose && a.world.tileIDs==b.world.tileIDs && a.world.revision==b.world.revision &&
        a.generation==ga && b.generation==gb && a.physicalPalms==b.physicalPalms &&
        a.visiblePalms.count==b.visiblePalms.count,"capture scope or physical order")
    for (x,y) in zip(a.visiblePalms,b.visiblePalms) {
        try need(x.id==y.id && x.ownerTile==y.ownerTile && x.modelMatrix.map(\.bitPattern)==y.modelMatrix.map(\.bitPattern) &&
            x.resource.generation==ga && y.resource.generation==gb && x.resource.assetID==y.resource.assetID &&
            x.resource.lodID==y.resource.lodID && x.resource.assetSourceRevision==y.resource.assetSourceRevision &&
            x.resource.payloadSHA256==y.resource.payloadSHA256 && x.visualRestBounds==y.visualRestBounds &&
            x.declaredGeometryBytes==y.declaredGeometryBytes && x.requiresImport==y.requiresImport,"immutable resource, matrix or owner mismatch")
    }
}
@inline(never) private func consume(_ f:CityRenderFrame,_ i:Int)->UInt64 {
    var v=f.pose.tick &+ UInt64(f.physicalPalms.count)
    if !f.visiblePalms.isEmpty {
        let r=f.visiblePalms[i%f.visiblePalms.count]
        v &+= UInt64(r.modelMatrix[12].bitPattern) &+ UInt64(r.id.sourceID) &+ r.declaredGeometryBytes &+ UInt64(r.resource.payloadSHA256.count)
    }
    return v
}
private func pct(_ xs:[UInt64],_ p:Int)->UInt64 {
    let a=xs.sorted()
    return a[(a.count*p+99)/100-1]
}
@main struct PalmFrameBench {
    @MainActor static func main() {
        do {try run()} catch {
            FileHandle.standardError.write(Data(("CITY_FRAME_BENCH_FAIL "+String(describing:error)+"\n").utf8))
            exit(1)
        }
    }
    @MainActor static func run()throws {
        let args=CommandLine.arguments
        guard args.count==4 else{throw Problem.bad("archive, descriptor, witness required")}
        let archive=try CityTileArchive.load(from:URL(fileURLWithPath:args[1])),catalog=try Data(contentsOf:URL(fileURLWithPath:args[2])),
            witness=try Data(contentsOf:URL(fileURLWithPath:args[3])),poses=try JSONDecoder().decode(Input.self,from:witness).poses
        let a=try CityFrameBinding(archive:archive,placementWitness:witness),b=try CachedCityFrameBinding(archive:archive,placementWitness:witness)
        let la=a.worldCache.begin(),lb=b.worldCache.begin()
        let ga=try a.installVisualDescriptor(catalog),gb=try b.installVisualDescriptor(catalog)
        guard let wa=try a.worldCache.admit(CityTileGrid.scopeIDs,lease:la),let wb=try b.worldCache.admit(CityTileGrid.scopeIDs,lease:lb) else{throw Problem.bad("real four tile window")}
        let input=poses.enumerated().map{CityFramePose(tick:UInt64($0.offset),x:$0.element.x,y:0,z:$0.element.z,heading:0)}
        guard input.count==7,let base=try a.frame(window:wa,generation:ga,pose:input[0],visibleProjectedPixels:[:]),
              let baseB=try b.frame(window:wb,generation:gb,pose:input[0],visibleProjectedPixels:[:]) else{throw Problem.bad("authentic source poses")}
        try need(a.accepts(base) && b.accepts(baseB) && !a.accepts(baseB) && !b.accepts(base),"initial actual frame owners")
        let keys=base.physicalPalms.map(\.id)
        try need(keys.count==12,"real twelve physical owners")
        let all=Dictionary(uniqueKeysWithValues:keys.map{($0,100.0)})
        let partial=Dictionary(uniqueKeysWithValues:keys.enumerated().compactMap{(i,k) in i%4==0 ? (k,100.0):nil})
        let cohorts=[("full",all),("partial",partial),("culled",[:])]
        for (name,visible) in cohorts {
            for p in input {
                guard let old=try a.frame(window:wa,generation:ga,pose:p,visibleProjectedPixels:visible),
                      let next=try b.frame(window:wb,generation:gb,pose:p,visibleProjectedPixels:visible) else{throw Problem.bad("missing source row")}
                try equal(old,next,ga,gb)
            }
            // Same precomputed pose/visibility and optimized binary. Each timed
            // call builds and consumes a real frame, including deallocation.
            let blocks=64,block=48,warm=350
            @inline(never) func old(_ i:Int)throws->UInt64 {
                guard let f=try a.frame(window:wa,generation:ga,pose:input[i%input.count],visibleProjectedPixels:visible) else{throw Problem.bad("stale baseline")}
                return consume(f,i)
            }
            @inline(never) func next(_ i:Int)throws->UInt64 {
                guard let f=try b.frame(window:wb,generation:gb,pose:input[i%input.count],visibleProjectedPixels:visible) else{throw Problem.bad("stale candidate")}
                return consume(f,i)
            }
            var oa:UInt64=0,ob:UInt64=0
            for i in 0..<warm {oa &+= try old(i);ob &+= try next(i)}
            var ta=[UInt64](),tb=[UInt64]();ta.reserveCapacity(blocks*block);tb.reserveCapacity(blocks*block)
            var winningBlocks=0
            for k in 0..<blocks {
                var oldBlock:UInt64=0,newBlock:UInt64=0
                for pass in 0..<2 {
                    let isOld=(pass==k%2)
                    for n in 0..<block {
                        let i=k*block+n
                        let start=DispatchTime.now().uptimeNanoseconds
                        let sample=isOld ? try old(i):try next(i)
                        let dt=DispatchTime.now().uptimeNanoseconds-start
                        if isOld{oa &+= sample;ta.append(dt);oldBlock &+= dt}
                        else{ob &+= sample;tb.append(dt);newBlock &+= dt}
                    }
                }
                if newBlock<oldBlock{winningBlocks+=1}
            }
            try need(oa==ob,"consumed frame checksum mismatch")
            print("CITY_FRAME_BENCH cohort=\(name) visible=\(visible.count) n=\(ta.count) baseline_p50_ns=\(pct(ta,50)) baseline_p95_ns=\(pct(ta,95)) candidate_p50_ns=\(pct(tb,50)) candidate_p95_ns=\(pct(tb,95)) faster_blocks=\(winningBlocks)/\(blocks) checksum=\(oa)")
        }
        print("CITY_FRAME_EXACT_OUTPUT_PASS sourcePoses=7 visibilityCohorts=3 exactNormalizedRows=105 payloadIDsHashesBoundsGeneration=1 noGPU=1")
        // The metadata computation moved to descriptor admission, so measure
        // complete real decode/validation/install too. Never time a zero-work
        // cached reinstall: the actual API always issues a new generation.
        var ta=[UInt64](),tb=[UInt64](),lastA=ga,lastB=gb
        for i in 0..<72 {
            for pass in 0..<2 {
                let old=(pass==i%2),start=DispatchTime.now().uptimeNanoseconds
                let gen=old ? try a.installVisualDescriptor(catalog):try b.installVisualDescriptor(catalog)
                let dt=DispatchTime.now().uptimeNanoseconds-start
                if old {try need(gen != lastA,"baseline reused old descriptor");lastA=gen;if i>=8{ta.append(dt)}}
                else {try need(gen != lastB,"candidate reused old descriptor");lastB=gen;if i>=8{tb.append(dt)}}
            }
        }
        try need(!a.accepts(base) && !b.accepts(baseB),"descriptor generation was not retired")
        print("CITY_FRAME_INSTALL n=\(ta.count) baseline_p50_ns=\(pct(ta,50)) baseline_p95_ns=\(pct(ta,95)) candidate_p50_ns=\(pct(tb,50)) candidate_p95_ns=\(pct(tb,95))")
    }
}
