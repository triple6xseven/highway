import Foundation
#if canImport(CoreGraphics)
import CoreGraphics
#endif
#if canImport(UIKit)
import UIKit
import MetalKit
#endif

// Optional aggregate-only diagnostic labels; callbacks never expose a
// control name, physical identity, touch receipt or coordinate.
enum NativeBindingDiagnosticInput:String,CaseIterable,Sendable {
    case primarySequence, beginGranted, beginNoReceipt, move, ended, cancelled, lostCapture
    case allEnded, layoutInvalidated, staleOrIneligible, surfaceInterrupted
}

// Staged only. The strict restricted ZXC Sport source gate and the separate
// frame/surface gates must qualify before this file is linked into an app.
// This type admits one fixed stock, clear, offline Canyon practice vehicle;
// it cannot choose another vehicle, handling, forecast, route, restored
// state or connection. The existing frame owner contains the sole reducer.
@MainActor
final class ZxcSportTouchBinding {
    enum Failure: Error, Equatable { case unsupportedLab, unavailable }
    private enum Attachment: Equatable { case none, preparing, attached, retired }
    private let owner: GroundedRideFrameAdapter
    private var attachment: Attachment = .none
    private var layoutReady = false
    private var certifiedViewport: CGRect?, certifiedSafe: CGRect?
    // Actual lifecycle evidence, not a second driving phase. Layout loss
    // can suppress the owner's focus without discarding the real stage's
    // focus evidence. Recovery restores eligibility, never playback.
    private var sceneForeground = false
    private var stageFocused = false
    var onDiagnosticInput:((NativeBindingDiagnosticInput)->Void)?

    #if canImport(UIKit)
    private weak var stage: UIView?
    private weak var surface: NativeArrowTouchSurface?
    #endif

    // Explicit isolated candidate capability; default app callers continue
    // using the existing upright platform path and foreground policy.
    init(allowsPracticeBacking: Bool = false, allowsPracticeFlight: Bool = false,
         allowsPracticePureRoll: Bool = false, foregroundGapPolicy: GroundedForwardGapPolicy = .interrupt,
         referenceTrig: PassReferenceTrig = .platform) throws {
        let configuration = try GroundedZxcSportLab.configuration()
        let candidate = try GroundedRideFrameAdapter(vehicleID:GroundedZxcSportLab.vehicleID,
                                                       configuration:configuration, allowsPracticeBacking: allowsPracticeBacking,
                                                       allowsPracticeFlight: allowsPracticeFlight, allowsPracticePureRoll:allowsPracticePureRoll,
                                                       foregroundGapPolicy:foregroundGapPolicy, referenceTrig:referenceTrig)
        let fixedID=GroundedZxcSportLab.vehicleID
        guard StockPassData.profiles.indices.contains(fixedID),
              candidate.vehicleID == fixedID,
              candidate.snapshot.ride.ground.vehicleID == fixedID,
              candidate.vehicleName == StockPassData.profiles[fixedID].name,
              !candidate.vehicleName.isEmpty,
              candidate.snapshot.ride.ground.handling == GroundedZxcSportLab.handling else { throw Failure.unsupportedLab }
        owner = candidate
        // The frame candidate normally starts driving. A UI-bound owner
        // may NOT: certification, actual lifecycle gains and deliberate
        // Resume are separate evidence. Never expose its initial lease.
        owner.backgrounded(); owner.focusLost()
    }

    var snapshot: GroundedRideFrameState { owner.snapshot }
    var vehicleName: String { owner.vehicleName }
    var vehicleID: Int { owner.vehicleID }
    var hasCertifiedLayout: Bool { attachment == .attached && layoutReady && platformStillAttached }
    var frameLease: GroundedFrameLease? { eligible ? owner.frameLease : nil }

    private var eligible: Bool {
        attachment == .attached && layoutReady && sceneForeground && stageFocused && platformStillAttached && platformForeground
    }
    private var platformStillAttached: Bool {
        #if canImport(UIKit)
        guard let stage,let surface,let window=stage.window else { return false }
        guard surface.window === window,surface.superview === stage,
              visible(surface,in:window,interactive:true),
              certifiedViewport == surface.bounds,certifiedSafe == measuredSafe(in:stage,surface:surface,window:window) else { return false }
        return true
        #else
        return attachment == .attached
        #endif
    }
    private var platformForeground: Bool {
        #if canImport(UIKit)
        return UIApplication.shared.applicationState == .active && stage?.window?.windowScene?.activationState == .foregroundActive
        #else
        return sceneForeground
        #endif
    }

    // No implicit gain is supplied by a UIKit notification attached here.
    // The stage presents actual foreground/focus evidence explicitly. A
    // loss closes the captured frame lease; duplicate loss notifications
    // are idempotent and a retired owner cannot be revived by gains.
    func foregrounded() {
        guard attachment != .retired else { return }
        sceneForeground = true
        owner.foregrounded()
        reconcileFocusEligibility()
    }
    func backgrounded() {
        guard attachment != .retired else { return }
        sceneForeground = false; stageFocused = false
        owner.backgrounded(); owner.focusLost()
    }
    func focusGained() {
        guard attachment != .retired else { return }
        stageFocused = true
        reconcileFocusEligibility()
    }
    func focusLost() {
        guard attachment != .retired else { return }
        stageFocused = false; owner.focusLost()
    }
    func pause() {
        guard attachment != .retired else { return }
        owner.pause()
    }
    @discardableResult
    func resume() -> Bool {
        guard eligible else { return false }
        reconcileFocusEligibility()
        return owner.resume()
    }
    // This is the frame owner's fresh reset, not hot Retry/Recover. It
    // remains within exactly the same fixed configuration and does not
    // implicitly resume a paused or interrupted practice session.
    func reset() throws {
        guard eligible else { throw Failure.unavailable }
        try owner.reset()
    }
    func leave() {
        guard attachment != .retired else { return }
        #if canImport(UIKit)
        let oldSurface = surface
        #endif
        retireOwner()
        // Clear our binding first. A synchronous old detach notification
        // now sees retired state and cannot act upon a replacement owner.
        #if canImport(UIKit)
        oldSurface?.detach()
        #endif
    }

    // The renderer/controller captures THIS lease at authentic dispatch.
    // Never call frame with a delayed timestamp retagged to currentLease.
    // A race at scene/layout disappearance cannot advance even before a
    // scheduled lifecycle notification arrives; core still reports an
    // ignored stale callback with its real immutable state.
    func frame(at monotonicSeconds: Double, lease: GroundedFrameLease) -> GroundedRideFrame {
        if owner.frameLease == lease && !eligible {
            if !platformForeground || !sceneForeground { backgrounded() }
            else if !platformStillAttached || !layoutReady { certifyLayout(false) }
            else { focusLost() }
        }
        return owner.frame(at:monotonicSeconds,lease:lease)
    }

    private func reconcileFocusEligibility() {
        if eligible { owner.focusGained() }
        else { owner.focusLost() }
    }
    private func certifyLayout(_ valid: Bool) {
        guard attachment == .attached else { return }
        layoutReady=valid
        if !valid { certifiedViewport=nil; certifiedSafe=nil }
        reconcileFocusEligibility()
    }
    private func retireChangedCoordinateSpace(viewport:CGRect,safe:CGRect) {
        if layoutReady && (certifiedViewport != viewport || certifiedSafe != safe) { certifyLayout(false) }
    }
    private func applyCertification(_ valid:Bool,viewport:CGRect,safe:CGRect) {
        if valid { certifiedViewport=viewport; certifiedSafe=safe }
        certifyLayout(valid)
    }
    private func retireOwner() {
        attachment = .retired; layoutReady=false; sceneForeground=false; stageFocused=false
        certifiedViewport=nil; certifiedSafe=nil
        owner.leave()
        onDiagnosticInput=nil
        #if canImport(UIKit)
        stage=nil; surface=nil
        #endif
    }

    private func prepareAttachment() -> NativeArrowSurfaceHandlers<GroundedFrameLease>? {
        guard attachment == .none else { return nil }
        attachment = .preparing
        // Closures are synchronous on the main/frame owner. They capture
        // this one owner weakly and use ONLY their supplied opaque lease;
        // no UIKit view re-entry or deferred work from inside callbacks.
        // In particular, re-checking current lease is rejection, not
        // substituting a freshly fetched lease into a stale callback.
        return NativeArrowSurfaceHandlers(currentLease:{ [weak self] in self?.frameLease },
            newPrimary:{ [weak self] lease in
                guard let self else { return }
                guard self.accepts(lease) else { self.onDiagnosticInput?(.staleOrIneligible);return }
                self.owner.newPrimarySequence(lease:lease)
                self.onDiagnosticInput?(.primarySequence)
            },begin:{ [weak self] control,point,lease in
                guard let self else { return nil }
                guard self.accepts(lease) else { self.onDiagnosticInput?(.staleOrIneligible);return nil }
                let receipt=self.owner.begin(control,at:point,lease:lease)
                // A nil receipt includes intentional toggle-off, not just
                // refusals. Keep that distinction in the aggregate schema.
                self.onDiagnosticInput?(receipt == nil ? .beginNoReceipt:.beginGranted)
                return receipt
            },move:{ [weak self] receipt,point,over,lease in
                guard let self else { return }
                guard self.accepts(lease) else { self.onDiagnosticInput?(.staleOrIneligible);return }
                self.owner.move(receipt,to:point,over:over,lease:lease)
                self.onDiagnosticInput?(.move)
            },end:{ [weak self] receipt,terminal,point,lease in
                guard let self else { return }
                guard self.accepts(lease) else { self.onDiagnosticInput?(.staleOrIneligible);return }
                self.owner.end(receipt,terminal:terminal,at:point,lease:lease)
                switch terminal {
                case .ended:self.onDiagnosticInput?(.ended)
                case .cancelled:self.onDiagnosticInput?(.cancelled)
                case .lostCapture:self.onDiagnosticInput?(.lostCapture)
                }
            },allEnded:{ [weak self] terminal,lease in
                guard let self else { return }
                guard self.accepts(lease) else { self.onDiagnosticInput?(.staleOrIneligible);return }
                self.owner.allTouchesEnded(terminal:terminal,lease:lease)
                self.onDiagnosticInput?(.allEnded)
            },layoutChanged:{ [weak self] invalidated,lease in
                guard let self else { return }
                guard self.accepts(lease) else { self.onDiagnosticInput?(.staleOrIneligible);return }
                self.owner.layoutChanged(coordinatesInvalidated:invalidated,lease:lease)
                if invalidated { self.onDiagnosticInput?(.layoutInvalidated) }
            },interrupted:{ [weak self] reason in self?.surfaceInterrupted(reason) })
    }
    private func accepts(_ captured: GroundedFrameLease) -> Bool { frameLease == captured }
    private func confirmAttachment(_ actual: Bool) -> Bool {
        guard attachment == .preparing else { return false }
        guard actual else { retireOwner(); return false }
        attachment = .attached; layoutReady=false
        reconcileFocusEligibility()
        return true
    }
    private func surfaceInterrupted(_ reason: NativeArrowSurfaceInterruption) {
        guard attachment == .preparing || attachment == .attached else { return }
        onDiagnosticInput?(.surfaceInterrupted)
        switch reason {
        case .backgrounded: backgrounded()
        case .focusLost,.captureLost: focusLost()
        case .layoutUnavailable: certifyLayout(false)
        case .detached: retireOwner() // called from the view's own detach; never recurse back into the view
        }
    }

    #if canImport(UIKit)
    /// Real UIKit path, one shot. Surface already belongs to stage; prefer
    /// placing it below the unrelated HUD. Failed attachment retires this
    /// object, rather than allowing a stale closure to govern a new view.
    @discardableResult
    func attach(_ controls: NativeArrowTouchSurface, to root: UIView) -> Bool {
        guard let handlers=prepareAttachment() else { return false }
        guard controls !== root,controls.superview === root else { return confirmAttachment(false) }
        stage=root; surface=controls
        let attached=controls.attach(to:root,handlers:handlers)
        return confirmAttachment(attached)
    }

    /// Actual ancestor/safe-area geometry, not user-provided positions or
    /// caller-supplied hit rectangles. Caller identifies the complete
    /// visible sibling chrome plates/action groups (not merely labels).
    /// The fixed surface remains non-interactive until all seven controls
    /// fit the actual safe region without overlap.
    @discardableResult
    func updateLayout(occupiedHUD: [UIView], heading: UIView?) -> Bool {
        guard attachment == .attached,let stage,let surface else { certifyLayout(false); return false }
        // Actual native preview uses max(local,window)+8/12 padding;
        // intersect that measured floor with the actual layout margins.
        guard let window=stage.window,surface.window === window,surface.superview === stage,
              surface.bounds.minX == 0,surface.bounds.minY == 0,
              nearlyEqual(surface.convert(surface.bounds,to:stage),stage.bounds),
              occupiedHUD.count <= NativeArrowSurfaceLayout.obstacleLimit else { return failLayout(surface) }
        guard let safe=measuredSafe(in:stage,surface:surface,window:window) else { return failLayout(surface) }
        // If actual coordinate space/safe insets changed before the
        // surface's own layout callback, do not allow it to ask the old
        // ineligible lease for invalidation and then silently restore it.
        // Retire that epoch now; recertification needs explicit Resume.
        retireChangedCoordinateSpace(viewport:surface.bounds,safe:safe)
        var views=occupiedHUD
        if let heading,!views.contains(where:{ $0 === heading }) { views.append(heading) }
        guard views.count <= NativeArrowSurfaceLayout.obstacleLimit else { return failLayout(surface) }
        // The current real stage uses direct sibling HUD plates and a
        // noninteractive MTKView below them. Requiring every visible
        // non-Metal sibling prevents omission of the very HUD to protect.
        let visibleSiblings=stage.subviews.filter { $0 !== surface && visible($0,in:stage) }
        let metal=visibleSiblings.filter { $0 is MTKView && !$0.isUserInteractionEnabled }
        guard metal.count <= 1,
              metal.allSatisfy({ view in
                  guard let a=stage.subviews.firstIndex(where:{ $0 === view }),
                        let b=stage.subviews.firstIndex(where:{ $0 === surface }) else { return false }
                  return a<b
              }),visibleSiblings.filter({ v in !metal.contains(where:{ $0 === v }) }).allSatisfy({ v in views.contains(where:{ $0 === v }) }) else { return failLayout(surface) }
        var seen=Set<ObjectIdentifier>(), occupied:[CGRect]=[]
        var headBox:CGRect?
        for view in views {
            // Refuse an out-of-stage view, the stage itself, own controls,
            // or an ancestor containing those controls. Hidden real sibling
            // chrome is not an obstacle; invalid visible bounds fail closed.
            guard view !== stage,view !== surface,view.superview === stage,
                  !metal.contains(where:{ $0 === view }),view.window === window else { return failLayout(surface) }
            guard seen.insert(ObjectIdentifier(view)).inserted else { continue }
            guard visible(view,in:stage) else { continue }
            let box=view.convert(view.bounds,to:surface)
            guard valid(box) else { return failLayout(surface) }
            occupied.append(box)
            if view === heading { headBox=box }
        }
        let certified=surface.updateLayout(safe:safe,occupied:occupied,heading:headBox)
        applyCertification(certified,viewport:surface.bounds,safe:safe)
        refreshPresentation()
        return certified
    }
    private func failLayout(_ controls: NativeArrowTouchSurface) -> Bool {
        _ = controls.updateLayout(safe:.zero,occupied:[],heading:nil)
        certifyLayout(false)
        refreshPresentation()
        return false
    }
    private func measuredSafe(in stage:UIView,surface:NativeArrowTouchSurface,window:UIWindow) -> CGRect? {
        let local=stage.safeAreaInsets,outer=window.safeAreaInsets
        let inset=UIEdgeInsets(top:max(local.top,outer.top)+8,left:max(local.left,outer.left)+12,
                              bottom:max(local.bottom,outer.bottom)+8,right:max(local.right,outer.right)+12)
        let safeInStage=stage.layoutMarginsGuide.layoutFrame.intersection(stage.bounds.inset(by:inset))
        guard valid(safeInStage) else { return nil }
        let safe=stage.convert(safeInStage,to:surface)
        return valid(safe) ? safe : nil
    }
    private func visible(_ view: UIView,in root: UIView,interactive:Bool=false) -> Bool {
        var next:UIView?=view
        while let current=next {
            if current.isHidden || current.alpha < 0.01 || (interactive && !current.isUserInteractionEnabled) { return false }
            if current === root { return true }
            next=current.superview
        }
        return false
    }
    private func valid(_ r:CGRect) -> Bool {
        !r.isNull && [r.origin.x,r.origin.y,r.size.width,r.size.height,r.maxX,r.maxY].allSatisfy{ $0.isFinite }
            && r.width>0 && r.height>0
    }
    private func nearlyEqual(_ a:CGRect,_ b:CGRect) -> Bool {
        valid(a) && valid(b) && abs(a.minX-b.minX)<0.5 && abs(a.minY-b.minY)<0.5 &&
            abs(a.maxX-b.maxX)<0.5 && abs(a.maxY-b.maxY)<0.5
    }

    /// Call outside a touch callback, at bounded HUD/state refresh; no
    /// frame-loop UI churn or feedback into the reducer. On Pause/Resume,
    /// interruption, reset, and actual lifecycle transitions, the stage
    /// refreshes this presentation after the owner has updated.
    func refreshPresentation() {
        guard attachment == .attached,let surface else { return }
        let input=owner.snapshot.input
        surface.present(acceptsInput:frameLease != nil,gasLocked:input.gasLocked,
                        gasLockArming:input.gasLockArming,gasLockProgress:input.gasLockProgress)
    }
    #else
    // The actual host reducer/frame composition is tested without UIKit.
    // This synthetic attachment receipt and geometry seam do not exist in
    // the iOS app path. No frame/physics/input behavior is mocked.
    func attachForHostTest(success: Bool = true) -> NativeArrowSurfaceHandlers<GroundedFrameLease>? {
        guard let handlers=prepareAttachment(),confirmAttachment(success) else { return nil }
        return handlers
    }
    @discardableResult
    func certifyLayoutForHostTest(viewport:CGRect,safe:CGRect,occupied:[CGRect],heading:CGRect?) -> Bool {
        guard attachment == .attached else { return false }
        retireChangedCoordinateSpace(viewport:viewport,safe:safe)
        let valid=NativeArrowSurfaceLayout.make(viewport:viewport,safe:safe,occupied:occupied,heading:heading) != nil
        applyCertification(valid,viewport:viewport,safe:safe)
        return valid
    }
    #endif
}
