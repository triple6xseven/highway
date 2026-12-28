#if canImport(UIKit) && canImport(Metal) && HIGHWAY_CITY_STAGE_METAL && HIGHWAY_CITY_CHASE_VIEW
import UIKit
import Metal
import QuartzCore

/// Observable facts for the existing application coordinator. No claim of
/// physical handset FPS, full City parity, or a displayed frame merely from
/// a successful command submission or terminal callback.
@MainActor final class CityPracticeStageAdapter {
    enum Issue:Equatable {
        case invalidAttachment,layoutUnavailable,metalUnavailable,materialUnavailable,stageUnavailable
        case drawableUnavailable,gpuFailed,invalidReceipt,cleanupBlocked
    }
    enum Event {
        case layoutCertified(Bool),readout(CityStageReadout),issue(Issue)
        case submitted(CityStageCommandIdentity),completed(CityStageCommandCompletion),presented(CityStageDrawablePresentation)
        case drained(CityStageDrainReceipt)
    }
    enum Failure:Error {case unavailableResources,unavailableMetal}
    private struct Libraries {
        let device:MTLDevice,queue:MTLCommandQueue,ground:MTLLibrary,palm:MTLLibrary,vehicle:MTLLibrary
    }
    private let stage:CityPracticeStage
    private var libraries:Libraries?
    private let textureFolder,baseURL,sidecarURL:URL
    let surface:CityPracticeSurface
    let controls=NativeArrowTouchSurface(frame:.zero)
    private weak var root:UIView?
    private var attached=false,focusGranted=false,closing=false
    private var layout:CityPracticeLayout?,depth:MTLTexture?,configuredExtent:CityPracticeDrawableExtent?
    private var installedOwner:UUID?
    private var resetView=true,previousTimestamp:Double?
    private var frames=CityPracticeFrameEvents()
    private var lastIssue:Issue?
    private var lastReadout:CityStageReadout?
    private var reporting:Bool=false
    private let onEvent:(Event)->Void
    private lazy var input=CityPracticeInputBinding(eligible:{[weak self] in self?.inputEligible==true},interrupted:{[weak self] reason,run in self?.surfaceInterrupted(reason,run:run)})

    /// The caller loads the actual compiled owner Metal libraries from its
    /// explicit candidate build. The original, sealed package and existing
    /// stock car resources are located in the *real* app bundle, never a
    /// synthetic oracle, browser, or caller-provided pose/material data.
    init(bundle:Bundle,liveMaterialQualification:CityStageLiveQualification,device:MTLDevice,groundLibrary:MTLLibrary,palmLibrary:MTLLibrary,vehicleLibrary:MTLLibrary,onEvent:@escaping (Event)->Void)throws {
        guard groundLibrary.device===device,palmLibrary.device===device,vehicleLibrary.device===device,
              let queue=device.makeCommandQueue() else{throw Failure.unavailableMetal}
        let resources=try CityPracticeResourceBundle.locate(in:bundle)
        guard let base=bundle.url(forResource:"ZxcMobile",withExtension:"json"),
              let sidecar=bundle.url(forResource:"ZxcMobile.materials",withExtension:"json") else{throw Failure.unavailableResources}
        stage=try CityPracticeStage.open(resources.stageAssets,liveMaterialQualification:liveMaterialQualification)
        libraries = .init(device:device,queue:queue,ground:groundLibrary,palm:palmLibrary,vehicle:vehicleLibrary)
        textureFolder=resources.textureFolder;baseURL=base;sidecarURL=sidecar
        surface=CityPracticeSurface(device:device);self.onEvent=onEvent
    }
    var readout:CityStageReadout {stage.readout}
    var activeRun:CityStageRun? {frames.run}
    var layoutCertified:Bool {
        guard attached,!closing,let root,let layout else{return false}
        return layout.stillAttached(root:root,surface:surface,controls:controls)
    }
    /// Read-only preparation receipt for the developer's independent UI gate.
    /// No drawable submission/presentation or readiness of the whole City is implied.
    var preparedDrawableOwner:UUID? {
        guard actualFocus,layoutCertified,let layout,let depth,let lib=libraries,
              configuredExtent==layout.extent,depth.width==layout.extent.width,depth.height==layout.extent.height,
              depth.device===lib.device,surface.metalLayer.device===lib.device,
              surface.metalLayer.drawableSize==CGSize(width:CGFloat(depth.width),height:CGFloat(depth.height)) else{return nil}
        return installedOwner
    }
    var resourcesDrained:Bool {frames.drained && libraries==nil && depth==nil && surface.superview==nil && controls.superview==nil}
    private var actualFocus:Bool {
        guard focusGranted,!closing,let root,let window=root.window,!root.isHidden,root.alpha>=0.01 else{return false}
        return UIApplication.shared.applicationState == .active && window.windowScene?.activationState == .foregroundActive
    }
    private var inputEligible:Bool {actualFocus && layoutCertified && installedOwner != nil && stage.readout.phase == .running}
    private func emit(_ event:Event) {
        // Synchronous immutable observations; the enclosing coordinator may
        // schedule subsequent effects after returning. No onEvent reentry
        // into a partially committed app operation.
        guard !reporting else{return};reporting=true;onEvent(event);reporting=false
    }
    private func issue(_ value:Issue) {if lastIssue != value {lastIssue=value;emit(.issue(value))}}
    private func reportReadout(){let value=stage.readout;if lastReadout != value {lastReadout=value;emit(.readout(value))}}
    private func refreshControls(){controls.present(acceptsInput:input.currentLease != nil,gasLocked:input.gasLocked,gasLockArming:input.gasLockArming,gasLockProgress:input.gasLockProgress)}

    /// The existing coordinator owns the root and attaches/pins both views
    /// as full-size direct siblings (Metal below controls, HUD above).
    @discardableResult func attach(to root:UIView)->Bool {
        guard !reporting,!closing,!attached,self.root==nil,surface.superview===root,controls.superview===root,
              let a=root.subviews.firstIndex(where:{$0===surface}),let b=root.subviews.firstIndex(where:{$0===controls}),a<b,
              let handlers=input.handlers() else{issue(.invalidAttachment);return false}
        self.root=root
        guard input.confirmAttachment(controls.attach(to:root,handlers:handlers))else{issue(.invalidAttachment);return false}
        attached=true;reportReadout();return true
    }
    /// A loss edge is authoritative even when the OS touch observer happened
    /// to have no contacts. A focus gain restores eligibility only; explicit
    /// user Resume must create the next actual stage+input run.
    func setFocused(_ value:Bool) {
        guard !reporting,!closing else{return};focusGranted=value
        if !actualFocus {pause(reason:.focusLost)}else{refreshControls()}
    }
    @discardableResult func certifyLayout(occupiedHUD:[UIView],heading:UIView?)->Bool {
        guard !reporting,!closing,attached,let root,
              let next=CityPracticeLayout.measure(root:root,surface:surface,controls:controls,occupiedHUD:occupiedHUD,heading:heading) else {
            if !reporting && !closing {invalidateLayout()};return false
        }
        let old=layout != nil
        if let prior=layout,prior != next {pause(reason:.focusLost);layout=nil}
        guard controls.updateLayout(safe:next.safe,occupied:next.obstacles,heading:next.heading),attached,!closing else{invalidateLayout();return false}
        layout=next
        // Preparation is paused-only and performs NO drawable acquisition or
        // present. Do heavy initial resource admission before the user's real
        // Resume, using the actual zero-time original camera/material sample.
        if actualFocus,frames.run==nil,frames.pending==nil,case .paused = stage.readout.phase {
            _=prepareDrawable()
        }
        if !old {emit(.layoutCertified(true))};refreshControls();return true
    }
    private func invalidateLayout() {
        let old=layout != nil;layout=nil;pause(reason:.focusLost)
        _=controls.updateLayout(safe:.zero,occupied:[],heading:nil)
        if old {emit(.layoutCertified(false))};issue(.layoutUnavailable);refreshControls()
    }
    private func surfaceInterrupted(_ reason:NativeArrowSurfaceInterruption,run captured:CityStageRun?) {
        let wasCertified=layout != nil
        if reason == .detached {attached=false;layout=nil}
        if reason == .layoutUnavailable {layout=nil}
        guard !closing else{return}
        let actualLoss = !actualFocus || !layoutCertified
        if let current=frames.run,captured==current || actualLoss {_=stage.pause(run:current,reason:.focusLost);revokeRun()}
        else if frames.run==nil {input.revoke()}
        // An old token cannot pause a new actual stage run unless the current
        // real attachment/focus independently proves that it must stop.
        refreshControls();reportReadout()
        if wasCertified && layout==nil {emit(.layoutCertified(false))}
        if reason == .detached {issue(.invalidAttachment)}
        if reason == .layoutUnavailable {issue(.layoutUnavailable)}
    }
    private func revokeRun() {input.revoke();frames.stop();previousTimestamp=nil}
    func pause(reason:CityStagePause = .user) {
        guard !reporting,!closing else{return}
        if let run=frames.run {_=stage.pause(run:run,reason:reason)}
        revokeRun();refreshControls();reportReadout()
    }
    private func fail(_ value:Issue) {pause(reason:.user);issue(value)}
    private func observeStageFailure() {
        if stage.readout.phase == .paused(.materialUnavailable) {revokeRun();refreshControls();reportReadout();issue(.materialUnavailable)}
        else{fail(.stageUnavailable)}
    }
    private func prepareDrawable()->Bool {
        guard !closing,actualFocus,layoutCertified,let layout,let lib=libraries,frames.pending==nil,frames.run==nil else{return false}
        guard case .paused = stage.readout.phase else{return false}
        guard stage.readout.phase != .paused(.materialUnavailable) else{issue(.materialUnavailable);return false}
        if configuredExtent != layout.extent || depth==nil {
            guard let target=surface.configure(layout.extent,device:lib.device) else{issue(.metalUnavailable);return false}
            depth=target;configuredExtent=layout.extent
        }
        if installedOwner != nil {return true}
        do {
            guard let state=try stage.frame(reducedMotion:true),
                  let view=try stage.sampleLiveChase(state,displaySeconds:0,resetView:true,width:layout.extent.width,height:layout.extent.height),
                  view.readout==stage.readout,view.material.viewID==view.viewID,view.material.tick==view.readout.snapshot.ticks,
                  view.width==layout.extent.width,view.height==layout.extent.height,
                  let owner=try stage.installLiveChaseMetal(view,device:lib.device,queue:lib.queue,groundLibrary:lib.ground,palmLibrary:lib.palm,
                     vehicleLibrary:lib.vehicle,textureFolder:textureFolder,baseURL:baseURL,sidecarURL:sidecarURL,drawableLayer:surface.metalLayer) else{observeStageFailure();return false}
            installedOwner=owner;resetView=false;return true
        }catch {observeStageFailure();return false}
    }
    @discardableResult func resume()->CityStageRun? {
        guard !reporting,!closing,frames.run==nil,prepareDrawable() else{return nil}
        do {
            let run=try stage.resume()
            guard input.start(run),frames.start(run) else{_=stage.pause(run:run,reason:.focusLost);revokeRun();refreshControls();reportReadout();return nil}
            previousTimestamp=nil;lastIssue=nil;refreshControls();reportReadout();return run
        }catch{observeStageFailure();return nil}
    }
    /// Explicit stock restart from actual paused/refused phase. No running
    /// reset preservation or arbitrary pose. Never allocate a new GPU pair
    /// while an old actual command remains outstanding.
    @discardableResult func restart()->Bool {
        guard !reporting,!closing,actualFocus,layoutCertified,frames.run==nil,frames.pending==nil else{return false}
        do {try stage.restart();installedOwner=nil;resetView=true;revokeRun();lastIssue=nil
            reportReadout();return prepareDrawable()
        }catch{observeStageFailure();return false}
    }

    /// Called by the enclosing coordinator's ONE real CADisplayLink using its
    /// immutable current run and actual monotonic timestamp; never from draw.
    /// A valid first callback has zero elapsed seconds. The actual stage
    /// rejects reversed/invalid/overlong time; do not clamp or catch up.
    func advance(at timestamp:Double,run captured:CityStageRun) {
        guard !reporting,!closing,frames.run==captured else{return}
        guard inputEligible,input.currentLease==captured else{pause(reason:.focusLost);return}
        guard let layout,let target=depth,let owner=installedOwner,configuredExtent==layout.extent else{fail(.layoutUnavailable);return}
        let elapsed:Double
        if !timestamp.isFinite || timestamp<0 {elapsed = .nan}
        else{elapsed=previousTimestamp.map{timestamp-$0} ?? 0}
        previousTimestamp=timestamp
        guard let step=stage.advance(seconds:elapsed,run:captured,sampleInput:{try self.input.sample(run:captured)}) else{fail(.stageUnavailable);return}
        refreshControls()
        // Report actual owner stop/committed partial progress; never inject
        // a visual sample or synthetic resume when physics refused a tick.
        guard step.readout.phase == .running else{revokeRun();refreshControls();reportReadout();return}
        do {
            guard let state=try stage.frame(reducedMotion:true),
                  let view=try stage.sampleLiveChase(state,displaySeconds:elapsed,resetView:resetView,width:layout.extent.width,height:layout.extent.height),
                  view.readout==step.readout,view.material.viewID==view.viewID,view.material.tick==step.readout.snapshot.ticks,
                  view.width==layout.extent.width,view.height==layout.extent.height else{observeStageFailure();return}
            resetView=false
            // Source camera/material time advances once for every admitted
            // callback, independent of GPU pressure. Do NOT retain a stale
            // frame, poll, catch up material time later, or acquire a second
            // drawable while the actual old command remains in flight.
            guard frames.pending==nil else{return}
            guard let submission=try stage.submitLiveChaseDrawable(view,layer:surface.metalLayer,depthTexture:target,
                    completion:{[weak self] terminal in Task { @MainActor in self?.receive(terminal) }},
                    presented:{[weak self] displayed in Task { @MainActor in self?.receive(displayed) }}) else{observeStageFailure();return}
            let identity=submission.commandIdentity
            guard identity.materialID==view.material.id,
                  frames.submitted(identity,run:captured,ownerID:owner,viewID:view.viewID,tick:view.readout.snapshot.ticks) else{fail(.invalidReceipt);return}
            lastIssue=nil;emit(.submitted(identity))
        }catch CityStageError.gpuBusy {return}
        catch CityStageError.drawableUnavailable {issue(.drawableUnavailable)}
        catch {observeStageFailure()}
    }
    private func receive(_ terminal:CityStageCommandCompletion) {
        guard let actual=frames.complete(terminal) else{return}
        if let value=actual.completion{emit(.completed(value))}
        if let shown=actual.presented{emit(.presented(shown))}
        if actual.currentRun && !terminal.completed && !closing {fail(.gpuFailed)}
    }
    private func receive(_ presentation:CityStageDrawablePresentation) {
        if let actual=frames.presented(presentation){emit(.presented(actual))}
    }
    /// The existing stage coordinator must stop its real scheduler first and
    /// retain this adapter/slot until the matching actual asynchronous drain.
    /// The stage exclusively retires physics and GPU owners; only then we
    /// detach the layer/depth and release our queue/library references.
    @discardableResult func beginRetire()->UUID? {
        guard !reporting,!closing,frames.beginClosing() else{return nil}
        closing=true;focusGranted=false;input.retire();controls.detach();layout=nil;previousTimestamp=nil
        refreshControls()
        do {
            let id=try stage.beginRetire{[self] receipt in self.finishDrain(receipt)}
            guard frames.bindClose(id) else{issue(.cleanupBlocked);return nil};return id
        }catch{issue(.cleanupBlocked);return nil}
    }
    private func finishDrain(_ receipt:CityStageDrainReceipt) {
        let state=stage.readout
        guard closing,state.phase == .retired,state.physicsHeightBytes==0,state.visualHeightBytes==0,frames.drain(receipt) else{issue(.cleanupBlocked);return}
        depth=nil;configuredExtent=nil;installedOwner=nil;libraries=nil;surface.detachAfterDrain();controls.removeFromSuperview()
        attached=false;root=nil;emit(.drained(receipt))
    }
}
#endif
