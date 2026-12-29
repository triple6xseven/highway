import Foundation

/// X32 has no physical-device qualification receipt for this prospective
/// live advanced scene. X31's isolated offscreen device proof, even if it
/// eventually passes, is not that receipt. Neither a compiler result, a
/// source fixture nor a caller's "passed" flag can activate this path.
enum CityAdvancedViewPublicationGate {
    enum Failure:Error,Equatable {case physicalDeviceEvidenceRequired}
    static let productionAvailable=false
    static func requireProductionAdmission()throws {
        throw Failure.physicalDeviceEvidenceRequired
    }
}

#if HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
/// Source-only prospective admission seam, intentionally not a Stage factory
/// or presentation owner. It accepts already-qualified immutable receipts
/// from the existing actual Stage binding and the actual new advanced
/// material/Chase/pose authority. It does not open a second physical session,
/// recalculate a camera/palette/pose, mint a Stage stamp, create a drawable,
/// commit a command, or assert GPU/phone/presentation evidence.
@MainActor final class CityAdvancedViewAdmission {
    typealias Look=ZxcAppearanceSelectionOwner.Snapshot
    typealias Binding=CityStageComposedSourceBinding<Look>

    struct Candidate {
        fileprivate let owner,ticket:UUID
        let frame:Binding.Frame
        fileprivate let source:CityAdvancedClearMaterialFrame
        var stamp:CityStageComposedStamp {frame.stamp}
        // No raw-caller viewport, material, or matrix arguments. Return the
        // exact accepted advanced camera's original GL columns.
        var glClipColumns:[SIMD4<Double>] {source.camera.view.glClip}
        var glViewColumns:[SIMD4<Double>] {source.camera.view.view}
        var glProjectionColumns:[SIMD4<Double>] {source.camera.view.glProjection}
        var material:CityStockTerrainUniforms {source.uniform}
        var look:Look {source.look}
        var productionAvailable:Bool {false}
        fileprivate init(owner:UUID,ticket:UUID,frame:Binding.Frame,source:CityAdvancedClearMaterialFrame) {
            self.owner=owner;self.ticket=ticket;self.frame=frame;self.source=source
        }
    }

    private let id=UUID()
    private weak var stage:CityPracticeStage?
    private weak var binding:Binding?
    private weak var materialOwner:CityAdvancedClearMaterialOwner?
    private var issued:UUID?,consumedReceipt:UUID?,scopeID:UUID?,busy=false,retired=false
    private var cutID=UUID()
    static var productionAvailable:Bool {CityAdvancedViewPublicationGate.productionAvailable}

    init(stage:CityPracticeStage,binding:Binding,materialOwner:CityAdvancedClearMaterialOwner) {
        self.stage=stage;self.binding=binding;self.materialOwner=materialOwner
    }

    /// This method only fails. Do not equate admission of a source snapshot,
    /// actual Apple compilation, or X31 offscreen GPU success with a real
    /// production advanced Chase/device/presentation/lifecycle qualification.
    func prepareForProduction(frame:Binding.Frame,material:CityAdvancedClearMaterialFrame)throws->Candidate? {
        try CityAdvancedViewPublicationGate.requireProductionAdmission()
        return nil
    }

    /// Non-authorizing exact numeric equality, in addition to the opaque
    /// owner/generation checks. Preserve bit identity (including signed zero)
    /// on the camera and material values already computed by their owners.
    private func sameDoubles(_ a:[Double],_ b:[Double])->Bool {
        a.count==b.count && zip(a,b).allSatisfy{$0.0.bitPattern==$0.1.bitPattern}
    }
    private func sameClip(_ a:[SIMD4<Double>],_ b:[SIMD4<Double>])->Bool {
        a.count==4 && b.count==4 && zip(a,b).allSatisfy { p,q in
            (0..<4).allSatisfy{p[$0].bitPattern==q[$0].bitPattern}
        }
    }
    private func sameMaterial(_ a:[SIMD4<Float>],_ b:[SIMD4<Float>])->Bool {
        a.count==16 && b.count==16 && zip(a,b).allSatisfy { p,q in
            (0..<4).allSatisfy{p[$0].bitPattern==q[$0].bitPattern}
        }
    }
    private func sameTerrain(_ a:CityTerrainVisualInput,_ b:CityTerrainVisualInput)->Bool {
        a.tick==b.tick && a.width==b.width && a.height==b.height
            && sameDoubles([a.x,a.z,a.reach],[b.x,b.z,b.reach])
            && sameDoubles(a.eye,b.eye)
            && a.planes.count==6 && b.planes.count==6
            && zip(a.planes,b.planes).allSatisfy{sameDoubles($0.0,$0.1)}
    }
    private func exact(_ frame:Binding.Frame,_ material:CityAdvancedClearMaterialFrame,
                       owner:CityAdvancedClearMaterialOwner,binding:Binding)->Bool {
        let c=material.camera,p=c.pose,stamp=frame.stamp
        // The Stage permit was minted by its actual private factory. The
        // advanced pose receipt exposes inspection-only physical owner
        // identity: two real sessions with identical snapshots still fail.
        guard stamp.bindingID==binding.bindingID,stamp.physicalOwner==p.physicalOwner,
            stamp.snapshot==p.pose.snapshot,stamp.snapshot==frame.snapshot,
            stamp.viewID==c.id,stamp.materialID==material.id,
            frame.eco,frame.reduced,frame.quiet,
            sameTerrain(frame.terrain.input,c.terrainInput),
            sameClip(frame.glClipColumns,c.view.glClip),
            c.view.view.count==4,c.view.projection.count==4,
            sameMaterial(frame.material.vectors,material.uniform.vectors),
            // Both snapshots must be accepted by the SAME actual Ashley
            // owner, not simply carry a matching kit code or generation.
            owner.acceptsLook(frame.look),owner.acceptsLook(material.look)
        else{return false}
        return true
    }
    private func sourceCurrent(_ frame:Binding.Frame,_ receipt:CityAdvancedClearMaterialFrame,
                               binding:Binding,owner:CityAdvancedClearMaterialOwner)->Bool {
        // Keep these synchronous scoped reads separate. Neither binding nor
        // material owner may be recursively re-entered while its own read
        // guard is busy, including inside component prepare callbacks.
        let cut=cutID
        guard !retired,self.binding === binding,self.materialOwner === owner,
            binding.current(frame),exact(frame,receipt,owner:owner,binding:binding)
        else{return false}
        let result=try? owner.withAccepted(receipt){ accepted in
            accepted.id==receipt.id && self.exact(frame,accepted,owner:owner,binding:binding)
        }
        // Actual Stage acceptance closure may have revoked the frame or
        // appearance during a callback. Revalidate after the typed read.
        return result==true && cutID==cut && !retired && self.binding === binding
            && self.materialOwner === owner && binding.current(frame)
            && exact(frame,receipt,owner:owner,binding:binding)
    }

    /// Only a source-qualified candidate for an isolated encoder gate.
    /// Currently the real Stage cannot mint the required advanced
    /// camera/material stamp. A missing typed source is therefore nil, never
    /// supplied using a legacy receipt or a controlled host fixture in app.
    /// A failed source attempt invalidates the previous local candidate;
    /// re-entrant attempts refuse without mutating the current read.
    func prepare(frame:Binding.Frame,material:CityAdvancedClearMaterialFrame)throws->Candidate? {
        guard !busy,!retired,let stage,let binding,let materialOwner else{return nil}
        busy=true;defer{busy=false}
        issued=nil
        // One local qualification candidate per actual Stage receipt,
        // including same-clock retry. A new accepted Stage camera/receipt
        // is required to attempt another shared pass.
        guard consumedReceipt != frame.stamp.receiptID else{return nil}
        let token=UUID(),cut=cutID
        let prepared:Candidate??=try stage.withAcceptedComposedSource(binding:binding,frame:frame){ actual in
            guard self.sourceCurrent(actual,material,binding:binding,owner:materialOwner) else{return nil}
            return Candidate(owner:self.id,ticket:token,frame:actual,source:material)
        }
        guard !retired,cutID==cut,self.stage===stage,self.binding===binding,self.materialOwner===materialOwner,
            let result=prepared ?? nil else{return nil}
        consumedReceipt=result.stamp.receiptID;issued=token
        return result
    }

    /// The Stage's existing private acceptance guard is held for the whole
    /// qualification preparation/encoding closure. No actual commit/present
    /// in this closure. The read-only current() capability expires at scope
    /// end even if captured by a caller. Check before opening the single
    /// shared pass, between/after components, and immediately at return.
    /// Root remains solely responsible for discarding any failed private
    /// command; this owner cannot infer MetalFlight or terminal success.
    func withAccepted<T>(_ candidate:Candidate,
                         _ encode:@MainActor (Binding,Candidate,@MainActor ()->Bool)throws->T)throws->T? {
        guard !busy,!retired,candidate.owner==id,issued==candidate.ticket,
            let stage,let binding,let materialOwner else{return nil}
        let scope=UUID()
        busy=true;scopeID=scope
        // Any actual encode attempt consumes its candidate, success or
        // throw. Never authorize a retry from an already-used receipt.
        defer{issued=nil;scopeID=nil;busy=false}
        let result:T??=try stage.withAcceptedComposedSource(binding:binding,frame:candidate.frame){ actual in
            @MainActor func current()->Bool {
                guard self.busy,self.scopeID==scope,self.issued==candidate.ticket,
                    !self.retired,self.stage===stage,self.binding===binding,self.materialOwner===materialOwner
                else{return false}
                return self.sourceCurrent(actual,candidate.source,binding:binding,owner:materialOwner)
                    && self.scopeID==scope && self.issued==candidate.ticket
            }
            guard current() else{return nil}
            let value=try encode(binding,candidate,current)
            return current() ? value:nil
        }
        return result ?? nil
    }
    /// Immediate revocation, including during an in-progress qualification
    /// callback. Does NOT finish a source owner, alter physics, clear the
    /// Stage's real submitted resource retention, or acknowledge a drawable.
    func invalidate() {issued=nil;scopeID=nil;cutID=UUID()}
    func retire() {retired=true;invalidate();stage=nil;binding=nil;materialOwner=nil}
}
#endif
