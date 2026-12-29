#if canImport(Metal) && canImport(CryptoKit)
import Foundation
import Metal

// One reusable PSO. Encode on the common owner's existing transparent pass
// after the opaque car, with the same already-populated forward-Z depth.
// No buffers, commands, targets or geometry are created by encode().
final class FleetStockLampMetal {
    private let pso:MTLRenderPipelineState,depth:MTLDepthStencilState
    init(device:MTLDevice,library:MTLLibrary,colorFormat:MTLPixelFormat,depthFormat:MTLPixelFormat,samples:Int=1)throws{
        guard [.rgba8Unorm,.bgra8Unorm,.rgba16Float].contains(colorFormat),
              depthFormat == .depth32Float || depthFormat == .depth16Unorm,
              device.supportsTextureSampleCount(samples),
              let vs=library.makeFunction(name:"fleetLampVS"),let fs=library.makeFunction(name:"fleetLampFS")
        else{throw FleetLampError.incompatible}
        let rd=MTLRenderPipelineDescriptor()
        rd.label="Highway original fleet tail halo";rd.vertexFunction=vs;rd.fragmentFunction=fs
        rd.vertexDescriptor=try FleetStockMetal.vertices(layout:2);rd.rasterSampleCount=samples
        rd.depthAttachmentPixelFormat=depthFormat
        let color=rd.colorAttachments[0]!
        color.pixelFormat=colorFormat;color.isBlendingEnabled=true
        color.rgbBlendOperation = .add;color.alphaBlendOperation = .add
        color.sourceRGBBlendFactor = .sourceAlpha;color.destinationRGBBlendFactor = .one
        color.sourceAlphaBlendFactor = .one;color.destinationAlphaBlendFactor = .one
        pso=try device.makeRenderPipelineState(descriptor:rd)
        let dd=MTLDepthStencilDescriptor();dd.depthCompareFunction = .lessEqual;dd.isDepthWriteEnabled=false
        guard let ds=device.makeDepthStencilState(descriptor:dd) else{throw FleetLampError.incompatible}
        depth=ds
    }
    @discardableResult
    func encode(_ encoder:MTLRenderCommandEncoder,car:FleetStockPrepared<MTLBuffer>,glClipFromLamp:FleetLampMatrix,
                brake:Double,coverage:Double,modelMirrored:Bool=false)throws->Bool{
        var opacity=try FleetLampParameters.opacity(vehicleID:car.car.vehicleID,brake:brake,coverage:coverage)
        let part=car.optics
        guard part.geometry.descriptor.layout==2,car.car.optic==part.digest,part.resource.device === pso.device,
              encoder.device === pso.device,MemoryLayout<FleetLampMatrix>.stride==64 else{throw FleetLampError.incompatible}
        if opacity==0{return false}
        var m=glClipFromLamp
        encoder.setRenderPipelineState(pso);encoder.setDepthStencilState(depth)
        encoder.setFrontFacing(modelMirrored ? .clockwise:.counterClockwise);encoder.setCullMode(.back)
        encoder.setVertexBuffer(part.resource,offset:part.geometry.vertexOffset,index:0)
        encoder.setVertexBytes(&m,length:64,index:1);encoder.setFragmentBytes(&opacity,length:4,index:0)
        encoder.drawIndexedPrimitives(type:.triangle,indexCount:part.geometry.descriptor.indexCount,indexType:.uint16,
                                      indexBuffer:part.resource,indexBufferOffset:part.geometry.indexOffset)
        return true
    }
}
#endif
