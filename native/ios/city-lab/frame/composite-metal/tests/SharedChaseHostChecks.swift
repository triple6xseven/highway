import Foundation

private struct SharedSource:Decodable {
    struct Patch:Decodable {let id,owner,offset,indexCount:Int,origin:[Float]}
    struct Row:Decodable {
        let tick,width,height:Int,dt:Double,reset,permitted:Bool
        let eye,clip:[Double]
        let uniform:[[Float]]?,materialAllowed:Bool?,patches:[Patch]?,models:[[Double]]?
    }
    struct Trace:Decodable {let name:String,start:CitySessionStart,rows:[Row],commands:[PassAssistCommand]}
    let pin,tree:String,valid,unsupported,views:Int,traces:[Trace]
}
@main enum SharedChaseHostChecks {
    @MainActor static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func run()throws {
        let args=CommandLine.arguments
        try CompositeFixture.require(args.count==10,"source fixture arguments")
        let fixture=try CompositeFixture(args:args),archive=try CityTileArchive.load(from:URL(fileURLWithPath:args[1]))
        let source=try JSONDecoder().decode(SharedSource.self,from:Data(contentsOf:URL(fileURLWithPath:args[9])))
        try CompositeFixture.require(source.pin==CityTileGrid.sourceRevision&&source.tree==CityTileGrid.sourceTree,"original source identity")
        let cache=fixture.binder.worldCache,window=try CompositeFixture.need(cache.admit(CityTileGrid.scopeIDs,lease:fixture.lease),"source window")
        let world:CityChaseWorld
        #if canImport(CryptoKit)
        world=try CityChaseWorld.open(archive:archive,cache:cache,window:window)
        #else
        world=try CityChaseWorld.openForHost(archive:archive,cache:cache,window:window,digest:StockTerrainFixture.digest)
        #endif
        let expectedPalms=try fixture.sourceCase("orbital").expected
        let palmByID=Dictionary(uniqueKeysWithValues:expectedPalms.map{($0.id,$0.matrix)})
        var views=0,steps=0,valid=0,unsupported=0,terrainRows=0,palmRows=0,vehicleRows=0,refused=0,clipMax=0.0,vehicleMax=0.0
        func check(_ got:[Double],_ want:[Double],_ label:String,maxError:inout Double,tolerance:Double=2e-8)throws {
            try CompositeFixture.require(got.count==want.count,label+" dimensions")
            for (a,b) in zip(got,want){let d=abs(a-b);maxError=max(maxError,d);try CompositeFixture.require(a.isFinite&&d<tolerance,"\(label) source error \(d)")}
        }
        func flat(_ columns:[SIMD4<Float>])->[Float]{columns.flatMap{[$0.x,$0.y,$0.z,$0.w]}}
        for (traceIndex,trace) in source.traces.enumerated() {
            let session=try CityVehicleSession(archive:archive,start:trace.start,referenceTrig:.node24LinuxX64),lease=session.lease
            let binding=try CityVehiclePoseBinding(session:session,lease:lease),camera=try CityChaseCamera(binding:binding,world:world)
            let shared=CitySharedChaseViewOwner(camera:camera,vehicle:binding,replay:fixture.replay),foreign=CitySharedChaseViewOwner(camera:camera,vehicle:binding,replay:fixture.replay)
            var previous:CitySharedChaseView?
            for row in trace.rows {
                while session.snapshot.ticks<row.tick{_=try session.step(trace.commands[session.snapshot.ticks],lease:lease);steps+=1}
                let frozen=session.snapshot,b=frozen.pose.body
                var callbacks=0
                let next:CityChaseFrame?
                do{next=try camera.sample(displaySeconds:row.dt,resetView:row.reset,width:row.width,height:row.height){dt,reset in
                    callbacks+=1;return try binding.sample(frozen,lease:lease,displaySeconds:dt,resetView:reset)
                }}catch CityChaseError.unavailableTile where !row.permitted{break}
                guard let next,row.permitted else{throw CompositeFixture.Failure("actual source Chase unavailable")}
                let pose=CityFramePose(tick:UInt64(frozen.ticks),x:b.x,y:b.altitude,z:b.z,heading:b.azimuth)
                func plan(_ pose:CityFramePose)throws->CityVisualReplayPlan {
                    let empty=try CompositeFixture.need(fixture.binder.frame(window:window,generation:fixture.replay.generation,pose:pose,visibleProjectedPixels:[:]),"native physical frame")
                    let visible=Dictionary(uniqueKeysWithValues:empty.physicalPalms.map{($0.id,100.0)})
                    let frame=try CompositeFixture.need(fixture.binder.frame(window:window,generation:fixture.replay.generation,pose:pose,visibleProjectedPixels:visible),"immutable frame")
                    return try CompositeFixture.need(fixture.replay.plan(frame:frame,sample:.init(tick:pose.tick,time:frozen.pose.time,hits:[:],reducedMotion:true)),"source replay")
                }
                let replayPlan=try plan(pose),view=try CompositeFixture.need(shared.admit(frame:next,plan:replayPlan,width:row.width,height:row.height),"current shared Chase")
                try CompositeFixture.require(callbacks==1&&session.snapshot==frozen,"single display sample, no physical mutation")
                try check(next.view.clip.flatMap{[$0.x,$0.y,$0.z,$0.w]},row.clip,"actual source clip",maxError:&clipMax)
                try CompositeFixture.require(view.eye==SIMD3(Float(next.view.eye.x),Float(next.view.eye.y),Float(next.view.eye.z))&&view.metalClip==next.view.metalClip,"one exact native eye and clip")
                views+=1
                let draw=try CompositeFixture.need(CityVehicleDrawAdmission.withAcceptedChase(binding:binding,shared:shared,view:view,width:row.width,height:row.height,{$0}),"genuine Chase vehicle")
                try CompositeFixture.require(draw.view.chaseViewID==view.id&&draw.view.reference == .qualifiedChase&&draw.view.eye==view.eye&&draw.view.projection==view.metalClip&&draw.snapshot==frozen&&draw.eyeBrake==SIMD4(view.eye.x,view.eye.y,view.eye.z,Float(next.pose.braking)),"identical car eye/clip/pose and optics")
                try CompositeFixture.require(draw.opaque.map(\.indices)==[0..<45948,45948..<48660,48660..<51372,51372..<54084,54084..<56796]&&draw.optical.indices==0..<4392&&draw.optical.model==draw.opaque[0].model,"original exact body wheel and optical ranges")
                if let models=row.models {
                    let actual=[next.pose.chassis]+draw.opaque.map(\.model)
                    try CompositeFixture.require(actual.count==models.count,"source model count")
                    for (g,w) in zip(actual,models){try check(g.columns,w,"source original model",maxError:&vehicleMax);vehicleRows+=1}
                }
                // Repeated same-epoch reads do not sample camera or physics.
                try CompositeFixture.require(try shared.withAccepted(view,width:row.width,height:row.height){$0.id==view.id}==true,"repeat accepted view")
                try CompositeFixture.require(try foreign.withAccepted(view,width:row.width,height:row.height){_ in true}==nil,"foreign shared owner")
                try CompositeFixture.require(try shared.withAccepted(view,width:row.width+1,height:row.height){_ in true}==nil,"different attachment dimensions")
                refused+=2
                if let previous {try CompositeFixture.require(try shared.withAccepted(previous,width:previous.width,height:previous.height){_ in true}==nil,"stale shared view");refused+=1}
                previous=view
                guard let uniformRows=row.uniform,let allowed=row.materialAllowed,let patches=row.patches else{throw CompositeFixture.Failure("missing original source material row")}
                let uniform:CityStockTerrainUniforms
                do{uniform=try CityStockTerrainUniforms(uniformRows)}catch CityStockTerrainError.unsupported where !allowed{unsupported+=1;continue}
                try CompositeFixture.require(allowed,"unqualified stock material unexpectedly admitted")
                let prepared=try CompositeFixture.need(CityCompositeAdmission.withAcceptedChase(shared:shared,view:view,sourceUniform:uniform,width:row.width,height:row.height){p,_,_ in p},"genuine scene Chase")
                try CompositeFixture.require(prepared.chaseViewID==draw.view.chaseViewID&&prepared.projection==draw.view.projection&&prepared.terrain.clip==draw.view.projection&&prepared.palmMaterial.eyeReach==SIMD4(view.eye.x,view.eye.y,view.eye.z,uniform.vectors[13].x),"one actual camera for terrain Palm and ZXC")
                try CompositeFixture.require(prepared.terrain.entries.count==patches.count&&prepared.physicalPalmIDs.count==12&&prepared.palms.count==12&&prepared.meshPayloadBytes==145696,"exact source draw set")
                for (p,w) in zip(prepared.terrain.entries,patches) {
                    try CompositeFixture.require(p.patch.id==w.id&&p.patch.owner==w.owner&&p.patch.offsetBytes==w.offset&&p.template.indexCount==w.indexCount&&[p.constants[4].x,p.constants[4].y]==w.origin&&Array(p.constants.prefix(4))==view.metalClip,"original patch geometry, placement and projection")
                    terrainRows+=1
                }
                for (id,m) in zip(prepared.palms.siteIDs,prepared.palms.models) {
                    var original=try CompositeFixture.need(palmByID[id],"actual intact original Palm")
                    // Source replay oracle's unwrapped Orbital witness has
                    // the same intact shape. Use original periodic image.
                    original[12]=Float(b.x+CityTileGrid.wrap(Double(original[12])-b.x));original[14]=Float(b.z+CityTileGrid.wrap(Double(original[14])-b.z))
                    try CompositeFixture.require(m.elements==original,"exact original intact Palm matrix");palmRows+=1
                }
                valid+=1
                if valid==1 {
                    var wrong=uniformRows;wrong[0][0]+=1
                    do{_=try CityCompositeAdmission.withAcceptedChase(shared:shared,view:view,sourceUniform:CityStockTerrainUniforms(wrong),width:row.width,height:row.height){_,_,_ in true};throw CompositeFixture.Failure("foreign material eye accepted")}
                    catch CityCompositeError.invalidView{refused+=1}
                    var wrongBrake=uniformRows;wrongBrake[9][0]=0.5
                    do{_=try CityCompositeAdmission.withAcceptedChase(shared:shared,view:view,sourceUniform:CityStockTerrainUniforms(wrongBrake),width:row.width,height:row.height){_,_,_ in true};throw CompositeFixture.Failure("foreign brake material accepted")}
                    catch CityCompositeError.invalidView{refused+=1}
                    let wrongPose=CityFramePose(tick:pose.tick+1,x:pose.x,y:pose.y,z:pose.z,heading:pose.heading)
                    try CompositeFixture.require(try shared.admit(frame:next,plan:plan(wrongPose),width:row.width,height:row.height)==nil,"different committed tick rejected")
                    do{_=try CityVehicleDrawAdmission.withAccepted(binding:binding,frame:next.pose,reference:.qualifiedChase,width:512,height:512){_ in true};throw CompositeFixture.Failure("direct forged Chase view")}
                    catch CityVehicleDrawError.invalidView{refused+=1}
                    let another=try CityVehiclePoseBinding(session:session,lease:lease)
                    try CompositeFixture.require(try CityVehicleDrawAdmission.withAcceptedChase(binding:another,shared:shared,view:view,width:row.width,height:row.height){_ in true}==nil,"foreign pose owner rejected")
                    refused+=2
                }
            }
            if traceIndex==source.traces.count-1,let previous {
                // Actual descriptor reinstallation retires the captured
                // replay. New descriptor must create a new shared owner;
                // subsequent cache lease retirement also invalidates it.
                try fixture.renewDescriptor()
                try CompositeFixture.require(try shared.withAccepted(previous,replay:fixture.replay,width:previous.width,height:previous.height){_ in true}==nil,"foreign replay owner rejected")
                try CompositeFixture.require(try shared.withAccepted(previous,width:previous.width,height:previous.height){_ in true}==nil,"retired descriptor generation rejected")
                let p=previous.plan.pose,frame=try CompositeFixture.need(fixture.binder.frame(window:window,generation:fixture.replay.generation,pose:p,visibleProjectedPixels:[:]),"fresh descriptor frame")
                let freshPlan=try CompositeFixture.need(fixture.replay.plan(frame:frame,sample:.init(tick:p.tick,time:session.snapshot.pose.time,hits:[:],reducedMotion:true)),"fresh replay plan")
                let freshOwner=CitySharedChaseViewOwner(camera:camera,vehicle:binding,replay:fixture.replay)
                let fresh=try CompositeFixture.need(freshOwner.admit(frame:previous.cameraFrame,plan:freshPlan,width:previous.width,height:previous.height),"fresh shared generation")
                try fixture.renewLease()
                try CompositeFixture.require(try freshOwner.withAccepted(fresh,width:fresh.width,height:fresh.height){_ in true}==nil,"retired world lease rejects shared view")
                refused+=3
            }
            if let previous {shared.invalidate();try CompositeFixture.require(try shared.withAccepted(previous,width:previous.width,height:previous.height){_ in true}==nil,"same-tick stage epoch invalidation");refused+=1}
            try camera.retire()
        }
        try CompositeFixture.require(views==source.views&&valid==source.valid&&unsupported==source.unsupported&&terrainRows==valid*16&&palmRows==valid*12&&vehicleRows>16000,"complete original source witness")
        print("CITY_SHARED_CHASE_HOST_PASS views=\(views) steps=\(steps) acceptedStockRows=\(valid) refusedStockRows=\(unsupported) terrainRows=\(terrainRows) palmMatrices=\(palmRows) vehicleModels=\(vehicleRows) refused=\(refused) maxClip=\(clipMax) maxVehicle=\(vehicleMax) actualAppleRequired")
    }
}
