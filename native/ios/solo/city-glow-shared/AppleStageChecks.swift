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

@main @MainActor enum AppleStageChecks {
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
        let pack=try CityBuildingGlowPack.load(root:root.appendingPathComponent("CityBuildingGlow"))
        let landmark=try CityHeliosRailRelicAssets.load(from:root.appendingPathComponent("CityLandmarks/AssetPack.v1.json"))
        try require(landmark.rail.vertexCount==672 && landmark.relic.vertexCount==636,"actual original landmark package")
        let glowLib=try device.makeLibrary(URL:root.appendingPathComponent("CityBuildingGlow.metallib"))
        try AppleOrderChecks.run(device:device,queue:queue,pack:pack,library:glowLib,witnessURL:URL(fileURLWithPath:CommandLine.arguments[2]))
        let extent=try nonnil(CitySourceEcoResolution.extent(pointsWidth:896,pointsHeight:414,nativeScale:3),"source extent")
        let w=extent.width,h=extent.height,stride=((w*4+255)/256)*256
        func render(_ glow:Bool)throws->Result {
            let r=try CityX33PreviewResources.locate(bundle:bundle,device:device,stockLibrary:stockLib)
            let stage=try CityPracticeStage.openQualifiedLocalRecovery(r.stage.stageAssets,recoveryAssets:.init(world:r.physics.terrainWest,trafficRegistry:r.physics.trafficRegistry))
            let folder=root.appendingPathComponent("ZxcAppearanceStockV1/vehicles/zxc-mobile")
            let run=try stage.resume(),upload=TerminalBox(),assets:CityBuildingGlowFrameMetal.Assets?=glow ? .init(pack:pack,library:glowLib):nil
            let installed=try nonnil(stage.installAdvancedQualificationMetal(run:run,resources:r.composed,obstacles:r.obstacles,appearance:r.appearance,queue:queue,
              terrainLibrary:r.terrain,trafficLibrary:r.traffic,streetLibrary:r.street,playerLibrary:r.player,skyLibrary:r.sky,skyGeometry:r.skyGeometry,
              baseURL:folder.appendingPathComponent("geometry.json"),sidecarURL:folder.appendingPathComponent("materials.json"),
              width:w,height:h,populationAssets:r.populationAssets,populationLibraries:r.populationLibraries,buildingGlowAssets:assets,completion:{upload.put($0)}),"actual upload")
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
            let selection=try CityBuildingGlowSelector(pack:pack).select(eye:cam.view.eye,reach:cam.terrainInput.reach)
            try require(counts.buildingPoints == (glow ? selection.ids.count:0) && counts.glowOrder.count==(glow ? 3:2) && counts.playerOptics==1,"actual draw counts and source coverage")
            if glow{try require(selection.ids.count>0,"nonempty actual glow selection")}
            try require(stage.pause(run:run),"explicit actual pause")
            return .init(pixels:pixels,snapshot:frame.stamp.snapshot,eye:cam.view.eye,clip:cam.view.glClip,counts:counts)
        }
        let base=try render(false),lit=try render(true)
        try require(base.snapshot==lit.snapshot && base.eye==lit.eye && base.clip==lit.clip,"same source frame and physics")
        try require(base.counts.opaque==lit.counts.opaque && base.counts.streetGlow==lit.counts.streetGlow && base.counts.glowOrder==lit.counts.glowOrder.filter{$0 != .building},"original neighbor passes unchanged")
        let changed=zip(base.pixels,lit.pixels).reduce(0){$0+($1.0==$1.1 ? 0:1)}
        print("ASHLEY_CITY_GLOW_ACTUAL_STAGE_PASS device=\(device.name) pixels=\(w*h) points=\(lit.counts.buildingPoints) changed=\(changed) identicalPhysics=true identicalCamera=true actualDisplay=false physicalDevice=false")
    }
}
