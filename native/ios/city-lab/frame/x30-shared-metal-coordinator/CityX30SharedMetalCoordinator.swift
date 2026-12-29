import Foundation
import Metal

/// Isolated offscreen composition of the *qualified scope*: full terrain
/// context, source moving vehicles, original four-tile opaque street props
/// and glow. No full City parity, sky, player, parked traffic, fragments,
/// live CityPracticeStage or drawable/presentation authority is implied.
@MainActor final class CityX30SharedMetalCoordinator<Look> {
    typealias Source = CityLogicalFrameAdmission<Look>
    /// Private, single-use encoded buffer; an uncommitted command can never
    /// be extracted or presented. It is returned only after all layers pass.
    final class Encoded {
        fileprivate let owner:UUID, frame:Source.Frame, command:MTLCommandBuffer, color:MTLTexture, depth:MTLTexture
        let counts:CityX30SharedPassCounts
        fileprivate init(owner:UUID, frame:Source.Frame, command:MTLCommandBuffer, color:MTLTexture, depth:MTLTexture, counts:CityX30SharedPassCounts) {
            self.owner=owner;self.frame=frame;self.command=command;self.color=color;self.depth=depth;self.counts=counts
        }
    }
    struct Readback {
        let width,height:Int, bgra:Data, counts:CityX30SharedPassCounts
    }
    let source:Source
    private let owner=UUID(),queue:MTLCommandQueue,resources:CityComposedVisualResources
    private let terrain:CityTerrainContextMetal,traffic:CityTrafficComposedMetal,street:CityStreetDrawMetal
    private var pending:Encoded?
    init(queue:MTLCommandQueue,terrainLibrary:MTLLibrary,trafficLibrary:MTLLibrary,streetLibrary:MTLLibrary,
         resources:CityComposedVisualResources,legacy:CityPracticeResourceBundle,advanced:CityPracticeAdvancedResourcesV1,
         start:CitySessionStart = .orbital,capture:@escaping ()->Look?,accepts:@escaping (Look)->Bool)throws {
        guard terrainLibrary.device === queue.device,trafficLibrary.device === queue.device,streetLibrary.device === queue.device else{throw CityX30SharedPassFailure.invalidTarget}
        self.queue=queue;self.resources=resources
        let terrain=try CityTerrainContextMetal(queue:queue,library:terrainLibrary,mesh:resources.terrain)
        self.terrain=terrain
        self.traffic=try CityTrafficComposedMetal(device:queue.device,library:trafficLibrary,archive:resources.traffic)
        self.street=try CityStreetDrawMetal(device:queue.device,library:streetLibrary,mesh:resources.street,atlas:resources.adverts)
        // Logical source creates its own single actual isolated physical session.
        // It shares this renderer's exact terrain cache; no independent pose.
        self.source=try Source(legacy:legacy,advanced:advanced,resource:resources.terrain,cache:terrain.selectionCache,start:start,capture:capture,accepts:accepts)
    }
    private func descriptor(_ color:MTLTexture,_ depth:MTLTexture,_ input:CityTerrainVisualInput)throws->MTLRenderPassDescriptor {
        guard color.device===queue.device,depth.device===queue.device,color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,
              color.textureType == .type2D,depth.textureType == .type2D,color.sampleCount==1,depth.sampleCount==1,
              color.storageMode == .private,depth.storageMode == .private,
              color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget),
              color.width==input.width,color.height==input.height,depth.width==input.width,depth.height==input.height,
              (1...4096).contains(input.width),(1...4096).contains(input.height),color.mipmapLevelCount==1,depth.mipmapLevelCount==1 else{throw CityX30SharedPassFailure.invalidTarget}
        let pass=MTLRenderPassDescriptor()
        let c=pass.colorAttachments[0]!,d=pass.depthAttachment!
        c.texture=color;c.loadAction = .clear;c.storeAction = .store;c.clearColor=MTLClearColorMake(0,0,0,0)
        d.texture=depth;d.loadAction = .clear;d.storeAction = .store;d.clearDepth=1
        return pass
    }
    /// No clear or encoder creation until all component plans and shared
    /// target checks succeed; one private command buffer for all four layers.
    /// Every failed or stale encode discards the whole uncommitted buffer.
    func encode(frame:Source.Frame,glClipColumns:[SIMD4<Double>],glViewColumns:[SIMD4<Double>],glProjectionColumns:[SIMD4<Double>],
                material:CityStockTerrainUniforms,color:MTLTexture,depth:MTLTexture)throws->Encoded {
        guard pending==nil else{throw CityX30SharedPassFailure.alreadyEncoded}
        guard source.current(frame) else{throw CityX30SharedPassFailure.stale}
        let input=frame.terrain.input,pass=try descriptor(color,depth,input)
        let terrainPlan=try terrain.prepareComposed(color:color,depth:depth,receipt:frame.terrain,glClipColumns:glClipColumns,material:material)
        guard let trafficPlan=try source.withAcceptedTraffic(frame,{ authority,run,trafficFrame in
            try traffic.prepare(authority:authority,run:run,query:trafficFrame.query,frame:trafficFrame,glClipColumns:glClipColumns,material:material,width:input.width,height:input.height)
        }) else{throw CityX30SharedPassFailure.stale}
        let streetUniforms=try CityStreetDrawUniforms(glClipColumns:glClipColumns,glViewColumns:glViewColumns,glProjectionColumns:glProjectionColumns,material:material,width:input.width,height:input.height,eye:.init(x:input.eye[0],y:input.eye[1],z:input.eye[2]),eco:frame.eco,sourceReach:input.reach)
        guard let streetPlan=try source.withAcceptedStreet(frame,{ props in
            try CityStreetDrawPlan(mesh:resources.street,catalogue:resources.streetCatalogue,states:props.states,uniforms:streetUniforms)
        }) else{throw CityX30SharedPassFailure.stale}
        guard let command=queue.makeCommandBuffer(),command.status == .notEnqueued else{throw CityX30SharedPassFailure.allocation}
        let counts=try CityX30SharedPassTransaction.encode(current:{self.source.current(frame)},preflight:{
            try self.terrain.validateComposed(terrainPlan,color:color,depth:depth)
            try self.traffic.validate(command:command,descriptor:pass,plan:trafficPlan)
            try self.street.validate(color:color,depth:depth,plan:streetPlan)
        },open:{
            guard let e=command.makeRenderCommandEncoder(descriptor:pass)else{throw CityX30SharedPassFailure.allocation}
            e.setViewport(MTLViewport(originX:0,originY:0,width:Double(input.width),height:Double(input.height),znear:0,zfar:1))
            e.setScissorRect(MTLScissorRect(x:0,y:0,width:input.width,height:input.height));return e
        },close:{$0.endEncoding()},terrain:{e in
            try self.terrain.encodeComposed(terrainPlan,encoder:e,color:color,depth:depth)
        },movingTraffic:{e in
            try self.traffic.encode(e,descriptor:pass,plan:trafficPlan).drawCalls
        },streetOpaque:{e in
            try self.street.encodeOpaque(e,plan:streetPlan)
        },streetGlow:{e in
            try self.street.encodeGlow(e,plan:streetPlan)
        })
        guard source.current(frame),command.status == .notEnqueued else{throw CityX30SharedPassFailure.stale}
        let result=Encoded(owner:owner,frame:frame,command:command,color:color,depth:depth,counts:counts)
        pending=result;return result
    }
    func discard(_ item:Encoded)throws {
        guard item.owner==owner,pending === item,item.command.status == .notEnqueued else{throw CityX30SharedPassFailure.stale}
        pending=nil
    }
    /// The ONLY submission path is an explicit offscreen qualification readback.
    /// No drawable, present, frame-ready or GPU completion as display receipt.
    /// Synchronously drains solely to measure real test pixels; not a live path.
    func readback(_ item:Encoded)throws->Readback {
        guard item.owner==owner,pending === item,item.command.status == .notEnqueued else{throw CityX30SharedPassFailure.stale}
        defer {pending=nil}
        guard source.current(item.frame) else{throw CityX30SharedPassFailure.stale}
        let w=item.color.width,h=item.color.height,row=(w*4+255)&(~255)
        guard let buffer=queue.device.makeBuffer(length:row*h,options:.storageModeShared),let blit=item.command.makeBlitCommandEncoder()else{throw CityX30SharedPassFailure.allocation}
        blit.copy(from:item.color,sourceSlice:0,sourceLevel:0,sourceOrigin:MTLOrigin(x:0,y:0,z:0),sourceSize:MTLSize(width:w,height:h,depth:1),
                  to:buffer,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*h)
        blit.endEncoding()
        guard source.current(item.frame),item.command.status == .notEnqueued else{throw CityX30SharedPassFailure.stale}
        item.command.commit();item.command.waitUntilCompleted()
        guard item.command.status == .completed else{throw item.command.error ?? CityX30SharedPassFailure.allocation}
        guard source.current(item.frame) else{throw CityX30SharedPassFailure.stale}
        var pixels=Data(count:w*h*4)
        pixels.withUnsafeMutableBytes { raw in
            for y in 0..<h {raw.baseAddress!.advanced(by:y*w*4).copyMemory(from:buffer.contents().advanced(by:y*row),byteCount:w*4)}
        }
        return .init(width:w,height:h,bgra:pixels,counts:item.counts)
    }
}
