import Foundation

/// Inactive developer-only *physics* adapter. It owns the actual advanced
/// stage and the existing input/event reducers; no UIKit surface, camera,
/// renderer installation, drawable submission or source state import.
/// A future visual adapter must independently qualify and own that path.
@MainActor final class CityQualifiedRecoveryAdapter {
    enum Failure:Error,Equatable {case invalidStage,ineligible,invalidTransition,terminalPending}
    struct State:Equatable {
        let readout:CityStageReadout
        let activeRun,inputLease:CityStageRun?
        let pendingTerminal:CityStageCommandIdentity?
        let focused,attached,retired:Bool
        let liveTouchCount:Int
        let gasLocked:Bool
        let canResume:Bool
    }
    private let stage:CityPracticeStage
    private var events=CityPracticeFrameEvents()
    private var previousTimestamp:Double?
    private var focused=false,attached=false,retired=false
    private lazy var input=CityPracticeInputBinding(eligible:{[weak self] in self?.eligible==true},interrupted:{[weak self] reason,run in self?.interrupted(reason,run:run)})

    private init(stage:CityPracticeStage)throws {
        guard stage.readout.physicsQualification == .qualifiedLocalRecovery,
              stage.readout.phase == .paused(.initial),Self.unavailable(stage.readout.visualAvailability) else{throw Failure.invalidStage}
        self.stage=stage
    }
    /// Real explicit advanced selection; never called from the existing
    /// legacy app adapter or any shipping project. Independently sealed
    /// package bytes are re-authenticated by the actual stage owners.
    #if canImport(CryptoKit)
    static func open(legacy:CityPracticeResourceBundle,advanced:CityPracticeAdvancedResourcesV1)throws->CityQualifiedRecoveryAdapter {
        let assets=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        return try .init(stage:CityPracticeStage.openQualifiedLocalRecovery(legacy.stageAssets,recoveryAssets:assets))
    }
    #endif
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    static func openForHost(legacy:CityPracticeResourceBundle,advanced:CityPracticeAdvancedResourcesV1,start:CitySessionStart = .orbital,
                            streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping (Data)throws->String)throws->CityQualifiedRecoveryAdapter {
        let assets=CityStageQualifiedRecoveryAssets(world:advanced.terrainWest,trafficRegistry:advanced.trafficRegistry)
        return try .init(stage:CityPracticeStage.openQualifiedLocalRecoveryForHost(legacy.stageAssets,recoveryAssets:assets,start:start,streamDigest:streamDigest,digest:digest))
    }
    #endif
    private static func unavailable(_ value:CityStageVisualAvailability)->Bool {
        value == .unavailableAdvancedDynamics || value == .unavailableOutsideQualifiedZone
    }
    private var eligible:Bool {
        attached && focused && !retired && stage.readout.phase == .running && Self.unavailable(stage.readout.visualAvailability)
    }
    private var canResume:Bool {
        guard attached,focused,!retired,events.run==nil,events.pending==nil,input.run==nil,
              Self.unavailable(stage.readout.visualAvailability) else{return false}
        switch stage.readout.phase {case .paused(.materialUnavailable):return false;case .paused:return true;default:return false}
    }
    var state:State {
        .init(readout:stage.readout,activeRun:events.run,inputLease:input.currentLease,pendingTerminal:events.pending,
              focused:focused,attached:attached,retired:retired,liveTouchCount:input.liveCount,gasLocked:input.gasLocked,canResume:canResume)
    }
    /// The caller's actual control transport owns surface geometry and
    /// attachment. This adapter cannot invent a UIKit attachment, focus
    /// or visible frame; it only consumes an explicit confirmed input lease.
    func handlers()->NativeArrowSurfaceHandlers<CityStageRun>? {
        guard !retired,!attached else{return nil}
        return input.handlers()
    }
    @discardableResult func confirmAttachment(_ actual:Bool)->Bool {
        guard !retired,!attached,input.confirmAttachment(actual)else{return false}
        attached=true;return true
    }
    func setFocused(_ value:Bool) {
        guard !retired else{return};focused=value
        if !value {if let run=events.run{_=stage.pause(run:run,reason:.focusLost)};cut()}
        // Focus gain restores eligibility only; never resume automatically.
    }
    private func interrupted(_ reason:NativeArrowSurfaceInterruption,run captured:CityStageRun?) {
        guard !retired else{return}
        if reason == .detached{attached=false}
        // All genuine surface interruptions retire this explicit external
        // eligibility, including invalidated layout/capture. The caller
        // must independently recertify geometry/focus; an old touch UP
        // or explicit Resume cannot itself restore attachment eligibility.
        focused=false
        if let run=events.run,run==captured || !attached || !focused {
            _=stage.pause(run:run,reason:.focusLost);cut()
        }else if events.run==nil {cut()}
    }
    /// Single explicit cut after a real stage transition. Keep the reducer
    /// object: stop() retires run/display observations while retaining the
    /// exact pending terminal; replacing it would lose old-flight custody.
    private func cut() {input.revoke();events.stop();previousTimestamp=nil}
    private func current(_ request:CityStageRun)->Bool {eligible && events.run==request && input.currentLease==request}
    func resume()throws->CityStageRun {
        guard events.pending==nil else{throw Failure.terminalPending}
        guard canResume else{throw Failure.ineligible}
        let actual=try stage.resume()
        // These are the existing reducer authority checks, not a second
        // timer or source pose. If a binding unexpectedly fails, fail closed
        // with no live run; never leave a live unowned native stage.
        guard input.start(actual),events.start(actual)else{_=stage.pause(run:actual,reason:.focusLost);cut();throw Failure.invalidTransition}
        previousTimestamp=nil;return actual
    }
    @discardableResult func pause(run captured:CityStageRun,reason:CityStagePause = .user)->Bool {
        guard current(captured),stage.pause(run:captured,reason:reason)else{return false}
        cut();return true
    }
    func recoveryPoint(run captured:CityStageRun)throws->CityStageRecoveryReceipt? {
        guard current(captured)else{throw Failure.invalidTransition}
        return try stage.recoveryPoint(run:captured)
    }
    /// No pre-emptive touch/event/clock cut on a foreign/stale/missing
    /// request. Only the actual native source receipt may commit. Once it
    /// has committed, revoke old app input/event/clock authority exactly
    /// once, even if the defensive stage pause reports a refusal. Return
    /// the actual physical result; do not throw a fictitious rollback.
    @discardableResult func recover(_ receipt:CityStageRecoveryReceipt,run captured:CityStageRun)throws->CityStageReadout {
        guard current(captured)else{throw Failure.invalidTransition}
        let committed=try stage.recover(receipt,run:captured)
        cut()
        return committed
    }
    /// Same real external display-timestamp boundary as the existing app
    /// adapter, but physics-only. First callback after any explicit Resume
    /// has zero dt. The stage alone owns the actual TickClock and due cap.
    func advance(at timestamp:Double,run captured:CityStageRun)->CityStageAdvance? {
        advanceBatch(at:timestamp,run:captured,sampler:{try self.input.sample(run:captured)})
    }
    private func advanceBatch(at timestamp:Double,run captured:CityStageRun,sampler:()throws->PassAssistCommand)->CityStageAdvance? {
        guard current(captured)else{return nil}
        let elapsed:Double
        if !timestamp.isFinite || timestamp<0{elapsed = .nan}
        else{elapsed=previousTimestamp.map{timestamp-$0} ?? 0}
        previousTimestamp=timestamp
        guard let actual=stage.advance(seconds:elapsed,run:captured,sampleInput:sampler)else{return nil}
        if actual.readout.phase != .running{cut()}
        else if !Self.unavailable(actual.readout.visualAvailability) {
            // This adapter is never a way to enter an advanced renderer; a
            // future qualification must use its own actual presentation
            // transaction without undoing an already committed physics tick.
            _=stage.pause(run:captured);cut()
            return .init(due:actual.due,committed:actual.committed,discarded:actual.discarded,readout:stage.readout)
        }
        return actual
    }
    /// Matching terminal bookkeeping ONLY. There is intentionally no
    /// production submission or presentation admission API here: advanced
    /// frames are unavailable. A future real renderer must own submission
    /// and supply its exact terminal receipt, not invent one. Neither a
    /// successful nor failed old terminal resumes physics or claims display.
    @discardableResult func receiveTerminal(_ receipt:CityStageCommandCompletion)->Bool {
        guard !retired,events.pending==receipt.identity else{return false}
        return events.complete(receipt) != nil
    }
    /// This physics-only owner cannot discard pending terminal authority.
    /// Explicit retire is possible only after exact pending drainage; no
    /// synthetic stage drain callback or fake GPU resource release.
    func retire()throws {
        guard !retired else{throw Failure.invalidTransition}
        guard events.pending==nil else{throw Failure.terminalPending}
        try stage.retire();cut();input.retire();focused=false;attached=false;retired=true
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Explicitly host-only original raw-source fixture transport. Actual
    // app controls use the real reducer above. No runtime state injection.
    func advanceSourceForHost(at timestamp:Double,run captured:CityStageRun,raw:PassAssistCommand)->CityStageAdvance? {
        advanceBatch(at:timestamp,run:captured,sampler:{raw})
    }
    var physicalOwnerForHost:ObjectIdentifier {stage.physicalOwnerForHost}
    var physicalLeaseForHost:CityTileLease {stage.physicalLeaseForHost}
    var timestampForHost:Double? {previousTimestamp}
    var receiptObservationsForHost:Int {events.retainedPresentationCount}
    func frameForHost()throws->CityStageFrame? {try stage.frame(reducedMotion:true)}
    func acceptsForeignSceneForHost(_ frame:CityStageFrame,sourceUniform:CityStockTerrainUniforms)throws->Bool {
        try stage.withAcceptedComposite(frame,sourceUniform:sourceUniform,width:512,height:512){_,_,_ in true}==true
    }
    /// Explicit synthetic reducer bookkeeping seam. Not a real GPU command,
    /// advanced frame, drawable, presentedTime, or completed render claim.
    /// Only this host compile can create artificial pending receipt values;
    /// actual adapter runtime has no such submission entrypoint.
    func recordSyntheticFlightForHost(_ identity:CityStageCommandIdentity,run captured:CityStageRun)->Bool {
        guard current(captured),let viewID=identity.viewID else{return false}
        return events.submitted(identity,run:captured,ownerID:identity.ownerID,viewID:viewID,tick:stage.readout.snapshot.ticks)
    }
    func observeSyntheticPresentationForHost(_ value:CityStageDrawablePresentation)->CityStageDrawablePresentation? {events.presented(value)}
    #endif
}
