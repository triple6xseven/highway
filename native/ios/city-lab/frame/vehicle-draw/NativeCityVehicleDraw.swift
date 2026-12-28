import Foundation
import Metal
import simd

/// The standalone City ZXC owner, using the existing authenticated material
/// loader, shader and ABI, exactly one four-buffer allocation. The Canyon
/// live/replay car owner must NOT be instantiated alongside this one for
/// the same vehicle. No new shader, fallback car, material or simulation.
@MainActor final class NativeCityVehicleDraw {
    struct Receipt {
        let resource:CityVehicleDrawResource
        let ownerID:UUID
        let tick:Int
        let reference:CityVehicleDrawReference
        let chaseViewID:UUID?
        let opaqueRanges:[Range<Int>]
        let opticalRange:Range<Int>?
        let actualBufferBytes,uniformBytes,opaqueDraws,opticalDraws:Int
    }
    private weak var binding:CityVehiclePoseBinding?
    private let device:MTLDevice,id=UUID()
    private var encoding=false
    private let gpu:GPU
    private struct GPU {
        let opaquePipeline,opticalPipeline:MTLRenderPipelineState
        let opaqueDepth,opticalDepth:MTLDepthStencilState
        let opaqueVertex,opaqueIndex,opticVertex,opticIndex:MTLBuffer
        let paint,rim:SIMD4<Float>
        var bytes:Int {opaqueVertex.length+opaqueIndex.length+opticVertex.length+opticIndex.length}
    }
    init?(device:MTLDevice,library:MTLLibrary,baseURL:URL,sidecarURL:URL,binding:CityVehiclePoseBinding,frame:CityVehiclePoseFrame)throws {
        // Validate the actual current pose capability before reading a file,
        // constructing a pipeline or allocating even one geometry buffer.
        guard let gpu=try binding.withAccepted(frame,{_ in try Self.load(device:device,library:library,baseURL:baseURL,sidecarURL:sidecarURL)})else{return nil}
        self.gpu=gpu;self.device=device;self.binding=binding
    }
    private static func load(device:MTLDevice,library:MTLLibrary,baseURL:URL,sidecarURL:URL)throws->GPU {
        let r=CityVehicleDrawResource.stock
        guard library.device === device,device.supportsTextureSampleCount(1),r.sourceRevision==ZxcMaterialResource.sourceRevision,r.vehicleID==ZxcMaterialResource.vehicleID,
              r.baseSHA256==ZxcMaterialResource.baseSHA256,r.sidecarSHA256==ZxcMaterialResource.sidecarSHA256,
              r.opaqueVertices==ZxcMaterialResource.opaqueVertexCount,r.opaqueIndices==ZxcMaterialResource.opaqueIndexCount,
              r.opticVertices==ZxcMaterialResource.opticalVertexCount,r.opticIndices==ZxcMaterialResource.opticalIndexCount,
              MemoryLayout<ZxcOpaqueVertex>.stride==48,MemoryLayout<ZxcOpticVertex>.stride==48,MemoryLayout<UInt32>.stride==4,
              MemoryLayout<ZxcMaterialUniforms>.stride==176,r.bufferBytes==1_415_328 else{throw CityVehicleDrawError.invalidResource}
        // Existing sealed exact size/digest/schema/part/finish/optic decoder.
        let mesh=try ZxcMaterialResource.load(baseURL:baseURL,sidecarURL:sidecarURL,revision:r.sourceRevision,vehicleID:r.vehicleID)
        guard mesh.opaqueVertices.count==r.opaqueVertices,mesh.opaqueIndices.count==r.opaqueIndices,
              mesh.opticalVertices.count==r.opticVertices,mesh.opticalIndices.count==r.opticIndices,
              mesh.opticalGroups==ZxcMaterialResource.exactOpticalGroups else{throw CityVehicleDrawError.invalidResource}
        func pipeline(_ vertex:String,_ fragment:String,optic:Bool)throws->MTLRenderPipelineState {
            guard let vs=library.makeFunction(name:vertex),let fs=library.makeFunction(name:fragment)else{throw CityVehicleDrawError.gpu}
            let d=MTLRenderPipelineDescriptor();d.vertexFunction=vs;d.fragmentFunction=fs;d.rasterSampleCount=1
            d.depthAttachmentPixelFormat = .depth32Float;d.colorAttachments[0].pixelFormat = .bgra8Unorm_srgb
            d.colorAttachments[0].isBlendingEnabled=optic
            if optic {
                d.colorAttachments[0].rgbBlendOperation = .add;d.colorAttachments[0].alphaBlendOperation = .add
                d.colorAttachments[0].sourceRGBBlendFactor = .one;d.colorAttachments[0].destinationRGBBlendFactor = .oneMinusSourceAlpha
                d.colorAttachments[0].sourceAlphaBlendFactor = .one;d.colorAttachments[0].destinationAlphaBlendFactor = .oneMinusSourceAlpha
            }
            return try device.makeRenderPipelineState(descriptor:d)
        }
        let opaque=try pipeline("zxcMaterialOpaqueVertex","zxcMaterialOpaqueFragment",optic:false)
        let optical=try pipeline("zxcMaterialOpticalVertex","zxcMaterialOpticalFragment",optic:true)
        let a=MTLDepthStencilDescriptor();a.depthCompareFunction = .less;a.isDepthWriteEnabled=true
        let b=MTLDepthStencilDescriptor();b.depthCompareFunction = .lessEqual;b.isDepthWriteEnabled=false
        guard let opaqueDepth=device.makeDepthStencilState(descriptor:a),let opticalDepth=device.makeDepthStencilState(descriptor:b)else{throw CityVehicleDrawError.gpu}
        func buffer<T>(_ items:[T],_ name:String)throws->MTLBuffer {
            guard let value=items.withUnsafeBufferPointer({p -> MTLBuffer? in
                guard let start=p.baseAddress else{return nil}
                return device.makeBuffer(bytes:start,length:p.count*MemoryLayout<T>.stride,options:.storageModeShared)
            })else{throw CityVehicleDrawError.gpu};value.label=name;return value
        }
        let g=GPU(opaquePipeline:opaque,opticalPipeline:optical,opaqueDepth:opaqueDepth,opticalDepth:opticalDepth,
                  opaqueVertex:try buffer(mesh.opaqueVertices,"City ZXC stock shell and wheels"),opaqueIndex:try buffer(mesh.opaqueIndices,"City ZXC stock opaque prefix"),
                  opticVertex:try buffer(mesh.opticalVertices,"City ZXC real optical panes and covers"),opticIndex:try buffer(mesh.opticalIndices,"City ZXC original optical order"),
                  paint:SIMD4(mesh.paintLinear.x,mesh.paintLinear.y,mesh.paintLinear.z,1),rim:SIMD4(mesh.rimLinear.x,mesh.rimLinear.y,mesh.rimLinear.z,1))
        guard g.bytes==r.bufferBytes else{throw CityVehicleDrawError.invalidResource};return g
    }
    private func validate(command:MTLCommandBuffer,descriptor d:MTLRenderPassDescriptor,view:CityVehicleDrawView)throws {
        guard command.commandQueue.device === device,command.status == .notEnqueued,
              let color=d.colorAttachments[0].texture,let depth=d.depthAttachment.texture,
              color.device === device,depth.device === device,color.textureType == .type2D,depth.textureType == .type2D,
              color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,color.sampleCount==1,depth.sampleCount==1,
              color.width==view.width,color.height==view.height,depth.width==view.width,depth.height==view.height,
              color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget),
              d.colorAttachments[0].loadAction == .clear,d.colorAttachments[0].storeAction == .store,
              d.depthAttachment.loadAction == .clear,d.depthAttachment.clearDepth==1,
              d.depthAttachment.storeAction == .store || d.depthAttachment.storeAction == .dontCare,
              d.colorAttachments[0].level==0,d.colorAttachments[0].slice==0,d.colorAttachments[0].depthPlane==0,
              d.depthAttachment.level==0,d.depthAttachment.slice==0,d.depthAttachment.depthPlane==0,
              d.colorAttachments[0].resolveTexture==nil,d.depthAttachment.resolveTexture==nil,d.stencilAttachment.texture==nil,
              (1...7).allSatisfy({d.colorAttachments[$0].texture==nil}) else{throw CityVehicleDrawError.invalidPass}
    }
    private func draw(_ encoder:MTLRenderCommandEncoder,plan:CityVehicleDrawPlan,optic:Bool)->Receipt {
        let c=plan.view.projection,v=simd_float4x4(columns:(c[0],c[1],c[2],c[3]))
        encoder.setViewport(MTLViewport(originX:0,originY:0,width:Double(plan.view.width),height:Double(plan.view.height),znear:0,zfar:1))
        encoder.setScissorRect(MTLScissorRect(x:0,y:0,width:plan.view.width,height:plan.view.height))
        encoder.setDepthBias(0,slopeScale:0,clamp:0);encoder.setTriangleFillMode(.fill)
        encoder.setRenderPipelineState(gpu.opaquePipeline);encoder.setDepthStencilState(gpu.opaqueDepth)
        encoder.setFrontFacing(.counterClockwise);encoder.setCullMode(.none)
        encoder.setVertexBuffer(gpu.opaqueVertex,offset:0,index:0)
        func command(_ entry:CityVehicleDrawPlan.Entry,index:MTLBuffer) {
            var uniform=ZxcMaterialUniforms(viewProjection:v,model:entry.model.metalMatrix,eyeBrake:plan.eyeBrake,paint:gpu.paint,rim:gpu.rim)
            encoder.setVertexBytes(&uniform,length:MemoryLayout<ZxcMaterialUniforms>.stride,index:1)
            encoder.drawIndexedPrimitives(type:.triangle,indexCount:entry.indices.count,indexType:.uint32,indexBuffer:index,indexBufferOffset:entry.offsetBytes)
        }
        for entry in plan.opaque {command(entry,index:gpu.opaqueIndex)}
        if optic {
            // Original premultiplied panes/covers, one contiguous authored
            // group order, depth-test the SAME opaque scene, never write it.
            encoder.setRenderPipelineState(gpu.opticalPipeline);encoder.setDepthStencilState(gpu.opticalDepth)
            encoder.setFrontFacing(.counterClockwise);encoder.setCullMode(.back)
            encoder.setVertexBuffer(gpu.opticVertex,offset:0,index:0)
            command(plan.optical,index:gpu.opticIndex)
        }
        return .init(resource:plan.resource,ownerID:id,tick:plan.snapshot.ticks,reference:plan.view.reference,chaseViewID:plan.view.chaseViewID,opaqueRanges:plan.opaque.map(\.indices),
                     opticalRange:optic ? plan.optical.indices:nil,actualBufferBytes:gpu.bytes,uniformBytes:(plan.opaque.count+(optic ? 1:0))*176,
                     opaqueDraws:plan.opaque.count,opticalDraws:optic ? 1:0)
    }
    /// A single actual validated sRGB/depth32 attachment pair. The caller
    /// can submit its real opaque city scene in this exact encoder before
    /// the car and its optics. No second pass, clear, target or fake view.
    /// A thrown scene error/stale owner requires discarding the command
    /// buffer; the component never commits/presents or advances simulation.
    func encode(command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,frame:CityVehiclePoseFrame,
                reference:CityVehicleDrawReference,width:Int,height:Int,
                sceneOpaque:((MTLRenderCommandEncoder,CityVehicleDrawView)throws->Void)?=nil)throws->Receipt? {
        try encodePass(command:command,descriptor:descriptor,frame:frame,reference:reference,width:width,height:height,optic:true,sceneOpaque:sceneOpaque)
    }
    private func encodePass(command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,frame:CityVehiclePoseFrame,
                            reference:CityVehicleDrawReference,width:Int,height:Int,optic:Bool,
                            sceneOpaque:((MTLRenderCommandEncoder,CityVehicleDrawView)throws->Void)?)throws->Receipt? {
        guard !encoding else{throw CityVehicleDrawError.nestedPass}
        guard let binding,let plan=try CityVehicleDrawAdmission.withAccepted(binding:binding,frame:frame,reference:reference,width:width,height:height,{$0})else{return nil}
        try validate(command:command,descriptor:descriptor,view:plan.view)
        guard let encoder=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityVehicleDrawError.gpu}
        encoding=true;defer{encoder.endEncoding();encoding=false}
        encoder.setViewport(MTLViewport(originX:0,originY:0,width:Double(width),height:Double(height),znear:0,zfar:1))
        try sceneOpaque?(encoder,plan.view)
        // Recheck the same real pose generation after the scene callback;
        // even a reentrant update cannot submit stale car commands.
        guard let receipt=try binding.withAccepted(frame,{_ in draw(encoder,plan:plan,optic:optic)})else{throw CityVehicleDrawError.staleAfterScene}
        return receipt
    }
    #if HIGHWAY_CITY_CHASE_VIEW
    struct ChaseReceipt {
        let scene:NativeCityCompositeMetal.Receipt
        let vehicle:Receipt
    }
    /// The actual opaque terrain/Palm adapter must accept this exact view
    /// on the already validated pass before drawing the vehicle and optic
    /// groups. A nil/stale/mismatched scene receipt is not a car-only frame.
    func encodeChase(command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,shared:CitySharedChaseViewOwner,view:CitySharedChaseView,
                     width:Int,height:Int,sceneOpaque:(MTLRenderCommandEncoder,CitySharedChaseView)throws->NativeCityCompositeMetal.Receipt?)throws->ChaseReceipt? {
        guard !encoding else{throw CityVehicleDrawError.nestedPass}
        guard let binding,let prepared=try CityVehicleDrawAdmission.withAcceptedChase(binding:binding,shared:shared,view:view,width:width,height:height,{$0})else{return nil}
        try validate(command:command,descriptor:descriptor,view:prepared.view)
        guard let encoder=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityVehicleDrawError.gpu}
        encoding=true;defer{encoder.endEncoding();encoding=false}
        encoder.setViewport(MTLViewport(originX:0,originY:0,width:Double(width),height:Double(height),znear:0,zfar:1))
        guard let scene=try sceneOpaque(encoder,view),scene.matchesChase(view.id,encoder:encoder) else{throw CityVehicleDrawError.staleAfterScene}
        guard let receipt=try CityVehicleDrawAdmission.withAcceptedChase(binding:binding,shared:shared,view:view,width:width,height:height,{plan in
            draw(encoder,plan:plan,optic:true)
        }),receipt.chaseViewID==scene.chaseViewID else{throw CityVehicleDrawError.staleAfterScene}
        return .init(scene:scene,vehicle:receipt)
    }
    #endif
    #if HIGHWAY_CITY_VEHICLE_DRAW_METAL_TEST
    /// Same actual authenticated buffers/pipeline; test-only negative
    /// control for optical visibility and depth preservation. Never an app
    /// flag or fallback material path.
    func opaqueControl(command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,frame:CityVehiclePoseFrame,
                       reference:CityVehicleDrawReference,width:Int,height:Int)throws->Receipt? {
        try encodePass(command:command,descriptor:descriptor,frame:frame,reference:reference,width:width,height:height,optic:false,sceneOpaque:nil)
    }
    #endif
}
