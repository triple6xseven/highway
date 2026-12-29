import Foundation
import Metal

/// Inactive, caller-pass-only adapter. Uses unchanged X29 fragment linear
/// output and an actual sRGB BGRA attachment, so fixed-function output
/// transfer happens ONCE *after* original source EOTF. Does not clear,
/// create/end an encoder, submit a command, or present a drawable.
@MainActor final class CityTrafficComposedMetal {
    struct Plan {
        fileprivate let owner:UUID
        let source:CityTrafficComposedPlan
        fileprivate init(owner:UUID,source:CityTrafficComposedPlan){self.owner=owner;self.source=source}
    }
    struct Receipt {
        let sedanIDs,truckIDs:[Int]
        let indexCount,drawCalls,instanceConstantBytes:Int
    }
    private let id=UUID(),device:MTLDevice,archive:CityTrafficMeshArchive
    private let pipeline:MTLRenderPipelineState,depth:MTLDepthStencilState
    private let vertices,indices:[MTLBuffer],indexCount:[Int]
    init(device:MTLDevice,library:MTLLibrary,archive:CityTrafficMeshArchive)throws {
        guard library.device === device,
              let v=library.makeFunction(name:"highwayCityTrafficComposedVertex"),
              let f=library.makeFunction(name:"highwayCityTrafficComposedFragment") else{throw CityTrafficComposedError.incompatible}
        self.device=device;self.archive=archive
        let pd=MTLRenderPipelineDescriptor()
        pd.vertexFunction=v;pd.fragmentFunction=f
        pd.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
        pd.colorAttachments[0].isBlendingEnabled=false
        pd.depthAttachmentPixelFormat = .depth32Float
        pd.rasterSampleCount=1
        pipeline=try device.makeRenderPipelineState(descriptor:pd)
        let dd=MTLDepthStencilDescriptor();dd.isDepthWriteEnabled=true;dd.depthCompareFunction = .lessEqual
        guard let ds=device.makeDepthStencilState(descriptor:dd)else{throw CityTrafficComposedError.allocation}
        depth=ds
        let models=CityTrafficMeshKind.allCases.map{CityTrafficMaterialModel(archive.asset($0))}
        func buffer(_ bytes:Data)throws->MTLBuffer {
            try bytes.withUnsafeBytes{raw in
                guard let p=raw.baseAddress,let b=device.makeBuffer(bytes:p,length:raw.count,options:.storageModeShared)else{throw CityTrafficComposedError.allocation}
                return b
            }
        }
        vertices=try models.map{try buffer($0.vb)};indices=try models.map{try buffer($0.ib)};indexCount=models.map(\.indexCount)
    }
    func prepare(authority:CityTrafficFullContextAuthority,run:CityTrafficFullContextAuthority.Run,
                 query:CityTrafficVisualQuery,frame:CityTrafficFullContextAuthority.Frame,
                 glClipColumns:[SIMD4<Double>],material:CityStockTerrainUniforms,width:Int,height:Int)throws->Plan {
        .init(owner:id,source:try .init(authority:authority,run:run,query:query,frame:frame,glClipColumns:glClipColumns,
                                        material:material,width:width,height:height,archive:archive))
    }
    private func check(_ descriptor:MTLRenderPassDescriptor,_ p:CityTrafficComposedPlan)throws {
        let a:MTLRenderPassColorAttachmentDescriptor = descriptor.colorAttachments[0]
        let d:MTLRenderPassDepthAttachmentDescriptor = descriptor.depthAttachment
        guard let c=a.texture,let z=d.texture,c.device===device,z.device===device,
              c.pixelFormat == .bgra8Unorm_srgb,z.pixelFormat == .depth32Float,
              c.textureType == .type2D,z.textureType == .type2D,c.sampleCount==1,z.sampleCount==1,
              c.usage.contains(.renderTarget),z.usage.contains(.renderTarget),
              c.width==p.width,c.height==p.height,z.width==p.width,z.height==p.height,
              a.level==0,a.slice==0,d.level==0,d.slice==0,a.resolveTexture==nil,d.resolveTexture==nil,
              descriptor.stencilAttachment.texture==nil,
              (1..<8).allSatisfy({descriptor.colorAttachments[$0].texture==nil}) else{throw CityTrafficComposedError.incompatible}
    }
    /// Coordinator calls before opening a pass. Metal does not expose an
    /// encoder's original attachment identities; only that coordinator may
    /// use this same validated descriptor/command to create its encoder.
    func validate(command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,plan:Plan)throws {
        guard plan.owner==id, plan.source.isCurrent() else{throw CityTrafficComposedError.stale}
        guard command.device===device,command.status == .notEnqueued else{throw CityTrafficComposedError.incompatible}
        try check(descriptor,plan.source)
    }
    /// All rejection paths execute before any encoder changes. Parent
    /// rejects the whole pass if any sibling fails. The stage must own
    /// its viewport and scissor; this adapter sets neither.
    func encode(_ encoder:MTLRenderCommandEncoder,descriptor:MTLRenderPassDescriptor,plan:Plan)throws->Receipt {
        guard plan.owner==id,plan.source.isCurrent() else{throw CityTrafficComposedError.stale}
        guard encoder.device===device else{throw CityTrafficComposedError.incompatible}
        let p=plan.source;try check(descriptor,p)
        let frame=p.frame,groups=[frame.sedan,frame.truck],ids=[frame.sedanIDs,frame.truckIDs]
        for (k,c) in groups.enumerated(){
            guard c.count==ids[k].count*4,c.count<=4*(k==0 ? 112:56) else{throw CityTrafficComposedError.incompatible}
        }
        var calls=0,totalIndices=0,totalBytes=0
        for (k,c) in groups.enumerated() where !c.isEmpty {
            encoder.setRenderPipelineState(pipeline);encoder.setDepthStencilState(depth)
            encoder.setCullMode(.none);encoder.setFrontFacing(.counterClockwise)
            encoder.setVertexBuffer(vertices[k],offset:0,index:0)
            p.uniforms.vectors.withUnsafeBufferPointer{u in
                encoder.setVertexBytes(u.baseAddress!,length:224,index:2)
                encoder.setFragmentBytes(u.baseAddress!,length:224,index:2)
            }
            c.withUnsafeBufferPointer{raw in
                for start in stride(from:0,to:c.count,by:192){
                    let count=min(192,c.count-start),n=count/4
                    encoder.setVertexBytes(raw.baseAddress!.advanced(by:start),length:count*16,index:1)
                    encoder.drawIndexedPrimitives(type:.triangle,indexCount:indexCount[k],indexType:.uint16,
                                                  indexBuffer:indices[k],indexBufferOffset:0,instanceCount:n)
                    calls+=1;totalIndices+=indexCount[k]*n;totalBytes+=count*16
                }
            }
        }
        return .init(sedanIDs:ids[0],truckIDs:ids[1],indexCount:totalIndices,drawCalls:calls,instanceConstantBytes:totalBytes)
    }
}
