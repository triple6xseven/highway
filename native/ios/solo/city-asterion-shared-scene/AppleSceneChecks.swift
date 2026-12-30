import Foundation
import Metal
private enum Fail:Error {case message(String)}
private func need(_ ok:Bool,_ what:String)throws {if !ok{throw Fail.message(what)}}
private func nonnil<T>(_ t:T?,_ what:String)throws->T {guard let t else{throw Fail.message(what)};return t}
@main @MainActor enum AppleSceneChecks {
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
        let upload=try nonnil(queue.makeCommandBuffer(),"one immutable upload")
        let gpu=try CityAsterionSceneMetal(queue:queue,upload:upload,resources:resource,facades:facades,placements:placements,distant:horizon,
            terrainLibrary:library("Terrain"),facadeLibrary:library("Buildings"),trafficLibrary:library("Traffic"),streetLibrary:library("Street"),skylineLibrary:library("Skyline"))
        upload.commit();upload.waitUntilCompleted()
        try need(upload.status == .completed,"real upload completed")
        let extent=try nonnil(CitySourceEcoResolution.extent(pointsWidth:896,pointsHeight:414,nativeScale:3),"actual landscape extent")
        let w=extent.width,h=extent.height,row=((w*4+255)/256)*256
        func target(_ format:MTLPixelFormat)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false)
            d.storageMode = .private;d.usage = .renderTarget
            return try nonnil(device.makeTexture(descriptor:d),"actual private target")
        }
        let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
        let readback=try nonnil(device.makeBuffer(length:row*h,options:.storageModeShared),"one color readback")
        let stage=try CityHeliosProductBindingX44.qualificationForAsterionMetalTest(old.stageAssets,physical:physical,route:.heliosOuterWest)
        let input=try nonnil(stage.handlers(),"actual touch handlers")
        try need(stage.confirmAttachment(true),"one physical attachment")
        stage.setFocused(true);stage.certifyLayout(true)
        let run=try stage.resume()
        try need(try stage.openAsterionSource(run:run,terrain:resource.terrain,obstacles:obstacle,population:.init(facades:facades,skyline:horizon,palms:palms)),"open actual expanded source")
        var touches=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:input)
        let point=NativeInputPoint(x:100,y:100)
        try need(touches.begin(31,control:.left,point:point)&&touches.begin(32,control:.gas,point:point),"actual route inputs")
        touches.move(32,point:.init(x:100,y:64),over:.gas)
        try need(try nonnil(stage.advance(at:40,run:run),"initial source").due==0,"tick zero")
        let selected:Set<Int>=[0,166,572,680,734,908,1074,1314,1370,1650,2229,2460]
        var tiles=[133],rendered=0,wet=0,terrainCalls=0,facadeCalls=0,streetCalls=0,trafficCalls=0,skylineCalls=0,omitted=0,pixelCount=0,duplicate=0
        for tick in 0...2460 {
            try autoreleasepool {
                if tick>0 {
                    if tick==171{touches.end(31,terminal:.ended,point:point)}
                    let step=try nonnil(stage.advance(at:40+Double(tick)*TickClock.stepSeconds,run:run),"actual route callback")
                    try need(step.committed==1,"physical committed tick \(tick)")
                    let b=step.readout.snapshot.pose.body,id=try CityTileGrid.owner(b.x,b.z)
                    if tiles.last != id{tiles.append(id)}
                }
                let f=try nonnil(stage.prepareAsterionSource(run:run,width:w,height:h),"actual native viewport source")
                try need(f.tick==tick && stage.acceptsAsterionSource(f) && !stage.presentationAvailable,"same tick, not release available")
                guard selected.contains(tick) else{return}
                let command=try nonnil(queue.makeCommandBuffer(),"actual scene command")
                let count=try nonnil(stage.withAsterionScene(f){packet,authority,r,current in
                    try gpu.encode(packet,authority:authority,run:r,command:command,color:color,depth:depth,current:{current()})
                },"actual Stage scope must encode")
                try need(try stage.withAsterionScene(f){_,_,_,_ in true}==nil,"same receipt consumed")
                duplicate+=1
                try need(command.status == .notEnqueued,"renderer did not commit")
                command.commit();command.waitUntilCompleted()
                try need(command.status == .completed,"actual scene terminal")
                let copy=try nonnil(queue.makeCommandBuffer(),"readback command"),blit=try nonnil(copy.makeBlitCommandEncoder(),"readback encoder")
                blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:w,height:h,depth:1),
                    to:readback,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*h)
                blit.endEncoding();copy.commit();copy.waitUntilCompleted()
                try need(copy.status == .completed,"actual GPU readback")
                let bytes=readback.contents().assumingMemoryBound(to:UInt8.self)
                var nonblack=0
                for y in 0..<h{for x in 0..<w{let j=y*row+x*4;if Int(bytes[j])+Int(bytes[j+1])+Int(bytes[j+2])>12{nonblack+=1}}}
                try need(nonblack>w*h/20 && count.terrain>0 && count.facade>0,"visible actual terrain and original detailed facade")
                rendered+=1;pixelCount+=nonblack
                if f.materialWords[12].z>0.15{wet+=1}
                terrainCalls+=count.terrain;facadeCalls+=count.facade;streetCalls+=count.street;trafficCalls+=count.traffic;skylineCalls+=count.skyline;omitted+=count.omittedDynamicIndices
                print("ASHLEY_ASTERION_SHARED_SCENE_GPU_FRAME tick=\(tick) extent=\(w)x\(h) terrain=\(count.terrain) facade=\(count.facade) street=\(count.street) traffic=\(count.traffic) skyline=\(count.skyline) omitted=\(count.omittedDynamicIndices) nonblack=\(nonblack) wet=\(f.materialWords[12].z)")
            }
        }
        try need(tiles==[133,132,131,130,129,128,127,126] && rendered==12 && duplicate==rendered && wet>0 && streetCalls>0 && trafficCalls>0 && skylineCalls>0,"real expanded movement and all five render lanes")
        try need(stage.pause(run:run),"pause actual owner")
        try stage.retire()
        try need(stage.resourcesRetired,"actual physical retirement")
        print("ASHLEY_ASTERION_SHARED_SCENE_GPU_PASS device=\(device.name) extent=\(w)x\(h) frames=\(rendered) committedTicks=2460 crossings=7 wetFrames=\(wet) terrain=\(terrainCalls) facades=\(facadeCalls) street=\(streetCalls) traffic=\(trafficCalls) skyline=\(skylineCalls) nonblack=\(pixelCount) omitted=\(omitted) duplicateRefused=\(duplicate) partialScene=true wetParity=false physicalDevice=false")
    }
}
