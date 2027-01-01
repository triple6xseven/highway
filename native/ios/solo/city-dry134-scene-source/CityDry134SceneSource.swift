#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE && HIGHWAY_CITY_DRY134_SCENE_SOURCE_QUALIFICATION
import Foundation

/// Position/material guards use exact original reef predicates, not an owner
/// count, destination ID, or tick alone. Visible pressure wall is refused
/// independently of depth. No unsupported wet/abyss shader is admitted.
enum CityDry134SceneGate {
    enum Failure:Error,Equatable {case coordinate,pressureWall,material,receipt,pine,source}
    static func requirePosition(x:Double,z:Double)throws {
        guard x.isFinite,z.isFinite,(-1080..<1080).contains(x),(-1080..<1080).contains(z) else{throw Failure.coordinate}
        let a=abs(CityTileGrid.wrap(x))-352+32,b=abs(CityTileGrid.wrap(z+840))-550+32
        let distance=hypot(max(a,0),max(b,0))+min(max(a,b),0)-32
        guard distance.isFinite,abs(distance)>=182 else{throw Failure.pressureWall}
    }
    static func requirePalette(_ p:[Float],rawDepth:Double?)throws {
        guard p.count==16,p.allSatisfy({$0.isFinite&&(0...1).contains($0)}),rawDepth==0,p[13]==0,
              (0...CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged).contains(p[12]) else{throw Failure.material}
    }
}

/// The exact genuine camera route evidence is required for this PRIVATE
/// scene source certificate, not a blanket 223/241 free roam grant. No fake
/// zero on other cameras or unqualified owner families. Use exact original
/// source predicate + current Stage receipt + captured original coverage.
struct CityDry134CameraLedger {
    static let sourceSHA="f7cf6766c80ea7da1f6fe601c96694fb0b9dffd28fef85981cad81bf566d5fcc"
    static let coverageSHA="9ba9b6273b91d53b5044a1e6e2ce018cb83d8c5fce1df798cc77e355ef9b665d"
    static let pineSHA="8c31ce188f4658e27eddc7a13fa529c2129175f656865d39e1ce3949c7c41efc"
    private struct Camera:Decodable{let x,z:Double;let eye:[Double],planes,clip:[[Double]];let owner,tick,width,height:Int;let palette:[Float];let air,sourceOnly:Bool}
    struct FacadeWitness:Decodable{let tick,owner:Int;let rows,missing:[[Int]]}
    private struct Coverage:Decodable {
        let sourceRevision,sourceTree,sourceCameraSHA,sourceFacadeReceiptSHA,actualPineSourceGeometrySHA:String
        let stats:[String:Int];let missingAfterConservativePack:[Int],selectedRows:[FacadeWitness]
    }
    private struct Pine:Decodable{let tick:Int;let ids:[Int]}
    private let cameras:[Camera],pine:[Int:[Int]]
    let facadeWitness:[Int:FacadeWitness]
    private init(cameras:[Camera],pine:[Int:[Int]],facadeWitness:[Int:FacadeWitness]){self.cameras=cameras;self.pine=pine;self.facadeWitness=facadeWitness}
    static func load(camera:Data,coverage:Data,pineRows:Data)throws->Self {
        guard CityArchiveDigest.hex(camera)==sourceSHA,CityArchiveDigest.hex(coverage)==coverageSHA,CityArchiveDigest.hex(pineRows)==pineSHA else{throw CityDry134SceneGate.Failure.receipt}
        let d=JSONDecoder(),c=try d.decode([Camera].self,from:camera),a=try d.decode(Coverage.self,from:coverage),p=try d.decode([Pine].self,from:pineRows)
        guard c.count==6890,c.indices.allSatisfy({c[$0].tick==$0&&c[$0].sourceOnly&&c[$0].width==986&&c[$0].height==455 && !c[$0].air}),
              a.sourceRevision==CityTileGrid.sourceRevision,a.sourceTree==CityTileGrid.sourceTree,a.sourceCameraSHA==sourceSHA,
              a.sourceFacadeReceiptSHA=="d2dfc27a6be1abeb3c46eecf28ad4a3ac41342e315102b37135d5237330b1d45",a.actualPineSourceGeometrySHA==CityDry134PineSource.geometrySHA,
              a.stats["frames"]==6890,a.stats["paletteExact"]==110240,a.stats["extensionKeepRows"]==0,a.stats["extensionKeepMotes"]==0,a.stats["extensionKeepAura"]==0,a.stats["allKeepRows"]==0,a.stats["airVisible"]==0,a.missingAfterConservativePack.isEmpty,
              p.map(\.tick)==Array(4056...6889),p.reduce(0,{$0+$1.ids.count})==93317,p.allSatisfy({!$0.ids.isEmpty&&$0.ids.count<=42}),a.selectedRows.count==6 else{throw CityDry134SceneGate.Failure.receipt}
        for f in c{try CityDry134SceneGate.requirePosition(x:f.x,z:f.z);try CityDry134SceneGate.requirePalette(f.palette,rawDepth:0)}
        return .init(cameras:c,pine:Dictionary(uniqueKeysWithValues:p.map{($0.tick,$0.ids)}),facadeWitness:Dictionary(uniqueKeysWithValues:a.selectedRows.map{($0.tick,$0)}))
    }
    func verify(_ f:CityAsterionSourceFrame)throws {
        let i=f.camera.terrainInput,v=f.camera.view
        guard f.dry134CameraSourceQualified,f.population==nil,!f.productionAvailable,cameras.indices.contains(f.tick) else{throw CityDry134SceneGate.Failure.source}
        let r=cameras[f.tick]
        guard r.owner==f.palette.owner,r.x==i.x,r.z==i.z,r.width==i.width,r.height==i.height,
              r.eye==i.eye,r.planes==i.planes,r.clip==v.glClip.map({[$0.x,$0.y,$0.z,$0.w]}),
              r.palette.map(\.bitPattern)==f.palette.words.map(\.bitPattern),f.biomeAir==nil,r.sourceOnly else{throw CityDry134SceneGate.Failure.receipt}
        try CityDry134SceneGate.requirePosition(x:i.x,z:i.z);try CityDry134SceneGate.requirePalette(f.palette.words,rawDepth:f.palette.masks.last)
    }
    /// Original pine source rows on all new-window intervals. Before the new
    /// footprint the typed source still computes pine rows, never calls an
    /// absence from a missing independent exact ordered witness.
    func verifyPine(_ s:CityDry134PineSource.Selection,tick:Int)throws {
        if tick>=4056 {guard pine[tick]==s.rows.map(\.id)else{throw CityDry134SceneGate.Failure.pine}}
    }
    func verifyFacade(_ plan:CityHeliosFacadeHostPlan,tick:Int,owner:Int)throws {
        if let a=facadeWitness[tick] {
            func sorted(_ rows:[[Int]])->[[Int]]{rows.sorted{l,r in l[0]<r[0]}}
            guard a.owner==owner,sorted(a.rows)==sorted(plan.rows.map{[$0.mesh.id,$0.start,$0.count]}),a.missing.allSatisfy({a.rows.contains($0)})else{throw CityDry134SceneGate.Failure.receipt}
        }
    }
}

/// Immutable assets from original shared owners; runtime archive and traffic
/// history are always supplied internally by the genuine Stage.
struct CityDry134SceneAssets {
    let facades:CityHeliosFacadeSupplement,skyline:CitySkylineVisualResources,appearance:ZxcAppearanceSelectionOwner,decoration:CityAsterionDecorationAssets
    let palmBytes,parkedBytes:Data,pine:CityDry134PineSource,ledger:CityDry134CameraLedger,traffic:CityTrafficMeshArchive
}

/// Entire actual numeric core/population source composition. It is not the
/// existing CityAsterionScenePacket, cannot be encoded or presented, and
/// has no drawable grant or fake resource. Original pine shader/shared
/// sort, physical pine interactions, other unqualified scenes and actual
/// first presentation are explicit blockers for production.
struct CityDry134SceneSourcePacket {
    let sourceID,cameraID:UUID,tick,owner:Int
    let population:CityAsterionPopulationFrame,material:CityStockTerrainUniforms,terrain:CityTerrainContextDrawPlan
    let clip:[SIMD4<Float>],street:CityStreetDrawUniforms,skyline:CitySkylineDrawPacket,sky:CityAdvancedSkyPacket,palms:CityAdvancedPalmPacket
    let player:CityVehicleDrawPlan,look:ZxcAppearanceSelectionOwner.Snapshot,transparentOrder:CityX33TransparentOrder
    let pine:CityDry134PineSource.Selection,moving:CityTrafficMaterialUniforms,parked:[SIMD4<Float>]
    // No persistent authority: these are immutable source-only facts.
    var productionAvailable:Bool {false}
    var canEncode:Bool {false}
    var canPresent:Bool {false}
    var requiresPineShaderAndPhysicalQualification:Bool {!pine.rows.isEmpty}
    var requiresWholeSceneOrderProof:Bool {true}
    @MainActor init(source f:CityAsterionSourceFrame,material:CityStockTerrainUniforms,mesh:CityTerrainVisualResource,population p:CityAsterionPopulationFrame,look candidate:ZxcAppearanceSelectionOwner.Snapshot?,pine:CityDry134PineSource.Selection,moving:CityTrafficMaterialUniforms,parked:[SIMD4<Float>])throws {
        let c=f.camera,i=c.terrainInput,v=c.view,m=material.vectors
        guard f.dry134CameraSourceQualified,f.population==nil,!f.productionAvailable,m==f.materialWords,
              let look=candidate,ZxcX34KitFrame.supports(look),p.parked?.stamp.physicalOwner==c.pose.physicalOwner,
              p.parked?.stamp.tick==f.tick,p.traffic.stamp.ticks==f.tick,p.decoration != nil,
              parked.count==9,moving.vectors.count==14,pine.sourceOnly else{throw CityDry134SceneGate.Failure.source}
        self.sourceID=f.sourceID;cameraID=c.id;tick=f.tick;owner=f.palette.owner;population=p;self.material=material;self.look=look
        terrain=try CityTerrainContextDrawPlan(f.terrain,mesh:mesh)
        clip=try CityTerrainContextClip.pack(v.glClip,planes:i.planes)
        street=try CityStreetDrawUniforms(glClipColumns:v.glClip,glViewColumns:v.view,glProjectionColumns:v.glProjection,material:material,width:i.width,height:i.height,eye:.init(x:i.eye[0],y:i.eye[1],z:i.eye[2]),eco:true,sourceReach:i.reach)
        skyline=try CitySkylineDrawPacket.prepare(query:.init(eye:v.eye,planes:v.planes,reach:i.reach,horizon:660.04),view:v.view,projection:v.glProjection,clip:v.glClip,material:m,width:i.width,height:i.height)
        sky=try CityAdvancedSkyPacket.dry134(f,material:material)
        palms=try CityAdvancedPalmPacket.dry134(f,selection:p.palms,material:material)
        player=try CityVehicleDrawPlan.dry134Stock(f,look:look)
        transparentOrder=try CityX33TransparentSourceMath.asterionOrder(f)
        self.pine=pine;self.moving=moving;self.parked=parked
    }
}
#endif
