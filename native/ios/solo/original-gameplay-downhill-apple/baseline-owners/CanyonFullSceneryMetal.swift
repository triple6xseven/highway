import Foundation
import Metal
import simd

/// Inactive explicit schema-v2 renderer. Uses EXACT same MSL layout/function
/// names, depth, colour and radial fade as qualified v1, plus all 20 original
/// sections and dynamic original nearest-cycle placement. No app, MTKView,
/// clock, controller, resolution, quality or physics authority in this class.
final class CanyonFullScenery {
    private let data: CanyonFullSceneryData
    private let payload: MTLBuffer
    private let bodyPipeline,skylinePipeline: MTLRenderPipelineState
    private let depth: MTLDepthStencilState

    convenience init(device: MTLDevice,library: MTLLibrary,colorPixelFormat: MTLPixelFormat,
                     depthPixelFormat: MTLPixelFormat,sampleCount: Int,asset: SliceAsset) throws {
        // Do not infer this name from the supplied manifest or try v1 on
        // failure. These are explicit new candidate resources only.
        let manifest=try CanyonSceneryData.localResource(name:"CanyonFullScenery",suffix:"json",maximum:64*1024)
        let binary=try CanyonSceneryData.localResource(name:"CanyonFullScenery",suffix:"bin",maximum:CanyonFullSceneryData.payloadBytes)
        try self.init(device:device,library:library,colorPixelFormat:colorPixelFormat,depthPixelFormat:depthPixelFormat,
                      sampleCount:sampleCount,asset:asset,manifest:manifest,binary:binary)
    }

    // Explicit pinned-bytes entry for native GPU acceptance; same complete
    // decode as the bundled initializer, not an arbitrary scene or bypass.
    init(device: MTLDevice,library: MTLLibrary,colorPixelFormat: MTLPixelFormat,
         depthPixelFormat: MTLPixelFormat,sampleCount: Int,asset: SliceAsset,manifest: Data,binary: Data) throws {
        guard MemoryLayout<CanyonSceneryUniforms>.stride==128,colorPixelFormat == .bgra8Unorm_srgb,
              depthPixelFormat == .depth32Float,[1,2,4].contains(sampleCount),device.supportsTextureSampleCount(sampleCount) else {
            throw CanyonSceneryError.invalid("full v2 Metal attachment or uniform layout")
        }
        let reference=try CanyonFullSceneryData.decode(manifest:manifest,binary:binary,asset:asset)
        guard let buffer=binary.withUnsafeBytes({raw -> MTLBuffer? in
            guard let start=raw.baseAddress else { return nil }
            return device.makeBuffer(bytes:start,length:raw.count,options:.storageModeShared)
        }),buffer.length==CanyonFullSceneryData.payloadBytes else { throw CanyonSceneryError.invalid("full v2 packed GPU buffer") }
        buffer.label="Full authored Canyon surroundings—20 immutable sections, original halo and ridge records"
        let d=MTLDepthStencilDescriptor();d.label="Full Canyon source opaque depth";d.depthCompareFunction = .less;d.isDepthWriteEnabled=true
        guard let depthState=device.makeDepthStencilState(descriptor:d) else { throw CanyonSceneryError.invalid("full v2 depth state") }
        func pipeline(_ vertex: String,_ fragment: String,_ label: String) throws -> MTLRenderPipelineState {
            guard let vs=library.makeFunction(name:vertex),let fs=library.makeFunction(name:fragment) else {
                throw CanyonSceneryError.invalid("full v2 missing \(label) shader functions")
            }
            let p=MTLRenderPipelineDescriptor();p.label=label;p.vertexFunction=vs;p.fragmentFunction=fs
            p.colorAttachments[0].pixelFormat=colorPixelFormat;p.depthAttachmentPixelFormat=depthPixelFormat;p.rasterSampleCount=sampleCount
            return try device.makeRenderPipelineState(descriptor:p)
        }
        // These are the SAME already-tested original shaders, not a copied
        // alternate visual approximation. No shader/attachment modification.
        bodyPipeline=try pipeline("canyonBodyVertex","canyonBodyFragment","Full authored Canyon source bodies")
        skylinePipeline=try pipeline("canyonSkylineVertex","canyonSkylineFragment","Full authored Canyon source ridge layers")
        data=reference;payload=buffer;depth=depthState
    }

    // Validate before creating/encoding a command buffer. The exact same
    // immutable frame drives both layers; no rendering time extrapolation.
    func prepare(camera: NativeRendererMath.Camera,station: Double,drawableHeight: Int) throws -> CanyonFullSceneView {
        try data.prepare(camera:camera,station:station,drawableHeight:drawableHeight)
    }
    private func uniforms(frame: CanyonFullSceneView) -> CanyonSceneryUniforms {
        // EXACT v1 dry fog and screen-space dissolve. User graphics remain
        // unchanged; all newly visible source geometry uses the same shader.
        let camera=frame.camera,fog=SIMD3<Float>(0.05780543,0.04091520,0.13013648)
        return CanyonSceneryUniforms(viewProjection:camera.viewProjection,translationDepth:.zero,
                                    eyeRange:NativeRendererMath.vector4(camera.eye,CanyonFullSceneryData.range),
                                    fogColorNear:SIMD4(fog.x,fog.y,fog.z,23),
                                    fogEndScreen:SIMD4(281.4,Float(frame.drawableHeight),0,0))
    }
    func drawSkyline(_ encoder: MTLRenderCommandEncoder,frame: CanyonFullSceneView) {
        encoder.setRenderPipelineState(skylinePipeline);encoder.setDepthStencilState(depth);encoder.setCullMode(.none)
        var u=uniforms(frame:frame)
        for layer in data.skylineLayers {
            let center=data.skylineCenter(frame:frame,layer:layer.layer)
            u.translationDepth=NativeRendererMath.vector4(center,layer.depth)
            encoder.setVertexBytes(&u,length:MemoryLayout<CanyonSceneryUniforms>.stride,index:1)
            encoder.setVertexBuffer(payload,offset:layer.vertices.offset,index:0)
            encoder.drawIndexedPrimitives(type:.triangle,indexCount:data.skylineIndices.count,indexType:.uint16,
                                          indexBuffer:payload,indexBufferOffset:data.skylineIndices.offset)
        }
    }
    func drawBody(_ encoder: MTLRenderCommandEncoder,frame: CanyonFullSceneView) {
        let frustum=CanyonFrustum(camera:frame.camera)
        encoder.setRenderPipelineState(bodyPipeline);encoder.setDepthStencilState(depth);encoder.setCullMode(.none)
        var u=uniforms(frame:frame)
        // All 20 sections are immutable; one prepared nearest lap and one
        // contiguous original index window per visible section. No hidden
        // sorting, material changes, per-frame mesh allocation or GPU wait.
        for body in data.bodies {
            guard let selected=data.selection(body:body,frustum:frustum,frame:frame) else { continue }
            u.translationDepth=NativeRendererMath.vector4(selected.translation)
            encoder.setVertexBytes(&u,length:MemoryLayout<CanyonSceneryUniforms>.stride,index:1)
            encoder.setFragmentBytes(&u,length:MemoryLayout<CanyonSceneryUniforms>.stride,index:1)
            encoder.setVertexBuffer(payload,offset:body.vertices.offset,index:0)
            encoder.drawIndexedPrimitives(type:.triangle,indexCount:selected.range.count,indexType:.uint16,indexBuffer:payload,
                indexBufferOffset:body.indices.offset+selected.range.lowerBound*2)
        }
    }
}
