import Foundation

/// Partial fixed-sector source replay, not an app camera/stage or simulation
/// owner. Never retain a prepared value as permission to draw later.
enum CityCompositeError:Error,Equatable {case incompatibleResource,invalidView,invalidReplay,unsupported}
struct CityCompositeResourceIdentity:Hashable {
    let palm:CityVisualResourceKey
    let terrain:CityReplayTerrainResource
    let textures:[String]
}
struct CityCompositePreparedFrame {
    let resource:CityCompositeResourceIdentity
    let pose:CityFramePose
    let physicalPalmIDs:[Int]
    let terrain:CityStockTerrainDrawPlan
    let palms:NativePalmDrawBatch
    let palmMaterial:NativePalmMaterialParameters
    let projection:[SIMD4<Float>]
    let width,height:Int
    let chaseViewID:UUID?
    var meshPayloadBytes:Int {145696}
    var instanceConstantBytes:Int {terrain.drawConstantBytes+palms.instanceConstantBytes}
    fileprivate init(resource:CityCompositeResourceIdentity,pose:CityFramePose,physicalPalmIDs:[Int],terrain:CityStockTerrainDrawPlan,
                     palms:NativePalmDrawBatch,palmMaterial:NativePalmMaterialParameters,projection:[SIMD4<Float>],width:Int,height:Int,chaseViewID:UUID?=nil) {
        self.resource=resource;self.pose=pose;self.physicalPalmIDs=physicalPalmIDs;self.terrain=terrain;self.palms=palms;self.palmMaterial=palmMaterial
        self.projection=projection;self.width=width;self.height=height;self.chaseViewID=chaseViewID
    }
}

/// The replay's accepted immutable plan remains the sole authority. This
/// adapter translates its exact already-qualified terrain draw receipts into
/// the existing terrain GPU owner's plan type, and checks byte offsets,
/// canonical source IDs and nearest periodic images are identical. Same eye,
/// reach, weather and source haze feed Palm and ground; no separate palette,
/// camera culling, hit simulation, tile admission or scheduling.
@MainActor enum CityCompositeAdmission {
    static func withAccepted<T>(replay:CityVisualReplay,plan:CityVisualReplayPlan,sourceUniform:CityStockTerrainUniforms,
                                width:Int,height:Int,_ body:(CityCompositePreparedFrame,NativePalmPack,CityTerrainPack)throws->T)throws->T? {
        // Stale world lease/revision or descriptor generation is rejected by
        // the REAL replay gate before any material/view or draw admission.
        try replay.withAcceptedDraws(plan){draws,palm,ground in
            let source=sourceUniform.vectors
            // Fixed original stock oracle overhead camera (0,52,120), 240m
            // square. Select its nearest periodic image relative to the
            // replay pose; this is acceptance framing, not a live City camera.
            guard (128...1024).contains(width),width==height,source[0]==SIMD4<Float>(0,52,120,0),
                  ground.manifest.sourceRevision==CityTileGrid.sourceRevision,
                  ground.manifest.material.id=="city.paving.stock" else{throw CityCompositeError.invalidView}
            let centerX=Float(plan.pose.x+CityTileGrid.wrap(-plan.pose.x)),centerZ=Float(plan.pose.z+CityTileGrid.wrap(120-plan.pose.z))
            guard centerX.isFinite,centerZ.isFinite,abs(centerX)<=1_000_000,abs(centerZ)<=1_000_000 else{throw CityCompositeError.invalidView}
            var vectors=source.map{[$0.x,$0.y,$0.z,$0.w]}
            vectors[0]=[centerX,52,centerZ,0]
            let uniform=try CityStockTerrainUniforms(vectors)
            let clip:[[Float]]=[[1.0/120,0,0,0],[0,0,-0.01,0],[0,-1.0/120,0,0],[-centerX/120,centerZ/120,0.5,1]]
            let prepared=try prepare(plan:plan,draws:draws,ground:ground,generation:replay.generation,uniform:uniform,clip:clip,
                                     eye:SIMD3(centerX,52,centerZ),width:width,height:height,chaseViewID:nil)
            return try body(prepared,palm,ground)
        }
    }
    #if HIGHWAY_CITY_CHASE_VIEW
    static func withAcceptedChase<T>(shared:CitySharedChaseViewOwner,view:CitySharedChaseView,sourceUniform:CityStockTerrainUniforms,
                                     width:Int,height:Int,_ body:(CityCompositePreparedFrame,NativePalmPack,CityTerrainPack)throws->T)throws->T? {
        try shared.withAcceptedDraws(view,width:width,height:height){accepted,draws,palm,ground in
            let source=sourceUniform.vectors,eye=accepted.eye
            guard source[0]==SIMD4(eye.x,eye.y,eye.z,0),source[9]==SIMD4(Float(accepted.cameraFrame.pose.braking),0,0,0),source[11] == .zero,
                  ground.manifest.sourceRevision==CityTileGrid.sourceRevision,ground.manifest.material.id=="city.paving.stock" else{throw CityCompositeError.invalidView}
            let clip=accepted.metalClip.map{[$0.x,$0.y,$0.z,$0.w]}
            let prepared=try prepare(plan:accepted.plan,draws:draws,ground:ground,generation:shared.generation,uniform:sourceUniform,
                                     clip:clip,eye:eye,width:width,height:height,chaseViewID:accepted.id)
            return try body(prepared,palm,ground)
        }
    }
    #endif
    private static func prepare(plan:CityVisualReplayPlan,draws:CityReplayDraws,ground:CityTerrainPack,generation:CityVisualGeneration,
                                uniform:CityStockTerrainUniforms,clip:[[Float]],eye:SIMD3<Float>,width:Int,height:Int,chaseViewID:UUID?)throws->CityCompositePreparedFrame {
        let terrain=try CityStockTerrainDrawPlan(pack:ground,ownerTiles:plan.tileIDs,nearX:plan.pose.x,nearZ:plan.pose.z,clip:clip,uniform:uniform)
        guard terrain.entries.count==draws.terrain.count,terrain.indexCount==draws.terrain.reduce(0,{$0+$1.indexCount}),
              terrain.meshIdentity==[draws.terrainResource.vertexSHA256,draws.terrainResource.indexSHA256,draws.terrainResource.sourceFragmentShaderSHA256],
              draws.sourceGeometryBytes==145696,ground.residentMeshPayloadBytes==68508 else{throw CityCompositeError.invalidReplay}
        for (native,original) in zip(terrain.entries,draws.terrain) {
            guard native.patch==original.patch,native.template==original.template,
                  native.patch.offsetBytes==original.vertexByteOffset,native.template.offsetBytes==original.indexByteOffset,
                  native.template.indexCount==original.indexCount,native.constants.count==5,
                  SIMD2(native.constants[4].x,native.constants[4].y)==original.originXZ else{throw CityCompositeError.invalidReplay}
        }
        let physicalIDs=plan.physicalPalms.map{$0.id.sourceID}
        guard Set(physicalIDs).count==physicalIDs.count,draws.palms.siteIDs.allSatisfy(Set(physicalIDs).contains),
              draws.palms.count<=physicalIDs.count,draws.palmResource.assetID==NativePalmPack.assetID,
              draws.palmResource.payloadSHA256==[NativePalmPack.packSHA],draws.palmResource.lodID=="authored",
              draws.palmResource.generation==generation else{throw CityCompositeError.incompatibleResource}
        let t=ground.manifest.material.textures.filter{$0.id != "heightField"}
        guard t.map(\.id)==CityStockTerrainTextures.ids,t.reduce(0,{$0+$1.byteCount})==CityStockTerrainTextures.payloadBytes else{throw CityCompositeError.incompatibleResource}
        let parameters=try NativePalmMaterialParameters(eye:eye,reach:uniform.vectors[13].x,
            hazeDisplay:SIMD3(uniform.vectors[2].x,uniform.vectors[2].y,uniform.vectors[2].z),framebufferHeight:height,
            submerged:uniform.vectors[12].z,abyss:uniform.vectors[12].w,stormDensity:uniform.vectors[10].z)
        let identity=CityCompositeResourceIdentity(palm:draws.palmResource,terrain:draws.terrainResource,textures:t.map(\.sha256))
        return .init(resource:identity,pose:plan.pose,physicalPalmIDs:physicalIDs,terrain:terrain,palms:draws.palms,
                     palmMaterial:parameters,projection:terrain.clip,width:width,height:height,chaseViewID:chaseViewID)
    }
}
