import Foundation
import Metal
private enum Fail:Error {case message(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw Fail.message(what)}}
private func nonnil<T>(_ t:T?,_ what:String)throws->T {guard let t else{throw Fail.message(what)};return t}
@main @MainActor enum AppleOrbitalChecks {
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
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),kit=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.signatureKit())
        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:512,finish:factory)
        func equip(_ d:NativeBodyAppearanceDescriptor,_ finish:NativeVehicleFinish)throws->ZxcAppearanceSelectionOwner.Snapshot{
            let ticket=try appearance.request(d,store:store,finish:finish)
            let prepared=try nonnil(appearance.prepare(ticket,projectedPixels:512),"actual GPU accessory preparation")
            return try nonnil(appearance.commit(prepared),"actual effective appearance")
        }
        let landmarks=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:lab.appendingPathComponent("frame/helios-product-skyrail-relic-x42/AssetPack.v1.json")))
        let glow=try CityBuildingGlowPack.load(root:lab.appendingPathComponent("frame/helios-product-glow-x42"))
        let decoration=CityAsterionDecorationAssets(landmarks:landmarks,glow:glow,hunt:NativeRelicHunt())
        func makeGPU(_ omit:Bool)throws->CityAsterionSceneMetal{
            let upload=try nonnil(queue.makeCommandBuffer(),"one immutable upload")
            let gpu=try CityAsterionSceneMetal(queue:queue,upload:upload,resources:resource,facades:facades,placements:placements,distant:horizon,
            terrainLibrary:library("Terrain"),facadeLibrary:library("Buildings"),trafficLibrary:library("Traffic"),streetLibrary:library("Street"),skylineLibrary:library("Skyline"),
            coreAssets:.init(sky:sky,palm:palmPack,palmCatalogue:palms,parked:parked,zxcBase:folder.appendingPathComponent("geometry.json"),zxcSidecar:folder.appendingPathComponent("materials.json")),
            coreLibraries:.init(player:library("Player"),sky:library("Sky"),palm:library("Palm"),parked:library("Parked")),
            decorationAssets:.init(data:decoration,landmarkLibrary:library("Landmarks"),glowLibrary:library("BuildingGlow"),airLibrary:library("BiomeAir")))
        upload.commit();upload.waitUntilCompleted()
        try need(upload.status == .completed,"real upload completed")
            if omit{gpu.disableParkedForOffscreenComparison()}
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
        struct Capture {
            let rgba,z:[UInt32],count:CityAsterionSceneMetal.Counts
            let snapshot:CitySessionSnapshot,view:[SIMD4<Double>]
        }
        func runOrbital(omit:Bool,drive:Bool)throws->Capture {
            let gpu=try makeGPU(omit)
            let stage=try CityHeliosProductBindingX44.qualificationForAsterionOrbitalMetalTest(old.stageAssets,physical:physical)
            let input=try nonnil(stage.handlers(),"actual Orbital touch handlers")
            try need(stage.confirmAttachment(true),"one physical attachment")
            stage.setFocused(true);stage.certifyLayout(true)
            let run=try stage.resume()
            try need(try stage.openAsterionSource(run:run,terrain:resource.terrain,obstacles:obstacle,population:.init(facades:facades,skyline:horizon,palms:palms,parked:parked,appearance:appearance,decoration:decoration)),"actual Orbital source")
            var touches=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:input)
            let point=NativeInputPoint(x:100,y:100)
            try need(try nonnil(stage.advance(at:80,run:run),"actual first callback").due==0,"Orbital baseline")
            let selected:Set<Int>=[0,409,422,435,450]
            var first:Capture?,visible=0,hidden=0,duplicates=0
            for tick in 0...(drive ? 450:0) {
                try autoreleasepool {
                    if tick==1{try need(touches.begin(101,control:.gas,point:point),"actual gas");touches.move(101,point:.init(x:100,y:64),over:.gas)}
                    if tick==180{try need(touches.begin(102,control:.left,point:point),"actual turn")}
                    if tick>0{try need(try nonnil(stage.advance(at:80+Double(tick)*TickClock.stepSeconds,run:run),"actual moving callback").committed==1,"native committed tick")}
                    let f=try nonnil(stage.prepareAsterionSource(run:run,width:w,height:h),"native Orbital scene")
                    let parkedFrame=try nonnil(f.population?.parked,"actual parked authority")
                    let n=parkedFrame.selection.batches.reduce(0){$0+$1.ids.count}
                    if tick==0{try need(CityParkedTrafficSortSource.matchesInitial(parkedFrame.selection),"exact original six site matrices")}
                    if n>0{visible+=1}else{hidden+=1}
                    guard selected.contains(tick) else{return}
                    let cmd=try nonnil(queue.makeCommandBuffer(),"actual original shared encoder")
                    let count=try nonnil(stage.withAsterionScene(f){p,authority,r,current in
                        try gpu.encode(p,authority:authority,run:r,command:cmd,color:color,depth:depth,current:{current()})
                    },"actual one shot scene")
                    try need(try stage.withAsterionScene(f){_,_,_,_ in true}==nil,"duplicate receipt refused");duplicates+=1
                    try need((count.parked>0)==(!omit && n>0),"actual parked draw calls")
                    try need(cmd.status == .notEnqueued,"renderer did not submit")
                    cmd.commit();cmd.waitUntilCompleted()
                    try need(cmd.status == .completed,"actual command terminal")
                    let copy=try nonnil(queue.makeCommandBuffer(),"actual readback"),blit=try nonnil(copy.makeBlitCommandEncoder(),"copy color and depth")
                    for (texture,buffer) in [(color,readback),(depth,depthReadback)] {
                        blit.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:w,height:h,depth:1),
                            to:buffer,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*h)
                    }
                    blit.endEncoding();copy.commit();copy.waitUntilCompleted()
                    try need(copy.status == .completed,"real private target readback")
                    func words(_ b:MTLBuffer)->[UInt32]{
                        let p=b.contents().assumingMemoryBound(to:UInt32.self)
                        var result=[UInt32]();result.reserveCapacity(w*h)
                        for y in 0..<h{result.append(contentsOf:UnsafeBufferPointer(start:p.advanced(by:y*row/4),count:w))}
                        return result
                    }
                    let rgba=words(readback),z=words(depthReadback)
                    try need(rgba.count==w*h && rgba.contains{$0 != 0} && z.count==w*h && z.allSatisfy{let a=Float(bitPattern:$0);return a.isFinite && (0...1).contains(a)},"valid native color and depth")
                    if tick==0{first = .init(rgba:rgba,z:z,count:count,snapshot:f.sourceReadout.snapshot,view:f.camera.view.glClip)}
                    print("ASHLEY_ASTERION_ORBITAL_GPU_FRAME tick=\(tick) visibleRows=\(n) parkedDraws=\(count.parked) omit=\(omit) actualDevice=false")
                }
            }
            if drive{try need(visible==435 && hidden==16 && duplicates==5,"actual moving view to hidden state")}
            else{try need(visible==1 && duplicates==1,"fresh original spawn")}
            try need(stage.pause(run:run),"real explicit pause");try stage.retire()
            return try nonnil(first,"real initial pixels")
        }
        let live=try runOrbital(omit:false,drive:true)
        let omitted=try runOrbital(omit:true,drive:false)
        let again=try runOrbital(omit:false,drive:false)
        try need(live.snapshot==omitted.snapshot && live.view==omitted.view && live.snapshot==again.snapshot && live.view==again.view,"same original physical state and camera in independent actual Stage entries")
        let rgbaChanged=zip(live.rgba,omitted.rgba).reduce(0){$0+($1.0==$1.1 ? 0:1)}
        let depthChanged=zip(live.z,omitted.z).reduce(0){$0+($1.0==$1.1 ? 0:1)}
        try need(rgbaChanged>0 && depthChanged>0 && live.rgba==again.rgba && live.z==again.z,"parked geometry visible color and depth; fresh entry exact")
        print("ASHLEY_ASTERION_ORBITAL_GPU_PASS device=\(device.name) extent=\(w)x\(h) ticks=450 visibleFrames=435 hiddenFrames=16 drawFrames=5 parkedColorChanged=\(rgbaChanged) parkedDepthChanged=\(depthChanged) identicalPhysics=true identicalCamera=true freshEntry=true continuousReturn=false activation=false physicalDevice=false")
    }
}
