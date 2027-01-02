import Foundation
import Metal
import QuartzCore
import CryptoKit
private enum GateFailure:Error {case message(String)}
private func require(_ value:Bool,_ what:String)throws{if !value{throw GateFailure.message(what)}}
private func need<T>(_ value:T?,_ what:String)throws->T{guard let x=value else{throw GateFailure.message(what)};return x}
private func sha(_ d:Data)->String{SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()}
@main @MainActor enum AppleFirstDrawable {
    static func main()throws {
        let a=CommandLine.arguments;try require(a.count==5,"usage: resources maclibs output graph")
        let root=URL(fileURLWithPath:a[1]),libs=URL(fileURLWithPath:a[2]),out=URL(fileURLWithPath:a[3],isDirectory:true),graph=a[4]
        try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        let d=try need(MTLCreateSystemDefaultDevice(),"actual device"),queue=try need(d.makeCommandQueue(),"one actual command queue")
        let names=["Terrain","Buildings","Traffic","Street","Skyline","Player","Sky","Palm","Parked","Landmarks","BuildingGlow","BiomeAir","default","ReefBoundary","BuildingsReef","CityParkedTrafficReef","CityReefGardenManta","CityReefWraith","CityReefParticulate","CityReefShoal","CityReefWhale","CityOriginalKeep"]
        var libraries=[String:MTLLibrary]();for n in names{libraries[n]=try d.makeLibrary(URL:libs.appendingPathComponent(n+".metallib"))}
        func lib(_ n:String)throws->MTLLibrary{try need(libraries[n],"authenticated compiled \(n)")}
        let domain=CityExpandedWorldDomain.product
        try require(domain.available && domain == .observedWestOrchid147 && CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.observedWestOrchid147.ids,"actual activated product147 source")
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
        var receipts=[[String:Any]]()
        func drawFirst(color:MTLTexture,discardDepth:Bool,kind:String)throws {
            let gpu=try makeGPU()
            let session=try CityHeliosProductSession.openSelectedDrawablePreview(legacy.stageAssets,physical:physical,domain:domain)
            let handlers=try need(session.handlers(),"actual selected Stage input handlers")
            try require(session.confirmAttachment(true),"actual one logical attachment")
            session.setFocused(true);session.certifyLayout(true)
            let run=try session.beginDrawablePreview(),initial=session.readout.snapshot
            try require(initial.ticks==0 && initial.pose.body.x==0 && initial.pose.body.z==127 && handlers.currentLease()==nil && !session.presentationAvailable,"actual product first-frame input withheld")
            try require(try session.openAsterionSource(run:run,terrain:composed.terrain,obstacles:obstacle,population:population,crestSupport:crest),"actual source open")
            let step=try need(session.initialDrawableInterval(run:run),"actual zero interval")
            try require(step.committed==0 && step.due==0,"no hidden gameplay advancement")
            let f=try need(try session.prepareAsterionSource(run:run,width:986,height:455),"actual selected first source")
            try require(f.sceneScope==scope && f.sourceReadout==session.readout && f.tick==0,"actual independent source frame identity")
            let depth=try texture(.depth32Float,986,455)
            let record=try session.withAsterionScene(f){p,authority,traffic,current ->[String:Any] in
                let cmd=try need(queue.makeCommandBuffer(),"actual scene command")
                let rejected=try need(queue.makeCommandBuffer(),"stale control")
                do{_=try gpu.encode(p,authority:authority,run:traffic,command:rejected,color:color,depth:depth,discardDepthAfterPass:discardDepth,current:{false});throw GateFailure.message("stale source encoded")}catch CityHeliosRenderFailureX43.stale{}
                try require(rejected.status == .notEnqueued && current(),"stale command not enqueued")
                let n=try gpu.encode(p,authority:authority,run:traffic,command:cmd,color:color,depth:depth,discardDepthAfterPass:discardDepth,current:current)
                try require(n.terrain>0 && n.facade>0 && n.sky==1 && n.player>=5 && current(),"actual full selected scene")
                let identity=try session.drawableIdentity(f,resourceOwner:UUID())
                try require(identity.tick==0 && identity.presentationRequested && cmd.status == .notEnqueued,"actual identity before submission")
                var r:[String:Any]=["kind":kind,"width":color.width,"height":color.height,"framebufferOnly":color.isFramebufferOnly,"usage":color.usage.rawValue,"oldRawUsageAccepted":color.usage.contains(.renderTarget),"storage":color.storageMode.rawValue,
                    "tick":identity.tick,"terrain":n.terrain,"facade":n.facade,"traffic":n.traffic,"sky":n.sky,"player":n.player,"discardDepthAfterPass":discardDepth,"actualPresentation":false]
                if discardDepth {
                    cmd.commit();cmd.waitUntilCompleted()
                    try require(cmd.status == .completed && cmd.error==nil,"actual framebuffer-only whole-scene terminal")
                }else {
                    let planes=try readback(cmd,[color,depth],986,455)
                    let pixels=planes[0].withUnsafeBytes{(r:UnsafeRawBufferPointer)->Int in var n=0;for i in stride(from:0,to:r.count,by:4){if r[i] != 0 || r[i+1] != 0 || r[i+2] != 0{n+=1}};return n}
                    try require(pixels>400000,"actual non-black full scene")
                    try planes[0].write(to:out.appendingPathComponent("offscreen-color.bgra"))
                    try planes[1].write(to:out.appendingPathComponent("offscreen-depth.bin"))
                    r["nonBlack"]=pixels;r["colorSHA"]=sha(planes[0]);r["depthSHA"]=sha(planes[1])
                }
                r["terminal"]=true;return r
            }
            receipts.append(try need(record,"actual scene gate"))
            try require(session.readout.snapshot==initial && handlers.currentLease()==nil && !session.presentationAvailable,"no fake physical presentation or input permit")
            try session.retire()
        }
        try drawFirst(color:texture(.bgra8Unorm_srgb,986,455),discardDepth:false,kind:"privateOffscreen")
        // Real OS framebuffer-only attachment, actual full scene with the
        // live discard-depth choice. Headless CA may have no drawable.
        let layer=CAMetalLayer();layer.device=d;layer.pixelFormat = .bgra8Unorm_srgb;layer.framebufferOnly=true;layer.allowsNextDrawableTimeout=true
        layer.frame=CGRect(x:0,y:0,width:986,height:455);layer.drawableSize=CGSize(width:986,height:455)
        let drawable=layer.nextDrawable()
        if let drawable {
            let t=drawable.texture
            try require(drawable.layer===layer && t.device===d && t.isFramebufferOnly && CityDrawableAttachmentPolicy.color(t) && t.width==986 && t.height==455,"actual layer attachment")
            try drawFirst(color:t,discardDepth:true,kind:"realFramebufferOnlyLayer")
        }
        let output:[String:Any]=["graph":graph,"scope":domain.tileIDs.count,"actualMetal":true,"physicalIPhone":false,"actualPresentation":false,"realLayerAvailable":drawable != nil,"frames":receipts]
        try JSONSerialization.data(withJSONObject:output,options:[.sortedKeys,.withoutEscapingSlashes]).write(to:out.appendingPathComponent("RECEIPT.json"))
        print("CITY_ACTUAL_SELECTED_FIRST_DRAWABLE_PASS graph=\(graph) frames=\(receipts.count) layer=\(drawable != nil) physicalIPhone=false presented=false")
    }
}
