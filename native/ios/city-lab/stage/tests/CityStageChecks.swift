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
private struct VehicleOracle:Decodable {
    struct Corner:Decodable {let wheel:Int,point,expected:[Double]}
    struct View:Decodable {let eye,projection:[Float]}
    struct Sample:Decodable {
        let tick:Int,dt:Double,reset:Bool,frontSpin,rearSpin,rack,braking,direction,bearing,base:Double
        let matrices:[[Double]],corners:[Corner],views:[View]
    }
    struct Trace:Decodable {let name:String,start:CitySessionStart,commands:[PassAssistCommand],samples:[Sample]}
    struct Coverage:Decodable {let total,cornerCount,neutralCorners,negativeSpin,distinctSpins,curb,seams:Int}
    let pin,tree,artPin:String,parts:[[Int]],opticalCount:Int,traces:[Trace],coverage:Coverage
    let shaderSHA256:String,views,bufferBytes:Int,optics:[[Int]]
}
@main struct CityStageChecks {
    @MainActor static func main()throws {
        let a=CommandLine.arguments
        try check(a.count==11,"world, placement, descriptor, actual package, terrain, original source trace, stock, texture folder, tower source trace, vehicle pose oracle")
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
        let vehicleOracle=try JSONDecoder().decode(VehicleOracle.self,from:bytes(URL(fileURLWithPath:a[10])))
        try check(vehicleOracle.views==1804 && vehicleOracle.bufferBytes==1415328 && vehicleOracle.optics==[[1,0,567,0,2736],[2,567,336,2736,1656]] &&
                  vehicleOracle.shaderSHA256=="067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659","actual independent source draw oracle")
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
        func noVehicle(_ stage:CityPracticeStage,_ frame:CityStageVehicleFrame,_ label:String)throws {
            var called=false
            var got:Bool?
            do{got=try stage.withAcceptedVehicleComposite(frame,sourceUniform:wet,width:1,height:1){_,_,_,_ in called=true;return true}}
            catch{throw Failure(label+": stale vehicle frame inspected materials or replay")}
            try check(got==nil && !called,label)
            do{got=try stage.withAcceptedVehicleDraw(frame,sourceUniform:wet,width:1,height:1){_,_ in called=true;return true}}
            catch{throw Failure(label+": stale stage draw inspected view or materials")}
            try check(got==nil && !called,label+": stale stage draw rejected")
        }
        func rejectPose(_ label:String,_ expected:CityVehiclePoseError,_ body:()throws->Void)throws {
            do{try body()}catch let e as CityVehiclePoseError where e==expected{return}
            throw Failure("unexpected vehicle pose admission "+label)
        }
        var vehicleSamples=0,vehicleMatrices=0,vehicleScalars=0,vehicleCorners=0,repeatedSamples=0
        var maxVehicleMatrix=0.0,maxVehicleScalar=0.0,maxVehicleCorner=0.0
        var drawPlans=0,drawMatrices=0,drawViewMax:Float=0
        func checkDraw(_ stage:CityPracticeStage,_ frame:CityStageVehicleFrame,_ ref:VehicleOracle.Sample)throws {
            let before=stage.readout
            let valid=try stage.withAcceptedVehicleDraw(frame,sourceUniform:dry,width:512,height:512){scene,draw in
                try check(draw.snapshot==before.snapshot && scene.pose.tick==UInt64(draw.snapshot.ticks) &&
                          draw.resource == .stock && draw.resource.bufferBytes==1415328 && draw.uniformBytes==1056 &&
                          scene.meshPayloadBytes==145696 && scene.terrain.entries.count==16 && scene.physicalPalmIDs.count==12,
                          "stage actual scene/car owner receipts same committed source snapshot")
                try check(draw.opaque.map{[$0.indices.lowerBound,$0.indices.count]}==vehicleOracle.parts &&
                          draw.opaque.map(\.offsetBytes)==[0,183792,194640,205488,216336] && draw.optical.indices==0..<4392 &&
                          draw.optical.model==draw.opaque[0].model,"actual distinct source draw ranges and same sprung optics")
                let m=(draw.opaque+[draw.optical]).map(\.model),want=[ref.matrices[1],ref.matrices[2],ref.matrices[3],ref.matrices[4],ref.matrices[5],ref.matrices[1]]
                for (a,b) in zip(m,want) {
                    for (g,w) in zip(a.columns,b){try check(abs(g-w)<2e-8,"stage actual source draw matrix")};drawMatrices+=1
                }
                let view=draw.view,reference=ref.views[0],source=scene.terrain.uniform.vectors[0]
                try check(view.reference == .sectorOverhead && view.projection==scene.projection &&
                          view.eye==SIMD3(source.x,source.y,source.z) && [view.eye.x,view.eye.y,view.eye.z]==reference.eye &&
                          draw.eyeBrake.w==Float(ref.braking),"stage requires same actual fixed-sector scene and source car view")
                for (g,w) in zip(view.projection.flatMap{[$0.x,$0.y,$0.z,$0.w]},reference.projection){
                    drawViewMax=max(drawViewMax,abs(g-w));try check(abs(g-w)<=max(2e-6,abs(w)*2e-7),"stage original fixed-sector source projection")
                }
                return true
            }
            try check(valid==true && stage.readout==before,"stage actual plan read never mutates physics")
            drawPlans+=1
        }
        func sourceVehicleCompare(_ actual:CityVehiclePoseFrame,_ ref:VehicleOracle.Sample,_ label:String)throws {
            let got=[actual.frontSpin,actual.rearSpin,actual.rack.angle,actual.braking,actual.direction,actual.sceneBearing,actual.verticalBase]
            let want=[ref.frontSpin,ref.rearSpin,ref.rack,ref.braking,ref.direction,ref.bearing,ref.base]
            for (g,w) in zip(got,want) {
                let error=abs(g-w);maxVehicleScalar=max(maxVehicleScalar,error)
                try check(g.isFinite && error<2e-8,label+" source vehicle scalar error");vehicleScalars+=1
            }
            let matrices=[actual.chassis,actual.sprung,actual.frontLeft,actual.frontRight,actual.rearLeft,actual.rearRight]
            try check(actual.optics==actual.sprung && ref.matrices.count==matrices.count,"real same sprung optics and independent rear wheel transforms")
            for (m,source) in zip(matrices,ref.matrices) {
                try check(source.count==16,"original source matrix dimension")
                for (g,w) in zip(m.columns,source) {
                    let error=abs(g-w);maxVehicleMatrix=max(maxVehicleMatrix,error)
                    try check(g.isFinite && error<2e-8,label+" source vehicle matrix error")
                }
                vehicleMatrices+=1
            }
            let wheels=Array(matrices.dropFirst(2))
            for corner in ref.corners {
                try check(wheels.indices.contains(corner.wheel) && corner.point.count==3 && corner.expected.count==3,"source indexed wheel corner")
                let p=SIMD3<Double>(corner.point),want=SIMD3<Double>(corner.expected),d=wheels[corner.wheel].point(p)-want
                let error=sqrt(d.x*d.x+d.y*d.y+d.z*d.z)
                maxVehicleCorner=max(maxVehicleCorner,error)
                try check(error<3e-6,label+" source indexed wheel vertex error");vehicleCorners+=1
            }
        }
        func withVehicle(_ stage:CityPracticeStage,_ frame:CityStageVehicleFrame,
                         _ inspect:(CityVehiclePoseFrame)throws->Void)throws {
            let before=stage.readout
            let accepted=try stage.withAcceptedVehicleComposite(frame,sourceUniform:dry,width:512,height:512){f,_,_,actual in
                let b=before.snapshot.pose.body
                try check(frame.readout==before && actual.snapshot==before.snapshot && f.pose==CityFramePose(
                    tick:UInt64(before.snapshot.ticks),x:b.x,y:b.altitude,z:b.z,heading:b.azimuth) &&
                    actual.chassis.position==SIMD3(b.x,b.altitude,b.z),
                    "actual vehicle and original scenery share exact one committed tick/pose")
                try check(!before.towerContactEnabled && f.physicalPalmIDs.count==12 && f.terrain.entries.count==16 &&
                          actual.frontSpin==frame.model.frontSpin && actual.rearSpin==frame.model.rearSpin &&
                          actual.sceneBearing==frame.model.sceneBearing && actual.verticalBase==frame.model.verticalBase &&
                          actual.chassis==frame.model.chassis && actual.sprung==frame.model.sprung &&
                          actual.frontLeft==frame.model.frontLeft && actual.frontRight==frame.model.frontRight &&
                          actual.rearLeft==frame.model.rearLeft && actual.rearRight==frame.model.rearRight,
                          "readback is the current exact vehicle sample, not a resample/draw")
                try inspect(actual);return true
            }
            try check(accepted==true && stage.readout==before,"combined vehicle/scenery read cannot alter physics")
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
            let unsupportedVehicle=try need(stage.frame(reducedMotion:true),"host tower scenery evidence")
            try rejectPose("tower pre-contact vehicle",.unsupportedPose){_=try stage.sampleVehiclePose(unsupportedVehicle,displaySeconds:0)}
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
                    if selectedDifferences==1 {
                        let noCar=try need(stage.frame(reducedMotion:true),"real post-wall scenery evidence")
                        try rejectPose("unqualified post-wall vehicle",.unsupportedPose){_=try stage.sampleVehiclePose(noCar,displaySeconds:dt)}
                        try check(stage.readout==r.readout,"refused post-wall visualization cannot alter selected floor/physics")
                    }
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

        // Original authored reduced-motion source pose oracle. Drive the
        // real stage owner only from raw commands; NEVER use the source
        // pose to seed or restore the native vehicle. Each sample shares the
        // current admitted scenery frame and actual session/patch lease.
        try check(vehicleOracle.pin==CityTileGrid.sourceRevision && vehicleOracle.tree==CityTileGrid.sourceTree &&
                  vehicleOracle.artPin==CityVehiclePoseAsset.sourceRevision &&
                  vehicleOracle.parts==[CityVehiclePoseAsset.bodyIndices,CityVehiclePoseAsset.frontLeft,CityVehiclePoseAsset.frontRight,
                    CityVehiclePoseAsset.rearLeft,CityVehiclePoseAsset.rearRight].map{[$0.lowerBound,$0.count]} &&
                  vehicleOracle.opticalCount==CityVehiclePoseAsset.opticalIndices.count &&
                  vehicleOracle.coverage.neutralCorners==61188 && vehicleOracle.coverage.negativeSpin>0 &&
                  vehicleOracle.coverage.distinctSpins>0 && vehicleOracle.coverage.curb>0 && vehicleOracle.coverage.seams>0,
                  "exact original reduced-motion source and neutral authored geometry partitions")
        var poseTicks=0
        for trace in vehicleOracle.traces {
            let stage=try open(trace.start),run=try stage.resume()
            var prior:CityStageVehicleFrame?
            for ref in trace.samples {
                let earlier=stage.readout.snapshot.ticks
                while stage.readout.snapshot.ticks<ref.tick {
                    let i=stage.readout.snapshot.ticks
                    try check(i<trace.commands.count && stage.input(trace.commands[i],run:run),"actual source pose raw command")
                    let r=try need(stage.advance(seconds:dt,run:run),"actual pose tick")
                    try check(r.committed==1 && r.readout.snapshot.ticks==i+1,"real native pose source tick")
                    if let prior{try noVehicle(stage,prior,"stale vehicle frame after committed tick")}
                    poseTicks+=1
                }
                if earlier==ref.tick && prior != nil{repeatedSamples+=1}
                let before=stage.readout,scenery=try need(stage.frame(reducedMotion:true),"committed scenery for reduced vehicle")
                let sample=try need(stage.sampleVehiclePose(scenery,displaySeconds:ref.dt,resetView:ref.reset),"actual reduced-motion vehicle sample")
                try check(sample.readout==before && stage.readout==before && sample.model.snapshot==before.snapshot,
                          "vehicle sampling cannot step or mutate physical state")
                if let prior{try noVehicle(stage,prior,"stale vehicle generation after new presentation sample, including same tick")}
                try withVehicle(stage,sample){actual in
                    try sourceVehicleCompare(actual,ref,trace.name+"/tick\(ref.tick)/sample\(vehicleSamples)")
                }
                try checkDraw(stage,sample,ref)
                // A repeated accepted read is not a new presentation sample.
                try withVehicle(stage,sample){_ in}
                prior=sample;vehicleSamples+=1
            }
            try check(stage.readout.snapshot.ticks==trace.commands.count,"actual source pose trace fully driven")
            try stage.retire()
            if let prior {try noVehicle(stage,prior,"retired pose stage cannot emit model")}
        }
        try check(poseTicks==2437 && vehicleSamples==vehicleOracle.coverage.total && vehicleSamples==902 &&
                  vehicleMatrices==vehicleSamples*6 && vehicleScalars==vehicleSamples*7 &&
                  vehicleCorners==vehicleOracle.coverage.cornerCount && vehicleCorners==2376 && repeatedSamples>0,
                  "all real source no-wall vehicle samples, corners and same-tick redraws")
        try check(drawPlans==902 && drawMatrices==5412,"true source combined draw coverage")
        print("CITY_STAGE_VEHICLE_DRAW_PASS plans=\(drawPlans) actualPartMatrices=\(drawMatrices) maxOriginalSectorClipAbs=\(drawViewMax) geometryBytes=1561024 vehicleUniformBytes=1056; actual Apple GPU not executed by host")
        print("CITY_STAGE_VEHICLE_SOURCE_PASS ticks=\(poseTicks) samples=\(vehicleSamples) sameTick=\(repeatedSamples) matrixCount=\(vehicleMatrices) scalarCount=\(vehicleScalars) indexedCorners=\(vehicleCorners) maxMatrixAbs=\(maxVehicleMatrix) maxScalarAbs=\(maxVehicleScalar) maxCornerMetres=\(maxVehicleCorner)")

        // Explicit presentation lease/epoch controls (same tick across
        // phase transition, no fabricated look/axle update, no stale foreign
        // model, no normal-motion/tower branch, no feedback into physics).
        let carStage=try open(),otherCarStage=try open()
        let pausedScene=try need(carStage.frame(reducedMotion:true),"initial paused vehicle scenery")
        try rejectPose("paused positive display dt",.invalidSample){_=try carStage.sampleVehiclePose(pausedScene,displaySeconds:dt)}
        try rejectPose("unsupported normal-motion",.unsupportedPose){
            _=try carStage.sampleVehiclePose(need(carStage.frame(reducedMotion:false),"normal scene"),displaySeconds:0)
        }
        let pausedCar=try need(carStage.sampleVehiclePose(pausedScene,displaySeconds:0),"real initial paused pose")
        try withVehicle(carStage,pausedCar){actual in try check(actual.frontSpin==0 && actual.rearSpin==0,"fresh stock axle zero")}
        let otherScene=try need(otherCarStage.frame(reducedMotion:true),"foreign scene")
        let foreignCar=try need(otherCarStage.sampleVehiclePose(otherScene,displaySeconds:0),"foreign model")
        try check(carStage.sampleVehiclePose(otherScene,displaySeconds:0)==nil,"foreign scenery cannot sample vehicle")
        try noVehicle(carStage,foreignCar,"foreign pose owner cannot draw")
        let vRun=try carStage.resume()
        try noVehicle(carStage,pausedCar,"same-tick resume invalidates paused vehicle")
        let runScene=try need(carStage.frame(reducedMotion:true),"resumed actual scene")
        let resumedCar=try need(carStage.sampleVehiclePose(runScene,displaySeconds:0),"resumed actual pose")
        try check(carStage.input(gas,run:vRun),"actual vehicle gas")
        _=try need(carStage.advance(seconds:dt,run:vRun),"real vehicle tick")
        try noVehicle(carStage,resumedCar,"old running vehicle frame after native tick")
        let moveScene=try need(carStage.frame(reducedMotion:true),"actual moving scenery")
        let move=try need(carStage.sampleVehiclePose(moveScene,displaySeconds:dt),"actual moving vehicle")
        for invalid in [-1,0.100001,Double.nan,Double.infinity] {
            try rejectPose("invalid display dt",.invalidSample){_=try carStage.sampleVehiclePose(moveScene,displaySeconds:invalid)}
        }
        try withVehicle(carStage,move){_ in}
        let redraw=try need(carStage.sampleVehiclePose(moveScene,displaySeconds:0),"same exact scenery redraw")
        try check(redraw.model.frontSpin==move.model.frontSpin && redraw.model.rearSpin==move.model.rearSpin,"same-tick redraw no axle debt")
        try noVehicle(carStage,move,"stale same-tick vehicle generation after deliberate redraw")
        let beforePause=carStage.readout
        try check(carStage.pause(run:vRun),"explicit pause of vehicle stage")
        try noVehicle(carStage,redraw,"paused stage invalidates prior running model")
        let stoppedScene=try need(carStage.frame(reducedMotion:true),"actual paused scenery")
        let stoppedCar=try need(carStage.sampleVehiclePose(stoppedScene,displaySeconds:0),"actual paused pose")
        try check(stoppedCar.model.frontSpin==redraw.model.frontSpin && stoppedCar.model.rearSpin==redraw.model.rearSpin &&
                  stoppedCar.model.snapshot==beforePause.snapshot,"pause preserves actual visual history and native snapshot")
        let vRun2=try carStage.resume()
        try noVehicle(carStage,stoppedCar,"same-tick resume invalidates paused model")
        try noVehicle(carStage,redraw,"pause/resume cannot resurrect earlier running pose")
        let resumedScene=try need(carStage.frame(reducedMotion:true),"same-tick resumed scenery")
        let restored=try need(carStage.sampleVehiclePose(resumedScene,displaySeconds:0),"same-tick resumed pose")
        try check(restored.model.frontSpin==stoppedCar.model.frontSpin && restored.model.rearSpin==stoppedCar.model.rearSpin &&
                  restored.model.snapshot==stoppedCar.model.snapshot,"pose invalidation preserves axle phase without auto-reset")
        let beforeRead=carStage.readout
        let reentrant=try carStage.withAcceptedVehicleComposite(restored,sourceUniform:dry,width:512,height:512){_,_,_,_ in
            try check(carStage.sampleVehiclePose(resumedScene,displaySeconds:0)==nil &&
                      carStage.advance(seconds:dt,run:vRun2)==nil && !carStage.input(gas,run:vRun2) &&
                      !carStage.pause(run:vRun2),"reentrant combined draw cannot sample or mutate stage")
            try refuse("reentrant vehicle restart"){try carStage.restart()}
            try refuse("reentrant vehicle retire"){try carStage.retire()}
            return true
        }
        try check(reentrant==true && carStage.readout==beforeRead,"combined pose handoff remains read-only")
        let drawReentrant=try carStage.withAcceptedVehicleDraw(restored,sourceUniform:dry,width:512,height:512){_,_ in
            try check(carStage.sampleVehiclePose(resumedScene,displaySeconds:0)==nil &&
                      carStage.advance(seconds:dt,run:vRun2)==nil && !carStage.input(gas,run:vRun2) && !carStage.pause(run:vRun2),"reentrant stage draw cannot mutate or resample")
            try check(carStage.withAcceptedVehicleDraw(restored,sourceUniform:dry,width:512,height:512){_,_ in true}==nil,"nested actual draw admission refused")
            try refuse("reentrant stage draw restart"){try carStage.restart()}
            try refuse("reentrant stage draw retire"){try carStage.retire()}
            return true
        }
        try check(drawReentrant==true && carStage.readout==beforeRead,"draw transaction's synchronous enclosing stage guard")
        try refuse("wet live vehicle draw"){_=try carStage.withAcceptedVehicleDraw(restored,sourceUniform:wet,width:512,height:512){_,_ in true}}
        for (w,h) in [(0,512),(127,127),(1025,1025),(512,256)]{
            try refuse("invalid fixed-sector vehicle draw"){_=try carStage.withAcceptedVehicleDraw(restored,sourceUniform:dry,width:w,height:h){_,_ in true}}
        }
        try check(carStage.pause(run:vRun2),"pause before explicit vehicle restart")
        try carStage.restart()
        try noVehicle(carStage,restored,"explicit restart retires old model lease")
        let restartScene=try need(carStage.frame(reducedMotion:true),"fresh stock scenery after restart")
        let fresh=try need(carStage.sampleVehiclePose(restartScene,displaySeconds:0),"fresh actual pose owner")
        try check(fresh.model.snapshot.ticks==0 && fresh.model.frontSpin==0 && fresh.model.rearSpin==0,"fresh independent owner resets axle history")
        try carStage.retire();try noVehicle(carStage,fresh,"retired stage refuses last model")
        try otherCarStage.retire()
        // Actual unsupported street contact refuses further vehicle samples
        // until independent fresh stage restart. No stale hidden car frame.
        let refused=try open(street.start),refusedRun=try refused.resume()
        for row in street.rows {
            try check(refused.input(row.command,run:refusedRun),"actual street approach")
            _=try need(refused.advance(seconds:dt,run:refusedRun),"actual last-good street tick")
        }
        let lastGoodScene=try need(refused.frame(reducedMotion:true),"last-good street scenery")
        let lastGood=try need(refused.sampleVehiclePose(lastGoodScene,displaySeconds:dt),"last-good street pose")
        try check(refused.input(stop.command,run:refusedRun),"actual lamp refused input")
        _=try need(refused.advance(seconds:dt,run:refusedRun),"actual street refusal")
        try noVehicle(refused,lastGood,"unsupported contact invalidates last good model")
        let frozenScene=try need(refused.frame(reducedMotion:true),"frozen refused scenery evidence only")
        try rejectPose("refused stage vehicle",.unsupportedPose){_=try refused.sampleVehiclePose(frozenScene,displaySeconds:0)}
        try refused.retire()
        print("CITY_STAGE_VEHICLE_LIFECYCLE_PASS stale sample/generation/phase/owner/retire/refusal, same-tick redraw and fresh restart, no normal-motion/tower vehicle admission")

        // Actual existing portable touch reducer and physical identity
        // transport. Virtual touch IDs (not physical UITouch/UI), genuine
        // raw reducer calls plus the same actual native feedback solver.
        let touchStage=try open(),touch=CityStageTouchFixture(touchStage),touchDirect=try CityVehicleSession(archive:archive,referenceTrig:.node24LinuxX64)
        try touch.beginRide();let touchedRun=try need(touch.run,"actual virtual-touch run")
        let gasRight=NativeArrowCommand(steer:1,throttle:1,brake:0,handbrake:0,nitro:false),gasOnly=NativeArrowCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:false)
        try check(touch.begin(1,.gas) && touch.begin(2,.right) && touch.liveCount==2 && touch.trackedCount==2,"simultaneous virtual gas and steering contact ownership")
        let fractional=try need(touch.advance(dt/2),"first fractional actual stage callback")
        try check(fractional.due==0 && fractional.committed==0 && touch.samples==0,"zero due never consumes actual touch sample")
        func touched(_ seconds:Double,_ n:Int,_ raw:NativeArrowCommand,_ label:String)throws {
            let calls=touch.samples,actual=try need(touch.advance(seconds),label)
            for _ in 0..<n{_=try touchDirect.step(CityStageTouchFixture.physical(raw),lease:touchDirect.lease)}
            try check(actual.due==n && actual.committed==n && actual.discarded==0 && touch.samples==calls+1 && touch.last==raw &&
                      actual.readout.snapshot==touchDirect.snapshot,label+" exactly one real touch reducer sample and native raw ticks")
        }
        try touched(dt/2,1,gasRight,"actual gas+steer")
        touch.end(2)
        try check(touch.liveCount==1 && touch.trackedCount==1,"release steering only preserves virtual gas ownership")
        try touched(3*dt,3,gasOnly,"released steering, held gas three actual ticks")
        let beforeInterrupt=touchStage.readout.snapshot,samplesBefore=touch.samples
        touch.interrupt()
        try check(touch.liveCount==0 && touch.trackedCount==0 && touch.phase == .paused && touchStage.readout.phase == .paused(.focusLost) && touchStage.readout.snapshot==beforeInterrupt,"actual interruption retires independent remaining touch and native run")
        touch.end(1,.cancelled);touch.finish()
        try check(touchStage.advance(seconds:dt,run:touchedRun,sampleInput:{throw Failure("stale virtual run sampled")})==nil && touch.samples==samplesBefore,"stale focus callback never consumes reducer")
        try check(try touch.resume(),"explicit eligible resume after virtual capture loss")
        try touched(dt,1,.neutral,"no old steering or gas after resume")
        try check(touch.begin(3,.gas),"fresh virtual throttle touch")
        try touched(dt,1,gasOnly,"only fresh touch restores raw throttle")
        touch.end(3);touch.finish();try touchStage.retire();_=try touchDirect.retire(lease:touchDirect.lease)

        // One true due-batch input hook, not a second clock or per-tick
        // callback. Reentrant state mutation, invalid/throwing raw sample,
        // stale runs and callback gaps must be fail-closed and atomic.
        let sampler=try open(),independent=try CityVehicleSession(archive:archive,referenceTrig:.node24LinuxX64),sampleRun=try sampler.resume()
        var calls=0
        try check(try need(sampler.advance(seconds:dt/2,run:sampleRun,sampleInput:{calls+=1;return gas}),"fraction staged").due==0 && calls==0,"positive input sampler only after due>0")
        let sampledBatch=try need(sampler.advance(seconds:7.5*dt,run:sampleRun,sampleInput:{
            calls+=1
            try check(sampler.advance(seconds:dt,run:sampleRun)==nil && !sampler.input(neutral,run:sampleRun) && !sampler.pause(run:sampleRun) && sampler.frame()==nil,"input hook cannot mutate/reenter stage")
            try refuse("reentrant input restart"){try sampler.restart()};try refuse("reentrant input retire"){try sampler.retire()};try refuse("reentrant input resume"){_=try sampler.resume()}
            return gas
        }),"eight due sampled batch")
        for _ in 0..<8{_=try independent.step(gas,lease:independent.lease)}
        try check(sampledBatch.due==8 && sampledBatch.committed==8 && calls==1 && sampledBatch.readout.snapshot==independent.snapshot,"eight native ticks consume one immutable input sample")
        let beforeBad=sampler.readout.snapshot
        let badInput=try need(sampler.advance(seconds:2*dt,run:sampleRun,sampleInput:{calls+=1;return .init(steer:.nan,throttle:0,brake:0,handbrake:0,nitro:false)}),"invalid sampled controls")
        try check(badInput.due==2 && badInput.committed==0 && badInput.discarded==2 && badInput.readout.snapshot==beforeBad && badInput.readout.phase == .paused(.invalidInput),"invalid sample discards entire due batch without partial commit")
        let resumeSample=try sampler.resume()
        try check(sampler.advance(seconds:dt,run:sampleRun,sampleInput:{calls+=1;return gas})==nil && calls==2,"stale raw hook never samples after resume")
        let threw=try need(sampler.advance(seconds:2*dt,run:resumeSample,sampleInput:{calls+=1;throw Failure("actual input hook failed")}),"throwing sample")
        try check(threw.due==2 && threw.committed==0 && threw.discarded==2 && threw.readout.snapshot==beforeBad && threw.readout.phase == .paused(.invalidInput),"throwing sampler freezes all due ticks atomically")
        let third=try sampler.resume(),neut=try need(sampler.advance(seconds:dt,run:third,sampleInput:{calls+=1;return neutral}),"one neutral sampled tick after interrupted batch")
        try check(neut.committed==1 && neut.readout.snapshot==independent.step(neutral,lease:independent.lease) && calls==4,"no old fractional/control debt after failed hook")
        let blockedGap=try need(sampler.advance(seconds:0.5,run:third,sampleInput:{calls+=1;return gas}),"long callback before sampling")
        try check(blockedGap.committed==0 && calls==4 && blockedGap.readout.phase == .paused(.interruptedGap),"long gap never asks caller to sample input")
        try sampler.retire();_=try independent.retire(lease:independent.lease)

        // Actual portable terminal latch used by Metal callback ownership,
        // not an emulated GPU. Reject foreign identity/epoch/owner and
        // concurrent duplicate terminal receipt; failed is still terminal.
        let identity=CityStageCommandIdentity(id:UUID(),stageID:UUID(),ownerID:UUID(),frameEpoch:UUID(),tick:8,viewID:UUID(),presentationRequested:true)
        let foreignIdentity=CityStageCommandIdentity(id:identity.id,stageID:identity.stageID,ownerID:UUID(),frameEpoch:identity.frameEpoch,tick:8,viewID:identity.viewID,presentationRequested:true)
        let latch=CityStageTerminalLatch(identity),correct=CityStageCommandCompletion(identity:identity,status:.completed),foreignTerminal=CityStageCommandCompletion(identity:foreignIdentity,status:.completed)
        try check(!latch.record(foreignTerminal) && latch.terminal==nil,"foreign old resource generation cannot terminal a new flight")
        final class WinnerCounter:@unchecked Sendable {
            private let lock=NSLock();private var count=0
            func increment(){lock.lock();count+=1;lock.unlock()}
            var value:Int {lock.lock();defer{lock.unlock()};return count}
        }
        let winners=WinnerCounter()
        DispatchQueue.concurrentPerform(iterations:128){_ in if latch.record(correct){winners.increment()}}
        try check(winners.value==1 && latch.terminal==correct && !latch.record(.init(identity:identity,status:.failed)),"exact terminal receipt once across concurrent delivery")
        let laterIdentity=CityStageCommandIdentity(id:UUID(),stageID:identity.stageID,ownerID:UUID(),frameEpoch:UUID(),tick:0,viewID:nil,presentationRequested:false)
        let later=CityStageTerminalLatch(laterIdentity),failed=CityStageCommandCompletion(identity:laterIdentity,status:.failed)
        try check(!later.record(correct) && later.record(failed) && later.terminal==failed && !failed.completed,"old flight completion never applies to later owner; actual failure distinct from success")
        print("CITY_STAGE_TOUCH_BATCH_PASS virtual actual reducer/transport gas+steer, released steering, focus loss and stale hold, explicit neutral resume, fresh touch; eight native ticks one sample, due-zero/invalid/throw/gap refusal, terminal latch 128 duplicates one matched delivery; host only, no physical touches/GPU claim")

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
