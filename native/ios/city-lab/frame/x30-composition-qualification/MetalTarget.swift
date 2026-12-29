import Foundation
import Metal

/// Test target, not a drawable or production pool. The coordinator must bind
/// both exact objects to its one encoder. No memoryless depth or MSAA resolve.
enum X30MetalQAFault: Error {case missingDevice,unsupportedDevice,allocation,wrongAttachment,notPrivateFlight,stale,failedCommand}
final class X30MetalTestTarget {
    let color,depth:MTLTexture
    let width,height:Int
    init(_ device:MTLDevice,width:Int,height:Int)throws {
        guard width>0 && height>0 && width<=4096 && height<=4096 else {throw X30MetalQAFault.allocation}
        self.width=width;self.height=height
        func make(_ format:MTLPixelFormat)throws->MTLTexture {
            let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:format,width:width,height:height,mipmapped:false)
            d.storageMode = .private; d.usage = .renderTarget
            guard let texture=device.makeTexture(descriptor:d) else {throw X30MetalQAFault.allocation}
            return texture
        }
        color=try make(.bgra8Unorm_srgb);depth=try make(.depth32Float)
    }
    func descriptor(clearColor:Bool=true,clearDepth:Bool=true)->MTLRenderPassDescriptor {
        let d=MTLRenderPassDescriptor()
        d.colorAttachments[0].texture=color
        d.colorAttachments[0].loadAction=clearColor ? .clear:.load
        d.colorAttachments[0].storeAction = .store
        d.colorAttachments[0].clearColor = MTLClearColorMake(0,0,0,0)
        d.depthAttachment.texture=depth
        d.depthAttachment.loadAction=clearDepth ? .clear:.load
        d.depthAttachment.storeAction = .store
        d.depthAttachment.clearDepth=1
        return d
    }
    /// Independent target check usable with the actual composition descriptor.
    /// The one owned clear must happen only once, including preserved depth.
    func verifyInitialPass(_ pass:MTLRenderPassDescriptor)throws {
        let c:MTLRenderPassColorAttachmentDescriptor = pass.colorAttachments[0]
        let d:MTLRenderPassDepthAttachmentDescriptor = pass.depthAttachment
        guard c.texture === color,d.texture === depth,color !== depth,
            color.device === depth.device,color.pixelFormat == .bgra8Unorm_srgb,
            depth.pixelFormat == .depth32Float,color.sampleCount==1,depth.sampleCount==1,
            color.width==width,color.height==height,depth.width==width,depth.height==height,
            c.loadAction == .clear,c.storeAction == .store,c.clearColor.red==0,c.clearColor.green==0,
            c.clearColor.blue==0,c.clearColor.alpha==0,
            d.loadAction == .clear,d.storeAction == .store,d.clearDepth==1,
            c.resolveTexture==nil,d.resolveTexture==nil,pass.stencilAttachment.texture==nil,
            (1..<8).allSatisfy({pass.colorAttachments[$0].texture==nil})
        else {throw X30MetalQAFault.wrongAttachment}
    }
    /// Append readback to a private, uncommitted command returned by the
    /// actual coordinator. Caller must supply the actual current-frame guard.
    /// A terminal successful GPU command proves execution, not presentation.
    func submitAndRead(_ command:MTLCommandBuffer,current:()->Bool)throws->(bytes:Data,rowBytes:Int) {
        guard current() else {throw X30MetalQAFault.stale}
        guard command.device === color.device,command.status == .notEnqueued else {throw X30MetalQAFault.notPrivateFlight}
        let row = (4*width+255) & ~255
        guard let buffer=color.device.makeBuffer(length:row*height,options:.storageModeShared),
              let blit=command.makeBlitCommandEncoder() else {throw X30MetalQAFault.allocation}
        blit.copy(from:color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),
            sourceSize:MTLSize(width:width,height:height,depth:1),to:buffer,destinationOffset:0,
            destinationBytesPerRow:row,destinationBytesPerImage:row*height)
        blit.endEncoding()
        guard current() else {throw X30MetalQAFault.stale}
        command.commit();command.waitUntilCompleted()
        guard command.status == .completed, command.error==nil else {throw command.error ?? X30MetalQAFault.failedCommand}
        return (Data(bytes:buffer.contents(),count:row*height),row)
    }
}
