#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE && HIGHWAY_CITY_DRY134_SCENE_SOURCE_QUALIFICATION && HIGHWAY_CITY_DRY134_DYNAMIC_SCENE_QUALIFICATION
import Foundation

/// Authenticated complete original pine physical inventory, independent of
/// a route or camera. No loader-injected identities or physical pine grant.
struct CityDry134PinePhysicalSeal {
    enum Failure:Error {case source,owner,footprint,candidate}
    static let sha="a1eeae38dc5e066159a40123a7887d027a65bb3df1af3312c12bbeed12975753"
    private struct Wire:Decodable {
        struct Shape:Decodable{let w,d,queryRange,mass,cs,sn:Double;let sound:String}
        struct Owner:Decodable{struct Bin:Decodable{let bin:Int,ids:[Int]};let owner:Int,owned,nearby:[Int],bins:[Bin]}
        let schema,ownerCount,contactOwnerCount,selected134PineRecordCount:Int
        let sourceRevision,sourceTree,sourceCollisionSHA:String
        let shape:Shape,counts:[String:Int],owners:[Owner]
        let actualCityStreetState,sourceOnly,noDriveGrant:Bool
    }
    let ownerIDs:Set<Int>
    private init(ownerIDs:Set<Int>){self.ownerIDs=ownerIDs}
    static func load(_ bytes:Data,pine:CityDry134PineSource)throws->Self {
        guard bytes.count==59338,CityArchiveDigest.hex(bytes)==sha else{throw Failure.source}
        let w=try JSONDecoder().decode(Wire.self,from:bytes),ids=Set(w.owners.map(\.owner))
        guard w.schema==1,w.sourceRevision==CityTileGrid.sourceRevision,w.sourceTree==CityTileGrid.sourceTree,w.sourceCollisionSHA==CityFullCollisionStore.sourceSHA,
              w.actualCityStreetState,w.sourceOnly,w.noDriveGrant,w.shape.w==0.22,w.shape.d==0.22,w.shape.queryRange==5,w.shape.mass==97,w.shape.cs==1,w.shape.sn==0,w.shape.sound=="wood",
              w.ownerCount==47,w.contactOwnerCount==47,w.selected134PineRecordCount==0,w.counts["owned"]==1331,w.counts["bins"]==11664,w.counts["pineRefs"]==2989,
              w.owners.count==47,ids.count==47,ids==pine.originalOwnerIDs,ids.isDisjoint(with:[223,241]),
              w.owners.flatMap(\.owned).sorted()==Array(CityDry134PineSource.pineIDs),
              w.owners.allSatisfy({o in o.bins.allSatisfy{(0..<36).contains($0.bin)&&$0.ids.allSatisfy(CityDry134PineSource.pineIDs.contains)}})
        else{throw Failure.source}
        return .init(ownerIDs:ids)
    }
    func requireClearFootprint(_ required:[Int],sourceCandidates:[Int])throws {
        guard (1...4).contains(required.count),required==Array(Set(required)).sorted(),ownerIDs.isDisjoint(with:required) else{throw Failure.footprint}
        guard !sourceCandidates.contains(where:CityDry134PineSource.pineIDs.contains)else{throw Failure.candidate}
    }
}

/// Pure geometric gate. This is intentionally not an authority: actual
/// footprint and current camera/lease are validated separately by Stage.
enum CityDry134DynamicRegion {
    enum Failure:Error,Equatable {case owner,keep,air,footprint,source,cache}
    enum Role:Equatable {case prior48,additionalDry}
    static let newOwners:Set<Int>=[223,241]
    static func role(x:Double,z:Double,owner:Int,prior:[Int])throws->Role {
        try CityDry134SceneGate.requirePosition(x:x,z:z)
        guard try CityTileGrid.owner(x,z)==owner else{throw Failure.owner}
        if prior.contains(owner){return .prior48}
        guard newOwners.contains(owner) else{throw Failure.owner}
        // Exact original keep near precondition at Eco reach. If near is
        // false the original resets local aura/motes, clears all batches and
        // returns before any Keep rows. No golden source-frame exemption.
        let radius=min(546.0,305.76*1.23),dx=CityTileGrid.wrap(480-x),dz=CityTileGrid.wrap(480-z)
        guard !(abs(dx)<radius+201&&abs(dz)<radius+284)else{throw Failure.keep}
        return .additionalDry
    }
}

/// Private native source capability owns an already authenticated archive,
/// actual current bodily footprint and immutable source resources. A new
/// frame is sampled only after actual matching physical/camera provenance.
/// No captured route, tick list or camera whitelist exists in this path.
struct CityDry134DynamicAdmission {
    let pinePhysical:CityDry134PinePhysicalSeal
    private let archive:CityTileArchive
    private let scope:CityHeliosAdmission.Scope
    init(archive:CityTileArchive,pinePhysical:CityDry134PinePhysicalSeal)throws {
        guard archive.scope == .qualifiedAsterionObservedSouthX50,archive.scope.extraEnabled,
              archive.matchedCollisionReceipt != nil,archive.archiveHeightBytes==0,archive.tileIDs==CityExpandedScopeSeal.observed134.ids,
              archive.staticCount==446,archive.streetCount==4490 else{throw CityDry134DynamicRegion.Failure.source}
        self.archive=archive;self.pinePhysical=pinePhysical;scope=try .init(archive:archive)
    }
    @MainActor func prepare(_ f:CityAsterionSourceFrame,session:CityVehicleSession,actualArchive:CityTileArchive)throws->CityDry134DynamicProof {
        let s=f.sourceReadout.snapshot,i=f.camera.terrainInput
        guard archive===actualArchive,f.dry134DynamicSourceQualified,f.population==nil,!f.productionAvailable,
              session.snapshot==s,f.camera.pose.physicalOwner==ObjectIdentifier(session),f.sourceReadout.phase == .running,
              f.sourceReadout.physicsQualification == .qualifiedLocalRecovery,f.sourceReadout.physicsTileIDs==session.tileIDs,
              f.sourceReadout.physicsHeightBytes==session.residentHeightBytes else{throw CityDry134DynamicRegion.Failure.source}
        try CityDry134SceneGate.requirePalette(f.palette.words,rawDepth:f.palette.masks.last)
        let role=try CityDry134DynamicRegion.role(x:i.x,z:i.z,owner:f.palette.owner,prior:CityTileGrid.asterionSceneIDs)
        if role == .additionalDry, f.biomeAir != nil{throw CityDry134DynamicRegion.Failure.air}
        let body=try session.dry134CurrentFootprint(scope:scope)
        guard body.snapshot==s,body.owner==f.palette.owner,body.physicalOwner==f.camera.pose.physicalOwner,
              body.resident==f.sourceReadout.physicsTileIDs,body.required.allSatisfy(body.resident.contains) else{throw CityDry134DynamicRegion.Failure.footprint}
        // Existing prior48 source owners remain their existing policy; the
        // additional two owners require exact full original pine-free bins.
        if role == .additionalDry {
            try pinePhysical.requireClearFootprint(body.required,sourceCandidates:body.candidates)
            guard body.allOwnerPineFree else{throw CityDry134PinePhysicalSeal.Failure.candidate}
        }
        return .init(sourceID:f.sourceID,cameraID:f.camera.id,tick:f.tick,owner:f.palette.owner,role:role,footprint:body)
    }
}
/// Immutable source-only proof; no aperture, GPU resource or drawable.
struct CityDry134DynamicProof {
    let sourceID,cameraID:UUID,tick,owner:Int,role:CityDry134DynamicRegion.Role
    let footprint:CityDry134CurrentPhysicalFootprint
    var productionAvailable:Bool{false}
}
/// New route-independent owner construction input. Deliberately cannot
/// contain a CityDry134CameraLedger or raw visual permit.
struct CityDry134DynamicAssets {
    let facades:CityHeliosFacadeSupplement,skyline:CitySkylineVisualResources,appearance:ZxcAppearanceSelectionOwner,decoration:CityAsterionDecorationAssets
    let palmBytes,parkedBytes:Data,pine:CityDry134PineSource,physicalPine:CityDry134PinePhysicalSeal,traffic:CityTrafficMeshArchive
}
/// Independent new current source path: identical core packet and separate
/// actual footprint proof, cannot be confused with recorded route evidence.
struct CityDry134DynamicScenePacket {
    let core:CityDry134SceneSourcePacket,proof:CityDry134DynamicProof
    init(core:CityDry134SceneSourcePacket,proof:CityDry134DynamicProof)throws {
        guard core.sourceID==proof.sourceID,core.cameraID==proof.cameraID,core.tick==proof.tick,core.owner==proof.owner,
              !core.productionAvailable,!core.canEncode,!core.canPresent,!proof.productionAvailable else{throw CityDry134DynamicRegion.Failure.source}
        self.core=core;self.proof=proof
    }
}
#endif
