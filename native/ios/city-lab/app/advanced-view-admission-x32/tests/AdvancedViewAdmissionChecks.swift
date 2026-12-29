import Foundation
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func check(_ yes:Bool,_ what:String)throws {if !yes{throw Failure(what)}}
private func require<T>(_ object:T?,_ what:String)throws->T {guard let o=object else{throw Failure(what)};return o}
private struct Witness:Decodable {
    struct Pose:Decodable {let direction,bearing,base,frontSpin,rearSpin:Double,matrices:[[Double]]}
    struct Camera:Decodable {let eye,target,view,glProjection,glClip:[Double],planes:[[Double]],boom:Double}
    struct Terrain:Decodable {let reach:Double,bins:[[[UInt32]]]}
    struct Row:Decodable {let tick,warp,width,height:Int,dt:Double,reset,supported:Bool,pose:Pose?,camera:Camera?,terrain:Terrain?}
    struct Trace:Decodable {let name:String,start:CitySessionStart,rows:[Row]}
    let pin,tree:String,traces:[Trace]
}
@main @MainActor enum AdvancedViewAdmissionChecks {
    typealias Look=ZxcAppearanceSelectionOwner.Snapshot
    typealias Binding=CityStageComposedSourceBinding<Look>
    struct Lane {
        let stage:CityPracticeStage,run:CityStageRun,binding:Binding
        let pose:CityAdvancedVehiclePoseBinding,poseRun:CityAdvancedVehiclePoseBinding.Run
        let camera:CityAdvancedChaseCamera,material:CityAdvancedClearMaterialOwner,admission:CityAdvancedViewAdmission
    }
    static func main(){do{try run()}catch{print("X32_ADMISSION_FAIL \(error)");exit(1)}}
    static func run()throws {
        let args=CommandLine.arguments
        try check(args.count==6,"expected exact source/legacy/advanced/composed/obstacles")
        let witness=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
        try check(witness.pin==CityTileGrid.sourceRevision&&witness.tree==CityTileGrid.sourceTree,"exact original source")
        let row=try require(witness.traces.first(where:{$0.name=="recover-orbital-stopped"&&$0.start == .orbital})?.rows.first,"actual first source")
        try check(row.tick==0&&row.warp==0&&row.dt==0&&row.reset&&row.supported,"exact controlled original sample")
        let expectedPose=try require(row.pose,"actual source pose"),expectedView=try require(row.camera,"actual source Chase"),expectedGround=try require(row.terrain,"actual source terrain")
        let legacy=try CityPracticeResourceBundle.load(root:URL(fileURLWithPath:args[2])),advanced=try CityPracticeAdvancedResourcesV1.load(root:URL(fileURLWithPath:args[3]))
        let resources=try CityComposedVisualResources.load(root:URL(fileURLWithPath:args[4]))
        let world=try CityAdvancedChaseWorld.load(terrain:resources.terrain,obstacleBytes:Data(contentsOf:URL(fileURLWithPath:args[5])))
        let physical=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let store=ZxcAccessoryKitStore("actual-look-owner-x32-host-test")
        let looks=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:1000)
        func open()throws->Lane {
            let stage=try CityPracticeStage.openQualifiedLocalRecoveryForHost(legacy.stageAssets,recoveryAssets:physical,start:.orbital,streamDigest:stream,digest:digest)
            let run=try stage.resume()
            let binding=try require(stage.openComposedSourceBinding(resource:resources,acceptsLook:looks.accepts),"actual Stage source binder")
            let pose=try stage.advancedPoseForX32Qualification(),poseRun=try pose.begin()
            let camera=CityAdvancedChaseCamera(binding:pose,world:world)
            let material=CityAdvancedClearMaterialOwner(camera:camera,appearance:looks)
            return .init(stage:stage,run:run,binding:binding,pose:pose,poseRun:poseRun,camera:camera,material:material,
                         admission:CityAdvancedViewAdmission(stage:stage,binding:binding,materialOwner:material))
        }
        let lane=try open()
        var lanes=[lane]
        defer{for lane in lanes{lane.admission.retire();try? lane.stage.retire()}}
        let initial=lane.stage.readout
        try check(try lane.stage.frame(reducedMotion:true)==nil && initial.visualAvailability == .unavailableAdvancedDynamics,
            "original advanced Stage remains unable to issue a live frame")
        func sample(_ lane:Lane)throws->CityAdvancedClearMaterialFrame {
            let camera=try require(lane.camera.sample(displaySeconds:row.dt,resetView:row.reset,width:row.width,height:row.height,
                reach:expectedGround.reach,mode:.stockReducedNoOptics,poseRun:lane.poseRun){
                    dt,reset in try lane.pose.sample(run:lane.poseRun,displaySeconds:dt,resetView:reset)
                },"actual accepted advanced camera")
            return try require(lane.material.sample(camera),"actual current advanced material")
        }
        func stamp(_ lane:Lane,_ mat:CityAdvancedClearMaterialFrame,viewID:UUID?=nil,materialID:UUID?=nil,
                   uniform:CityStockTerrainUniforms?=nil,look:Look?=nil)throws->Binding.Frame {
            let input=CityStageComposedInput(terrain:mat.camera.terrainInput,glClipColumns:mat.camera.view.glClip,
                material:uniform ?? mat.uniform,eco:true,reduced:true,quiet:true)
            // THIS HOST factory is the only substitute for the currently
            // unavailable genuine Stage -> advanced typed stamp. The source
            // pose/camera/material and binder/session are all actual.
            let receipt=try require(lane.stage.controlledComposedSourceForHost(binding:lane.binding,run:lane.run,
                input:input,viewID:viewID ?? mat.camera.id,materialID:materialID ?? mat.id,look:look ?? mat.look),
                "actual private Stage-controlled source receipt")
            return try require(lane.stage.resolveComposedSource(binding:lane.binding,receipt:receipt),"actual Stage binding")
        }
        let mat=try sample(lane),camera=mat.camera,p=camera.pose.pose
        func close(_ a:[Double],_ b:[Double])->Bool {
            a.count==b.count && zip(a,b).allSatisfy{abs($0.0-$0.1)<2e-10}
        }
        func words(_ columns:[SIMD4<Double>])->[Double]{columns.flatMap{[$0.x,$0.y,$0.z,$0.w]}}
        try check(close([p.direction,p.sceneBearing,p.verticalBase,p.frontSpin,p.rearSpin],
                        [expectedPose.direction,expectedPose.bearing,expectedPose.base,expectedPose.frontSpin,expectedPose.rearSpin]),
                  "actual source pose scalars")
        let models=[p.chassis,p.sprung,p.frontLeft,p.frontRight,p.rearLeft,p.rearRight]
        try check(expectedPose.matrices.count==models.count && zip(models,expectedPose.matrices).allSatisfy{close($0.0.columns,$0.1)},
                  "actual original source vehicle transforms")
        let v=camera.view
        try check(close([v.eye.x,v.eye.y,v.eye.z],expectedView.eye)&&close([v.target.x,v.target.y,v.target.z],expectedView.target)
            && close(words(v.view),expectedView.view)&&close(words(v.glProjection),expectedView.glProjection)
            && close(words(v.glClip),expectedView.glClip)&&abs(camera.boom-expectedView.boom)<2e-10,
            "actual original camera matrices")
        let frame=try stamp(lane,mat)
        let bins=frame.terrain.bins.map{$0.rows.map{[UInt32($0.patch),UInt32($0.owner),$0.worldXWord,$0.worldZWord]}}
        try check(bins==expectedGround.bins && frame.stamp.physicalOwner==camera.pose.physicalOwner
               && lane.stage.readout==initial,"original source selection and same actual physical owner")
        var rejected=0
        do {
            _=try lane.admission.prepareForProduction(frame:frame,material:mat)
            throw Failure("actual controlled source authorized production")
        } catch CityAdvancedViewPublicationGate.Failure.physicalDeviceEvidenceRequired {rejected+=1}
        let candidate=try require(lane.admission.prepare(frame:frame,material:mat),"typed exact candidate")
        try check(!candidate.productionAvailable && !CityAdvancedViewAdmission.productionAvailable,
            "candidate never authorizes production")
        var preparations=0
        let result=try lane.admission.withAccepted(candidate){ binding,accepted,current in
            try check(current(),"genuine current source scope")
            // Existing Stage holds the actual physical mutation guard; this
            // callback only prepares original CPU draw plans, no commands.
            try check(!lane.stage.pause(run:lane.run)&&lane.stage.advance(seconds:TickClock.stepSeconds,run:lane.run)==nil,
                "same Stage guarded from reentrant pause and advance")
            let ground=try CityTerrainContextDrawPlan(accepted.frame.terrain.bins,mesh:resources.terrain)
            try check(ground.batches.reduce(0){$0+$1.origins.count}==expectedGround.bins.flatMap{$0}.count&&current(),"actual current terrain plan")
            let moving=try require(binding.withAcceptedTraffic(accepted.frame){ authority,run,f in
                try CityTrafficComposedPlan(authority:authority,run:run,query:f.query,frame:f,
                    glClipColumns:accepted.glClipColumns,material:accepted.material,width:row.width,height:row.height,archive:resources.traffic)
            },"actual current traffic plan")
            try check(moving.isCurrent()&&current(),"actual current traffic")
            let uniforms=try CityStreetDrawUniforms(glClipColumns:accepted.glClipColumns,glViewColumns:accepted.glViewColumns,
                glProjectionColumns:accepted.glProjectionColumns,material:accepted.material,width:row.width,height:row.height,
                eye:.init(x:v.eye.x,y:v.eye.y,z:v.eye.z),eco:true,sourceReach:expectedGround.reach)
            let street=try require(binding.withAcceptedStreet(accepted.frame){ f in
                try CityStreetDrawPlan(mesh:resources.street,catalogue:resources.streetCatalogue,states:f.states,uniforms:uniforms)
            },"actual current street prepared")
            try check(street.glowKeys.count==40&&current(),"actual current street plan")
            preparations+=1;return true
        }
        try check(result==true&&preparations==1&&lane.stage.readout==initial,"one scoped current CPU draw preparation")
        try check(try lane.admission.withAccepted(candidate){_,_,_ in false}==nil,"one-shot candidate cannot encode again");rejected+=1
        try check(try lane.admission.prepare(frame:frame,material:mat)==nil,"same consumed Stage receipt cannot issue another candidate");rejected+=1

        enum Intentional:Error {case preparation}
        let failing=try require(lane.admission.prepare(frame:try stamp(lane,mat),material:mat),"candidate for throwing callback")
        do {
            _=try lane.admission.withAccepted(failing){_,_,current -> Bool in
                try check(current(),"current before deliberate preparation error")
                throw Intentional.preparation
            }
            throw Failure("actual callback throw swallowed")
        } catch Intentional.preparation {}
        try check(try lane.admission.withAccepted(failing){_,_,_ in false}==nil,"failed preparation cannot reuse candidate");rejected+=1
        try check(try lane.admission.prepare(frame:failing.frame,material:mat)==nil,"failed preparation cannot reuse Stage receipt");rejected+=1

        let wrongCamera=try stamp(lane,mat,viewID:UUID())
        try check(try lane.admission.prepare(frame:wrongCamera,material:mat)==nil,"wrong actual camera identity refused");rejected+=1
        let wrongMaterial=try stamp(lane,mat,materialID:UUID())
        try check(try lane.admission.prepare(frame:wrongMaterial,material:mat)==nil,"wrong actual material identity refused");rejected+=1
        var raw=mat.uniform.vectors.map{[$0.x,$0.y,$0.z,$0.w]}
        raw[3][0]=raw[3][0].nextDown
        let altered=try CityStockTerrainUniforms.clearHeliosFourTileChase(raw,sourceX:0,sourceZ:127)
        let wrongValues=try stamp(lane,mat,uniform:altered)
        try check(try lane.admission.prepare(frame:wrongValues,material:mat)==nil,"wrong raw source uniform denied even with correct IDs");rejected+=1

        // Two real same-numeric, independent native owners exist only as
        // a test negative. The prospective new live lane never creates one.
        let other=try open();lanes.append(other)
        let otherMat=try sample(other)
        try check(otherMat.camera.pose.pose.snapshot==mat.camera.pose.pose.snapshot &&
            otherMat.camera.pose.physicalOwner != mat.camera.pose.physicalOwner,"numeric snapshot equality is not native physical owner equality")
        let otherStampedHere=try stamp(lane,otherMat)
        let wrongAdmission=CityAdvancedViewAdmission(stage:lane.stage,binding:lane.binding,materialOwner:other.material)
        try check(try wrongAdmission.prepare(frame:otherStampedHere,material:otherMat)==nil,"same-numeric foreign native physical owner denied");rejected+=1

        let differentLookOwner=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:1000)
        let otherAppearance=CityAdvancedClearMaterialOwner(camera:lane.camera,appearance:differentLookOwner)
        let otherLook=try require(otherAppearance.sample(camera),"actual different Ashley owner same generation/descriptor")
        try check(otherLook.look.generation==mat.look.generation&&otherLook.look.prepared.descriptor==mat.look.prepared.descriptor,
                  "same numeric look generation/descriptor")
        let mismatched=try stamp(lane,otherLook,look:mat.look)
        let mismatchedAdmission=CityAdvancedViewAdmission(stage:lane.stage,binding:lane.binding,materialOwner:otherAppearance)
        try check(try mismatchedAdmission.prepare(frame:mismatched,material:otherLook)==nil,"foreign Ashley owner denied");rejected+=1

        let revoke=try require(lane.admission.prepare(frame:try stamp(lane,mat),material:mat),"candidate for synchronous cut")
        let revoked:Bool?=try lane.admission.withAccepted(revoke){_,_,current in
            try check(current(),"candidate current before local cut")
            lane.admission.invalidate()
            try check(!current(),"scope revocation immediate")
            return true
        }
        try check(revoked==nil,"post-callback cut refused");rejected+=1

        let a=try require(lane.admission.prepare(frame:try stamp(lane,mat),material:mat),"candidate for same-clock camera advance")
        let b=try sample(lane)
        try check(a.stamp.snapshot==b.camera.pose.pose.snapshot&&b.camera.id != mat.camera.id,"actual same-numeric new advanced camera")
        try check(try lane.admission.withAccepted(a){_,_,_ in true}==nil,"superseded actual camera/material denied");rejected+=1
        let next=try require(lane.admission.prepare(frame:try stamp(lane,b),material:b),"new actual same-clock camera accepted")
        let id=try lane.admission.withAccepted(next){_,_,current in try check(current(),"fresh exact source");return next.stamp.receiptID}
        try check(id==next.stamp.receiptID,"fresh one-shot qualification")
        try check(try lane.stage.frame(reducedMotion:true)==nil && lane.stage.readout==initial,
            "real advanced Stage untouched and still no live output")
        print("X32_ADVANCED_TYPED_ADMISSION_PASS actual source pose/camera/street/traffic/terrain owner, \(rejected) negatives, no Metal, no production Stage mint")
    }
}
