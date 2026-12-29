import Foundation
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func check(_ yes:Bool,_ why:String)throws {if !yes{throw Fail(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T{guard let x=value else{throw Fail(why)};return x}
private struct Source:Decodable {
    struct State:Decodable {let ticks,warp,owner,destroyed:Int,time,x,z:Double}
    struct Traffic:Decodable {let id:Int,truck:Bool,words:[UInt32]?}
    struct Prop:Decodable {let id:Int,batch:String,matrix,palette,event:[UInt32]}
    struct View:Decodable {
        let phase:String,state:State,eye:[Double],planes:[[Double]],reach:Double,width,height:Int,bins:[[[UInt32]]],streetRows:[Prop],trafficRows:[Traffic]
        func input(_ s:CitySessionSnapshot)->CityTerrainVisualInput{
            .init(x:s.pose.body.x,z:s.pose.body.z,eye:eye,planes:planes,reach:reach,width:width,height:height,tick:state.ticks)
        }
    }
    struct Command:Decodable {let command:PassAssistCommand,state:State}
    struct Recovery:Decodable {let tick:Int,before,after:State}
    struct Trace:Decodable {let name:String,start:CitySessionStart,frames:[View],commands:[Command],recover:Recovery?}
    let pin,tree:String,draws:[Trace]
}
@main @MainActor private enum LogicalFrameChecks{
    typealias Owner=CityLogicalFrameAdmission<ZxcAppearanceSelectionOwner.Snapshot>
    static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    static func run()throws {
        let a=CommandLine.arguments
        try check(a.count==5,"actual source, legacy, advanced, context")
        let bytes=try Data(contentsOf:URL(fileURLWithPath:a[1]))
        let source=try JSONDecoder().decode(Source.self,from:bytes)
        let legacy=try CityPracticeResourceBundle.load(root:URL(fileURLWithPath:a[2])),advanced=try CityPracticeAdvancedResourcesV1.load(root:URL(fileURLWithPath:a[3]))
        let resource=try CityTerrainVisualResource.load(contextRoot:URL(fileURLWithPath:a[4]),cityAssetsRoot:URL(fileURLWithPath:a[2]))
        try check(source.pin==CityTileGrid.sourceRevision&&source.tree==CityTileGrid.sourceTree&&source.draws.count==4,"original source identity")
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),kit=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.signatureKit())
        let store=ZxcAccessoryKitStore("actual-look-owner-host-fixture")
        let looks=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:1000)
        func open(_ start:CitySessionStart = .orbital)throws->Owner{
            try .init(legacy:legacy,advanced:advanced,resource:resource,cache:.init(resource.selection),start:start,capture:looks.capture,accepts:looks.accepts)
        }
        let foreign=try open(),frun=try foreign.resume()
        var ticks=0,warps=0,frames=0,misses=0,terrainRows=0,trafficRows=0,streetRows=0,denials=0,oldFlights=0
        func sourceState(_ s:CitySessionSnapshot,_ v:Source.State)throws{
            let p=s.pose
            try check(s.ticks==v.ticks&&s.recoveryWarp==v.warp&&p.time==v.time&&s.trafficHistory?.destroyed==v.destroyed&&CityTileGrid.owner(p.body.x,p.body.z)==v.owner&&abs(p.body.x-v.x)<2e-10&&abs(p.body.z-v.z)<2e-10,"actual original physical replay")
        }
        for tr in source.draws{
            let o=try open(tr.start),own=o.physicalOwnerForHost,lease=o.physicalLeaseForHost,east=CityTileGrid.scopeIDs,west=[169,170,187,188]
            var run=try o.resume(),at=0,recovered=false,last:Owner.Frame?
            func capture(_ v:Source.View)throws->Owner.Frame?{
                let s=o.snapshot
                try sourceState(s,v.state)
                let c=try need(o.camera(run:run),"actual present source request")
                let input=v.input(s)
                if !east.contains(v.state.owner){
                    do{_=try o.resolve(c,input:input,eco:false,reduced:true,quiet:false);throw Fail("unsupported western street layer yielded partial frame")}
                    catch CityStreetVisualError.unsupportedSource {}
                    if let last{try check(!o.current(last),"unsupported street cannot preserve old frame")}
                    misses+=1;return nil
                }
                let f=try need(o.resolve(c,input:input,eco:false,reduced:true,quiet:false),"current composed source evidence")
                try check(o.current(f) && !foreign.current(f),"foreign logical frame refused");denials+=1
                try check(try o.resolve(c,input:input,eco:false,reduced:true,quiet:false)==nil,"request consumed once")
                let actualTerrain=f.terrain.bins.map{$0.rows.map{[UInt32($0.patch),UInt32($0.owner),$0.worldXWord,$0.worldZWord]}}
                try check(actualTerrain==v.bins,"actual shared frustum terrain words")
                try check(f.traffic.rows.map(\.id)==v.trafficRows.map(\.id)&&f.traffic.rows.count>0,"actual ordered traffic ids")
                for (n,w) in zip(f.traffic.rows,v.trafficRows){
                    try check(n.truck==w.truck&&n.words==w.words,"actual full-context traffic matrix")
                    if n.words != nil{trafficRows+=1}
                }
                try check(f.street.states.count==140&&f.street.tick==s.ticks&&f.street.trafficClock==f.traffic.stamp.clock,"actual one street/traffic history")
                let props=Dictionary(uniqueKeysWithValues:f.street.states.map{($0.key.id,$0)})
                for w in v.streetRows{
                    let n=try need(props[w.id]?.row,"actual scoped original drawn street row")
                    try check(n.batch==w.batch&&n.matrix.words.map(\.bitPattern)==w.matrix&&[n.palette.x,n.palette.y,n.palette.z].map(\.bitPattern)==w.palette&&[n.event.x,n.event.y,n.event.z,n.event.w].map(\.bitPattern)==w.event,"actual shared source street words id \(w.id)")
                    streetRows+=1
                }
                // Scoped candidates may include additional not-drawn rows.
                // Full original source district/culling belongs to renderer.
                try check(try o.withAcceptedTraffic(f){authority,t,ff in authority.matchesCurrent(ff,run:t,query:ff.query)}==true,"actual traffic prepare scope")
                try check(try o.withAcceptedStreet(f){$0.states.count}==140,"actual street prepare scope")
                try check(o.snapshot==s&&o.physicalOwnerForHost==own&&o.physicalLeaseForHost==lease,"source read must not mutate physical state")
                terrainRows+=actualTerrain.reduce(0){$0+$1.count};frames+=1;return f
            }
            func samples(_ phase:String)throws{
                while at<tr.frames.count&&tr.frames[at].phase==phase&&tr.frames[at].state.ticks==o.snapshot.ticks{
                    let old=last;last=try capture(tr.frames[at]);at+=1
                    if let old{try check(!o.current(old),"older CPU candidate retired")}
                }
            }
            try samples("initial")
            // Real same-numeric state pause/resume; stale source packet must
            // not revive. A new request also defeats an old identical camera.
            if let a=last{
                let s=o.snapshot,view=tr.frames[0],input=view.input(s),lost=try need(o.camera(run:run),"prior camera")
                let fresh=try need(o.camera(run:run),"new camera")
                try check(try o.resolve(lost,input:input,eco:false,reduced:true,quiet:false)==nil,"superseded same-clock camera refused")
                let same=try need(o.resolve(fresh,input:input,eco:false,reduced:true,quiet:false),"fresh same camera")
                try check(!o.current(a)&&o.current(same),"identical camera values do not restore old packet")
                let outsider=try need(foreign.camera(run:frun),"foreign camera")
                try check(try o.resolve(outsider,input:input,eco:false,reduced:true,quiet:false)==nil&&o.current(same),"foreign camera cannot revoke current")
                try check(try o.withAcceptedTraffic(same){_,_,_ in
                    do{try o.pause(run:run);throw Fail("nested physical mutation succeeded")}catch Owner.Failure.staleRun{}
                    return true
                }==true,"non-reentrant preparation")
                // Re-entrant external authority capture is not a new
                // physical run, but it does supersede that layer. The
                // whole packet must be discarded on the postcheck.
                let overwritten=try o.withAcceptedTraffic(same){authority,t,ff in
                    _=try authority.capture(ff.query,run:t);return true
                }
                try check(overwritten==nil && !o.current(same),"replaced traffic layer invalidates whole packet")
                let refreshed=try need(capture(view),"source reissued after independent traffic replacement")
                let beforeAppearance=try need(looks.capture(),"effective appearance")
                let newKit=beforeAppearance.prepared.descriptor==stock ? kit:stock
                let requestB=try looks.request(newKit,store:store)
                let preparedB=try need(looks.prepare(requestB,projectedPixels:800),"new B")
                _=try need(looks.commit(preparedB),"commit B")
                try check(!o.current(refreshed)&&o.snapshot==s,"appearance change retires whole packet")
                let B=try need(capture(view),"fresh B source packet")
                let requestA=try looks.request(beforeAppearance.prepared.descriptor,store:store)
                let preparedA=try need(looks.prepare(requestA,projectedPixels:800),"new A")
                _=try need(looks.commit(preparedA),"commit A")
                try check(!o.current(B) && !o.current(refreshed)&&o.snapshot==s,"A return cannot restore any old frame")
                let afterLooks=try need(capture(view),"new source packet after A return")
                if tr.name=="west-return"{
                    try o.admit(west,run:run);try o.admit(east,run:run)
                    try check(o.snapshot==s && !o.current(afterLooks),"A-B-A physical window retires whole packet")
                }
                let beforeBad=try need(capture(view),"fresh packet before invalid view")
                let consumed=try need(o.camera(run:run),"malformed next request"),invalid=CityTerrainVisualInput(x:s.pose.body.x,z:s.pose.body.z,eye:view.eye,planes:view.planes,reach:85,width:view.width,height:view.height,tick:s.ticks)
                do{_=try o.resolve(consumed,input:invalid,eco:false,reduced:true,quiet:false);throw Fail("incomplete reach accepted")}catch CityTerrainVisualSelectionError.invalidView{}
                try check(!o.current(beforeBad),"failed layer retires composed candidate")
                try o.pause(run:run);let oldRun=run;run=try o.resume()
                try check(o.snapshot==s&&run != oldRun&&o.camera(run:oldRun)==nil && !o.current(same),"equal-clock paused generation refused")
                last=try capture(view)
            }
            for row in tr.commands{
                if let action=tr.recover,action.tick==o.snapshot.ticks,!recovered{
                    try samples("beforeRecover")
                    let before=o.snapshot
                    var flight:Owner.HostFlight?,lookBefore:ZxcAppearanceSelectionOwner.Snapshot?,prep:ZxcAppearanceSelectionOwner.PreparedSelection?
                    if let A=last{
                        flight=try need(o.retainForHost(A),"bookkeeping only old source packet")
                        let prior=try need(looks.capture(),"effective A")
                        lookBefore=prior
                        let b=prior.prepared.descriptor==stock ? kit:stock
                        let t=try looks.request(b,store:store)
                        prep=try need(looks.prepare(t,projectedPixels:960),"independent B preparation")
                        try check(o.current(A)&&looks.accepts(prior),"pending cosmetic request leaves A active")
                        let foreignRecover=try need(foreign.recoveryPoint(run:frun),"foreign actual source Recover")
                        do{_=try o.recover(foreignRecover,run:run);throw Fail("foreign source recovery applied")}catch CityRecoverError.staleReceipt{}
                        try check(o.snapshot==before&&o.current(A)&&looks.accepts(prior),"foreign recovery leaves current source packet")
                    }
                    let actual=try need(o.recoveryPoint(run:run),"original current recovery")
                    let result=try o.recover(actual,run:run);try sourceState(result,action.after)
                    try check(result.ticks==before.ticks&&result.pose.time==before.pose.time&&o.physicalOwnerForHost==own&&o.physicalLeaseForHost==lease,"same native owner, preserved clock")
                    if let A=last{try check(!o.current(A),"same-clock Recover retires composed frame")}
                    if let flight,let lookBefore,let prep{
                        try check(looks.accepts(lookBefore),"Recover must not reset effective appearance")
                        let next=try need(looks.commit(prep),"pending look completes after real cut")
                        try check(looks.accepts(next) && !looks.accepts(lookBefore)&&o.retainedLookForHost?.generation==lookBefore.generation,"old flight retains A independently of B")
                        do{_=try o.resume();throw Fail("resumed before old packet release")}catch Owner.Failure.terminalPending{}
                        try check(!foreign.finishForHost(flight) && o.finishForHost(flight) && !o.finishForHost(flight)&&o.activeRun==nil&&looks.accepts(next),"exact old host packet release without appearance reset or auto-resume")
                        oldFlights+=1
                    }
                    recovered=true;warps+=1;run=try o.resume();try samples("afterRecover")
                }
                let x=o.snapshot.pose.body.x,ids=x < -105 ? west:x > -95 ? east:o.tileIDs
                if ids != o.tileIDs{try o.admit(ids,run:run)}
                let next=try o.step(row.command,run:run)
                try sourceState(next,row.state)
                if let old=last{try check(!o.current(old),"tick retires composed packet")}
                ticks+=1;try samples("tick")
            }
            try check(recovered==(tr.recover != nil)&&at==tr.frames.count,"all real source frames visited")
            try o.retire()
            if let old=last{try check(!o.current(old),"retired owner cannot approve")}
        }
        try foreign.retire()
        try check(ticks==2315&&warps==3&&misses==1&&oldFlights>0&&frames>=58,"complete source path coverage")
        print("CITY_X30_LOGICAL_FRAME_PASS ticks=\(ticks) sameClockRecover=\(warps) admittedComparisons=\(frames) unavailableWest=\(misses) terrainRows=\(terrainRows) movingTrafficRows=\(trafficRows) actualScopedStreetRows=\(streetRows) hostOnlyOldFlights=\(oldFlights) foreign=\(denials) noGPU=true")
    }
}
