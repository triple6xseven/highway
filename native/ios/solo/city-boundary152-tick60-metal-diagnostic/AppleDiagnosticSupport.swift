import Foundation
import Metal

/// A genuinely completed private Metal target, not a draw or display grant.
struct Apple152Pixels {
    let color,depth:Data
    var colorSHA:String {CityArchiveDigest.hex(color)}
    var depthSHA:String {CityArchiveDigest.hex(depth)}
}

@MainActor final class Apple152Target {
    let device:MTLDevice,queue:MTLCommandQueue
    let color,depth:MTLTexture
    let width=986,height=455,row=4096
    private let colorBuffer,depthBuffer:MTLBuffer
    init()throws {
        device=try CheckBoundary.need(MTLCreateSystemDefaultDevice(),"actual Metal device")
        queue=try CheckBoundary.need(device.makeCommandQueue(),"actual Metal queue")
        // Local device avoids a Swift initialization capture before all let fields exist.
        let dev=device
        func privateTarget(_ f:MTLPixelFormat)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:f,width:986,height:455,mipmapped:false)
            d.storageMode = .private;d.usage = .renderTarget
            return try CheckBoundary.need(dev.makeTexture(descriptor:d),"actual private target")
        }
        color=try privateTarget(.bgra8Unorm_srgb);depth=try privateTarget(.depth32Float)
        colorBuffer=try CheckBoundary.need(dev.makeBuffer(length:4096*455,options:.storageModeShared),"color buffer")
        depthBuffer=try CheckBoundary.need(dev.makeBuffer(length:4096*455,options:.storageModeShared),"depth buffer")
    }
    func wrongTarget()throws->MTLTexture{
        let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm_srgb,width:width-1,height:height,mipmapped:false)
        d.storageMode = .private;d.usage = .renderTarget
        return try CheckBoundary.need(device.makeTexture(descriptor:d),"wrong extent target")
    }
    func makeCommand()throws->MTLCommandBuffer{try CheckBoundary.need(queue.makeCommandBuffer(),"actual scene command")}
    func finish(_ cmd:MTLCommandBuffer)throws->Apple152Pixels{
        try CheckBoundary.test(cmd.status == .notEnqueued,"unexpected command status before commit")
        cmd.commit();cmd.waitUntilCompleted()
        try CheckBoundary.test(cmd.status == .completed,"real Metal command failed: \(String(describing:cmd.error))")
        try CheckBoundary.test(cmd.gpuEndTime.isFinite && cmd.gpuStartTime.isFinite && cmd.gpuEndTime>cmd.gpuStartTime,"no actual GPU interval")
        let copy=try makeCommand(),blit=try CheckBoundary.need(copy.makeBlitCommandEncoder(),"actual readback")
        for (t,b) in [(color,colorBuffer),(depth,depthBuffer)]{
            blit.copy(from:t,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:width,height:height,depth:1),
                to:b,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*height)
        }
        blit.endEncoding();copy.commit();copy.waitUntilCompleted()
        try CheckBoundary.test(copy.status == .completed,"actual BGRA/depth readback failed")
        func bytes(_ b:MTLBuffer)->Data{
            var d=Data();d.reserveCapacity(width*height*4)
            for y in 0..<height{d.append(b.contents().advanced(by:y*row).assumingMemoryBound(to:UInt8.self),count:width*4)}
            return d
        }
        let c=bytes(colorBuffer),z=bytes(depthBuffer)
        var nonblack=0,covered=0,goodDepth=true
        c.withUnsafeBytes{p in for i in stride(from:0,to:p.count,by:4){if p.loadUnaligned(fromByteOffset:i,as:UInt32.self)&0x00ffffff != 0 {nonblack+=1}}}
        z.withUnsafeBytes{p in for i in stride(from:0,to:p.count,by:4){let v=Float(bitPattern:p.loadUnaligned(fromByteOffset:i,as:UInt32.self));goodDepth = goodDepth && v.isFinite && (0...1).contains(v);if v<1{covered+=1}}}
        try CheckBoundary.test(nonblack>width*height/4 && covered>0 && goodDepth,"invalid actual color/depth")
        return .init(color:c,depth:z)
    }
}

/// Read-only, bounded actual diagnostic; capture both complete source and
/// color/depth. Do not compare/throw during A1/A2/B1/B2: a mismatch is the
/// experiment result, all captures needed for strict offline comparison.
@MainActor final class Apple152Comparison {
    let out:URL
    private(set) var rows=[[String:Any]](),sourceCount=0
    private var sources=[String:String]()
    init(_ out:URL)throws{self.out=out;try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)}
    private func key(_ n:Int,_ arm:String)throws->String {
        try CheckBoundary.test(["A1","A2","B1","B2"].contains(arm) && [0,60].contains(n),"unexpected diagnostic capture")
        return arm+"-"+String(n)
    }
    func before(_ bytes:Data,_ source:[String:Any],_ n:Int,arm:String)throws {
        let k=try key(n,arm),h=CityArchiveDigest.hex(bytes)
        try CheckBoundary.test(sources[k]==nil && source["sourceDigest"] as? String==h,"duplicate/drifting source receipt")
        let j=try JSONSerialization.data(withJSONObject:source,options:[.sortedKeys])
        try bytes.write(to:out.appendingPathComponent(k+".source.bin"),options:.withoutOverwriting)
        try j.write(to:out.appendingPathComponent(k+".source.json"),options:.withoutOverwriting)
        sources[k]=h;sourceCount+=1
        print("CITY152_TICK60_DIAGNOSTIC_BEFORE_DRAW arm=\(arm) tick=\(n) source=\(h)")
    }
    func observe(_ pixels:Apple152Pixels,_ n:Int,arm:String,counts:CityAsterionSceneMetal.Counts,cmd:MTLCommandBuffer)throws {
        let k=try key(n,arm),source=try CheckBoundary.need(sources[k],"missing before-draw source")
        try CheckBoundary.test(!rows.contains{$0["capture"] as? String==k} && cmd.status == .completed,"duplicate or nonterminal actual command")
        let values=[counts.terrain,counts.facade,counts.street,counts.traffic,counts.skyline,counts.streetGlow,counts.omittedDynamicIndices,counts.player,counts.sky,counts.palms,counts.parked,counts.optics,counts.rail,counts.relic,counts.building,counts.air,counts.dynamicIndices]
        try pixels.color.write(to:out.appendingPathComponent(k+".bgra"),options:.withoutOverwriting)
        try pixels.depth.write(to:out.appendingPathComponent(k+".depth"),options:.withoutOverwriting)
        rows.append(["capture":k,"arm":arm,"domain":arm.hasPrefix("A") ? "48":"49","tick":n,"sourceSHA256":source,"bgraSHA256":pixels.colorSHA,"depthSHA256":pixels.depthSHA,"drawCounts":values,"gpuMs":1000*(cmd.gpuEndTime-cmd.gpuStartTime)])
        try JSONSerialization.data(withJSONObject:rows,options:[.sortedKeys]).write(to:out.appendingPathComponent("actual-commands.json"),options:.atomic)
        print("CITY152_TICK60_DIAGNOSTIC_ACTUAL_FRAME arm=\(arm) tick=\(n) source=\(source) color=\(pixels.colorSHA) depth=\(pixels.depthSHA)")
    }
}
