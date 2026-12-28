import Foundation
import Metal
import simd

private struct PalmMaterialUniforms {
    let viewProjection:simd_float4x4
    let eyeReach,hazeHeight,weather:SIMD4<Float>
}

struct NativePalmDrawReceipt {
    let siteIDs:[Int]
    let instanceConstantBytes:Int
    let geometryBytes:Int
    var drew:Bool{!siteIDs.isEmpty}
}

/// Inactive one-owner Metal adapter for the exact authenticated Palm only.
/// Caller owns command queue, pass, camera, selected world/site set, frame
/// admission, collider identities, visibility/eco policy and mode. Never
/// uploads geometry on a draw, waits for GPU or instantiates a second mesh.
final class NativePalmMetal {
    static let assetID=NativePalmPack.assetID
    static let geometryBytes=77188
    static let geometryBufferCount=2
    private let vertices,indices:MTLBuffer
    private let stockPipeline:MTLRenderPipelineState
    private let pcPipeline:MTLRenderPipelineState?
    private let depth:MTLDepthStencilState

    init(device:MTLDevice,library:MTLLibrary,colorPixelFormat:MTLPixelFormat,
         depthPixelFormat:MTLPixelFormat,sampleCount:Int,pack:NativePalmPack,enablesPCBlade:Bool=false)throws {
        guard colorPixelFormat == .bgra8Unorm_srgb,depthPixelFormat == .depth32Float,
              [1,2,4].contains(sampleCount),device.supportsTextureSampleCount(sampleCount),
              MemoryLayout<PalmMaterialUniforms>.stride==112,
              MemoryLayout<PalmMaterialUniforms>.offset(of:\.viewProjection)==0,
              MemoryLayout<PalmMaterialUniforms>.offset(of:\.eyeReach)==64,
              MemoryLayout<PalmMaterialUniforms>.offset(of:\.hazeHeight)==80,
              MemoryLayout<PalmMaterialUniforms>.offset(of:\.weather)==96 else{
            throw NativePalmDrawError.incompatible("Palm Metal attachments/uniform layout")
        }
        let layout=MTLVertexDescriptor()
        layout.attributes[0].format = .float3;layout.attributes[0].offset=0;layout.attributes[0].bufferIndex=0
        layout.attributes[1].format = .ushort4Normalized;layout.attributes[1].offset=NativePalmPack.colorOffset;layout.attributes[1].bufferIndex=0
        layout.layouts[0].stride=NativePalmPack.vertexStride;layout.layouts[0].stepFunction = .perVertex
        func pipeline(_ vertexName:String,_ fragment:String)throws->MTLRenderPipelineState {
            guard let vertex=library.makeFunction(name:vertexName),let pixel=library.makeFunction(name:fragment)else{
                throw NativePalmDrawError.unsupported(fragment)
            }
            let p=MTLRenderPipelineDescriptor();p.label=fragment;p.vertexFunction=vertex;p.fragmentFunction=pixel
            p.vertexDescriptor=layout;p.rasterSampleCount=sampleCount;p.depthAttachmentPixelFormat=depthPixelFormat
            p.colorAttachments[0].pixelFormat=colorPixelFormat;p.colorAttachments[0].isBlendingEnabled=false
            return try device.makeRenderPipelineState(descriptor:p)
        }
        stockPipeline=try pipeline("palmCityStockVertex","palmCityStockFragment")
        // No PC pipeline build in stock-only configuration. Requested but
        // unsupported mode fails rather than falling back to another look.
        pcPipeline=enablesPCBlade ? try pipeline("palmCityPCVertex","palmCityPCFragment") : nil
        let dd=MTLDepthStencilDescriptor();dd.depthCompareFunction = .lessEqual;dd.isDepthWriteEnabled=true
        guard let d=device.makeDepthStencilState(descriptor:dd)else{throw NativePalmDrawError.allocation}
        depth=d
        let buffers=try pack.withPayload{v,i -> (MTLBuffer,MTLBuffer) in
            guard v.count==67120,i.count==10068,let vp=v.baseAddress,let ip=i.baseAddress,
                  let a=device.makeBuffer(bytes:vp,length:v.count,options:.storageModeShared),
                  let b=device.makeBuffer(bytes:ip,length:i.count,options:.storageModeShared)else{
                throw NativePalmDrawError.allocation
            }
            return(a,b)
        }
        vertices=buffers.0;indices=buffers.1
        vertices.label="Original City Palm immutable position/unorm16 color"
        indices.label="Original City Palm immutable UInt16 triangle order"
    }

    /// The caller sets viewport/render pass; framebufferHeight must be that
    /// pass's whole physical attachment height for source dissolve dither.
    /// No new frame or mutable shared instance buffer. setVertexBytes copies
    /// at most 48*64=3072 bytes directly into this encoder's constant data.
    func draw(_ encoder:MTLRenderCommandEncoder,projection:simd_float4x4,
              parameters:NativePalmMaterialParameters,batch:NativePalmDrawBatch,
              mode:NativePalmMaterialMode)throws->NativePalmDrawReceipt {
        func finite(_ x:SIMD4<Float>)->Bool{x.x.isFinite && x.y.isFinite && x.z.isFinite && x.w.isFinite}
        guard finite(projection.columns.0),finite(projection.columns.1),finite(projection.columns.2),finite(projection.columns.3),
              batch.count<=NativePalmDrawBatch.maximumInstances,batch.instanceConstantBytes<=4096 else{
            throw NativePalmDrawError.incompatible("Palm projection/instance constants")
        }
        let pipeline:MTLRenderPipelineState
        switch mode {
        case .stock:pipeline=stockPipeline
        case .pcBlade:
            guard let pcPipeline else{throw NativePalmDrawError.unsupported("PC Palm blade material")}
            pipeline=pcPipeline
        }
        let receipt=NativePalmDrawReceipt(siteIDs:batch.siteIDs,instanceConstantBytes:batch.instanceConstantBytes,geometryBytes:Self.geometryBytes)
        guard batch.count>0 else{return receipt}
        var u=PalmMaterialUniforms(viewProjection:projection,eyeReach:parameters.eyeReach,
                                   hazeHeight:parameters.hazeHeight,weather:parameters.weather)
        encoder.setRenderPipelineState(pipeline);encoder.setDepthStencilState(depth)
        encoder.setCullMode(.none);encoder.setFrontFacing(.counterClockwise)
        encoder.setVertexBuffer(vertices,offset:0,index:0)
        batch.models.withUnsafeBufferPointer{raw in
            encoder.setVertexBytes(raw.baseAddress!,length:batch.instanceConstantBytes,index:1)
        }
        encoder.setVertexBytes(&u,length:MemoryLayout<PalmMaterialUniforms>.stride,index:2)
        encoder.setFragmentBytes(&u,length:MemoryLayout<PalmMaterialUniforms>.stride,index:2)
        encoder.drawIndexedPrimitives(type:.triangle,indexCount:NativePalmPack.indexCount,indexType:.uint16,
                                      indexBuffer:indices,indexBufferOffset:0,instanceCount:batch.count)
        return receipt
    }

    #if HIGHWAY_PALM_METAL_TEST
    // Acceptance-only readback. Actual draw never maps or modifies either
    // immutable buffer and never supplies a replacement geometry owner.
    func geometryEvidence(_ pack:NativePalmPack)throws->[ObjectIdentifier] {
        try pack.withPayload{v,i in
            guard vertices.length==v.count,indices.length==i.count,
                  Data(bytes:vertices.contents(),count:vertices.length)==Data(v),
                  Data(bytes:indices.contents(),count:indices.length)==Data(i)else{
                throw NativePalmDrawError.incompatible("Palm immutable GPU geometry bytes")
            }
        }
        return [ObjectIdentifier(vertices as AnyObject),ObjectIdentifier(indices as AnyObject)]
    }
    #endif
}
