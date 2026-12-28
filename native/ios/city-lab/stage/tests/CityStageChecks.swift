import Foundation
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func check(_ ok:Bool,_ why:String)throws{if !ok{throw Failure(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T{guard let value else{throw Failure("missing "+why)};return value}
private func refuse(_ label:String,_ body:()throws->Void)throws {
    do{try body()}catch{return};throw Failure("unexpected admission "+label)
}
private struct Expected:Decodable {
    let ticks:Int,pose:CityMotionPose
}
private struct Row:Decodable {let command:PassAssistCommand,expected:Expected}
private struct Blocked:Decodable {let tick:Int,command:PassAssistCommand,reason:String,site:Int?}
private struct Trace:Decodable {let name:String,start:CitySessionStart,initial:Expected,rows:[Row],blocked:Blocked?}
private struct Oracle:Decodable {let sourceRevision,sourceTree:String,traces:[Trace]}
@main struct CityStageChecks {
    @MainActor static func main()throws {
        let a=CommandLine.arguments
        try check(a.count==9,"world, placement, descriptor, actual package, terrain, source trace, stock, texture folder")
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
        try check(oracle.sourceRevision==CityTileGrid.sourceRevision && oracle.sourceTree==CityTileGrid.sourceTree && oracle.traces.count==13,"original x13 source tape pin")
        let dry=try CityStockTerrainUniforms(need(stock.frames.first{$0.name=="dry"},"original dry").uniform)
        let wet=try CityStockTerrainUniforms(need(stock.frames.first{$0.name=="wet"},"original wet").uniform)
        func open(_ start:CitySessionStart = .orbital,_ res:CityStageAssets=resource,scope:CityVehicleSupportScope = .stockZxcSportClear)throws->CityPracticeStage {
            try CityPracticeStage.openForHost(res,start:start,scope:scope,trig:.node24LinuxX64,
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
            let got=[b.x,b.z,b.altitude,b.mx,b.mz,b.v,b.vx,b.azimuth,b.loose,b.kerbLift,b.heaveRate,b.deflection,b.strut,b.strutRate,b.pitchRate,b.rollRate,b.roadKick,b.roadSide,
                     p.s,p.heading,p.yaw,p.slip,p.grade,p.bank,p.airPitch,p.landAt,p.rearWheel,p.frontWheel,p.longitudinal,p.lateral,p.yawRate,p.backTimer,p.tumbleRoll,p.tumblePitch,p.bankRate,p.endRate]
            let want=[c.x,c.z,c.altitude,c.mx,c.mz,c.v,c.vx,c.azimuth,c.loose,c.kerbLift,c.heaveRate,c.deflection,c.strut,c.strutRate,c.pitchRate,c.rollRate,c.roadKick,c.roadSide,
                      q.s,q.heading,q.yaw,q.slip,q.grade,q.bank,q.airPitch,q.landAt,q.rearWheel,q.frontWheel,q.longitudinal,q.lateral,q.yawRate,q.backTimer,q.tumbleRoll,q.tumblePitch,q.bankRate,q.endRate]
            for (g,w) in zip(got,want) {try check(g.isFinite && w.isFinite && abs(g-w)<=max(2e-12,abs(w)*2e-13),label+" source pose error");comparisons+=1}
        }
        func rendered(_ stage:CityPracticeStage,_ frame:CityStageFrame,show:Bool=true)throws {
            let p=stage.readout.snapshot.pose,b=p.body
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
            try check(accepted==true,"current stage/replay accepted")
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
            switch b.reason{case "street":return .street(b.site!);case "wall":return .wall;case "ridge":return .ridge;case "flight":return .flight;case "lineLock":return .lineLock;default:preconditionFailure("source boundary")}
        }
        // Every trace independently advances genuine native x13. The full
        // x13 entry point already compares all fields to original JS. Here
        // stage actual state must also equal independently stepped owner,
        // with original pose/time read only after the stage commit.
        var ticks=0,refusals=0,tickMicros=[Double]()
        for trace in oracle.traces {
            let stage=try open(trace.start),direct=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:.node24LinuxX64)
            try sourceCompare(stage.readout.snapshot,trace.initial,trace.name+"/initial")
            try check(stage.readout.snapshot==direct.snapshot && stage.readout.phase == .paused(.initial),"fresh stage actual initial")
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
        try sourceCompare(batch.readout.snapshot,last.expected,"partial batch final accepted source tick")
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
        print("CITY_STAGE_PASS original ticks=\(ticks) source pose comparisons=\(comparisons) refusal boundaries=\(refusals) accepted real composite frames=\(frames) partial lamp batch=1/3")
        tickMicros.sort()
        print("CITY_STAGE_HOST_CALLBACK p50=\(tickMicros[tickMicros.count/2])us p95=\(tickMicros[Int(Double(tickMicros.count-1)*0.95)])us n=\(tickMicros.count); CPU scheduling/session only, no rendering or phone FPS")
        print("CITY_STAGE_LIFECYCLE exact 120Hz remainder/8-tick cap, stale input/frame/timer, neutral resume and deliberate restart, immutable verified world and assets, no app/GPU claim")
    }
}
