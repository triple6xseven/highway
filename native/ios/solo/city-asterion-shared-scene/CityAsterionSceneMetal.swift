#if canImport(Metal) && HIGHWAY_X34_SHARED_FACADE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
import Foundation
import Metal

/// Partial composition of the expanded world in the original shared encoder
/// order. Uses the identical native terrain, facade, street, traffic, skyline
/// owners; one resource set and no new shader or original-art substitution.
/// Player/sky/palm/parked/landmarks and physical dynamic facade events remain
/// explicit blockers. No CAMetalDrawable, submit/present or production grant.
@MainActor final class CityAsterionSceneMetal {
    struct Counts {
        let terrain,facade,street,traffic,skyline,streetGlow,omittedDynamicIndices:Int
    }
    private let queue:MTLCommandQueue
    private let terrain:CityTerrainContextMetal
    private let facade:CityBuildingsVisualMetal
    private let traffic:CityTrafficComposedMetal
    private let street:CityStreetDrawMetal
    private let selector:CityX44StreetSelector
    private let skyline:CitySkylineMetal
    init(queue:MTLCommandQueue,upload:MTLCommandBuffer,resources:CityComposedVisualResources,
         facades:CityHeliosFacadeSupplement,placements:CityX44StreetPlacements,distant:CitySkylineVisualResources,
         terrainLibrary:MTLLibrary,facadeLibrary:MTLLibrary,trafficLibrary:MTLLibrary,streetLibrary:MTLLibrary,skylineLibrary:MTLLibrary)throws {
        let d=queue.device
        guard upload.commandQueue===queue,upload.status == .notEnqueued else{throw CityHeliosRenderFailureX43.scope}
        self.queue=queue
        terrain=try CityTerrainContextMetal(queue:queue,library:terrainLibrary,mesh:resources.terrain,uploadCommand:upload)
        street=try CityStreetDrawMetal(device:d,library:streetLibrary,mesh:resources.street,atlas:resources.adverts)
        facade=try CityBuildingsVisualMetal(device:d,library:facadeLibrary,expansion:facades,
            terrainTextures:terrain.materialTextures(),adverts:street.sharedAdvertMetal,upload:upload)
        traffic=try CityTrafficComposedMetal(device:d,library:trafficLibrary,archive:resources.traffic)
        selector=try CityX44StreetSelector(pack:placements,mesh:resources.street)
        skyline=try CitySkylineMetal(device:d,library:skylineLibrary,resource:distant)
    }
    /// Caller holds real one-shot Stage scope. The same command, exact
    /// attachments and current source are required before every layer.
    /// On any throw the caller must discard the uncommitted command.
    func encode(_ p:CityAsterionScenePacket,authority:CityTrafficFullContextAuthority,run:CityTrafficFullContextAuthority.Run,
         command:MTLCommandBuffer,color:MTLTexture,depth:MTLTexture,current:@MainActor ()->Bool)throws->Counts {
        let i=p.input
        guard current(),command.commandQueue===queue,command.status == .notEnqueued,
              color !== depth,color.device===queue.device,depth.device===queue.device,
              color.storageMode == .private,depth.storageMode == .private,
              color.sampleCount==1,depth.sampleCount==1,color.mipmapLevelCount==1,depth.mipmapLevelCount==1,
              color.textureType == .type2D,depth.textureType == .type2D,
              color.width==i.width,color.height==i.height,depth.width==i.width,depth.height==i.height,
              let pop=p.source.population else{throw CityHeliosRenderFailureX43.stale}
        let descriptor=MTLRenderPassDescriptor()
        let c=descriptor.colorAttachments[0]!,z=descriptor.depthAttachment!
        c.texture=color;c.loadAction = .clear;c.storeAction = .store;c.clearColor=MTLClearColorMake(0,0,0,0)
        z.texture=depth;z.loadAction = .clear;z.storeAction = .store;z.clearDepth=1
        let rows=try selector.selectReduced(eye:p.source.camera.view.eye,planes:i.planes,snapshot:p.source.sourceReadout.snapshot,reach:i.reach)
        let streetPlan=try street.prepareFull(rows,uniforms:p.street)
        let trafficPlan=try traffic.prepare(authority:authority,run:run,query:pop.traffic.query,frame:pop.traffic,
            glClipColumns:p.source.camera.view.glClip,material:p.material,width:i.width,height:i.height)
        try terrain.validateAsterion(p,color:color,depth:depth,current:{current()})
        try facade.validateAsterion(p,color:color,depth:depth,current:{current()})
        try street.validate(color:color,depth:depth,full:streetPlan)
        try traffic.validate(command:command,descriptor:descriptor,plan:trafficPlan)
        try skyline.validateAsterion(p,color:color,depth:depth,current:{current()})
        guard current(),let e=command.makeRenderCommandEncoder(descriptor:descriptor)else{throw CityHeliosRenderFailureX43.encoderUnavailable}
        defer{e.endEncoding()}
        e.setViewport(.init(originX:0,originY:0,width:Double(i.width),height:Double(i.height),znear:0,zfar:1))
        e.setScissorRect(.init(x:0,y:0,width:i.width,height:i.height))
        let near=try facade.encodeAsterion(e,packet:p,inner:true,current:{current()})
        guard current() else{throw CityHeliosRenderFailureX43.stale}
        let st=try street.encodeOpaque(e,full:streetPlan)
        guard current() else{throw CityHeliosRenderFailureX43.stale}
        let tr=try traffic.encode(e,descriptor:descriptor,plan:trafficPlan)
        let inner=try terrain.encodeAsterion(p,outer:false,encoder:e,color:color,depth:depth,current:{current()})
        let far=try facade.encodeAsterion(e,packet:p,inner:false,current:{current()})
        let outer=try terrain.encodeAsterion(p,outer:true,encoder:e,color:color,depth:depth,current:{current()})
        let horizon=try skyline.encodeAsterion(p,encoder:e,color:color,depth:depth,current:{current()})
        guard current() else{throw CityHeliosRenderFailureX43.stale}
        let glow=try street.encodeGlow(e,full:streetPlan)
        guard current(),near+far==p.expectedFacadeDraws,inner+outer==p.terrain.batches.count,
              tr.sedanIDs==pop.traffic.sedanIDs,tr.truckIDs==pop.traffic.truckIDs,
              st==streetPlan.opaqueDraws,glow==streetPlan.pointDraws else{throw CityHeliosRenderFailureX43.stale}
        return .init(terrain:inner+outer,facade:near+far,street:st,traffic:tr.drawCalls,skyline:horizon,streetGlow:glow,omittedDynamicIndices:p.omittedDynamicIndices)
    }
}
#endif
