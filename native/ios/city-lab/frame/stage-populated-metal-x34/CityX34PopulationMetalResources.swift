#if canImport(Metal) && HIGHWAY_X34_SHARED_FACADE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE
import Foundation
import Metal

/// Existing app resource loader will pass the four authenticated immutable
/// population packages. Physical session/registry are NOT asset properties.
struct CityX34PopulationAssets {
    let buildings:CityBuildingsVisualPack
    let skyline:CitySkylineVisualResources
    let palmPlacements:Data
    let parkedMeshes:Data
    let palmPack:NativePalmPack
}
struct CityX34PopulationLibraries {
    let buildings,skyline,palm,parked:MTLLibrary
}

/// One companion to actual X33 resource owner. Construct exactly once from
/// the real private Stage session/registry and existing GPU owner textures.
/// No owner creates a second stage, clock, command queue or drawable.
@MainActor final class CityX34PopulationMetalResources {
    enum Failure:Error {case stale,invalidTarget}
    private let buildingsPack:CityBuildingsVisualPack
    private let buildings:CityBuildingsVisualMetal,palms:CityAdvancedPalmMetal,skyline:CitySkylineMetal,parked:CityParkedTrafficMetal
    private let parkedAuthority:CityParkedTrafficAuthority
    private let parkedOrder:CityParkedTrafficOrderOwner
    private let materialOwner:CityAdvancedClearMaterialOwner
    private var parkedRun:CityParkedTrafficAuthority.Run?
    private var sourceEpoch:UUID?
    struct Prepared {
        fileprivate let stamp:CityStageComposedStamp
        fileprivate let buildings:CityBuildingsDrawPlan
        fileprivate let palms:CityAdvancedPalmMetal.Prepared
        fileprivate let skyline:CitySkylineMetal.Prepared
        fileprivate let parked:CityParkedTrafficMetal.Validated
        fileprivate let command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,color,depth:MTLTexture
    }
    init(device:MTLDevice,assets:CityX34PopulationAssets,libraries:CityX34PopulationLibraries,
         session:CityVehicleSession,registry:CityTrafficRegistry,physicalArchive:CityTileArchive,
         terrainTextures:CityTerrainContextMetal.MaterialTextures,adverts:CityStreetAdvertMetal,
         upload:MTLCommandBuffer,materialOwner:CityAdvancedClearMaterialOwner,first:CityAdvancedClearMaterialFrame)throws {
        self.materialOwner=materialOwner;buildingsPack=assets.buildings
        buildings=try CityBuildingsVisualMetal(device:device,library:libraries.buildings,pack:assets.buildings,
            terrainTextures:terrainTextures,adverts:adverts,upload:upload)
        let catalogue=try CityAdvancedPalmCatalogue.load(data:assets.palmPlacements,archive:physicalArchive)
        palms=try CityAdvancedPalmMetal(device:device,library:libraries.palm,pack:assets.palmPack,catalogue:catalogue)
        skyline=try CitySkylineMetal(device:device,library:libraries.skyline,resource:assets.skyline)
        let archive=try CityParkedTrafficArchive(data:assets.parkedMeshes,registry:registry)
        let authority=try CityParkedTrafficAuthority(session:session,registry:registry,archive:archive)
        let run=try authority.begin(),input=first.camera.terrainInput
        let query=CityTrafficVisualQuery(reach:input.reach,eco:true,quiet:true,planes:input.planes.map{.init(x:$0[0],y:$0[1],z:$0[2],c:$0[3])})
        let frame=try authority.capture(query,run:run)
        guard let order=try CityParkedTrafficOrderOwner.prime(authority:authority,run:run,frame:frame,materialOwner:materialOwner,first:first)
            else{throw Failure.stale}
        parkedAuthority=authority;parkedOrder=order;parkedRun=run
        parked=try CityParkedTrafficMetal(device:device,library:libraries.parked,archive:archive)
    }

    /// The caller holds the one typed accepted current() scope. Actual
    /// immutable candidate supplies every camera, material and target value.
    func prepare(accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool,
                 command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,color:MTLTexture,depth:MTLTexture)throws->Prepared {
        guard current(),command.status == .notEnqueued,
              descriptor.colorAttachments[0].texture===color,descriptor.depthAttachment.texture===depth else{throw Failure.stale}
        let input=accepted.frame.terrain.input,stamp=accepted.stamp
        let buildingsPlan=try CityBuildingsDrawPlan(pack:buildingsPack,input:input,glClipColumns:accepted.glClipColumns,material:accepted.material)
        let palmPlan=try palms.prepare(accepted:accepted,current:current,color:color,depth:depth)
        let skylinePlan=try skyline.prepare(accepted:accepted,current:current,color:color,depth:depth)
        if let sourceEpoch,sourceEpoch != stamp.epoch {
            parkedAuthority.invalidate();parkedRun=nil
        }
        sourceEpoch=stamp.epoch
        if parkedRun==nil{parkedRun=try parkedAuthority.begin()}
        guard let run=parkedRun,current()else{throw Failure.stale}
        let query=CityTrafficVisualQuery(reach:input.reach,eco:accepted.frame.eco,quiet:accepted.frame.quiet,
             planes:input.planes.map{.init(x:$0[0],y:$0[1],z:$0[2],c:$0[3])})
        let movingParked=try parkedAuthority.capture(query,run:run)
        guard movingParked.stamp.physicalOwner==stamp.physicalOwner,movingParked.stamp.tick==stamp.snapshot.ticks,
              movingParked.stamp.warp==stamp.snapshot.recoveryWarp,
              movingParked.stamp.x==stamp.snapshot.pose.body.x,movingParked.stamp.z==stamp.snapshot.pose.body.z,current()else{throw Failure.stale}
        let plan=try parked.prepare(authority:parkedAuthority,run:run,query:query,frame:movingParked,orderOwner:parkedOrder,
             materialOwner:materialOwner,materialFrame:accepted.materialFrameForPlayer)
        let parkedPlan=try parked.validate(command:command,descriptor:descriptor,plan:plan)
        return .init(stamp:stamp,buildings:buildingsPlan,palms:palmPlan,skyline:skylinePlan,parked:parkedPlan,
                     command:command,descriptor:descriptor,color:color,depth:depth)
    }
    func validate(_ plan:Prepared,accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool,
                  command:MTLCommandBuffer,descriptor:MTLRenderPassDescriptor,color:MTLTexture,depth:MTLTexture)throws {
        guard current(),plan.stamp==accepted.stamp,plan.command===command,plan.descriptor===descriptor,
              plan.color===color,plan.depth===depth,command.status == .notEnqueued,
              descriptor.colorAttachments[0].texture===color,descriptor.depthAttachment.texture===depth else{throw Failure.invalidTarget}
        try buildings.validate(color:color,depth:depth,plan:plan.buildings)
        try palms.validate(plan.palms,accepted:accepted,color:color,depth:depth,current:current)
        try skyline.validate(plan.skyline,accepted:accepted,color:color,depth:depth,current:current)
        guard current()else{throw Failure.stale}
    }
    func encode(_ layer:CityX34OpaqueLayer,_ encoder:MTLRenderCommandEncoder,plan:Prepared,
                accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool)throws->Int {
        guard current(),plan.stamp==accepted.stamp,plan.command.status == .notEnqueued,
              plan.descriptor.colorAttachments[0].texture===plan.color,plan.descriptor.depthAttachment.texture===plan.depth else{throw Failure.stale}
        switch layer {
        case .parked:
            return try parked.encode(encoder,validated:plan.parked,current:current).drawCalls
        case .buildingsNear,.buildingsFade:
            var count=0
            for row in plan.buildings.ordered where row.inner == (layer == .buildingsNear) {
                guard current()else{throw Failure.stale}
                count+=try buildings.encode(encoder,plan:plan.buildings,row:row)
            }
            return count
        case .palms:
            return try palms.encode(plan.palms,accepted:accepted,encoder:encoder,color:plan.color,depth:plan.depth,current:current).drew ? 1:0
        case .skyline:
            return try skyline.encode(plan.skyline,accepted:accepted,encoder:encoder,color:plan.color,depth:plan.depth,current:current)
        default:
            throw Failure.invalidTarget
        }
    }
}
#endif
