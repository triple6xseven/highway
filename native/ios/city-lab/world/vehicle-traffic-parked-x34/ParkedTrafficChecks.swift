import Foundation
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ what:String)throws {if !yes{throw Fail(what)}}
private func need<T>(_ x:T?,_ what:String)throws->T {guard let x else{throw Fail(what)};return x}
private struct Mark:Decodable {let id:Int,value:Double}
private struct Original:Decodable {
    struct Model:Decodable {let color,vertices,indices:Int,modes:[Int],verticesSHA,indicesSHA:String}
    struct Site:Decodable {let id,color:Int,words:[UInt32]}
    struct Case:Decodable {
        struct Row:Decodable {let id:Int,words:[UInt32]}
        let label,trace,phase:String?,tick,warp:Int,clock,x,z:Double,eco:Bool,glClip:[Double],planes:[CityTrafficVisualPlane],hidden:[Int],parkedUntil:[Mark],batches:[[Row]],sourceIndex,width,height:Int?
        var query:CityTrafficVisualQuery {.init(reach:292+172*0.08,eco:eco,quiet:true,planes:planes)}
        var matrix:[SIMD4<Double>] {(0..<4).map{let n=$0*4;return SIMD4(glClip[n],glClip[n+1],glClip[n+2],glClip[n+3])}}
        var until:[Double] {var h=[Double](repeating:0,count:63);for m in parkedUntil{h[m.id]=m.value};return h}
    }
    let pin,tree,packSHA,vertexSHA,fragmentSHA:String,packBytes:Int,models:[Model],staticRows:[Site],cases:[Case]
}
private struct Physical:Decodable {
    struct Expected:Decodable {struct History:Decodable{let clock:Double,parkedUntil:[Mark]};let ticks:Int,pose:CityMotionPose,recoveryWarp:Int?,trafficHistory:History}
    struct Row:Decodable {let command:PassAssistCommand,expected:Expected}
    struct Action:Decodable {let tick:Int,before,after:Expected}
    struct Blocked:Decodable {let tick:Int,command:PassAssistCommand,reason:String}
    struct Trace:Decodable {let name:String,start:CitySessionStart,initial:Expected,rows:[Row],recoveries:[Action]?,blocked:Blocked?}
    let sourceRevision,sourceTree:String,traces:[Trace]
}
private struct Material:Decodable {
    struct Row:Decodable {let index:Int,allowed:Bool,raw:[[Float]]?}
    struct Trace:Decodable {let name:String,rows:[Row]}
    let pin,tree:String,traces:[Trace]
}
@main private enum Checks {
    struct Stats {var pure=0,rows=0,words=0,hidden=0,live=0,liveRows=0,liveWords=0,ticks=0,recovers=0,liveHidden=0,negative=0,materialPlans=0,materialRefusals=0,clockDifferent=0,cut=0}
    static func compare(_ selection:CityParkedTrafficSelection,_ c:Original.Case,stats:inout Stats,live:Bool=false)throws {
        try require(selection.hiddenIDs==c.hidden,"actual source parked hide clock/id "+(c.label ?? "?"))
        try require(selection.batches.count==4&&c.batches.count==4,"exact original color/style batches")
        for (k,b) in selection.batches.enumerated(){
            let expected=c.batches[k];try require(b.ids==expected.map(\.id),"actual original source parked IDs/order \(c.label ?? "?") \(c.trace ?? "") \(c.tick) \(k) \(b.ids) != \(expected.map(\.id))")
            let bits=b.columns.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
            try require(bits==expected.flatMap(\.words),"actual original parked matrix words \(c.label ?? "?") \(c.trace ?? "") \(c.tick) color\(k)")
            if live{stats.liveRows+=b.ids.count;stats.liveWords+=bits.count}else{stats.rows+=b.ids.count;stats.words+=bits.count}
        }
        if live{stats.live+=1;if !c.hidden.isEmpty{stats.liveHidden+=1}}else{stats.pure+=1;if !c.hidden.isEmpty{stats.hidden+=1}}
    }
    @MainActor static func fresh(_ start:CitySessionStart,_ west:CityTileArchive,_ registry:CityTrafficRegistry)throws->CityVehicleSession{
        let tiles=(start == .trafficOncomingPass || start == .towerGraded) ? [169,170,187,188]:CityTileGrid.scopeIDs
        return try CityVehicleSession(archive:west,start:start,tiles:tiles,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
            streetPolicy:.qualifiedLocalProps,trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
    }
    @MainActor static func validateState(_ s:CitySessionSnapshot,_ e:Physical.Expected)throws {
        let h=try need(s.trafficHistory,"actual qualified traffic history"),a=s.pose.body,b=e.pose.body
        var marks=[Double](repeating:0,count:63);for m in e.trafficHistory.parkedUntil{marks[m.id]=m.value}
        try require(s.ticks==e.ticks&&s.recoveryWarp != nil&&(e.recoveryWarp==nil || s.recoveryWarp==e.recoveryWarp)&&s.pose.time==e.pose.time&&h.clock==e.trafficHistory.clock&&h.parkedUntil==marks,"actual raw native traffic and parked ledger ticks \(s.ticks) expected \(e.ticks) warp \(String(describing:s.recoveryWarp)) expected \(String(describing:e.recoveryWarp)) time \(s.pose.time) expected \(e.pose.time) traffic \(h.clock) expected \(e.trafficHistory.clock)")
        try require(abs(a.x-b.x)<2e-8&&abs(a.z-b.z)<2e-8,"actual raw native body")
    }
    @MainActor static func main(){do{try run()}catch{print("X34_PARKED_FAIL \(error)");exit(1)}}
    @MainActor static func run()throws {
        let a=CommandLine.arguments;try require(a.count==8,"source witness, parked pack, moving pack, advanced physical root, raw Recover, raw traffic, original material vectors")
        let d=JSONDecoder(),w=try d.decode(Original.self,from:Data(contentsOf:URL(fileURLWithPath:a[1]))),p=try Data(contentsOf:URL(fileURLWithPath:a[2])),root=URL(fileURLWithPath:a[4])
        let r=try CityTrafficRegistry(data:Data(contentsOf:root.appendingPathComponent("traffic-registry.json"))),m=try CityTrafficMeshArchive(data:Data(contentsOf:URL(fileURLWithPath:a[3]))),west=try CityTileArchive(data:Data(contentsOf:root.appendingPathComponent("terrain-west.json")),scope:.qualifiedWest)
        let resource=try CityTrafficVisualMeshRegistryX34(physical:r,moving:m,parkedBytes:p),archive=resource.parked
        try require(w.pin==CityTileGrid.sourceRevision&&w.tree==CityTileGrid.sourceTree&&w.packSHA==CityParkedTrafficArchive.sourceSHA256&&w.packBytes==p.count&&w.vertexSHA==CityParkedTrafficArchive.vertexSHA&&w.fragmentSHA==CityParkedTrafficArchive.fragmentSHA,"source parked mesh provenance")
        try require(resource.physical===r&&resource.moving.asset(.sedan).vertices.count==372&&resource.moving.asset(.truck).vertices.count==700,"one existing moving registry, no changed moving geometry")
        try require(archive.vertices.count+archive.indices.count==53960&&archive.models.count==4&&archive.sites.count==63,"one combined vertex/index registry")
        for (a,e) in zip(archive.models,w.models){
            let vb=archive.vertices.subdata(in:a.vertexOffset..<a.vertexOffset+a.vertexCount*16),ib=archive.indices.subdata(in:a.indexOffset..<a.indexOffset+a.indexCount*2)
            try require(a.color==e.color&&a.vertexCount==e.vertices&&a.indexCount==e.indices&&a.modes==e.modes&&CityArchiveDigest.hex(vb)==e.verticesSHA&&CityArchiveDigest.hex(ib)==e.indicesSHA,"exact original parked asset bytes")
        }
        for (site,e) in zip(archive.sites,w.staticRows){try require(site.color==e.color&&site.basis.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}==e.words,"exact source color/static orientation")}
        var corrupt=p;corrupt[corrupt.count-1]^=1;do{_=try CityParkedTrafficArchive(data:corrupt,registry:r);throw Fail("foreign parked mesh accepted")}catch CityParkedTrafficError.source{}
        var stats=Stats(),ids=Set<Int>()
        for c in w.cases {
            let s=try CityParkedTrafficSelection.select(registry:r,archive:archive,x:c.x,z:c.z,clock:c.clock,parkedUntil:c.until,query:c.query)
            try compare(s,c,stats:&stats);for b in c.batches{ids.formUnion(b.map(\.id))}
        }
        try require(stats.pure==3945&&stats.rows==8044&&stats.words==128704&&stats.hidden==263&&ids.count==63,"all exact source controlled and live geometry rows")
        let recover=try d.decode(Physical.self,from:Data(contentsOf:URL(fileURLWithPath:a[5]))),traffic=try d.decode(Physical.self,from:Data(contentsOf:URL(fileURLWithPath:a[6]))),material=try d.decode(Material.self,from:Data(contentsOf:URL(fileURLWithPath:a[7])))
        let byName=Dictionary(grouping:w.cases.compactMap{$0.trace==nil ? nil:$0},by:{$0.trace!}),materialRows=Dictionary(uniqueKeysWithValues:material.traces.map{($0.name,$0.rows)})
        for t in recover.traces+traffic.traces.filter({$0.name=="traffic-parked321"||$0.name=="traffic-parked320-bollard11294"}) {
            guard let cases=byName[t.name]else{continue};print("source replay \(t.name)");let session=try fresh(t.start,west,r),owner=try CityParkedTrafficAuthority(session:session,registry:r,archive:archive),foreign=try CityParkedTrafficAuthority(session:session,registry:r,archive:archive)
            var run=try owner.begin(),index=0,actionIndex=0,old:CityParkedTrafficAuthority.Frame?,cut=false
            let wrongRun=try foreign.begin(),other=try fresh(t.start,west,r),otherOwner=try CityParkedTrafficAuthority(session:other,registry:r,archive:archive),otherRun=try otherOwner.begin()
            func consume()throws {
                while index<cases.count {
                    let c=cases[index],snapshot=session.snapshot
                    if c.tick != snapshot.ticks || c.warp != snapshot.recoveryWarp{break}
                    let f=try owner.capture(c.query,run:run)
                    try compare(f.selection,c,stats:&stats,live:true)
                    try require(f.stamp.physicalOwner==ObjectIdentifier(session)&&f.stamp.tick==snapshot.ticks&&f.stamp.clock==snapshot.pose.time&&f.stamp.warp==snapshot.recoveryWarp,"actual same physical/session/source stamp")
                    try require(owner.matchesCurrent(f,run:run,query:c.query)&&(!foreign.matchesCurrent(f,run:wrongRun,query:c.query))&&(!otherOwner.matchesCurrent(f,run:otherRun,query:c.query)),"foreign same/numeric session owner accepted");stats.negative+=2
                    if let old{try require(!owner.matchesCurrent(old,run:run,query:old.query),"superseded parked source accepted");stats.negative+=1}
                    let bad=CityTrafficVisualQuery(reach:c.query.reach,eco:!c.eco,quiet:true,planes:c.planes)
                    try require(!owner.matchesCurrent(f,run:run,query:bad),"wrong quality query accepted");stats.negative+=1
                    if let sourceIndex=c.sourceIndex,let mr=materialRows[t.name]?[sourceIndex],mr.allowed,let raw=mr.raw,let width=c.width,let height=c.height {
                        let actual=try CityStockTerrainUniforms.clearHeliosFourTileChase(raw,sourceX:c.x,sourceZ:c.z),plan=try CityParkedTrafficPlan(authority:owner,run:run,frame:f,query:c.query,glClipColumns:c.matrix,material:actual,width:width,height:height)
                        try require(plan.isCurrent()&&plan.vectors.count==9&&plan.vectors[8].x==actual.vectors[12].x&&plan.vectors[8].w==Float(height),"actual source clear mobile material and visual clock")
                        if plan.vectors[8].x != Float(c.clock){stats.clockDifferent+=1};stats.materialPlans+=1
                        if index==0 {var wrong=c.matrix;wrong[3].x+=0.1;do{_=try CityParkedTrafficPlan(authority:owner,run:run,frame:f,query:c.query,glClipColumns:wrong,material:actual,width:width,height:height);throw Fail("foreign GL camera accepted")}catch CityTerrainContextDrawError.unsupported{};stats.negative+=1}
                    }else if c.label=="chase"{stats.materialRefusals+=1}
                    try require(session.snapshot==snapshot,"draw mutated physics or clock")
                    old=f;index+=1
                }
            }
            func actions()throws {
                let a=t.recoveries ?? []
                while actionIndex<a.count&&a[actionIndex].tick==session.snapshot.ticks{
                    try consume();let action=a[actionIndex],prior=old;try validateState(session.snapshot,action.before)
                    let selected=try need(session.recoveryPoint(lease:session.lease),"actual Recover selection")
                    _=try session.recover(selected,lease:session.lease);try validateState(session.snapshot,action.after);stats.recovers+=1
                    if let prior{try require(!owner.matchesCurrent(prior,run:run,query:prior.query),"same-clock Recover retained parked frame");stats.negative+=1}
                    owner.invalidate();run=try owner.begin();actionIndex+=1;try consume()
                }
            }
            try validateState(session.snapshot,t.initial);try consume();try actions()
            for row in t.rows {
                let x=session.snapshot.pose.body.x,wanted=x < -105 ? [169,170,187,188]:x > -95 ? CityTileGrid.scopeIDs:session.tileIDs
                if wanted != session.tileIDs{_=try session.admit(wanted,lease:session.lease)}
                let snapshot=session.snapshot
                do{_=try session.step(row.command,lease:session.lease)}catch{
                    if t.name=="traffic-parked320-bollard11294"&&row.expected.ticks==203{
                        try require(session.snapshot==snapshot,"failed actual downstream contact mutated physical/parked state");owner.invalidate();if let old{try require(!owner.matchesCurrent(old,run:run,query:old.query),"failed stage cut retained frame");stats.negative+=1};stats.cut+=1;cut=true;break
                    };throw error
                }
                try validateState(session.snapshot,row.expected);stats.ticks+=1;try consume();try actions()
            }
            if let stop=t.blocked {
                let frozen=session.snapshot
                do{_=try session.step(stop.command,lease:session.lease);throw Fail("unsupported native parked source step admitted")}
                catch CityWallError.unsupportedRounded{try require(stop.reason=="rounded","source rounded")}
                catch CityMotionError.unsupportedRidge{try require(stop.reason=="ridge","source ridge")}
                catch CityMotionError.unsupportedFlight{try require(stop.reason=="flight","source flight")}
                catch CityControlsError.unsupportedLineLock{try require(stop.reason=="lineLock","source line lock")}
                try require(session.snapshot==frozen,"actual blocked step mutated traffic history")
                // The caller's actual lifecycle cut remains mandatory: an
                // uncommitted failed step doesn't itself change the snapshot.
                owner.invalidate();if let old{try require(!owner.matchesCurrent(old,run:run,query:old.query),"blocked Stage cut retained parked frame");stats.negative+=1};stats.cut+=1;cut=true
            }
            try require(cut ? index<=cases.count:index==cases.count,"complete native source trace \(t.name) \(index)/\(cases.count)")
            let snapshot=session.snapshot
            if !cut,let old{
                let q=old.query,bad=CityTrafficVisualQuery(reach:q.reach,eco:q.eco,quiet:q.quiet,planes:[])
                do{_=try owner.capture(bad,run:run);throw Fail("invalid parked source admitted")}catch CityParkedTrafficError.invalidQuery{}
                try require(!owner.matchesCurrent(old,run:run,query:q),"failed recapture revived old parked frame");stats.negative+=1
                let fresh=try owner.capture(q,run:run);try session.pause(lease:session.lease)
                try require(!owner.matchesCurrent(fresh,run:run,query:q),"paused actual source admitted");owner.invalidate();try session.resume(lease:session.lease)
                try require(!owner.matchesCurrent(fresh,run:run,query:q),"same-clock pause/resume cut revived old frame");stats.negative+=2
            }
            owner.retire();foreign.retire();otherOwner.retire();try require(session.snapshot==snapshot,"owner cut/retirement mutated physical state")
            _=try session.retire(lease:session.lease);_=try other.retire(lease:other.lease)
        }
        try require(stats.recovers==13&&stats.live==3512&&stats.ticks==10116&&stats.liveHidden==252&&stats.materialPlans==2702&&stats.materialRefusals==378&&stats.cut==4,"native actual source coverage live \(stats.live) ticks \(stats.ticks) recovers \(stats.recovers) material \(stats.materialPlans)/\(stats.materialRefusals) hidden \(stats.liveHidden) cut \(stats.cut)")
        print("X34_PARKED_PASS pureCases=\(stats.pure) rows=\(stats.rows) matrixWords=\(stats.words) all63 hiddenCases=\(stats.hidden) liveCases=\(stats.live) nativeTicks=\(stats.ticks) nativeRows=\(stats.liveRows) nativeWords=\(stats.liveWords) nativeHiddenCases=\(stats.liveHidden) Recover=\(stats.recovers) materialPlans=\(stats.materialPlans) materialOutside=\(stats.materialRefusals) separateVisualClock=\(stats.clockDifferent) refusals=\(stats.negative) blockedStageCuts=\(stats.cut)")
    }
}
