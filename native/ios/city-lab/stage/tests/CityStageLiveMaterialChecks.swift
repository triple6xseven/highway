import Foundation

private struct Source:Decodable {
    struct Settings:Decodable {let quality,visibility:String,adaptive:Bool,factor:Double,reach,horizon,detail,fullMirror,shadowRange,playerShadow:Float}
    struct Row:Decodable {let tick,width,height:Int,dt:Double,reset:Bool,eye,clip:[Double],raw:[[Float]],sky:[Float],clock,tideTime:Double,allowed:Bool}
    struct Trace:Decodable {let name:String,start:CitySessionStart,commands:[PassAssistCommand],rows:[Row]}
    struct Boundary:Decodable {struct Before:Decodable {let x,z,time:Double,submerged:Float};let trace:String,before:Before,command:PassAssistCommand,tick:Int,x,z,time:Double,expected:[Float],allowed:Bool}
    let pin,tree:String,sourceDigests:[String:String],settings:Settings,total,expanded,actualLampRows,legacyDifference,zeroDt,sameTick,gridRefused:Int,maximum,min,gridMax:Double,traces:[Trace],boundary:Boundary
}
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ why:String)throws {if !yes{throw Failure(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T {guard let value else{throw Failure("missing "+why)};return value}
private struct Counts {
    var words=0,exact=0,zero=0,nearZero=0,maximum:Float=0
    mutating func compare(_ got:[Float],_ want:[Float],_ label:String,tolerance:Float)throws {
        try require(got.count==want.count,label+" dimensions")
        for (a,b) in zip(got,want) {
            let d=abs(a-b);words+=1;maximum=max(maximum,d)
            if a.bitPattern==b.bitPattern{exact+=1}
            else if a==0 && b==0{zero+=1}
            else if abs(a)<1e-7 && abs(b)<1e-7{nearZero+=1}
            try require(a.isFinite && d<=tolerance,"\(label) source uniform word \(a) vs \(b), error \(d)")
        }
    }
}
@main enum CityStageLiveMaterialChecks {
    @MainActor static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func run()throws {
        let a=CommandLine.arguments
        try require(a.count==7,"world, placement, Palm catalog, package, terrain, original live source material")
        func bytes(_ p:String)throws->Data {try Data(contentsOf:URL(fileURLWithPath:p))}
        let terrain=URL(fileURLWithPath:a[5]);func t(_ n:String)throws->Data {try Data(contentsOf:terrain.appendingPathComponent(n))}
        let resources=try CityStageAssets(world:bytes(a[1]),placement:bytes(a[2]),palmDescriptor:bytes(a[3]),palmPackageRoot:URL(fileURLWithPath:a[4]),terrainManifest:t("TerrainManifest.json"),terrainVertices:t("TerrainVertices.bin"),terrainIndices:t("TerrainIndices.bin"),terrainVertexShader:t("TerrainVertex.glsl"),terrainFragmentShader:t("TerrainFragment.glsl"))
        let sourceBytes=try bytes(a[6]),archive=try CityTileArchive(data:resources.world)
        try require(try StockTerrainFixture.digest(sourceBytes)=="7047c03a17362ad37bb30ce98aebdccf4a77422bde8f41ad80f6f0a6cacb2c02","exact independently generated original source live material tape")
        let source=try JSONDecoder().decode(Source.self,from:sourceBytes),settings=source.settings
        try require(source.pin==CityTileGrid.sourceRevision && source.tree==CityTileGrid.sourceTree && source.sourceDigests.count==18 && source.total==2712 && source.expanded==125 && source.gridRefused==1528 && source.gridMax>source.maximum && settings.quality=="eco" && settings.visibility=="auto" && !settings.adaptive && settings.factor==0.08 && settings.reach==305.76 && settings.horizon==660.04 && settings.detail==0 && settings.fullMirror==0 && settings.shadowRange==38 && settings.playerShadow==0,"exact source scope/quality and bounded actual original material upper")
        func open(_ start:CitySessionStart = .orbital,wall:CitySessionWallPolicy = .refuseBroadPhase)throws->CityPracticeStage {
            try CityPracticeStage.openForHost(resources,start:start,trig:.node24LinuxX64,wallPolicy:wall,
                streamDigest:{read in var data=Data();try read{data.append($0)};return try StockTerrainFixture.digest(data)},digest:StockTerrainFixture.digest)
        }
        func reject<E:Error&Equatable>(_ expected:E,_ label:String,_ body:()throws->Void)throws {
            do{try body()}catch let actual as E where actual==expected{return};throw Failure("unexpected admission: "+label)
        }
        func capture(_ stage:CityPracticeStage,_ dt:Double,_ reset:Bool,_ w:Int,_ h:Int)throws->CityStageLiveChaseFrame {
            try need(stage.sampleLiveChase(need(stage.frame(reducedMotion:true),"current native stage scenery"),displaySeconds:dt,resetView:reset,width:w,height:h),"actual stage live joined view")
        }
        func stale(_ stage:CityPracticeStage,_ frame:CityStageLiveChaseFrame,_ why:String)throws {
            let time=stage.liveMaterialSourceClock,before=stage.readout;var called=false
            try require(try stage.withAcceptedLiveChaseDraw(frame){_,_ in called=true;return true}==nil && !called && stage.liveMaterialSourceClock==time && stage.readout==before,why)
        }
        var raw=Counts(),palette=Counts(),views=0,steps=0,expanded=0,zeroDt=0,sameTick=0,resizes=0,cuts=0,refusals=0,sceneDraws=0,modelRows=0,boundaries=0
        for trace in source.traces {
            let stage=try open(trace.start),run=try stage.resume(),direct=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:.node24LinuxX64)
            var previous:CityStageLiveChaseFrame?
            for row in trace.rows {
                while stage.readout.snapshot.ticks<row.tick {
                    let i=stage.readout.snapshot.ticks
                    try require(i<trace.commands.count && stage.input(trace.commands[i],run:run),"actual native original raw input")
                    let step=try need(stage.advance(seconds:TickClock.stepSeconds,run:run),"actual 120Hz tick")
                    _=try direct.step(trace.commands[i],lease:direct.lease)
                    try require(step.committed==1 && step.readout.snapshot==direct.snapshot,"one real complete native physical tick, independent solver")
                    if let previous{try stale(stage,previous,"old live frame after committed tick");refusals+=1}
                    steps+=1
                }
                let before=stage.readout,clock=stage.liveMaterialSourceClock ?? 0,frame=try capture(stage,row.dt,row.reset,row.width,row.height),material=frame.material
                if let previous {
                    if previous.readout.snapshot.ticks==row.tick{sameTick+=1}
                    if previous.width != row.width || previous.height != row.height{resizes+=1}
                    try require(previous.viewID != frame.viewID && previous.material.id != material.id,"new genuine camera/pose and material sample")
                    try stale(stage,previous,"same-tick/cut/resized prior live material receipt denied");refusals+=1
                }
                if row.dt==0{zeroDt+=1};if row.reset{cuts+=1}
                try require(row.allowed && frame.width==row.width && frame.height==row.height && frame.readout==before && stage.readout==before && frame.camera.pose.snapshot==direct.snapshot && material.viewID==frame.viewID && material.tick==row.tick,"one genuine current native live view/pose/material")
                try require(material.sourceClock==row.clock && material.sourceClock==clock+row.dt && stage.liveMaterialSourceClock==material.sourceClock && abs(material.sourceTideTime-row.tideTime)<2e-12,"stage accepted live display interval exactly once")
                let got=material.uniform.vectors,sky=material.sky
                try require(got.count==16 && got.count*MemoryLayout<SIMD4<Float>>.stride==CityStockTerrainUniforms.byteCount,"actual validated stock uniform ABI")
                try raw.compare(got.flatMap{[$0.x,$0.y,$0.z,$0.w]},row.raw.flatMap{$0},trace.name+"/\(row.tick) live stage material",tolerance:2e-15)
                let words=[sky.zenith.x,sky.zenith.y,sky.zenith.z,sky.haze.x,sky.haze.y,sky.haze.z,sky.accent.x,sky.accent.y,sky.accent.z,sky.groundTint.x,sky.groundTint.y,sky.groundTint.z,sky.submerged,sky.abyss,sky.twilight,sky.magic]
                try palette.compare(words,row.sky,"original live sky inputs",tolerance:0)
                try require(sky.eye==SIMD3(Float(frame.camera.view.eye.x),Float(frame.camera.view.eye.y),Float(frame.camera.view.eye.z)) && got[0]==SIMD4(sky.eye.x,sky.eye.y,sky.eye.z,0) && got[9]==SIMD4(Float(frame.camera.pose.braking),0,0,0) && got[6].x != 1000 && got[6].y != 1000 && got[7]==SIMD4(0.64,10.6,0,0) && got[10] == .zero && got[11] == .zero && got[13]==SIMD4(settings.reach,settings.horizon,sky.twilight,0),"same actual source eye, brake, lamp and original mobile Eco settings")
                if sky.submerged>0.01 {
                    try reject(CityStockTerrainError.unsupported,"legacy initializer still rejects exact newly explicit row"){_=try CityStockTerrainUniforms(row.raw)};expanded+=1
                }
                for _ in 0..<2 {
                    try require(try stage.withAcceptedLiveChaseDraw(frame){scene,car in
                        try require(scene.chaseViewID==frame.viewID && car.view.chaseViewID==frame.viewID && car.snapshot==direct.snapshot && scene.pose.tick==UInt64(row.tick) && scene.terrain.uniform.vectors==got && scene.palmMaterial.eyeReach==SIMD4(sky.eye.x,sky.eye.y,sky.eye.z,got[13].x) && scene.projection==car.view.projection && car.view.projection==frame.camera.view.metalClip && scene.palms.count==12 && scene.terrain.entries.count==16,"actual terrain/Palm/car consume exact SAME current live material/pose/eye")
                        try require((car.opaque+[car.optical]).map(\.model)==[frame.camera.pose.sprung,frame.camera.pose.frontLeft,frame.camera.pose.frontRight,frame.camera.pose.rearLeft,frame.camera.pose.rearRight,frame.camera.pose.sprung],"actual genuine joint car models")
                        try require(stage.advance(seconds:TickClock.stepSeconds,run:run)==nil && stage.withAcceptedLiveChaseDraw(frame){_,_ in true}==nil,"nested live draw cannot mutate or read owner")
                        return true
                    }==true && stage.liveMaterialSourceClock==material.sourceClock && stage.readout==before,"repeated accepted live draw reads neither sample nor mutate stage")
                    sceneDraws+=1;modelRows+=6
                }
                if views==0 {
                    let scenery=try need(stage.frame(reducedMotion:true),"current live scene")
                    try reject(CityStageError.unsupportedScope,"selected live stage cannot enter raw Chase lane"){_=try stage.sampleChase(scenery,displaySeconds:0,resetView:true,width:row.width,height:row.height)}
                    try reject(CityStageError.unsupportedScope,"selected live stage cannot enter old fixed pose lane"){_=try stage.sampleVehiclePose(scenery,displaySeconds:0,resetView:true)}
                    try reject(CityChaseError.invalidView,"invalid live duration before current receipt"){_=try stage.sampleLiveChase(scenery,displaySeconds:.nan,resetView:false,width:row.width,height:row.height)}
                    try reject(CityChaseError.invalidView,"invalid live extent before current receipt"){_=try stage.sampleLiveChase(scenery,displaySeconds:0,resetView:false,width:1,height:row.height)}
                    try require(try stage.withAcceptedLiveChaseDraw(frame){_,_ in true}==true && stage.liveMaterialSourceClock==material.sourceClock,"early malformed or raw lane refusal preserves actual current live frame")
                    refusals+=4
                }
                views+=1;previous=frame
            }
            if trace.name==source.boundary.trace {
                let witness=source.boundary,old=try need(previous,"actual last live frame before boundary"),dt=TickClock.stepSeconds
                try require(stage.readout.snapshot.ticks==witness.tick-1 && old.material.sky.submerged==witness.before.submerged && abs(stage.readout.snapshot.pose.body.x-witness.before.x)<1e-10 && abs(stage.readout.snapshot.pose.body.z-witness.before.z)<1e-10,"actual last qualified source boundary pose and exact submerged word")
                try require(stage.input(witness.command,run:run),"actual next source raw command")
                let physical=try need(stage.advance(seconds:dt,run:run),"actual next physical tick"),clock=try need(stage.liveMaterialSourceClock,"original live clock before rejected material")
                _=try direct.step(witness.command,lease:direct.lease)
                try require(physical.committed==1 && physical.readout.snapshot==direct.snapshot && physical.readout.snapshot.ticks==401 && abs(direct.snapshot.pose.body.x-witness.x)<1e-10 && abs(direct.snapshot.pose.body.z-witness.z)<1e-10 && abs(direct.snapshot.pose.time-witness.time)<1e-12 && witness.expected[12]>CityStockTerrainUniforms.maximumClearHeliosChaseSubmerged && !witness.allowed,"actual original physical tick 401 above material cap")
                let unqualified=try need(stage.frame(reducedMotion:true),"actual committed unqualified source scene")
                try reject(CityLiveClearMaterialError.unsupportedMaterial,"actual source above-cap material is not clamped or substituted"){_=try stage.sampleLiveChase(unqualified,displaySeconds:dt,resetView:false,width:896,height:414)}
                try require(stage.readout.phase == .paused(.materialUnavailable) && stage.readout.snapshot==physical.readout.snapshot && stage.liveMaterialSourceClock==clock+dt,"actual tick 401 material refusal paused, exact physical snapshot and one consumed display interval")
                try stale(stage,old,"no last-good material fallback after boundary")
                var sampled=0
                try require(stage.advance(seconds:dt,run:run,sampleInput:{sampled+=1;return witness.command})==nil && sampled==0,"retired raw run cannot move beyond current unsupported material")
                try reject(CityStageError.invalidTransition,"unsupported material cannot Resume invisibly"){_=try stage.resume()}
                try reject(CityStageError.unsupportedRecovery,"unsupported material recovery not invented"){try stage.recover()}
                let stopped=try need(stage.frame(reducedMotion:true),"frozen physical receipt only")
                try reject(CityLiveClearMaterialError.unsupportedMaterial,"no retry of same refused material interval"){_=try stage.sampleLiveChase(stopped,displaySeconds:0,resetView:true,width:896,height:414)}
                try reject(CityLiveClearMaterialError.unsupportedMaterial,"no raw fallback while material unavailable"){_=try stage.sampleChase(stopped,displaySeconds:0,resetView:true,width:896,height:414)}
                try require(stage.liveMaterialSourceClock==clock+dt && stage.readout.snapshot==direct.snapshot,"all denied retries preserve actual clock and committed pose")
                try stage.restart();try stale(stage,old,"old source material not accepted after explicit fresh restart")
                let restarted=try capture(stage,0,true,896,414)
                try require(restarted.readout.snapshot.ticks==0 && restarted.material.sourceClock==0 && restarted.material.id != old.material.id && restarted.viewID != old.viewID,"explicit fresh stock scene restarts live ownership, not a physical rollback")
                boundaries+=1;refusals+=7
            }
            try stage.retire();if let previous{try stale(stage,previous,"retired live stage never accepts old receipt");refusals+=1}
            _=try direct.retire(lease:direct.lease)
        }
        try require(views==source.total && expanded==source.expanded && steps==7311 && sameTick==source.sameTick && zeroDt==source.zeroDt && resizes==57 && sceneDraws==views*2 && modelRows==views*12 && boundaries==1 && raw.words==views*64 && raw.exact+raw.zero+raw.nearZero==raw.words && palette.words==views*16 && palette.exact==palette.words,"complete independently generated actual live stage source corpus")
        // Explicit zero-time initial, focus pause/resume, same-tick redraw,
        // foreign same-numeric owner, then restart/retire. Neither physical
        // tick nor repeated GPU-like inspection is a source clock sample.
        let stage=try open(),other=try open(),w=896,h=414
        let bootScene=try need(stage.frame(reducedMotion:true),"actual initial paused stage")
        try reject(CityChaseError.invalidView,"paused positive initial delta"){_=try stage.sampleLiveChase(bootScene,displaySeconds:0.01,resetView:true,width:w,height:h)}
        try reject(CityChaseError.resetRequired,"initial explicit live cut required"){_=try stage.sampleLiveChase(bootScene,displaySeconds:0,resetView:false,width:w,height:h)}
        let initial=try capture(stage,0,true,w,h),foreign=try capture(other,0,true,w,h)
        try stale(stage,foreign,"foreign numeric-equal live owner not accepted");try stale(other,initial,"foreign numeric-equal live material not accepted")
        let run=try stage.resume();try stale(stage,initial,"resume invalidates same-tick initial live receipt")
        let first=try capture(stage,0.015,false,w,h),cut=try capture(stage,0.02,true,w,h)
        try require(first.readout.snapshot==cut.readout.snapshot && cut.material.sourceClock==0.035 && cut.material.sourceTideTime==0,"actual same-tick deliberate cut consumes display once, not physics time")
        try stale(stage,first,"same-tick cut retires material receipt")
        try require(stage.pause(run:run,reason:.focusLost),"real focus pause");try stale(stage,cut,"focus pause retires live material receipt")
        let frozen=try capture(stage,0,false,w,h)
        try require(frozen.material.sourceClock==cut.material.sourceClock && frozen.readout.snapshot==cut.readout.snapshot,"paused zero display redraw retains real live clock")
        let resumed=try stage.resume();try stale(stage,frozen,"resume invalidates paused material")
        let next=try capture(stage,0,false,w,h)
        try require(next.material.sourceClock==cut.material.sourceClock && next.material.id != frozen.material.id,"neutral resume no implicit visual interval")
        // Immutable command identity now also identifies exact live material;
        // same camera/tick/owner with foreign material cannot terminal it.
        let key=CityStageCommandIdentity(id:UUID(),stageID:UUID(),ownerID:UUID(),frameEpoch:UUID(),tick:next.material.tick,viewID:next.viewID,presentationRequested:true,materialID:next.material.id)
        let wrong=CityStageCommandIdentity(id:key.id,stageID:key.stageID,ownerID:key.ownerID,frameEpoch:key.frameEpoch,tick:key.tick,viewID:key.viewID,presentationRequested:true,materialID:foreign.material.id)
        let latch=CityStageTerminalLatch(key)
        try require(!latch.record(.init(identity:wrong,status:.completed)) && latch.record(.init(identity:key,status:.completed)) && latch.terminal?.identity.materialID==next.material.id,"exact live material binds terminal/presentation command identity")
        try require(stage.pause(run:resumed),"explicit pause before restart");try stage.restart();try stale(stage,next,"fresh replay rejects old material owner")
        let fresh=try capture(stage,0,true,w,h)
        try require(fresh.material.sourceClock==0 && fresh.readout.snapshot.ticks==0 && fresh.material.id != next.material.id,"explicit restart new live owner")
        try stage.retire();try stale(stage,fresh,"retired stage denies last live receipt");try other.retire()
        let legacy=try open(),legacyFrame=try need(legacy.sampleChase(need(legacy.frame(reducedMotion:true),"legacy scene"),displaySeconds:0,resetView:true,width:w,height:h),"actual legacy Chase lane")
        try reject(CityStageError.unsupportedScope,"legacy selected owner cannot silently switch live clock"){_=try capture(legacy,0,true,w,h)}
        let original=try need(source.traces.first{$0.name=="orbital-cross-park/landscape"}?.rows.first,"actual initial source material")
        try require(try legacy.withAcceptedChaseDraw(legacyFrame,sourceUniform:original.raw,width:w,height:h){_,_ in true}==true && legacy.liveMaterialSourceClock==nil,"old raw test entry retains its own behavior, no hidden live owner")
        try legacy.retire()
        let tower=try open(wall:.qualifiedTowerFaces)
        try reject(CityChaseError.unsupportedMode,"live material cannot qualify new tower/physical scope"){_=try capture(tower,0,true,w,h)};try tower.retire()
        print("CITY_STAGE_LIVE_MATERIAL_PASS views=\(views) actualNativeSteps=\(steps) expanded=\(expanded) zeroDt=\(zeroDt) sameTick=\(sameTick) resizes=\(resizes) cuts=\(cuts) rawWords=\(raw.words) bitExact=\(raw.exact) signedZero=\(raw.zero) nearZero=\(raw.nearZero) maxRaw=\(raw.maximum) skyWords=\(palette.words) skyBitExact=\(palette.exact) repeatedDraws=\(sceneDraws) actualCarModels=\(modelRows) staleOrUnsupported=\(refusals) actualBoundary=401 noPhysicalRollback=1; Linux source host only, no Apple GPU/app/sky rendering claim")
        print("CITY_STAGE_LIVE_LIFECYCLE_PASS source clock once per actual joined camera interval; old raw/foreign/stale/paused/retired refusal; cut/resize/same-tick, neutral resume and explicit fresh scene; exact command material identity")
    }
}
