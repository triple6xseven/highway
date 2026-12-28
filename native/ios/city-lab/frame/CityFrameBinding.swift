import Foundation

/// Inactive host-only City frame binding. A placement is a world identity,
/// never a mesh/LOD index, cached GPU slot or a contact-bin occurrence.
struct CityPlacementID: Hashable {
    enum Kind: Hashable { case street }
    let sourceRevision:String
    let cityVersion:Int
    let kind:Kind
    let sourceID:Int
    fileprivate init(street id:Int) {
        sourceRevision=CityTileGrid.sourceRevision;cityVersion=4;kind = .street;sourceID=id
    }
}

enum CityFrameError:Error,Equatable {
    case unsupportedSource, invalidPlacement, invalidCatalog, invalidPose, invalidVisibility
}

/// The exact intact-palm transform from the original City JS. Do not derive
/// visual scale, rotation or collision shape from the asset mesh's bounds.
private struct CityPalmPlacement:Decodable {
    let id,owner:Int
    let x,y,z,angle,scale:Double
    var key:CityPlacementID { .init(street:id) }
    func matrix(near pose:CityFramePose)->[Float] {
        let c=cos(angle)*scale,s=sin(angle)*scale
        // The source chooses the nearest periodic image and rounds X/Z once.
        // Column-major Y rotation, same right-handed metres as the asset.
        let a=Float(pose.x+CityTileGrid.wrap(x-pose.x)),b=Float(pose.z+CityTileGrid.wrap(z-pose.z))
        return [Float(c),0,Float(-s),0,0,Float(scale),0,0,Float(s),0,Float(c),0,
                a,Float(y-0.12*scale),b,1]
    }
}

/// Complete physical evidence for the scoped palm placements, independent
/// of frustum, camera quality or art payload. It is not a contact solver.
struct CityPalmPhysicalEvidence:Equatable {
    let id:CityPlacementID
    let ownerTile:Int
    let collider:CityStreetCollider
    // Canonical source placement values for future camera culling/instance
    // selection. These do not derive or change the physics shape.
    let sourceAngle,sourceScale:Double
}

/// Read-only committed simulation pose supplied by the future stage adapter.
/// No input, motion, active-time or reset authority is introduced here.
struct CityFramePose:Equatable {
    let tick:UInt64
    let x,y,z,heading:Double
}

/// Process-local descriptor admission token, not physical identity. The
/// active asset loader will additionally qualify the exact native payloads.
struct CityVisualGeneration:Hashable { fileprivate let token:UUID }
struct CityVisualResourceKey:Hashable {
    let generation:CityVisualGeneration
    let assetID,lodID,assetSourceRevision:String
    let payloadSHA256:[String]
}
struct CityPalmRenderPlacement {
    let id:CityPlacementID
    let ownerTile:Int
    let modelMatrix:[Float]
    let resource:CityVisualResourceKey
    let visualRestBounds:NativeAssetBounds
    let declaredGeometryBytes:UInt64
    let requiresImport:Bool
}

/// A plain immutable value. The retained world window remains useful as a
/// captured terrain witness, but acceptance changes when ownership does.
/// Neither retaining nor displaying this value advances any physical time.
struct CityRenderFrame {
    let pose:CityFramePose
    let world:CityTileWindow
    let generation:CityVisualGeneration
    let physicalPalms:[CityPalmPhysicalEvidence]
    let visiblePalms:[CityPalmRenderPlacement]
    fileprivate init(pose:CityFramePose,world:CityTileWindow,generation:CityVisualGeneration,
                     physicalPalms:[CityPalmPhysicalEvidence],visiblePalms:[CityPalmRenderPlacement]) {
        self.pose=pose;self.world=world;self.generation=generation
        self.physicalPalms=physicalPalms;self.visiblePalms=visiblePalms
    }
}

/// Single archive/cache pairing: no independently supplied collider table
/// can be joined to a different cache. Stage owns begin/admit/retire using
/// the existing cache API; later GPU completion is still the stage's job.
@MainActor
final class CityFrameBinding {
    private struct Wire:Decodable {
        let schema,cityVersion:Int
        let sourceRevision,sourceTree:String
        let palms:[CityPalmPlacement]
    }
    private struct Pack {
        let generation:CityVisualGeneration
        let asset:NativeAssetCatalog.Asset
        let artifactDigests:[String:String]
    }
    let worldCache:CityTileCache
    private let archive:CityTileArchive
    private let palms:[Int:[CityPalmPlacement]]
    private var pack:Pack?
    private static let palmAssetID="city.foliage.palm"
    private static let scopedIDs=[6559,6562,6564,6567,6570,6574,6597,6600,6602,6605,6608,6612]

    init(archive:CityTileArchive,placementWitness:Data,capacity:Int=4)throws {
        // Deliberately limited host fixture, not a second production City
        // registry. The exact upstream forest rows are regenerated in tests.
        guard placementWitness.count<=32*1024 else {throw CityFrameError.invalidPlacement}
        let w=try JSONDecoder().decode(Wire.self,from:placementWitness)
        guard w.schema==1,w.cityVersion==4,w.sourceRevision==CityTileGrid.sourceRevision,
              w.sourceTree==CityTileGrid.sourceTree else {throw CityFrameError.unsupportedSource}
        guard w.palms.map(\.id)==Self.scopedIDs else {throw CityFrameError.invalidPlacement}
        var perTile=[Int:[CityPalmPlacement]]()
        for p in w.palms {
            guard CityTileGrid.scopeIDs.contains(p.owner),try CityTileGrid.owner(p.x,p.z)==p.owner,
                  CityTileGrid.finite(p.angle,0...6.28),CityTileGrid.finite(p.scale,1.04...2.17),
                  let site=archive.streetCollider(p.id),site.kind=="palm",
                  site.x==p.x,site.y==p.y,site.z==p.z,site.h==10*p.scale else {
                throw CityFrameError.invalidPlacement
            }
            perTile[p.owner,default:[]].append(p)
        }
        self.archive=archive;palms=perTile
        worldCache=try CityTileCache(archive:archive,capacity:capacity)
    }

    /// Structural descriptor admission only. A changed visual source, LOD,
    /// mesh count, material or texture may be admitted without modifying any
    /// world placements. Collision/pivot contract is not negotiable here.
    /// Refusal leaves the previous token and descriptor untouched.
    @discardableResult func installVisualDescriptor(_ bytes:Data)throws->CityVisualGeneration {
        let catalog=try NativeAssetCatalog.decode(bytes)
        guard let a=catalog.assets.first(where:{$0.id==Self.palmAssetID}),a.assetClass == .foliage,
              a.collision.mode == .external,a.collision.reference=="city.street-plan.palm",
              a.pivots.first(where:{$0.id=="root"})?.position==[0,0,0] else {throw CityFrameError.invalidCatalog}
        let generation=CityVisualGeneration(token:UUID())
        pack=Pack(generation:generation,asset:a,artifactDigests:Dictionary(uniqueKeysWithValues:catalog.artifacts.map{($0.id,$0.sha256)}))
        return generation
    }

    /// Rejects stale windows and asset generations before reading input.
    /// The caller supplies only the visible subset and projected sizes; an
    /// absent ID means culled (never removed from physical evidence).
    func frame(window:CityTileWindow,generation:CityVisualGeneration,pose:CityFramePose,
               visibleProjectedPixels:[CityPlacementID:Double])throws->CityRenderFrame? {
        guard worldCache.accepts(window),let pack,pack.generation==generation else{return nil}
        guard pose.y.isFinite,pose.heading.isFinite,
              window.tileIDs.contains(try CityTileGrid.owner(pose.x,pose.z)) else {throw CityFrameError.invalidPose}
        var physical=[CityPalmPhysicalEvidence](),visible=[CityPalmRenderPlacement](),owned=Set<CityPlacementID>()
        for tid in window.tileIDs {
            let tile=try window.tile(tid)
            // Deliberately use OWNED IDs, never contact bins. Check full palm
            // membership of the resident tile, not merely each visible row.
            let rows=palms[tid] ?? []
            let palmIDs=tile.streetOwned.filter{archive.streetCollider($0)?.kind=="palm"}
            guard palmIDs==rows.map(\.id) else {throw CityFrameError.invalidPlacement}
            for p in rows {
                guard owned.insert(p.key).inserted,let collider=archive.streetCollider(p.id) else {throw CityFrameError.invalidPlacement}
                physical.append(.init(id:p.key,ownerTile:tid,collider:collider,sourceAngle:p.angle,sourceScale:p.scale))
                guard let pixels=visibleProjectedPixels[p.key] else {continue}
                guard pixels.isFinite,pixels>=0 else {throw CityFrameError.invalidVisibility}
                let lod=try pack.asset.selectedLOD(projectedPixels:pixels)
                let artifactIDs=Set(lod.meshes.flatMap(\.artifactIds)+lod.textureIds.compactMap{id in pack.asset.textures.first(where:{$0.id==id})?.artifactID})
                let hashes=artifactIDs.sorted().compactMap{pack.artifactDigests[$0]}
                guard hashes.count==artifactIDs.count else {throw CityFrameError.invalidCatalog}
                visible.append(.init(id:p.key,ownerTile:tid,modelMatrix:p.matrix(near:pose),
                    resource:.init(generation:generation,assetID:pack.asset.id,lodID:lod.id,assetSourceRevision:pack.asset.source.revision,payloadSHA256:hashes),
                    visualRestBounds:lod.restBounds,declaredGeometryBytes:lod.budget.geometryBytes,
                    requiresImport:lod.meshes.contains(where:{$0.meshContract.importOnly})))
            }
        }
        guard visibleProjectedPixels.keys.allSatisfy(owned.contains) else {throw CityFrameError.invalidVisibility}
        return .init(pose:pose,world:window,generation:generation,physicalPalms:physical,visiblePalms:visible)
    }

    func accepts(_ frame:CityRenderFrame)->Bool {
        worldCache.accepts(frame.world) && pack?.generation==frame.generation
    }

    /// Non-escaping, synchronous acceptance point. The platform must still
    /// check the current stage run and keep submitted Metal resources alive
    /// until actual command completion. No GPU/stage coordinator here.
    func withAcceptedFrame<T>(_ frame:CityRenderFrame,_ body:(CityRenderFrame)throws->T) rethrows -> T? {
        guard accepts(frame) else{return nil}
        return try body(frame)
    }
}
