#if HIGHWAY_X44_STREET_STAGE_HOST_ONLY
import Foundation

/// Exactly the existing immutable source mesh, source GLSL and advert
/// texture, loaded through their own legacy catalogue validation. The new
/// visual-only placement pack cannot change their material/geometry identity.
final class CityX44StreetResources{
    let placements:CityX44StreetPlacements,mesh:CityStreetMeshPack,atlas:CityStreetAdvertAtlas
    init(placements:CityX44StreetPlacements,mesh:CityStreetMeshPack,atlas:CityStreetAdvertAtlas){
        self.placements=placements;self.mesh=mesh;self.atlas=atlas
    }
    static func load(root:URL,composed:URL,legacyWest:URL)throws->CityX44StreetResources{
        let archive=try CityTileArchive(data:Data(contentsOf:legacyWest),scope:.qualifiedWest)
        let catalogue=try CityStreetVisualCatalogue(archive:archive),meshes=composed.appendingPathComponent("StreetMeshes")
        let m=try CityStreetMeshPack.load(manifestURL:meshes.appendingPathComponent("street-mesh-catalog.v1.json"),geometryURL:meshes.appendingPathComponent("StreetMeshes.native.bin"),materialURL:meshes.appendingPathComponent("StreetMaterial.source.bin"),catalogue:catalogue)
        let a=composed.appendingPathComponent("StreetAdvertAtlas")
        let atlas=try CityStreetAdvertAtlas(descriptor:Data(contentsOf:a.appendingPathComponent("street-atlas.v1.json")),payload:Data(contentsOf:a.appendingPathComponent("StreetAdverts.rgba8")))
        return .init(placements:try CityX44StreetPlacements.load(root:root),mesh:m,atlas:atlas)
    }
}

/// Actual source camera and actual X41 material rows, not a bypass of the
/// old expanded material gate. X44 qualifies only the existing X30 street
/// shader ABI at the same reduced/dry/moving trace.
struct X44StreetUniforms{
    let words:[SIMD4<Float>],width,height:Int
    init(frame f:CityAdvancedChaseFrame,material m:[SIMD4<Float>])throws{
        let matrices=f.view.glClip+f.view.view+f.view.glProjection
        guard matrices.count==12,m.count==16,f.width==896,f.height==414,
              f.terrainInput.reach==305.76,m[13].x==Float(305.76),
              m[10].z==0,m[12].w==0,m[12].z>=0,m[12].z<=CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged,
              m[0]==SIMD4(Float(f.view.eye.x),Float(f.view.eye.y),Float(f.view.eye.z),0),
              (0..<12).allSatisfy({i in (0..<4).allSatisfy({matrices[i][$0].isFinite})}),
              m.allSatisfy({q in (0..<4).allSatisfy({q[$0].isFinite})}) else{throw X44StreetError.unsupportedMaterial}
        var w=[SIMD4<Float>]();w.reserveCapacity(17)
        for q in matrices{w.append(SIMD4<Float>(Float(q.x),Float(q.y),Float(q.z),Float(q.w)))}
        w.append(m[0]);w.append(m[2]);w.append(m[3])
        w.append(SIMD4(m[12].x,m[13].x,Float(f.width),Float(f.height)))
        w.append(SIMD4(m[10].z,m[12].w,0,0))
        words=w;width=f.width;height=f.height
    }
}
@MainActor final class CityX44StreetStageOwner{
    struct Receipt{
        fileprivate let owner:UUID,identity:UUID,source:CityHeliosProductVisualAdmission.Receipt,glow:CityHeliosGlowStageOwner.Receipt
        let plan:X44StreetPlan,uniforms:X44StreetUniforms,frameID:UUID,presentationIndex:UInt64,order:[X43GlowLayer]
        let resources:CityX44StreetResources
        func sameReceipt(_ other:Self)->Bool{owner==other.owner&&identity==other.identity}
    }
    private weak var visual:CityHeliosProductVisualAdmission?,glowOwner:CityHeliosGlowStageOwner?
    private let resources:CityX44StreetResources,selector:CityX44StreetSelector,id=UUID()
    private var next:UInt64=0,current:Receipt?,busy=false,retired=false
    var glowUpdates:Int{selector.glowUpdates}
    var cellUpdates:Int{selector.cellUpdates}
    init(visual:CityHeliosProductVisualAdmission,glowOwner:CityHeliosGlowStageOwner,resources:CityX44StreetResources)throws{
        self.visual=visual;self.glowOwner=glowOwner;self.resources=resources
        selector=try CityX44StreetSelector(pack:resources.placements,mesh:resources.mesh)
    }
    func isCurrent(_ r:Receipt)throws->Bool{
        guard !retired,r.owner==id,current?.identity==r.identity,let visual,let glowOwner else{return false}
        return try visual.isCurrent(r.source) && glowOwner.isCurrent(r.glow)
    }
    func prepare(_ source:CityHeliosProductVisualAdmission.Receipt,glow:CityHeliosGlowStageOwner.Receipt)throws->Receipt{
        guard !busy else{throw X44StreetError.nested}
        guard !retired,let visual,let glowOwner,try glowOwner.isCurrent(glow) else{throw X44StreetError.stale}
        busy=true;defer{busy=false}
        var selected=false,completed=false
        defer{if selected && !completed{retired=true;current=nil}}
        let result=try visual.x44WithCurrentFrameForQualification(source){f,m -> Receipt in
            guard f.id==glow.frameID,f.presentationIndex==glow.presentationIndex,f.sourceContinuity==glow.continuity else{throw X44StreetError.foreign}
            guard f.presentationIndex==next else{throw f.presentationIndex<next ? X44StreetError.duplicate:.stale}
            let s=f.pose.pose.snapshot,h=s.streetHistory
            guard h.active.isEmpty,h.total==0,h.revision==0 else{throw X44StreetError.dynamicContact}
            guard let traffic=s.trafficHistory,glow.order.count==3,glow.order.contains(.street),
                  f.resetView==(next==0),f.terrainInput.reach==305.76 else{throw X44StreetError.scope}
            let u=try X44StreetUniforms(frame:f,material:m),body=s.pose.body
            selected=true
            let p=try selector.select(.init(eye:f.view.eye,planes:f.view.planes,body:SIMD3(body.x,body.altitude,body.z),trafficClock:traffic.clock,reach:f.terrainInput.reach))
            guard !p.batches.isEmpty,!p.glowIDs.isEmpty,p.glowIDs.count<=128,p.glowWords.count==p.glowIDs.count*2,
                  p.batches.allSatisfy({$0.words.count==$0.ids.count*6}) else{throw X44StreetError.scope}
            return .init(owner:id,identity:UUID(),source:source,glow:glow,plan:p,uniforms:u,frameID:f.id,presentationIndex:f.presentationIndex,order:glow.order,resources:resources)
        }
        guard let r=result,try visual.isCurrent(source),try glowOwner.isCurrent(glow),next<UInt64.max else{throw X44StreetError.stale}
        current=r;next+=1;completed=true;return r
    }
    func requireCurrent(_ r:Receipt)throws{
        guard r.owner==id else{throw X44StreetError.foreign}
        guard try isCurrent(r) else{throw X44StreetError.stale}
    }
    func retire()throws{
        guard !busy else{throw X44StreetError.nested}
        retired=true;current=nil;visual=nil;glowOwner=nil
    }
    #if canImport(Metal)
    func prepareGlowNeighbor(_ r:Receipt,metal:CityX44StreetMetal,prepared:CityX44StreetMetal.Prepared)throws->CityHeliosGlowStageOwner.LayerPacket<MTLRenderCommandEncoder>{
        try requireCurrent(r)
        guard let glowOwner else{throw X44StreetError.stale}
        try metal.requirePrepared(prepared,receipt:r)
        return try glowOwner.prepareNeighborForQualification(r.glow,layer:.street){
            return {encoder in
                try self.requireCurrent(r)
                let n=try metal.encodeGlow(encoder,prepared:prepared)
                try self.requireCurrent(r)
                return n
            }
        }
    }
    #endif
}
#if canImport(Metal)
import Metal
#endif
#endif
