import Foundation
import Metal
private enum Fail:Error {case message(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw Fail.message(what)}}
private func nonnil<T>(_ t:T?,_ what:String)throws->T {guard let t else{throw Fail.message(what)};return t}
@main @MainActor enum AppleProductSmoke {
    static func main()throws {
        let a=CommandLine.arguments
        try need(a.count==12,"source resources, physical archive, two supplements, owner, compiled libraries")
        let root=URL(fileURLWithPath:a[1]),physicalRoot=URL(fileURLWithPath:a[2]),prior=URL(fileURLWithPath:a[3]),expanded=URL(fileURLWithPath:a[4]),owner=URL(fileURLWithPath:a[5]),libs=URL(fileURLWithPath:a[6])
        let device=try nonnil(MTLCreateSystemDefaultDevice(),"actual Apple Metal device")
        let queue=try nonnil(device.makeCommandQueue(),"actual command queue")
        @MainActor func library(_ n:String)throws->MTLLibrary{try device.makeLibrary(URL:libs.appendingPathComponent(n+".metallib"))}
        let resource=try CityComposedVisualResources.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1"))
        let old=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        // This is the actual strict product48 selector, not a scope qualification override.
        let expectedProduct=CityExpandedWorldDomain.extended48
        let domain=CityExpandedWorldDomain.product
        try need(domain == expectedProduct && domain.available && CityTileGrid.asterionSceneIDs==domain.tileIDs,"actual compiled product48 selected domain")
        #if HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION
        let testLight=true
        #else
        let testLight=false
        #endif
        let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:domain,heightRoot:physicalRoot.deletingLastPathComponent().appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true))
        let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot)
        try need(archive.tileIDs==domain.tileIDs && archive.tileIDs.count==48 && archive.archiveHeightBytes==0 && archive.seekReads==48,"actual selected archive and seekable height")
        let base=try CityBuildingsVisualPack.load(root:prior.appendingPathComponent("base"))
        let facades=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:prior.appendingPathComponent("supplement"),asterionRoot:expanded)
        let lab=owner.appendingPathComponent("native/ios/city-lab")
        let horizon=try CitySkylineVisualResources.load(root:lab.appendingPathComponent("world/city-skyline-visual-x34/fixtures"))
        let palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:lab.appendingPathComponent("frame/advanced-palm-city-x34/fixtures/PalmCityPlacements.json")),archive:archive)
        try need(palms.physicalIDs.count==26&&palms.matchesPhysicalArchive(archive),"actual exact wave48 palm source")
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
        @MainActor func makeGPU()throws->CityAsterionSceneMetal{
            let upload=try nonnil(queue.makeCommandBuffer(),"one immutable upload")
            let gpu=try CityAsterionSceneMetal(queue:queue,upload:upload,resources:resource,facades:facades,placements:placements,distant:horizon,
            terrainLibrary:library("Terrain"),facadeLibrary:library("Buildings"),trafficLibrary:library("Traffic"),streetLibrary:library("Street"),skylineLibrary:library("Skyline"),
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
        print("ASHLEY_CITY_SCOPE48_ACTUAL_INITIAL_GPU_PASS device=\(device.name) extent=\(w)x\(h) nonblack=\(nonblack) occupiedDepth=\(occupied) terrain=\(count.terrain) facade=\(count.facade) player=\(count.player) parked=\(count.parked) street=\(count.street) noPreDisplayInput=true ticks=0 scope=48 compiledDefault=\(CityExpandedWorldDomain.product.label) actualProductFlag=true offscreen=true actualDrawable=false physicalDevice=false")
        }
        // One executable/compilation; each real Stage gets its own fresh
        // owner-bound GPU renderer (parked sort binds the physical owner).
        // Finish/drain/release each renderer before the next, reusing the
        // actual resource pack, shader libraries, queue and readback targets.
        struct Hit:Decodable {let id,seq:Int;let at,vx,vz:Double,sound:String,vxNegZero,vzNegZero:Bool}
        struct RouteState:Decodable {
            let x,z,y,a,mx,mz,yaw,s:Double,ground:String,hits:Int,reverse,airborne:Bool,owner,gear,streetTotal:Int,streetActive:[Int],trafficDestroyed,closePasses:Int,roadDistance:Double,district:String,zone:Int
            let streetEvents:[Hit]?
        }
        struct RouteRow:Decodable {let command:PassAssistCommand,state:RouteState}
        struct Point:Decodable {let x,z,azimuth:Double,s:Double?}
        struct Route:Decodable {
            let label,sourceRevision,sourceTree:String,sourceNoTravel:Bool,spawn:Point,owners:[Int],rows:[RouteRow],first:[String:Int],roadTicks,recoverOwner:Int,trafficTicks:[Int],recovery:Point,recoveryDelta:Double
        }
        struct Spec {let label,sha:String,ticks:Int,owners:[Int],first:[Int:Int],roadTicks,recoverOwner:Int,trafficTicks:[Int],route:Route}
        struct Expected {let label,sha:String,ticks:Int,owners:[Int],first:[Int:Int],roadTicks,recoverOwner:Int,trafficTicks:[Int]}
        var expected:[Expected]=[
            .init(label:"east-clean",sha:"21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad",ticks:4170,owners:[189,190,191,173,155,137],first:[190:1056,191:1983,173:2044,155:3047,137:3945],roadTicks:4146,recoverOwner:137,trafficTicks:[]),
            .init(label:"south206",sha:"c93c842239266192224a382aa7ee224960aeeb6e08d7d72a3f81e0c2e828c0c1",ticks:2321,owners:[189,188,206],first:[188:2,206:2145],roadTicks:2321,recoverOwner:206,trafficTicks:[]),
            .init(label:"south208209",sha:"c83a8488aa8750b7c992d5a0bf0a184fc0ac0ebd3b3d97ad058dfed8d426fa7d",ticks:4242,owners:[189,190,208,209],first:[190:1334,208:3764,209:3938],roadTicks:4043,recoverOwner:209,trafficTicks:[]),
            .init(label:"east-traffic",sha:"bd2fabd2f53c854ab070163ffc8a8af5b6f4a32d329519047840e72bc2f8bb1f",ticks:5478,owners:[189,190,191,173,155,137],first:[190:1340,191:2604,173:2741,155:3980,137:5179],roadTicks:5478,recoverOwner:137,trafficTicks:[2616,2894])]
        if testLight {expected.append(.init(label:"south-urn",sha:"095f069826bfe2708b95ca86a983452fed3e5cb9fe074f498bd9cf1505cfddd0",ticks:4558,owners:[189,190,208,209],first:[190:1334,208:3764,209:3938],roadTicks:4041,recoverOwner:209,trafficTicks:[]))}
        var specs=[Spec]()
        for (i,e) in expected.enumerated(){
            let data=try Data(contentsOf:URL(fileURLWithPath:a[7+i]));try need(CityArchiveDigest.hex(data)==e.sha,"exact original route bytes \(e.label)")
            let r=try JSONDecoder().decode(Route.self,from:data),first=Dictionary(uniqueKeysWithValues:r.first.map{(Int($0.key)!,$0.value)})
            try need(r.sourceRevision==CityTileGrid.sourceRevision&&r.sourceTree==CityTileGrid.sourceTree&&r.sourceNoTravel&&r.label==e.label&&r.rows.count==e.ticks&&r.owners==e.owners&&first==e.first&&r.roadTicks==e.roadTicks&&r.recoverOwner==e.recoverOwner&&r.trafficTicks==e.trafficTicks&&r.spawn.x==0&&r.spawn.z==127&&r.spawn.azimuth==0&&r.spawn.s==0&&r.recoveryDelta>8&&r.recoveryDelta<24,"exact source route identity \(e.label)")
            specs.append(.init(label:e.label,sha:e.sha,ticks:e.ticks,owners:e.owners,first:e.first,roadTicks:e.roadTicks,recoverOwner:e.recoverOwner,trafficTicks:e.trafficTicks,route:r))
        }
        let newIDs:Set<Int>=[137,155,173,191,206,208,209]
        let atlas=try NativeCityMapAtlas.load(),selector=try CityX44StreetSelector(pack:placements,mesh:resource.street)
        let previousDomain=CityExpandedWorldDomain.extended41
        func p95(_ v:[Double])->Double{let s=v.sorted();return s[Int(ceil(Double(s.count)*0.95))-1]}
        @MainActor func probeRoute(_ spec:Spec)throws -> (ticks:Int,frames:Int,observed:Int){
            let journey=spec.route
            let routeStage=try CityHeliosProductSession.qualifyScope48ForMetalTest(old.stageAssets,physical:physical,domain:domain)
            let routeHandlers=try nonnil(routeStage.handlers(),"actual physical qualification controls")
            try need(routeStage.handlers()==nil&&routeStage.confirmAttachment(true),"one attached source input owner")
            routeStage.setFocused(true);routeStage.certifyLayout(true)
            try need(routeStage.activeRun==nil&&routeHandlers.currentLease()==nil && !routeStage.presentationAvailable,"initial gate cannot grant input")
            let routeRun=try routeStage.resume(),routeGPU=try makeGPU(),routeOwner=routeStage.scope48PhysicalOwnerForMetalTest
            try need(routeHandlers.currentLease()==routeRun && !routeStage.presentationAvailable,"physical-only test lease")
            try need(try routeStage.openAsterionSource(run:routeRun,terrain:resource.terrain,obstacles:obstacle,population:.init(facades:facades,skyline:horizon,palms:palms,parked:parked,appearance:appearance,decoration:decoration)),"actual selected scope48 render source")
            var touches=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:routeHandlers),routeSteer=0.0
            let point=NativeInputPoint(x:100,y:100)
            try need(touches.begin(900,control:.gas,point:point)&&touches.begin(901,control:.brake,point:point),"actual route pedal pair")
            touches.move(900,point:.init(x:100,y:40),over:.gas);touches.move(901,point:.init(x:100,y:40),over:.brake)
            var owners=[189],rendered=Set<Int>(),newProps=[Int:Set<Int>](),window=routeStage.readout.physicsTileIDs
            var routeMax=0.0,first=[Int:Int](),frames=0,observed=0,peak=window.count,roadTicks=0,mapChecks=0,windowChanges=0,trafficTicks=[Int](),lastTraffic=0
            var groundOwners=Set<Int>(),facadeOwners=Set<Int>(),originalUrnVisible=false,actualUrnHidden=false,seenUrnHit=false
            // Fixed first/middle/last samples for every genuinely driven new owner;
            // include traffic/prop event frames, not a gratuitous full-rate GPU soak.
            let traversed=Set(journey.owners).intersection(newIDs)
            var midSamples=Set<Int>()
            for id in traversed {
                let ts=journey.rows.enumerated().filter{$0.element.state.owner==id}.map{$0.offset+1}
                try need(!ts.isEmpty,"actual witness owner interval")
                for n in [0,ts.count/3,ts.count/2,ts.count*2/3,ts.count-1]{midSamples.insert(ts[n])}
            }
            if spec.label=="south-urn"{midSamples.formUnion([4250,4260,4270,4278,4279,4280,4290,4300,4310,4330,4340,4350])}
            var gpuTimes=[Double](),encoderTimes=[Double](),drawTicks=[Int]()
            let warp=routeStage.readout.snapshot.recoveryWarp
            @MainActor func drawRoute(_ id:Int,_ tick:Int)throws{
                let f=try nonnil(routeStage.prepareAsterionSource(run:routeRun,width:w,height:h),"source seam frame")
                let cmd=try nonnil(queue.makeCommandBuffer(),"route GPU command")
                let begin=DispatchTime.now().uptimeNanoseconds
                let count=try nonnil(routeStage.withAsterionScene(f){p,auth,run,current in
                    try need(current()&&f.palette.owner==id&&p.source.sourceReadout.snapshot==routeStage.readout.snapshot&&p.source.camera.pose.physicalOwner==routeOwner,"same physical/render source and owner")
                    try need(!p.terrain.batches.isEmpty && !p.facadeRows.isEmpty&&p.source.population?.parked != nil&&p.source.population?.decoration != nil,"complete actual source packet")
                    let street=try selector.selectReduced(eye:p.source.camera.view.eye,planes:p.source.camera.terrainInput.planes,
                        snapshot:routeStage.readout.snapshot,reach:p.source.camera.terrainInput.reach)
                    if traversed.contains(id){
                        var props=newProps[id,default:[]]
                        for sid in street.batches.flatMap(\.ids){if let q=archive.streetCollider(sid),try CityTileGrid.owner(q.x,q.z)==id{props.insert(sid)}}
                        newProps[id]=props
                        if f.terrain.flatMap(\.rows).contains(where:{$0.owner==id}){groundOwners.insert(id)}
                        if p.facadeRows.contains(where:{$0.mesh.id==id}){facadeOwners.insert(id)}
                    }
                    if spec.label=="south-urn" {
                        let snap=p.source.sourceReadout.snapshot,visible=street.batches.flatMap(\.ids).contains(3958)
                        if snap.streetHistory.total==0 && visible{originalUrnVisible=true}
                        if snap.streetHistory.active.contains(where:{$0.id==3958}) {
                            try need(!visible,"actual source render hides original broken urn")
                            let b=snap.pose.body
                            let i=X44StreetInput(eye:p.source.camera.view.eye,planes:p.source.camera.terrainInput.planes,body:SIMD3(b.x,b.altitude,b.z),trafficClock:snap.trafficHistory!.clock,reach:p.source.camera.terrainInput.reach)
                            let undamaged=try selector.select(i).batches.flatMap(\.ids).contains(3958)
                            actualUrnHidden = actualUrnHidden || undamaged
                        }
                    }
                    // Depth retained explicitly in the real offscreen path
                    // for readback. Product-only discard policy stays intact.
                    return try routeGPU.encode(p,authority:auth,run:run,command:cmd,color:color,depth:depth,current:current)
                },"actual route GPU packet")
                try need(count.terrain>0&&count.facade>0&&count.player>0&&count.sky==1&&count.optics==1,"full actual scene")
                try need(try routeStage.withAsterionScene(f){_,_,_,_ in true}==nil,"duplicate source declined")
                encoderTimes.append(Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6)
                cmd.commit();cmd.waitUntilCompleted()
                try need(cmd.status == .completed,"real route command terminal")
                let gpu=(cmd.gpuEndTime-cmd.gpuStartTime)*1000
                try need(gpu.isFinite&&gpu>0,"actual GPU timestamps")
                gpuTimes.append(gpu)
                // Every sampled seam/first/last frame, not merely a command
                // completion, receives an actual color AND depth readback.
                let copy=try nonnil(queue.makeCommandBuffer(),"route readback"),blit=try nonnil(copy.makeBlitCommandEncoder(),"route readback encoder")
                for (texture,buffer) in [(color,readback),(depth,depthReadback)]{
                    blit.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:w,height:h,depth:1),
                        to:buffer,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*h)
                }
                blit.endEncoding();copy.commit();copy.waitUntilCompleted()
                try need(copy.status == .completed,"real owner pixel readback")
                let rgba=words(readback),z=words(depthReadback),nonblack=rgba.reduce(0){$0+(($1&0x00ffffff) != 0 ? 1:0)},occupied=z.reduce(0){$0+(Float(bitPattern:$1)<1 ? 1:0)}
                try need(rgba.count==w*h&&nonblack>0&&z.count==w*h&&occupied>0&&z.allSatisfy{let n=Float(bitPattern:$0);return n.isFinite&&(0...1).contains(n)},"real new-owner render output")
                rendered.insert(id);drawTicks.append(tick);frames+=1
                print("ASHLEY_CITY_SCOPE48_OWNER_GPU route=\(spec.label) tick=\(tick) owner=\(id) terrain=\(count.terrain) facade=\(count.facade) street=\(count.street) traffic=\(count.traffic) nonblack=\(nonblack) occupiedDepth=\(occupied) propsByOwner=\(newProps.mapValues{$0.sorted()}) gpuMs=\(gpu)")
                try need(!routeStage.presentationAvailable,"real GPU completion did not grant display/input")
            }
            for t in 0...journey.rows.count{
                if t>0{
                    let r=journey.rows[t-1].command
                    try need([0.0,0.4].contains(r.throttle)&&[0.0,0.4].contains(r.brake)&&[-1.0,0.0,1.0].contains(r.steer)&&r.handbrake==0 && !r.nitro,"actual discrete arrow input bounds")
                    touches.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas)
                    touches.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
                    if routeSteer != r.steer{
                        if routeSteer != 0{touches.end(902,terminal:.ended,point:point)}
                        if r.steer != 0{try need(touches.begin(902,control:r.steer<0 ? .left:.right,point:point),"actual steering touch")}
                        routeSteer=r.steer
                    }
                }
                let prior=routeStage.readout.snapshot
                let step=try nonnil(routeStage.advance(at:800+Double(t)*TickClock.stepSeconds,run:routeRun),"actual Apple physical callback")
                if step.committed != (t==0 ? 0:1)||step.discarded != 0||step.readout.phase != .running {
                    print("ASHLEY_CITY_SCOPE48_ROUTE_REFUSAL route=\(spec.label) tick=\(t) priorTick=\(prior.ticks) atomic=\(step.readout.snapshot==prior) evidence=\(String(describing:routeStage.routeStopEvidence))")
                    throw Fail.message("unexpected exact source route refusal \(spec.label) at \(t)")
                }
                let s=step.readout.snapshot,b=s.pose.body,id=try CityTileGrid.owner(b.x,b.z)
                let ids=step.readout.physicsTileIDs,changed=owners.last != id,swap=window != ids
                try need(ids.count<=4&&ids.contains(id)&&step.readout.physicsHeightBytes==ids.count*6724&&routeStage.scope48PhysicalOwnerForMetalTest==routeOwner && !routeStage.presentationAvailable,"bounded physical streaming and same owner")
                let map=try NativeCityMapSnapshot(x:b.x,z:b.z,azimuth:b.azimuth,tick:t,sealed:domain.tileIDs,resident:ids,atlas:atlas)
                try need(map.tile==id&&map.sealed.count==48&&map.sealed==archive.tileIDs,"exact current map and no fabricated display")
                if t==0{try need(b.x==0&&b.z==127&&b.azimuth==0&&s.ticks==0&&ids==CityTileGrid.scopeIDs,"actual original constructor")}
                else{
                    let q=journey.rows[t-1].state
                    try need(s.ticks==t&&s.recoveryWarp==warp&&s.ground.kind == .terrain&&q.ground=="terrain"&&id==q.owner&&s.pose.gear==q.gear&&s.pose.reverse==q.reverse&&b.airborne==q.airborne&&s.wallHistory.gameHits==q.hits&&s.streetHistory.total==q.streetTotal&&s.streetHistory.active.map(\.id)==q.streetActive&&s.trafficHistory?.destroyed==q.trafficDestroyed&&s.closePasses==q.closePasses,"exact original discrete route \(spec.label) \(t)")
                    for (x,y) in zip([b.x,b.z,b.altitude,b.azimuth,b.mx,b.mz,s.pose.yawRate,s.pose.s],[q.x,q.z,q.y,q.a,q.mx,q.mz,q.yaw,q.s]){
                        let e=abs(x-y);try need(e.isFinite&&e<=1e-5,"Apple original coordinate bound \(spec.label) \(t)");routeMax=max(routeMax,e)
                    }
                    try need(abs(map.point.x-q.x-1080)<=1e-5&&abs(map.point.z-q.z-1080)<=1e-5,"original map marker")
                    try need(map.district==q.district&&atlas.zone(b.x,b.z)==q.zone,"original district/zone marker")
                    if q.roadDistance<8{roadTicks+=1}
                    if let hits=q.streetEvents {
                        try need(s.streetHistory.active.count==hits.count,"exact source hit count")
                        for (h,j) in zip(s.streetHistory.active,hits){try need(h.id==j.id&&h.seq==j.seq&&h.sound==j.sound&&abs(h.at-j.at)<1e-5&&h.vx==j.vx&&h.vz==j.vz&&(h.vx==0&&h.vx.sign == .minus)==j.vxNegZero&&(h.vz==0&&h.vz.sign == .minus)==j.vzNegZero,"exact source event words")}
                        if s.streetHistory.total>0{try need(s.streetHistory.total==1&&s.streetHistory.revision==1&&s.streetHistory.active.map(\.id)==[3958]&&s.streetHistory.audio?.id==3958&&s.streetHistory.queue.map(\.id)==[3958],"actual same original single urn hit");seenUrnHit=true}
                    }
                    for dx in [-9.0,9.0]{for dz in [-9.0,9.0]{
                        let halo=try CityTileGrid.owner(prior.pose.body.x+dx,prior.pose.body.z+dz)
                        try need(archive.tileIDs.contains(halo),"no unqualified footprint")
                    }}
                    mapChecks+=1
                }
                if changed&&first[id]==nil{first[id]=t}
                let traffic=s.trafficHistory?.destroyed ?? -1,trafficChanged=traffic != lastTraffic
                if trafficChanged{trafficTicks.append(t);lastTraffic=traffic}
                peak=max(peak,ids.count);window=ids
                if changed{owners.append(id)};if swap{windowChanges+=1}
                // The only actual source material/GPU frames are the first,
                // final, physical-owner seams, and resident-window seams.
                if t==0||changed||swap||trafficChanged||midSamples.contains(t)||t==journey.rows.count {try autoreleasepool{try drawRoute(id,t)}}
                else{try need(try routeStage.observeScope48ForMetalTest(run:routeRun,width:w,height:h),"unrendered actual callback observed");observed+=1}
            }
            let propOwners=Set(newProps.filter{!$0.value.isEmpty}.keys)
            try need(owners==journey.owners&&rendered==Set(owners)&&first==spec.first&&frames+observed==journey.rows.count+1&&mapChecks==journey.rows.count&&groundOwners==traversed&&facadeOwners==traversed&&propOwners==traversed&&roadTicks==spec.roadTicks&&trafficTicks==spec.trafficTicks,"all exact original rendered owners, event and actual terrain/facades/props \(spec.label)")
            if spec.label=="south-urn"{try need(seenUrnHit&&originalUrnVisible&&actualUrnHidden,"original actual visible→broken urn state and hit")}
            else{try need(!seenUrnHit,"no candidate prop state on baseline tape")}
            let pre=routeStage.readout.snapshot,recovered=try routeStage.recover(run:routeRun),b=recovered.snapshot.pose.body
            try need(recovered.phase == .paused(.recovered)&&recovered.snapshot.ticks==pre.ticks&&recovered.snapshot.pose.time==pre.pose.time&&recovered.snapshot.pose.s==pre.pose.s&&recovered.snapshot.recoveryWarp==pre.recoveryWarp.map{$0+1}&&routeStage.scope48PhysicalOwnerForMetalTest==routeOwner&&b.v==0&&abs(b.x-journey.recovery.x)<1e-5&&abs(b.z-journey.recovery.z)<1e-5&&abs(b.azimuth-journey.recovery.azimuth)<1e-5&&routeHandlers.currentLease()==nil&&routeStage.activeRun==nil,"same original explicit Recover")
            let map=try NativeCityMapSnapshot(x:b.x,z:b.z,azimuth:b.azimuth,tick:recovered.snapshot.ticks,sealed:domain.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas)
            try need(map.tile==spec.recoverOwner&&map.sealed==archive.tileIDs&&map.sealed.count==48&&abs(map.point.x-b.x-1080)<1e-10&&abs(map.point.z-b.z-1080)<1e-10,"actual recovered map owner")
            if !previousDomain.tileIDs.contains(map.tile){
                do{_=try NativeCityMapSnapshot(x:b.x,z:b.z,azimuth:b.azimuth,tick:recovered.snapshot.ticks,sealed:previousDomain.tileIDs,resident:recovered.physicsTileIDs,atlas:atlas);throw Fail.message("old41 accepted new recovered resident")}
                catch NativeCityMapError.invalidScope{}
            }
            var mapGrant=NativeCityMapAdmission()
            let ticket=try nonnil(mapGrant.begin(focused:true,paused:true),"paused actual map grant")
            try need(mapGrant.begin(focused:true,paused:true)==nil&&mapGrant.close(ticket) && !mapGrant.close(ticket)&&routeStage.activeRun==nil&&routeHandlers.currentLease()==nil&&routeStage.advance(at:2000,run:routeRun)==nil&&routeStage.readout.snapshot==recovered.snapshot,"paused map cannot reopen stale run")
            try routeStage.retire();try need(routeStage.readout.phase == .retired&&routeStage.readout.physicsHeightBytes==0 && !routeStage.presentationAvailable,"actual retirement")
            print("ASHLEY_CITY_SCOPE48_ACTUAL_ROUTE_GPU_PASS route=\(spec.label) device=\(device.name) ticks=\(journey.rows.count) owners=\(owners) firstEntry=\(first) frames=\(frames) sampledTicks=\(drawTicks) observed=\(observed) peak=\(peak) windows=\(windowChanges) maxPoseResidual=\(routeMax) cpuP95Ms=\(p95(encoderTimes)) gpuP95Ms=\(p95(gpuTimes)) groundOwners=\(groundOwners.sorted()) facadeOwners=\(facadeOwners.sorted()) trafficTicks=\(trafficTicks) urnHit=\(seenUrnHit) urnVisible=\(originalUrnVisible) urnHidden=\(actualUrnHidden) propsByOwner=\(newProps.mapValues{$0.sorted()}) mapChecks=\(mapChecks) recoverOwner=\(map.tile) recover=\(b.x),\(b.z) sameDefaultOrbital=true actualOffscreen=true actualDrawable=false physicalDevice=false")
            return (journey.rows.count,frames,observed)
        }
        var ticks=0,frames=0,observed=0
        for spec in specs {
            let result=try autoreleasepool{try probeRoute(spec)}
            ticks+=result.ticks;frames+=result.frames;observed+=result.observed
        }
        try need(ticks==(testLight ? 20769:16211)&&frames+observed==ticks+specs.count&&CityExpandedWorldDomain.product == expectedProduct,"all exact routes; actual product selection unchanged")
        print("ASHLEY_CITY_SCOPE48_ALL_ROUTE_GPU_PASS routes=\(specs.count) lightQualification=\(testLight) ticks=\(ticks) frames=\(frames) observations=\(observed) sameSelectedProductSource=true sequentialOwnerRenderers=true singleSwiftBuild=true compiledDefault=\(CityExpandedWorldDomain.product.label) actualProductFlag=true actualOffscreen=true actualDrawable=false physicalDevice=false noIPA=true")
    }
}
