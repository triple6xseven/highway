import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ text:String)throws{if !yes{throw Fail(text)}}
private struct SourceState:Decodable{let ticks,warp,owner,destroyed:Int,time,x,z:Double}
private struct SourceRow:Decodable{
    let id:Int,truck:Bool,x,z,gap,speed,cruiseSpeed,forwardZ:Double,paint:Int,braking:Bool,hiddenUntil:Double
    let center:Int,axleIDs:[Int],frustum:Bool?,words:[UInt32]?,batchRow:Int?,heights:[Double]?,centerY:Double?
}
private struct Burst:Decodable{let id:Int,x,y,z,at,age,speed:Double,fragments:Int}
private struct View:Decodable{let name:String,query:CityTrafficVisualQuery,range:Double,rows:[SourceRow],parkedHiddenIDs:[Int],bursts:[Burst],chipCount,sedanCount,truckCount:Int}
private struct Frame:Decodable{let phase:String,state:SourceState,views:[View]}
private struct Command:Decodable{let command:PassAssistCommand,state:SourceState}
private struct Point:Decodable{let x,z,azimuth:Double,s:Double?}
private struct Recovery:Decodable{let tick:Int,before,after:SourceState,point:Point}
private struct Trace:Decodable{let name:String,start:CitySessionStart,initial:SourceState,commands:[Command],frames:[Frame],recover:Recovery?}
private struct Oracle:Decodable{let sourceRevision,sourceTree,three:String,visualTileIDs:[Int],traces:[Trace]}
private struct Counts{
    var views=0,rows=0,poses=0,poseWords=0,hidden=0,missingCenter=0,missingAxle=0,missingDraws=0,culled=0,capped=0,uncertain=0,complete=0,completeNonempty=0,parkedViews=0,burstViews=0,chips=0,expired=0,stationary=0,trucks=0,sedans=0,braking=0,numbers=0,exact=0,maximum=0.0
    mutating func numeric(_ a:[Double],_ b:[Double],_ label:String)throws{
        try require(a.count==b.count,label+" source size")
        for (i,pair) in zip(a,b).enumerated(){let (x,y)=pair,e=abs(x-y)
            try require(x.isFinite&&y.isFinite&&e<=max(2e-12,abs(y)*2e-13),"\(label)/\(i) \(x) != \(y), error \(e)")
            maximum=max(maximum,e);numbers+=1;if x==y{exact+=1}
        }
    }
    mutating func compare(_ got:CityTrafficVisualFrame,_ source:View,_ state:SourceState,_ label:String)throws {
        let admitted=Set(CityTileGrid.scopeIDs),time=state.time
        try require(got.stamp.ticks==state.ticks&&got.stamp.clock==time&&got.stamp.warp==state.warp&&got.query==source.query&&got.query.range==source.range,label+" exact source clock/profile/query")
        try numeric([got.stamp.x,got.stamp.z],[state.x,state.z],label+" current source anchor")
        try require(got.rows.map(\.id)==source.rows.map(\.id)&&got.rows.count<=288&&Set(got.rows.map(\.id)).count==got.rows.count,label+" exact original TrafficWindow stable order/identity")
        views+=1;rows+=got.rows.count
        var visibleSedan=[Int](),visibleTruck=[Int]()
        for (a,b) in zip(got.rows,source.rows){let tag=label+"/id"+String(a.id)
            try require(a.id==b.id&&a.truck==b.truck&&a.paint==b.paint&&a.braking==b.braking&&a.forwardZ==b.forwardZ&&a.hiddenUntil==b.hiddenUntil,tag+" exact original fleet/model/paint/brake/direction/hide history")
            try numeric([a.x,a.z,a.gap,a.speed,a.cruiseSpeed],[b.x,b.z,b.gap,b.speed,b.cruiseSpeed],tag+" analytic source coordinates/speed")
            if a.speed==0{stationary+=1};if a.braking{braking+=1};if a.truck{trucks+=1}else{sedans+=1}
            if a.hiddenUntil>0&&time>=a.hiddenUntil&&b.frustum != nil{expired+=1}
            if time<b.hiddenUntil{
                try require(a.disposition == .hidden&&b.frustum==nil&&b.words==nil,tag+" source hide before terrain/frustum");hidden+=1;continue
            }
            if !admitted.contains(b.center){
                try require(a.disposition == .missingCenter(b.center),tag+" actual visual center not admitted")
                missingCenter+=1;if b.words != nil{missingDraws+=1};continue
            }
            if b.frustum==false{
                try require(a.disposition == .frustumCulled&&b.words==nil,tag+" exact actual source frustum sphere")
                culled+=1;continue
            }
            try require(b.frustum==true,tag+" missing observed source visibility")
            if a.disposition == .uncertainPaintCap{uncertain+=1;continue}
            if a.disposition == .paintCapped{try require(b.words==nil,tag+" definite source cap");capped+=1;continue}
            let missing=Set(b.axleIDs).subtracting(admitted).sorted()
            if !missing.isEmpty{
                try require(a.disposition == .missingAxles(missing)&&b.words != nil,tag+" actual rendered center does not qualify four axle samples")
                missingAxle+=1;missingDraws+=1;continue
            }
            guard case .pose(let p)=a.disposition,let words=b.words,let heights=b.heights,let center=b.centerY else{throw Fail(tag+" missing actual original available pose")}
            if p.words != words{let first=p.words.indices.first(where:{p.words[$0] != words[$0]}) ?? -1;throw Fail(tag+" actual source Float32 instance word \(first), native \(p.words), source \(words)")}
            try require(p.words.count==16&&p.axleHeights==heights&&p.centerY==center&&p.words[3]==Float(a.paint).bitPattern&&p.words[7]==Float(a.braking ? 1:0).bitPattern,tag+" exact original axle and spare-w metadata")
            poses+=1;poseWords+=16
            if a.truck{visibleTruck.append(a.id)}else{visibleSedan.append(a.id)}
        }
        if got.completeSourceCandidates {
            complete+=1;if !visibleTruck.isEmpty || !visibleSedan.isEmpty{completeNonempty+=1}
            let sedan=source.rows.filter{!$0.truck&&$0.words != nil},truck=source.rows.filter{$0.truck&&$0.words != nil}
            try require(visibleSedan==sedan.map(\.id)&&visibleTruck==truck.map(\.id)&&sedan.map(\.batchRow)==Array(0..<source.sedanCount).map(Optional.some)&&truck.map(\.batchRow)==Array(0..<source.truckCount).map(Optional.some),label+" complete actual source row order")
        }else{try require(got.rows.contains(where:{!$0.disposition.complete}),label+" incomplete source classification")}
        try require(got.parkedHiddenIDs==source.parkedHiddenIDs,label+" exact separate parked hide IDs")
        if !got.parkedHiddenIDs.isEmpty{parkedViews+=1}
        try require(got.bursts.count==source.bursts.count&&got.bursts.reduce(0,{$0+$1.fragments})==source.chipCount,label+" original eligible burst FIFO/chip count")
        if !got.bursts.isEmpty{burstViews+=1};chips+=source.chipCount
        for (a,b) in zip(got.bursts,source.bursts){
            try require(a.id==b.id&&a.at==b.at&&a.age==b.age&&a.fragments==b.fragments,label+" actual burst ID/age/order/fragment count")
            try numeric([a.x,a.y,a.z,a.speed],[b.x,b.y,b.z,b.speed],label+" burst source position/speed")
        }
    }
}
@main struct CityTrafficVisualChecks{
    @MainActor static func main(){do{try check()}catch{print("FAIL: \(error)");exit(1)}}
    // Keep borrowed frame+query ownership out of the enormous optimized
    // test function. This is a test-only helper, not a runtime math flag.
    @MainActor @inline(never) private static func isCurrent(_ authority:CityTrafficVisualAuthority,_ frame:CityTrafficVisualFrame,_ generation:CityTrafficVisualGeneration)->Bool {
        authority.matchesCurrentSource(frame,generation:generation,query:frame.query)
    }
    @MainActor private static func check()throws {
        let a=CommandLine.arguments
        try require(a.count==5,"usage: checks legacy west registry oracle")
        let visual=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[1]))),physical=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[2])),scope:.qualifiedWest),registry=try CityTrafficRegistry(data:Data(contentsOf:URL(fileURLWithPath:a[3])))
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[4])))
        let east=CityTileGrid.scopeIDs,west=[169,170,187,188]
        try require(oracle.sourceRevision==CityTileGrid.sourceRevision&&oracle.sourceTree==CityTileGrid.sourceTree&&oracle.three=="0.187.0"&&oracle.visualTileIDs==east,"original source/Three/visual archive provenance")
        var count=Counts(),denials=0,ticks=0,warps=0,samePosition=0,staleTicks=0,checkedBoundary=false
        func reject<E:Error & Equatable>(_ name:String,_ expected:E,_ action:()throws->Void)throws{
            do{try action()}catch let e as E{try require(e==expected,name+" wrong refusal \(e) != \(expected)");denials+=1;return}
            catch{throw Fail(name+" wrong refusal \(error)")};throw Fail(name+" unexpectedly accepted")
        }
        func sourceState(_ s:CityVehicleSession,_ w:SourceState,_ label:String)throws{
            let p=s.snapshot.pose.body
            try require(s.snapshot.ticks==w.ticks&&s.snapshot.pose.time==w.time&&s.snapshot.recoveryWarp==w.warp&&s.snapshot.trafficHistory?.destroyed==w.destroyed&&CityTileGrid.owner(p.x,p.z)==w.owner,label+" actual source physics identity")
            try count.numeric([p.x,p.z],[w.x,w.z],label+" actual source physics center")
        }
        func newSession(_ start:CitySessionStart)throws->CityVehicleSession {
            try .init(archive:physical,start:start,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
                      trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
        }
        for trace in oracle.traces{
            let s=try newSession(trace.start),lease=s.lease,cache=try CityTileCache(archive:visual,capacity:4),vl=cache.begin()
            guard let initialWindow=try cache.admit(east,lease:vl)else{throw Fail("actual visual owner admission")}
            try require(initialWindow.tileIDs==east&&initialWindow.revision==1,"separate actual visual archive")
            let authority=try CityTrafficVisualAuthority(session:s,registry:registry,visualCache:cache,visualLease:vl)
            var run=try authority.begin(),at=0,last:CityTrafficVisualFrame?,recovered=false
            func capture(_ f:Frame)throws {
                try sourceState(s,f.state,trace.name+"/\(f.state.ticks)/\(f.phase)")
                let frozen=s.snapshot,ids=s.tileIDs
                for v in f.views{
                    let live=try authority.capture(v.query,generation:run)
                    try require(isCurrent(authority,live,run),trace.name+" fresh live source receipt")
                    try count.compare(live,v,f.state,trace.name+"/\(f.state.ticks)/\(f.phase)/\(v.name)")
                    try require(s.snapshot==frozen&&s.tileIDs==ids&&s.wheelHistory(lease:lease)==frozen.patch&&s.trafficHistory(lease:lease)==frozen.trafficHistory,trace.name+" presentation modified physical owner")
                    last=live
                }
            }
            func samples(_ phase:String)throws {
                while at<trace.frames.count&&trace.frames[at].state.ticks==s.snapshot.ticks&&trace.frames[at].phase==phase{try capture(trace.frames[at]);at+=1}
            }
            try sourceState(s,trace.initial,trace.name+" initial");try samples("initial")
            if !checkedBoundary,let first=last{
                checkedBoundary=true;let frozen=s.snapshot
                let foreignCache=try CityTileCache(archive:visual),foreignLease=foreignCache.begin()
                try reject("foreign visual lease",CityTrafficVisualError.unavailableVisualTerrain){_=try CityTrafficVisualAuthority(session:s,registry:registry,visualCache:cache,visualLease:foreignLease)}
                let legacy=try CityVehicleSession(archive:visual)
                try reject("legacy without current traffic owner",CityTrafficVisualError.unavailableOwner){_=try CityTrafficVisualAuthority(session:legacy,registry:registry,visualCache:cache,visualLease:vl)};_=try legacy.retire(lease:legacy.lease)
                let foreign=try CityTrafficVisualAuthority(session:s,registry:registry,visualCache:cache,visualLease:vl),otherRun=try foreign.begin()
                try require(!isCurrent(foreign,first,otherRun) && !isCurrent(authority,first,otherRun),"foreign visual receipt/generation")
                try reject("foreign generation",CityTrafficVisualError.staleGeneration){_=try authority.capture(first.query,generation:otherRun)};foreign.retire()
                let wrongQuery=CityTrafficVisualQuery(reach:first.query.reach+1,eco:first.query.eco,quiet:first.query.quiet,planes:first.query.planes)
                try require(!authority.matchesCurrentSource(first,generation:run,query:wrongQuery),"wrong actual camera query marked current")
                try reject("invalid query",CityTrafficVisualError.invalidQuery){_=try authority.capture(.init(reach:.nan,eco:false,quiet:false,planes:[]),generation:run)}
                try s.pause(lease:lease);try require(!isCurrent(authority,first,run),"actual paused source view")
                try reject("paused capture",CityTrafficVisualError.paused){_=try authority.capture(first.query,generation:run)}
                // The actual outer stage is required to revoke its view
                // epoch on pause. This is an explicit test-only epoch, not
                // pretending snapshot tick reveals native pause history.
                let oldRun=run;authority.invalidate();try s.resume(lease:lease);run=try authority.begin()
                try require(!isCurrent(authority,first,run),"same-tick paused generation resurrected")
                try reject("retired run",CityTrafficVisualError.staleGeneration){_=try authority.capture(first.query,generation:oldRun)}
                let beforeRebind=try authority.capture(first.query,generation:run)
                _=try cache.admit([170,171],lease:vl);try require(!isCurrent(authority,beforeRebind,run),"missing visual window still authorized")
                try reject("missing visual window",CityTrafficVisualError.unavailableVisualTerrain){_=try authority.capture(first.query,generation:run)}
                _=try cache.admit(east,lease:vl);try require(!isCurrent(authority,beforeRebind,run),"restored visual IDs resurrected old revision")
                last=try authority.capture(first.query,generation:run)
                try require(s.snapshot==frozen&&s.wheelHistory(lease:lease)==frozen.patch,"visual owner lifecycle modified physical state")
            }
            for row in trace.commands{
                if let action=trace.recover,s.snapshot.ticks==action.tick && !recovered{
                    try samples("beforeRecover")
                    guard let prior=last,let receipt=try s.recoveryPoint(lease:lease)else{throw Fail(trace.name+" missing actual current recovery")}
                    try require(receipt.selection.point.x==action.point.x&&receipt.selection.point.z==action.point.z&&receipt.selection.point.azimuth==action.point.azimuth&&receipt.selection.point.s==action.point.s,trace.name+" actual native selected point")
                    let old=s.snapshot;_=try s.recover(receipt,lease:lease);warps+=1;recovered=true
                    try require(s.snapshot.ticks==old.ticks&&s.snapshot.pose.time==old.pose.time&&s.snapshot.recoveryWarp==old.recoveryWarp!+1 && !isCurrent(authority,prior,run),trace.name+" same-clock actual Recover must retire old visual stamp")
                    if old.pose.body.x==s.snapshot.pose.body.x&&old.pose.body.z==s.snapshot.pose.body.z{samePosition+=1}
                    // Stage cuts generation at successful Recover even
                    // though clock and source positions can be identical.
                    let oldRun=run;authority.invalidate();run=try authority.begin()
                    try reject(trace.name+" stale pre-Recover run",CityTrafficVisualError.staleGeneration){_=try authority.capture(prior.query,generation:oldRun)}
                    try samples("afterRecover")
                }
                let x=s.snapshot.pose.body.x,ids=x < -105 ? west:x > -95 ? east:s.tileIDs
                if ids != s.tileIDs{_=try s.admit(ids,lease:lease)}
                _=try s.step(row.command,lease:lease);ticks+=1
                try sourceState(s,row.state,trace.name+"/tick\(s.snapshot.ticks)")
                if let old=last{try require(!isCurrent(authority,old,run),trace.name+" stale previous-tick visual receipt");staleTicks+=1}
                try samples("tick")
            }
            try require(at==trace.frames.count&&recovered==(trace.recover != nil),trace.name+" all original current view samples")
            guard let old=last else{throw Fail("source fixture lacked visible sample")}
            _=try s.retire(lease:lease);try require(!isCurrent(authority,old,run),trace.name+" retired physical owner")
            try reject(trace.name+" retired capture",CityTrafficVisualError.unavailableOwner){_=try authority.capture(old.query,generation:run)}
            authority.retire();_=cache.retire(vl)
            try require(!isCurrent(authority,old,run),trace.name+" retired visual owner")
        }
        try require(ticks==2315&&warps==3&&samePosition==1&&staleTicks==ticks&&count.views==177&&count.rows==3757&&count.poses==281&&count.missingAxle==3&&count.hidden==87&&count.completeNonempty>0&&count.expired>0&&count.stationary>0&&count.culled>0&&count.parkedViews==9&&count.burstViews==32&&count.capped==0&&count.uncertain==0,"incomplete actual source proof ticks \(ticks), warps \(warps), same position \(samePosition), views \(count.views), rows \(count.rows), poses \(count.poses), missing axles \(count.missingAxle), hidden \(count.hidden), complete nonempty \(count.completeNonempty), expired \(count.expired), stopped \(count.stationary), parked \(count.parkedViews), bursts \(count.burstViews)")
        print("CITY_TRAFFIC_VISUAL_PASS \(ticks) actual raw committed ticks, \(count.views) actual Three CPU source views, \(count.rows) exact ordered logical candidates, \(count.poses) actual available native transforms/\(count.poseWords) exact Float32 words")
        print("CITY_TRAFFIC_VISUAL_AVAILABILITY hidden=\(count.hidden) sourceCenterMissing=\(count.missingCenter) sourceAxleMissing=\(count.missingAxle) missingActualSourceDraws=\(count.missingDraws) qualifiedFrustumCulls=\(count.culled) completeViews=\(count.complete) completeNonempty=\(count.completeNonempty) expiredHideSamples=\(count.expired) stopped=\(count.stationary) braking=\(count.braking) trucks=\(count.trucks) sedans=\(count.sedans)")
        print("CITY_TRAFFIC_VISUAL_AUTHORITY \(warps) real same-clock Recover including \(samePosition) same-position, \(staleTicks) previous-tick refusals, \(denials) exact lifecycle/invalid refusals; \(count.parkedViews) parked-hide views, \(count.burstViews) eligible burst views/\(count.chips) actual chip count; \(count.numbers) numeric compares/\(count.exact) exact max=\(count.maximum); no GPU, stage, parked mesh, chip transform or app approval")
    }
}
