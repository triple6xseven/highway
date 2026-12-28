import Foundation
import Metal
import simd

/// Inactive real offscreen compositor: one exact source terrain adapter and
/// one exact authored Palm adapter. No new GPU mesh/shader, world, app, stage,
/// visibility policy or simulation state. Caller owns the current pass and
/// device. Both stock draws share its single depth32Float attachment.
@MainActor final class NativeCityCompositeMetal {
    enum Order {case terrainThenPalms,palmsThenTerrain} // reverse only for depth acceptance control
    struct Receipt {
        let identity:CityCompositeResourceIdentity
        let terrain:NativeCityStockTerrainMetal.Receipt
        let palms:NativePalmDrawReceipt
        let physicalPalmIDs:[Int]
        var geometryBytes:Int {terrain.meshBytes+palms.geometryBytes}
        var constants:Int {terrain.drawConstantBytes+palms.instanceConstantBytes}
    }
    private let identity:CityCompositeResourceIdentity
    private let terrainOwner:NativeCityStockTerrainMetal
    private let palmOwner:NativePalmMetal
    /// Allocate only from the actual synchronous accepted resource receipt.
    /// Lease changes with same source assets reuse this owner; a new visual
    /// descriptor generation requires a new owner. No current-plan assumption.
    init?(device:MTLDevice,queue:MTLCommandQueue,groundLibrary:MTLLibrary,palmLibrary:MTLLibrary,textures:CityStockTerrainTextures,
          replay:CityVisualReplay,plan:CityVisualReplayPlan,sourceUniform:CityStockTerrainUniforms,width:Int,height:Int)throws {
        let resources=try CityCompositeAdmission.withAccepted(replay:replay,plan:plan,sourceUniform:sourceUniform,width:width,height:height){p,palm,ground in
            guard textures.fields.map({$0.descriptor.id})==CityStockTerrainTextures.ids,
                  textures.fields.map({$0.descriptor.sha256})==p.resource.textures else{throw CityCompositeError.incompatibleResource}
            let t=try NativeCityStockTerrainMetal(device:device,queue:queue,library:groundLibrary,pack:ground,textures:textures)
            let a=try NativePalmMetal(device:device,library:palmLibrary,colorPixelFormat:.bgra8Unorm_srgb,depthPixelFormat:.depth32Float,sampleCount:1,pack:palm)
            return (p.resource,t,a)
        }
        guard let resources else{return nil}
        identity=resources.0;terrainOwner=resources.1;palmOwner=resources.2
    }
    /// Caller supplies one already-open encoder, actual attachment size and
    /// current replay. Never issue any GPU state/draw commands for stale
    /// leases/generations, invalid view or different resource identity.
    func encode(_ encoder:MTLRenderCommandEncoder,replay:CityVisualReplay,plan:CityVisualReplayPlan,
                sourceUniform:CityStockTerrainUniforms,width:Int,height:Int,order:Order = .terrainThenPalms)throws->Receipt? {
        try CityCompositeAdmission.withAccepted(replay:replay,plan:plan,sourceUniform:sourceUniform,width:width,height:height){p,_,_ in
            guard p.resource==identity else{throw CityCompositeError.incompatibleResource}
            let c=p.projection,v=simd_float4x4(columns:(c[0],c[1],c[2],c[3]))
            // Single encoder/viewport/depth attachment; no depth clear or
            // change of render target or pass between these actual draws.
            encoder.setViewport(MTLViewport(originX:0,originY:0,width:Double(width),height:Double(height),znear:0,zfar:1))
            let t:NativeCityStockTerrainMetal.Receipt,a:NativePalmDrawReceipt
            switch order {
            case .terrainThenPalms:
                t=try terrainOwner.draw(encoder,plan:p.terrain)
                a=try palmOwner.draw(encoder,projection:v,parameters:p.palmMaterial,batch:p.palms,mode:.stock)
            case .palmsThenTerrain:
                a=try palmOwner.draw(encoder,projection:v,parameters:p.palmMaterial,batch:p.palms,mode:.stock)
                t=try terrainOwner.draw(encoder,plan:p.terrain)
            }
            guard t.patchIDs==p.terrain.patchIDs,t.indices==p.terrain.indexCount,t.meshBytes==68508,t.drawConstantBytes==p.terrain.drawConstantBytes,
                  a.siteIDs==p.palms.siteIDs,a.instanceConstantBytes==p.palms.instanceConstantBytes,a.geometryBytes==77188,a.drew==(p.palms.count>0) else{throw CityCompositeError.invalidReplay}
            return .init(identity:p.resource,terrain:t,palms:a,physicalPalmIDs:p.physicalPalmIDs)
        }
    }
}
