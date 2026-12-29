import Foundation

/// Authenticated immutable original source facts. These are the original
/// full-world Points and FULL combined player optical mesh (including kind0
/// halo geometry). Never derive either sphere from scoped draw rows, the
/// 903-vertex sidecar subset, camera distance or the current damaged lights.
/// tests/source-stock-contract.mjs independently reconstructs them from the
/// pinned original Three r187 geometry/material and checks exact bytes.
enum CityX33StockPlayerSource {
    static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6"
    static let sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let artRevision="2bb35b1ea71b80acae63d5effbf8e616adc08274"
    static let baseSHA256="3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca"
    static let sidecarSHA256="26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd"
    static let glowPositionSHA256="58bbf9056b922a3e188138455eb7cbade7757d02a5d69770d723fa5e6bc4a1eb"
    static let opticalPositionSHA256="903730b22f221a31a07f8ee8182110c05b2e738bd11e901535b7266c5a198eea"
    static let glowCenter=SIMD3<Double>(-0.01300048828125,30.118191719055176,0.00048828125)
    static let opticalCenter=SIMD3<Double>(0,0.9126139283180237,0.019661664962768555)
    static let glowRadius=1495.1732046869456,opticalRadius=2.4088959782697184
    static let stockPaint=SIMD4<Float>(0.5394794890033748,0.5972017883558645,0.6866853124288864,1)
    static let stockRim=SIMD4<Float>(1,1,1,1)
    static let paneRange=0..<2736,coverRange=2736..<4392
    // Actual source interleaves left/right glass and covers. The grouped
    // immutable sidecar can recover that exact original order after the
    // deliberately omitted 24 halo indices. Verified all 4392 corners.
    static let opticalIndexRuns=[0..<1968,2736..<3564,1968..<2736,3564..<4392]
}

enum CityX33TransparentOrderError:Error,Equatable {case stale,nested,retired,unprimed,foreign,invalidSource,ambiguous}

/// The exact pure source comparison. Three's projectObject uses Vector4
/// .applyMatrix4(...).applyMatrix4(GLClip).z WITHOUT perspective division.
/// Both actual source objects share groupOrder/renderOrder zero. The actual
/// renderer sorts descending clip Z; an exact/ambiguous tie would need real
/// source object creation IDs not present in the native scene. Fail closed.
private enum CityX33TransparentSourceMath {
    struct Result {let glowZ,opticalZ:Double;let order:CityX33TransparentOrder}
    static func project(_ clip:[SIMD4<Double>],_ model:[SIMD4<Double>])throws->Result {
        guard clip.count==4,model.count==4,(clip+model).allSatisfy({q in (0..<4).allSatisfy{q[$0].isFinite && abs(q[$0])<=1e8}}),
              model[0].w==0,model[1].w==0,model[2].w==0,model[3].w==1 else{throw CityX33TransparentOrderError.invalidSource}
        func mul(_ a:[SIMD4<Double>],_ x:SIMD4<Double>)->SIMD4<Double>{a[0]*x.x+a[1]*x.y+a[2]*x.z+a[3]*x.w}
        let glow=CityX33StockPlayerSource.glowCenter,optic=CityX33StockPlayerSource.opticalCenter
        let g=mul(clip,SIMD4(glow.x,glow.y,glow.z,1)).z
        let o=mul(clip,mul(model,SIMD4(optic.x,optic.y,optic.z,1))).z
        guard g.isFinite,o.isFinite else{throw CityX33TransparentOrderError.invalidSource}
        // Bounded uncertainty around an actual tie; no arbitrary stable
        // order or sort by material ID/distance/selected glow points.
        guard abs(g-o)>1e-8*max(1,max(abs(g),abs(o))) else{throw CityX33TransparentOrderError.ambiguous}
        return .init(glowZ:g,opticalZ:o,order:g>o ? .glowThenOptics:.opticsThenGlow)
    }
}

#if HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && (HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE || HIGHWAY_X33_TRANSPARENT_ORDER_HOST_ONLY)
/// Separate original sort provenance owner, not a second material, look,
/// camera, pose, physical or renderer owner. Prime with the FIRST actual
/// accepted no-damage source material before async GPU allocation if needed.
/// This computes no frame, command, upload, sort or presentation authority.
@MainActor final class CityX33TransparentOrderOwner {
    private weak var materialOwner:CityAdvancedClearMaterialOwner?
    private struct Warm:Equatable {let physicalOwner:ObjectIdentifier;let continuity:UUID}
    private var warm:Warm?,busy=false,retired=false
    init(materialOwner:CityAdvancedClearMaterialOwner){self.materialOwner=materialOwner}
    private func key(_ actual:CityAdvancedClearMaterialFrame)->Warm {.init(physicalOwner:actual.camera.pose.physicalOwner,continuity:actual.camera.sourceContinuity)}
    private func qualifyInitial(_ actual:CityAdvancedClearMaterialFrame)throws->Warm {
        let s=actual.camera.pose.pose.snapshot
        guard actual.camera.presentationIndex==0,actual.camera.displaySeconds==0,
              s.streetHistory.total==0,s.streetHistory.revision==0,s.streetHistory.active.isEmpty else{throw CityX33TransparentOrderError.unprimed}
        return key(actual)
    }
    /// Original Points geometry boundingSphere is computed once from ALL
    /// unchanged initial positions (Three cache, never invalidated by Y
    /// -4000 impact sentinel). We may seal that provenance before the first
    /// actual GPU draw, not from an arbitrary later/damaged read.
    func prime(_ requested:CityAdvancedClearMaterialFrame)throws {
        guard !busy else{throw CityX33TransparentOrderError.nested};guard !retired else{throw CityX33TransparentOrderError.retired}
        guard let owner=materialOwner else{throw CityX33TransparentOrderError.stale}
        busy=true;defer{busy=false}
        guard let receipt=try owner.withAccepted(requested,{try qualifyInitial($0)})else{throw CityX33TransparentOrderError.stale}
        guard warm==nil || warm==receipt else{throw CityX33TransparentOrderError.foreign}
        warm=receipt
    }
    private func acceptedOrder(_ requested:CityAdvancedClearMaterialFrame,expectedLook:ZxcAppearanceSelectionOwner.Snapshot,
                               current:@MainActor ()->Bool)throws->CityX33TransparentOrder {
        guard !busy else{throw CityX33TransparentOrderError.nested};guard !retired else{throw CityX33TransparentOrderError.retired}
        guard let owner=materialOwner else{throw CityX33TransparentOrderError.stale}
        busy=true;defer{busy=false}
        guard current(),owner.acceptsLook(expectedLook),owner.acceptsLook(requested.look) else{throw CityX33TransparentOrderError.stale}
        // current() itself asks the actual X32 material authority. Keep it
        // outside that owner's read scope rather than recursively enter it.
        let result=try owner.withAccepted(requested){actual -> (Warm,CityX33TransparentOrder) in
            guard actual.id==requested.id,owner.acceptsLook(actual.look),owner.acceptsLook(expectedLook) else{throw CityX33TransparentOrderError.stale}
            let identity=key(actual)
            if let warm {guard warm==identity else{throw CityX33TransparentOrderError.foreign}}
            else {_ = try qualifyInitial(actual)}
            // Actual accepted advanced pose supplies original CLOSED stock
            // sprung transform for optical geometry; no caller raw matrix.
            let m=actual.camera.pose.pose.sprung
            let cols=[SIMD4(m.right.x,m.right.y,m.right.z,0),SIMD4(m.up.x,m.up.y,m.up.z,0),SIMD4(m.back.x,m.back.y,m.back.z,0),SIMD4(m.position.x,m.position.y,m.position.z,1)]
            let answer=try CityX33TransparentSourceMath.project(actual.camera.view.glClip,cols)
            return (identity,answer.order)
        }
        guard let (identity,order)=result,current(),owner.acceptsLook(expectedLook),owner.acceptsLook(requested.look)else{throw CityX33TransparentOrderError.stale}
        warm=identity // successful first scope may prime lazily
        return order
    }
    /// Called only within the actual X32 candidate's live scoped admission.
    /// No raw sort inputs, synthetic stock look, immutable "passed" flags
    /// or qualification of other omitted transparent scene families.
    #if HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE
    func prepare(accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool)throws->CityX33TransparentOrder {
        let material=accepted.materialFrameForPlayer
        guard accepted.stamp.viewID==material.camera.id,accepted.stamp.materialID==material.id,
              accepted.stamp.physicalOwner==material.camera.pose.physicalOwner,
              accepted.stamp.snapshot==material.camera.pose.pose.snapshot,accepted.frame.eco,accepted.frame.reduced,accepted.frame.quiet else{throw CityX33TransparentOrderError.foreign}
        return try acceptedOrder(material,expectedLook:accepted.look,current:current)
    }
    #endif
    func retire()throws {guard !busy else{throw CityX33TransparentOrderError.nested};retired=true;warm=nil;materialOwner=nil}
    #if HIGHWAY_X33_TRANSPARENT_ORDER_HOST_ONLY
    // Actual typed camera/material authority only, for isolated host tests.
    // Does not expose a production alternative candidate/Stage gate.
    func withActualMaterialForHost(_ material:CityAdvancedClearMaterialFrame,look:ZxcAppearanceSelectionOwner.Snapshot,current:@MainActor ()->Bool={true})throws->CityX33TransparentOrder {
        try acceptedOrder(material,expectedLook:look,current:current)
    }
    #endif
}
#endif

#if HIGHWAY_X33_TRANSPARENT_ORDER_HOST_ONLY
// Independent raw original source evidence, never runtime authority.
enum CityX33TransparentSourceHost {
    static func measure(clip:[SIMD4<Double>],model:[SIMD4<Double>])throws->(glowZ:Double,opticalZ:Double,order:CityX33TransparentOrder){
        let r=try CityX33TransparentSourceMath.project(clip,model);return(r.glowZ,r.opticalZ,r.order)
    }
}
#endif
