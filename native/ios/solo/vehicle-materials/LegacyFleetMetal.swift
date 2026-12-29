#if canImport(Metal) && canImport(CryptoKit)
import Foundation
import Metal

// One immutable, content-checked atlas for all supported legacy cars. The
// package owner supplies the exact source-artifact alpha digest, not a path
// or mutable player preference. Match original linear/mipmap sampling.
final class LegacyFleetPlateTexture {
    let texture:MTLTexture,sampler:MTLSamplerState
    init(device:MTLDevice,queue:MTLCommandQueue,manifest:Data,alpha:Data,expectedSHA256:String)throws{
        _=try LegacyFleetAtlasManifest.checked(manifest:manifest,alpha:alpha,expectedSHA256:expectedSHA256,sha:FleetStockFiles.sha256)
        guard queue.device===device else{throw LegacyFleetError.device}
        let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.r8Unorm,width:512,height:384,mipmapped:true)
        d.storageMode = .private;d.usage = .shaderRead
        let t=try alpha.withUnsafeBytes{ (p:UnsafeRawBufferPointer)->MTLTexture in
            guard let ptr=p.baseAddress,let staging=device.makeBuffer(bytes:ptr,length:p.count,options:.storageModeShared),
                  let tex=device.makeTexture(descriptor:d),let cmd=queue.makeCommandBuffer(),
                  let blit=cmd.makeBlitCommandEncoder() else{throw LegacyFleetError.device}
            blit.copy(from:staging,sourceOffset:0,sourceBytesPerRow:512,sourceBytesPerImage:p.count,sourceSize:MTLSize(width:512,height:384,depth:1),
                      to:tex,destinationSlice:0,destinationLevel:0,destinationOrigin:MTLOrigin(x:0,y:0,z:0))
            blit.generateMipmaps(for:tex);blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
            guard cmd.status == .completed else{throw LegacyFleetError.device}
            return tex
        }
        let sd=MTLSamplerDescriptor();sd.minFilter = .linear;sd.magFilter = .linear;sd.mipFilter = .linear
        sd.sAddressMode = .clampToEdge;sd.tAddressMode = .clampToEdge;sd.normalizedCoordinates=true
        guard let s=device.makeSamplerState(descriptor:sd)else{throw LegacyFleetError.device}
        texture=t;sampler=s
    }
}

// One renderer's new material capability, not a second application/view.
// Exactly two reusable opaque PSOs; body draw includes authored glyphs and
// factory print. All four wheel instances share the same compact vertex/IB.
final class LegacyFleetStockMetal {
    let body,wheel:MTLRenderPipelineState,depth:MTLDepthStencilState
    private let atlas:LegacyFleetPlateTexture
    init(device:MTLDevice,library:MTLLibrary,atlas:LegacyFleetPlateTexture,color:MTLPixelFormat,depthFormat:MTLPixelFormat,samples:Int=1)throws{
        guard LegacyFleetStockUniforms.abi,MemoryLayout<LegacyFleetWheels>.stride==256,
              device===library.device,device===atlas.texture.device,device.supportsTextureSampleCount(samples),
              [.rgba8Unorm,.bgra8Unorm,.rgba16Float].contains(color),depthFormat == .depth32Float,
              let frag=library.makeFunction(name:"legacyFleetFS") else{throw LegacyFleetError.incompatible}
        func pso(_ name:String)throws->MTLRenderPipelineState{
            let d=MTLRenderPipelineDescriptor()
            guard let v=library.makeFunction(name:name)else{throw LegacyFleetError.incompatible}
            d.vertexFunction=v;d.fragmentFunction=frag;d.vertexDescriptor=try FleetStockMetal.vertices(layout:1)
            d.colorAttachments[0].pixelFormat=color;d.depthAttachmentPixelFormat=depthFormat;d.rasterSampleCount=samples
            return try device.makeRenderPipelineState(descriptor:d)
        }
        let ds=MTLDepthStencilDescriptor();ds.depthCompareFunction = .lessEqual;ds.isDepthWriteEnabled=true
        guard let depth=device.makeDepthStencilState(descriptor:ds)else{throw LegacyFleetError.device}
        self.body=try pso("legacyFleetBodyVS");self.wheel=try pso("legacyFleetWheelVS");self.depth=depth;self.atlas=atlas
    }
    // No disk reads, mesh churn, atlas binds outside this owner's draw,
    // command buffer or frame lifecycle created here. Source GL transforms
    // are converted exactly once to Metal depth in the shader. Full stock
    // body only; kit geometry/wing masks belong to the appearance owner.
    func encode(_ encoder:MTLRenderCommandEncoder,car:FleetStockPrepared<MTLBuffer>,glClip:LegacyFleetMatrix,
                bodyModel:LegacyFleetMatrix,wheelModel:LegacyFleetMatrix,eye:SIMD3<Float>,brake:Float,
                paint:SIMD3<Float>,rim:SIMD3<Float>,plate:LegacyFleetPlate,wheelPose:LegacyFleetWheels)throws{
        let id=car.car.vehicleID
        guard car.car.shaderProfile=="legacy.dry",id != 31,(0..<33).contains(id),
              car.body.geometry.descriptor.layout==1,car.wheel.geometry.descriptor.layout==1,
              car.car.body==car.body.digest,(car.closeWheels ? car.car.closeWheel:car.car.wheel)==car.wheel.digest,
              encoder.device===body.device,car.body.resource.device===body.device,car.wheel.resource.device===body.device
              else{throw LegacyFleetError.incompatible}
        var b=try LegacyFleetStockUniforms(vehicleID:id,viewProjection:glClip,model:bodyModel,eye:eye,brake:brake,paint:paint,rim:rim,plate:plate)
        var w=try LegacyFleetStockUniforms(vehicleID:id,viewProjection:glClip,model:wheelModel,eye:eye,brake:brake,paint:paint,rim:rim,plate:plate)
        var rig=wheelPose
        encoder.setDepthStencilState(depth);encoder.setCullMode(.none)
        encoder.setFragmentTexture(atlas.texture,index:0);encoder.setFragmentSamplerState(atlas.sampler,index:0)
        encoder.setRenderPipelineState(body);encoder.setVertexBytes(&b,length:224,index:1)
        encoder.setVertexBuffer(car.body.resource,offset:car.body.geometry.vertexOffset,index:0)
        encoder.drawIndexedPrimitives(type:.triangle,indexCount:car.body.geometry.descriptor.indexCount,indexType:.uint16,
                                      indexBuffer:car.body.resource,indexBufferOffset:car.body.geometry.indexOffset)
        encoder.setRenderPipelineState(wheel);encoder.setVertexBytes(&w,length:224,index:1);encoder.setVertexBytes(&rig,length:256,index:2)
        encoder.setVertexBuffer(car.wheel.resource,offset:car.wheel.geometry.vertexOffset,index:0)
        encoder.drawIndexedPrimitives(type:.triangle,indexCount:car.wheel.geometry.descriptor.indexCount,indexType:.uint16,
                                      indexBuffer:car.wheel.resource,indexBufferOffset:car.wheel.geometry.indexOffset,instanceCount:4)
    }
}
#endif
