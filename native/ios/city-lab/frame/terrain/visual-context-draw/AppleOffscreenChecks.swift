import Foundation
import Metal

/// Actual Mac GPU only. This controlled top-down camera is not Chase/live play.
@main enum AppleOffscreenChecks {
    enum Failure:Error {case missingGPU, unexpectedImage, staleAccepted}
    @MainActor static func main() throws {
        let a=CommandLine.arguments
        guard a.count==4, let gpu=MTLCreateSystemDefaultDevice(),let queue=gpu.makeCommandQueue() else {throw Failure.missingGPU}
        let mesh=try CityTerrainVisualResource.load(contextRoot:URL(fileURLWithPath:a[1]),cityAssetsRoot:URL(fileURLWithPath:a[2]))
        let lib=try gpu.makeLibrary(URL:URL(fileURLWithPath:a[3]))
        let renderer=try CityTerrainContextMetal(queue:queue,library:lib,mesh:mesh)
        let n=384, r=450.0, yr=400.0
        // NDC x=worldX/r, y=-worldZ/r, z=-worldY/yr.
        let clip:[SIMD4<Double>]=[.init(1/r,0,0,0),.init(0,0,-1/yr,0),.init(0,-1/r,0,0),.init(0,0,0,1)]
        let view=CityTerrainVisualInput(x:0,z:0,eye:[0,80,0],planes:[[-1,0,0,r],[1,0,0,r],[0,0,-1,r],[0,0,1,r],[0,1,0,yr],[0,-1,0,yr]],reach:400,width:n,height:n,tick:7)
        guard let epoch=renderer.selectionCache.begin(),let receipt=try renderer.selectionCache.select(view,run:epoch) else {throw Failure.missingGPU}
        var lanes = [[Float]](repeating:[0,0,0,0],count:16)
        lanes[0]=[0,80,0,0]; lanes[1]=[0.07,0.1,0.17,0]; lanes[2]=[0.3,0.2,0.43,0]
        lanes[3]=[0.8,0.3,0.9,0]; lanes[5]=[0.4,0.29,0.55,0]; lanes[13]=[400,900,0.45,0]
        let material=try CityStockTerrainUniforms(lanes)
        func target(_ format:MTLPixelFormat)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:n,height:n,mipmapped:false)
            d.storageMode = .private;d.usage = .renderTarget
            guard let t=gpu.makeTexture(descriptor:d) else {throw Failure.missingGPU};return t
        }
        let color=try target(.bgra8Unorm_srgb),depth=try target(.depth32Float)
        guard let cb=queue.makeCommandBuffer(),let read=gpu.makeBuffer(length:n*n*4,options:.storageModeShared) else {throw Failure.missingGPU}
        let count=try renderer.encodeOffscreen(commandBuffer:cb,color:color,depth:depth,receipt:receipt,glClipColumns:clip,material:material)
        guard count==receipt.bins.filter({!$0.rows.isEmpty}).count,let blit=cb.makeBlitCommandEncoder() else {throw Failure.missingGPU}
        blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:n,height:n,depth:1),
                  to:read,destinationOffset:0,destinationBytesPerRow:4*n,destinationBytesPerImage:4*n*n)
        blit.endEncoding();cb.commit();cb.waitUntilCompleted()
        guard cb.status == .completed else {throw cb.error ?? Failure.missingGPU}
        let bytes=Data(bytes:read.contents(),count:n*n*4)
        var covered=0, ring0=0,ring1=0,colors = Set<UInt32>()
        for z in 0..<n {for x in 0..<n {
            let p=(z*n+x)*4
            let d=hypot((Double(x)+0.5-Double(n)/2)*2*r/Double(n),(Double(z)+0.5-Double(n)/2)*2*r/Double(n))
            let alpha=bytes[p+3]
            guard alpha==0 || alpha==255 else {throw Failure.unexpectedImage}
            if d<100 && alpha != 255 {throw Failure.unexpectedImage} // central source coverage; no backface/seam holes
            if d>402 && alpha != 0 {throw Failure.unexpectedImage} // even at zero vertical distance, outer shader must discard
            if alpha==255 {
                covered+=1;colors.insert(UInt32(bytes[p]) | (UInt32(bytes[p+1])<<8) | (UInt32(bytes[p+2])<<16))
            }
            if d>330 && d<340 {if alpha==255 {ring1+=1} else {ring0+=1}}
        }}
        guard covered>10000,colors.count>128,ring0>100,ring1>100 else {throw Failure.unexpectedImage}
        guard renderer.selectionCache.cut(epoch) != nil,let stale=queue.makeCommandBuffer() else {throw Failure.missingGPU}
        do { _ = try renderer.encodeOffscreen(commandBuffer:stale,color:color,depth:depth,receipt:receipt,glClipColumns:clip,material:material)
            throw Failure.staleAccepted
        } catch CityTerrainContextDrawError.stale {}
        print("CONTEXT_ACTUAL_MAC_METAL_READBACK draws=\(count) covered=\(covered) colors=\(colors.count) ringRejected=\(ring0) ringKept=\(ring1) staleRejected=yes")
    }
}
