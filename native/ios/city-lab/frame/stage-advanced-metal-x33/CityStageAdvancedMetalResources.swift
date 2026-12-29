#if canImport(Metal) && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE
import Foundation
import Metal

/// Prospective X33 Stage-owned immutable GPU resource set. Never construct
/// this beside the X32 qualification owner or a duplicate stock player. One renderer cache,
/// one resource admission, no physical session or camera creation. The
/// production Stage must retain this exact instance through its matching
/// real driver terminal; a frame cut only revokes the source authority.
/// No project or app currently includes this file.
@MainActor final class CityStageAdvancedMetalResources {
    enum Failure:Error {case incompatibleTarget,stale,allocation,nested}
    private let queue:MTLCommandQueue
    private let resources:CityComposedVisualResources
    private let terrain:CityTerrainContextMetal
    private let traffic:CityTrafficComposedMetal
    private let street:CityStreetDrawMetal
    private let player:NativeCityVehicleDraw
    private let sky:CityAdvancedSkyMetal
    private let order:CityX33TransparentOrderOwner
    private var encoding=false

    var selectionCache:CityTerrainVisualSelectionCache {terrain.selectionCache}
    func isOwned(by q:MTLCommandQueue)->Bool {queue === q}

    init(queue:MTLCommandQueue,terrainLibrary:MTLLibrary,trafficLibrary:MTLLibrary,streetLibrary:MTLLibrary,
         resources:CityComposedVisualResources,player:NativeCityVehicleDraw,sky:CityAdvancedSkyMetal,order:CityX33TransparentOrderOwner)throws {
        let d=queue.device
        guard terrainLibrary.device === d,trafficLibrary.device === d,streetLibrary.device === d,player.isOwned(by:d),sky.isOwned(by:d) else{throw Failure.incompatibleTarget}
        self.queue=queue;self.resources=resources
        self.player=player;self.sky=sky;self.order=order
        terrain=try CityTerrainContextMetal(queue:queue,library:terrainLibrary,mesh:resources.terrain)
        traffic=try CityTrafficComposedMetal(device:d,library:trafficLibrary,archive:resources.traffic)
        street=try CityStreetDrawMetal(device:d,library:streetLibrary,mesh:resources.street,atlas:resources.adverts)
    }

    /// The caller's exact uncommitted command and exact color/depth textures
    /// must match the one queue and format; no shared-memory test target,
    /// multisample texture, mip/array slice or alternate drawable is accepted.
    private func descriptor(command:MTLCommandBuffer,color:MTLTexture,depth:MTLTexture,input:CityTerrainVisualInput)throws->MTLRenderPassDescriptor {
        guard command.commandQueue === queue,command.status == .notEnqueued,
              color.device === queue.device,depth.device === queue.device,
              color.pixelFormat == .bgra8Unorm_srgb,depth.pixelFormat == .depth32Float,
              color.textureType == .type2D,depth.textureType == .type2D,color.sampleCount==1,depth.sampleCount==1,
              color.storageMode == .private,depth.storageMode == .private,
              color.usage.contains(.renderTarget),depth.usage.contains(.renderTarget),
              color.width==input.width,color.height==input.height,depth.width==input.width,depth.height==input.height,
              (1...4096).contains(input.width),(1...4096).contains(input.height),color.mipmapLevelCount==1,depth.mipmapLevelCount==1 else{throw Failure.incompatibleTarget}
        let pass=MTLRenderPassDescriptor()
        let c=pass.colorAttachments[0]!,d=pass.depthAttachment!
        c.texture=color;c.loadAction = .clear;c.storeAction = .store;c.clearColor=MTLClearColorMake(0,0,0,0)
        d.texture=depth;d.loadAction = .clear;d.storeAction = .store;d.clearDepth=1
        return pass
    }

    /// Source-only composable qualification; no production Stage can call
    /// this until the separately reviewed typed admission and real phone
    /// proof permit that activation. Candidate ties all view/material data
    /// to the same genuine source. The outer Stage acceptance stays held
    /// across all component preparations, preflight and encoding.
    /// A nil or thrown result means DISCARD the entire uncommitted command.
    /// Nothing here commits, presents, waits, or mints any driver receipt.
    func encodeQualification(admission:CityAdvancedViewAdmission,candidate:CityAdvancedViewAdmission.Candidate,
                             command:MTLCommandBuffer,color:MTLTexture,depth:MTLTexture)throws->CityX33SharedPassCounts? {
        guard !encoding else{throw Failure.nested}
        encoding=true;defer{encoding=false}
        return try admission.withAccepted(candidate){binding,accepted,current in
            let frame=accepted.frame,input=frame.terrain.input
            guard current(),self.selectionCache.isCurrentSelection(frame.terrain) else{throw Failure.stale}
            let pass=try self.descriptor(command:command,color:color,depth:depth,input:input)
            let clip=accepted.glClipColumns,material=accepted.material
            let terrainPlan=try self.terrain.prepareComposed(color:color,depth:depth,receipt:frame.terrain,glClipColumns:clip,material:material)
            guard let trafficPlan=try binding.withAcceptedTraffic(frame,{ authority,run,moving in
                try self.traffic.prepare(authority:authority,run:run,query:moving.query,frame:moving,glClipColumns:clip,material:material,width:input.width,height:input.height)
            }),current() else{throw Failure.stale}
            let streetUniforms=try CityStreetDrawUniforms(glClipColumns:clip,glViewColumns:accepted.glViewColumns,
                glProjectionColumns:accepted.glProjectionColumns,material:material,width:input.width,height:input.height,
                eye:.init(x:input.eye[0],y:input.eye[1],z:input.eye[2]),eco:frame.eco,sourceReach:input.reach)
            guard let streetPlan=try binding.withAcceptedStreet(frame,{ props in
                try CityStreetDrawPlan(mesh:self.resources.street,catalogue:self.resources.streetCatalogue,states:props.states,uniforms:streetUniforms)
            }),current() else{throw Failure.stale}
            guard let playerPlan=try self.player.prepareAdvanced(accepted:accepted,current:current,command:command,descriptor:pass),current() else{throw Failure.stale}
            let skyPlan=try self.sky.prepare(accepted:accepted,current:current,color:color,depth:depth)
            let transparentOrder=try self.order.prepare(accepted:accepted,current:current)
            guard current() else{throw Failure.stale}
            let counts=try CityX33SharedPassTransaction.encode(current:{current()},preflight:{
                try self.terrain.validateComposed(terrainPlan,color:color,depth:depth)
                try self.traffic.validate(command:command,descriptor:pass,plan:trafficPlan)
                try self.street.validate(color:color,depth:depth,plan:streetPlan)
                try self.player.validateAdvanced(playerPlan,current:current,command:command,descriptor:pass)
                try self.sky.validate(skyPlan,accepted:accepted,color:color,depth:depth,current:current)
            },transparentOrder:transparentOrder,open:{
                guard let e=command.makeRenderCommandEncoder(descriptor:pass)else{throw Failure.allocation}
                e.setViewport(MTLViewport(originX:0,originY:0,width:Double(input.width),height:Double(input.height),znear:0,zfar:1))
                e.setScissorRect(MTLScissorRect(x:0,y:0,width:input.width,height:input.height));return e
            },close:{$0.endEncoding()},terrain:{e in
                try self.terrain.encodeComposed(terrainPlan,encoder:e,color:color,depth:depth)
            },movingTraffic:{e in
                try self.traffic.encode(e,descriptor:pass,plan:trafficPlan).drawCalls
            },streetOpaque:{e in
                try self.street.encodeOpaque(e,plan:streetPlan)
            },playerOpaque:{e in
                try self.player.encodeAdvancedOpaque(e,prepared:playerPlan,current:current)
            },sky:{e in
                try self.sky.encode(skyPlan,accepted:accepted,encoder:e,color:color,depth:depth,current:current)
            },streetGlow:{e in
                try self.street.encodeGlow(e,plan:streetPlan)
            },playerOptics:{e in
                try self.player.encodeAdvancedOptics(e,prepared:playerPlan,current:current)
            })
            guard current(),command.status == .notEnqueued else{throw Failure.stale}
            return counts
        }
    }

}
#endif
