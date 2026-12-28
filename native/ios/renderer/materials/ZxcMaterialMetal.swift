import Foundation
import Metal
import simd

// This module does not own MTKView, command queue, pass textures, render
// target resolution, replay, frame clock or admission. A future ZXC-only
// integration may create this owner once, from the pinned loader, using
// the SAME device/library/formats/sample count as the existing renderer.
struct ZxcMaterialFrame {
    let viewProjection: simd_float4x4
    let model: simd_float4x4
    let eye: SIMD3<Float>
    let braking: Float

    init(viewProjection: simd_float4x4, model: simd_float4x4,
         eye: SIMD3<Float>, braking: Float = 0) {
        self.viewProjection = viewProjection
        self.model = model
        self.eye = eye
        self.braking = braking
    }
}

// Matches ZxcMaterialShaders.metal exactly. No dynamic buffers or texture
// captures. The shader uses the original dry analytic reflection environment,
// independent of the existing road/sky direct sun; the caller continues to
// own those lighting uniforms and all surrounding scenery.
struct ZxcMaterialUniforms {
    var viewProjection: simd_float4x4
    var model: simd_float4x4
    var eyeBrake: SIMD4<Float>
    var paint: SIMD4<Float>
    var rim: SIMD4<Float>
}

final class ZxcMaterialMetal {
    private let opaquePipeline: MTLRenderPipelineState
    private let opticalPipeline: MTLRenderPipelineState
    private let opaqueDepth: MTLDepthStencilState
    private let opticalDepth: MTLDepthStencilState
    private let opaqueVertices: MTLBuffer
    private let opaqueIndices: MTLBuffer
    private let opticalVertices: MTLBuffer
    private let opticalIndices: MTLBuffer
    private let paint: SIMD4<Float>
    private let rim: SIMD4<Float>

    static let opaqueIndexCount = ZxcMaterialResource.opaqueIndexCount
    static let opticalIndexCount = ZxcMaterialResource.opticalIndexCount

    init(device: MTLDevice, library: MTLLibrary, colorPixelFormat: MTLPixelFormat,
         depthPixelFormat: MTLPixelFormat, sampleCount: Int, mesh: ZxcMaterialMesh) throws {
        guard MemoryLayout<ZxcOpaqueVertex>.stride == 48,
              MemoryLayout<ZxcOpticVertex>.stride == 48,
              MemoryLayout<ZxcMaterialUniforms>.stride == 176,
              colorPixelFormat == .bgra8Unorm_srgb, depthPixelFormat == .depth32Float,
              [1, 2, 4].contains(sampleCount), device.supportsTextureSampleCount(sampleCount),
              mesh.opaqueVertices.count == ZxcMaterialResource.opaqueVertexCount,
              mesh.opaqueIndices.count == Self.opaqueIndexCount,
              mesh.opticalVertices.count == ZxcMaterialResource.opticalVertexCount,
              mesh.opticalIndices.count == Self.opticalIndexCount,
              mesh.opticalGroups == ZxcMaterialResource.exactOpticalGroups else {
            throw ZxcMaterialError.incompatible("Metal layout/format/sample/mesh")
        }

        func pipeline(_ vertex: String, _ fragment: String, translucent: Bool) throws -> MTLRenderPipelineState {
            guard let vs = library.makeFunction(name: vertex),
                  let fs = library.makeFunction(name: fragment) else {
                throw ZxcMaterialError.pipeline("shader entry points \(vertex), \(fragment)")
            }
            let d = MTLRenderPipelineDescriptor()
            d.label = translucent ? "ZXC pane and transparent headlight cover" : "ZXC stock body and wheels"
            d.vertexFunction = vs
            d.fragmentFunction = fs
            d.rasterSampleCount = sampleCount
            d.depthAttachmentPixelFormat = depthPixelFormat
            d.colorAttachments[0].pixelFormat = colorPixelFormat
            d.colorAttachments[0].isBlendingEnabled = translucent
            if translucent {
                // Reflection RGB is already scaled by the authored gain.
                // Keep its extinction alpha separate, as in the browser's
                // One / OneMinusSrcAlpha blend, with no second multiplication.
                d.colorAttachments[0].rgbBlendOperation = .add
                d.colorAttachments[0].alphaBlendOperation = .add
                d.colorAttachments[0].sourceRGBBlendFactor = .one
                d.colorAttachments[0].destinationRGBBlendFactor = .oneMinusSourceAlpha
                d.colorAttachments[0].sourceAlphaBlendFactor = .one
                d.colorAttachments[0].destinationAlphaBlendFactor = .oneMinusSourceAlpha
            }
            return try device.makeRenderPipelineState(descriptor: d)
        }
        opaquePipeline = try pipeline("zxcMaterialOpaqueVertex", "zxcMaterialOpaqueFragment", translucent: false)
        opticalPipeline = try pipeline("zxcMaterialOpticalVertex", "zxcMaterialOpticalFragment", translucent: true)

        let body = MTLDepthStencilDescriptor()
        body.depthCompareFunction = .less
        body.isDepthWriteEnabled = true
        body.label = "ZXC opaque depth"
        let panes = MTLDepthStencilDescriptor()
        panes.depthCompareFunction = .lessEqual
        panes.isDepthWriteEnabled = false
        panes.label = "ZXC transmissive depth"
        guard let bodyDepth = device.makeDepthStencilState(descriptor: body),
              let paneDepth = device.makeDepthStencilState(descriptor: panes) else {
            throw ZxcMaterialError.pipeline("depth state")
        }
        opaqueDepth = bodyDepth
        opticalDepth = paneDepth

        func buffer<T>(_ items: [T], label: String) throws -> MTLBuffer {
            guard let b = items.withUnsafeBufferPointer({ pointer -> MTLBuffer? in
                guard let start = pointer.baseAddress else { return nil }
                return device.makeBuffer(bytes: start, length: pointer.count * MemoryLayout<T>.stride,
                                         options: .storageModeShared)
            }) else { throw ZxcMaterialError.allocation(label) }
            b.label = label
            return b
        }
        opaqueVertices = try buffer(mesh.opaqueVertices, label: "ZXC authored opaque attributes")
        opaqueIndices = try buffer(mesh.opaqueIndices, label: "ZXC opaque prefix indices")
        opticalVertices = try buffer(mesh.opticalVertices, label: "ZXC source optical attributes")
        opticalIndices = try buffer(mesh.opticalIndices, label: "ZXC optical indices")
        paint = SIMD4(mesh.paintLinear.x, mesh.paintLinear.y, mesh.paintLinear.z, 1)
        rim = SIMD4(mesh.rimLinear.x, mesh.rimLinear.y, mesh.rimLinear.z, 1)
    }

    private func uniforms(_ frame: ZxcMaterialFrame) -> ZxcMaterialUniforms? {
        // Fixed-size finite check, no per-frame heap allocation or GPU wait.
        func valid(_ v: SIMD4<Float>) -> Bool {
            v.x.isFinite && v.y.isFinite && v.z.isFinite && v.w.isFinite
        }
        func validMatrix(_ m: simd_float4x4) -> Bool {
            valid(m.columns.0) && valid(m.columns.1) && valid(m.columns.2) && valid(m.columns.3)
        }
        let eye = SIMD4(frame.eye.x, frame.eye.y, frame.eye.z, frame.braking)
        guard valid(eye), validMatrix(frame.viewProjection), validMatrix(frame.model) else { return nil }
        return .init(viewProjection: frame.viewProjection, model: frame.model,
                     eyeBrake: SIMD4(eye.x, eye.y, eye.z, max(0, min(1, eye.w))),
                     paint: paint, rim: rim)
    }

    // Encode in the existing scene pass alongside other opaque geometry.
    // The static fallback ZxcMobile/Kaido draw MUST NOT be submitted as
    // well. This draw uses only the validated opaque prefix; 1 draw call.
    @discardableResult
    func encodeOpaque(_ encoder: MTLRenderCommandEncoder, frame: ZxcMaterialFrame) -> Bool {
        guard var u = uniforms(frame) else { return false }
        encoder.setRenderPipelineState(opaquePipeline)
        encoder.setDepthStencilState(opaqueDepth)
        encoder.setFrontFacing(.counterClockwise)
        encoder.setCullMode(.none)
        encoder.setVertexBuffer(opaqueVertices, offset: 0, index: 0)
        encoder.setVertexBytes(&u, length: MemoryLayout<ZxcMaterialUniforms>.stride, index: 1)
        encoder.drawIndexedPrimitives(type: .triangle, indexCount: Self.opaqueIndexCount,
                                      indexType: .uint32, indexBuffer: opaqueIndices, indexBufferOffset: 0)
        return true
    }

    // Call AFTER all opaque scenery/car writes in the same pass, using the
    // IDENTICAL frame as encodeOpaque. Exact source wavefront order within
    // each optical group; one indexed draw, not thousands of face draws.
    // Authored panes/covers are front-facing. No depth write, reflection
    // framebuffer, GPU synchronization, sorting allocation or readback.
    @discardableResult
    func encodeOptical(_ encoder: MTLRenderCommandEncoder, frame: ZxcMaterialFrame) -> Bool {
        guard var u = uniforms(frame) else { return false }
        encoder.setRenderPipelineState(opticalPipeline)
        encoder.setDepthStencilState(opticalDepth)
        encoder.setFrontFacing(.counterClockwise)
        encoder.setCullMode(.back)
        encoder.setVertexBuffer(opticalVertices, offset: 0, index: 0)
        encoder.setVertexBytes(&u, length: MemoryLayout<ZxcMaterialUniforms>.stride, index: 1)
        encoder.drawIndexedPrimitives(type: .triangle, indexCount: Self.opticalIndexCount,
                                      indexType: .uint32, indexBuffer: opticalIndices, indexBufferOffset: 0)
        return true
    }

    // Convenience for a scene whose car is the last opaque object; leaves
    // optical depth/cull state on the encoder, so explicitly reset state if
    // any further scene geometry is submitted. The main renderer still
    // presents/commits and owns the frame admission/completion lifecycle.
    @discardableResult
    func encode(_ encoder: MTLRenderCommandEncoder, frame: ZxcMaterialFrame) -> Bool {
        guard encodeOpaque(encoder, frame: frame) else { return false }
        return encodeOptical(encoder, frame: frame)
    }
}
