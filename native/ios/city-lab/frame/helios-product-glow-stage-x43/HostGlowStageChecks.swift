#if HIGHWAY_X43_GLOW_STAGE_HOST_ONLY
import Foundation

@MainActor final class X43GlowAudit{
    private struct View:Decodable{let trace:String,tick:Int,eye,view,projection:[Double];let reach:Double,resolution:[Int],ids:[UInt16]}
    private struct Wire:Decodable{let schema:Int,pin,tree,packSHA256:String;let views:[View]}
    private let views:[View],source:X41DynamicWitness,pack:CityBuildingGlowPack
    private var frameCount=0,points=0,unique=Set<UInt16>(),orders=[String:Int](),negatives=0,maxWords:Float=0,exactWords=0,minSeparation=Double.infinity
    private var earlier:CityHeliosGlowStageOwner.LayerPacket<Int>?
    private var previousID:UUID?,previousContinuity:UUID?,routeUpdates=0
    #if canImport(Metal)
    private let apple:X43AppleRelativeGlowAudit
    #endif
    init(glowRoot:URL,witness:Data,visual:X41DynamicWitness)throws{
        guard CityArchiveDigest.hex(witness)=="59e3b4fd2af7855427a1ecedcbee6d828eafe1b4ea59c131ba17b4d50a604a93" else{throw X43GlowStageFailure.scope}
        let w=try JSONDecoder().decode(Wire.self,from:witness)
        guard w.schema==1,w.pin==CityBuildingGlowPack.sourceRevision,w.tree==CityBuildingGlowPack.sourceTree,w.packSHA256==CityBuildingGlowPack.payloadSHA,w.views.count==1202 else{throw X43GlowStageFailure.scope}
        views=w.views;source=visual;pack=try CityBuildingGlowPack.load(root:glowRoot)
        #if canImport(Metal)
        apple=try X43AppleRelativeGlowAudit(root:glowRoot,pack:pack)
        #endif
    }
    func owner(_ visual:CityHeliosProductVisualAdmission)throws->CityHeliosGlowStageOwner{try .init(source:visual,pack:pack)}
    private func need(_ ok:Bool,_ what:String)throws{if !ok{throw X41VisualError.coverage("X43 "+what)}}
    private func rejects(_ error:X43GlowStageFailure,_ f:()throws->Void)throws{
        do{try f();throw X41VisualError.coverage("X43 missing refusal \(error)")}catch let e as X43GlowStageFailure where e==error{negatives+=1}
    }
    func foreignSource(_ r:CityHeliosProductVisualAdmission.Receipt,owner:CityHeliosGlowStageOwner)throws{
        try rejects(.stale){_=try owner.prepare(r)}
    }
    func foreignReceipt(_ r:CityHeliosGlowStageOwner.Receipt,owner:CityHeliosGlowStageOwner)throws{
        try need(try !owner.isCurrent(r),"foreign current")
        try rejects(.foreign){let _:CityHeliosGlowStageOwner.LayerPacket<Int>=try owner.prepareNeighborForQualification(r,layer:.street,make:{{_ in 1}})}
    }
    private func passControls(_ r:CityHeliosGlowStageOwner.Receipt,o:CityHeliosGlowStageOwner,visual:CityHeliosProductVisualAdmission.Receipt)throws{
        let token=91
        var opened=0,closed=0,written=[X43GlowLayer]()
        func packet(_ l:X43GlowLayer)throws->CityHeliosGlowStageOwner.LayerPacket<Int>{
            if l == .building{
                return try o.prepareBuildingForQualification(r){s,u in
                    try self.need(s.ids==r.ids && u.words==r.uniformWords,"building exact frame resources")
                    return {e in try self.need(e==token,"one encoder");written.append(l);return s.ids.count}
                }
            }
            return try o.prepareNeighborForQualification(r,layer:l){return {e in try self.need(e==token,"one encoder");written.append(l);return 1}}
        }
        let p=try r.order.map(packet)
        func run(_ packets:[CityHeliosGlowStageOwner.LayerPacket<Int>])throws->CityHeliosGlowStageOwner.Counts{
            try o.qualifyRelativePass(r,packets:packets,open:{opened+=1;return token},close:{_ in closed+=1},opaquePrefixForQualification:{e in try self.need(e==token&&written.isEmpty,"opaque prefix order")})
        }
        try rejects(.partial){_=try run(Array(p.dropLast()))}
        try rejects(.partial){_=try run([p[0],p[0],p[2]])}
        try rejects(.order){_=try run(Array(p.reversed()))}
        try rejects(.foreign){let _:CityHeliosGlowStageOwner.LayerPacket<Int>=try o.prepareNeighborForQualification(r,layer:.building,make:{{_ in 1}})}
        if let old=earlier{
            let j=r.order.firstIndex(of:.street)!
            var mixed=p;mixed[j]=old
            try rejects(.foreign){_=try run(mixed)}
        }
        try need(opened==0&&closed==0&&written.isEmpty,"refused preflight opened encoder")
        earlier=p[r.order.firstIndex(of:.street)!]
        let counts=try run(p)
        try need(counts.order==r.order&&counts.buildingPoints==r.ids.count&&counts.streetDraws==1&&counts.opticsDraws==1&&opened==1&&closed==1&&written==r.order,"ordered single pass")
        try rejects(.duplicate){_=try run(p)}
    }
    private func interruptedPassControls(_ actual:CityHeliosProductVisualAdmission.Receipt,sourceOwner:CityHeliosProductVisualAdmission)throws{
        // Each scratch qualification uses the same actual current Stage
        // receipt but an independent bounded proof owner. Exercise failures
        // at every encoder boundary without advancing or altering Stage.
        for cut in -2...2{
            let o=try owner(sourceOwner),r=try o.prepare(actual)
            var opened=0,closed=0,written=0
            let p=try r.order.enumerated().map{(i,l)->CityHeliosGlowStageOwner.LayerPacket<Int> in
                func draw(_ expected:Int)->(@MainActor (Int)throws->Int){
                    return {e in
                        try self.need(e==17,"failed pass encoder identity")
                        written+=1
                        if cut==i{return expected-1}
                        return expected
                    }
                }
                if l == .building{return try o.prepareBuildingForQualification(r){s,_ in draw(s.ids.count)}}
                return try o.prepareNeighborForQualification(r,layer:l,make:{draw(1)})
            }
            // Failed resource preflight returns no packet and cannot open.
            try rejects(.partial){
                let _:CityHeliosGlowStageOwner.LayerPacket<Int>=try o.prepareNeighborForQualification(r,layer:.street,make:{throw X43GlowStageFailure.partial})
            }
            func attempt()throws->CityHeliosGlowStageOwner.Counts{
                try o.qualifyRelativePass(r,packets:p,open:{
                    opened+=1
                    if cut == -2{throw X43GlowStageFailure.partial}
                    return 17
                },close:{_ in closed+=1},opaquePrefixForQualification:{e in
                    if cut == -1{throw X43GlowStageFailure.partial}
                    // Nested owner transition must never happen during a
                    // pass; this is not a stale or new frame recovery seam.
                    try self.rejects(.nested){try o.retire()}
                })
            }
            try rejects(cut<0 ? .partial:.drawCount){_=try attempt()}
            try need(opened==1&&closed==(cut == -2 ? 0:1)&&written==max(0,cut+1),"failed pass boundary cut \(cut)")
            try rejects(.duplicate){_=try attempt()}
            try o.retire()
        }
        let a=try owner(sourceOwner),b=try owner(sourceOwner),ar=try a.prepare(actual),br=try b.prepare(actual)
        let foreign:CityHeliosGlowStageOwner.LayerPacket<Int>=try b.prepareNeighborForQualification(br,layer:.street,make:{{_ in 1}})
        let mixed=try ar.order.map{l -> CityHeliosGlowStageOwner.LayerPacket<Int> in
            if l == .street{return foreign}
            if l == .building{return try a.prepareBuildingForQualification(ar){s,_ in {_ in s.ids.count}}}
            return try a.prepareNeighborForQualification(ar,layer:l,make:{{_ in 1}})
        }
        try rejects(.foreign){
            _=try a.qualifyRelativePass(ar,packets:mixed,open:{throw X41VisualError.coverage("foreign packet opened")},close:{_ in},opaquePrefixForQualification:{_ in})
        }
    }
    func check(_ actual:CityHeliosProductVisualAdmission.Receipt,owner o:CityHeliosGlowStageOwner,sourceOwner:CityHeliosProductVisualAdmission,trace:String,tick:Int)throws->CityHeliosGlowStageOwner.Receipt{
        let i=(trace=="helios134" ? 0:601)+tick
        try need(i==frameCount,"source row position")
        let w=views[i],v=try source.trace(trace)[tick]
        try need(w.trace==trace&&w.tick==tick,"sealed source row")
        let r=try o.prepare(actual)
        try need(try o.isCurrent(r),"actual accepted Stage receipt")
        try need(r.presentationIndex==UInt64(tick)&&r.ids==w.ids,"all ordered original point IDs")
        try need(r.frameID != previousID,"duplicated frame identity")
        if tick==0{previousContinuity=r.continuity;earlier=nil;try interruptedPassControls(actual,sourceOwner:sourceOwner)}
        try need(previousContinuity==r.continuity,"source camera continuity")
        previousID=r.frameID
        let expected=v.population.ordered.compactMap{X43GlowLayer(rawValue:$0[0])}
        try need(r.order==expected,"original transparent source order \(trace)/\(tick)")
        var matrix:[Double]=w.view
        matrix.append(contentsOf:w.projection)
        matrix.append(contentsOf:w.eye)
        matrix.append(0)
        matrix.append(contentsOf:[w.reach,Double(w.resolution[0]),Double(w.resolution[1]),0])
        try need(matrix.count==40&&r.uniformWords.count==10,"uniform layout")
        for (i,p) in matrix.enumerated(){
            let want=Float(p),got=r.uniformWords[i/4][i%4],d=abs(want-got)
            if want.bitPattern==got.bitPattern{exactWords+=1}
            maxWords=max(maxWords,d)
            try need(d<=max(2e-6,want.ulp*2),"actual camera uniform")
        }
        try rejects(.duplicate){_=try o.prepare(actual)}
        #if canImport(Metal)
        if trace=="helios134" && [0,257,261].contains(tick){
            try apple.check(r,owner:o)
            earlier=nil
        }else{try passControls(r,o:o,visual:actual)}
        #else
        try passControls(r,o:o,visual:actual)
        #endif
        frameCount+=1;points+=r.ids.count;unique.formUnion(r.ids)
        let key=r.order.map(\.rawValue).joined(separator:"→")
        orders[key,default:0]+=1;minSeparation=min(minSeparation,r.minimumSeparation)
        return r
    }
    func stale(_ r:CityHeliosGlowStageOwner.Receipt,owner o:CityHeliosGlowStageOwner)throws{
        try need(try !o.isCurrent(r),"retired/replaced Stage receipt accepted")
        try rejects(.stale){let _:CityHeliosGlowStageOwner.LayerPacket<Int>=try o.prepareNeighborForQualification(r,layer:.street,make:{{_ in 1}})}
    }
    func finishRoute(_ o:CityHeliosGlowStageOwner,_ r:CityHeliosGlowStageOwner.Receipt)throws{
        routeUpdates+=o.sourceTrimUpdates
        try o.retire()
        try rejects(.retired){let _:CityHeliosGlowStageOwner.LayerPacket<Int>=try o.prepareNeighborForQualification(r,layer:.street,make:{{_ in 1}})}
        earlier=nil;previousContinuity=nil;previousID=nil
    }
    func finish()throws{
        try need(frameCount==1202&&points==110186&&unique.count==143&&routeUpdates==8,"complete native Stage coverage")
        try need(orders==["player.optics→street.glow→building.glow":647,"street.glow→building.glow→player.optics":544,"street.glow→player.optics→building.glow":11],"all three source transparent orders")
        #if canImport(Metal)
        try apple.finish()
        #endif
        print("X43_ACTUAL_STAGE_GLOW_GREEN frames=\(frameCount) points=\(points) unique=\(unique.count) trimUpdates=\(routeUpdates) exactUniformWords=\(exactWords)/\(40*frameCount) maxWords=\(maxWords) minSortGap=\(minSeparation) negatives=\(negatives) orders=\(orders) productActivation=false")
    }
}
#endif
