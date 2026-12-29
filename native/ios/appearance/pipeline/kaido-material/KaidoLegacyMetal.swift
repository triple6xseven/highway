import Foundation
import Metal

/// Reusable material pipeline state only. The common scene renderer owns
/// command encoding, resources and actual lifecycle. This is not a second
/// renderer and never loads meshes or compiles a shader per frame.
struct KaidoLegacyMetal {
    enum Failure:Error {case incompatible}
    let body,wheel:MTLRenderPipelineState
    let depth:MTLDepthStencilState

    init(device:MTLDevice,library:MTLLibrary,color:MTLPixelFormat,depthFormat:MTLPixelFormat,sampleCount:Int=1)throws{
        guard KaidoDryUniforms.abiValid, MemoryLayout<KaidoBaseResource.Vertex>.stride==48,
              library.device === device,
              (color == .rgba8Unorm || color == .rgba8Unorm_srgb || color == .bgra8Unorm || color == .bgra8Unorm_srgb || color == .rgba16Float),
              depthFormat == .depth32Float,[1,2,4,8].contains(sampleCount),device.supportsTextureSampleCount(sampleCount),
              let frag=library.makeFunction(name:"kaidoLegacyFragment") else{throw Failure.incompatible}
        func pipeline(_ name:String)throws->MTLRenderPipelineState{
            let desc=MTLRenderPipelineDescriptor()
            guard let vert=library.makeFunction(name:name)else{throw Failure.incompatible}
            desc.vertexFunction=vert;desc.fragmentFunction=frag
            desc.colorAttachments[0].pixelFormat=color
            desc.colorAttachments[0].isBlendingEnabled=false
            desc.depthAttachmentPixelFormat=depthFormat
            desc.rasterSampleCount=sampleCount
            return try device.makeRenderPipelineState(descriptor:desc)
        }
        let d=MTLDepthStencilDescriptor();d.depthCompareFunction = .less;d.isDepthWriteEnabled=true
        guard let state=device.makeDepthStencilState(descriptor:d)else{throw Failure.incompatible}
        body=try pipeline("kaidoLegacyBodyVertex");wheel=try pipeline("kaidoLegacyWheelVertex");depth=state
    }
}
