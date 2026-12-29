#if canImport(Metal)
import Foundation
import Metal

/// Actual same-command scene capture/resolve building block. One instance
/// per existing GPU flight slot, prepared when the drawable extent changes,
/// not each frame. It has no drawable, presentation, input, camera or clock
/// authority. The outer renderer must qualify the widened world projection,
/// use the capture as its scene resolve target, then present/commit itself.
@MainActor final class NativeWideLensMetal {
    enum Failure:Error {case unsupportedResource, invalidDestination, busy, encoderUnavailable}
    let plan:NativeWideLensPlan
    private let device:MTLDevice, capture:MTLTexture, pipeline:MTLRenderPipelineState
    private let flight=NativeWideLensFlight()
    var busy:Bool {flight.busy}
    var allocationBytes:Int {plan.bytes}
    init(plan:NativeWideLensPlan,device:MTLDevice,library:MTLLibrary)throws {
        self.plan=plan;self.device=device
        guard library.device===device,
              let v=library.makeFunction(name:"highwayWideLensVertex"),
              let f=library.makeFunction(name:"highwayWideLensFragment")else{throw Failure.unsupportedResource}
        let p=MTLRenderPipelineDescriptor();p.vertexFunction=v;p.fragmentFunction=f
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
        p.rasterSampleCount=1
        pipeline=try device.makeRenderPipelineState(descriptor:p)
        let d=MTLTextureDescriptor.texture2DDescriptor(pixelFormat:.bgra8Unorm_srgb,width:plan.width,height:plan.height,mipmapped:false)
        d.storageMode = .private;d.usage=[.renderTarget,.shaderRead]
        guard let texture=device.makeTexture(descriptor:d)else{throw Failure.unsupportedResource}
        capture=texture;capture.label="Highway Wide Lens scene color"
    }
    /// Actual scene closure must encode/resolve into the provided single-
    /// sample texture (MSAA remains the existing renderer's responsibility).
    /// On any failure after admission, this capture stays held until the
    /// actual command becomes terminal. If the owner abandons an uncommitted
    /// command it must retire this instance rather than reuse contaminated
    /// resources. No fake success, no hidden GPU wait or fallback.
    func encode(command:MTLCommandBuffer,target:MTLTexture,
                scene:(MTLTexture)throws->Void)throws {
        guard command.commandQueue.device===device,command.status == .notEnqueued,
              target.device===device,target !== capture,target.textureType == .type2D,
              target.pixelFormat == .bgra8Unorm_srgb,target.sampleCount==1,target.width==plan.width,target.height==plan.height,
              target.usage.contains(.renderTarget) else{throw Failure.invalidDestination}
        guard let token=flight.begin()else{throw Failure.busy}
        let receipt=flight
        command.addCompletedHandler { completed in
            if completed.status == .completed || completed.status == .error {_=receipt.terminal(token)}
        }
        try scene(capture)
        guard command.status == .notEnqueued else{throw Failure.invalidDestination}
        let pass=MTLRenderPassDescriptor()
        pass.colorAttachments[0].texture=target
        pass.colorAttachments[0].loadAction = .dontCare
        pass.colorAttachments[0].storeAction = .store
        guard let encoder=command.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.encoderUnavailable}
        encoder.label="Highway original Wide Lens resolve"
        var uniform=plan.uniforms
        encoder.setRenderPipelineState(pipeline)
        encoder.setFragmentBytes(&uniform,length:MemoryLayout<SIMD4<Float>>.stride,index:0)
        encoder.setFragmentTexture(capture,index:0)
        encoder.drawPrimitives(type:.triangle,vertexStart:0,vertexCount:3)
        encoder.endEncoding()
    }
}
#endif
