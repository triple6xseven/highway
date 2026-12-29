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
@main @MainActor enum PausedAppleGPUChecks {
    private static func wait(_ box:TerminalBox)throws->CityStageCommandCompletion{
        let until=Date().addingTimeInterval(30)
        while Date()<until{if let r=box.read(){return r};Thread.sleep(forTimeInterval:0.01)}
        throw Failure("actual terminal timeout")
    }
    static func main()throws{
        let device=try nonnil(MTLCreateSystemDefaultDevice(),"Metal unavailable")
        let queue=try nonnil(device.makeCommandQueue(),"queue unavailable")
        let bundle=try nonnil(Bundle(path:CommandLine.arguments[1]),"resource bundle")
        let root=try nonnil(bundle.resourceURL,"resource root")
        let lib=try device.makeLibrary(URL:root.appendingPathComponent("default.metallib"))
        let r=try CityX33PreviewResources.locate(bundle:bundle,device:device,stockLibrary:lib)
        let stage=try CityPracticeStage.openQualifiedLocalRecovery(r.stage.stageAssets,recoveryAssets:.init(world:r.physics.terrainWest,trafficRegistry:r.physics.trafficRegistry))
        let extent=try nonnil(CitySourceEcoResolution.extent(pointsWidth:896,pointsHeight:414,nativeScale:3),"source extent")
        let w=extent.width,h=extent.height,stride=((w*4+255)/256)*256
        let folder=root.appendingPathComponent("ZxcAppearanceStockV1/vehicles/zxc-mobile")
        let run=try stage.resume(),upload=TerminalBox()
        let installed=try nonnil(stage.installAdvancedQualificationMetal(run:run,resources:r.composed,obstacles:r.obstacles,appearance:r.appearance,queue:queue,
          terrainLibrary:r.terrain,trafficLibrary:r.traffic,streetLibrary:r.street,playerLibrary:r.player,skyLibrary:r.sky,skyGeometry:r.skyGeometry,
          baseURL:folder.appendingPathComponent("geometry.json"),sidecarURL:folder.appendingPathComponent("materials.json"),
          width:w,height:h,populationAssets:r.populationAssets,populationLibraries:r.populationLibraries,completion:{upload.put($0)}),"actual upload")
        let up=try wait(upload)
        try require(up.completed && up.identity==installed.upload && (try stage.advancedQualificationMetalReady(owner:installed.identity)),"actual upload terminal")
        func target(_ format:MTLPixelFormat)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:w,height:h,mipmapped:false)
            d.storageMode = .private;d.usage = .renderTarget
            return try nonnil(device.makeTexture(descriptor:d),"render target")
        }
        let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
        let buffer=try nonnil(device.makeBuffer(length:stride*h,options:.storageModeShared),"persistent readback buffer")
        func render(_ frame:CityStageAdvancedQualificationFrame)throws->[UInt32]{
            let box=TerminalBox()
            let submission=try nonnil(stage.submitAdvancedQualificationMetal(frame,color:color,depth:depth,completion:{box.put($0)}),"offscreen actual frame")
            let terminal=try wait(box),id=submission.commandIdentity
            try require(terminal.completed && terminal.identity==id && !id.presentationRequested && id.tick==frame.stamp.snapshot.ticks && id.viewID==frame.stamp.viewID && id.materialID==frame.stamp.materialID,"actual matched terminal")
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
            return pixels
        }
        let initial=try nonnil(stage.advancedQualificationFrame(run:run,dt:0,width:w,height:h),"live initial frame")
        _=try render(initial)
        print("ASHLEY_PAUSED_GARAGE_INITIAL_GPU_PASS tick=\(initial.stamp.snapshot.ticks)")
        try require(stage.pause(run:run),"explicit actual pause")
        let frozen=stage.readout,scope=try nonnil(stage.openPausedGarage(owner:installed.identity),"paused actual GPU scope")
        let stock=try nonnil(r.appearance.capture(),"effective stock")
        func frame(_ generation:UInt64,_ yaw:Double)throws->CityStageAdvancedQualificationFrame{
            try nonnil(stage.pausedGarageFrame(scope,generation:generation,yaw:yaw,width:w,height:h),"actual frozen frame")
        }
        let a=try frame(stock.generation,1.2),before=try render(a)
        print("ASHLEY_PAUSED_GARAGE_STOCK_GPU_PASS tick=\(a.stamp.snapshot.ticks)")
        let kit=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.signatureKit())
        let paint=try NativeVehicleFinish.stock(vehicleID:31).custom(0xA14AFF)
        func equip(_ d:NativeBodyAppearanceDescriptor,_ finish:NativeVehicleFinish)throws->ZxcAppearanceSelectionOwner.Snapshot{
            let req=try r.appearance.request(d,store:r.appearanceStore,finish:finish)
            let p=try nonnil(r.appearance.prepare(req,projectedPixels:512),"actual GPU asset preparation")
            return try nonnil(r.appearance.commit(p),"actual effective appearance")
        }
        let fitted=try equip(kit,paint),b=try frame(fitted.generation,1.2),after=try render(b)
        let changed=zip(before,after).reduce(0){$0+($1.0==$1.1 ? 0:1)}
        try require(changed>100 && a.camera.view.eye==b.camera.view.eye,"real kit/paint visible, camera unchanged")
        let restored=try equip(stock.prepared.descriptor,stock.finish),c=try frame(restored.generation,1.2),rollback=try render(c)
        try require(rollback==before,"same-view exact stock and paint rollback")
        let d=try frame(restored.generation,0.3),orbited=try render(d)
        try require(orbited != rollback && d.camera.view.eye != c.camera.view.eye,"actual orbit changes picture")
        try require(stage.readout==frozen && stage.closePausedGarage(scope),"zero physical step, close scope")
        try require(try stage.pausedGarageFrame(scope,generation:restored.generation,yaw:0.3,width:w,height:h)==nil,"closed scope refused")
        print("ASHLEY_PAUSED_GARAGE_ACTUAL_METAL_PASS device=\(device.name) pixels=\(w*h) changed=\(changed) exactRollback=true zeroTicks=true actualDisplay=false physicalDevice=false")
    }
}
