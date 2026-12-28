import Foundation

private struct Source:Decodable {
    struct Settings:Decodable {let quality,visibility:String,adaptive:Bool,factor:Double,reach,horizon,detail,fullMirror,shadowRange,playerShadow:Float}
    struct Row:Decodable {let tick,width,height:Int,dt:Double,reset:Bool,eye,clip:[Double],raw:[[Float]],sky:[Float],clock,tideTime:Double,allowed:Bool}
    struct Trace:Decodable {let name:String,start:CitySessionStart,commands:[PassAssistCommand],rows:[Row]}
    struct Boundary:Decodable {struct Before:Decodable {let x,z,time:Double,submerged:Float};let trace:String,before:Before,command:PassAssistCommand,tick:Int,x,z,time:Double,expected:[Float],allowed:Bool}
    struct FourTile:Decodable {
        struct Bound:Decodable {let region:[Double],latticeCount:Int,latticeMax,continuousUpper,cap,reefDepth,causticThreshold:Double}
        struct Rejection:Decodable {let label:String,near:[Double],raw:[[Float]]}
        let bound:Bound,sampledRejected,extendedViews,extendedRejected,oldGridRefused:Int,extendedMax:Double,rejections:[Rejection]
    }
    let pin,tree:String,sourceDigests:[String:String],settings:Settings,total,expanded,actualLampRows,legacyDifference,zeroDt,sameTick,gridRefused:Int,maximum,min,gridMax:Double,traces:[Trace],boundary:Boundary,fourTile:FourTile
}
private struct Physics:Decodable {
    struct Blocked:Decodable {let tick:Int,command:PassAssistCommand,reason:String,site:Int?}
    struct Trace:Decodable {let name:String,start:CitySessionStart,blocked:Blocked?}
    let sourceRevision,sourceTree:String,traces:[Trace]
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
@main enum CityStageFourTileMaterialChecks {
    @MainActor static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func run()throws {
        let a=CommandLine.arguments
        try require(a.count==8,"world, placement, Palm catalog, package, terrain, extended original material, original source physical rejection tape")
        func bytes(_ p:String)throws->Data {try Data(contentsOf:URL(fileURLWithPath:p))}
        let terrain=URL(fileURLWithPath:a[5]);func t(_ n:String)throws->Data {try Data(contentsOf:terrain.appendingPathComponent(n))}
        let resources=try CityStageAssets(world:bytes(a[1]),placement:bytes(a[2]),palmDescriptor:bytes(a[3]),palmPackageRoot:URL(fileURLWithPath:a[4]),terrainManifest:t("TerrainManifest.json"),terrainVertices:t("TerrainVertices.bin"),terrainIndices:t("TerrainIndices.bin"),terrainVertexShader:t("TerrainVertex.glsl"),terrainFragmentShader:t("TerrainFragment.glsl"))
        let sourceBytes=try bytes(a[6]),physicalBytes=try bytes(a[7]),archive=try CityTileArchive(data:resources.world)
        try require(try StockTerrainFixture.digest(sourceBytes)=="b0062f1443f6eec46116e150405ae6ea66ee69177a7bcb777a096be224e59096","exact independently generated original four-tile material tape")
        let source=try JSONDecoder().decode(Source.self,from:sourceBytes),physical=try JSONDecoder().decode(Physics.self,from:physicalBytes),settings=source.settings,proof=source.fourTile
        try require(source.pin==CityTileGrid.sourceRevision && source.tree==CityTileGrid.sourceTree && physical.sourceRevision==source.pin && physical.sourceTree==source.tree && source.total==4737 && source.expanded==1115 && source.gridRefused==0 && proof.sampledRejected==723 && proof.extendedViews==2025 && proof.oldGridRefused==1528 && proof.bound.region==[-120,120,0,240] && proof.bound.latticeCount==6400 && proof.bound.continuousUpper<proof.bound.cap && proof.bound.cap<proof.bound.causticThreshold && proof.bound.reefDepth==0 && source.boundary.allowed && settings.quality=="eco" && !settings.adaptive,"actual independent material scope and conservative source envelope")
        func open(_ start:CitySessionStart = .orbital,wall:CitySessionWallPolicy = .refuseBroadPhase)throws->CityPracticeStage {
            try CityPracticeStage.openForHost(resources,start:start,trig:.node24LinuxX64,wallPolicy:wall,liveMaterialQualification:.canonicalFourTileChase,
                streamDigest:{read in var data=Data();try read{data.append($0)};return try StockTerrainFixture.digest(data)},digest:StockTerrainFixture.digest)
        }
        func oldDefault(_ start:CitySessionStart)throws->CityPracticeStage {
            // Deliberately omit the qualification. The new broad scope must
            // never be an implicit default for existing stage callers.
            try CityPracticeStage.openForHost(resources,start:start,trig:.node24LinuxX64,
                streamDigest:{read in var data=Data();try read{data.append($0)};return try StockTerrainFixture.digest(data)},digest:StockTerrainFixture.digest)
        }
        func reject<E:Error&Equatable>(_ expected:E,_ label:String,_ body:()throws->Void)throws {
            do{try body()}catch let actual as E where actual==expected{return};throw Failure("unexpected admission: "+label)
        }
        func capture(_ stage:CityPracticeStage,_ dt:Double,_ reset:Bool,_ w:Int,_ h:Int)throws->CityStageLiveChaseFrame {
            try need(stage.sampleLiveChase(need(stage.frame(reducedMotion:true),"current native source stage"),displaySeconds:dt,resetView:reset,width:w,height:h),"actual stage live joined view")
        }
        func stale(_ stage:CityPracticeStage,_ frame:CityStageLiveChaseFrame,_ why:String)throws {
            let time=stage.liveMaterialSourceClock,before=stage.readout;var called=false
            try require(try stage.withAcceptedLiveChaseDraw(frame){_,_ in called=true;return true}==nil && !called && stage.liveMaterialSourceClock==time && stage.readout==before,why)
        }
        let boot=try open(),bootScene=try need(boot.frame(reducedMotion:true),"explicit canonical initial scene")
        try require(boot.liveMaterialQualification == .canonicalFourTileChase && boot.liveMaterialSourceClock==nil,"explicit canonical stage configured, no early sampling")
        try reject(CityStageError.unsupportedScope,"explicit canonical stage cannot enter raw Chase before first live view"){_=try boot.sampleChase(bootScene,displaySeconds:0,resetView:true,width:896,height:414)}
        try reject(CityStageError.unsupportedScope,"explicit canonical stage cannot enter old fixed before first live view"){_=try boot.sampleVehiclePose(bootScene,displaySeconds:0,resetView:true)}
        try require(boot.liveMaterialSourceClock==nil,"no raw/legacy fallback or created live clock")
        let initial:CityStageLiveChaseFrame
        do{initial=try capture(boot,0,true,896,414)}catch{throw Failure("configured canonical owner initial genuine receipt: \(error)")}
        try boot.restart();try stale(boot,initial,"old canonical token after explicit restart")
        let fresh=try capture(boot,0,true,896,414)
        try require(fresh.material.qualification == .canonicalFourTileChase && fresh.material.sourceClock==0 && fresh.material.id != initial.material.id,"fresh restart retains explicit qualified scope, never implicit default")
        try boot.retire()
        var raw=Counts(),palette=Counts(),views=0,steps=0,expanded=0,previouslyRefused=0,extended=0,zeroDt=0,sameTick=0,resizes=0,cuts=0,refusals=0,sceneDraws=0,modelRows=0,boundaries=0,sourcePhysicalRefusals=0
        for trace in source.traces {
            let stage=try open(trace.start),run=try stage.resume(),direct=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:.node24LinuxX64)
            let traceName=trace.name.components(separatedBy:"/")[0]
            let blocked=physical.traces.first{$0.name==traceName}?.blocked
            var previous:CityStageLiveChaseFrame?
            for row in trace.rows {
                while stage.readout.snapshot.ticks<row.tick {
                    let i=stage.readout.snapshot.ticks
                    try require(i<trace.commands.count && stage.input(trace.commands[i],run:run),"actual canonical raw source input")
                    let step=try need(stage.advance(seconds:TickClock.stepSeconds,run:run),"actual 120Hz tick")
                    _=try direct.step(trace.commands[i],lease:direct.lease)
                    try require(step.committed==1 && step.readout.snapshot==direct.snapshot,"one real complete native physical tick, independent source feedback solver")
                    if let previous{try stale(stage,previous,"old canonical live frame after committed tick");refusals+=1}
                    steps+=1
                }
                let before=stage.readout,clock=stage.liveMaterialSourceClock ?? 0,frame=try capture(stage,row.dt,row.reset,row.width,row.height),material=frame.material
                if let previous {
                    if previous.readout.snapshot.ticks==row.tick{sameTick+=1}
                    if previous.width != row.width || previous.height != row.height{resizes+=1}
                    try stale(stage,previous,"stale same-tick/resized canonical source material");refusals+=1
                }
                if row.dt==0{zeroDt+=1};if row.reset{cuts+=1};if traceName=="east-seam-four-tile"{extended+=1}
                try require(row.allowed && stage.liveMaterialQualification == .canonicalFourTileChase && material.qualification == .canonicalFourTileChase && material.viewID==frame.viewID && material.tick==row.tick && frame.readout==before && stage.readout==before && frame.camera.pose.snapshot==direct.snapshot,"exact selected canonical material owner, current stage/shared native pose and view")
                try require(material.sourceClock==row.clock && material.sourceClock==clock+row.dt && stage.liveMaterialSourceClock==material.sourceClock && abs(material.sourceTideTime-row.tideTime)<2e-12,"one accepted source display interval in explicit canonical stage")
                let got=material.uniform.vectors,sky=material.sky
                try require(got.count==16 && got.count*MemoryLayout<SIMD4<Float>>.stride==CityStockTerrainUniforms.byteCount,"actual canonical stock uniform ABI")
                try raw.compare(got.flatMap{[$0.x,$0.y,$0.z,$0.w]},row.raw.flatMap{$0},trace.name+"/\(row.tick) actual canonical material",tolerance:2e-15)
                let words=[sky.zenith.x,sky.zenith.y,sky.zenith.z,sky.haze.x,sky.haze.y,sky.haze.z,sky.accent.x,sky.accent.y,sky.accent.z,sky.groundTint.x,sky.groundTint.y,sky.groundTint.z,sky.submerged,sky.abyss,sky.twilight,sky.magic]
                try palette.compare(words,row.sky,"original canonical sky inputs",tolerance:0)
                try require(sky.abyss==0 && sky.submerged<=CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged && got[0]==SIMD4(sky.eye.x,sky.eye.y,sky.eye.z,0) && got[9]==SIMD4(Float(frame.camera.pose.braking),0,0,0) && got[6].x != 1000 && got[7]==SIMD4(0.64,10.6,0,0) && got[10] == .zero && got[11] == .zero && got[13]==SIMD4(settings.reach,settings.horizon,sky.twilight,0),"same actual clear canonical source, current braking and original lamp")
                if sky.submerged>0.01{try reject(CityStockTerrainError.unsupported,"old raw .01 ABI not widened"){_=try CityStockTerrainUniforms(row.raw)};expanded+=1}
                if sky.submerged>CityStockTerrainUniforms.maximumClearHeliosChaseSubmerged {
                    try reject(CityStockTerrainError.unsupported,"historical sampled cap remains explicit and refuses actual same source row"){_=try CityStockTerrainUniforms.clearHeliosChase(row.raw)};previouslyRefused+=1
                }
                for _ in 0..<2 {
                    try require(try stage.withAcceptedLiveChaseDraw(frame){scene,car in
                        try require(scene.chaseViewID==frame.viewID && car.view.chaseViewID==frame.viewID && car.snapshot==direct.snapshot && scene.pose.tick==UInt64(row.tick) && scene.terrain.uniform.vectors==got && scene.palmMaterial.eyeReach==SIMD4(sky.eye.x,sky.eye.y,sky.eye.z,got[13].x) && scene.projection==car.view.projection && car.view.projection==frame.camera.view.metalClip && scene.palms.count==12 && scene.terrain.entries.count==16,"actual joined terrain/Palm/car consumes authenticated canonical uniform, never reparses old cap")
                        try require((car.opaque+[car.optical]).map(\.model)==[frame.camera.pose.sprung,frame.camera.pose.frontLeft,frame.camera.pose.frontRight,frame.camera.pose.rearLeft,frame.camera.pose.rearRight,frame.camera.pose.sprung],"actual same native part models")
                        return true
                    }==true && stage.liveMaterialSourceClock==material.sourceClock && stage.readout==before,"canonical material draw admission never resamples or steps")
                    sceneDraws+=1;modelRows+=6
                }
                views+=1;previous=frame
            }
            if trace.name==source.boundary.trace {
                let witness=source.boundary,old=try need(previous,"actual tick400 view"),dt=TickClock.stepSeconds,clock=try need(stage.liveMaterialSourceClock,"actual previous live clock")
                try require(stage.input(witness.command,run:run),"actual next source command")
                let step=try need(stage.advance(seconds:dt,run:run),"actual formerly refused physical tick")
                _=try direct.step(witness.command,lease:direct.lease)
                try require(step.committed==1 && step.readout.snapshot==direct.snapshot && direct.snapshot.ticks==401 && abs(direct.snapshot.pose.body.x-witness.x)<1e-10 && abs(direct.snapshot.pose.body.z-witness.z)<1e-10,"actual original physical tick 401 in canonical region")
                let accepted=try capture(stage,dt,false,896,414),drawAccepted:Bool?
                do{drawAccepted=try stage.withAcceptedLiveChaseDraw(accepted){scene,_ in scene.terrain.uniform.vectors==accepted.material.uniform.vectors}}catch{throw Failure("canonical exact current material must not be reparsed through historical cap: \(error)")}
                try require(accepted.material.qualification == .canonicalFourTileChase && accepted.material.sky.submerged==witness.expected[12] && accepted.material.uniform.vectors[12].z==witness.expected[12] && accepted.material.sourceClock==clock+dt && stage.readout.phase == .running && stage.readout.snapshot==direct.snapshot && drawAccepted==true,"explicit canonical stage admits exact actual tick401 material and physical pose, no clamp or pause")
                try stale(stage,old,"old tick400 receipt after real canonical continuation");boundaries+=1
                // Independently drive the default *same* original raw route
                // and exact same stage/owner code. No broadened default.
                let legacy=try oldDefault(trace.start),legacyRun=try legacy.resume()
                try require(legacy.liveMaterialQualification == .sampledChase,"default stage remains historical sampled qualification")
                var last:CityStageLiveChaseFrame?
                for row in trace.rows {
                    while legacy.readout.snapshot.ticks<row.tick {let i=legacy.readout.snapshot.ticks;try require(legacy.input(trace.commands[i],run:legacyRun),"old actual source input");try require(try need(legacy.advance(seconds:dt,run:legacyRun),"old raw tick").committed==1,"old native tick")}
                    last=try capture(legacy,row.dt,row.reset,row.width,row.height)
                }
                let oldLast=try need(last,"old actual last historical material")
                try require(oldLast.material.qualification == .sampledChase && oldLast.readout.snapshot==old.readout.snapshot,"historical exact same tick400 scene")
                try require(legacy.input(witness.command,run:legacyRun),"old same source tick401 raw input")
                let oldStep=try need(legacy.advance(seconds:dt,run:legacyRun),"old same source tick401 physical result")
                try require(oldStep.readout.snapshot==direct.snapshot,"default real physical solver not changed by configured material")
                try reject(CityLiveClearMaterialError.unsupportedMaterial,"default sampled stage still refuses exact same tick401"){_=try capture(legacy,dt,false,896,414)}
                try require(legacy.readout.phase == .paused(.materialUnavailable) && legacy.readout.snapshot==direct.snapshot,"old source material stops without physical rollback; no implicit canonical fallback")
                try stale(legacy,oldLast,"old historical last material retired after default refusal");try stale(stage,oldLast,"same numeric physical pose foreign qualification not accepted by canonical owner")
                try reject(CityStageError.invalidTransition,"old default cannot resume across withheld material"){_=try legacy.resume()};try legacy.retire()
            }
            if trace.name.hasSuffix("/landscape"),let blocked {
                let old=try need(previous,"actual last source pose before contact refusal"),frozen=stage.readout.snapshot,clock=stage.liveMaterialSourceClock
                try require(frozen.ticks==blocked.tick-1 && stage.input(blocked.command,run:run),"actual first unsupported source physical query")
                let result=try need(stage.advance(seconds:TickClock.stepSeconds,run:run),"actual refused source physical step")
                let expected:CityStageRefusal
                switch blocked.reason {case "street":expected = .street(try need(blocked.site,"original street site"));case "wall":expected = .wall;case "ridge":expected = .ridge;case "flight":expected = .flight;case "lineLock":expected = .lineLock;default:throw Failure("unexpected source refusal kind")}
                try require(result.committed==0 && result.readout.phase == .refused(expected) && result.readout.snapshot==frozen && stage.liveMaterialSourceClock==clock,"explicit broad material never widens actual source physical boundary")
                try stale(stage,old,"no last-good material after actual unsupported contact")
                try reject(CityChaseError.unsupportedMode,"actual source physical boundary cannot present canonical material"){_=try capture(stage,0,true,896,414)}
                try reject(CityStageError.invalidTransition,"actual source boundary cannot resume invisibly"){_=try stage.resume()}
                try require(stage.readout.snapshot==frozen && stage.liveMaterialSourceClock==clock,"unsupported physical query did not consume display or change actual pose")
                sourcePhysicalRefusals+=1
            }
            try stage.retire();if let previous{try stale(stage,previous,"retired canonical material denied");refusals+=1};_=try direct.retire(lease:direct.lease)
        }
        // Genuine independent original source out-of-scope material samples
        // are tested only through the ABI constructor; the stage cannot be
        // handed any of them (no raw live material ingress).
        for r in proof.rejections {
            try require(r.near.count==2,"actual original source coordinate")
            try reject(CityStockTerrainError.unsupported,"actual unsupported source \(r.label)"){_=try CityStockTerrainUniforms.clearHeliosFourTileChase(r.raw,sourceX:r.near[0],sourceZ:r.near[1])}
        }
        try reject(CityStageError.unsupportedScope,"canonical presentation does not admit host-only tower policy"){_=try open(wall:.qualifiedTowerFaces)}
        try require(views==4737 && steps==12861 && expanded==1115 && previouslyRefused==723 && extended==2025 && sameTick==source.sameTick && zeroDt==source.zeroDt && sceneDraws==views*2 && modelRows==views*12 && boundaries==1 && sourcePhysicalRefusals==5 && raw.words==views*64 && raw.exact+raw.zero+raw.nearZero==raw.words && palette.words==views*16 && palette.exact==palette.words,"complete actual source canonical stage, unchanged physical refusals and explicit historical default")
        print("CITY_STAGE_FOUR_TILE_LIVE_PASS views=\(views) actualNativeSteps=\(steps) continuationViews=\(extended) previouslySampledRefused=\(previouslyRefused) legacyRefused=\(expanded) zeroDt=\(zeroDt) sameTick=\(sameTick) resizes=\(resizes) cuts=\(cuts) rawWords=\(raw.words) bitExact=\(raw.exact) nearZero=\(raw.nearZero) maxRaw=\(raw.maximum) skyWords=\(palette.words) skyBitExact=\(palette.exact) repeatedDraws=\(sceneDraws) actualCarModels=\(modelRows) staleOrUnsupported=\(refusals) actual401Accepted=1 default401StillRefused=1 actualPhysicalRefusals=\(sourcePhysicalRefusals) actualOutOfScopeMaterials=\(proof.rejections.count); Linux source host only, no Apple GPU/app/sky claim")
    }
}
