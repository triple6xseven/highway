#if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL_TEST && HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_DYNAMIC_SCENE_QUALIFICATION && HIGHWAY_CITY_DRY134_APPLE_OFFSCREEN_QUALIFICATION
import Foundation
import Metal
import simd

enum CityDry134PineMetalError:Error {case source,missingBinding,target,allocation,busy,stale,shader}
/// Exact source-only Apple binding for the original shared stock forest
/// shader. Distinct Float32 RGB fetch preserves original pine colors; the
/// shader and environment remain identical to existing Palm. One immutable
/// vertex/index buffer pair and one bounded instance ring, no per-frame mesh.
@MainActor final class CityDry134PineMetal {
    private struct Uniforms {
        let viewProjection:simd_float4x4
        let eyeReach,hazeHeight,weather:SIMD4<Float>
    }
    struct Receipt:Equatable {
        let ids:[Int],instanceBytes,geometryBytes,drawCalls:Int
    }
    private static let cap=136,slots=3,instanceStride=64,slotBytes=136*64
    private let device:MTLDevice,vertices:MTLBuffer,indices:MTLBuffer,instances:MTLBuffer
    private let pipeline:MTLRenderPipelineState,depthState:MTLDepthStencilState
    private var flights=[MTLCommandBuffer?](repeating:nil,count:3)
    init(device:MTLDevice,library:MTLLibrary,payload:CityDry134PineMetalPayload)throws {
        guard library.device===device,payload.vertices.count==3360,payload.indices.count==360,
              CityArchiveDigest.hex(payload.vertices)==CityDry134PineMetalPayload.vertexSHA,
              CityArchiveDigest.hex(payload.indices)==CityDry134PineMetalPayload.indexSHA,
              MemoryLayout<Uniforms>.stride==112,MemoryLayout<Uniforms>.offset(of:\.viewProjection)==0,
              MemoryLayout<Uniforms>.offset(of:\.eyeReach)==64,MemoryLayout<Uniforms>.offset(of:\.hazeHeight)==80,
              MemoryLayout<Uniforms>.offset(of:\.weather)==96,MemoryLayout<SIMD4<Float>>.stride==16,
              Self.slotBytes%256==0 else{throw CityDry134PineMetalError.source}
        self.device=device
        guard let vertex=library.makeFunction(name:CityDry134PineMetalPayload.vertexEntry),let fragment=library.makeFunction(name:CityDry134PineMetalPayload.fragmentEntry)else{throw CityDry134PineMetalError.shader}
        let layout=MTLVertexDescriptor()
        layout.attributes[0].format = .float3;layout.attributes[0].offset=0;layout.attributes[0].bufferIndex=0
        // Original pine source is already Float32 linear RGB. NEVER use
        // normalized ushort or sRGB conversion from the existing Palm pack.
        layout.attributes[1].format = .float4;layout.attributes[1].offset=12;layout.attributes[1].bufferIndex=0
        layout.layouts[0].stride=28;layout.layouts[0].stepFunction = .perVertex
        let p=MTLRenderPipelineDescriptor();p.label="Original Stock Forest / Float32 Pine"
        p.vertexFunction=vertex;p.fragmentFunction=fragment;p.vertexDescriptor=layout;p.rasterSampleCount=1
        p.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb;p.colorAttachments[0].isBlendingEnabled=false
        p.depthAttachmentPixelFormat = .depth32Float
        pipeline=try device.makeRenderPipelineState(descriptor:p)
        let dd=MTLDepthStencilDescriptor();dd.depthCompareFunction = .lessEqual;dd.isDepthWriteEnabled=true
        guard let depthState=device.makeDepthStencilState(descriptor:dd)else{throw CityDry134PineMetalError.allocation};self.depthState=depthState
        func buffer(_ bytes:Data)throws->MTLBuffer {
            try bytes.withUnsafeBytes{v in guard let b=v.baseAddress,let result=device.makeBuffer(bytes:b,length:v.count,options:.storageModeShared)else{throw CityDry134PineMetalError.allocation};return result}
        }
        vertices=try buffer(payload.vertices);indices=try buffer(payload.indices)
        guard let ring=device.makeBuffer(length:Self.slotBytes*Self.slots,options:.storageModeShared)else{throw CityDry134PineMetalError.allocation};instances=ring
        vertices.label="Original immutable Float32 pine position+linear color";indices.label="Original immutable UInt16 pine triangle order";instances.label="Current pine matrices / bounded 3-slot ring"
        // Actual Apple shared geometry readback, not merely digest of input.
        guard Data(bytes:vertices.contents(),count:vertices.length)==payload.vertices,
              Data(bytes:indices.contents(),count:indices.length)==payload.indices else{throw CityDry134PineMetalError.source}
    }
    private func readySlot()->Int? {
        for i in flights.indices {
            if let command=flights[i],command.status == .completed || command.status == .error {flights[i]=nil}
            if flights[i]==nil{return i}
        }
        return nil
    }
    /// Called BEFORE shared encoder opens. Actual Stage-issued dynamic source
    /// closure is required, not the public scalar role or source geometry.
    func validate(_ dry:CityDry134DynamicScenePacket,scene p:CityAsterionScenePacket,command:MTLCommandBuffer,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws {
        let d=dry.core,i=p.input,rows=d.pine.rows,c=d.palms.metalClip
        guard current()else{throw CityDry134PineMetalError.stale}
        guard dry.proof.role == .additionalDry,[223,241].contains(d.owner),!d.productionAvailable,!d.canEncode,!d.canPresent,
              d.sourceID==p.source.sourceID,d.cameraID==p.source.camera.id,d.tick==p.source.tick,d.owner==p.source.palette.owner,
              d.material.vectors==p.material.vectors,let pop=p.source.population,pop.palms.batch.count==0,d.palms.selection.batch.count==0,
              rows.count<=Self.cap,Set(rows.map(\.id)).count==rows.count,rows.allSatisfy({r in CityDry134PineSource.pineIDs.contains(r.id)&&[r.m0,r.m1,r.m2,r.m3].allSatisfy{v in (0..<4).allSatisfy{v[$0].isFinite}}}),
              c.count==4,c.allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite}}),d.palms.width==i.width,d.palms.height==i.height,
              d.palms.material.weather.w==0,d.palms.material.weather.y==0,d.palms.material.weather.z==0 else{throw CityDry134PineMetalError.source}
        guard command.device===device,command.status == .notEnqueued,color !== depth,color.device===device,depth.device===device,
              color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,color.storageMode == .private,depth.storageMode == .private,
              color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget),color.sampleCount==1,depth.sampleCount==1,
              color.textureType == .type2D,depth.textureType == .type2D,color.mipmapLevelCount==1,depth.mipmapLevelCount==1,
              color.width==i.width,color.height==i.height,depth.width==i.width,depth.height==i.height else{throw CityDry134PineMetalError.target}
        if !rows.isEmpty,readySlot()==nil{throw CityDry134PineMetalError.busy}
        guard current()else{throw CityDry134PineMetalError.stale}
    }
    /// One actual draw at the existing order-zero forest material anchor.
    /// Additional dry source has zero palms on these proven current scenes;
    /// a simultaneous visible Palm would require separate original cached
    /// sort-key qualification, and is refused by validate(). Never split
    /// instancing into multiple draw calls to avoid Metal 4KiB inline limit.
    func encode(_ dry:CityDry134DynamicScenePacket,scene p:CityAsterionScenePacket,command:MTLCommandBuffer,encoder e:MTLRenderCommandEncoder,color:MTLTexture,depth:MTLTexture,current:()->Bool)throws->Receipt {
        try validate(dry,scene:p,command:command,color:color,depth:depth,current:current)
        guard e.device===device,current()else{throw CityDry134PineMetalError.stale}
        let d=dry.core,rows=d.pine.rows
        if rows.isEmpty{return .init(ids:[],instanceBytes:0,geometryBytes:3720,drawCalls:0)}
        guard let slot=readySlot(),flights[slot]==nil else{throw CityDry134PineMetalError.busy}
        let offset=slot*Self.slotBytes,ptr=instances.contents().advanced(by:offset).assumingMemoryBound(to:SIMD4<Float>.self)
        for (i,r) in rows.enumerated(){ptr[i*4]=r.m0;ptr[i*4+1]=r.m1;ptr[i*4+2]=r.m2;ptr[i*4+3]=r.m3}
        // Keep the command until terminal; no unsafe shared buffer reuse.
        // A failed uncommitted command must be discarded by the harness.
        flights[slot]=command
        let c=d.palms.metalClip,m=d.palms.material
        var u=Uniforms(viewProjection:simd_float4x4(columns:(c[0],c[1],c[2],c[3])),eyeReach:m.eyeReach,hazeHeight:m.hazeHeight,weather:m.weather)
        e.setViewport(.init(originX:0,originY:0,width:Double(d.palms.width),height:Double(d.palms.height),znear:0,zfar:1))
        e.setScissorRect(.init(x:0,y:0,width:d.palms.width,height:d.palms.height))
        e.setDepthBias(0,slopeScale:0,clamp:0);e.setTriangleFillMode(.fill)
        e.setRenderPipelineState(pipeline);e.setDepthStencilState(depthState);e.setCullMode(.none);e.setFrontFacing(.counterClockwise)
        e.setVertexBuffer(vertices,offset:0,index:0);e.setVertexBuffer(instances,offset:offset,index:1)
        e.setVertexBytes(&u,length:112,index:2);e.setFragmentBytes(&u,length:112,index:2)
        e.drawIndexedPrimitives(type:.triangle,indexCount:180,indexType:.uint16,indexBuffer:indices,indexBufferOffset:0,instanceCount:rows.count)
        guard current()else{throw CityDry134PineMetalError.stale}
        return .init(ids:rows.map(\.id),instanceBytes:Self.instanceStride*rows.count,geometryBytes:3720,drawCalls:1)
    }
}
#endif
