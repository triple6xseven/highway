import Foundation
import Metal

private final class TerminalBox:@unchecked Sendable {
    private let lock=NSLock()
    private var value:CityStageCommandCompletion?
    func put(_ v:CityStageCommandCompletion){lock.lock();value=v;lock.unlock()}
    func read()->CityStageCommandCompletion?{lock.lock();defer{lock.unlock()};return value}
}
enum ProbeError:Error {case missingMetal,missingBundle,uploadFailed,frameFailed,readbackFailed,blackFrame,timedOut}
@main struct CityActualGPUChecks {
    @MainActor private static func wait(_ box:TerminalBox)throws->CityStageCommandCompletion {
        let until=Date().addingTimeInterval(30)
        while Date()<until{
            if let v=box.read(){return v}
            // GPU completion's thread-safe latch does not depend on main
            // actor delivery. No fabricated .completed receipt.
            Thread.sleep(forTimeInterval:0.01)
        }
        throw ProbeError.timedOut
    }
    @MainActor static func main()throws{
        guard let device=MTLCreateSystemDefaultDevice(),let queue=device.makeCommandQueue()else{throw ProbeError.missingMetal}
        guard let bundle=Bundle(path:CommandLine.arguments[1]),let root=bundle.resourceURL else{throw ProbeError.missingBundle}
        let defaultLib=try device.makeLibrary(URL:root.appendingPathComponent("default.metallib"))
        print("CITY_GPU_LOAD_BEGIN",device.name)
        let r=try CityX33PreviewResources.locate(bundle:bundle,device:device,stockLibrary:defaultLib)
        let stage=try CityPracticeStage.openQualifiedLocalRecovery(r.stage.stageAssets,recoveryAssets:.init(world:r.physics.terrainWest,trafficRegistry:r.physics.trafficRegistry))
        guard let extent=CitySourceEcoResolution.extent(pointsWidth:896,pointsHeight:414,nativeScale:3)else{throw ProbeError.missingBundle}
        let w=extent.width,h=extent.height
        let folder=root.appendingPathComponent("ZxcAppearanceStockV1/vehicles/zxc-mobile")
        let run=try stage.resume(),upload=TerminalBox()
        guard let installed=try stage.installAdvancedQualificationMetal(run:run,resources:r.composed,obstacles:r.obstacles,appearance:r.appearance,queue:queue,
          terrainLibrary:r.terrain,trafficLibrary:r.traffic,streetLibrary:r.street,playerLibrary:r.player,skyLibrary:r.sky,skyGeometry:r.skyGeometry,
          baseURL:folder.appendingPathComponent("geometry.json"),sidecarURL:folder.appendingPathComponent("materials.json"),
          width:w,height:h,populationAssets:r.populationAssets,populationLibraries:r.populationLibraries,completion:{upload.put($0)})else{throw ProbeError.uploadFailed}
        let actualUpload=try wait(upload)
        guard actualUpload.completed,actualUpload.identity==installed.upload,try stage.advancedQualificationMetalReady(owner:installed.identity)else{throw ProbeError.uploadFailed}
        print("CITY_GPU_ACTUAL_UPLOAD_PASS",w,h)
        let colorDesc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm_srgb,width:w,height:h,mipmapped:false)
        colorDesc.storageMode = .private;colorDesc.usage = .renderTarget
        let depthDesc=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.depth32Float,width:w,height:h,mipmapped:false)
        depthDesc.storageMode = .private;depthDesc.usage = .renderTarget
        guard let color=device.makeTexture(descriptor:colorDesc),let depth=device.makeTexture(descriptor:depthDesc)else{throw ProbeError.missingMetal}
        func render(_ dt:Double)throws{
            guard let frame=try stage.advancedQualificationFrame(run:run,dt:dt,width:w,height:h) else{throw ProbeError.frameFailed}
            let box=TerminalBox()
            guard let submission=try stage.submitAdvancedQualificationMetal(frame,color:color,depth:depth,completion:{box.put($0)})else{throw ProbeError.frameFailed}
            let completion=try wait(box)
            guard completion.completed,completion.identity==submission.commandIdentity else{throw ProbeError.frameFailed}
            let stride=((w*4+255)/256)*256
            guard let buffer=device.makeBuffer(length:stride*h,options:.storageModeShared),
                  let command=queue.makeCommandBuffer(),let blit=command.makeBlitCommandEncoder()else{throw ProbeError.readbackFailed}
            blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:w,height:h,depth:1),
              to:buffer,destinationOffset:0,destinationBytesPerRow:stride,destinationBytesPerImage:stride*h)
            blit.endEncoding();command.commit();command.waitUntilCompleted()
            guard command.status == .completed else{throw ProbeError.readbackFailed}
            let bytes=buffer.contents().assumingMemoryBound(to:UInt8.self)
            var nonblack=0,colors=Set<UInt32>()
            for y in 0..<h {for x in 0..<w {
                let i=y*stride+x*4,b=bytes[i],g=bytes[i+1],r=bytes[i+2]
                if Int(b)+Int(g)+Int(r)>12{nonblack+=1}
                if colors.count<4096{colors.insert(UInt32(b)|(UInt32(g)<<8)|(UInt32(r)<<16))}
            }}
            guard nonblack>w*h/10,colors.count>64 else{throw ProbeError.blackFrame}
            print("CITY_GPU_ACTUAL_NONBLACK_PASS tick",frame.stamp.snapshot.ticks,"pixels",w*h,"nonblack",nonblack,"distinct",colors.count,"physicalDevice=false")
        }
        try render(0);precondition(stage.readout.snapshot.ticks==0)
        let step=stage.advance(seconds:1.0/60,run:run,sampleInput:{.init(steer:0,throttle:0,brake:0,handbrake:0,nitro:false)})
        guard let step,step.committed==2 else{throw ProbeError.frameFailed}
        try render(1.0/60)
        _=stage.pause(run:run)
        print("CITY_ACTUAL_GPU_TWO_FRAME_PASS originalAssets=true firstTickZero=true physicalDisplay=false")
    }
}
