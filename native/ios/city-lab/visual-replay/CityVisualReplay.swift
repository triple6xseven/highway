import Foundation

/// Partial fixed-pose City replay only. No scene/game/clock/hit authority,
/// world admission, GPU submission, live camera, lighting or fallback asset.
enum CityVisualReplayError:Error,Equatable {
    case unsupportedPalmDescriptor,unsupportedTerrain,invalidSample,invalidHitReceipt,invalidResource,invalidPlacement
}

/// The stage supplies a copied hit receipt and original visual time *for
/// this committed frame tick*. Do not synthesize time from GPU cadence,
/// tick frequency, wall clock or the presentation's previous frame.
struct CityVisualReplaySample {
    let tick:UInt64
    let time:Double
    let hits:[CityPlacementID:NativePalmVisualHit]
    let reducedMotion:Bool
}

/// Geometry and source-shader provenance, not a Metal material admission.
/// The original stock terrain shading and its texture/late-stamp inputs
/// must be qualified by a separate owner before any terrain draw is issued.
struct CityReplayTerrainResource:Hashable {
    let sourceRevision,sourceTree,vertexSHA256,indexSHA256,sourceVertexShaderSHA256,sourceFragmentShaderSHA256:String
}
struct CityReplayTerrainDraw {
    let patch:CityTerrainManifest.Patch
    let template:CityTerrainManifest.Template
    let originXZ:SIMD2<Float>
    var vertexByteOffset:Int {patch.offsetBytes}
    var indexByteOffset:Int {template.offsetBytes}
    var indexCount:Int {template.indexCount}
}
struct CityReplayDraws {
    let palmResource:CityVisualResourceKey
    let palms:NativePalmDrawBatch
    let terrainResource:CityReplayTerrainResource
    let terrain:[CityReplayTerrainDraw]
    var sourceGeometryBytes:Int {NativePalmPack.vertexCount*NativePalmPack.vertexStride+NativePalmPack.indexCount*NativePalmPack.indexBytes+CityTerrainPack.totalVertexBytes+CityTerrainPack.totalIndexBytes}
}

/// This is captured evidence, NOT a currently acceptable render command.
/// Only withAcceptedDraws checks the original immutable frame's lease and
/// authenticated asset generation at the later synchronous admission point.
struct CityVisualReplayPlan {
    fileprivate let frame:CityRenderFrame
    fileprivate let draws:CityReplayDraws
    var pose:CityFramePose {frame.pose}
    var tileIDs:[Int] {frame.world.tileIDs}
    var physicalPalms:[CityPalmPhysicalEvidence] {frame.physicalPalms}
    fileprivate init(frame:CityRenderFrame,draws:CityReplayDraws) {self.frame=frame;self.draws=draws}
}

/// Exactly one already-qualified Palm and one original terrain mesh pack.
/// The existing binding remains the only world/descriptor owner. No second
/// cache, lease counter or stage lifecycle is introduced. This standalone
/// replay installs a descriptor only after authenticating the matching
/// native payload; failure must not invalidate an earlier descriptor.
@MainActor final class CityVisualReplay {
    private let binding:CityFrameBinding
    private let palm:NativePalmPack
    private let terrain:CityTerrainPack
    private let palmResource:CityVisualResourceKey
    private let terrainResource:CityReplayTerrainResource
    var generation:CityVisualGeneration {palmResource.generation}

    // Exact currently qualified terrain bytes and source shader receipts.
    // Merely changing a manifest's own SHA field is not an art upgrade.
    private static let qualifiedTerrain=CityReplayTerrainResource(
        sourceRevision:CityTileGrid.sourceRevision,sourceTree:CityTileGrid.sourceTree,
        vertexSHA256:"aaf7b0e0832e2a1c53734023fd02383329104d042417a3b81e27a6b3b4b9381a",
        indexSHA256:"2dde09e73a021b0407e6359390d7b91cfd2e5f8c1c17ac7383965283d42f087f",
        sourceVertexShaderSHA256:"f92a0e2dc10879917a6a993d65027287fa06ea006d097dc68241ea4639b65cf5",
        sourceFragmentShaderSHA256:"122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d")

    #if canImport(CryptoKit)
    static func install(binding:CityFrameBinding,palmDescriptor:Data,packageRoot:URL,terrain:CityTerrainPack)throws->CityVisualReplay {
        try install(binding:binding,palmDescriptor:palmDescriptor,terrain:terrain,
                    verify:{try NativeAssetCatalog.loadVerified(palmDescriptor,packageRoot:packageRoot)},
                    load:{try NativePalmPack.load($0,artifact:$1)})
    }
    #endif
    #if HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY
    // Integration test uses owner's existing explicit host-only SHA seams.
    static func installForHost(binding:CityFrameBinding,palmDescriptor:Data,packageRoot:URL,terrain:CityTerrainPack,
                               streamDigest:NativeAssetCatalog.StreamDigest,digest:(Data)throws->String)throws->CityVisualReplay {
        try install(binding:binding,palmDescriptor:palmDescriptor,terrain:terrain,
                    verify:{try NativeAssetCatalog.verifyForHost(palmDescriptor,packageRoot:packageRoot,hash:streamDigest)},
                    load:{try NativePalmPack.loadForHost($0,artifact:$1,hash:digest)})
    }
    #endif
    private static func install(binding:CityFrameBinding,palmDescriptor:Data,terrain:CityTerrainPack,
                                verify:()throws->NativeAssetCatalog.Verified,
                                load:(NativeAssetCatalog.NativeLOD,NativeAssetCatalog.Artifact)throws->NativePalmPack)throws->CityVisualReplay {
        let manifest=terrain.manifest
        let t=CityReplayTerrainResource(sourceRevision:manifest.sourceRevision,sourceTree:manifest.sourceTree,
            vertexSHA256:manifest.vertexSHA256,indexSHA256:manifest.indexSHA256,
            sourceVertexShaderSHA256:manifest.material.vertexShaderSHA256,sourceFragmentShaderSHA256:manifest.material.fragmentShaderSHA256)
        guard t==qualifiedTerrain else{throw CityVisualReplayError.unsupportedTerrain}
        let parsed=try NativeAssetCatalog.decode(palmDescriptor)
        // This lane qualifies only the existing authored tier. A different
        // geometry/LOD must have its own verified decoder and payload. Do
        // not load an authored fallback for an unsupported close-range LOD.
        guard parsed.assets.count==1,let a=parsed.assets.first,a.id==NativePalmPack.assetID,
              a.lods.count==1,a.lods[0].id=="authored",parsed.artifacts.count==1,
              let artifact=parsed.artifacts.first,artifact.id==NativePalmPack.artifactID,
              artifact.sha256==NativePalmPack.packSHA else{throw CityVisualReplayError.unsupportedPalmDescriptor}
        let verified=try verify()
        let selected=try verified.nativeLOD(NativePalmPack.assetID,lodID:"authored",meshContracts:[.nativeMesh],materialContracts:[NativePalmPack.materialContract])
        let palm=try load(selected,artifact) // includes reauthentication after catalog receipt
        let generation=try binding.installVisualDescriptor(palmDescriptor) // final fallible operation
        let p=CityVisualResourceKey(generation:generation,assetID:NativePalmPack.assetID,lodID:"authored",
            assetSourceRevision:NativePalmPack.sourceRevision,payloadSHA256:[NativePalmPack.packSHA])
        return .init(binding:binding,palm:palm,terrain:terrain,palmResource:p,terrainResource:t)
    }
    private init(binding:CityFrameBinding,palm:NativePalmPack,terrain:CityTerrainPack,
                 palmResource:CityVisualResourceKey,terrainResource:CityReplayTerrainResource) {
        self.binding=binding;self.palm=palm;self.terrain=terrain;self.palmResource=palmResource;self.terrainResource=terrainResource
    }

    /// Stale frame/asset generation refused before inspecting the receipt.
    /// A valid but hidden or culled palm cannot disappear from the frame's
    /// physical metadata. Projected-size and visibility selection remain
    /// caller-owned in the original frame; no competing forest traversal.
    func plan(frame:CityRenderFrame,sample:CityVisualReplaySample)throws->CityVisualReplayPlan? {
        guard frame.generation==generation else{return nil}
        return try binding.withAcceptedFrame(frame){ current in
            guard sample.tick==current.pose.tick,sample.time.isFinite,(0...1_000_000_000).contains(sample.time),
                  abs(current.pose.x)<=1_000_000,abs(current.pose.z)<=1_000_000 else{throw CityVisualReplayError.invalidSample}
            // A physical key includes the original world pin, not the older
            // (byte-identical Palm source files) authored mesh revision.
            var physical=[CityPlacementID:CityPalmPhysicalEvidence]()
            for p in current.physicalPalms {
                guard p.id.sourceRevision==CityTileGrid.sourceRevision,p.id.cityVersion==4,p.id.kind == .street,
                      p.id.sourceID==p.collider.id,p.collider.kind=="palm",
                      physical.updateValue(p,forKey:p.id)==nil else{throw CityVisualReplayError.invalidPlacement}
            }
            guard sample.hits.allSatisfy({physical[$0.key] != nil && $0.key.sourceID==$0.value.id})else{
                throw CityVisualReplayError.invalidHitReceipt
            }
            let player=NativePalmPlayerImage(x:current.pose.x,z:current.pose.z)
            var visible=Set<CityPlacementID>(),sites=[NativePalmDrawSite]()
            for p in current.visiblePalms {
                guard let row=physical[p.id],row.ownerTile==p.ownerTile,visible.insert(p.id).inserted else{throw CityVisualReplayError.invalidPlacement}
                guard p.resource==palmResource,!p.requiresImport,p.visualRestBounds==palm.restBounds,
                      p.declaredGeometryBytes==UInt64(NativePalmPack.vertexCount*NativePalmPack.vertexStride+NativePalmPack.indexCount*NativePalmPack.indexBytes) else{
                    throw CityVisualReplayError.invalidResource
                }
                // Do not reuse CityFrameBinding's intact-only witness
                // modelMatrix for dynamic frames. One canonical calculation
                // of the current original hit/fall/hide/regrow transform.
                if let m=try Self.matrix(row,player:player,sample:sample) {sites.append(.init(siteID:p.id.sourceID,matrix:m))}
            }
            // Validate hits for culled owned palms too; a malformed hit is
            // not permitted merely because this camera cannot see it.
            for (id,_) in sample.hits where !visible.contains(id) {
                guard let row=physical[id]else{throw CityVisualReplayError.invalidHitReceipt}
                _=try Self.matrix(row,player:player,sample:sample)
            }
            let batch=try NativePalmDrawBatch(sites)
            // Original full near-driving geometry only. Prove the existing
            // window's shared source heights; never install a physical floor.
            try terrain.verifySharedHeights(window:current.world)
            var patches=[CityReplayTerrainDraw]()
            for owner in current.world.tileIDs {
                for patch in try terrain.patches(owner:owner) {
                    let (x,z)=try patch.nearestImage(x:current.pose.x,z:current.pose.z)
                    patches.append(.init(patch:patch,template:try terrain.template(for:patch),originXZ:SIMD2(x,z)))
                }
            }
            let draws=CityReplayDraws(palmResource:palmResource,palms:batch,terrainResource:terrainResource,terrain:patches)
            return .init(frame:current,draws:draws)
        }
    }
    private static func matrix(_ row:CityPalmPhysicalEvidence,player:NativePalmPlayerImage,sample:CityVisualReplaySample)throws->NativePalmInstanceMatrix? {
        let c=row.collider
        let site=NativePalmPlacement(id:row.id.sourceID,x:c.x,y:c.y,z:c.z,angle:row.sourceAngle,scale:row.sourceScale)
        return try NativePalmInstance.matrix(site:site,player:player,time:sample.time,hit:sample.hits[row.id],reduced:sample.reducedMotion)
    }

    /// Nonescaping synchronous draw admission through the existing world
    /// frame owner. The caller must additionally own the current native stage
    /// run and retain its actual Metal resources until command completion.
    /// This grants no permission to submit old retained plan values later.
    func withAcceptedDraws<T>(_ plan:CityVisualReplayPlan,_ body:(CityReplayDraws,NativePalmPack,CityTerrainPack)throws->T) rethrows->T? {
        guard plan.draws.palmResource==palmResource else{return nil}
        return try binding.withAcceptedFrame(plan.frame){_ in try body(plan.draws,palm,terrain)}
    }
}
