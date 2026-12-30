import Foundation
import Metal
private final class TerminalBox:@unchecked Sendable {
    private let lock=NSLock()
    private var value:CityStageCommandCompletion?
    func put(_ v:CityStageCommandCompletion){lock.lock();value=v;lock.unlock()}
    func read()->CityStageCommandCompletion?{lock.lock();defer{lock.unlock()};return value}
}
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ value:Bool,_ what:String)throws {if !value{throw Failure(what)}}
private func nonnil<T>(_ x:T?,_ what:String)throws->T{guard let x else{throw Failure(what)};return x}

@main @MainActor enum AppleLandmarkChecks {
    private static func wait(_ box:TerminalBox)throws->CityStageCommandCompletion{
        let until=Date().addingTimeInterval(30)
        while Date()<until{if let r=box.read(){return r};Thread.sleep(forTimeInterval:0.01)}
        throw Failure("actual terminal timeout")
    }
    private struct Result {
        let pixels:[UInt32],snapshot:CitySessionSnapshot,eye:SIMD3<Double>,clip:[SIMD4<Double>]
        let counts:CityX34SharedPassCounts
    }
    static func main()throws{
        let device=try nonnil(MTLCreateSystemDefaultDevice(),"Metal unavailable")
        let queue=try nonnil(device.makeCommandQueue(),"queue unavailable")
        let bundle=try nonnil(Bundle(path:CommandLine.arguments[1]),"resource bundle")
        let root=try nonnil(bundle.resourceURL,"resource root")
        let stockLib=try device.makeLibrary(URL:root.appendingPathComponent("default.metallib"))
        let data=try CityLandmarkDrawData(CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityLandmarks/AssetPack.v1.json")))
        let landmarkLib=try device.makeLibrary(URL:root.appendingPathComponent("CityLandmarks.metallib"))
        let assets=CityLandmarksMetal.Assets(data:data,library:landmarkLib,relicQualification:NativeRelicHunt())
        try fixture(bundle:bundle,stockLib:stockLib,device:device,queue:queue,assets:assets,url:URL(fileURLWithPath:CommandLine.arguments[2]))
        let extent=try nonnil(CitySourceEcoResolution.extent(pointsWidth:896,pointsHeight:414,nativeScale:3),"source extent")
        let w=extent.width,h=extent.height,stride=((w*4+255)/256)*256
        func render(_ landmark:Bool)throws->Result {
            let r=try CityX33PreviewResources.locate(bundle:bundle,device:device,stockLibrary:stockLib)
            let stage=try CityPracticeStage.openQualifiedLocalRecovery(r.stage.stageAssets,recoveryAssets:.init(world:r.physics.terrainWest,trafficRegistry:r.physics.trafficRegistry))
            let folder=root.appendingPathComponent("ZxcAppearanceStockV1/vehicles/zxc-mobile")
            let run=try stage.resume(),upload=TerminalBox()
            let installed=try nonnil(stage.installAdvancedQualificationMetal(run:run,resources:r.composed,obstacles:r.obstacles,appearance:r.appearance,queue:queue,
              terrainLibrary:r.terrain,trafficLibrary:r.traffic,streetLibrary:r.street,playerLibrary:r.player,skyLibrary:r.sky,skyGeometry:r.skyGeometry,
              baseURL:folder.appendingPathComponent("geometry.json"),sidecarURL:folder.appendingPathComponent("materials.json"),
              width:w,height:h,populationAssets:r.populationAssets,populationLibraries:r.populationLibraries,landmarkAssets:landmark ? assets:nil,completion:{upload.put($0)}),"actual upload")
            let up=try wait(upload)
            try require(up.completed && up.identity==installed.upload && (try stage.advancedQualificationMetalReady(owner:installed.identity)),"actual upload terminal")
            func target(_ format:MTLPixelFormat)throws->MTLTexture {
                let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false)
                d.storageMode = .private;d.usage = .renderTarget
                return try nonnil(device.makeTexture(descriptor:d),"render target")
            }
            let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
            let buffer=try nonnil(device.makeBuffer(length:stride*h,options:.storageModeShared),"actual readback buffer")
            let frame=try nonnil(stage.advancedQualificationFrame(run:run,dt:0,width:w,height:h),"live initial frame")
            let box=TerminalBox()
            let submission=try nonnil(stage.submitAdvancedQualificationMetal(frame,color:color,depth:depth,completion:{box.put($0)}),"offscreen actual frame")
            let terminal=try wait(box),id=submission.commandIdentity
            try require(terminal.completed && terminal.identity==id && !id.presentationRequested && id.tick==0 && id.viewID==frame.stamp.viewID && id.materialID==frame.stamp.materialID,"actual matched terminal")
            let cmd=try nonnil(queue.makeCommandBuffer(),"readback command"),blit=try nonnil(cmd.makeBlitCommandEncoder(),"readback encoder")
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),sourceSize:.init(width:w,height:h,depth:1),
                      to:buffer,destinationOffset:0,destinationBytesPerRow:stride,destinationBytesPerImage:stride*h)
            blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
            try require(cmd.status == .completed,"actual readback terminal")
            let b=buffer.contents().assumingMemoryBound(to:UInt8.self)
            var pixels=[UInt32]();pixels.reserveCapacity(w*h);var nonblack=0
            for y in 0..<h{for x in 0..<w{
                let i=y*stride+x*4
                let blue=UInt32(b[i]),green=UInt32(b[i+1]),red=UInt32(b[i+2])
                pixels.append(blue|(green<<8)|(red<<16)|(UInt32(b[i+3])<<24))
                if blue+green+red>12{nonblack+=1}
            }}
            try require(nonblack>w*h/10,"black offscreen render")
            let counts=submission.counts,cam=frame.camera
            let snapshot=frame.stamp.snapshot,input=cam.terrainInput,traffic=try nonnil(snapshot.trafficHistory,"actual traffic clock")
            let rail=try CityHeliosSkyRailSelection.sourceRows(assets:data.source,x:input.x,z:input.z,trafficClock:traffic.clock,reach:input.reach,planes:input.planes)
            let relic=try CityLandmarkDrawData.relicRows(x:input.x,z:input.z,time:snapshot.pose.time,planes:input.planes,hunt:NativeRelicHunt())
            try require(counts.railInstances == (landmark ? rail.count:0) && counts.relicInstances == (landmark ? relic.count:0),"actual Stage landmark instance receipt")
            try require(stage.pause(run:run),"explicit actual pause")
            return .init(pixels:pixels,snapshot:frame.stamp.snapshot,eye:cam.view.eye,clip:cam.view.glClip,counts:counts)
        }
        let base=try render(false),lit=try render(true)
        try require(base.snapshot==lit.snapshot && base.eye==lit.eye && base.clip==lit.clip,"same source frame and physics")
        try require(base.counts.opaque==lit.counts.opaque && base.counts.streetGlow==lit.counts.streetGlow && base.counts.glowOrder==lit.counts.glowOrder,"original neighbor passes unchanged")
        let changed=zip(base.pixels,lit.pixels).reduce(0){$0+($1.0==$1.1 ? 0:1)}
        print("ASHLEY_CITY_LANDMARK_ACTUAL_STAGE_PASS device=\(device.name) pixels=\(w*h) rail=\(lit.counts.railInstances) relic=\(lit.counts.relicInstances) changed=\(changed) identicalPhysics=true identicalCamera=true actualDisplay=false physicalDevice=false")
    }
    private struct Witness:Decodable {
        let x,z,time,trafficClock,reach:Double,planes:[[Double]],clip:[Double],material:[[Float]]
        struct Rail:Decodable{let count:Int}
        struct Relic:Decodable{let ids:[Int]}
        let rail:Rail,relic:Relic
    }
    private static func fixture(bundle:Bundle,stockLib:MTLLibrary,device:MTLDevice,queue:MTLCommandQueue,assets:CityLandmarksMetal.Assets,url:URL)throws {
        let rows=try JSONDecoder().decode([Witness].self,from:Data(contentsOf:url))
        let r=try CityX33PreviewResources.locate(bundle:bundle,device:device,stockLibrary:stockLib)
        let upload=try nonnil(queue.makeCommandBuffer(),"original material upload")
        let terrain=try CityTerrainContextMetal(queue:queue,library:r.terrain,mesh:r.composed.terrain,uploadCommand:upload)
        let street=try CityStreetDrawMetal(device:device,library:r.street,mesh:r.composed.street,atlas:r.composed.adverts)
        let buildings=try CityBuildingsVisualMetal(device:device,library:r.populationLibraries.buildings,pack:r.populationAssets.buildings,terrainTextures:terrain.materialTextures(),adverts:street.sharedAdvertMetal,upload:upload)
        let renderer=try CityLandmarksMetal(device:device,assets:assets,facadeLibrary:r.populationLibraries.buildings,shared:buildings.shared)
        upload.commit();upload.waitUntilCompleted();try require(upload.status == .completed,"original textures uploaded")
        let w=896,h=414,stride=((w*4+255)/256)*256
        var trainPixels=0,badgePixels=0,trainFrames=0,badgeFrames=0
        for row in rows {
            let rail=try CityHeliosSkyRailSelection.sourceRows(assets:assets.data.source,x:row.x,z:row.z,trafficClock:row.trafficClock,reach:row.reach,planes:row.planes)
            let relic=try CityLandmarkDrawData.relicRows(x:row.x,z:row.z,time:row.time,planes:row.planes,hunt:NativeRelicHunt())
            try require(rail.count==row.rail.count && relic.map(\.id)==row.relic.ids,"actual fixture selection")
            let c=Swift.stride(from:0,to:row.clip.count,by:4).map{SIMD4(Float(row.clip[$0]),Float(row.clip[$0+1]),Float(row.clip[$0+2]),Float(row.clip[$0+3]))}
            let words=c+row.material.map{SIMD4<Float>($0)}
            func target(_ f:MTLPixelFormat)throws->MTLTexture {
                let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:f,width:w,height:h,mipmapped:false);d.storageMode = .private;d.usage = .renderTarget
                return try nonnil(device.makeTexture(descriptor:d),"fixture texture")
            }
            func raster(_ trains:Bool)throws->Int {
                let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
                let pass=MTLRenderPassDescriptor();pass.colorAttachments[0].texture=color;pass.colorAttachments[0].loadAction = .clear
                pass.colorAttachments[0].storeAction = .store;pass.colorAttachments[0].clearColor=MTLClearColorMake(0,0,0,0)
                pass.depthAttachment.texture=depth;pass.depthAttachment.loadAction = .clear;pass.depthAttachment.storeAction = .dontCare;pass.depthAttachment.clearDepth=1
                let command=try nonnil(queue.makeCommandBuffer(),"fixture command"),e=try nonnil(command.makeRenderCommandEncoder(descriptor:pass),"fixture encoder")
                try renderer.encodeOriginalFixture(rail:trains ? rail:[],relic:trains ? []:relic,uniform:words,height:h,on:e);e.endEncoding()
                let buf=try nonnil(device.makeBuffer(length:stride*h,options:.storageModeShared),"fixture readback"),blit=try nonnil(command.makeBlitCommandEncoder(),"fixture blit")
                blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(x:0,y:0,z:0),sourceSize:.init(width:w,height:h,depth:1),to:buf,destinationOffset:0,destinationBytesPerRow:stride,destinationBytesPerImage:stride*h)
                blit.endEncoding();command.commit();command.waitUntilCompleted();try require(command.status == .completed,"actual mesh draw terminal")
                let b=buf.contents().assumingMemoryBound(to:UInt8.self)
                var n=0
                for y in 0..<h{for x in 0..<w{let i=y*stride+x*4;if b[i+3]==255 && (Int(b[i])+Int(b[i+1])+Int(b[i+2]))>0{n+=1}}}
                return n
            }
            if !rail.isEmpty{let n=try raster(true);if n>0{trainFrames+=1;trainPixels+=n}}
            if !relic.isEmpty{let n=try raster(false);if n>0{badgeFrames+=1;badgePixels+=n}}
        }
        try require(trainFrames>0 && badgeFrames>0 && trainPixels>0 && badgePixels>0,"both original meshes rasterized")
        print("ASHLEY_CITY_LANDMARK_APPLE_FIXTURE_PASS views=\(rows.count) railFrames=\(trainFrames) relicFrames=\(badgeFrames) railPixels=\(trainPixels) relicPixels=\(badgePixels) originalFacade=true physicalDevice=false")
    }

}
