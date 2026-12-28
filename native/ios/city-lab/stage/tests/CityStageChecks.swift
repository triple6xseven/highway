import Foundation
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func check(_ ok:Bool,_ why:String)throws{if !ok{throw Failure(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T{guard let value else{throw Failure("missing "+why)};return value}
private func refuse(_ label:String,_ body:()throws->Void)throws {
    do{try body()}catch{return};throw Failure("unexpected admission "+label)
}
private struct Floor:Decodable {
    let kind:String,id:Int?,y,gx,gz:Double
    var support:CityFloorSupport {
        let k:CitySupportKind
        switch kind {
        case "terrain":k = .terrain
        case "pool":k = .pool(id!)
        case "solid":k = .solid(id!)
        case "mouthRail":k = .mouthRail(id!)
        default:preconditionFailure("source floor identity")
        }
        return .init(y:y,gx:gx,gz:gz,kind:k)
    }
}
private struct Expected:Decodable {
    let ticks:Int,pose:CityMotionPose,ground:Floor,wallHistory:CityWallHistory
}
private struct WallCenter:Decodable {let x,z,altitude:Double}
private struct Row:Decodable {
    let command:PassAssistCommand,expected:Expected
    let wallIDs:[Int]?,resampled:Floor?,different:Bool?,preWall:WallCenter?
}
private struct Blocked:Decodable {let tick:Int,command:PassAssistCommand,reason:String,site:Int?,wallIDs:[Int]?}
private struct Trace:Decodable {let name:String,start:CitySessionStart,initial:Expected,rows:[Row],blocked:Blocked?}
private struct Oracle:Decodable {let sourceRevision,sourceTree:String,traces:[Trace]}
@main struct CityStageChecks {
    @MainActor static func main()throws {
        let a=CommandLine.arguments
        try check(a.count==10,"world, placement, descriptor, actual package, terrain, original source trace, stock, texture folder, tower source trace")
        func bytes(_ url:URL)throws->Data {try Data(contentsOf:url)}
        let terrain=URL(fileURLWithPath:a[5])
        func t(_ name:String)throws->Data {try bytes(terrain.appendingPathComponent(name))}
        let resource=try CityStageAssets(world:bytes(URL(fileURLWithPath:a[1])),placement:bytes(URL(fileURLWithPath:a[2])),
            palmDescriptor:bytes(URL(fileURLWithPath:a[3])),palmPackageRoot:URL(fileURLWithPath:a[4]),
            terrainManifest:t("TerrainManifest.json"),terrainVertices:t("TerrainVertices.bin"),terrainIndices:t("TerrainIndices.bin"),
            terrainVertexShader:t("TerrainVertex.glsl"),terrainFragmentShader:t("TerrainFragment.glsl"))
        let archive=try CityTileArchive(data:resource.world)
        let oracle=try JSONDecoder().decode(Oracle.self,from:bytes(URL(fileURLWithPath:a[6])))
        let stock=try JSONDecoder().decode(StockTerrainFixture.self,from:bytes(URL(fileURLWithPath:a[7])))
        let towerOracle=try JSONDecoder().decode(Oracle.self,from:bytes(URL(fileURLWithPath:a[9])))
        try check(oracle.sourceRevision==CityTileGrid.sourceRevision && oracle.sourceTree==CityTileGrid.sourceTree && oracle.traces.count==13,"original x13 source tape pin")
        try check(towerOracle.sourceRevision==CityTileGrid.sourceRevision && towerOracle.sourceTree==CityTileGrid.sourceTree &&
                  towerOracle.traces.count==15,"original x15 tower source tape pin")
        let dry=try CityStockTerrainUniforms(need(stock.frames.first{$0.name=="dry"},"original dry").uniform)
        let wet=try CityStockTerrainUniforms(need(stock.frames.first{$0.name=="wet"},"original wet").uniform)
        func open(_ start:CitySessionStart = .orbital,_ res:CityStageAssets=resource,scope:CityVehicleSupportScope = .stockZxcSportClear,
                  wallPolicy:CitySessionWallPolicy = .refuseBroadPhase,trig:PassReferenceTrig = .node24LinuxX64)throws->CityPracticeStage {
            try CityPracticeStage.openForHost(res,start:start,scope:scope,trig:trig,wallPolicy:wallPolicy,
                streamDigest:{read in var data=Data();try read{data.append($0)};return try StockTerrainFixture.digest(data)},digest:StockTerrainFixture.digest)
        }
        let neutral=PassAssistCommand(steer:0,throttle:0,brake:0,handbrake:0,nitro:false)
        let gas=PassAssistCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:false)
        let dt=TickClock.stepSeconds
        var comparisons=0,frames=0
        func sourceCompare(_ result:CitySessionSnapshot,_ expected:Expected,_ label:String)throws {
            let p=result.pose,q=expected.pose,b=p.body,c=q.body
            try check(result.ticks==expected.ticks && p.time==q.time && p.gear==q.gear && p.reverse==q.reverse &&
                      b.airborne==c.airborne && b.roadPulse==c.roadPulse && p.recovering==q.recovering,label+" source tick/clock/discrete")
            try check(result.ground==expected.ground.support && result.wallHistory==expected.wallHistory,label+" actual selected source floor and wall history")
            let got=[b.x,b.z,b.altitude,b.mx,b.mz,b.v,b.vx,b.azimuth,b.loose,b.kerbLift,b.heaveRate,b.deflection,b.strut,b.strutRate,b.pitchRate,b.rollRate,b.roadKick,b.roadSide,
                     p.s,p.heading,p.yaw,p.slip,p.grade,p.bank,p.airPitch,p.landAt,p.rearWheel,p.frontWheel,p.longitudinal,p.lateral,p.yawRate,p.backTimer,p.tumbleRoll,p.tumblePitch,p.bankRate,p.endRate]
            let want=[c.x,c.z,c.altitude,c.mx,c.mz,c.v,c.vx,c.azimuth,c.loose,c.kerbLift,c.heaveRate,c.deflection,c.strut,c.strutRate,c.pitchRate,c.rollRate,c.roadKick,c.roadSide,
                      q.s,q.heading,q.yaw,q.slip,q.grade,q.bank,q.airPitch,q.landAt,q.rearWheel,q.frontWheel,q.longitudinal,q.lateral,q.yawRate,q.backTimer,q.tumbleRoll,q.tumblePitch,q.bankRate,q.endRate]
            for (g,w) in zip(got,want) {try check(g.isFinite && w.isFinite && abs(g-w)<=max(2e-12,abs(w)*2e-13),label+" source pose error");comparisons+=1}
        }
        func rendered(_ stage:CityPracticeStage,_ frame:CityStageFrame,show:Bool=true)throws {
            let before=stage.readout
            let p=before.snapshot.pose,b=p.body
            try check(frame.readout==stage.readout && frame.pose==CityFramePose(tick:UInt64(stage.readout.snapshot.ticks),
                x:b.x,y:b.altitude,z:b.z,heading:b.azimuth),"actual frame must use committed body pose")
            try check(frame.tileIDs==CityTileGrid.scopeIDs && frame.physicalPalmIDs.count==12,"real four-tile owned geometry")
            let accepted=try stage.withAcceptedComposite(frame,sourceUniform:dry,width:512,height:512){f,palm,ground in
                try check(f.pose==frame.pose && f.physicalPalmIDs==frame.physicalPalmIDs && f.palms.count==(show ? 12:0),"real accepted native pose/visibility/physical identities")
                try check(f.resource.palm.payloadSHA256==[NativePalmPack.packSHA] &&
                          f.resource.terrain.sourceRevision==CityTileGrid.sourceRevision && f.terrain.entries.count==16 &&
                          f.meshPayloadBytes==145696 && ground.residentMeshPayloadBytes==68508,"actual original native composite resources")
                try palm.withPayload{v,i in try check(v.count+i.count==77188,"real Palm geometry payload")}
                return true
            }
            try check(accepted==true && stage.readout==before,"current stage/replay accepted without visual feedback")
            frames+=1
        }
        func noFrame(_ stage:CityPracticeStage,_ frame:CityStageFrame,_ label:String)throws {
            var called=false
            let got:Bool?
            do{got=try stage.withAcceptedComposite(frame,sourceUniform:wet,width:1,height:1){_,_,_ in called=true;return true}}
            catch{throw Failure(label+": stale frame inspected materials or replay")}
            try check(got==nil && !called,label)
        }
        func reason(_ b:Blocked)->CityStageRefusal {
            switch b.reason {
            case "street":return .street(b.site!)
            case "wall":return .wall
            case "ridge":return .ridge
            case "flight":return .flight
            case "lineLock":return .lineLock
            case "rounded":return .wallRounded(b.wallIDs!.first!)
            case "multiple":return .wallMultiple(b.wallIDs![0],b.wallIDs![1])
            case "tip":return .wallTip(b.wallIDs!.first!)
            case "collider":return .wallCollider(b.wallIDs!.first!)
            default:preconditionFailure("source boundary")
            }
        }
        // Every trace independently advances genuine native x13. The full
        // x13 entry point already compares all fields to original JS. Here
        // stage actual state must also equal independently stepped owner,
        // with original pose/time read only after the stage commit.
        var ticks=0,refusals=0,tickMicros=[Double]()
        for trace in oracle.traces {
            let stage=try open(trace.start),direct=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:.node24LinuxX64)
            try sourceCompare(stage.readout.snapshot,trace.initial,trace.name+"/initial")
            try check(stage.readout.snapshot==direct.snapshot && stage.readout.phase == .paused(.initial) && !stage.readout.towerContactEnabled,
                      "fresh stage actual initial retains no-wall default")
            try check(stage.readout.physicsHeightBytes==26896 && stage.readout.visualHeightBytes==26896,"fixed separate height owner payloads")
            try rendered(stage,need(stage.frame(),"initial plan"))
            let run=try stage.resume()
            for (i,row) in trace.rows.enumerated() {
                try check(stage.input(row.command,run:run),"genuine raw source input")
                let started=DispatchTime.now().uptimeNanoseconds
                let receipt=try need(stage.advance(seconds:dt,run:run),"source tick receipt")
                tickMicros.append(Double(DispatchTime.now().uptimeNanoseconds-started)/1000)
                let independent=try direct.step(row.command,lease:direct.lease)
                try check(receipt.due==1 && receipt.committed==1 && receipt.discarded==0 && receipt.readout.snapshot==independent &&
                          receipt.readout.phase == .running,"stage actual independent full state at "+trace.name+"/\(i+1)")
                try sourceCompare(receipt.readout.snapshot,row.expected,trace.name+"/\(i+1)")
                if i==0 || i==trace.rows.count-1 || i%120==119 {try rendered(stage,need(stage.frame(),"committed plan"))}
                ticks+=1
            }
            if let stop=trace.blocked {
                let prior=stage.readout.snapshot
                try check(prior.ticks+1==stop.tick && stage.input(stop.command,run:run),"source exact refused tick")
                let r=try need(stage.advance(seconds:dt,run:run),"actual blocked receipt")
                try check(r.committed==0 && r.discarded==1 && r.readout.snapshot==prior && r.readout.phase == .refused(reason(stop)),
                          "source refusal preserves last fully committed state")
                try check(!stage.input(neutral,run:run) && stage.advance(seconds:dt,run:run)==nil,"refused owner cannot resume via old token")
                try refuse("unsupported resume"){_=try stage.resume()}
                try refuse("invented recovery"){try stage.recover()}
                let last=try need(stage.frame(),"frozen last-good evidence")
                try rendered(stage,last);try stage.restart()
                try check(stage.readout.snapshot.ticks==0 && stage.readout.snapshot.pose.body.x==archive.spawn.x &&
                          stage.readout.snapshot.pose.body.z==archive.spawn.z && stage.readout.phase == .paused(.initial),"explicit restart uses genuine stock spawn, not refused pose")
                try noFrame(stage,last,"old refusal frame not accepted after restart")
                refusals+=1
            }
            let old=try need(stage.frame(),"pre-retire frame")
            try stage.retire()
            try check(stage.readout.phase == .retired && stage.readout.physicsHeightBytes==0 && stage.readout.visualHeightBytes==0 && stage.frame()==nil,"retire releases both windows")
            try noFrame(stage,old,"retired frame must never draw")
        }
        try check(ticks==2437 && refusals==5,"actual x13 source witness coverage")
        let oldComparisons=comparisons,oldFrames=frames

        // Qualified tower response runs only with an explicitly named host
        // policy. Same source owner, same native clock/history and no visual
        // feedback even across the original corrected selected-floor edge.
        do{_=try open(wallPolicy:.qualifiedTowerFaces,trig:.platform);throw Failure("unqualified platform tower stage admitted")}
        catch CityStageError.unsupportedScope{}
        var towerTicks=0,towerRefused=0,projections=0,wallCurbFrames=0,selectedDifferences=0,impacts=0,decays=0
        var actualWalls=Set<Int>(),towerMicros=[Double]()
        for trace in towerOracle.traces {
            let stage=try open(trace.start,wallPolicy:.qualifiedTowerFaces)
            let direct=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces)
            try sourceCompare(stage.readout.snapshot,trace.initial,trace.name+"/initial")
            try check(stage.readout.towerContactEnabled && stage.readout.snapshot==direct.snapshot && stage.readout.phase == .paused(.initial),
                      "explicit tower stage actual initial")
            let run=try stage.resume()
            for row in trace.rows {
                let old=stage.readout
                try check(stage.input(row.command,run:run),"genuine raw tower source input")
                let started=DispatchTime.now().uptimeNanoseconds
                let r=try need(stage.advance(seconds:dt,run:run),"tower source tick receipt")
                towerMicros.append(Double(DispatchTime.now().uptimeNanoseconds-started)/1000)
                let independent=try direct.step(row.command,lease:direct.lease),next=r.readout.snapshot
                try check(r.due==1 && r.committed==1 && r.discarded==0 && r.readout.towerContactEnabled &&
                          next==independent && r.readout.phase == .running,
                          "tower stage actual full state "+trace.name+"/\(row.expected.ticks)")
                try sourceCompare(next,row.expected,trace.name+"/\(row.expected.ticks)")
                try check(next.patch.selectedGround==next.ground && row.wallIDs==(next.wallStrike.map{[$0.serial]} ?? []),
                          "actual selected owner floor and source wall identity")
                var hasWallCurb=false
                if let hit=next.wallStrike {
                    projections+=1;actualWalls.insert(hit.serial)
                    if next.pose.body.kerbLift>0{wallCurbFrames+=1;hasWallCurb=true}
                }
                if next.wallHistory.gameHits>old.snapshot.wallHistory.gameHits {
                    impacts+=1;try check(next.wallStrike?.countedHit==true,"actual counted wall impact receipt")
                }
                if next.wallHistory.impact<old.snapshot.wallHistory.impact {decays+=1}
                if row.different==true {
                    selectedDifferences+=1
                    let resampled=try need(row.resampled,"original corrected-floor witness"),pre=try need(row.preWall,"original uncorrected center")
                    try check(next.ground != resampled.support && next.pose.body.altitude != pre.altitude &&
                              (next.pose.body.x != pre.x || next.pose.body.z != pre.z) && hasWallCurb,
                              "same-tick genuine wall/curb must retain source selected floor")
                }
                if hasWallCurb || row.expected.ticks==1 || row.expected.ticks==trace.rows.count {
                    let frame=try need(stage.frame(),"actual post-wall committed frame")
                    try check(frame.readout.snapshot.wallStrike==next.wallStrike && frame.readout.snapshot.patch==next.patch &&
                              frame.pose.y==next.pose.body.altitude && frame.pose.x==next.pose.body.x && frame.pose.z==next.pose.body.z,
                              "same-tick wall frame carries corrected native pose/curb/selected floor")
                    try rendered(stage,frame)
                    try check(stage.readout==r.readout,"visual handoff cannot feed back wall influence")
                }
                towerTicks+=1
            }
            if let stop=trace.blocked {
                let before=stage.readout
                try check(before.snapshot.ticks+1==stop.tick && stage.input(stop.command,run:run),"source exact refused tower tick")
                let r=try need(stage.advance(seconds:dt,run:run),"actual blocked tower receipt")
                try check(r.committed==0 && r.discarded==1 && r.readout.snapshot==before.snapshot &&
                          r.readout.phase == .refused(reason(stop)) && r.readout.towerContactEnabled,
                          "unsupported tower scope preserves full body/hit/floor/patch")
                try check(stage.advance(seconds:dt,run:run)==nil && !stage.input(neutral,run:run),"refused tower token cannot advance")
                try refuse("unsupported tower resume"){_=try stage.resume()}
                try refuse("unsupported tower recovery"){try stage.recover()}
                let last=try need(stage.frame(),"last committed tower frame");try rendered(stage,last)
                try stage.restart()
                try check(stage.readout.towerContactEnabled && stage.readout.snapshot.ticks==0 &&
                          stage.readout.snapshot.wallHistory == .fresh && stage.readout.snapshot.wallStrike==nil &&
                          stage.readout.snapshot.pose.body.x==archive.spawn.x && stage.readout.snapshot.pose.body.z==archive.spawn.z,
                          "explicit tower restart retains policy but resets actual independent owner")
                try noFrame(stage,last,"old tower refusal frame not accepted after restart")
                towerRefused+=1
            }
            try stage.retire()
            _=try direct.retire(lease:direct.lease)
            try check(stage.readout.physicsHeightBytes==0 && stage.readout.visualHeightBytes==0 && stage.frame()==nil,"tower stage retires both windows")
        }
        try check(towerTicks==3484 && projections==848 && wallCurbFrames==125 && selectedDifferences==125 &&
                  impacts==7 && decays>100 && towerRefused==8 && actualWalls==Set([428,477]),
                  "actual x15 stage tower witness coverage")
        print("CITY_STAGE_TOWER_PASS ticks=\(towerTicks) source pose comparisons=\(comparisons-oldComparisons) wall projections=\(projections) same tick wall+curb accepted composite=\(wallCurbFrames) selected floor differences=\(selectedDifferences) impacts=\(impacts) decay=\(decays) refusals=\(towerRefused) frames=\(frames-oldFrames)")
        towerMicros.sort()
        print("CITY_STAGE_TOWER_HOST_CALLBACK p50=\(towerMicros[towerMicros.count/2])us p95=\(towerMicros[Int(Double(towerMicros.count-1)*0.95)])us n=\(towerMicros.count); canonical host, excludes render/device FPS")

        // One callback crosses the exact lamp refusal; completed earlier
        // tick remains, failed tick and remaining scheduled work are gone.
        let street=try need(oracle.traces.first{$0.name=="actual-street-contact"},"real lamp boundary"),stop=try need(street.blocked,"lamp refusal")
        let partial=try open(street.start),pRun=try partial.resume()
        for row in street.rows.dropLast(){_=partial.input(row.command,run:pRun);_=partial.advance(seconds:dt,run:pRun)}
        let last=try need(street.rows.last,"last safe lamp approach")
        try check(last.command==stop.command && partial.input(stop.command,run:pRun),"exact held steering at lamp")
        let batch=try need(partial.advance(seconds:dt*3,run:pRun),"multi-tick real refusal")
        try check(batch.due==3 && batch.committed==1 && batch.discarded==2 && batch.readout.phase == .refused(.street(6033)),
                  "partial-batch refusal discards only uncommitted due ticks")
        let partialBeforeComparisons=comparisons
        try sourceCompare(batch.readout.snapshot,last.expected,"partial batch final accepted source tick")
        let noWallComparisons=oldComparisons+(comparisons-partialBeforeComparisons)
        try partial.retire()

        // Input epoch, fractional scheduling, exact batching and frozen
        // visual evidence. No testing control mutates the stage internals.
        let s=try open(),other=try open()
        let initial=try need(s.frame(),"initial frozen frame")
        try noFrame(other,initial,"same tick in different owner cannot draw")
        let r1=try s.resume()
        try noFrame(s,initial,"old paused frame invalidated by resume")
        try check(s.input(gas,run:r1),"gas accepted")
        let noTick=try need(s.advance(seconds:dt/2,run:r1),"fractional callback")
        try check(noTick.due==0 && noTick.readout.snapshot.ticks==0,"fraction saved before explicit pause")
        try check(s.pause(run:r1,reason:.focusLost),"background pauses")
        let paused=try need(s.frame(),"frozen frame")
        try rendered(s,paused)
        let r2=try s.resume()
        try check(!s.input(gas,run:r1),"stale old run must not accept input")
        try check(s.advance(seconds:dt,run:r1)==nil && !s.pause(run:r1),"stale timer/stop must not affect new run")
        let zero=try need(s.advance(seconds:dt/2,run:r2),"fresh fractional callback")
        try check(zero.committed==0,"old fractional time cannot cross resume")
        let held=try need(s.frame(),"current frame")
        let first=try need(s.advance(seconds:dt/2,run:r2),"one exact accumulated tick")
        let direct=try CityVehicleSession(archive:archive,referenceTrig:.node24LinuxX64)
        let one=try direct.step(neutral,lease:direct.lease)
        try check(first.committed==1 && first.readout.snapshot==one,"old held gas cannot cross resume")
        try noFrame(s,held,"stale frame must not draw after native step")
        try check(s.input(gas,run:r2),"new gas after resume")
        let eight=try need(s.advance(seconds:8*dt,run:r2),"bounded multi-tick callback")
        for _ in 0..<8{_=try direct.step(gas,lease:direct.lease)}
        try check(eight.due==8 && eight.committed==8 && eight.readout.snapshot==direct.snapshot,"eight exact 120Hz native steps")
        let beforeGap=s.readout.snapshot,gap=try need(s.advance(seconds:0.5,run:r2),"long callback receipt")
        try check(gap.committed==0 && gap.readout.snapshot==beforeGap && gap.readout.phase == .paused(.interruptedGap),"long callback must freeze without catch-up")
        let r3=try s.resume(),following=try need(s.advance(seconds:dt,run:r3),"new callback after explicit resume")
        try check(following.committed==1 && following.readout.snapshot==direct.step(neutral,lease:direct.lease),"gap debt and held gas discarded")
        let current=try need(s.frame(),"live frame")
        try rendered(s,current)
        try rendered(s,need(s.frame(showPalms:false),"culled frame"),show:false)
        // The actual stage-owned texture loader accepts only real original
        // bytes under the current authenticated frame. Struct declarations
        // alone cannot be passed to the production Metal owner.
        let textureFolder=URL(fileURLWithPath:a[8],isDirectory:true)
        let textureEvidence=try need(s.textureReceiptForHost(current,sourceUniform:dry,width:512,height:512,
            folder:textureFolder,digest:StockTerrainFixture.digest),"current actual verified texture bytes")
        try check(textureEvidence.ids==CityStockTerrainTextures.ids && textureEvidence.bytes==5430080 &&
                  zip(textureEvidence.ids,textureEvidence.digests).map{[$0.0,$0.1]}==stock.textureDigests,"all five actual source texture buffers")
        let copied=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString,isDirectory:true)
        try FileManager.default.copyItem(at:textureFolder,to:copied)
        defer {try? FileManager.default.removeItem(at:copied)}
        let rough=copied.appendingPathComponent("rough.bin")
        var changed=try bytes(rough);changed[0] ^= 1;try changed.write(to:rough)
        do{_=try s.textureReceiptForHost(current,sourceUniform:dry,width:512,height:512,folder:copied,digest:StockTerrainFixture.digest)
            throw Failure("changed real texture accepted despite identical length")}
        catch CityStockTerrainError.texture{}
        // A short original-looking texture cannot cross the sealed loader
        // or stage allocation boundary either (no GPU access on failure).
        try Data(changed.dropLast()).write(to:rough)
        do{_=try s.textureReceiptForHost(current,sourceUniform:dry,width:512,height:512,folder:copied,digest:StockTerrainFixture.digest)
            throw Failure("truncated source texture accepted")}
        catch CityStockTerrainError.texture{}
        // Stale admission precedes even reading a missing/invalid folder.
        try check(s.textureReceiptForHost(initial,sourceUniform:dry,width:512,height:512,
            folder:copied.appendingPathComponent("does-not-exist"),digest:StockTerrainFixture.digest)==nil,
            "stale frame never consumes texture folder")
        try refuse("wet visual mode on clear native physics"){_=try s.withAcceptedComposite(current,sourceUniform:wet,width:512,height:512){_,_,_ in true}}
        let frozen=s.readout
        let admitted=try s.withAcceptedComposite(current,sourceUniform:dry,width:512,height:512){_,_,_ in
            try check(s.advance(seconds:dt,run:r3)==nil && !s.input(gas,run:r3) && !s.pause(run:r3),"reentrant draw consumer cannot step/input/pause stage")
            try refuse("reentrant restart"){try s.restart()}
            try refuse("reentrant retire"){try s.retire()}
            return true
        }
        try check(admitted==true && s.readout==frozen,"synchronous draw handoff no side effects")
        try check(!s.input(.init(steer:.nan,throttle:0,brake:0,handbrake:0,nitro:false),run:r3) &&
                  s.readout.phase == .paused(.invalidInput) && s.readout.snapshot==frozen.snapshot,"malformed raw control freezes without mutation")
        let r4=try s.resume(),invalid=try need(s.advance(seconds:.infinity,run:r4),"invalid callback")
        try check(invalid.committed==0 && invalid.readout.phase == .paused(.interruptedGap) && invalid.readout.snapshot==frozen.snapshot,"nonfinite time never advances")
        try s.retire();try other.retire()

        // SHA-256 authenticated source and art metadata, even if a changed
        // structural value (e.g. a harmless trailing space) would decode.
        let bad=CityStageAssets(world:resource.world+Data([32]),placement:resource.placement,palmDescriptor:resource.palmDescriptor,
            palmPackageRoot:resource.palmPackageRoot,terrainManifest:resource.terrainManifest,terrainVertices:resource.terrainVertices,
            terrainIndices:resource.terrainIndices,terrainVertexShader:resource.terrainVertexShader,terrainFragmentShader:resource.terrainFragmentShader)
        _=try CityTileArchive(data:bad.world) // structurally valid original JSON plus space
        try refuse("unqualified world bytes"){_=try open(.orbital,bad)}
        // Change just the actual authored Palm angle by 0.1 radians. The
        // original structural binder permits this range and same collider;
        // the pinned source stage must not accept reauthored geometry.
        let originalText=try need(String(data:resource.placement,encoding:.utf8),"placement text")
        let alteredText=originalText.replacingOccurrences(of:"\"angle\":2.4868024560809134",with:"\"angle\":2.5868024560809134")
        let altered=Data(alteredText.utf8)
        try check(altered != resource.placement && altered.count==resource.placement.count,"same-length original angle mutation")
        _=try CityFrameBinding(archive:archive,placementWitness:altered)
        let badPlacement=CityStageAssets(world:resource.world,placement:altered,palmDescriptor:resource.palmDescriptor,palmPackageRoot:resource.palmPackageRoot,
            terrainManifest:resource.terrainManifest,terrainVertices:resource.terrainVertices,terrainIndices:resource.terrainIndices,
            terrainVertexShader:resource.terrainVertexShader,terrainFragmentShader:resource.terrainFragmentShader)
        try refuse("same-length changed original placement"){_=try open(.orbital,badPlacement)}
        for scope in [CityVehicleSupportScope.otherVehicle,.otherPreset,.adrenaline,.looseTrail,.prototype,.ridge,.online] {
            do{_=try open(.orbital,resource,scope:scope);throw Failure("unsupported stage scope admitted")}
            catch CityStageError.unsupportedScope{}
        }
        print("CITY_STAGE_PASS original ticks=\(ticks) no-wall source pose comparisons=\(noWallComparisons) refusal boundaries=\(refusals) total accepted real composite frames=\(frames) partial lamp batch=1/3")
        tickMicros.sort()
        print("CITY_STAGE_HOST_CALLBACK p50=\(tickMicros[tickMicros.count/2])us p95=\(tickMicros[Int(Double(tickMicros.count-1)*0.95)])us n=\(tickMicros.count); CPU scheduling/session only, no rendering or phone FPS")
        print("CITY_STAGE_LIFECYCLE exact 120Hz remainder/8-tick cap, stale input/frame/timer, neutral resume and deliberate restart, immutable verified world and assets, no app/GPU claim")
    }
}
