import Foundation

/// Bind the prior X35 startup gate to the actual X44 run and full immutable
/// Stage command identity. Only the existing frame ledger's reconciled
/// terminal + presentation can enter observe; not raw drawable callbacks.
struct CityDriveLaunchReceipt {
    private var gate=CityFirstPresentationGate()
    private var run:CityStageRun?,firstTick:Int?,command:CityStageCommandIdentity?
    private(set) var shownForCurrentOrLastRun=false
    var garageAfterPause:Bool {run == nil && shownForCurrentOrLastRun}
    mutating func begin(_ next:CityStageRun,tick:Int)->Bool {
        guard run==nil,tick>=0 else{return false}
        gate.reset();run=next;firstTick=tick;command=nil;shownForCurrentOrLastRun=false;return true
    }
    func canDrive(_ captured:CityStageRun)->Bool {run==captured && gate.hasDisplayed}
    mutating func poll(_ captured:CityStageRun,at time:Double,uploadReady:Bool,gpuPending:Bool)->CityFirstPresentationGate.Decision {
        guard run==captured else{return .wait}
        return gate.poll(at:time,uploadReady:uploadReady,gpuPending:gpuPending)
    }
    mutating func submitted(_ identity:CityStageCommandIdentity,run captured:CityStageRun,owner:UUID)->Bool {
        guard run==captured,identity.ownerID==owner,identity.tick==firstTick,identity.presentationRequested,
              identity.viewID != nil,identity.materialID != nil,command==nil,gate.submitted(identity.id) else{return false}
        command=identity;return true
    }
    @discardableResult mutating func observe(_ shown:CityStageDrawablePresentation,run captured:CityStageRun)->Bool {
        guard run==captured,shown.identity==command,gate.displayed(shown.identity.id,time:shown.presentedTime)else{return false}
        shownForCurrentOrLastRun=true;return true
    }
    mutating func stop(){gate.reset();run=nil;firstTick=nil;command=nil}
    mutating func restart(){stop();shownForCurrentOrLastRun=false}
}

/// The Unified menu's selection is a one-shot intent, never an automatic
/// Resume after backgrounding, a failed mount, or an explicit user action.
struct CityEntryStartIntent {
    private enum State:Equatable {case idle, waiting, queued(UUID), consumed}
    private var state:State = .idle
    mutating func request()->Bool {guard state == .idle else{return false};state = .waiting;return true}
    mutating func schedule(eligible:Bool)->UUID? {
        guard eligible,state == .waiting else{return nil}
        let id=UUID();state = .queued(id);return id
    }
    mutating func consume(_ id:UUID,eligible:Bool)->Bool {
        guard state == .queued(id)else{return false}
        state = .consumed;return eligible
    }
    mutating func cancel(){state = .consumed}
}
