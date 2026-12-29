import Foundation
private struct Fault:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ what:String)throws {if !yes{throw Fault(what)}}
private func need<T>(_ value:T?,_ what:String)throws->T {guard let value else{throw Fault(what)};return value}
private struct Fixture:Decodable {
    struct Cmd:Decodable {let steer,throttle,brake,handbrake:Double;let nitro:Bool
        var live:PassAssistCommand{.init(steer:steer,throttle:throttle,brake:brake,handbrake:handbrake,nitro:nitro)} }
    struct Tick:Decodable {let command:Cmd,tick,warp:Int;let time,x,z:Double}
    struct View:Decodable {
        let tick,warp,width,height:Int;let time,dt,x,z:Double;let phase:String
        let clip:[Double];let bins:[[[UInt32]]]
    }
    struct Trace:Decodable {let name:String,start:CitySessionStart,ticks:[Tick],views:[View]}
    let pin,tree:String,traces:[Trace]
}
private struct Stats {
    var values=[Double]()
    mutating func add(_ n:UInt64,divide:Int=1){values.append(Double(n)/1000/Double(divide))}
    var summary:String {
        let a=values.sorted()
        guard !a.isEmpty else{return "n=0"}
        func p(_ q:Double)->Double {a[min(a.count-1,Int(ceil(Double(a.count)*q))-1)]}
        return String(format:"n=%d p50_us=%.3f p95_us=%.3f max_us=%.3f",a.count,p(0.5),p(0.95),a.last!)
    }
}
@main @MainActor enum ProfileChecks {
    static func main(){do{try run()}catch{print("X34_PROFILE_FAIL \(error)");exit(1)}}
    static func clock()->UInt64 {DispatchTime.now().uptimeNanoseconds}
    static func run()throws {
        let args=CommandLine.arguments
        #if HIGHWAY_X34_STREET_PAIR
        try require(args.count==8,"exact source,legacy,advanced,composed,obstacles,original street source + contacts")
        try X34OriginalStreetPlanChecks.run(["profile",args[4],args[6],args[7]])
        var streetPair=X34StreetPair()
        #else
        try require(args.count==6,"exact source,legacy,advanced,composed,obstacles")
        #endif
        let tape=try JSONDecoder().decode(Fixture.self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
        try require(tape.pin==CityTileGrid.sourceRevision&&tape.tree==CityTileGrid.sourceTree,"exact source")
        let legacy=try CityPracticeResourceBundle.load(root:URL(fileURLWithPath:args[2]))
        let advanced=try CityPracticeAdvancedResourcesV1.load(root:URL(fileURLWithPath:args[3]))
        let composed=try CityComposedVisualResources.load(root:URL(fileURLWithPath:args[4]))
        let obstacles=try Data(contentsOf:URL(fileURLWithPath:args[5]))
        let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let store=ZxcAccessoryKitStore("actual X34 host source")
        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:1000)
        var join=Stats(),scope=Stats(),current=Stats(),binderChecks=Stats(),terrain=Stats(),traffic=Stats(),street=Stats()
        var accepted=0,denied=0,opensDenied=0,rawTicks=0,recoveries=0,checks=0,terrainRows=0,trafficRows=0,streetDraws=0,glowRows=0
        var proof=Data()
        func add(_ n:Int){withUnsafeBytes(of:UInt64(n).littleEndian){proof.append(contentsOf:$0)}}
        var active=[CityPracticeStage]();defer{for s in active {try? s.retire()}}
        for trace in tape.traces {
            let stage:CityPracticeStage
            do{stage=try CityPracticeStage.openQualifiedLocalRecoveryForHost(legacy.stageAssets,recoveryAssets:physical,start:trace.start,streamDigest:stream,digest:digest)}
            catch {opensDenied+=1;print("X34_OPEN_REFUSED \(trace.name)");continue}
            active.append(stage)
            var run=try stage.resume(),cursor=0
            let cache=CityTerrainVisualSelectionCache(composed.terrain.selection)
            guard try stage.openAdvancedQualificationForHost(run:run,resources:composed,obstacles:obstacles,appearance:appearance,cache:cache)else{opensDenied+=1;continue}
            var acceptedHere=0,deniedHere=0
            var previous:CityStageAdvancedQualificationFrame?
            for row in trace.views {
                while stage.readout.snapshot.ticks<row.tick {
                    try require(cursor<trace.ticks.count,"raw source command exhaustion \(trace.name)")
                    let command=trace.ticks[cursor];cursor+=1
                    let step=try need(stage.advance(seconds:TickClock.stepSeconds,run:run,sampleInput:{command.command.live}),"actual source committed tick")
                    let s=stage.readout.snapshot,b=s.pose.body
                    try require(step.committed==1 && s.ticks==command.tick && s.recoveryWarp==command.warp && s.pose.time==command.time
                        && abs(b.x-command.x)<2e-10 && abs(b.z-command.z)<2e-10,"exact original raw physical outcome \(trace.name)/\(command.tick)")
                    rawTicks+=1
                }
                if stage.readout.snapshot.recoveryWarp != row.warp {
                    try require(row.phase=="afterRecover" && stage.readout.snapshot.ticks==row.tick,"unexpected source warp")
                    _=try stage.recover(need(stage.recoveryPoint(run:run),"actual original source recovery point"),run:run)
                    run=try stage.resume();recoveries+=1
                }
                let s=stage.readout.snapshot
                try require(s.ticks==row.tick&&s.recoveryWarp==row.warp&&s.pose.time==row.time&&abs(s.pose.body.x-row.x)<2e-10&&abs(s.pose.body.z-row.z)<2e-10,
                    "exact source view physical identity \(trace.name)/\(row.tick)")
                let t=clock(),made=try stage.advancedQualificationFrame(run:run,dt:row.dt,width:row.width,height:row.height)
                guard let frame=made else {denied+=1;deniedHere+=1;continue}
                let j=clock()-t
                let actualClip=frame.camera.view.glClip.flatMap{[$0.x,$0.y,$0.z,$0.w]}
                try require(actualClip.count==row.clip.count && zip(actualClip,row.clip).allSatisfy{abs($0.0-$0.1)<2e-10},
                            "actual original source glClip \(trace.name)/\(row.tick)")
                if let old=previous {
                    try require(try stage.x34ProfileAccepted(old){_,_ in false}==nil,"same or changed clock stale source")
                    checks+=1
                }
                let scopeStart=clock()
                var inside:UInt64=0
                let ok=try stage.x34ProfileAccepted(frame){binding,candidate in
                    let entered=clock();defer{inside=clock()-entered}
                    let bt=clock()
                    for _ in 0..<4 {try require(binding.current(candidate.frame),"actual repeated binder")}
                    binderChecks.add(clock()-bt,divide:4)
                    try require(!stage.pause(run:run)&&stage.advance(seconds:TickClock.stepSeconds,run:run)==nil,"reentrant stage guard")
                    checks+=1
                    let actualBins=candidate.frame.terrain.bins.map{$0.rows.map{[UInt32($0.patch),UInt32($0.owner),$0.worldXWord,$0.worldZWord]}}
                    try require(actualBins==row.bins,"exact original terrain selection")
                    let tt=clock()
                    let g=try CityTerrainContextDrawPlan(candidate.frame.terrain.bins,mesh:composed.terrain)
                    terrain.add(clock()-tt)
                    let mt=clock()
                    let m=try need(binding.withAcceptedTraffic(candidate.frame){ authority,run,moving in
                        try CityTrafficComposedPlan(authority:authority,run:run,query:moving.query,frame:moving,glClipColumns:candidate.glClipColumns,
                            material:candidate.material,width:row.width,height:row.height,archive:composed.traffic)
                    },"actual moving-traffic draw plan")
                    traffic.add(clock()-mt)
                    try require(m.isCurrent(),"actual traffic plan current")
                    let st=clock(),v=frame.camera.view
                    let uniforms=try CityStreetDrawUniforms(glClipColumns:candidate.glClipColumns,glViewColumns:candidate.glViewColumns,glProjectionColumns:candidate.glProjectionColumns,
                        material:candidate.material,width:row.width,height:row.height,eye:.init(x:v.eye.x,y:v.eye.y,z:v.eye.z),eco:true,sourceReach:frame.camera.terrainInput.reach)
                    let props=try need(binding.withAcceptedStreet(candidate.frame){ f in
                        #if HIGHWAY_X34_STREET_PAIR
                        return try streetPair.plan(mesh:composed.street,catalogue:composed.streetCatalogue,states:f.states,uniforms:uniforms)
                        #else
                        return try CityStreetDrawPlan(mesh:composed.street,catalogue:composed.streetCatalogue,states:f.states,uniforms:uniforms)
                        #endif
                    },"actual street draw plan")
                    street.add(clock()-st)
                    let rows=g.batches.reduce(0){$0+$1.origins.count};terrainRows+=rows
                    trafficRows+=candidate.frame.traffic.rows.count
                    streetDraws+=props.batches.count;glowRows+=props.glowKeys.count
                    add(row.tick);add(row.warp);add(rows);add(candidate.frame.traffic.rows.count);add(props.batches.count);add(props.glowKeys.count)
                    return true
                }
                let elapsed=clock()-scopeStart
                let valid=try need(ok,"source join/plan scope rejected")
                try require(valid.0 && elapsed>=inside+valid.1,"actual source scope timing")
                current.add(valid.1,divide:16)
                // Timings exclude body entirely for outer guard time.
                scope.add(elapsed-inside-valid.1);join.add(j)
                accepted+=1;acceptedHere+=1
                try require(try stage.x34ProfileAccepted(frame){_,_ in false}==nil,"one-shot source consumed")
                checks+=1;previous=frame
            }
            print("X34_TRACE \(trace.name) accepted=\(acceptedHere) denied=\(deniedHere) rawTicks=\(cursor)")
            try stage.retire()
        }
        try require(accepted>0&&checks>=2*accepted,"actual complete source cohort and lifecycle controls")
        print("X34_PARITY accepted=\(accepted) denied=\(denied) opensDenied=\(opensDenied) rawTicks=\(rawTicks) recoveries=\(recoveries) checks=\(checks) terrainRows=\(terrainRows) trafficRows=\(trafficRows) streetBatches=\(streetDraws) glowRows=\(glowRows) digest=\(CityArchiveDigest.hex(proof))")
        print("X34_PROFILE join \(join.summary)")
        print("X34_PROFILE scope_outer \(scope.summary)")
        print("X34_PROFILE current_call \(current.summary)")
        print("X34_PROFILE binder_call \(binderChecks.summary)")
        print("X34_PROFILE terrain_plan \(terrain.summary)")
        print("X34_PROFILE traffic_plan \(traffic.summary)")
        print("X34_PROFILE street_plan \(street.summary)")
        #if HIGHWAY_X34_STREET_PAIR
        try streetPair.report()
        #endif
    }
}
