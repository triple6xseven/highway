import Foundation
import Metal
private enum Fail:Error {case message(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw Fail.message(what)}}
private func nonnil<T>(_ t:T?,_ what:String)throws->T {guard let t else{throw Fail.message(what)};return t}
@main @MainActor enum AppleProductSmoke {
    static func main()throws {
        let a=CommandLine.arguments
        try need(a.count==7,"source resources, physical archive, two supplements, owner, compiled libraries")
        let root=URL(fileURLWithPath:a[1]),physicalRoot=URL(fileURLWithPath:a[2]),prior=URL(fileURLWithPath:a[3]),expanded=URL(fileURLWithPath:a[4]),owner=URL(fileURLWithPath:a[5]),libs=URL(fileURLWithPath:a[6])
        let device=try nonnil(MTLCreateSystemDefaultDevice(),"actual Apple Metal device")
        let queue=try nonnil(device.makeCommandQueue(),"actual command queue")
        func library(_ n:String)throws->MTLLibrary{try device.makeLibrary(URL:libs.appendingPathComponent(n+".metallib"))}
        let resource=try CityComposedVisualResources.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1"))
        let old=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot)
        let archive=try CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)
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
        func makeGPU()throws->CityAsterionSceneMetal{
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
        func target(_ format:MTLPixelFormat)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false)
            d.storageMode = .private;d.usage = .renderTarget
            return try nonnil(device.makeTexture(descriptor:d),"actual private target")
        }
        let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
        let readback=try nonnil(device.makeBuffer(length:row*h,options:.storageModeShared),"one color readback")
        let depthReadback=try nonnil(device.makeBuffer(length:row*h,options:.storageModeShared),"one depth readback")
        // Actual product (not the qualificationForMetalTest constructor).
        // Apple offscreen target has no drawable callback; no permit may
        // ever arm input, even after genuine successful Metal completion.
        let gpu=try makeGPU(),gpuOwner=UUID()
        let stage=try CityHeliosProductSession.openDrawablePreview(old.stageAssets,physical:physical)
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
        func words(_ b:MTLBuffer)->[UInt32]{
            let p=b.contents().assumingMemoryBound(to:UInt32.self)
            var result=[UInt32]();result.reserveCapacity(w*h)
            for y in 0..<h{result.append(contentsOf:UnsafeBufferPointer(start:p.advanced(by:y*row/4),count:w))}
            return result
        }
        let rgba=words(readback),z=words(depthReadback),nonblack=rgba.reduce(0){$0+(($1&0x00ffffff) != 0 ? 1:0)}
        let occupied=z.reduce(0){$0+(Float(bitPattern:$1)<1 ? 1:0)}
        try need(rgba.count==w*h&&nonblack>w*h/2&&z.count==w*h&&occupied>0&&z.allSatisfy{let a=Float(bitPattern:$0);return a.isFinite&&(0...1).contains(a)},"valid real product color/depth")
        try need(count.terrain>0&&count.facade>0&&count.player>0&&count.parked>0&&count.street>0&&count.sky>0&&count.omittedDynamicIndices==0,"actual full scene draw")
        try need(stage.pause(run:run),"product pause");proof.stop();try stage.retire()
        try need(stage.readout.phase == .retired && handlers.currentLease()==nil,"actual source retirement")
        print("ASHLEY_ASTERION_PRODUCT_GPU_PASS device=\(device.name) extent=\(w)x\(h) nonblack=\(nonblack) occupiedDepth=\(occupied) terrain=\(count.terrain) facade=\(count.facade) player=\(count.player) parked=\(count.parked) street=\(count.street) noPreDisplayInput=true ticks=0 offscreen=true actualDrawable=false physicalDevice=false")
    }
}
