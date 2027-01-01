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

/// Keeps only old actual rendered planes until corresponding new comparison.
/// Raw evidence survives whenever even one word differs; never promotes on
/// unspecified driver nondeterminism, not even two altered pixels.
@MainActor final class Apple152Comparison {
    let out:URL,old:URL
    private(set) var oldFrames=Set<Int>(),comparisons=0
    private(set) var rows=[[String:Any]]()
    init(_ out:URL)throws {
        self.out=out;old=out.appendingPathComponent("old-actual-planes")
        try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
        try FileManager.default.createDirectory(at:old,withIntermediateDirectories:false)
    }
    func observe(_ pixels:Apple152Pixels,_ n:Int,new:Bool,counts:CityAsterionSceneMetal.Counts,cmd:MTLCommandBuffer)throws{
        let values=[counts.terrain,counts.facade,counts.street,counts.traffic,counts.skyline,counts.streetGlow,counts.omittedDynamicIndices,
                    counts.player,counts.sky,counts.palms,counts.parked,counts.optics,counts.rail,counts.relic,counts.building,counts.air,counts.dynamicIndices]
        let label=new ? "49":"48",c=pixels.colorSHA,z=pixels.depthSHA
        if n<=2057{
            let cp=old.appendingPathComponent("\(n).bgra"),zp=old.appendingPathComponent("\(n).depth")
            if new{
                try CheckBoundary.test(oldFrames.contains(n),"missing old draw")
                let a=try Data(contentsOf:cp),b=try Data(contentsOf:zp),prior=rows.first{$0["domain"] as? String=="48" && $0["tick"] as? Int==n}
                if a != pixels.color || b != pixels.depth || prior?["drawCounts"] as? [Int] != values {
                    try pixels.color.write(to:out.appendingPathComponent("mismatch-new-\(n).bgra"));try pixels.depth.write(to:out.appendingPathComponent("mismatch-new-\(n).depth"))
                    let msg="strict actual A/B mismatch tick=\(n) oldBGRA=\(CityArchiveDigest.hex(a)) newBGRA=\(c) oldDepth=\(CityArchiveDigest.hex(b)) newDepth=\(z)"
                    print(msg);throw CheckBoundary.Failure.check(msg)
                }
                comparisons+=1
                try FileManager.default.removeItem(at:cp);try FileManager.default.removeItem(at:zp)
            }else{
                try CheckBoundary.test(oldFrames.insert(n).inserted,"duplicated baseline draw")
                try pixels.color.write(to:cp);try pixels.depth.write(to:zp)
            }
        }
        if new && [2122,2523].contains(n){
            try pixels.color.write(to:out.appendingPathComponent("owner152-\(n).bgra"))
            try pixels.depth.write(to:out.appendingPathComponent("owner152-\(n).depth"))
        }
        rows.append(["domain":label,"tick":n,"bgraSHA256":c,"depthSHA256":z,"drawCounts":values,"gpuMs":1000*(cmd.gpuEndTime-cmd.gpuStartTime)])
        // Persist per completed command, including an independently inspectable
        // prefix if a later command fails. Do not write an approval here.
        let b=try JSONSerialization.data(withJSONObject:rows,options:[.sortedKeys])
        try b.write(to:out.appendingPathComponent("actual-commands.json"),options:.atomic)
        print("CITY152_ACTUAL_OFFSCREEN_FRAME domain=\(label) sourceRow=\(n) color=\(c) depth=\(z) draws=\(values)")
    }
}
