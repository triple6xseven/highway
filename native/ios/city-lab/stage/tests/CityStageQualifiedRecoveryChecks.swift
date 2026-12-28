import Foundation

private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ value:Bool,_ why:String)throws {if !value{throw Failure(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T {guard let value else{throw Failure("missing " + why)};return value}
private struct SourceOracle:Decodable {
    struct Trace:Decodable {
        struct Row:Decodable {let command:PassAssistCommand}
        struct Action:Decodable {let tick:Int}
        struct Blocked:Decodable {let tick:Int;let command:PassAssistCommand;let reason:String}
        let name:String,start:CitySessionStart,rows:[Row],recoveries:[Action],blocked:Blocked?
    }
    let sourceRevision,sourceTree:String,traces:[Trace]
}

/// Independent actual X26 source travel tape (its own SHA-bound fixture).
private struct AuthorityOracle:Decodable {
    struct Point:Decodable {
        let x,z,azimuth:Double,s:Double?,negativeZeroX,negativeZeroZ,negativeZeroAzimuth,negativeZeroS:Bool
        func matches(_ p:CityRecoveryPoint)->Bool {
            func same(_ a:Double,_ b:Double,_ neg:Bool)->Bool{a==b && (a==0 && a.sign == .minus)==neg}
            return same(p.x,x,negativeZeroX)&&same(p.z,z,negativeZeroZ)&&same(p.azimuth,azimuth,negativeZeroAzimuth)&&p.s==s&&((p.s==0&&p.s?.sign == .minus)==negativeZeroS)
        }
    }
    struct Snapshot:Decodable {
        struct Body:Decodable {let x,z,altitude,mx,mz,v,vx,azimuth,heading,yaw,slip,grade,bank,airPitch,kerbLift,longitudinal,lateral,yawRate,frontWheel,rearWheel:Double;let gear,roadPulse:Int;let reverse,roadSound:Bool}
        struct Floor:Decodable {let y,gx,gz:Double}
        struct Patch:Decodable {let words:[UInt32],ready:Bool,quiet:Double,time:Double?}
        let ticks,owner,warp,closePasses:Int,time,s,tank:Double,empty:Bool
        let body:Body,floor:Floor,patch:Patch,checkpoint:Point?,wall:CityWallHistory
    }
    struct Selection:Decodable {
        struct Query:Decodable {struct Ref:Decodable{let id:Int,kind:String,x,z:Double};let refs:[Ref]}
        let point:Point?,queries:[Query]
    }
    struct Trace:Decodable {
        struct Row:Decodable {let command:PassAssistCommand,expected:Snapshot,active:[Int]}
        struct Action:Decodable {let tick:Int,selection:Selection,before,after:Snapshot,active:[Int]}
        struct Transition:Decodable,Equatable {let beforeTick:Int,ids:[Int]}
        let name:String,start:CitySessionStart,initial:Snapshot,rows:[Row],action:Action,transitions:[Transition]
    }
    let sourceRevision,sourceTree:String,visualTileIDs,physicalTileIDs:[Int],traces:[Trace]
}

@main struct CityStageQualifiedRecoveryChecks {
    @MainActor static func main()throws {
        let a=CommandLine.arguments
        try require(a.count==10,"actual legacy/west/traffic/recover source, placement, descriptor, package, terrain, X26 authority arguments")
        func bytes(_ p:String)throws->Data {try Data(contentsOf:URL(fileURLWithPath:p))}
        func terrain(_ name:String)throws->Data {try Data(contentsOf:URL(fileURLWithPath:a[8]).appendingPathComponent(name))}
        let existing=try CityStageAssets(world:bytes(a[1]),placement:bytes(a[5]),palmDescriptor:bytes(a[6]),palmPackageRoot:URL(fileURLWithPath:a[7]),
            terrainManifest:terrain("TerrainManifest.json"),terrainVertices:terrain("TerrainVertices.bin"),terrainIndices:terrain("TerrainIndices.bin"),
            terrainVertexShader:terrain("TerrainVertex.glsl"),terrainFragmentShader:terrain("TerrainFragment.glsl"))
        let recovery=try CityStageQualifiedRecoveryAssets(world:bytes(a[2]),trafficRegistry:bytes(a[3]))
        let original=try JSONDecoder().decode(SourceOracle.self,from:bytes(a[4]))
        try require(original.sourceRevision==CityTileGrid.sourceRevision&&original.sourceTree==CityTileGrid.sourceTree&&original.traces.count==18,"original exact X24 source tape")
        let archive=try CityTileArchive(data:recovery.world,scope:.qualifiedWest)
        let registry=try CityTrafficRegistry(data:recovery.trafficRegistry)
        let east=CityTileGrid.scopeIDs,west=[169,170,187,188]
        let neutral=PassAssistCommand(steer:0,throttle:0,brake:0,handbrake:0,nitro:false)
        func digest(_ data:Data)throws->String{CityArchiveDigest.hex(data)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var data=Data();try read{data.append($0)};return try digest(data)}
        func open(_ start:CitySessionStart = .orbital,_ assets:CityStageQualifiedRecoveryAssets=recovery)throws->CityPracticeStage {
            try CityPracticeStage.openQualifiedLocalRecoveryForHost(existing,recoveryAssets:assets,start:start,streamDigest:stream,digest:digest)
        }
        func native(_ start:CitySessionStart)throws->CityVehicleSession {
            try CityVehicleSession(archive:archive,start:start,tiles:start == .trafficOncomingPass||start == .towerGraded ? west:east,
                referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
                trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
        }
        var ticks=0,actions=0,changes=0,westCenters=0,outsideFrames=0,insideFrames=0,missing=0,blocked=0,duplicates=0,foreign=0,stale=0,paused=0
        func same(_ stage:CityPracticeStage,_ owner:CityVehicleSession,_ label:String)throws {
            let read=stage.readout,body=owner.snapshot.pose.body
            try require(read.snapshot==owner.snapshot && read.physicsQualification == .qualifiedLocalRecovery,label+" same actual native feedback/source state")
            try require(read.physicsTileIDs==owner.tileIDs && read.physicsHeightBytes==4*CityTileGrid.tileBytes && read.visualTileIDs==east && read.visualHeightBytes==4*CityTileGrid.tileBytes,label+" actual physical residency")
            let inZone=east.contains(try CityTileGrid.owner(body.x,body.z))
            try require(read.visualAvailability==(inZone ? .unavailableAdvancedDynamics:.unavailableOutsideQualifiedZone),label+" advanced has no qualified visible frame")
            try require(try stage.frame(showPalms:true,reducedMotion:true)==nil && stage.frame(showPalms:false,reducedMotion:false)==nil,label+" advanced has no qualified visible frame")
            if inZone{insideFrames+=1}else{outsideFrames+=1;westCenters+=1}
        }
        // Negative source bytes: neither legacy data as six-tile nor same-
        // size changed source payload may mint an advanced stage.
        for bad in [CityStageQualifiedRecoveryAssets(world:existing.world,trafficRegistry:recovery.trafficRegistry),
                    CityStageQualifiedRecoveryAssets(world:recovery.world,trafficRegistry:Data(recovery.trafficRegistry.dropLast())+Data([0])),
                    CityStageQualifiedRecoveryAssets(world:Data(recovery.world.dropLast())+Data([0]),trafficRegistry:recovery.trafficRegistry)] {
            do{_=try open(.orbital,bad);throw Failure("corrupt qualified input admitted")}catch CityTileError.unsupportedSource{}catch CityTrafficError.unsupportedSource{}
        }
        let legacy=try CityPracticeStage.openForHost(existing,trig:.platform,streamDigest:stream,digest:digest)
        try require(legacy.readout.physicsQualification == .legacyFourTile && legacy.readout.visualAvailability == .qualifiedFourTile && legacy.readout.snapshot.trafficHistory==nil && legacy.readout.snapshot.checkpointHistory==nil,"default legacy platform stage silently opted in")
        let legacyFrame=try need(legacy.frame(reducedMotion:true),"existing legacy visual frame")
        let legacyRun=try legacy.resume()
        do{_=try legacy.recoveryPoint(run:legacyRun);throw Failure("legacy recovery authority enabled")}catch CityStageError.unsupportedRecovery{}
        do{try legacy.recover();throw Failure("legacy Recover enabled")}catch CityStageError.unsupportedRecovery{}
        try require(legacyFrame.readout.snapshot==legacy.readout.snapshot,"legacy immutable frame evidence")
        try legacy.retire()
        let other=try open(),otherRun=try other.resume()
        try require(try other.sampleLiveChase(legacyFrame,displaySeconds:.nan,resetView:false,width:0,height:0)==nil,"foreign old visual frame admitted into advanced lane")
        let otherIdentity=other.physicalOwnerForHost,otherLease=other.physicalLeaseForHost
        let otherReceipt=try need(other.recoveryPoint(run:otherRun),"foreign actual safe selection")
        for trace in original.traces {
            let stage=try open(trace.start),owner=try native(trace.start)
            let identity=stage.physicalOwnerForHost,lease=stage.physicalLeaseForHost
            do{_=try stage.recoveryPoint(run:otherRun);throw Failure("initial paused foreign selection enabled")}catch CityStageError.invalidTransition{}
            var run=try stage.resume(),action=0
            try same(stage,owner,trace.name+"/initial")
            // Actual foreign receipt cannot affect the real owner/clock.
            let initial=stage.readout
            do{_=try stage.recover(otherReceipt,run:run);throw Failure("foreign actual receipt admitted")}catch CityStageError.invalidTransition{}
            try require(stage.readout==initial,"foreign recovery changed stage");foreign+=1
            var oldReceipt=try? stage.recoveryPoint(run:run)
            func apply(_ at:Int)throws {
                while action<trace.recoveries.count && trace.recoveries[action].tick==at {
                    let before=stage.readout,oldRun=run
                    let s=try need(stage.recoveryPoint(run:run),trace.name+" real stage native selection")
                    let n=try need(owner.recoveryPoint(lease:owner.lease),trace.name+" independent native selection")
                    try require(s.selection==n.selection,"actual independently derived X24 safe point receipt")
                    // A request interrupted by actual focus loss must be
                    // renewed, even with no physics tick or pose change.
                    if action==0 {
                        try require(stage.pause(run:run,reason:.focusLost),"focus cut")
                        try owner.pause(lease:owner.lease)
                        do{_=try stage.recover(s,run:run);throw Failure("paused receipt admitted")}catch CityStageError.invalidTransition{}
                        try require(stage.readout.snapshot==before.snapshot,"pause changed native state");paused+=1
                        run=try stage.resume();try owner.resume(lease:owner.lease)
                        do{_=try stage.recover(s,run:run);throw Failure("focus-stale same-tick receipt admitted")}catch CityStageError.invalidTransition{}
                        stale+=1
                    }
                    let selected=try need(stage.recoveryPoint(run:run),"renewed exact safe point"),actual=try need(owner.recoveryPoint(lease:owner.lease),"renewed independent safe point")
                    try require(selected.selection==actual.selection,"renewed native safe selection mismatch")
                    // Held input must be retired; real native Recover keeps
                    // time, odometer, fuel and all X24 histories.
                    try require(stage.input(.init(steer:1,throttle:1,brake:0,handbrake:0,nitro:true),run:run),"old held raw control")
                    let result=try stage.recover(selected,run:run),expected=try owner.recover(actual,lease:owner.lease)
                    try require(stage.physicalOwnerForHost==identity && stage.physicalLeaseForHost==lease,"actual Recover must retain same owner and lease")
                    try require(result.snapshot==expected && result.snapshot.ticks==before.snapshot.ticks && result.snapshot.pose.time==before.snapshot.pose.time && result.snapshot.pose.s==before.snapshot.pose.s && result.snapshot.recoveryWarp==before.snapshot.recoveryWarp!+1,"actual same-owner Recover source state, no reset")
                    if trace.name=="recover-mirror-zero"{try require(result.snapshot.pose.body.x==0 && result.snapshot.pose.body.x.sign == .minus && result.snapshot.checkpointHistory?.point?.x.sign == .minus,"actual source signed-zero Recover preserved by stage")}
                    try require(result.phase == .paused(.recovered) && !stage.input(neutral,run:run) && stage.advance(seconds:TickClock.stepSeconds,run:run)==nil,"Recover must pause and revoke run")
                    try owner.pause(lease:owner.lease)
                    try same(stage,owner,trace.name+"/recover")
                    let cut=stage.readout
                    do{_=try stage.recover(selected,run:run);throw Failure("consumed stage recovery repeated")}catch CityStageError.invalidTransition{}
                    try require(stage.readout==cut,"duplicate mutated stage");duplicates+=1
                    run=try stage.resume();try owner.resume(lease:owner.lease)
                    try require(run != oldRun && stage.advance(seconds:0,run:oldRun)==nil,"real previous run revived")
                    do{_=try stage.recover(selected,run:run);throw Failure("consumed stage recovery resurrected after resume")}catch CityStageError.invalidTransition{}
                    actions+=1;action+=1
                }
            }
            try apply(0)
            for (i,row) in trace.rows.enumerated(){
                let before=owner.snapshot,x=before.pose.body.x,wanted=x < -105 ? west:x > -95 ? east:owner.tileIDs
                if owner.tileIDs != wanted{_=try owner.admit(wanted,lease:owner.lease);changes+=1}
                _=try owner.step(row.command,lease:owner.lease)
                let actual=try need(stage.advance(seconds:TickClock.stepSeconds,run:run,sampleInput:{row.command}),"actual stage tick")
                try require(actual.due==1 && actual.committed==1 && actual.discarded==0 && actual.readout.phase == .running,trace.name+" real stage tick committed")
                try same(stage,owner,trace.name+"/\(i+1)")
                try require(stage.physicalOwnerForHost==identity && stage.physicalLeaseForHost==lease,"physical window replacement recreated actual owner")
                ticks+=1
                if i==0,let old=oldReceipt{
                    do{_=try stage.recover(old,run:run);throw Failure("old-tick recovery admitted")}catch CityStageError.invalidTransition{}
                    oldReceipt=nil;stale+=1
                }
                try apply(i+1)
            }
            try require(action==trace.recoveries.count,"lost original Recover action")
            if trace.name=="recover-missing-gradient"||trace.name=="recover-missing-center" {
                let before=stage.readout
                for _ in 0..<2 {
                    do{let result=try stage.recoveryPoint(run:run);try require(result==nil,"missing source safety selected a replacement")}catch CityCheckpointError.missingTerrain{}
                    try require(stage.readout==before,"unavailable source selection mutated stage");missing+=1
                }
            }
            if let stop=trace.blocked {
                let before=stage.readout
                let r=try need(stage.advance(seconds:TickClock.stepSeconds,run:run,sampleInput:{stop.command}),"actual stage unsupported tick")
                let expected:CityStageRefusal
                switch stop.reason{case "lineLock":expected = .lineLock;case "rounded":expected = .wallRounded(428);case "ridge":expected = .ridge;case "flight":expected = .flight;default:throw Failure("unexpected source blocked reason")}
                try require(r.committed==0&&r.discarded==1&&r.readout.phase == .refused(expected)&&r.readout.snapshot==before.snapshot&&r.readout.snapshot.ticks+1==stop.tick,"actual source refusal atomic")
                do{_=try stage.recoveryPoint(run:run);throw Failure("refused state recovered via old owner")}catch CityStageError.invalidTransition{}
                blocked+=1
            }
            if case .running=stage.readout.phase {try require(stage.pause(run:run),"test pause before retirement")}
            let historical=stage.readout.snapshot
            try stage.retire()
            try require(stage.readout.phase == .retired&&stage.readout.snapshot==historical&&stage.readout.physicsHeightBytes==0&&stage.readout.visualHeightBytes==0&&stage.readout.visualAvailability == .retired && (try stage.frame())==nil,"actual physical and visual retirement")
            _=try owner.retire(lease:owner.lease)
        }
        try require(ticks==9686&&actions==13&&changes>0&&westCenters>0&&outsideFrames>0&&insideFrames>0&&missing==4&&blocked==4&&duplicates==13&&foreign==18&&stale>10&&paused>10,"actual X24 stage coverage \(ticks)/\(actions)/\(changes)/\(westCenters)/\(missing)/\(blocked)/\(foreign)/\(stale)")
        // Fresh Restart is separate from same-owner Recover, preserves the
        // explicit policy but resets source histories. No hidden switching.
        let previous=other.readout
        try require(other.pause(run:otherRun),"explicit restart pause")
        try other.restart()
        try require(other.readout.phase == .paused(.initial) && other.readout.physicsQualification == .qualifiedLocalRecovery && other.readout.snapshot.ticks==0 && other.readout.snapshot.recoveryWarp==0 && other.readout.snapshot==previous.snapshot,"explicit fresh canonical restart")
        try require(other.physicalOwnerForHost != otherIdentity && other.physicalLeaseForHost != otherLease,"explicit Restart must create a distinct owner and lease")
        let newRun=try other.resume()
        do{_=try other.recover(otherReceipt,run:newRun);throw Failure("old generation receipt revived after restart")}catch CityStageError.invalidTransition{}
        try other.retire()
        // Explicit Recover cuts the old input AND fractional scheduler
        // debt, not just receipt authority. Fresh resume begins neutral.
        let cut=try open(),cutOwner=try native(.orbital),cutRun=try cut.resume(),half=TickClock.stepSeconds/2
        let gas=PassAssistCommand(steer:1,throttle:1,brake:0,handbrake:0,nitro:true)
        try require(cut.input(gas,run:cutRun),"fresh input held before Recover")
        try require(cut.advance(seconds:half,run:cutRun)?.due==0,"prior fractional clock debt")
        let cutSelection=try need(cut.recoveryPoint(run:cutRun),"actual t0 stage selection"),nativeSelection=try need(cutOwner.recoveryPoint(lease:cutOwner.lease),"actual independent t0 selection")
        _=try cut.recover(cutSelection,run:cutRun);_=try cutOwner.recover(nativeSelection,lease:cutOwner.lease)
        let fresh=try cut.resume()
        try require(cut.advance(seconds:half,run:fresh)?.due==0,"Recover/resume old fractional debt leaked")
        try require(cut.advance(seconds:half,run:fresh)?.committed==1,"fresh physical neutral tick")
        _=try cutOwner.step(neutral,lease:cutOwner.lease)
        try require(cut.readout.snapshot==cutOwner.snapshot,"old held controls leaked after Recover")
        try cut.retire();_=try cutOwner.retire(lease:cutOwner.lease)
        // New source traces exercise the actual western car reaching tile
        // 169 before Recover, target back in tile170, then source re-entry
        // into the east physical window. The separate visual archive never
        // grants collision authority or a drawable on either side.
        let authority=try JSONDecoder().decode(AuthorityOracle.self,from:bytes(a[9]))
        try require(authority.sourceRevision==CityTileGrid.sourceRevision&&authority.sourceTree==CityTileGrid.sourceTree&&authority.visualTileIDs==east&&authority.physicalTileIDs==CityTileGrid.qualifiedWestIDs&&authority.traces.count==2,"exact X26 authority source identity")
        var seamTicks=0,seamActions=0,seamChanges=0,westToEast=0,gradient=0,sourceNumbers=0
        func sourceCompare(_ got:CitySessionSnapshot,_ expected:AuthorityOracle.Snapshot,_ label:String)throws {
            let p=got.pose,b=p.body,q=expected.body
            try require(got.ticks==expected.ticks&&p.time==expected.time&&got.recoveryWarp==expected.warp&&got.closePasses==expected.closePasses&&got.controls.assists.empty==expected.empty&&b.azimuth.isFinite&&p.gear==q.gear&&p.reverse==q.reverse&&got.patch.patchMemory.words==expected.patch.words&&got.patch.patchMemory.ready==expected.patch.ready&&got.patch.patchMemory.quiet==expected.patch.quiet&&got.patch.time==expected.patch.time&&(try CityTileGrid.owner(b.x,b.z))==expected.owner,label+" exact source identity/patch")
            try require(got.ground.kind == .terrain && got.ground.y==expected.floor.y && got.ground.gx==expected.floor.gx && got.ground.gz==expected.floor.gz && got.controls.assists.tank==expected.tank && got.wallHistory==expected.wall && b.roadPulse==q.roadPulse && b.roadSound==q.roadSound,label+" exact source selected ground, wall and clock history")
            if let source=expected.checkpoint,let actual=got.checkpointHistory?.point{try require(source.matches(actual),label+" exact source checkpoint point")}
            else{try require(expected.checkpoint==nil&&got.checkpointHistory?.point==nil,label+" exact source checkpoint presence")}
            let a=[p.s,got.controls.assists.tank,b.x,b.z,b.altitude,b.mx,b.mz,b.v,b.vx,b.azimuth,p.heading,p.yaw,p.slip,p.grade,p.bank,p.airPitch,b.kerbLift,p.longitudinal,p.lateral,p.yawRate,p.frontWheel,p.rearWheel,got.ground.y,got.ground.gx,got.ground.gz]
            let c=[expected.s,expected.tank,q.x,q.z,q.altitude,q.mx,q.mz,q.v,q.vx,q.azimuth,q.heading,q.yaw,q.slip,q.grade,q.bank,q.airPitch,q.kerbLift,q.longitudinal,q.lateral,q.yawRate,q.frontWheel,q.rearWheel,expected.floor.y,expected.floor.gx,expected.floor.gz]
            for (v,w) in zip(a,c){try require(v.isFinite&&abs(v-w)<=max(2e-12,abs(w)*2e-13),label+" independent original source number");sourceNumbers+=1}
        }
        for trace in authority.traces {
            let stage=try open(trace.start),owner=try native(trace.start),identity=stage.physicalOwnerForHost,lease=stage.physicalLeaseForHost
            var run=try stage.resume(),actualWindows=[AuthorityOracle.Trace.Transition]()
            try sourceCompare(stage.readout.snapshot,trace.initial,trace.name+" initial")
            for (i,row) in trace.rows.enumerated(){
                let before=stage.readout,oldOwner=owner.snapshot,x=oldOwner.pose.body.x,wanted=x < -105 ? west:x > -95 ? east:owner.tileIDs
                if owner.tileIDs != wanted{_=try owner.admit(wanted,lease:owner.lease)}
                _=try owner.step(row.command,lease:owner.lease)
                let next=try need(stage.advance(seconds:TickClock.stepSeconds,run:run,sampleInput:{row.command}),"X26 actual stage tick")
                try require(next.committed==1 && next.readout.physicsTileIDs==row.active && next.readout.physicsTileIDs==owner.tileIDs && next.readout.snapshot==owner.snapshot && stage.physicalOwnerForHost==identity && stage.physicalLeaseForHost==lease,trace.name+" actual source window and same owner")
                if before.physicsTileIDs != next.readout.physicsTileIDs{actualWindows.append(.init(beforeTick:i+1,ids:next.readout.physicsTileIDs));seamChanges+=1}
                try sourceCompare(next.readout.snapshot,row.expected,trace.name+" raw source \(i+1)")
                try require(try stage.frame(reducedMotion:true)==nil && next.readout.visualAvailability != .qualifiedFourTile,"advanced source window leaked visible frame")
                seamTicks+=1
                if i+1==trace.action.tick {
                    let current=stage.readout,action=trace.action
                    try sourceCompare(current.snapshot,action.before,trace.name+" before actual source action")
                    try require(current.physicsTileIDs==action.active && current.visualTileIDs==east,"independent source/visual residency")
                    let stageReceipt=try need(stage.recoveryPoint(run:run),"actual X26 stage selection"),nativeReceipt=try need(owner.recoveryPoint(lease:owner.lease),"independent X26 selection")
                    let point=try need(action.selection.point,"actual source selected point")
                    let found=stageReceipt.selection.point
                    try require(stageReceipt.selection==nativeReceipt.selection&&point.matches(found),"actual source safe target selected independently")
                    let tile=try CityTileGrid.owner(found.x,found.z)
                    if trace.name=="west-body-east-cached" {
                        try require(action.before.owner==169&&tile==170&&current.visualAvailability == .unavailableOutsideQualifiedZone,"source west body / in-zone target boundary")
                        westToEast+=1
                    }else{
                        // Both centers are in the old visual zone, but a
                        // genuine source competitive gradient needs tile169.
                        // Only the active physical west window owns it.
                        try require(action.before.owner==170&&tile==170&&action.selection.queries.flatMap(\.refs).contains{ $0.kind=="gradient"&&$0.id==169 }&&current.physicsTileIDs.contains(169) && !current.visualTileIDs.contains(169),"source target gradient cannot use visual-only archive")
                        gradient+=1
                    }
                    let reply=try stage.recover(stageReceipt,run:run),expected=try owner.recover(nativeReceipt,lease:owner.lease)
                    try require(reply.snapshot==expected&&reply.phase == .paused(.recovered)&&stage.physicalOwnerForHost==identity&&stage.physicalLeaseForHost==lease&&reply.visualAvailability == .unavailableAdvancedDynamics&&reply.visualTileIDs==east,"same source Recover no silent visual enable")
                    try sourceCompare(reply.snapshot,action.after,trace.name+" after actual source action")
                    try require(try stage.frame(reducedMotion:true)==nil,"new actual pose did not authenticate missing dynamics")
                    run=try stage.resume();seamActions+=1
                }
            }
            try require(actualWindows==trace.transitions,trace.name+" exact original physical before-tick transitions")
            try stage.retire();_=try owner.retire(lease:owner.lease)
        }
        try require(seamTicks==1485 && seamActions==2 && seamChanges==3 && westToEast==1 && gradient==1,"actual new X26 source authority coverage")
        print("CITY_STAGE_X26_SOURCE_AUTHORITY_PASS rawTicks=\(seamTicks) actualRecover=\(seamActions) transitions=\(seamChanges) westToEast=\(westToEast) gradient=\(gradient) sourceNumbers=\(sourceNumbers); visual frames denied before/after, no GPU/app proof")
        print("CITY_STAGE_QUALIFIED_RECOVERY_PASS rawTicks=\(ticks) sourceRecoveries=\(actions) windowChanges=\(changes) westCenters=\(westCenters) visualInsideRefusals=\(insideFrames) visualOutsideRefusals=\(outsideFrames) sourceMissing=\(missing) sourceBlocked=\(blocked) duplicate=\(duplicates) foreign=\(foreign) stale=\(stale) paused=\(paused); actual independent native source comparison, no GPU/app/physical-device proof")
    }
}
