import Foundation

private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ why:String)throws {if !yes{throw Failure(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T {guard let value else{throw Failure("missing "+why)};return value}
private struct Source:Decodable {
    struct Patch:Decodable {let id,owner,offset,indexCount:Int,origin:[Float]}
    struct Ray:Decodable {let midpointTile:Int,nearby,limits:[Int],allowed:Double}
    struct Row:Decodable {
        let tick,width,height:Int,dt:Double,reset,permitted:Bool
        let eye,target,clip:[Double],fov,boom,squeezed,terrainHeight,bearing,base:Double,calls:[Ray]
        let uniform:[[Float]]?,materialAllowed:Bool?,patches:[Patch]?,models:[[Double]]?
    }
    struct Trace:Decodable {let name:String,start:CitySessionStart,rows:[Row],commands:[PassAssistCommand]}
    let pin,tree:String,valid,unsupported,views:Int,traces:[Trace]
}
private struct SessionSource:Decodable {
    struct Row:Decodable {let command:PassAssistCommand}
    struct Blocked:Decodable {let tick:Int,command:PassAssistCommand,site:Int?}
    struct Trace:Decodable {let name:String,start:CitySessionStart,rows:[Row],blocked:Blocked?}
    let sourceRevision,sourceTree:String,traces:[Trace]
}
@main enum CityStageChaseChecks {
    @MainActor static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func run()throws {
        let a=CommandLine.arguments
        try require(a.count==10,"world, placement, Palm catalog, package, terrain, original replay, original stock, original shared Chase, source raw session")
        func bytes(_ u:URL)throws->Data {try Data(contentsOf:u)}
        func at(_ i:Int)throws->Data {try bytes(URL(fileURLWithPath:a[i]))}
        let terrain=URL(fileURLWithPath:a[5]);func t(_ n:String)throws->Data {try bytes(terrain.appendingPathComponent(n))}
        let resource=try CityStageAssets(world:at(1),placement:at(2),palmDescriptor:at(3),palmPackageRoot:URL(fileURLWithPath:a[4]),terrainManifest:t("TerrainManifest.json"),terrainVertices:t("TerrainVertices.bin"),terrainIndices:t("TerrainIndices.bin"),terrainVertexShader:t("TerrainVertex.glsl"),terrainFragmentShader:t("TerrainFragment.glsl"))
        let replay=try JSONDecoder().decode(CompositeSourceOracle.self,from:at(6)),stock=try JSONDecoder().decode(StockTerrainFixture.self,from:at(7)),source=try JSONDecoder().decode(Source.self,from:at(8)),session=try JSONDecoder().decode(SessionSource.self,from:at(9))
        try require(source.pin==CityTileGrid.sourceRevision && source.tree==CityTileGrid.sourceTree && source.views==2712 && source.valid==2587 && source.unsupported==125 &&
                    replay.world==source.pin && replay.worldTree==source.tree && replay.ids.count==12 && session.sourceRevision==source.pin && session.sourceTree==source.tree,"exact original shared material/pose/Chase and source world witnesses")
        let palmByID=Dictionary(uniqueKeysWithValues:try need(replay.cases.first{$0.name=="orbital"},"original Palm witness").expected.map{($0.id,$0.matrix)})
        let fixedUniform=try CityStockTerrainUniforms(need(stock.frames.first{$0.name=="dry"},"fixed dry").uniform)
        func open(_ start:CitySessionStart = .orbital,wall:CitySessionWallPolicy = .refuseBroadPhase)throws->CityPracticeStage {
            try CityPracticeStage.openForHost(resource,start:start,trig:.node24LinuxX64,wallPolicy:wall,
                streamDigest:{read in var data=Data();try read{data.append($0)};return try StockTerrainFixture.digest(data)},digest:StockTerrainFixture.digest)
        }
        func reject<T:Error&Equatable>(_ error:T,_ label:String,_ body:()throws->Void)throws {
            do{try body()}catch let e as T where e==error{return};throw Failure("unexpected admission "+label)
        }
        func stale(_ stage:CityPracticeStage,_ frame:CityStageChaseFrame,_ why:String)throws {
            var called=false
            let old:Bool?
            do{old=try stage.withAcceptedChaseDraw(frame,sourceUniform:[],width:frame.width,height:frame.height){_,_ in called=true;return true}}
            catch{throw Failure(why+": stale joined frame inspected malformed material")}
            try require(old==nil && !called,why)
        }
        var sampled=0,accepted=0,materialRefused=0,missing=0,steps=0,terrainRows=0,palmRows=0,modelRows=0,sameTick=0,resizes=0,cameraComparisons=0,refused=0
        var maxClip=0.0,maxCamera=0.0,maxVehicle=0.0
        func numbers(_ got:[Double],_ want:[Double],_ label:String,maxError:inout Double)throws {
            try require(got.count==want.count,label+" dimensions")
            for (g,w) in zip(got,want){let e=abs(g-w);maxError=max(maxError,e);try require(g.isFinite && e<2e-8,label+" actual source difference \(g) vs \(w)")}
        }
        for trace in source.traces {
            let stage=try open(trace.start),run=try stage.resume()
            var previous:CityStageChaseFrame?
            for row in trace.rows {
                while stage.readout.snapshot.ticks<row.tick {
                    let i=stage.readout.snapshot.ticks
                    try require(i<trace.commands.count && stage.input(trace.commands[i],run:run),"actual original source raw stage control")
                    let result=try need(stage.advance(seconds:TickClock.stepSeconds,run:run),"real fixed-stage clock")
                    try require(result.committed==1 && result.readout.snapshot.ticks==i+1,"actual native committed source feedback tick")
                    if let previous{try stale(stage,previous,"old shared frame after physical epoch advance");refused+=1}
                    steps+=1
                }
                let frozen=stage.readout,scenery=try need(stage.frame(reducedMotion:true),"current stage actual replay capture")
                let frame:CityStageChaseFrame
                do{frame=try need(stage.sampleChase(scenery,displaySeconds:row.dt,resetView:row.reset,width:row.width,height:row.height),"current actual stage Chase")}
                catch CityChaseError.unavailableTile where !row.permitted {
                    try require(stage.readout==frozen,"actual missing camera cannot change simulation")
                    if let previous{try stale(stage,previous,"actual failed camera view invalidates earlier lease");refused+=1}
                    try reject(CityChaseError.resetRequired,"late camera miss requires deliberate new cut") {
                        _=try stage.sampleChase(scenery,displaySeconds:0,resetView:false,width:row.width,height:row.height)
                    }
                    missing+=1;break
                }
                try require(row.permitted && frame.readout==frozen && stage.readout==frozen && frame.camera.pose.snapshot==frozen.snapshot && frame.camera.tileIDs==CityTileGrid.scopeIDs,"actual camera/pose/replay bound to exact committed stage readout")
                if let previous {
                    if previous.readout.snapshot.ticks==row.tick {sameTick+=1}
                    if previous.width != frame.width || previous.height != frame.height {resizes+=1}
                    try stale(stage,previous,"stale same-tick/source Chase sample before material");refused+=1
                }
                let c=frame.camera,v=c.view,pose=c.pose,p=frozen.snapshot.pose.body
                try require(frame.width==row.width && frame.height==row.height && v.fov==row.fov && v.near==0.23 && v.far==915,"original dimensions/FOV/clip planes")
                try numbers([v.eye.x,v.eye.y,v.eye.z,v.target.x,v.target.y,v.target.z,c.boom,c.squeezed,c.terrainHeight,pose.sceneBearing,pose.verticalBase],row.eye+row.target+[row.boom,row.squeezed,row.terrainHeight,row.bearing,row.base],trace.name+"/\(row.tick) source camera",maxError:&maxCamera)
                let clip=v.clip.flatMap{[$0.x,$0.y,$0.z,$0.w]}
                try numbers(clip,row.clip,"source original Three clip",maxError:&maxClip);cameraComparisons+=27
                let rays=[c.first]+(c.second.map{[$0]} ?? [])
                try require(rays.count==row.calls.count,"original squeeze second ray")
                for (g,w) in zip(rays,row.calls){try require(g.midpointTile==w.midpointTile && g.nearby==w.nearby && g.limits==w.limits && abs(g.allowed-w.allowed)<2e-9,"actual source ordered original boom clearance")}
                if let models=row.models {
                    let actual=[pose.chassis,pose.sprung,pose.frontLeft,pose.frontRight,pose.rearLeft,pose.rearRight]
                    try require(models.count==actual.count,"original source model count")
                    for (g,w) in zip(actual,models){try numbers(g.columns,w,"source original part model",maxError:&maxVehicle);modelRows+=1}
                }
                sampled+=1;previous=frame
                let uniform=try need(row.uniform,"actual original material uniform"),allowed=try need(row.materialAllowed,"original material admission"),patches=try need(row.patches,"original patch witnesses")
                if !allowed {
                    try require(uniform[12][2]>0.01 && uniform[12][3]==0,"actual excluded legacy submerged source boundary")
                    var called=false
                    try reject(CityStockTerrainError.unsupported,"real original submerged source row refused without clamping") {
                        _=try stage.withAcceptedChaseDraw(frame,sourceUniform:uniform,width:row.width,height:row.height){_,_ in called=true;return true}
                    }
                    try require(!called && stage.readout==frozen,"excluded material not accepted into draw or physical state")
                    materialRefused+=1;continue
                }
                func inspect(_ scene:CityCompositePreparedFrame,_ draw:CityVehicleDrawPlan)throws->Bool {
                    let eye=SIMD3(Float(v.eye.x),Float(v.eye.y),Float(v.eye.z))
                    try require(scene.chaseViewID==frame.viewID && draw.view.chaseViewID==frame.viewID && draw.view.reference == .qualifiedChase &&
                                draw.view.eye==eye && draw.view.projection==v.metalClip && scene.projection==v.metalClip && scene.terrain.clip==v.metalClip &&
                                scene.palmMaterial.eyeReach==SIMD4(eye.x,eye.y,eye.z,uniform[13][0]) && draw.eyeBrake==SIMD4(eye.x,eye.y,eye.z,Float(pose.braking)) &&
                                draw.snapshot==frozen.snapshot && scene.pose.tick==UInt64(frozen.snapshot.ticks),"same actual stage Chase eye and clip and committed pose for terrain Palm and car")
                    try require(draw.resource == .stock && draw.resource.bufferBytes==1415328 && draw.uniformBytes==1056 && draw.opaque.map(\.indices)==[0..<45948,45948..<48660,48660..<51372,51372..<54084,54084..<56796] && draw.optical.indices==0..<4392 && draw.optical.model==draw.opaque[0].model,"actual exact unmodified car geometry/optics indices")
                    try require((draw.opaque+[draw.optical]).map(\.model)==[pose.sprung,pose.frontLeft,pose.frontRight,pose.rearLeft,pose.rearRight,pose.sprung],"actual same immutable source model, no second pose sample")
                    try require(scene.terrain.entries.count==patches.count && scene.physicalPalmIDs.count==12 && scene.palms.count==12 && scene.meshPayloadBytes==145696,"actual fixed owned terrain and original intact Palm witness")
                    for (g,w) in zip(scene.terrain.entries,patches){
                        try require(g.patch.id==w.id && g.patch.owner==w.owner && g.patch.offsetBytes==w.offset && g.template.indexCount==w.indexCount && [g.constants[4].x,g.constants[4].y]==w.origin && Array(g.constants.prefix(4))==v.metalClip,"original source patch placement and shared clip")
                        terrainRows+=1
                    }
                    for (id,m) in zip(scene.palms.siteIDs,scene.palms.models){
                        var expected=try need(palmByID[id],"actual original intact Palm")
                        expected[12]=Float(p.x+CityTileGrid.wrap(Double(expected[12])-p.x));expected[14]=Float(p.z+CityTileGrid.wrap(Double(expected[14])-p.z))
                        try require(m.elements==expected,"actual original intact Palm matrix, not a proxy");palmRows+=1
                    }
                    // Stage guarded read cannot reenter any stage or nested
                    // renderer-like admission; no physics/pose feedback.
                    try require(stage.advance(seconds:TickClock.stepSeconds,run:run)==nil && !stage.pause(run:run) &&
                                stage.sampleChase(scenery,displaySeconds:0,resetView:false,width:row.width,height:row.height)==nil &&
                                stage.withAcceptedChaseDraw(frame,sourceUniform:uniform,width:row.width,height:row.height){_,_ in true}==nil,"nested shared view or physics mutation refused")
                    return true
                }
                try require(try stage.withAcceptedChaseDraw(frame,sourceUniform:uniform,width:row.width,height:row.height,inspect)==true,"actual current stage scene + car draw receipt")
                try require(try stage.withAcceptedChaseDraw(frame,sourceUniform:uniform,width:row.width,height:row.height){s,d in s.chaseViewID==frame.viewID && d.snapshot==frozen.snapshot}==true && stage.readout==frozen,"repeated accepted draw read is not a new presentation or physics tick")
                var wrongSizeCalled=false
                let wrongSize:Bool?
                do{wrongSize=try stage.withAcceptedChaseDraw(frame,sourceUniform:[],width:row.width+1,height:row.height){_,_ in wrongSizeCalled=true;return true}}
                catch{throw Failure("wrong-size joined frame inspected malformed material")}
                try require(wrongSize==nil && !wrongSizeCalled,"different drawable dimensions refused before material")
                refused+=1;accepted+=1
            }
            try stage.retire();if let previous{try stale(stage,previous,"retired stage rejects shared camera");refused+=1}
        }
        try require(sampled==2712 && accepted==2587 && materialRefused==125 && missing==source.traces.flatMap(\.rows).filter{!$0.permitted}.count &&
                    terrainRows==accepted*16 && palmRows==accepted*12 && modelRows>16000 && sameTick>0 && resizes>0,"all original stage Chase source views/material, same-tick and resize rows")

        // Actual current source boot, phase changes, stale/foreign owners,
        // unsupported mode and invalid timing, fixed↔Chase reselected cut.
        let first=try need(source.traces.first{$0.name=="orbital-cross-park/landscape"}?.rows.first,"source initial orbital Chase")
        let uniform=try need(first.uniform,"original initial uniform"),w=first.width,h=first.height
        let stage=try open(),other=try open()
        let paused=try need(stage.frame(reducedMotion:true),"initial paused stage scenery")
        try reject(CityChaseError.resetRequired,"first actual camera needs explicit source cut"){_=try stage.sampleChase(paused,displaySeconds:0,resetView:false,width:w,height:h)}
        try reject(CityChaseError.invalidView,"positive paused display seconds"){_=try stage.sampleChase(paused,displaySeconds:0.01,resetView:true,width:w,height:h)}
        let initial=try need(stage.sampleChase(paused,displaySeconds:0,resetView:true,width:w,height:h),"actual initial cut")
        func requireCurrent(_ f:CityStageChaseFrame,_ why:String)throws {
            try require(try stage.withAcceptedChaseDraw(f,sourceUniform:uniform,width:w,height:h){_,_ in true}==true,why)
        }
        try requireCurrent(initial,"actual valid initial camera")
        let foreignScene=try need(other.frame(reducedMotion:true),"foreign actual stage scene"),foreign=try need(other.sampleChase(foreignScene,displaySeconds:0,resetView:true,width:w,height:h),"foreign actual camera")
        try stale(stage,foreign,"same numeric pose foreign stage cannot draw shared view")
        try require(try stage.sampleChase(foreignScene,displaySeconds:0,resetView:true,width:w,height:h)==nil,"foreign replay scene never sampled")
        for mode in [CityChaseMode.normalMotion,.wideFisheye,.classicFisheye,.rearOrGlance,.cockpitOrBonnet,.ridgeOrCinematic]{try reject(CityChaseError.unsupportedMode,"unsupported source camera mode"){_=try stage.sampleChase(paused,displaySeconds:0,resetView:true,width:w,height:h,mode:mode)}}
        let culled=try need(stage.frame(showPalms:false,reducedMotion:true),"fixed-sector only cull control")
        try reject(CityChaseError.unsupportedMode,"unqualified Chase cull policy"){_=try stage.sampleChase(culled,displaySeconds:0,resetView:true,width:w,height:h)}
        let normal=try need(stage.frame(reducedMotion:false),"unqualified normal-motion scene")
        try reject(CityChaseError.unsupportedMode,"unqualified normal motion"){_=try stage.sampleChase(normal,displaySeconds:0,resetView:true,width:w,height:h)}
        for invalid in [Double.nan,Double.infinity,-0.01,0.100001]{try reject(CityChaseError.invalidView,"invalid monotonic display delta"){_=try stage.sampleChase(paused,displaySeconds:invalid,resetView:false,width:w,height:h)}}
        try reject(CityChaseError.invalidView,"invalid view dimensions"){_=try stage.sampleChase(paused,displaySeconds:0,resetView:true,width:1,height:1)}
        try requireCurrent(initial,"early camera input refusals preserve prior legitimate frame")
        var wrongEye=uniform;wrongEye[0][0]+=1
        try reject(CityCompositeError.invalidView,"foreign material eye"){_=try stage.withAcceptedChaseDraw(initial,sourceUniform:wrongEye,width:w,height:h){_,_ in true}}
        var wrongBrake=uniform;wrongBrake[9][0]=0.5
        try reject(CityCompositeError.invalidView,"foreign material brake"){_=try stage.withAcceptedChaseDraw(initial,sourceUniform:wrongBrake,width:w,height:h){_,_ in true}}
        var wet=uniform;wet[10][0]=0.2
        try reject(CityStageError.unsupportedScope,"nonclear terrain on clear scope"){_=try stage.withAcceptedChaseDraw(initial,sourceUniform:wet,width:w,height:h){_,_ in true}}
        let run=try stage.resume();try stale(stage,initial,"same-tick resume invalidates old paused camera")
        let runScene=try need(stage.frame(reducedMotion:true),"running source scene"),runView=try need(stage.sampleChase(runScene,displaySeconds:0,resetView:false,width:w,height:h),"same-tick resumed source camera without cut")
        try require(runView.camera.boom==initial.camera.boom && runView.camera.pose.frontSpin==initial.camera.pose.frontSpin && runView.readout.snapshot==initial.readout.snapshot,"resume preserves actual camera/pose history, no hidden reset")
        let redraw=try need(stage.sampleChase(runScene,displaySeconds:0,resetView:false,width:w,height:h),"deliberate same-tick new view")
        try stale(stage,runView,"same-tick new camera generation retires old");try requireCurrent(redraw,"redraw current legitimate camera")
        let oldFixed=try need(stage.sampleVehiclePose(runScene,displaySeconds:0),"existing fixed-only pose sample")
        try stale(stage,redraw,"fixed presentation invalidates unseen Chase history")
        try require(try stage.withAcceptedVehicleDraw(oldFixed,sourceUniform:fixedUniform,width:512,height:512){_,_ in true}==true,"existing fixed sector admission remains actual")
        try reject(CityChaseError.resetRequired,"switching back to Chase requires real cut"){_=try stage.sampleChase(runScene,displaySeconds:0,resetView:false,width:w,height:h)}
        let switched=try need(stage.sampleChase(runScene,displaySeconds:0,resetView:true,width:w,height:h),"explicit new Chase cut")
        try requireCurrent(switched,"fixed→Chase current view")
        try require(try stage.withAcceptedVehicleDraw(oldFixed,sourceUniform:fixedUniform,width:512,height:512){_,_ in true}==nil,"one actual pose generation across both lanes")
        try require(stage.pause(run:run,reason:.focusLost),"actual stage focus pause");try stale(stage,switched,"pause retires current camera")
        let frozen=try need(stage.frame(reducedMotion:true),"frozen actual stage scene"),pausedRedraw=try need(stage.sampleChase(frozen,displaySeconds:0,resetView:false,width:w,height:h),"paused zero display redraw")
        try require(pausedRedraw.camera.boom==switched.camera.boom && pausedRedraw.readout.snapshot==switched.readout.snapshot,"paused source history preserved")
        try stage.restart();try stale(stage,pausedRedraw,"explicit restart invalidates old camera and pose owner")
        let restartScene=try need(stage.frame(reducedMotion:true),"new actual fresh scene")
        try reject(CityChaseError.resetRequired,"fresh restart requires first cut"){_=try stage.sampleChase(restartScene,displaySeconds:0,resetView:false,width:w,height:h)}
        let fresh=try need(stage.sampleChase(restartScene,displaySeconds:0,resetView:true,width:w,height:h),"fresh actual camera owner")
        try require(fresh.readout.snapshot.ticks==0 && fresh.camera.pose.frontSpin==0 && fresh.camera.pose.rearSpin==0 && fresh.viewID != pausedRedraw.viewID,"fresh independent native owner and visual history")
        try stage.retire();try stale(stage,fresh,"retired stage rejects last joined view");try other.retire()
        let tower=try open(wall:.qualifiedTowerFaces),towerScene=try need(tower.frame(reducedMotion:true),"host tower historical scenery")
        try reject(CityChaseError.unsupportedMode,"host tower even pre-contact not qualified vehicle camera"){_=try tower.sampleChase(towerScene,displaySeconds:0,resetView:true,width:w,height:h)};try tower.retire()
        let streetTrace=try need(session.traces.first{$0.name=="actual-street-contact"},"genuine unqualified source street branch"),blocked=try need(streetTrace.blocked,"source first street contact")
        let street=try open(streetTrace.start),streetRun=try street.resume()
        for r in streetTrace.rows {try require(street.input(r.command,run:streetRun),"actual raw street approach");let got=try need(street.advance(seconds:TickClock.stepSeconds,run:streetRun),"actual last-good street tick");try require(got.committed==1,"legacy street approach")}
        let old=street.readout.snapshot
        try require(street.input(blocked.command,run:streetRun),"actual refused source input")
        let result=try need(street.advance(seconds:TickClock.stepSeconds,run:streetRun),"actual refused source tick")
        try require(result.committed==0 && result.readout.snapshot==old && result.readout.phase == .refused(.street(blocked.site!)),"actual original street refusal without fake new state")
        let refusedScene=try need(street.frame(reducedMotion:true),"last-good scenery evidence only")
        try reject(CityChaseError.unsupportedMode,"actual refused street branch cannot render Chase"){_=try street.sampleChase(refusedScene,displaySeconds:0,resetView:true,width:w,height:h)}
        try street.retire()
        print("CITY_STAGE_CHASE_HOST_PASS views=\(sampled) acceptedLegacyMaterial=\(accepted) refusedLegacyMaterial=\(materialRefused) actualMissingCamera=\(missing) nativeSteps=\(steps) sameTick=\(sameTick) resizes=\(resizes) cameraComparisons=\(cameraComparisons) terrainRows=\(terrainRows) palmMatrices=\(palmRows) vehicleModels=\(modelRows) staleOrSizedRefusals=\(refused) maxClip=\(maxClip) maxCamera=\(maxCamera) maxVehicle=\(maxVehicle); only actual shared source host contract")
        print("CITY_STAGE_CHASE_LIFECYCLE_PASS real same-tick pause/resume/restart/retire, one pose both lanes, fixed sector preserved, invalid material and unsupported tower/street/normal motion refused; Apple/GPU required")
    }
}
