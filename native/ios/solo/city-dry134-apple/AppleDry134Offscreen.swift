import Foundation
import Metal

private enum DryAppleFailure:Error {case message(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw DryAppleFailure.message(what)}}
private func nonnil<T>(_ t:T?,_ what:String)throws->T {guard let t else{throw DryAppleFailure.message(what)};return t}
private struct DryOriginalRoute:Decodable {
    struct State:Decodable {let x,z,y,a,mx,mz,yaw,s:Double,owner:Int;let gear:Int;let reverse,airborne:Bool;let ground:String;let hits,streetTotal,trafficDestroyed,closePasses:Int;let streetActive:[Int]}
    struct Row:Decodable {let command:PassAssistCommand,state:State;let sourceFootprint:[Int]}
    let label,sourceRevision,sourceTree:String;let sourceNoTravel:Bool;let rows:[Row]
}
private struct ExpectedSource:Decodable {
    let tick,owner,width,height:Int;let x,z:Double;let eye:[Double],planes,clip:[[Double]],palette:[Float]
    let pineIDs:[Int],pineWords:[[UInt32]],facades:[[Int]],required:[Int]
}
@main @MainActor enum AppleDry134Offscreen {
    struct Targets {
        let w,h,row:Int,color,depth:MTLTexture,readback,depthReadback:MTLBuffer
    }
    struct Capture {
        let color,depth:[UInt32],draws:[Int],pine:CityDry134PineMetal.Receipt?,cpuMS,gpuMS:Double
        func same(_ o:Self)->Bool{color==o.color&&depth==o.depth&&draws==o.draws&&pine==o.pine}
    }
    static func main()throws {
        let a=CommandLine.arguments
        try need(a.count==7,"resources, dry assets, original pine physical seal, alternate tape, macOS metallibs, results")
        let root=URL(fileURLWithPath:a[1]),dryAssets=URL(fileURLWithPath:a[2]),physicalLedger=URL(fileURLWithPath:a[3]),routeURL=URL(fileURLWithPath:a[4]),libs=URL(fileURLWithPath:a[5]),out=URL(fileURLWithPath:a[6],isDirectory:true)
        try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        let device=try nonnil(MTLCreateSystemDefaultDevice(),"actual Apple device"),queue=try nonnil(device.makeCommandQueue(),"one actual command queue")
        var libraries=[String:MTLLibrary]()
        for n in ["Terrain","Buildings","Traffic","Street","Skyline","Player","Sky","Palm","Parked","Landmarks","BuildingGlow","BiomeAir","default"]{libraries[n]=try device.makeLibrary(URL:libs.appendingPathComponent(n+".metallib"))}
        @MainActor func library(_ n:String)throws->MTLLibrary{try nonnil(libraries[n],"authenticated compiled \(n) shader library")}
        let composedRoot=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true),resources=try CityComposedVisualResources.load(root:composedRoot),legacy=try CityPracticeResourceBundle.load(root:composedRoot.appendingPathComponent("CityPracticeAssets"))
        let domain=CityExpandedWorldDomain.observed134,old=CityExpandedWorldDomain.extended48
        try need(domain.available&&CityExpandedWorldDomain.product==old&&CityTileGrid.asterionSceneIDs==old.tileIDs,"shipping selection still old48")
        let physical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:domain,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        try need(physical.matchedCollisionReceipt != nil,"actual original matched source receipt")
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings"))
        let prior=root.appendingPathComponent("CityAsterionFacadePrior"),expanded=root.appendingPathComponent("CityAsterionFacades")
        let oldFacades=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:prior,asterionRoot:expanded)
        let facades=try CityHeliosFacadeSupplement.loadDry134(base:base,priorRoot:prior,asterionRoot:expanded,dryRoot:dryAssets.appendingPathComponent("facade-assets"))
        try need(oldFacades.ranges.count==177&&facades.ranges.count==188&&facades.dry134SourceAvailable,"exact 11 additional original facade leaves")
        for r in oldFacades.ranges{try need(facades.ranges.first(where:{$0.id==r.id})==r,"old facade byte offset unchanged")}
        let skyRoot=root.appendingPathComponent("CityAdvancedSkyX33"),sky=try CityAdvancedSkyGeometry.load(positions:Data(contentsOf:skyRoot.appendingPathComponent("SkyPositions.bin")),indices:Data(contentsOf:skyRoot.appendingPathComponent("SkyIndices.bin")))
        let horizon=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline"))
        let palms=try Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),parked=try Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin"))
        let placements=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements")),palmPack=try CityAdvancedPalmMetal.loadPack(palmDescriptor:legacy.stageAssets.palmDescriptor,packageRoot:legacy.stageAssets.palmPackageRoot)
        let obstacle=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json")),landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json"))),glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let decoration=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        let lookRoot=root.appendingPathComponent("ZxcAppearanceStockV1"),folder=lookRoot.appendingPathComponent("vehicles/zxc-mobile"),manifest=try Data(contentsOf:lookRoot.appendingPathComponent("catalog.json"))
        try need(CityArchiveDigest.hex(manifest)=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81","authentic stock appearance catalog")
        let store=try ZxcAccessoryKitStore(manifest:manifest,root:lookRoot,device:device,library:library("default"),color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1,renderMode:.boundOpaqueOnly)
        let descriptor=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),factory=try NativeVehicleFinish.stock(vehicleID:31),appearance=try ZxcAppearanceSelectionOwner(store:store,initial:descriptor,projectedPixels:512,finish:factory)
        func bytes(_ n:String)throws->Data{try Data(contentsOf:dryAssets.appendingPathComponent(n))}
        let pine=try CityDry134PineSource.load(catalogue:bytes("CityOriginalPinePlacements.generated.json"),geometry:bytes("DrySouthOriginalPine.native-source.bin")),seal=try CityDry134PinePhysicalSeal.load(Data(contentsOf:physicalLedger),pine:pine),payload=try CityDry134PineMetalPayload.pack(pine)
        let assets=CityDry134DynamicAssets(facades:facades,skyline:horizon,appearance:appearance,decoration:decoration,palmBytes:palms,parkedBytes:parked,pine:pine,physicalPine:seal,traffic:resources.traffic)
        let bytesTape=try Data(contentsOf:routeURL)
        try need(CityArchiveDigest.hex(bytesTape)=="c404306eff6dc6103703f73430c8b4934ee5a33599203fd47c10c4a5751228e2","authentic alternate original digital tape")
        let journey=try JSONDecoder().decode(DryOriginalRoute.self,from:bytesTape)
        try need(journey.label=="alt223"&&journey.sourceRevision==CityTileGrid.sourceRevision&&journey.sourceTree==CityTileGrid.sourceTree&&journey.sourceNoTravel&&journey.rows.count==5935,"original alternate tape metadata")
        // Actual Apple physical factory. The ordinary selected preview134
        // is not allowed, and actual offscreen cannot ever present a frame.
        do {
            _=try CityHeliosProductSession.openSelectedDrawablePreview(legacy.stageAssets,physical:physical,domain:domain)
            throw DryAppleFailure.message("selected product factory accepted observed134")
        }catch CityHeliosProductSession.Failure.invalidStage {}
        do {
            _=try CityHeliosProductSession.qualifyDry134ForAppleOffscreen(legacy.stageAssets,physical:physical,domain:old)
            throw DryAppleFailure.message("private test accepted mismatched domain")
        }catch CityHeliosProductSession.Failure.invalidStage {}
        let stage=try CityHeliosProductSession.qualifyDry134ForAppleOffscreen(legacy.stageAssets,physical:physical,domain:domain)
        let controls=try nonnil(stage.handlers(),"actual Stage input handlers")
        try need(stage.gate == .physicalQualificationOnly&&stage.confirmAttachment(true),"one real test owner")
        stage.setFocused(true);stage.certifyLayout(true);let run=try stage.resume(),owner=stage.physicalOwnerForHost
        try need(!stage.presentationAvailable&&controls.currentLease()==run,"only private physical qualification")
        try need(try stage.openDynamicDry134SceneSource(run:run,terrain:resources.terrain,obstacles:obstacle,assets:assets),"actual route-independent source, no golden ledger")
        let (palmCatalogue,parkedArchive)=try stage.dry134OffscreenCoreResources(run:run)
        @MainActor func makeGPU(_ pack:CityHeliosFacadeSupplement)throws->CityAsterionSceneMetal {
            let upload=try nonnil(queue.makeCommandBuffer(),"one actual immutable upload")
            let gpu=try CityAsterionSceneMetal(queue:queue,upload:upload,resources:resources,facades:pack,placements:placements,distant:horizon,
                terrainLibrary:library("Terrain"),facadeLibrary:library("Buildings"),trafficLibrary:library("Traffic"),streetLibrary:library("Street"),skylineLibrary:library("Skyline"),
                coreAssets:.init(sky:sky,palm:palmPack,palmCatalogue:palmCatalogue,parked:parkedArchive,zxcBase:folder.appendingPathComponent("geometry.json"),zxcSidecar:folder.appendingPathComponent("materials.json")),
                coreLibraries:.init(player:library("Player"),sky:library("Sky"),palm:library("Palm"),parked:library("Parked")),
                decorationAssets:.init(data:decoration,landmarkLibrary:library("Landmarks"),glowLibrary:library("BuildingGlow"),airLibrary:library("BiomeAir")))
            upload.commit();upload.waitUntilCompleted();try need(upload.status == .completed,"actual upload terminal");return gpu
        }
        // Independent legacy owner only for paired stock control and missing
        // resource negatives. Candidate has exactly one shared resource owner.
        var legacyGPU:CityAsterionSceneMetal?=try makeGPU(oldFacades)
        let gpu=try makeGPU(facades);try gpu.installDry134PineForOffscreen(library:library("Palm"),payload:payload)
        @MainActor func makeTargets(_ w:Int,_ h:Int)throws->Targets{
            let row=((w*4+255)/256)*256
            func target(_ format:MTLPixelFormat)throws->MTLTexture{
                let desc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);desc.storageMode = .private;desc.usage = .renderTarget
                return try nonnil(device.makeTexture(descriptor:desc),"actual private \(format) render target")
            }
            return try .init(w:w,h:h,row:row,color:target(.bgra8Unorm_srgb),depth:target(.depth32Float),readback:nonnil(device.makeBuffer(length:row*h,options:.storageModeShared),"color copy"),depthReadback:nonnil(device.makeBuffer(length:row*h,options:.storageModeShared),"depth copy"))
        }
        let normal=try makeTargets(986,455),resized=try makeTargets(844,390),wrong=try makeTargets(1,1)
        func words(_ b:MTLBuffer,_ t:Targets)->[UInt32]{let p=b.contents().assumingMemoryBound(to:UInt32.self);var result=[UInt32]();result.reserveCapacity(t.w*t.h);for y in 0..<t.h{result.append(contentsOf:UnsafeBufferPointer(start:p.advanced(by:y*t.row/4),count:t.w))};return result}
        func counters(_ n:CityAsterionSceneMetal.Counts)->[Int]{[n.terrain,n.facade,n.street,n.traffic,n.skyline,n.streetGlow,n.player,n.sky,n.palms,n.parked,n.optics,n.rail,n.relic,n.building,n.air,n.dynamicIndices,n.omittedDynamicIndices]}
        var frames=0,observed=0,passes=0,oldControls=0,newControls=0,pixelDelta=0,depthDelta=0,alphaDelta=0,pineDraws=0,pineInstances=0,maxResidual=0.0,negative=2,priorSource:CityAsterionSourceFrame?,cameraRows=[[String:Any]]()
        let samples:Set<Int>=[0,3801,3891,4500,5000,5087,5935]
        // Only genuine current source packet can reach the renderer. Actual
        // texture readbacks are done after render completion, *separate*
        // diagnostics copy (never a second gameplay pass).
        @MainActor func capture(_ renderer:CityAsterionSceneMetal,_ p:CityAsterionScenePacket,_ dry:CityDry134DynamicScenePacket,authority:CityTrafficFullContextAuthority,trafficRun:CityTrafficFullContextAuthority.Run,target t:Targets,includePine:Bool,current:@MainActor ()->Bool)throws->Capture {
            let cmd=try nonnil(queue.makeCommandBuffer(),"actual frame command")
            let start=DispatchTime.now().uptimeNanoseconds
            let n:CityAsterionSceneMetal.Counts,r:CityDry134PineMetal.Receipt?
            if includePine{let x=try renderer.encodeDry134Offscreen(p,dry:dry,authority:authority,run:trafficRun,command:cmd,color:t.color,depth:t.depth,current:current);n=x.scene;r=x.pine}
            else{n=try renderer.encode(p,authority:authority,run:trafficRun,command:cmd,color:t.color,depth:t.depth,current:current);r=nil}
            let cpu=Double(DispatchTime.now().uptimeNanoseconds-start)/1e6
            try need(current()&&n.terrain==p.terrain.batches.count&&n.facade==p.facadeRows.count&&n.player==5&&n.sky==1&&n.optics==1&&n.omittedDynamicIndices==0,"actual exact same-scene draw counts")
            try need(n.palms==(dry.core.palms.selection.batch.count>0 ? 1:0)&&n.parked==dry.core.population.parked!.selection.batches.reduce(0,{$0+($1.ids.count+47)/48}),"real palm and parked source count")
            if includePine{try need(r?.ids==dry.core.pine.rows.map(\.id)&&r?.drawCalls==1&&r?.instanceBytes==64*dry.core.pine.rows.count&&r?.geometryBytes==3720,"one original pine instanced draw")}
            cmd.commit();cmd.waitUntilCompleted()
            let ms=(cmd.gpuEndTime-cmd.gpuStartTime)*1000
            try need(cmd.status == .completed&&ms.isFinite&&ms>0&&cpu.isFinite&&cpu>0&&current(),"actual completed render, source still current")
            let copy=try nonnil(queue.makeCommandBuffer(),"actual readback command"),blit=try nonnil(copy.makeBlitCommandEncoder(),"actual readback blit")
            for (texture,buffer) in [(t.color,t.readback),(t.depth,t.depthReadback)]{
                blit.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:t.w,height:t.h,depth:1),to:buffer,destinationOffset:0,destinationBytesPerRow:t.row,destinationBytesPerImage:t.row*t.h)
            }
            blit.endEncoding();copy.commit();copy.waitUntilCompleted();try need(copy.status == .completed&&current(),"actual source color/depth copy")
            let rgba=words(t.readback,t),depth=words(t.depthReadback,t)
            try need(rgba.count==t.w*t.h&&depth.count==rgba.count&&rgba.contains{($0&0x00ffffff) != 0}&&rgba.contains{($0>>24)>0}&&depth.contains{Float(bitPattern:$0)<1}&&depth.allSatisfy{let n=Float(bitPattern:$0);return n.isFinite&&(0...1).contains(n)},"actual nonempty valid draw and alpha/depth")
            passes+=1;return .init(color:rgba,depth:depth,draws:counters(n),pine:r,cpuMS:cpu,gpuMS:ms)
        }
        func data(_ a:[UInt32])->Data{a.withUnsafeBytes{Data($0)}}
        func printCapture(_ mode:String,_ c:Capture,tick:Int,owner:Int)throws{
            print("DRY134_APPLE_CAPTURE tick=\(tick) owner=\(owner) mode=\(mode) cpuMs=\(c.cpuMS) gpuMs=\(c.gpuMS) color=\(CityArchiveDigest.hex(data(c.color))) depth=\(CityArchiveDigest.hex(data(c.depth))) alpha=\(CityArchiveDigest.hex(Data(c.color.map{UInt8($0>>24)}))) draws=\(c.draws.map(String.init).joined(separator:",")) pine=\(c.pine?.drawCalls ?? 0) instances=\(c.pine?.ids.count ?? 0)")
        }
        var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:controls),steer=0.0
        let point=NativeInputPoint(x:100,y:100)
        try need(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual two pedal input")
        touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
        for tick in 0...journey.rows.count {
            if tick>0 {
                let r=journey.rows[tick-1].command
                try need([0.0,0.4].contains(r.throttle)&&[0.0,0.4].contains(r.brake)&&[-1.0,0.0,1.0].contains(r.steer)&&r.handbrake==0 && !r.nitro,"original digital commands")
                touch.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
                if steer != r.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if r.steer != 0{try need(touch.begin(902,control:r.steer<0 ? .left:.right,point:point),"real arrow input")};steer=r.steer}
            }
            let step=try nonnil(stage.advance(at:1000+Double(tick)*TickClock.stepSeconds,run:run),"actual fixed source clock"),s=step.readout.snapshot,b=s.pose.body,required=tick==0 ? [170,171,188,189]:journey.rows[tick-1].sourceFootprint,cache=try nonnil(stage.matchedStageCollisionWitness,"actual matched current cache")
            try need(step.committed==(tick==0 ? 0:1)&&step.discarded==0&&s.ticks==tick&&stage.physicalOwnerForHost==owner&&cache.heightIDs==cache.collisionIDs&&required.allSatisfy(cache.heightIDs.contains) && !stage.presentationAvailable,"actual source physical tick/footprint")
            if tick>0 {
                let q=journey.rows[tick-1].state
                try need(try CityTileGrid.owner(b.x,b.z)==q.owner&&s.pose.gear==q.gear&&s.pose.reverse==q.reverse&&b.airborne==q.airborne&&s.wallHistory.gameHits==q.hits&&s.streetHistory.total==q.streetTotal&&s.streetHistory.active.map(\.id)==q.streetActive&&s.trafficHistory?.destroyed==q.trafficDestroyed&&s.closePasses==q.closePasses,"actual exact discrete source state")
                for (x,y) in zip([b.x,b.z,b.altitude,b.azimuth,b.mx,b.mz,s.pose.yawRate,s.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){let residual=abs(x-y);try need(residual.isFinite&&residual<=1e-5,"named Apple source physical residual bound");maxResidual=max(maxResidual,residual)}
            }
            if let priorSource{try need(!stage.acceptsAsterionSource(priorSource),"actual stale previous source")}
            if !samples.contains(tick){let e=try nonnil(stage.dryCameraEvidence(run:run,width:986,height:455),"actual camera-only observation");try need(e.tick==tick&&e.sourceOnly,"same actual observed interval");priorSource=nil;observed+=1;continue}
            try autoreleasepool {
                let t=tick==4500 ? resized:normal,f=try nonnil(stage.prepareAsterionSource(run:run,width:t.w,height:t.h),"actual current source packet")
                try need(f.dry134DynamicSourceQualified&&f.population==nil&&f.camera.pose.physicalOwner==owner,"real dynamic current camera source")
                try need(try stage.withAsterionScene(f){_,_,_,_ in true}==nil,"ordinary renderer refuses private source")
                try need(try stage.withDry134SceneSource(f){_ in true}==nil,"recorded route admission not used")
                let accepted=try stage.withDry134AppleOffscreen(f){p,dry,auth,trafficRun,current in
                    let b=dry.proof.footprint,source=dry.core,i=f.camera.terrainInput,v=f.camera.view
                    try need(current()&&b.required==required&&b.resident==cache.heightIDs&&b.revision==cache.revision&&b.snapshot==s&&source.sourceID==f.sourceID&&source.cameraID==f.camera.id,"exact actual source and matched cache")
                    cameraRows.append(["tick":tick,"owner":source.owner,"x":i.x,"z":i.z,"width":i.width,"height":i.height,"eye":i.eye,"planes":i.planes,"clip":v.glClip.map{[$0.x,$0.y,$0.z,$0.w]},"palette":f.palette.words,"pineIDs":source.pine.rows.map(\.id),"pineWords":source.pine.rows.map(\.words),"facades":source.population.facades.rows.map{[$0.mesh.id,$0.start,$0.count]},"required":b.required,"candidateIDs":b.candidates,"sameActualOwner":true,"air":f.biomeAir != nil,"sourceOnly":true])
                    if dry.proof.role == .prior48 {
                        let oldGPU=try nonnil(legacyGPU,"independent old stock owner"),a1=try capture(oldGPU,p,dry,authority:auth,trafficRun:trafficRun,target:t,includePine:false,current:current),o1=try capture(gpu,p,dry,authority:auth,trafficRun:trafficRun,target:t,includePine:false,current:current),o2=try capture(gpu,p,dry,authority:auth,trafficRun:trafficRun,target:t,includePine:false,current:current),a2=try capture(oldGPU,p,dry,authority:auth,trafficRun:trafficRun,target:t,includePine:false,current:current)
                        try need(a1.same(a2)&&o1.same(o2)&&a1.same(o1),"old48 same actual pixels/depth/alpha/draw calls; pine remains omitted in product control")
                        for (m,c) in [("A1",a1),("O1",o1),("O2",o2),("A2",a2)]{try printCapture(m,c,tick:tick,owner:source.owner)}
                        oldControls+=1
                    }else{
                        try need(dry.proof.role == .additionalDry&&b.allOwnerPineFree&&source.palms.selection.batch.count==0 && !source.pine.rows.isEmpty&&f.biomeAir==nil,"actual pine-only forest anchor, no simultaneous palm sort")
                        if tick==3891 {
                            let cmd=try nonnil(queue.makeCommandBuffer(),"missing binder negative")
                            do{_=try nonnil(legacyGPU,"old owner without pine").encodeDry134Offscreen(p,dry:dry,authority:auth,run:trafficRun,command:cmd,color:t.color,depth:t.depth,current:current);throw DryAppleFailure.message("missing binder accepted")}
                            catch CityDry134PineMetalError.missingBinding{try need(cmd.status == .notEnqueued,"missing pine refused before command");negative+=1}
                            let stale=try nonnil(queue.makeCommandBuffer(),"stale plan negative")
                            do{_=try gpu.encodeDry134Offscreen(p,dry:dry,authority:auth,run:trafficRun,command:stale,color:t.color,depth:t.depth,current:{false});throw DryAppleFailure.message("stale renderer accepted")}
                            catch CityDry134PineMetalError.stale{try need(stale.status == .notEnqueued,"stale refused before command");negative+=1}
                            let bad=try nonnil(queue.makeCommandBuffer(),"wrong target negative")
                            do{_=try gpu.encodeDry134Offscreen(p,dry:dry,authority:auth,run:trafficRun,command:bad,color:wrong.color,depth:wrong.depth,current:current);throw DryAppleFailure.message("wrong target accepted")}
                            catch CityDry134PineMetalError.target{try need(bad.status == .notEnqueued,"wrong target refused before command");negative+=1}
                        }
                        if tick==5000 {
                            let missing=try nonnil(queue.makeCommandBuffer(),"missing original facade negative")
                            do{_=try nonnil(legacyGPU,"old renderer missing new source mesh").encode(p,authority:auth,run:trafficRun,command:missing,color:t.color,depth:t.depth,current:current);throw DryAppleFailure.message("missing new facade accepted")}
                            catch CityHeliosFacadeError.missingTile(let id){try need([276,277,278].contains(id)&&missing.status == .notEnqueued,"missing original source mesh refused before encoder");negative+=1}
                            legacyGPU=nil
                        }
                        // A is a clearly marked diagnostic omission of pine
                        // only, not a released frame. Both B repeats retain
                        // source detail, identical same command pass order.
                        let a1,b1,a2,b2:Capture
                        if newControls%2==0{a1=try capture(gpu,p,dry,authority:auth,trafficRun:trafficRun,target:t,includePine:false,current:current);b1=try capture(gpu,p,dry,authority:auth,trafficRun:trafficRun,target:t,includePine:true,current:current);b2=try capture(gpu,p,dry,authority:auth,trafficRun:trafficRun,target:t,includePine:true,current:current);a2=try capture(gpu,p,dry,authority:auth,trafficRun:trafficRun,target:t,includePine:false,current:current)}
                        else{b1=try capture(gpu,p,dry,authority:auth,trafficRun:trafficRun,target:t,includePine:true,current:current);a1=try capture(gpu,p,dry,authority:auth,trafficRun:trafficRun,target:t,includePine:false,current:current);a2=try capture(gpu,p,dry,authority:auth,trafficRun:trafficRun,target:t,includePine:false,current:current);b2=try capture(gpu,p,dry,authority:auth,trafficRun:trafficRun,target:t,includePine:true,current:current)}
                        try need(a1.same(a2)&&b1.same(b2)&&a1.draws==b1.draws,"exact deterministic full BGRA/depth/alpha and identical existing draw calls, one added source pine draw")
                        let changed=zip(a1.color,b1.color).reduce(0,{$0+($1.0==$1.1 ? 0:1)}),alpha=zip(a1.color,b1.color).reduce(0,{$0+($1.0>>24==$1.1>>24 ? 0:1)}),depth=zip(a1.depth,b1.depth).reduce(0,{$0+($1.0==$1.1 ? 0:1)})
                        let increases=zip(a1.depth,b1.depth).reduce(0,{$0+(Float(bitPattern:$1.1)>Float(bitPattern:$1.0) ? 1:0)})
                        try need(increases==0,"opaque added pine must never increase existing stored nearest depth")
                        pixelDelta+=changed;depthDelta+=depth;alphaDelta+=alpha;pineDraws+=2;pineInstances+=2*source.pine.rows.count
                        print("DRY134_APPLE_DELTA tick=\(tick) pixels=\(t.w*t.h) changed=\(changed) depthChanged=\(depth) alphaChanged=\(alpha) increasedDepth=\(increases)")
                        for (m,c) in [("A1",a1),("B1",b1),("A2",a2),("B2",b2)]{try printCapture(m,c,tick:tick,owner:source.owner)}
                        newControls+=1
                    }
                    return current()
                }
                try need(accepted==true&&stage.readout==step.readout&&stage.matchedStageCollisionWitness==cache && !stage.presentationAvailable,"real one-shot source rendering no physical/cache/presentation mutation")
                try need(try stage.withDry134AppleOffscreen(f){_,_,_,_,_ in true}==nil,"duplicate actual source refused")
                negative+=1;priorSource=f;frames+=1
            }
        }
        let before=stage.readout,cache=stage.matchedStageCollisionWitness
        do{_=try stage.recover(run:run);throw DryAppleFailure.message("missing original Recover halo accepted")}
        catch is DryAppleFailure{throw DryAppleFailure.message("missing original Recover halo accepted")}
        catch{try need(stage.readout==before&&stage.matchedStageCollisionWitness==cache&&stage.activeRun==run&&controls.currentLease()==run,"actual missing halo Recover refused atomically");negative+=1}
        try need(frames==7&&oldControls==2&&newControls==5&&passes==28&&observed==5929&&pineDraws==10&&pineInstances>0&&pixelDelta>0&&depthDelta>0&&negative>=14,"complete targeted actual Apple proof, nonempty added pine visible effect")
        try need(stage.pause(run:run)&&controls.currentLease()==nil && !stage.presentationAvailable,"actual pause without display")
        try stage.retire();try need(stage.readout.physicsHeightBytes==0,"actual physical cache retired")
        try JSONSerialization.data(withJSONObject:cameraRows,options:[.sortedKeys,.withoutEscapingSlashes]).write(to:out.appendingPathComponent("actual-apple-camera.json"))
        print("DRY134_APPLE_OFFSCREEN_PASS ticks=5935 frames=\(frames) observe=\(observed) passes=\(passes) oldControls=\(oldControls) newControls=\(newControls) pineDraws=\(pineDraws) pineInstances=\(pineInstances) changedPixels=\(pixelDelta) depthChanged=\(depthDelta) alphaChanged=\(alphaDelta) exactAA=true exactBB=true old48NoChange=true negative=\(negative) maxSourceResidual=\(maxResidual) actualAppleMetal=true actualDrawable=false actualPresented=false product48=true physicalPine=false physicalDevice=false")
    }
}
