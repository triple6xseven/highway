import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func need<T>(_ value:T?,_ label:String)throws->T {guard let value else{throw Fail(label)};return value}
private func require(_ value:Bool,_ label:String)throws {if !value{throw Fail(label)}}
private struct Physical:Decodable {
    struct Expected:Decodable {let ticks:Int;let pose:CityMotionPose;let recoveryWarp:Int}
    struct Row:Decodable {let command:PassAssistCommand;let expected:Expected}
    struct Recover:Decodable {struct Point:Decodable{let x,z,azimuth:Double,s:Double?};struct Selection:Decodable{let point:Point?};let tick:Int;let selection:Selection;let before,after:Expected}
    struct Blocked:Decodable {let tick:Int;let command:PassAssistCommand;let reason:String}
    struct Trace:Decodable {let name:String;let start:CitySessionStart;let initial:Expected;let rows:[Row];let recoveries:[Recover];let blocked:Blocked?}
    let sourceRevision,sourceTree:String;let traces:[Trace]
}
private struct Original:Decodable {
    struct Camera:Decodable {let eye:[Double];let permitted:Bool;let fov:Double}
    struct Row:Decodable {let tick,warp:Int;let time:Double;let phase:String;let dt:Double?;let width,height:Int?;let reset:Bool?;let supported:Bool;let camera:Camera?}
    struct Trace:Decodable {let name:String;let start:CitySessionStart;let rows:[Row]}
    let pin,tree:String;let traces:[Trace]
}
private struct Material:Decodable {
    struct Row:Decodable {let index:Int;let allowed,blocked:Bool;let raw:[[Float]]?;let sky:[Float]?;let clock,tideTime:Double?}
    struct Trace:Decodable {let name:String;let rows:[Row]}
    struct Refusal:Decodable {let label:String;let raw:[[Float]];let x,z:Double}
    let pin,tree,advancedSourceSHA256:String;let traces:[Trace];let rejections:[Refusal]
}
@main private struct AdvancedMaterialChecks {
    struct Stats {var samples=0,allowed=0,west=0,blocked=0,physical=0,warps=0,sameTick=0,resize=0,exact=0,near=0,negative=0;var maxDifference:Float=0}
    @MainActor static func fresh(_ start:CitySessionStart,_ archive:CityTileArchive,_ registry:CityTrafficRegistry)throws->CityVehicleSession {
        let tiles=(start == .trafficOncomingPass || start == .towerGraded) ? [169,170,187,188]:CityTileGrid.scopeIDs
        return try CityVehicleSession(archive:archive,start:start,tiles:tiles,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
            streetPolicy:.qualifiedLocalProps,trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
    }
    @MainActor static func compare(_ s:CitySessionSnapshot,_ e:Physical.Expected)throws {
        try require(s.ticks==e.ticks&&s.pose.time==e.pose.time&&s.recoveryWarp==e.recoveryWarp,"actual original physical tick/time/warp")
        let a=s.pose.body,b=e.pose.body
        try require(abs(a.x-b.x)<2e-8&&abs(a.z-b.z)<2e-8&&abs(a.altitude-b.altitude)<2e-8,"actual original physical body")
    }
    static func compareWords(_ actual:[Float],_ expected:[Float],_ what:String,_ stats:inout Stats)throws {
        try require(actual.count==expected.count,"source word count "+what)
        for (i,pair) in zip(actual,expected).enumerated(){
            let (a,b)=pair,e=abs(a-b)
            if a.bitPattern==b.bitPattern{stats.exact+=1}else{stats.near+=1;stats.maxDifference=max(stats.maxDifference,e)}
            // Preserve exact Float32 upload; only floating source coordinate
            // normalization / near-zero JS versus native trigonometry may
            // differ within at most two ulp or the very small absolute floor.
            try require(a.isFinite&&b.isFinite&&e<=max(2e-6,b.ulp*2),"source material \(what)/\(i): \(a) vs \(b), diff \(e)")
        }
    }
    @MainActor static func main()throws {
        let args=CommandLine.arguments;try require(args.count==8,"physical tape, source tape, material oracle, legacy root, advanced root, terrain context, obstacle pack")
        func url(_ i:Int)->URL{URL(fileURLWithPath:args[i])}
        let canonical=try Data(contentsOf:url(1)),sourceBytes=try Data(contentsOf:url(2)),materialBytes=try Data(contentsOf:url(3)),d=JSONDecoder()
        try require(CityArchiveDigest.hex(canonical)=="02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7","canonical physical tape seal")
        let physical=try d.decode(Physical.self,from:canonical),source=try d.decode(Original.self,from:sourceBytes),expected=try d.decode(Material.self,from:materialBytes)
        try require(source.pin==CityTileGrid.sourceRevision&&source.tree==CityTileGrid.sourceTree&&expected.pin==source.pin&&expected.tree==source.tree&&expected.advancedSourceSHA256==CityArchiveDigest.hex(sourceBytes),"source material/original tape pairing")
        try require(physical.traces.map(\.name)==source.traces.map(\.name)&&source.traces.map(\.name)==expected.traces.map(\.name),"actual physical/source/material trace order")
        let west=try CityTileArchive(data:Data(contentsOf:url(5).appendingPathComponent("terrain-west.json")),scope:.qualifiedWest),traffic=try CityTrafficRegistry(data:Data(contentsOf:url(5).appendingPathComponent("traffic-registry.json")))
        let terrain=try CityTerrainVisualResource.load(contextRoot:url(6),cityAssetsRoot:url(4)),world=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:Data(contentsOf:url(7)))
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),kit=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.signatureKit())
        let store=ZxcAccessoryKitStore("x32-material-host-fixture"),foreignStore=ZxcAccessoryKitStore("foreign-look-host-fixture")
        var stats=Stats()
        func reject(_ reason:CityAdvancedClearMaterialError,_ label:String,_ body:()throws->Void)throws{
            do{try body();throw Fail(label+" accepted")}catch let e as CityAdvancedClearMaterialError{try require(e==reason,label+" wrong refusal \(e)");stats.negative+=1}
        }
        for (trace,(src,mat)) in zip(physical.traces,zip(source.traces,expected.traces)){
            let session=try fresh(trace.start,west,traffic),pose=try CityAdvancedVehiclePoseBinding(session:session,lease:session.lease),camera=CityAdvancedChaseCamera(binding:pose,world:world)
            let look=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:200),foreignLook=try ZxcAppearanceSelectionOwner(store:foreignStore,initial:stock,projectedPixels:200)
            let owner=CityAdvancedClearMaterialOwner(camera:camera,appearance:look),foreignMaterial=CityAdvancedClearMaterialOwner(camera:camera,appearance:look)
            var run=try pose.begin(),index=0,actionIndex=0,lastCamera:CityAdvancedChaseFrame?,lastFrame:CityAdvancedClearMaterialFrame?,previousWarp:Int?,previousSize:[Int]?
            func consume(_ phase:String)throws {
                while index<src.rows.count {
                    let ref=src.rows[index],want=mat.rows[index]
                    if ref.phase != phase || ref.tick != session.snapshot.ticks || ref.warp != session.snapshot.recoveryWarp{break}
                    try require(ref.supported && !want.blocked && want.index==index,"actual source sample identity \(trace.name)/\(index)")
                    let dt=try need(ref.dt,"source dt"),w=try need(ref.width,"source width"),h=try need(ref.height,"source height"),before=session.snapshot,previous=lastCamera,oldFrame=lastFrame,beforeClock=owner.sourceClock
                    let frame=try need(camera.sample(displaySeconds:dt,resetView:lastCamera==nil,width:w,height:h,reach:292+172*0.08,poseRun:run){d,r in try pose.sample(run:run,displaySeconds:d,resetView:r)},"actual accepted advanced camera")
                    try require(frame.view.fov==ref.camera?.fov && frame.terrainInput.eye==[frame.view.eye.x,frame.view.eye.y,frame.view.eye.z],"no arbitrary source camera/FOV replacement")
                    if let previous{
                        if previous.pose.pose.snapshot.ticks==frame.pose.pose.snapshot.ticks{stats.sameTick+=1}
                        try require(try owner.sample(previous)==nil && owner.sourceClock==beforeClock,"stale camera cannot advance material clock")
                        stats.negative+=1
                    }
                    if let oldFrame{try require(try owner.withAccepted(oldFrame){_ in true}==nil,"old accepted camera invalidates material");stats.negative+=1}
                    if let size=previousSize,size != [w,h]{stats.resize+=1};previousSize=[w,h]
                    if let old=previousWarp,old != ref.warp{stats.warps+=1};previousWarp=ref.warp
                    if stats.samples==0 {
                        for lane:CityAdvancedClearLookLane in [.rain,.mist,.otherWeather,.otherQuality,.otherMotion]{try reject(.unsupportedLane,"wrong source weather/quality/motion"){_=try owner.sample(frame,lane:lane)}}
                        try require(owner.sourceClock==beforeClock,"wrong lane consumed interval")
                        let foreign=try need(foreignLook.capture(),"foreign appearance fixture")
                        try require(!owner.acceptsLook(foreign),"foreign exact stock descriptor not authority");stats.negative+=1
                    }
                    if want.allowed {
                        let accepted=try need(owner.sample(frame),"actual admitted clear material")
                        try require(accepted.camera.id==frame.id&&accepted.sourceClock==want.clock&&accepted.sourceTideTime==want.tideTime&&owner.acceptsLook(accepted.look),"same source view/clock/appearance")
                        let expectedRaw=try need(want.raw,"original material words").flatMap{$0},sky=accepted.sky
                        let skyWords=[sky.zenith.x,sky.zenith.y,sky.zenith.z,sky.haze.x,sky.haze.y,sky.haze.z,sky.accent.x,sky.accent.y,sky.accent.z,sky.groundTint.x,sky.groundTint.y,sky.groundTint.z,sky.submerged,sky.abyss,sky.twilight,sky.magic]
                        try compareWords(accepted.rawUniform.flatMap{$0},expectedRaw,"\(trace.name)/\(index)/uniform",&stats)
                        try compareWords(skyWords,try need(want.sky,"original sky words"),"\(trace.name)/\(index)/sky",&stats)
                        try require(try owner.withAccepted(accepted){$0.camera.id==frame.id}==true,"actual current material accepted")
                        try require(try foreignMaterial.withAccepted(accepted){_ in true}==nil,"foreign material owner receipt");stats.negative+=1
                        if stats.samples==0 {
                            try reject(.duplicateSample,"duplicate actual camera sample"){_=try owner.sample(frame)}
                            try require(try owner.withAccepted(accepted){_ in true}==true && owner.sourceClock==want.clock,"duplicate damaged current material")
                            try require(try owner.withAccepted(accepted){_ in
                                do{_=try look.request(kit,store:store);throw Fail("Ashley's nested equip accepted")}
                                catch ZxcAppearanceSelectionOwner.Failure.nestedFrame{}
                                try reject(.nestedRead,"nested material invalidation"){try owner.invalidateFrame()};return true
                            }==true,"joined read locks")
                        }
                        lastFrame=accepted;stats.allowed+=1
                    }else{
                        try reject(.unsupportedRegion,"actual west source outside scoped visual material"){_=try owner.sample(frame)}
                        try require(owner.sourceClock==want.clock,"valid outside-region presentation interval dropped")
                        lastFrame=nil;stats.west+=1
                    }
                    try require(session.snapshot==before,"material/camera read mutated actual physical state")
                    lastCamera=frame;stats.samples+=1;index+=1
                }
            }
            func recoveries()throws {
                while actionIndex<trace.recoveries.count && trace.recoveries[actionIndex].tick==session.snapshot.ticks {
                    try consume("beforeRecover");let action=trace.recoveries[actionIndex];try compare(session.snapshot,action.before)
                    let prior=lastFrame,old=try need(session.recoveryPoint(lease:session.lease),"actual source Recover"),target=try need(action.selection.point,"original Recover point")
                    try require(old.selection.point.x==target.x&&old.selection.point.z==target.z&&old.selection.point.azimuth==target.azimuth&&old.selection.point.s==target.s,"actual Recover selection")
                    let clock=owner.sourceClock,oldLook=try need(look.capture(),"effective look before Recover"),now=try session.recover(old,lease:session.lease);try compare(now,action.after)
                    if let prior{try require(try owner.withAccepted(prior){_ in true}==nil,"same-tick Recover stale material");stats.negative+=1}
                    try camera.invalidateFrame();try pose.invalidate();run=try pose.begin();try owner.invalidateFrame()
                    try require(owner.sourceClock==clock&&owner.acceptsLook(oldLook),"Recover reset material visual clock or equipped look")
                    actionIndex+=1;try consume("afterRecover")
                }
            }
            try compare(session.snapshot,trace.initial);try consume("initial");try recoveries()
            for row in trace.rows {
                let x=session.snapshot.pose.body.x,wanted=x < -105 ? [169,170,187,188]:x > -95 ? CityTileGrid.scopeIDs:session.tileIDs
                if wanted != session.tileIDs{_=try session.admit(wanted,lease:session.lease)}
                try compare(session.step(row.command,lease:session.lease),row.expected);stats.physical+=1
                try consume("step");try consume("repeat");try recoveries()
            }
            if let stop=trace.blocked {
                let before=session.snapshot
                do{_=try session.step(stop.command,lease:session.lease);throw Fail("unsupported original physics admitted")}
                catch CityWallError.unsupportedRounded{try require(stop.reason=="rounded","rounded refusal")}
                catch CityMotionError.unsupportedRidge{try require(stop.reason=="ridge","ridge refusal")}
                catch CityMotionError.unsupportedFlight{try require(stop.reason=="flight","flight refusal")}
                catch CityControlsError.unsupportedLineLock{try require(stop.reason=="lineLock","line-lock refusal")}
                try require(session.snapshot==before,"blocked source state mutated")
                while index<src.rows.count && src.rows[index].phase=="blocked" {try require(!src.rows[index].supported&&mat.rows[index].blocked,"fabricated blocked material");index+=1;stats.blocked+=1}
            }
            try require(index==src.rows.count&&actionIndex==trace.recoveries.count,"complete original advanced trace \(trace.name)")
            try owner.retire();if let frame=lastFrame{try require(try owner.withAccepted(frame){_ in true}==nil,"retired material receipt");stats.negative+=1}
            try camera.retire();try pose.retire();try look.retire();try foreignLook.retire();_=try session.retire(lease:session.lease)
        }
        // Separately use actual independent Ashley owner pending/committed kit
        // generations; source A→B→A cannot reuse an old stock material receipt.
        let session=try fresh(.orbital,west,traffic),pose=try CityAdvancedVehiclePoseBinding(session:session,lease:session.lease),run=try pose.begin(),camera=CityAdvancedChaseCamera(binding:pose,world:world)
        let look=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:200),owner=CityAdvancedClearMaterialOwner(camera:camera,appearance:look)
        func next(_ reset:Bool=false,_ reach:Double=292+172*0.08)throws->CityAdvancedChaseFrame{
            try need(camera.sample(displaySeconds:0,resetView:reset,width:896,height:414,reach:reach,poseRun:run){d,r in try pose.sample(run:run,displaySeconds:d,resetView:r)},"source test camera")
        }
        let a=try next(true),first=try need(owner.sample(a),"initial stock material"),bTicket=try look.request(kit,store:store)
        let prepared=try need(look.prepare(bTicket,projectedPixels:200),"actual Ashley pending kit")
        try require(try owner.withAccepted(first){_ in true}==true,"pending look changed effective stock")
        _=try need(look.commit(prepared),"actual Ashley commit B")
        try require(try owner.withAccepted(first){_ in true}==nil && !owner.acceptsLook(first.look),"committed kit left old stock material current");stats.negative+=1
        let b=try next();try reject(.unsupportedLook,"unqualified effective kit") { _=try owner.sample(b) }
        let aTicket=try look.request(stock,store:store),aPrepared=try need(look.prepare(aTicket,projectedPixels:200),"stock reprepare")
        _=try need(look.commit(aPrepared),"A effective again")
        try require(!owner.acceptsLook(first.look),"same-code A->B->A revived stale look");stats.negative+=1
        let validA=try need(owner.sample(next()),"new current stock material after A->B->A")
        try require(owner.acceptsLook(validA.look)&&validA.look.generation != first.look.generation,"new stock receipt after A->B->A")
        let high=try next(false,410);try reject(.invalidSample,"foreign quality reach camera"){_=try owner.sample(high)}
        // The rejected wrong-reach camera is an actual source cadence gap:
        // even zero dt cannot be silently skipped to revive old authority.
        try reject(.invalidSample,"wrong quality source interval cannot be skipped"){_=try owner.sample(next())}
        try require(owner.acceptsLook(try need(look.capture(),"new stock selection")) && !owner.acceptsLook(first.look),"new exact look generation")
        let late=CityAdvancedClearMaterialOwner(camera:camera,appearance:look)
        try reject(.invalidSample,"late first zero-dt camera cannot reset source clock"){_=try late.sample(next())}
        try require(late.sourceClock==0,"late owner fabricated clock")
        // Separate actual first-camera owner proves skipped accepted view is
        // rejected without mutating its previously admitted material clock.
        let s2=try fresh(.orbital,west,traffic),p2=try CityAdvancedVehiclePoseBinding(session:s2,lease:s2.lease),r2=try p2.begin(),c2=CityAdvancedChaseCamera(binding:p2,world:world)
        let lk2=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:200),m2=CityAdvancedClearMaterialOwner(camera:c2,appearance:lk2)
        func f2(_ reset:Bool=false,_ dt:Double=0)throws->CityAdvancedChaseFrame{try need(c2.sample(displaySeconds:dt,resetView:reset,width:896,height:414,reach:292+172*0.08,poseRun:r2){d,r in try p2.sample(run:r2,displaySeconds:d,resetView:r)},"real no-gap camera")}
        let a2=try f2(true),admitted2=try need(m2.sample(a2),"first real material interval")
        try require(try owner.sample(a2)==nil,"foreign camera owner admitted");stats.negative+=1
        _=try f2(false,0.01);let later=try f2(false,0.02)
        try reject(.invalidSample,"skipped source camera interval"){_=try m2.sample(later)}
        try require(m2.sourceClock==0 && (try m2.withAccepted(admitted2){_ in true})==nil,"gap retired prior material without invented clock")
        // On the separate exact A→B→A lane, requalification requires a fresh
        // actual camera/appearance owner, never replay a skipped receipt.
        let currentLook=try need(look.capture(),"effective A");try require(currentLook.generation != first.look.generation,"actual new A generation")
        // A genuine failed source callback consumed the actual pose sample
        // but never produced a camera interval. Its continuity changes, so
        // even a new first/zero-dt material owner cannot infer elapsed clock.
        let s3=try fresh(.orbital,west,traffic),p3=try CityAdvancedVehiclePoseBinding(session:s3,lease:s3.lease),r3=try p3.begin(),c3=CityAdvancedChaseCamera(binding:p3,world:world)
        let lk3=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:200),initialToken=c3.initialSourceContinuity
        let failedCamera=try c3.sample(displaySeconds:0,resetView:true,width:896,height:414,reach:292+172*0.08,poseRun:r3){d,r in _=try p3.sample(run:r3,displaySeconds:d,resetView:r);return nil}
        try require(failedCamera==nil && c3.currentSourceContinuity != initialToken,"real pose-consumed failed camera continuity")
        let noPrior=CityAdvancedClearMaterialOwner(camera:c3,appearance:lk3)
        let afterFailed=try need(c3.sample(displaySeconds:0,resetView:true,width:896,height:414,reach:292+172*0.08,poseRun:r3){d,r in try p3.sample(run:r3,displaySeconds:d,resetView:r)},"real reset after failed camera")
        try require(afterFailed.presentationIndex==0 && afterFailed.sourceContinuity != initialToken,"failed source interval identity")
        try reject(.invalidSample,"first accepted camera after failed source interval"){_=try noPrior.sample(afterFailed)}

        // Actual source alternate climates/quality have real non-clear
        // uniform changes from original source, not a forged raw frame.
        try require(expected.rejections.map(\.label)==["rain","mist","high"],"missing original climate controls")
        for r in expected.rejections{do{_=try CityStockTerrainUniforms.clearHeliosFourTileChase(r.raw,sourceX:r.x,sourceZ:r.z);throw Fail("original unsupported weather/quality admitted")}
            catch CityStockTerrainError.unsupported{stats.negative+=1}}
        try require(stats.samples==3080&&stats.allowed==2702&&stats.west==378&&stats.blocked==4&&stats.physical==9686&&stats.warps==13&&stats.resize==203&&stats.sameTick==275,"complete original advanced coverage")
        try require(stats.exact+stats.near==2702*80,"complete source Float32 atmosphere/lamp upload")
        print("X32 advanced same-camera material PASS raw ticks=\(stats.physical), source views=\(stats.samples), admitted=\(stats.allowed), west refused=\(stats.west), blocked=\(stats.blocked), Recover=\(stats.warps), resize=\(stats.resize), exact words=\(stats.exact), bounded words=\(stats.near), max abs=\(stats.maxDifference), negatives=\(stats.negative). CPU only, Ashley exact owner host fixture, no Stage/GPU.")
    }
}
