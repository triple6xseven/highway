import Foundation
import Metal
private enum Fail:Error {case message(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw Fail.message(what)}}
private func nonnil<T>(_ t:T?,_ what:String)throws->T {guard let t else{throw Fail.message(what)};return t}
@main @MainActor enum AppleDamageDriveChecks {
    static func main()throws {
        let a=CommandLine.arguments
        try need(a.count==8,"source resources, physical archive, two supplements, owner, compiled libraries")
        let root=URL(fileURLWithPath:a[1]),physicalRoot=URL(fileURLWithPath:a[2]),prior=URL(fileURLWithPath:a[3]),expanded=URL(fileURLWithPath:a[4]),owner=URL(fileURLWithPath:a[5]),libs=URL(fileURLWithPath:a[6])
        let device=try nonnil(MTLCreateSystemDefaultDevice(),"actual Apple Metal device")
        let queue=try nonnil(device.makeCommandQueue(),"actual command queue")
        func library(_ n:String)throws->MTLLibrary{try device.makeLibrary(URL:libs.appendingPathComponent(n+".metallib"))}
        let resource=try CityComposedVisualResources.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1"))
        let old=try CityPracticeResourceBundle.load(root:root.appendingPathComponent("CityComposedVisualAssetsV1/CityPracticeAssets"))
        let priorPhysical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot)
        let physical=CityHeliosProductAssets(terrain:try Data(contentsOf:URL(fileURLWithPath:a[7])),registry:priorPhysical.registry,npcGround:priorPhysical.npcGround,scope:.qualifiedAsterionDamageX45)
        let archive=try CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionDamageX45)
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
        struct Capture {
            let rgba,z:[UInt32],count:CityAsterionSceneMetal.Counts
            let snapshot:CitySessionSnapshot,view:[SIMD4<Double>]
        }
        func drive(_ start:CitySessionStart,intact:Bool)throws->[Int:Capture] {
            // ParkedTrafficMetal binds its private sort state to the first
            // actual physical owner. Each independently recreated Stage
            // needs its own GPU owner. Do not clear the stale-owner guard
            // or reuse a renderer across retired physical sessions.
            let gpu=try makeGPU()
            gpu.setIntactDamageComparison(intact)
            let stage=try CityHeliosProductBindingX44.qualificationForDamageMetalTest(old.stageAssets,physical:physical,start:start)
            let input=try nonnil(stage.handlers(),"actual damage touch handlers")
            try need(stage.confirmAttachment(true),"one physical attachment")
            stage.setFocused(true);stage.certifyLayout(true)
            let run=try stage.resume()
            try need(try stage.openAsterionSource(run:run,terrain:resource.terrain,obstacles:obstacle,population:.init(facades:facades,skyline:horizon,palms:palms,parked:parked,appearance:appearance,decoration:decoration)),"actual damage source")
            var touches=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:input)
            let point=NativeInputPoint(x:100,y:100)
            try need(touches.begin(101,control:.gas,point:point),"actual gas")
            if start != .damageShelter{touches.move(101,point:.init(x:100,y:64),over:.gas)}
            try need(try nonnil(stage.advance(at:80,run:run),"actual first callback").due==0,"baseline")
            let contact=start == .damageFoot ? 413:336
            let selected:Set<Int>=[0,contact,contact+7,contact+15,contact+30]
            var frames=[Int:Capture]()
            for tick in 0...(contact+30) {
                try autoreleasepool {
                    if tick>0 {
                        let step=try nonnil(stage.advance(at:80+Double(tick)*TickClock.stepSeconds,run:run),"actual moving callback")
                        try need(step.committed==1,"native committed tick \(start)/\(tick): \(step.readout.phase)")
                    }
                    let f=try nonnil(stage.prepareAsterionSource(run:run,width:w,height:h),"native damage scene")
                    let history=f.sourceReadout.snapshot.streetHistory
                    if start == .damageFoot{
                        try need(history.active.contains(where:{$0.id==11308}) == (tick>=contact),"actual arch event timing")
                    }else{
                        try need(history.shelters.brokenIDs==(tick>=contact ? [3]:[]),"actual shelter event timing")
                    }
                    guard selected.contains(tick) else{return}
                    let cmd=try nonnil(queue.makeCommandBuffer(),"actual original shared encoder")
                    let count=try nonnil(stage.withAsterionScene(f){p,authority,r,current in
                        try gpu.encode(p,authority:authority,run:r,command:cmd,color:color,depth:depth,current:{current()})
                    },"one actual scene")
                    try need(try stage.withAsterionScene(f){_,_,_,_ in true}==nil,"duplicate receipt refused")
                    try need(cmd.status == .notEnqueued && count.omittedDynamicIndices==0,"real full source dynamic facade, no hidden submit")
                    cmd.commit();cmd.waitUntilCompleted()
                    try need(cmd.status == .completed,"actual command terminal")
                    let copy=try nonnil(queue.makeCommandBuffer(),"actual readback"),blit=try nonnil(copy.makeBlitCommandEncoder(),"copy color and depth")
                    for (texture,buffer) in [(color,readback),(depth,depthReadback)] {
                        blit.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:w,height:h,depth:1),
                            to:buffer,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*h)
                    }
                    blit.endEncoding();copy.commit();copy.waitUntilCompleted()
                    try need(copy.status == .completed,"actual private readback")
                    func words(_ b:MTLBuffer)->[UInt32]{
                        let p=b.contents().assumingMemoryBound(to:UInt32.self)
                        var result=[UInt32]();result.reserveCapacity(w*h)
                        for y in 0..<h{result.append(contentsOf:UnsafeBufferPointer(start:p.advanced(by:y*row/4),count:w))}
                        return result
                    }
                    let rgba=words(readback),z=words(depthReadback)
                    try need(rgba.count==w*h && rgba.contains{$0 != 0} && z.count==w*h && z.allSatisfy{let a=Float(bitPattern:$0);return a.isFinite && (0...1).contains(a)},"valid native color and depth")
                    frames[tick] = .init(rgba:rgba,z:z,count:count,snapshot:f.sourceReadout.snapshot,view:f.camera.view.glClip)
                    print("ASHLEY_DAMAGE_DRIVE_GPU_FRAME route=\(start) tick=\(tick) intact=\(intact) dynamicIndices=\(count.dynamicIndices) actualDevice=false");fflush(stdout)
                }
            }
            try need(stage.pause(run:run),"actual explicit pause");try stage.retire()
            try need(stage.resourcesRetired && frames.keys.sorted()==selected.sorted(),"actual owner retirement")
            return frames
        }
        var totals=[Int](),frameCount=0
        for start in [CitySessionStart.damageFoot,.damageShelter]{
            let live=try drive(start,intact:false),intact=try drive(start,intact:true)
            var colorChanged=0,depthChanged=0
            for tick in live.keys.sorted(){
                let a=live[tick]!,b=intact[tick]!
                try need(a.snapshot==b.snapshot&&a.view==b.view&&a.count.dynamicIndices==b.count.dynamicIndices,"identical actual state, view and source geometry")
                let c=zip(a.rgba,b.rgba).reduce(0){$0+($1.0==$1.1 ? 0:1)}
                let d=zip(a.z,b.z).reduce(0){$0+($1.0==$1.1 ? 0:1)}
                print("ASHLEY_DAMAGE_DRIVE_GPU_AB route=\(start) tick=\(tick) colorChanged=\(c) depthChanged=\(d) identicalPhysics=true identicalCamera=true");fflush(stdout)
                if tick==0{try need(c==0&&d==0,"intact pre-contact A/A control")}
                else if c>0&&d>0{colorChanged+=c;depthChanged+=d}
                frameCount+=2
            }
            try need(colorChanged>0&&depthChanged>0,"visible damaged original mesh: \(start)")
            totals += [colorChanged,depthChanged]
        }
        print("ASHLEY_DAMAGE_DRIVE_GPU_PASS device=\(device.name) extent=\(w)x\(h) frames=\(frameCount) archColor=\(totals[0]) archDepth=\(totals[1]) shelterColor=\(totals[2]) shelterDepth=\(totals[3]) identicalPhysics=true identicalCamera=true activation=false physicalDevice=false")
    }
}
