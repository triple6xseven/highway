import Foundation
import Metal
import CryptoKit
private enum GateFailure:Error {case message(String)}
private func require(_ value:Bool,_ what:String)throws{if !value{throw GateFailure.message(what)}}
private func need<T>(_ value:T?,_ what:String)throws->T{guard let x=value else{throw GateFailure.message(what)};return x}
private func sha(_ d:Data)->String{SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
@main @MainActor enum AppleWestOffscreen {
    struct Tape:Decodable {
        struct Row:Decodable{struct State:Decodable{let x,z,y,a,mx,mz,yaw,s:Double,owner,hits:Int};let command:PassAssistCommand,state:State}
        struct Recovery:Decodable{let x,z,azimuth,s:Double}
        let sourceRevision,sourceTree:String,ticks:Int,rows:[Row],recovery:Recovery,recoveryOwner:Int
    }
    struct Route{let name,hash:String,ticks:Int;let draws:Set<Int>;let refusal:Bool}
    static let routes:[Route]=[
        .init(name:"west-three-orchid-final",hash:"a999382640f0c2c6d02eeb1f7dcbb12e718698364f256c3da21fff401cc4d7ca",ticks:11922,draws:[0,9565,9566,9699,9700,9791,9882,9883,10665,10666,10667,11382,11383,11653,11922],refusal:false),
        .init(name:"west-stem-contact",hash:"7aa4be4ed5ca1b03ad5853441a765837263a2e472a98076702adee2a2c2df926",ticks:11608,draws:[0,9700,9883,11607,11608],refusal:false),
        .init(name:"west-other-stem-contact",hash:"f2f46e40f17c6d63b31276d18fa3aae3200db88f9185b9246d3d85e4df89984f",ticks:11564,draws:[0,9700,9883,11563],refusal:true)]
    static func main()throws {
        let a=CommandLine.arguments;try require(a.count==6,"usage: resources tapes maclibs output graph")
        let root=URL(fileURLWithPath:a[1]),tapes=URL(fileURLWithPath:a[2]),libs=URL(fileURLWithPath:a[3]),out=URL(fileURLWithPath:a[4],isDirectory:true),graph=a[5]
        try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        let d=try need(MTLCreateSystemDefaultDevice(),"actual device"),queue=try need(d.makeCommandQueue(),"one actual command queue")
        let names=["Terrain","Buildings","Traffic","Street","Skyline","Player","Sky","Palm","Parked","Landmarks","BuildingGlow","BiomeAir","default","ReefBoundary","BuildingsReef","CityParkedTrafficReef","CityReefGardenManta","CityReefWraith","CityReefParticulate","CityReefShoal","CityReefWhale","CityOriginalKeep"]
        var libraries=[String:MTLLibrary]();for n in names{libraries[n]=try d.makeLibrary(URL:libs.appendingPathComponent(n+".metallib"))}
        func lib(_ n:String)throws->MTLLibrary{try need(libraries[n],"authenticated compiled \(n)")}
        let domain=CityExpandedWorldDomain.observedWestOrchid147
        try require(domain.available&&CityExpandedWorldDomain.product == .observedNorthCorridor144&&CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.observedNorthCorridor144.ids,"private West147 physical+source, product144")
        let physical=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName),domain:domain,heightRoot:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName))
        let receipt=try need(physical.matchedCollisionReceipt,"matched source")
        let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot,matchedCollision:receipt),scope=try CityAsterionSceneScope(archive:archive)
        try require(archive.tileIDs.count==147&&archive.staticCount==492&&archive.streetCount==4758&&sha(physical.terrain)=="06b0659d0c8cc4592720bcfeeba8aef6a0fc8360f1749c944c46236d0ae81a5c"&&scope.contains(110)&&scope.contains(111)&&scope.contains(112) && !scope.contains(109) && !scope.contains(166),"exact matched visual scope")
        let rootComposed=root.appendingPathComponent("CityComposedVisualAssetsV1"),composed=try CityComposedVisualResources.load(root:rootComposed),legacy=try CityPracticeResourceBundle.load(root:rootComposed.appendingPathComponent("CityPracticeAssets"))
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings")),facades=try CityHeliosFacadeSupplement.loadProductAsterion(base:base,bundleRoot:root)
        try require(facades.ranges.count==324,"all original facade owners")
        let skyRoot=root.appendingPathComponent("CityAdvancedSkyX33"),sky=try CityAdvancedSkyGeometry.load(positions:Data(contentsOf:skyRoot.appendingPathComponent("SkyPositions.bin")),indices:Data(contentsOf:skyRoot.appendingPathComponent("SkyIndices.bin")))
        let horizon=try CitySkylineVisualResources.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Skyline")),palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),archive:archive),parked=try CityParkedTrafficArchive(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/ParkedTraffic.native.bin")),registry:try CityTrafficRegistry(data:physical.registry))
        let placement=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements")),palmPack=try CityAdvancedPalmMetal.loadPack(palmDescriptor:legacy.stageAssets.palmDescriptor,packageRoot:legacy.stageAssets.palmPackageRoot)
        let obstacle=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json")),landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json"))),glow=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityAsterionGlow"))
        let decoration=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        let lookRoot=root.appendingPathComponent("ZxcAppearanceStockV1"),folder=lookRoot.appendingPathComponent("vehicles/zxc-mobile"),manifest=try Data(contentsOf:lookRoot.appendingPathComponent("catalog.json"))
        try require(sha(manifest)=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81","actual stock appearance catalog")
        let store=try ZxcAccessoryKitStore(manifest:manifest,root:lookRoot,device:d,library:lib("default"),color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1,renderMode:.boundOpaqueOnly),descriptor=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),factory=try NativeVehicleFinish.stock(vehicleID:31),appearance=try ZxcAppearanceSelectionOwner(store:store,initial:descriptor,projectedPixels:512,finish:factory,allowOriginalStripe:true)
        let forest=try CityOriginalForestResources.load(root:root.appendingPathComponent(CityOriginalForestResources.directory),archive:archive),fauna=try CityOriginalReefFaunaResources.load(root:root.appendingPathComponent(CityOriginalReefFaunaResources.directory)),keep=try CityOriginalKeepResources.load(root:root.appendingPathComponent(CityOriginalKeepResources.directory),archive:archive)
        let crest=try CityCrestVisualSupport.load(base:folder.appendingPathComponent("geometry.json"),sidecar:folder.appendingPathComponent("materials.json"),catalogRoot:lookRoot)
        var population=CityAsterionPopulationAssets(facades:facades,skyline:horizon,palms:palms,parked:parked,appearance:appearance,decoration:decoration);population.forest=forest
        var core=CityAsterionSceneMetal.CoreAssets(sky:sky,palm:palmPack,palmCatalogue:palms,parked:parked,zxcBase:folder.appendingPathComponent("geometry.json"),zxcSidecar:folder.appendingPathComponent("materials.json"));core.forest=forest;core.fullOriginalInk=try CityOriginalInkResource.load(root:root.appendingPathComponent(CityOriginalInkResource.directory));core.reefEffects=try CityOriginalReefEffectsResources.load(root:root.appendingPathComponent(CityOriginalReefEffectsResources.directory));core.reefFauna=fauna;core.keep=keep
        var coreLibraries=try CityAsterionSceneMetal.CoreLibraries(player:lib("Player"),sky:lib("Sky"),palm:lib("Palm"),parked:lib("Parked"));coreLibraries.reefFacadeLibrary=try lib("BuildingsReef");coreLibraries.reefParkedLibrary=try lib("CityParkedTrafficReef");coreLibraries.reefGardenLibrary=try lib("CityReefGardenManta");coreLibraries.reefWraithLibrary=try lib("CityReefWraith");coreLibraries.reefParticulateLibrary=try lib("CityReefParticulate");coreLibraries.reefShoalLibrary=try lib("CityReefShoal");coreLibraries.reefWhaleLibrary=try lib("CityReefWhale");coreLibraries.keepLibrary=try lib("CityOriginalKeep")
        var decor=try CityAsterionSceneMetal.DecorationAssets(data:decoration,landmarkLibrary:lib("Landmarks"),glowLibrary:lib("BuildingGlow"),airLibrary:lib("BiomeAir"));decor.reefBoundaryLibrary=try lib("ReefBoundary")
        do{_=try CityHeliosProductSession.openSelectedDrawablePreview(legacy.stageAssets,physical:physical,domain:domain);throw GateFailure.message("unqualified selected drawable accepted")}catch CityHeliosProductSession.Failure.invalidStage{}
        func makeGPU()throws->CityAsterionSceneMetal {
            let upload=try need(queue.makeCommandBuffer(),"actual immutable resource upload")
            let gpu=try CityAsterionSceneMetal(queue:queue,upload:upload,resources:composed,facades:facades,placements:placement,distant:horizon,terrainLibrary:lib("Terrain"),facadeLibrary:lib("Buildings"),trafficLibrary:lib("Traffic"),streetLibrary:lib("Street"),skylineLibrary:lib("Skyline"),coreAssets:core,coreLibraries:coreLibraries,decorationAssets:decor)
            upload.commit();upload.waitUntilCompleted();try require(upload.status == .completed && upload.error==nil,"actual upload terminal");return gpu
        }
        func texture(_ format:MTLPixelFormat,_ w:Int,_ h:Int)throws->MTLTexture{let t=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false);t.storageMode = .private;t.usage = .renderTarget;return try need(d.makeTexture(descriptor:t),"actual offscreen attachment")}
        func readback(_ cmd:MTLCommandBuffer,_ textures:[MTLTexture],_ w:Int,_ h:Int)throws->[Data] {
            let e=try need(cmd.makeBlitCommandEncoder(),"raw GPU copy"),pitch=((w*4+255)/256)*256
            var buffers=[MTLBuffer]();for t in textures{let b=try need(d.makeBuffer(length:pitch*h,options:.storageModeShared),"raw plane buffer");e.copy(from:t,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:w,height:h,depth:1),to:b,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:pitch*h);buffers.append(b)};e.endEncoding();cmd.commit();cmd.waitUntilCompleted();try require(cmd.status == .completed&&cmd.error==nil,"real GPU terminal")
            return buffers.map{b in var data=Data();for y in 0..<h{data.append(Data(bytes:b.contents().advanced(by:y*pitch),count:w*4))};return data}
        }
        var output=[[String:Any]](),union=Set<Int>(),stale=0,commands=0,negative=0,successfulRecover=Set<Int>()
        let selector=try CityX44StreetSelector(pack:placement,mesh:composed.street)
        for route in routes {
            let bytes=try Data(contentsOf:tapes.appendingPathComponent(route.name+".json"));try require(sha(bytes)==route.hash,"exact original controls");let t=try JSONDecoder().decode(Tape.self,from:bytes)
            try require(t.ticks==route.ticks&&t.rows.count==route.ticks&&t.sourceRevision==CityTileGrid.sourceRevision&&t.sourceTree==CityTileGrid.sourceTree,"original route identity")
            let session=try CityHeliosProductSession.qualifyWest147Offscreen(legacy.stageAssets,physical:physical),gpu=try makeGPU(),owner=session.physicalOwnerForHost,handlers=try need(session.handlers(),"real input handlers")
            try require(session.confirmAttachment(true),"actual attachment");session.setFocused(true);session.certifyLayout(true);let run=try session.resume(),point=NativeInputPoint(x:100,y:100)
            try require(try session.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacle,population:population,crestSupport:crest),"actual source open")
            var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0,last:CityAsterionSourceFrame?,stopped=0,routeCommands=0,staleThis=false
            try require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"two authentic pedal controls");touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
            try require(try need(session.advance(at:1000,run:run),"actual initial callback").committed==0,"zero tick start")
            func frame(_ captured:CityStageRun,_ label:String)throws {
                if let last{try require(!session.acceptsAsterionSource(last),"previous source refused")}
                let f=try need(try session.prepareAsterionSource(run:captured,width:986,height:455),"actual current material \(label)")
                try require(f.sceneScope==scope && f.sourceReadout==session.readout && f.camera.pose.physicalOwner==owner && !f.productionAvailable,"same bound physical owner")
                var record:[String:Any]?
                let accepted=try session.withAsterionScene(f){p,authority,traffic,current -> Bool in
                    let w=p.input.width,h=p.input.height,color=try texture(.bgra8Unorm_srgb,w,h),depth=try texture(.depth32Float,w,h),cmd=try need(queue.makeCommandBuffer(),"actual scene command")
                    if !staleThis{let staleCommand=try need(queue.makeCommandBuffer(),"discarded stale command");do{_=try gpu.encode(p,authority:authority,run:traffic,command:staleCommand,color:color,depth:depth,current:{false});throw GateFailure.message("stale GPU source encoded")}catch CityHeliosRenderFailureX43.stale{};try require(staleCommand.status == .notEnqueued&&current(),"no stale command queued");stale+=1;staleThis=true}
                    let n=try gpu.encode(p,authority:authority,run:traffic,command:cmd,color:color,depth:depth,current:current),rows=try selector.selectReduced(eye:p.source.camera.view.eye,planes:p.input.planes,snapshot:session.readout.snapshot,reach:p.input.reach)
                    try require(n.terrain==p.terrain.batches.count&&n.terrain>0&&n.facade==p.facadeRows.count&&n.sky==1&&n.player>=5&&current(),"real shared actual source layers")
                    let planes=try readback(cmd,[color,depth],w,h);try require(current()&&planes.count==2,"terminal still current")
                    let nonBlack=planes[0].withUnsafeBytes{(r:UnsafeRawBufferPointer)->Int in var n=0;for i in stride(from:0,to:r.count,by:4){if r[i] != 0 || r[i+1] != 0 || r[i+2] != 0{n+=1}};return n}
                    var covered=0;try planes[1].withUnsafeBytes{(r:UnsafeRawBufferPointer) in for i in stride(from:0,to:r.count,by:4){let z=Float(bitPattern:UInt32(littleEndian:r.loadUnaligned(fromByteOffset:i,as:UInt32.self)));try require(z.isFinite&&(0...1).contains(z),"real finite normalized depth");if z<1{covered+=1}}};try require(nonBlack>0&&covered>0,"nonblank actual color and depth")
                    let prefix=route.name+"-"+label,colorName=prefix+"-color.bin",depthName=prefix+"-depth.bin";try planes[0].write(to:out.appendingPathComponent(colorName));try planes[1].write(to:out.appendingPathComponent(depthName))
                    let b=f.sourceReadout.snapshot.pose.body,view=f.camera.view
                    let facade=p.facadeRows.map{r ->[String:Any] in ["id":r.mesh.id,"start":r.start,"count":r.count,"runs":r.runs.map{[$0.lowerBound,$0.upperBound]},"offset":[r.offsetX,r.offsetZ],"inner":r.inner,"clipZ":r.clipZ]}
                    record=["route":route.name,"label":label,"index":label=="recover" ? route.ticks+1:f.tick,"tick":f.tick,"owner":f.palette.owner,"x":b.x,"z":b.z,"eye":[view.eye.x,view.eye.y,view.eye.z],"clip":view.glClip.map{[$0.x,$0.y,$0.z,$0.w]},"planes":view.planes,"facade":facade,"street":rows.batches.flatMap(\.ids),"terrain":f.terrain.flatMap(\.rows).map(\.owner),"palette":f.palette.words,"physical":f.sourceReadout.physicsTileIDs,"actualSource":f.sourceID.uuidString,"actualCamera":f.camera.id.uuidString,"physicalDisplay":false,"counts":[n.terrain,n.facade,n.street,n.traffic,n.skyline,n.streetGlow,n.player,n.sky,n.palms,n.parked,n.optics,n.rail,n.pine],"color":colorName,"depth":depthName,"colorSHA":sha(planes[0]),"depthSHA":sha(planes[1]),"nonBlack":nonBlack,"coveredDepth":covered,"actualTerminal":true]
                    return true
                }
                try require(accepted==true&&record != nil && !session.presentationAvailable,"accepted no drawable")
                try require(try session.withAsterionScene(f){_,_,_,_ in true}==nil,"duplicate source refused")
                output.append(try need(record,"actual record"));if [110,111,112].contains(f.palette.owner){union.insert(f.palette.owner)};commands+=1;routeCommands+=1;last=f
            }
            try frame(run,"0")
            for (i,row) in t.rows.enumerated(){let tick=i+1,c=row.command,prior=session.readout.snapshot
                touch.move(900,point:.init(x:100,y:40+(c.throttle==0 ? 0:24)),over:.gas);touch.move(901,point:.init(x:100,y:40+(c.brake==0 ? 0:24)),over:.brake)
                if c.steer != steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if c.steer != 0{try require(touch.begin(902,control:c.steer<0 ? .left:.right,point:point),"source steer")};steer=c.steer}
                let step=try need(session.advance(at:1000+Double(tick)*TickClock.stepSeconds,run:run),"actual Stage advance")
                if step.committed==0{let f=try need(session.routeStopEvidence,"actual refusal");try require(route.refusal&&tick==11564&&f.cause.contains("1166")&&f.committedTick==11563&&session.readout.snapshot==prior&&session.activeRun==nil&&handlers.currentLease()==nil,"unsupported 1166 atomic refusal");if let last{try require(!session.acceptsAsterionSource(last),"refused prior source not current")};try require(try session.prepareAsterionSource(run:run,width:986,height:455)==nil,"no frame on refused tick");negative+=1;stopped=tick;break}
                let b=step.readout.snapshot.pose.body,w=row.state;try require(step.committed==1&&step.discarded==0&&abs(b.x-w.x)<1e-5&&abs(b.z-w.z)<1e-5&&(try CityTileGrid.owner(b.x,b.z))==w.owner&&step.readout.snapshot.wallHistory.gameHits==w.hits,"original actual source tick \(tick)")
                if route.draws.contains(tick){try frame(run,String(tick))}else{try require(try session.observeWest147Offscreen(run:run,width:986,height:455),"actual skipped interval")}
            }
            if route.refusal{try require(stopped==11564&&routeCommands==route.draws.count,"exact refused route")}
            else {try require(session.readout.snapshot.ticks==route.ticks&&routeCommands==route.draws.count,"all actual route samples");let before=session.readout.snapshot,recovered=try session.recover(run:run),b=recovered.snapshot.pose.body;try require(recovered.snapshot.ticks==before.ticks&&abs(b.x-t.recovery.x)<1e-5&&abs(b.z-t.recovery.z)<1e-5&&(try CityTileGrid.owner(b.x,b.z))==t.recoveryOwner,"actual Recover");if let last{try require(!session.acceptsAsterionSource(last),"pre-Recover rejected")}
                let next=try session.resume();try require(next != run && session.physicalOwnerForHost==owner,"same physical owner new epoch");try require(try session.openAsterionSource(run:next,terrain:composed.terrain,obstacles:obstacle,population:population,crestSupport:crest),"reopen source");try require(try need(session.advance(at:2000,run:next),"Recover callback").committed==0,"zero tick")
                try frame(next,"recover");successfulRecover.insert(t.recoveryOwner)
            }
            try session.retire();try require(!session.presentationAvailable&&session.readout.physicsHeightBytes==0,"actual retirement")
        }
        try require(union==[110,111,112]&&stale==3&&negative==1&&successfulRecover==[111,112]&&commands==26,"private GPU actual full selection")
        let result:[String:Any]=["graph":graph,"actualApple":true,"actualGPU":true,"device":d.name,"productSelection":144,"physicalIPhone":false,"drawablePresented":false,"frames":output,"newOwners":union.sorted(),"completedGPUCommands":commands,"staleRefusals":stale,"negative1166":negative,"recoverOwners":successfulRecover.sorted()]
        try JSONSerialization.data(withJSONObject:result,options:[.sortedKeys,.withoutEscapingSlashes]).write(to:out.appendingPathComponent("RECEIPT.json"))
        print("WEST147_ACTUAL_APPLE_SHARED_SCENE_PASS graph=\(graph) commands=\(commands) owners=\(union.sorted()) product144=true physicalIPhone=false")
    }
}
