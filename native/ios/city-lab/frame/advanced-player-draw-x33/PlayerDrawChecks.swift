import Foundation
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ value:Bool,_ what:String)throws {if !value{throw Fail(what)}}
private func need<T>(_ value:T?,_ what:String)throws->T {guard let value else{throw Fail(what)};return value}
private struct Physical:Decodable {
    struct Expected:Decodable {let ticks:Int;let pose:CityMotionPose;let recoveryWarp:Int}
    struct Row:Decodable {let command:PassAssistCommand,expected:Expected}
    struct Recover:Decodable {
        struct Point:Decodable {let x,z,azimuth:Double,s:Double?}
        struct Selection:Decodable {let point:Point?}
        let tick:Int,selection:Selection,before,after:Expected
    }
    struct Blocked:Decodable {let tick:Int,command:PassAssistCommand,reason:String}
    struct Trace:Decodable {let name:String,start:CitySessionStart,initial:Expected,rows:[Row],recoveries:[Recover],blocked:Blocked?}
    let sourceRevision,sourceTree:String,traces:[Trace]
}
private struct Original:Decodable {
    struct Row:Decodable {
        struct Camera:Decodable {let permitted:Bool,eye,glClip:[Double]?}
        struct Pose:Decodable {let braking:Double,matrices:[[Double]]}
        let tick,warp:Int,time:Double,phase:String,dt:Double?,width,height:Int?,reset:Bool?,supported:Bool
        let camera:Camera?,pose:Pose?
    }
    struct Trace:Decodable {let name:String,start:CitySessionStart,rows:[Row]}
    let pin,tree,sourceDigest:String,traces:[Trace]
}
private struct Sidecar:Decodable {
    struct Part:Decodable {let firstVertex,vertexCount,firstIndex,indexCount:Int}
    struct Group:Decodable {let kind,firstVertex,vertexCount,firstIndex,indexCount:Int}
    struct Stock:Decodable {let paintHex,rimHex:String,paintLinear,rimLinear:[Double]}
    struct Opaque:Decodable {let parts:[Part]}
    struct Optical:Decodable {let groups:[Group];let indices:[UInt32];let attributes:[[Float]]}
    let sourceRevision:String,vehicleId:Int,stock:Stock,opaque:Opaque,optical:Optical
}
@main private enum PlayerDrawChecks {
    struct Stats {var ticks=0,warps=0,samples=0,plans=0,outside=0,blocked=0,words=0,matrixWords=0,negative=0,exactFloat=0;var maxMatrix=0.0,maxFloat:Float=0}
    @MainActor static func fresh(_ start:CitySessionStart,_ archive:CityTileArchive,_ registry:CityTrafficRegistry)throws->CityVehicleSession {
        let tiles=(start == .trafficOncomingPass || start == .towerGraded) ? [169,170,187,188]:CityTileGrid.scopeIDs
        return try CityVehicleSession(archive:archive,start:start,tiles:tiles,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,
               streetPolicy:.qualifiedLocalProps,trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,
               checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
    }
    @MainActor static func checkState(_ native:CitySessionSnapshot,_ source:Physical.Expected)throws{
        try require(native.ticks==source.ticks&&native.pose.time==source.pose.time&&native.recoveryWarp==source.recoveryWarp,"actual same physical source")
        let a=native.pose.body,b=source.pose.body
        try require(abs(a.x-b.x)<2e-8&&abs(a.z-b.z)<2e-8&&abs(a.altitude-b.altitude)<2e-8,"actual source body")
    }
    @MainActor static func checkPlan(_ plan:CityAdvancedPlayerDrawPlan,source:Original.Row,receipt:CityAdvancedClearMaterialFrame,stats:inout Stats)throws{
        let d=plan.draw,c=receipt.camera,p=try need(source.pose,"actual source matrices"),camera=try need(source.camera,"actual source camera")
        try require(plan.cameraID==c.id&&plan.materialID==receipt.id&&plan.poseID==c.pose.id&&plan.physicalOwner==c.pose.physicalOwner&&plan.displaySeconds==c.displaySeconds,"same exact current pose/view/look source identity")
        try require(d.resource == .stock&&d.resource.bufferBytes==1_415_328&&d.uniformBytes==1_056,"exact original stock resource and ABI")
        try require(plan.opaqueRanges==[0..<45_948,45_948..<48_660,48_660..<51_372,51_372..<54_084,54_084..<56_796]&&plan.opticalRange==0..<4_392,"authored opaque and optic index order")
        try require(d.opaque.map(\.part)==[.body,.frontLeft,.frontRight,.rearLeft,.rearRight]&&d.optical.part == .optics&&d.optical.model==d.opaque[0].model,"actual stock body/optical group transform")
        try require(d.view.chaseViewID==c.id&&d.view.width==c.width&&d.view.height==c.height&&d.snapshot==c.pose.pose.snapshot,"actual player view source dimensions and snapshot")
        let packed=c.view.glClip.map{SIMD4(Float($0.x),Float($0.y),Float($0.z),Float($0.w))}
        try require(d.view.projection==packed,"original GL clip not preconverted before shared shader")
        let refClip=try need(camera.glClip,"source GL clip"),refEye=try need(camera.eye,"source eye")
        let actual=d.view.projection.flatMap{[$0.x,$0.y,$0.z,$0.w]}+[d.eyeBrake.x,d.eyeBrake.y,d.eyeBrake.z,d.eyeBrake.w]
        let wanted=(refClip+refEye+[p.braking]).map(Float.init)
        try require(actual.count==20&&wanted.count==20,"source uniform ABI")
        for (x,y) in zip(actual,wanted){
            let err=abs(x-y);stats.maxFloat=max(stats.maxFloat,err);stats.words+=1
            if x.bitPattern==y.bitPattern{stats.exactFloat+=1}
            try require(x.isFinite&&err<=max(2e-6,y.ulp*2),"source player clip/eye/brake mismatch")
        }
        let sourceMatrices=Array(p.matrices.dropFirst())+[p.matrices[1]]
        try require(sourceMatrices.count==6,"source original wheel/body matrix count")
        for (actual,expected) in zip(d.opaque.map(\.model)+[d.optical.model],sourceMatrices){
            try require(expected.count==16,"source matrix size")
            for (x,y) in zip(actual.columns,expected){let err=abs(x-y);stats.maxMatrix=max(stats.maxMatrix,err);stats.matrixWords+=1
                try require(x.isFinite&&err<2e-8,"source player body/wheel/optics matrix mismatch")}
        }
        try require(d.opaque.map(\.offsetBytes)==[0,183792,194640,205488,216336]&&d.optical.offsetBytes==0,"actual UInt32 draw byte offsets")
    }
    @MainActor static func main() {
        do{try run()}catch{print("X33_PLAYER_PLAN_FAIL: \(error)");exit(1)}
    }
    @MainActor static func run()throws {
        let a=CommandLine.arguments;try require(a.count==9,"raw source, pose frame source, advanced registry folder, legacy assets, context root, obstacle pack, base, sidecar")
        func data(_ i:Int)throws->Data{try Data(contentsOf:URL(fileURLWithPath:a[i]))}
        let native=try data(1),sourceBytes=try data(2)
        try require(CityArchiveDigest.hex(native)=="02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7"&&CityArchiveDigest.hex(sourceBytes)=="af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e","exact original source tape seals")
        let d=JSONDecoder(),physical=try d.decode(Physical.self,from:native),source=try d.decode(Original.self,from:sourceBytes)
        try require(source.pin==physical.sourceRevision&&source.tree==physical.sourceTree&&source.sourceDigest==CityArchiveDigest.hex(native)&&physical.traces.map(\.name)==source.traces.map(\.name),"source trace identity")
        let adv=URL(fileURLWithPath:a[3]),west=try CityTileArchive(data:Data(contentsOf:adv.appendingPathComponent("terrain-west.json")),scope:.qualifiedWest),registry=try CityTrafficRegistry(data:Data(contentsOf:adv.appendingPathComponent("traffic-registry.json")))
        let terrain=try CityTerrainVisualResource.load(contextRoot:URL(fileURLWithPath:a[5]),cityAssetsRoot:URL(fileURLWithPath:a[4]))
        let world=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:data(6))
        let resource=CityVehicleDrawResource.stock,base=try data(7),side=try data(8)
        try require(CityArchiveDigest.hex(base)==resource.baseSHA256&&CityArchiveDigest.hex(side)==resource.sidecarSHA256,"exact same existing stock resources")
        let sc=try d.decode(Sidecar.self,from:side)
        try require(sc.sourceRevision==resource.sourceRevision&&sc.vehicleId==31&&sc.stock.paintHex=="C2CBD8"&&sc.stock.rimHex=="FFFFFF"&&sc.stock.rimLinear==[1,1,1],"exact authored stock paint/rim identity")
        try require(sc.opaque.parts.map{$0.firstIndex..<($0.firstIndex+$0.indexCount)}==[CityVehiclePoseAsset.bodyIndices,CityVehiclePoseAsset.frontLeft,CityVehiclePoseAsset.frontRight,CityVehiclePoseAsset.rearLeft,CityVehiclePoseAsset.rearRight]&&sc.optical.groups.map{$0.kind}==[1,2]&&sc.optical.groups.map{$0.indexCount}==[2736,1656],"sealed stock material group partition")
        // Original source order verified separately against real Three indexed
        // corners; digest independent from the Swift reorder implementation.
        func indexHash(_ words:[UInt32])->String {
            let le=words.map{$0.littleEndian}
            return le.withUnsafeBytes{CityArchiveDigest.hex(Data($0))}
        }
        let restored=try CityVehicleDrawPlan.originalOpticalIndices(sc.optical.indices)
        let refRuns:[Range<Int>]=[0..<1968,2736..<3564,1968..<2736,3564..<4392]
        let expected=refRuns.flatMap{Array(sc.optical.indices[$0])}
        try require(restored==expected&&restored.count==4392&&zip(restored,sc.optical.indices).filter{$0.0 != $0.1}.count==1596&&indexHash(restored)=="a9b23c9e9870b951c6b0507fa4d8c490ad63dae9eebd09e4da1383ffbd9e9125","exact original optical triangle order after omitted halo0")
        // Peer source verifier independently obtained these 4392 * 3 Float32
        // words directly from the actual original Three optical indexed mesh.
        try require(sc.optical.attributes.count==903&&sc.optical.attributes.allSatisfy{$0.count==10},"sealed optical attribute shape")
        let sourceCorners=restored.flatMap{sc.optical.attributes[Int($0)].prefix(3).map(\.bitPattern)}
        try require(sourceCorners.count==13176&&indexHash(sourceCorners)=="204163b3494a0b178783070d1b62fe1baa7613881e5ea5666e21b159e6803fe7","actual original Three optical indexed XYZ words")
        try require(indexHash(sc.optical.indices)=="3540ca4ee067059dc9f8a21ee995ae7b5f0d6851790571db9901d47cb7252837","legacy immutable grouped optical index words unchanged")
        do{_=try CityVehicleDrawPlan.originalOpticalIndices(Array(sc.optical.indices.dropLast()));throw Fail("incomplete optical source accepted")}catch CityVehicleDrawError.invalidResource{}
        var corrupt=sc.optical.indices;corrupt[0]=903
        do{_=try CityVehicleDrawPlan.originalOpticalIndices(corrupt);throw Fail("foreign optical vertex accepted")}catch CityVehicleDrawError.invalidResource{}
        print("X33_PLAYER_OPTICAL_ORDER_PASS words=4392 reorderedWords=1596 originalRunIndexSHA=a9b23c9e9870b951c6b0507fa4d8c490ad63dae9eebd09e4da1383ffbd9e9125 oldGroupedIndexSHA=3540ca4ee067059dc9f8a21ee995ae7b5f0d6851790571db9901d47cb7252837 originalIndexedXYZSHA=204163b3494a0b178783070d1b62fe1baa7613881e5ea5666e21b159e6803fe7 omittedHalo0=24")
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),kit=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.signatureKit())
        let store=ZxcAccessoryKitStore("x33-player-authenticated-stock-host-fixture")
        var stats=Stats()
        for (trace,original) in zip(physical.traces,source.traces) {
            let session=try fresh(trace.start,west,registry),pose=try CityAdvancedVehiclePoseBinding(session:session,lease:session.lease),camera=CityAdvancedChaseCamera(binding:pose,world:world)
            let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:200),material=CityAdvancedClearMaterialOwner(camera:camera,appearance:appearance)
            let foreign=CityAdvancedClearMaterialOwner(camera:camera,appearance:appearance)
            var run=try pose.begin(),index=0,actionIndex=0,lastCamera:CityAdvancedChaseFrame?,lastPlan:CityAdvancedPlayerDrawPlan?,lastMaterial:CityAdvancedClearMaterialFrame?
            func consume(_ phase:String)throws {
                while index<original.rows.count {
                    let ref=original.rows[index]
                    if ref.phase != phase || ref.tick != session.snapshot.ticks || ref.warp != session.snapshot.recoveryWarp{break}
                    try require(ref.supported,"unsupported attempted step is not a displayed pose")
                    let dt=try need(ref.dt,"source display dt"),w=try need(ref.width,"source width"),h=try need(ref.height,"source height")
                    let before=session.snapshot,prior=lastPlan,oldMaterial=lastMaterial
                    let cam=try need(camera.sample(displaySeconds:dt,resetView:lastCamera==nil,width:w,height:h,reach:292+172*0.08,poseRun:run){d,r in try pose.sample(run:run,displaySeconds:d,resetView:r)},"actual advanced source camera")
                    if let prior{try require(!prior.matches(materialOwner:material),"superseded actual camera plan accepted");stats.negative+=1}
                    if let oldMaterial{try require(try CityAdvancedPlayerDrawPlan.prepare(materialOwner:material,frame:oldMaterial)==nil,"old actual material plan accepted");stats.negative+=1}
                    let b=before.pose.body,inRegion=b.x>=(-120) && b.x<120 && b.z>=0 && b.z<240
                    if inRegion {
                        let current=try need(material.sample(cam),"actual current stock material"),plan=try need(CityAdvancedPlayerDrawPlan.prepare(materialOwner:material,frame:current),"current typed player plan")
                        try checkPlan(plan,source:ref,receipt:current,stats:&stats)
                        try require(plan.matches(materialOwner:material) && !plan.matches(materialOwner:foreign),"actual stock look/source owner")
                        try require(try CityAdvancedPlayerDrawPlan.prepare(materialOwner:foreign,frame:current)==nil,"foreign material owner")
                        lastMaterial=current;lastPlan=plan;stats.plans+=1;stats.negative+=1
                    }else {
                        do{_=try material.sample(cam);throw Fail("unsupported western material accepted")}
                        catch CityAdvancedClearMaterialError.unsupportedRegion{}
                        lastMaterial=nil;lastPlan=nil;stats.outside+=1
                    }
                    try require(session.snapshot==before,"source player preparation mutated physics or visual clock")
                    lastCamera=cam;stats.samples+=1;index+=1
                }
            }
            func actions()throws {
                while actionIndex<trace.recoveries.count&&trace.recoveries[actionIndex].tick==session.snapshot.ticks{
                    try consume("beforeRecover");let action=trace.recoveries[actionIndex],prior=lastPlan
                    try checkState(session.snapshot,action.before)
                    let receipt=try need(session.recoveryPoint(lease:session.lease),"actual source Recover receipt"),target=try need(action.selection.point,"source target")
                    try require(receipt.selection.point.x==target.x&&receipt.selection.point.z==target.z&&receipt.selection.point.azimuth==target.azimuth&&receipt.selection.point.s==target.s,"same independent actual Recover selection")
                    _=try session.recover(receipt,lease:session.lease);try checkState(session.snapshot,action.after);stats.warps+=1
                    if let prior{try require(!prior.matches(materialOwner:material),"actual same-clock Recover old player plan");stats.negative+=1}
                    try camera.invalidateFrame();try pose.invalidate();run=try pose.begin();try material.invalidateFrame()
                    actionIndex+=1;try consume("afterRecover")
                }
            }
            try checkState(session.snapshot,trace.initial);try consume("initial");try actions()
            for row in trace.rows{
                let x=session.snapshot.pose.body.x,wanted=x < -105 ? [169,170,187,188]:x > -95 ? CityTileGrid.scopeIDs:session.tileIDs
                if wanted != session.tileIDs{_=try session.admit(wanted,lease:session.lease)}
                try checkState(session.step(row.command,lease:session.lease),row.expected);stats.ticks+=1
                try consume("step");try consume("repeat");try actions()
            }
            if let stop=trace.blocked{
                let before=session.snapshot
                do{_=try session.step(stop.command,lease:session.lease);throw Fail("unsupported original step admitted")}
                catch CityWallError.unsupportedRounded{try require(stop.reason=="rounded","source rounded")}
                catch CityMotionError.unsupportedRidge{try require(stop.reason=="ridge","source ridge")}
                catch CityMotionError.unsupportedFlight{try require(stop.reason=="flight","source flight")}
                catch CityControlsError.unsupportedLineLock{try require(stop.reason=="lineLock","source line lock")}
                try require(session.snapshot==before,"attempted blocked source state changed")
                try material.invalidateFrame();if let lastPlan{try require(!lastPlan.matches(materialOwner:material),"blocked Stage cut retained plan")}
                while index<original.rows.count&&original.rows[index].phase=="blocked"{try require(!original.rows[index].supported,"fabricated blocked draw");index+=1;stats.blocked+=1}
            }
            try require(index==original.rows.count&&actionIndex==trace.recoveries.count,"full actual source replay "+trace.name)
            let end=session.snapshot
            try material.retire();if let lastPlan{try require(!lastPlan.matches(materialOwner:material),"retired material draw retained")}
            try camera.retire();try pose.retire();try appearance.retire();try foreign.retire();try require(session.snapshot==end,"player source retirement changed physics")
            _=try session.retire(lease:session.lease)
        }
        // Real Ashley stock A -> B -> A. A pending selection does not
        // change accepted stock; committed kit removes authority, and
        // reequipping identical stock never resurrects old source frame.
        let s=try fresh(.orbital,west,registry),pose=try CityAdvancedVehiclePoseBinding(session:s,lease:s.lease),run=try pose.begin(),cam=CityAdvancedChaseCamera(binding:pose,world:world)
        let look=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:200),owner=CityAdvancedClearMaterialOwner(camera:cam,appearance:look)
        func next(_ reset:Bool=false)throws->CityAdvancedChaseFrame{
            try need(cam.sample(displaySeconds:0,resetView:reset,width:896,height:414,reach:292+172*0.08,poseRun:run){d,r in try pose.sample(run:run,displaySeconds:d,resetView:r)},"actual accepted camera")
        }
        let initial=try need(owner.sample(next(true)),"stock A source"),old=try need(CityAdvancedPlayerDrawPlan.prepare(materialOwner:owner,frame:initial),"stock A plan")
        let b=try look.request(kit,store:store),pending=try need(look.prepare(b,projectedPixels:200),"pending B")
        try require(old.matches(materialOwner:owner),"pending kit unexpectedly changed stock")
        _=try need(look.commit(pending),"actual B commit")
        try require(!old.matches(materialOwner:owner)&&((try CityAdvancedPlayerDrawPlan.prepare(materialOwner:owner,frame:initial))==nil),"committed nonstock reused old stock draw")
        do{_=try owner.sample(next());throw Fail("nonstock source created material")}catch CityAdvancedClearMaterialError.unsupportedLook{}
        let aTicket=try look.request(stock,store:store),aPlan=try need(look.prepare(aTicket,projectedPixels:200),"new stock")
        _=try need(look.commit(aPlan),"new stock A commit")
        let now=try need(owner.sample(next()),"new stock current"),freshPlan=try need(CityAdvancedPlayerDrawPlan.prepare(materialOwner:owner,frame:now),"new stock plan")
        try require(freshPlan.matches(materialOwner:owner) && !old.matches(materialOwner:owner) && freshPlan.materialID != old.materialID,"same-code A->B->A revived stale player plan")
        try owner.retire();try cam.retire();try pose.retire();try look.retire();_=try s.retire(lease:s.lease)
        try require(stats.ticks==9686&&stats.warps==13&&stats.samples==3080&&stats.blocked==4&&stats.plans>2000&&stats.outside>0&&stats.words==stats.plans*20&&stats.matrixWords==stats.plans*96,"actual complete source scope and model plan")
        print("X33_PLAYER_PLAN_PASS ticks=\(stats.ticks) Recover=\(stats.warps) sourceSamples=\(stats.samples) stockPlans=\(stats.plans) outside=\(stats.outside) blocked=\(stats.blocked) matrixWords=\(stats.matrixWords) uniformWords=\(stats.words) exactFloat=\(stats.exactFloat) maxMatrixAbs=\(stats.maxMatrix) maxFloatAbs=\(stats.maxFloat) staleForeignRefusals=\(stats.negative) actual stock look A/B/A; no GPU or live material-art parity")
    }
}
