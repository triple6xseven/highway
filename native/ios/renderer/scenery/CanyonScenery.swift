import Metal
import Foundation
import simd

// MSL layout uses the same float4 fields (128 bytes; no Swift Float3 padding).
struct CanyonSceneryUniforms {
    var viewProjection: simd_float4x4
    var translationDepth: SIMD4<Float>
    var eyeRange: SIMD4<Float>
    var fogColorNear: SIMD4<Float>
    var fogEndScreen: SIMD4<Float>
}

/// Static authored scenery; the adapter owns one immutable combined payload
/// buffer and bounded CPU AABB data, no mutable GPU vertex/index memory.
/// This module is intentionally not called by the existing playback target
/// until resource inclusion, app integration and native CI are qualified.
final class CanyonScenery {
    private let data: CanyonSceneryData
    private let payload: MTLBuffer
    private let bodyPipeline, skylinePipeline: MTLRenderPipelineState
    private let depth: MTLDepthStencilState

    init(device: MTLDevice, library: MTLLibrary, colorPixelFormat: MTLPixelFormat,
         depthPixelFormat: MTLPixelFormat, sampleCount: Int, asset: SliceAsset) throws {
        let manifest = try CanyonSceneryData.localResource(name:"CanyonScenery",suffix:"json",maximum:64*1024)
        let bytes = try CanyonSceneryData.localResource(name:"CanyonScenery",suffix:"bin",maximum:CanyonSceneryData.payloadBytes)
        let reference = try CanyonSceneryData.decode(manifest:manifest,binary:bytes,asset:asset)
        guard MemoryLayout<CanyonSceneryUniforms>.stride == 128,
              colorPixelFormat == .bgra8Unorm_srgb, depthPixelFormat == .depth32Float,
              [1,2,4].contains(sampleCount), device.supportsTextureSampleCount(sampleCount) else {
            throw CanyonSceneryError.invalid("Metal attachment or uniform layout")
        }
        // Construct one shared buffer directly from verified bytes. Device
        // unified memory reads it; CPU bytes may be released after init.
        guard let buffer = bytes.withUnsafeBytes({ raw -> MTLBuffer? in
            guard let base = raw.baseAddress else { return nil }
            return device.makeBuffer(bytes:base,length:raw.count,options:.storageModeShared)
        }) else { throw CanyonSceneryError.invalid("packed GPU buffer allocation") }
        buffer.label = "Source Canyon body, indices, ridges and reserved halo records"
        let descriptor = MTLDepthStencilDescriptor()
        descriptor.label = "Canyon opaque depth"
        descriptor.depthCompareFunction = .less
        descriptor.isDepthWriteEnabled = true
        guard let depthState = device.makeDepthStencilState(descriptor:descriptor) else {
            throw CanyonSceneryError.invalid("Canyon depth state")
        }
        func pipeline(_ vertex: String, _ fragment: String, _ label: String) throws -> MTLRenderPipelineState {
            guard let vs = library.makeFunction(name:vertex), let fs = library.makeFunction(name:fragment) else {
                throw CanyonSceneryError.invalid("missing \(label) shader functions")
            }
            let p = MTLRenderPipelineDescriptor()
            p.label = label; p.vertexFunction = vs; p.fragmentFunction = fs
            p.colorAttachments[0].pixelFormat = colorPixelFormat
            p.depthAttachmentPixelFormat = depthPixelFormat
            p.rasterSampleCount = sampleCount
            return try device.makeRenderPipelineState(descriptor:p)
        }
        bodyPipeline = try pipeline("canyonBodyVertex","canyonBodyFragment","Authored Canyon surroundings")
        skylinePipeline = try pipeline("canyonSkylineVertex","canyonSkylineFragment","Authored Canyon ridge layers")
        depth = depthState; payload = buffer; data = reference
    }

    private func uniforms(camera: NativeRendererMath.Camera, drawableHeight: Int) -> CanyonSceneryUniforms {
        // Canyon dry original pass-atmosphere (range 335m): 23..281.4 view
        // metres, authored haze #443965 in linear RGB. Source post/PC/storm
        // lighting isn't reproduced; the opaque geometry remains unlit.
        let fog = SIMD3<Float>(0.05780543,0.04091520,0.13013648)
        return CanyonSceneryUniforms(viewProjection:camera.viewProjection,translationDepth:.zero,
                                    eyeRange:NativeRendererMath.vector4(camera.eye,CanyonSceneryData.range),
                                    fogColorNear:SIMD4(fog.x,fog.y,fog.z,23),
                                    fogEndScreen:SIMD4(281.4,Float(drawableHeight),0,0))
    }

    // May run after native background sky, with the same depth attachment.
    // Draw the farthest-depth ring first and near rings second. Every true
    // nearer body/road fragment wins depth regardless of subsequent order.
    func drawSkyline(_ encoder: MTLRenderCommandEncoder, camera: NativeRendererMath.Camera, station: Double) {
        encoder.setRenderPipelineState(skylinePipeline)
        encoder.setDepthStencilState(depth)
        encoder.setCullMode(.none)
        var u = uniforms(camera:camera,drawableHeight:0)
        for layer in data.skylineLayers {
            let center = data.skylineCenter(station:station,layer:layer.layer)
            u.translationDepth = NativeRendererMath.vector4(center,layer.depth)
            encoder.setVertexBytes(&u,length:MemoryLayout<CanyonSceneryUniforms>.stride,index:1)
            encoder.setVertexBuffer(payload,offset:layer.vertices.offset,index:0)
            encoder.drawIndexedPrimitives(type:.triangle,indexCount:data.skylineIndices.count,
                                          indexType:.uint16,indexBuffer:payload,indexBufferOffset:data.skylineIndices.offset)
        }
    }

    // Source body, low terrain deck, rails, bridges and landmarks. Set scene
    // pipeline/depth/bindings explicitly before returning to road/car. Do not
    // retain the prototype's invented shoulder/cliff/rail strips as well.
    func drawBody(_ encoder: MTLRenderCommandEncoder, camera: NativeRendererMath.Camera, drawableHeight: Int) {
        guard drawableHeight > 0 else { return }
        let frustum = CanyonFrustum(camera:camera)
        encoder.setRenderPipelineState(bodyPipeline)
        encoder.setDepthStencilState(depth)
        encoder.setCullMode(.none)
        var u = uniforms(camera:camera,drawableHeight:drawableHeight)
        for body in data.bodies {
            guard let span = body.window.visibleIndices(in:frustum,translation:body.translation) else { continue }
            u.translationDepth = NativeRendererMath.vector4(body.translation)
            encoder.setVertexBytes(&u,length:MemoryLayout<CanyonSceneryUniforms>.stride,index:1)
            encoder.setFragmentBytes(&u,length:MemoryLayout<CanyonSceneryUniforms>.stride,index:1)
            encoder.setVertexBuffer(payload,offset:body.vertices.offset,index:0)
            encoder.drawIndexedPrimitives(type:.triangle,indexCount:span.count,indexType:.uint16,indexBuffer:payload,
                                          indexBufferOffset:body.indices.offset + span.lowerBound*2)
        }
    }
}
