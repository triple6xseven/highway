import Foundation

/// Bounded bookkeeping for the actual stage-owned immutable Metal receipts.
/// A completed command is not a displayed frame. A presented callback may
/// precede or follow terminal completion, and neither renews a paused run.
struct CityPracticeFrameEvents {
    static let maxPresentationReceipts=3
    struct Received {
        let completion:CityStageCommandCompletion?
        let presented:CityStageDrawablePresentation?
        let currentRun:Bool
    }
    private struct Observation {
        let identity:CityStageCommandIdentity
        let run:CityStageRun
        var completion:CityStageCommandCompletion?
        var presented:CityStageDrawablePresentation?
    }
    private(set) var run:CityStageRun?
    private(set) var pending:CityStageCommandIdentity?
    private var pendingRun:CityStageRun?
    private(set) var stageID:UUID?
    private var lastTerminal:CityStageCommandCompletion?
    private var observations:[Observation]=[]
    private var lastPresentedTime=0.0
    private var closing=false,closeID:UUID?
    private(set) var drained=false
    var retainedPresentationCount:Int {observations.count}

    mutating func start(_ value:CityStageRun)->Bool {
        guard !closing,!drained,run==nil else{return false};run=value;return true
    }
    mutating func stop() {run=nil;observations.removeAll(keepingCapacity:true)}
    mutating func submitted(_ identity:CityStageCommandIdentity,run captured:CityStageRun,ownerID:UUID,viewID:UUID,tick:Int)->Bool {
        guard !closing,run==captured,pending==nil,identity.presentationRequested,identity.ownerID==ownerID,identity.viewID==viewID,
              identity.tick==tick,(stageID==nil || stageID==identity.stageID),lastTerminal?.identity.id != identity.id,
              !observations.contains(where:{$0.identity.id==identity.id}) else{return false}
        stageID=identity.stageID;pending=identity;pendingRun=captured
        // The frame owner has at most one submitted GPU command. A few
        // completed-but-not-yet-presented receipts may arrive out of order.
        // Bound memory without inventing a missing display receipt.
        if observations.count==Self.maxPresentationReceipts {observations.removeFirst()}
        observations.append(.init(identity:identity,run:captured,completion:nil,presented:nil));return true
    }
    private mutating func displayed(_ index:Int)->CityStageDrawablePresentation? {
        let item=observations[index]
        guard item.run==run,item.completion?.completed==true,let shown=item.presented else{return nil}
        observations.remove(at:index)
        guard shown.presentedTime>=lastPresentedTime else{return nil}
        lastPresentedTime=shown.presentedTime;return shown
    }
    mutating func complete(_ value:CityStageCommandCompletion)->Received? {
        guard !drained,pending==value.identity else{return nil}
        let current=run != nil && pendingRun==run
        pending=nil;pendingRun=nil;lastTerminal=value
        var shown:CityStageDrawablePresentation?
        if let index=observations.firstIndex(where:{$0.identity==value.identity}) {
            if value.completed {observations[index].completion=value;shown=displayed(index)}else{observations.remove(at:index)}
        }
        return .init(completion:value,presented:shown,currentRun:current)
    }
    mutating func presented(_ value:CityStageDrawablePresentation)->CityStageDrawablePresentation? {
        guard !closing,!drained,value.presentedTime.isFinite,value.presentedTime>0,
              let index=observations.firstIndex(where:{$0.identity==value.identity && $0.run==run}),
              observations[index].presented==nil else{return nil}
        observations[index].presented=value;return displayed(index)
    }
    mutating func beginClosing()->Bool {guard !closing,!drained else{return false};stop();closing=true;return true}
    mutating func bindClose(_ id:UUID)->Bool {guard closing,!drained,closeID==nil else{return false};closeID=id;return true}
    /// The private stage's exact beginRetire callback may be dispatched ahead
    /// of the app's completion Task. Accept that same terminal receipt, not
    /// a different command, stage ID or stale retirement attempt. A nil
    /// terminal is valid only when no submitted app command remains pending.
    mutating func drain(_ value:CityStageDrainReceipt)->Bool {
        guard closing,!drained,closeID==value.id,(stageID==nil || stageID==value.stageID) else{return false}
        if let outstanding=pending {
            guard value.terminal?.identity==outstanding else{return false}
        }else if let terminal=value.terminal {
            guard terminal==lastTerminal else{return false}
        }
        if let terminal=value.terminal {guard terminal.identity.stageID==value.stageID else{return false};lastTerminal=terminal}
        pending=nil;pendingRun=nil;stageID=value.stageID;observations.removeAll();drained=true;return true
    }
}
