import Foundation
import Metal
private enum Fail:Error {case message(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw Fail.message(what)}}
private func nonnil<T>(_ t:T?,_ what:String)throws->T {guard let t else{throw Fail.message(what)};return t}
@main @MainActor enum AppleProductSmoke {
    static func main()throws {
        let a=CommandLine.arguments
        try need(a.count==10,"source resources, physical archive, two supplements, owner, compiled libraries")
        let root=URL(fileURLWithPath:a[1]),physicalRoot=URL(fileURLWithPath:a[2]),prior=URL(fileURLWithPath:a[3]),expanded=URL(fileURLWithPath:a[4]),owner=URL(fileURLWithPath:a[5]),libs=URL(fileURLWithPath:a[6])
        let device=try nonnil(MTLCreateSystemDefaultDevice(),"actual Apple Metal device")
        let queue=try nonnil(device.makeCommandQueue(),"actual command queue")
        @MainActor func library(_ n:String)throws->MTLLibrary{try device.makeLibrary(URL:libs.appendingPathComponent(n+".metallib"))}
        let resource=try CityComposedVisualResources.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1"))
        let old=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        let expectedProduct=CityExpandedWorldDomain.extended41
        let domain=CityExpandedWorldDomain.product
        try need(CityExpandedWorldDomain.product == expectedProduct && domain == .extended41 && domain.available,"actual compiled default and explicitly authenticated scope41")
        let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:domain,heightRoot:physicalRoot.deletingLastPathComponent().appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true))
        let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot)
        try need(archive.tileIDs==domain.tileIDs && archive.tileIDs.count==41 && archive.archiveHeightBytes==0 && archive.seekReads==41,"actual selected archive and seekable height")
        let base=try CityBuildingsVisualPack.load(root:prior.appendingPathComponent("base"))
        let facades=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:prior.appendingPathComponent("supplement"),asterionRoot:expanded)
        let lab=owner.appendingPathComponent("native/ios/city-lab")
        let horizon=try CitySkylineVisualResources.load(root:lab.appendingPathComponent("world/city-skyline-visual-x34/fixtures"))
        let palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:lab.appendingPathComponent("frame/advanced-palm-city-x34/fixtures/PalmCityPlacements.json")),archive:archive)
        let placements=try CityX44StreetPlacements.load(root:lab.appendingPathComponent("frame/helios-product-street-x44"))
        let obstacle=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        let skyRoot=root.appendingPathComponent("CityAdvancedSkyX33")
        let sky=try CityAdvancedSkyGeometry.load(positions:Data(contentsOf:skyRoot.appendingPathComponent("SkyPositions.bin")),
            indices:Data(contentsOf:skyRoot.appendingPathComponent("SkyIndices.bin")))
        let parked=try CityParkedTrafficArchive(data:Data(contentsOf:lab.appendingPathComponent("frame/stage-populated-metal-x34/ParkedTraffic.native.bin")),registry:try CityTrafficRegistry(data:physical.registry))
        let palmPack=try CityAdvancedPalmMetal.loadPack(palmDescriptor:old.stageAssets.palmDescriptor,packageRoot:old.stageAssets.palmPackageRoot)
        let lookRoot=root.appendingPathComponent("ZxcAppearanceStockV1"),folder=lookRoot.appendingPathComponent("vehicles/zxc-mobile")
        let manifest=try Data(contentsOf:lookRoot.appendingPathComponent("catalog.json"))
        try need(CityArchiveDigest.hex(manifest)=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81","exact original appearance catalog")
        let store=try ZxcAccessoryKitStore(manifest:manifest,root:lookRoot,device:device,library:library("default"),
            color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1,renderMode:.boundOpaqueOnly)
        let factory=try NativeVehicleFinish.stock(vehicleID:31)
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:512,finish:factory)
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:lab.appendingPathComponent("frame/helios-product-skyrail-relic-x42/AssetPack.v1.json")))
        let glow=try CityBuildingGlowPack.load(root:lab.appendingPathComponent("frame/helios-product-glow-x42"))
        let decoration=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        @MainActor func makeGPU(_ terrainName:String="Terrain")throws->CityAsterionSceneMetal{
            let upload=try nonnil(queue.makeCommandBuffer(),"one immutable upload")
            let gpu=try CityAsterionSceneMetal(queue:queue,upload:upload,resources:resource,facades:facades,placements:placements,distant:horizon,
            terrainLibrary:library(terrainName),facadeLibrary:library("Buildings"),trafficLibrary:library("Traffic"),streetLibrary:library("Street"),skylineLibrary:library("Skyline"),
            coreAssets:.init(sky:sky,palm:palmPack,palmCatalogue:palms,parked:parked,zxcBase:folder.appendingPathComponent("geometry.json"),zxcSidecar:folder.appendingPathComponent("materials.json")),
            coreLibraries:.init(player:library("Player"),sky:library("Sky"),palm:library("Palm"),parked:library("Parked")),
            decorationAssets:.init(data:decoration,landmarkLibrary:library("Landmarks"),glowLibrary:library("BuildingGlow"),airLibrary:library("BiomeAir")))
        upload.commit();upload.waitUntilCompleted()
        try need(upload.status == .completed,"real upload completed")
            return gpu
        }
        let extent=try nonnil(CitySourceEcoResolution.extent(pointsWidth:896,pointsHeight:414,nativeScale:3),"actual landscape extent")
        let w=extent.width,h=extent.height,row=((w*4+255)/256)*256
        @MainActor func target(_ format:MTLPixelFormat)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false)
            d.storageMode = .private;d.usage = .renderTarget
            return try nonnil(device.makeTexture(descriptor:d),"actual private target")
        }
        let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
        let readback=try nonnil(device.makeBuffer(length:row*h,options:.storageModeShared),"one color readback")
        let depthReadback=try nonnil(device.makeBuffer(length:row*h,options:.storageModeShared),"one depth readback")
        func words(_ b:MTLBuffer)->[UInt32]{
            let p=b.contents().assumingMemoryBound(to:UInt32.self)
            var result=[UInt32]();result.reserveCapacity(w*h)
            for y in 0..<h{result.append(contentsOf:UnsafeBufferPointer(start:p.advanced(by:y*row/4),count:w))}
            return result
        }
        try autoreleasepool {
        // Actual product (not the qualificationForMetalTest constructor).
        // Apple offscreen target has no drawable callback; no permit may
        // ever arm input, even after genuine successful Metal completion.
        let gpu=try makeGPU(),gpuOwner=UUID()
        let stage=try CityHeliosProductSession.openSelectedDrawablePreview(old.stageAssets,physical:physical,domain:domain)
        let handlers=try nonnil(stage.handlers(),"actual product handlers")
        try need(stage.confirmAttachment(true),"test attachment (not UIKit)")
        stage.setFocused(true);stage.certifyLayout(true)
        let run=try stage.beginDrawablePreview()
        try need(try stage.openAsterionSource(run:run,terrain:resource.terrain,obstacles:obstacle,population:.init(facades:facades,skyline:horizon,palms:palms,parked:parked,appearance:appearance,decoration:decoration)),"actual product scene source")
        var proof=CityAsterionPresentationProof()
        try need(proof.begin(run,tick:0,owner:gpuOwner),"product first gate")
        try need(proof.poll(run,time:1,uploadReady:true) == .draw,"real upload ready")
        try need(try nonnil(stage.initialDrawableInterval(run:run),"product zero interval").committed==0 && stage.readout.snapshot.ticks==0 && handlers.currentLease()==nil,"input locked before shown")
        let f=try nonnil(stage.prepareAsterionSource(run:run,width:w,height:h),"native product first scene")
        let parkedFrame=try nonnil(f.population?.parked,"actual parked selection")
        try need(CityParkedTrafficSortSource.matchesInitial(parkedFrame.selection),"exact original six site matrices")
        let cmd=try nonnil(queue.makeCommandBuffer(),"actual shared encoder")
        let result=try nonnil(stage.withAsterionScene(f){p,authority,r,current in
            let count=try gpu.encode(p,authority:authority,run:r,command:cmd,color:color,depth:depth,current:current)
            let identity=try stage.drawableIdentity(f,resourceOwner:gpuOwner)
            return (count,identity)
        },"one actual scene")
        let (count,i)=result
        try need(try stage.withAsterionScene(f){_,_,_,_ in true}==nil,"duplicate source declined")
        try need(proof.submit(i,run:run,view:f.camera.id,tick:0) && cmd.status == .notEnqueued,"actual typed submission")
        cmd.commit();cmd.waitUntilCompleted()
        try need(cmd.status == .completed,"real Metal terminal")
        let event=CityStageCommandCompletion(identity:i,status:.completed,gpuStartTime:cmd.gpuStartTime,gpuEndTime:cmd.gpuEndTime)
        let completed=proof.complete(event)
        try need(completed.matched && completed.permit==nil && !proof.canDrive && !stage.presentationAvailable && handlers.currentLease()==nil && stage.readout.snapshot.ticks==0,"actual GPU completion cannot fabricate display or start physics")
        let copy=try nonnil(queue.makeCommandBuffer(),"actual readback"),blit=try nonnil(copy.makeBlitCommandEncoder(),"copy color and depth")
        for (texture,buffer) in [(color,readback),(depth,depthReadback)] {
            blit.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:w,height:h,depth:1),
                to:buffer,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*h)
        }
        blit.endEncoding();copy.commit();copy.waitUntilCompleted()
        try need(copy.status == .completed,"real private targets copied")
        let rgba=words(readback),z=words(depthReadback),nonblack=rgba.reduce(0){$0+(($1&0x00ffffff) != 0 ? 1:0)}
        let occupied=z.reduce(0){$0+(Float(bitPattern:$1)<1 ? 1:0)}
        try need(rgba.count==w*h&&nonblack>w*h/2&&z.count==w*h&&occupied>0&&z.allSatisfy{let a=Float(bitPattern:$0);return a.isFinite&&(0...1).contains(a)},"valid real product color/depth")
        try need(count.terrain>0&&count.facade>0&&count.player>0&&count.parked>0&&count.street>0&&count.sky>0&&count.omittedDynamicIndices==0,"actual full scene draw")
        try need(stage.pause(run:run),"product pause");proof.stop();try stage.retire()
        try need(stage.readout.phase == .retired && handlers.currentLease()==nil,"actual source retirement")
        print("ASHLEY_CITY_SCOPE41_ACTUAL_INITIAL_GPU_PASS device=\(device.name) extent=\(w)x\(h) nonblack=\(nonblack) occupiedDepth=\(occupied) terrain=\(count.terrain) facade=\(count.facade) player=\(count.player) parked=\(count.parked) street=\(count.street) noPreDisplayInput=true ticks=0 scope=41 compiledDefault=\(CityExpandedWorldDomain.product.label) futureActivationFlag=\(expectedProduct == .extended41) offscreen=true actualDrawable=false physicalDevice=false")
        }
        // Selected actual source route. Two independent full GPU owners and
        // separate terrain-only mask owner, serialized inside one genuine
        // source frame scope; no new UIDrawable or product authorization.
        struct RouteState:Decodable {
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double
        }
        struct RouteRow:Decodable {let command:PassAssistCommand,state:RouteState}
        struct Route:Decodable {let owners:[Int],rows:[RouteRow],first133:Int,sourceNoTravel:Bool}
        struct Recovery:Decodable {let ticks,owner:Int;let x,z,azimuth:Double;let sourceNoTravel:Bool}
        let routeBytes=try Data(contentsOf:URL(fileURLWithPath:a[7])),recoverBytes=try Data(contentsOf:URL(fileURLWithPath:a[8])),out=URL(fileURLWithPath:a[9],isDirectory:true)
        try need(CityArchiveDigest.hex(routeBytes)=="99a700d1d134503bc79a11b6d0ce64affddce667418eca03305583f680a1caaf"&&CityArchiveDigest.hex(recoverBytes)=="07b53c1bf7ee3ae51aee1f717d9d41cd53d5c081a63b4113ec555758f63a2d9e","exact original inputs")
        let journey=try JSONDecoder().decode(Route.self,from:routeBytes),recovery=try JSONDecoder().decode(Recovery.self,from:recoverBytes)
        try need(journey.owners==[189,188,170,169,151,133,115]&&journey.rows.count==10134&&journey.sourceNoTravel&&journey.first133==7722&&recovery.ticks==10134&&recovery.owner==133&&recovery.sourceNoTravel&&w==986&&h==455,"exact actual source route and landscape extent")
        try FileManager.default.createDirectory(at:out,withIntermediateDirectories:true)
        let focus:Set<Int>=[0,120,360,4080,6480,8040,9960,10134]
        let baseline=try makeGPU("Terrain"),candidate=try makeGPU("TerrainDryAggregate")
        let maskGPU=try CityTerrainContextMetal(queue:queue,library:library("TerrainDryAggregateMask"),mesh:resource.terrain)
        let routeStage=try CityHeliosProductSession.qualifyScope41ForMetalTest(old.stageAssets,physical:physical,domain:domain),ownerID=routeStage.scope41PhysicalOwnerForMetalTest
        let routeHandlers=try nonnil(routeStage.handlers(),"actual route touch owner")
        try need(routeStage.confirmAttachment(true),"actual attached physical owner");routeStage.setFocused(true);routeStage.certifyLayout(true)
        let routeRun=try routeStage.resume(),atlas=try NativeCityMapAtlas.load()
        try need(try routeStage.openAsterionSource(run:routeRun,terrain:resource.terrain,obstacles:obstacle,population:.init(facades:facades,skyline:horizon,palms:palms,parked:parked,appearance:appearance,decoration:decoration)),"actual shared source owner")
        var touches=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:routeHandlers),steer=0.0
        let point=NativeInputPoint(x:100,y:100)
        try need(touches.begin(900,control:.gas,point:point)&&touches.begin(901,control:.brake,point:point),"actual digital pedals")
        touches.move(900,point:.init(x:100,y:40),over:.gas);touches.move(901,point:.init(x:100,y:40),over:.brake)
        @MainActor func copied()throws->([UInt32],[UInt32]){
            let c=try nonnil(queue.makeCommandBuffer(),"actual color/depth copy"),e=try nonnil(c.makeBlitCommandEncoder(),"readback encoder")
            for (texture,buffer) in [(color,readback),(depth,depthReadback)]{e.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:w,height:h,depth:1),to:buffer,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*h)}
            e.endEncoding();c.commit();c.waitUntilCompleted();try need(c.status == .completed,"readback terminal")
            return(words(readback),words(depthReadback))
        }
        struct Capture{let rgba,z:[UInt32],draws:[Int],cpu,gpu:Double}
        func q(_ v:[Double],_ f:Double)->Double{let s=v.sorted();return s[max(0,min(s.count-1,Int(ceil(Double(s.count)*f))-1))]}
        var routeMax=0.0,owners=[189],peak=4,captures=[[String:Any]](),observed=0,strictFailures=0,changedTotal=0,maskTotal=0
        var allA=[Double](),allB=[Double](),paired=[Double](),baselineNoise=[Double]()
        for t in 0...journey.rows.count {
            if t>0{
                let c=journey.rows[t-1].command
                try need([0.0,0.4].contains(c.throttle)&&[0.0,0.4].contains(c.brake)&&[-1.0,0.0,1.0].contains(c.steer)&&c.handbrake==0 && !c.nitro,"original digital inputs")
                touches.move(900,point:.init(x:100,y:c.throttle==0 ? 40:64),over:.gas);touches.move(901,point:.init(x:100,y:c.brake==0 ? 40:64),over:.brake)
                if steer != c.steer{if steer != 0{touches.end(902,terminal:.ended,point:point)};if c.steer != 0{try need(touches.begin(902,control:c.steer<0 ? .left:.right,point:point),"actual steering touch")};steer=c.steer}
            }
            let step=try nonnil(routeStage.advance(at:800+Double(t)*TickClock.stepSeconds,run:routeRun),"actual source callback")
            try need(step.committed==(t==0 ? 0:1)&&step.discarded==0&&step.readout.phase == .running && !routeStage.presentationAvailable,"actual source physical tick; no display")
            let snapshot=step.readout.snapshot,b=snapshot.pose.body,id=try CityTileGrid.owner(b.x,b.z),ids=step.readout.physicsTileIDs
            try need(routeStage.scope41PhysicalOwnerForMetalTest==ownerID&&ids.count<=4&&ids.contains(id)&&snapshot.ticks==t&&step.readout.physicsHeightBytes==ids.count*6724,"same bounded actual physical owner")
            if owners.last != id{owners.append(id)};peak=max(peak,ids.count)
            if t>0{let r=journey.rows[t-1].state;try need(id==r.owner&&snapshot.ground.kind == .terrain&&snapshot.pose.gear==r.gear&&snapshot.pose.reverse==r.reverse&&b.airborne==r.airborne&&snapshot.wallHistory.gameHits==r.hits&&snapshot.streetHistory.total==r.streetTotal&&snapshot.streetHistory.active.map(\.id)==r.streetActive&&snapshot.trafficHistory?.destroyed==r.trafficDestroyed&&snapshot.closePasses==r.closePasses,"exact original discrete source")
                for (n,v) in zip([b.x,b.z,b.altitude,b.azimuth,b.mx,b.mz,snapshot.pose.yawRate,snapshot.pose.s],[r.x,r.z,r.y,r.a,r.mx,r.mz,r.yaw,r.s]){let e=abs(n-v);try need(e.isFinite&&e<1e-5,"exact original pose bound");routeMax=max(routeMax,e)}}
            let map=try NativeCityMapSnapshot(x:b.x,z:b.z,azimuth:b.azimuth,tick:t,sealed:domain.tileIDs,resident:ids,atlas:atlas)
            try need(map.tile==id&&map.sealed.count==41,"actual current map owner")
            if !focus.contains(t){try need(try routeStage.observeScope41ForMetalTest(run:routeRun,width:w,height:h),"actual unrendered callback");observed+=1;continue}
            try autoreleasepool {
                let f=try nonnil(routeStage.prepareAsterionSource(run:routeRun,width:w,height:h),"genuine selected source packet")
                try need(try routeStage.withAsterionScene(f){p,auth,run,current in
                    try need(current()&&p.source.sourceReadout.snapshot==snapshot&&f.palette.owner==id&&p.source.camera.pose.physicalOwner==ownerID,"same current immutable packet")
                    @MainActor func render(_ gpu:CityAsterionSceneMetal)throws->Capture{
                        let cmd=try nonnil(queue.makeCommandBuffer(),"actual full scene command")
                        let start=DispatchTime.now().uptimeNanoseconds
                        let n=try gpu.encode(p,authority:auth,run:run,command:cmd,color:color,depth:depth,current:current)
                        let cpu=Double(DispatchTime.now().uptimeNanoseconds-start)/1e6
                        try need(current()&&n.terrain==p.terrain.batches.count&&n.facade>0&&n.player>0&&n.sky==1&&n.optics==1,"actual complete original scene")
                        cmd.commit();cmd.waitUntilCompleted();try need(cmd.status == .completed,"actual terminal scene")
                        let g=(cmd.gpuEndTime-cmd.gpuStartTime)*1000
                        try need(g.isFinite&&g>0&&cpu.isFinite&&cpu>0,"actual GPU/encoder samples")
                        let (rgba,z)=try copied();try need(rgba.contains{($0&0xffffff) != 0}&&z.contains{Float(bitPattern:$0)<1}&&z.allSatisfy{let a=Float(bitPattern:$0);return a.isFinite&&(0...1).contains(a)},"nonblank actual color/finite depth")
                        return .init(rgba:rgba,z:z,draws:[n.terrain,n.facade,n.street,n.traffic,n.skyline,n.streetGlow,n.omittedDynamicIndices,n.player,n.sky,n.palms,n.parked,n.optics,n.rail,n.relic,n.building,n.air,n.dynamicIndices],cpu:cpu,gpu:g)
                    }
                    // Warm per-sample A and B before timed pairs; actual
                    // interleaved AB / BA / BA / AB with four repeats.
                    _=try render(baseline);_=try render(candidate)
                    var A=[Capture](),B=[Capture]()
                    for choice in [false,true,true,false,true,false,false,true]{let r=try render(choice ? candidate:baseline);if choice{B.append(r)}else{A.append(r)}}
                    let cmd=try nonnil(queue.makeCommandBuffer(),"private terrain mask command"),pass=MTLRenderPassDescriptor()
                    pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear;pass.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0);pass.colorAttachments[0].storeAction = .store
                    pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.clearDepth=1;pass.depthAttachment.storeAction = .store
                    let enc=try nonnil(cmd.makeRenderCommandEncoder(descriptor:pass),"actual mask encoder")
                    let n0=try maskGPU.encodeAsterion(p,outer:false,encoder:enc,color:color,depth:depth,current:current),n1=try maskGPU.encodeAsterion(p,outer:true,encoder:enc,color:color,depth:depth,current:current)
                    enc.endEncoding();try need(n0+n1==p.terrain.batches.count,"exact actual terrain mask geometry/draw count")
                    cmd.commit();cmd.waitUntilCompleted();try need(cmd.status == .completed,"actual mask terminal")
                    let (mask,maskDepth)=try copied();try need(mask.count==w*h&&maskDepth.allSatisfy{Float(bitPattern:$0).isFinite}&&mask.allSatisfy{[0,0xff000000,0xffffffff].contains($0)},"exact mask pixels")
                    let a=A[0],z=B[0];var local=0,changed=0,outside=0,alpha=0,depthWords=0,aa=0,bb=0,countsMatch=true
                    for j in 0..<mask.count{
                        if mask[j]==0xffffffff{local+=1}
                        if a.rgba[j] != z.rgba[j]{changed+=1;if mask[j] != 0xffffffff{outside+=1}}
                        if (a.rgba[j]>>24) != (z.rgba[j]>>24){alpha+=1};if a.z[j] != z.z[j]{depthWords+=1}
                    }
                    for r in A.dropFirst(){aa += zip(r.rgba,a.rgba).filter{$0.0 != $0.1}.count+zip(r.z,a.z).filter{$0.0 != $0.1}.count;countsMatch=countsMatch&&r.draws==a.draws}
                    for r in B.dropFirst(){bb += zip(r.rgba,z.rgba).filter{$0.0 != $0.1}.count+zip(r.z,z.z).filter{$0.0 != $0.1}.count;countsMatch=countsMatch&&r.draws==z.draws}
                    countsMatch=countsMatch&&a.draws==z.draws;let good=local>0&&outside==0&&alpha==0&&depthWords==0&&aa==0&&bb==0&&countsMatch
                    if !good{strictFailures+=1};changedTotal+=changed;maskTotal+=local
                    let aTimes=A.map(\.gpu),bTimes=B.map(\.gpu);allA+=aTimes;allB+=bTimes;paired+=zip(aTimes,bTimes).map{$0.1-$0.0};baselineNoise+=aTimes.dropFirst().map{abs($0-aTimes[0])}
                    let dir=out.appendingPathComponent(String(t),isDirectory:true);try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
                    for (name,buffer) in [("original.bgra",a.rgba),("candidate.bgra",z.rgba),("mask.bgra",mask),("original.depth",a.z),("candidate.depth",z.z)]{try buffer.withUnsafeBytes{try Data($0).write(to:dir.appendingPathComponent(name))}}
                    captures.append(["tick":t,"owner":id,"maskPixels":local,"changedPixels":changed,"outsideChanged":outside,"alphaChanged":alpha,"depthChanged":depthWords,"originalRepeatWordMismatch":aa,"candidateRepeatWordMismatch":bb,"drawCountsMatch":countsMatch,"strictPass":good,"originalGPUms":aTimes,"candidateGPUms":bTimes,"originalCPUms":A.map(\.cpu),"candidateCPUms":B.map(\.cpu)])
                    print("ROAD_ACTUAL_APPLE_PAIR tick=\(t) mask=\(local) changed=\(changed) outside=\(outside) depth=\(depthWords) alpha=\(alpha) AA=\(aa) BB=\(bb) counts=\(countsMatch) actualOffscreen=true")
                    return true
                }==true,"one genuine current source packet; same renderer input")
                try need(try routeStage.withAsterionScene(f){_,_,_,_ in true}==nil,"duplicate source refused")
            }
        }
        try need(owners==journey.owners&&peak<=4&&captures.count==focus.count&&captures.count+observed==journey.rows.count+1,"exact actual sampled source journey")
        let prior=routeStage.readout.snapshot,rec=try routeStage.recover(run:routeRun),b=rec.snapshot.pose.body
        try need(rec.phase == .paused(.recovered)&&rec.snapshot.ticks==prior.ticks&&rec.snapshot.pose.s==prior.pose.s&&rec.snapshot.pose.time==prior.pose.time&&routeStage.scope41PhysicalOwnerForMetalTest==ownerID&&abs(b.x-recovery.x)<1e-5&&abs(b.z-recovery.z)<1e-5&&abs(b.azimuth-recovery.azimuth)<1e-5&&routeHandlers.currentLease()==nil,"exact same source Recover")
        try routeStage.retire();try need(routeStage.readout.physicsHeightBytes==0 && !routeStage.presentationAvailable,"actual retirement")
        let ma=q(allA,0.5),mb=q(allB,0.5),pa=q(allA,0.95),pb=q(allB,0.95),noise=q(baselineNoise,0.95),medDelta=q(paired,0.5)
        // Conservative candidate-only gate; not an iPhone FPS claim. Reject
        // positive median/p95 regression larger than an explicit small floor
        // or the actual A-repeat variance. Preserve exact raw results.
        let stableNoise=noise<=max(0.50,ma*0.10)
        let timingGate=stableNoise&&medDelta<=max(0.20,noise)&&pb-pa<=max(0.50,noise)
        let report:[String:Any]=["graph":"cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22","width":w,"height":h,"device":device.name,"ticks":10134,"owners":owners,"peakTiles":peak,"maxPoseResidual":routeMax,"frames":captures,"observations":observed,"strictFailures":strictFailures,"maskPixels":maskTotal,"changedPixels":changedTotal,"baselineMedianGPUms":ma,"candidateMedianGPUms":mb,"baselineP95GPUms":pa,"candidateP95GPUms":pb,"pairedMedianDeltaMs":medDelta,"originalRepeatP95NoiseMs":noise,"timingNoiseConclusive":stableNoise,"timingGate":timingGate,"actualOffscreen":true,"actualDrawable":false,"physicalDevice":false,"productQualified":false]
        try JSONSerialization.data(withJSONObject:report,options:[.sortedKeys,.prettyPrinted]).write(to:out.appendingPathComponent("receipt.json"))
        try need(strictFailures==0&&changedTotal>0&&timingGate,"strict full scene outside-mask/depth/alpha/repeat/count or timing failure; retain raw receipt")
        print("ROAD_ACTUAL_APPLE_PAIR_PASS samples=\(captures.count) ticks=10134 mask=\(maskTotal) changed=\(changedTotal) GPUmed=\(ma)->\(mb) GPUp95=\(pa)->\(pb) actualOffscreen=true actualDrawable=false physicalDevice=false productQualified=false")
    }
}
