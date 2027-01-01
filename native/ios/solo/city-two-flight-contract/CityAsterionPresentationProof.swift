import Foundation

/// Exactly the existing first-display grant, still minted only by
/// reconciliation inside this file. CityHeliosProductSession checks it
/// against the actual live Stage before starting its input lease.
struct CityAsterionDisplayedPermit {
    let run:CityStageRun
    let shown:CityStageDrawablePresentation
    fileprivate init(run:CityStageRun,shown:CityStageDrawablePresentation){self.run=run;self.shown=shown}
}

/// Candidate REPLACEMENT for the single-flight Asterion-specific ledger.
/// No own Stage, drawable, scheduler, input or Metal authority. All
/// submissions enter synchronously via the existing accepted-source closure.
/// Keep the old CityPracticeFrameEvents/paused garage unchanged.
struct CityAsterionPresentationProof {
    static let maxFlights=2
    static let maxCompletedAwaitingPresentation=3

    struct DepthTicket:Equatable {
        let index:Int
        fileprivate let run:CityStageRun
        fileprivate let owner:UUID,proof:UUID
        fileprivate let sequence:UInt64
        fileprivate let tick:Int
    }
    struct Pending:Equatable {
        let first,second:CityStageCommandIdentity?
        let reservedCount,awaitingPresentationCount:Int
        var commandCount:Int{(first == nil ? 0:1)+(second == nil ? 0:1)}
        var empty:Bool{commandCount==0 && reservedCount==0}
        func identity(in index:Int)->CityStageCommandIdentity?{
            switch index {case 0:return first;case 1:return second;default:return nil}
        }
    }
    /// Exact callbacks are reconciled independently of diagnostic/UI updates.
    struct Admission {
        let identity:CityStageCommandIdentity
        let depthSlot:Int
        let pending:Pending
    }
    struct Cut {
        /// Completed successes whose display was not accepted before the cut.
        let abandoned:[CityStageCommandIdentity]
        let pending:Pending
    }
    struct Completion {
        // A matched presentation alone need not release a slot or arm input.
        let matched:Bool,failed:Bool
        let terminal:CityStageCommandCompletion?
        /// Actual matched positive callback, distinct from reconciled shown.
        /// Nil on terminal-only callbacks, even when a prior show is reconciled.
        let presentationReceived:CityStageDrawablePresentation?
        let releasedSlot:Int?
        let shown:CityStageDrawablePresentation?
        let permit:CityAsterionDisplayedPermit?
        /// Completed receipts evicted, cut or too late to advance monotonic
        /// display evidence. This includes no in-flight command.
        let abandoned:[CityStageCommandIdentity]
        let pending:Pending
    }
    struct Retirement {
        let id:UUID
        let cut:Cut
    }
    private struct Flight {
        let ticket:DepthTicket,identity:CityStageCommandIdentity
        var displayed:CityStageDrawablePresentation?
    }
    private enum Slot {
        case empty,reserved(DepthTicket),flight(Flight)
        var flight:Flight?{if case let .flight(f)=self{return f};return nil}
        var reserved:Bool{if case .reserved=self{return true};return false}
        var empty:Bool{if case .empty=self{return true};return false}
    }
    private struct Awaiting {
        let run:CityStageRun,identity:CityStageCommandIdentity
    }

    private let proofID=UUID()
    private var slot0=Slot.empty,slot1=Slot.empty
    private var awaiting=[Awaiting]()
    private var launch=CityDriveLaunchReceipt()
    private var owner:UUID?,stageID:UUID?,previousRun:CityStageRun?
    private var firstTick=0,firstDrawOffered=false
    private var lastSubmissionTick:Int?
    private var lastIdentity:UUID?,lastEpoch:UUID?
    private var lastDisplayedTime=0.0,lastDisplayedTick = -1
    private var sequence:UInt64=0,retiring:UUID?
    private(set) var closed=false
    private(set) var run:CityStageRun?
    var pending:Pending {
        .init(first:slot0.flight?.identity,second:slot1.flight?.identity,
              reservedCount:(slot0.reserved ? 1:0)+(slot1.reserved ? 1:0),
              awaitingPresentationCount:awaiting.count)
    }
    var canDrive:Bool{run.map{launch.canDrive($0)}==true}
    var depthCapacity:Int{canDrive ? Self.maxFlights:1}
    var canReserveDepth:Bool {
        !closed && retiring==nil && run != nil && pending.reservedCount==0 &&
            pending.commandCount<depthCapacity && (canDrive || (firstDrawOffered && lastSubmissionTick==nil))
    }
    private subscript(_ index:Int)->Slot{
        get{index==0 ? slot0:slot1}
        set{if index==0{slot0=newValue}else{slot1=newValue}}
    }
    private func find(_ identity:CityStageCommandIdentity)->Int? {
        if slot0.flight?.identity==identity{return 0}
        if slot1.flight?.identity==identity{return 1}
        return nil
    }
    /// stage is the immutable real Stage UUID, not a synthesized fallback;
    /// passing it at begin makes even a foreign *first* submission fail.
    mutating func begin(_ next:CityStageRun,tick:Int,owner:UUID,stage:UUID)->Bool{
        guard !closed,retiring==nil,run==nil,previousRun != next,pending.empty,awaiting.isEmpty,
              tick>=0,stageID.map({$0==stage}) ?? true,launch.begin(next,tick:tick) else{return false}
        run=next;previousRun=next;self.owner=owner;stageID=stage;firstTick=tick
        firstDrawOffered=false;lastSubmissionTick=nil;lastDisplayedTime=0;lastDisplayedTick = -1
        return true
    }
    mutating func poll(_ captured:CityStageRun,time:Double,uploadReady:Bool)->CityFirstPresentationGate.Decision{
        guard !closed,retiring==nil,run==captured else{return .wait}
        let result=launch.poll(captured,at:time,uploadReady:uploadReady,gpuPending:!pending.empty)
        if !canDrive{firstDrawOffered = result == .draw}
        return result
    }
    /// Reserve before encoding into the corresponding actual depth texture.
    /// No reservation after first submission until that command actually
    /// completes AND presents. A zero-tick repeat is observed, not encoded;
    /// new steady frames require a fresh committed physics tick.
    mutating func reserveDepth(run captured:CityStageRun,tick:Int)->DepthTicket?{
        guard run==captured,let owner,canReserveDepth,sequence<UInt64.max,
              canDrive ? (lastSubmissionTick.map{tick>$0} ?? false):tick==firstTick else{return nil}
        let index=slot0.empty ? 0:1
        guard self[index].empty else{return nil}
        sequence+=1
        let t=DepthTicket(index:index,run:captured,owner:owner,proof:proofID,sequence:sequence,tick:tick)
        self[index] = .reserved(t)
        return t
    }
    private func hasReservation(_ t:DepthTicket)->Bool {
        guard t.proof==proofID,(0..<Self.maxFlights).contains(t.index),
            case let .reserved(actual)=self[t.index] else{return false}
        return actual==t
    }
    /// Only uncommitted encoding may relinquish a reservation. The same
    /// ticket cannot cancel a submitted command or a later reuse of its slot.
    @discardableResult mutating func cancel(_ t:DepthTicket)->Bool{
        guard hasReservation(t)else{return false};self[t.index] = .empty;return true
    }
    /// Called only on the real identity minted by drawableIdentity inside its
    /// one-shot Stage/source transaction, after successful full scene encode
    /// and before present/commit. The view, material and epoch are the exact
    /// current source's values, not mutable values from a later callback.
    mutating func submit(_ i:CityStageCommandIdentity,ticket t:DepthTicket,
                         run captured:CityStageRun,view:UUID,material:UUID,epoch:UUID)->Admission?{
        guard !closed,retiring==nil,run==captured,t.run==captured,t.owner==owner,hasReservation(t),
              i.stageID==stageID,i.ownerID==owner,i.tick==t.tick,i.viewID==view,i.materialID==material,
              i.frameEpoch==epoch,i.presentationRequested,i.id != lastIdentity,i.frameEpoch != lastEpoch,
              !awaiting.contains(where:{$0.identity.id==i.id}),
              slot0.flight?.identity.id != i.id,slot1.flight?.identity.id != i.id,
              canDrive ? (lastSubmissionTick.map{i.tick>$0} ?? false):lastSubmissionTick==nil else{return nil}
        if !canDrive{
            guard let owner,launch.submitted(i,run:captured,owner:owner)else{return nil}
        }
        self[t.index] = .flight(.init(ticket:t,identity:i,displayed:nil))
        lastSubmissionTick=i.tick;lastIdentity=i.id;lastEpoch=i.frameEpoch
        firstDrawOffered=false
        return .init(identity:i,depthSlot:t.index,pending:pending)
    }
    /// Keep terminal slots intact even on focus loss, Recover, resize, Menu
    /// or command error. Only prior presentation eligibility is revoked.
    @discardableResult mutating func stop()->Cut{
        run=nil;owner=nil;launch.stop();firstDrawOffered=false
        let abandoned=awaiting.map(\.identity);awaiting.removeAll(keepingCapacity:true)
        if slot0.reserved{slot0 = .empty};if slot1.reserved{slot1 = .empty}
        return .init(abandoned:abandoned,pending:pending)
    }
    mutating func beginRetire()->Retirement?{
        guard !closed,retiring==nil else{return nil}
        let id=UUID();retiring=id;return .init(id:id,cut:stop())
    }
    /// Controller retains every depth texture, scene owner and command
    /// callback until this exact one-shot retirement barrier is satisfied.
    @discardableResult mutating func finishRetire(_ id:UUID)->Bool{
        guard !closed,retiring==id,pending.empty,awaiting.isEmpty,run==nil else{return false}
        retiring=nil;closed=true;return true
    }
    private func result(matched:Bool=false,failed:Bool=false,
                        terminal:CityStageCommandCompletion?=nil,releasedSlot:Int?=nil,
                        presentationReceived:CityStageDrawablePresentation?=nil,
                        shown:CityStageDrawablePresentation?=nil,permit:CityAsterionDisplayedPermit?=nil,
                        abandoned:[CityStageCommandIdentity]=[])->Completion{
        .init(matched:matched,failed:failed,terminal:terminal,presentationReceived:presentationReceived,
              releasedSlot:releasedSlot,shown:shown,permit:permit,abandoned:abandoned,pending:pending)
    }
    private mutating func reconcile(_ shown:CityStageDrawablePresentation,from captured:CityStageRun,
                                    terminal:CityStageCommandCompletion?=nil,releasedSlot:Int?=nil,
                                    received:Bool=false)->Completion{
        let observation=received ? shown:nil
        guard run==captured,shown.presentedTime>0,shown.presentedTime.isFinite else{
            return result(matched:true,terminal:terminal,releasedSlot:releasedSlot,presentationReceived:observation,abandoned:[shown.identity])
        }
        // Older callbacks may be delivered behind later callbacks. Retain
        // truthful terminal accounting but never move HUD/start backwards.
        guard shown.presentedTime>lastDisplayedTime,shown.identity.tick>=lastDisplayedTick else{
            return result(matched:true,terminal:terminal,releasedSlot:releasedSlot,presentationReceived:observation,abandoned:[shown.identity])
        }
        var permit:CityAsterionDisplayedPermit?
        if !launch.canDrive(captured){
            guard launch.observe(shown,run:captured) else{
                return result(matched:true,terminal:terminal,releasedSlot:releasedSlot,presentationReceived:observation,abandoned:[shown.identity])
            }
            permit = .init(run:captured,shown:shown)
        }
        lastDisplayedTime=shown.presentedTime;lastDisplayedTick=shown.identity.tick
        return result(matched:true,terminal:terminal,releasedSlot:releasedSlot,presentationReceived:observation,shown:shown,permit:permit)
    }
    /// Only this matching terminal event releases the depth slot.
    /// A failed command is terminal, but never a successful display.
    mutating func complete(_ event:CityStageCommandCompletion)->Completion{
        guard !closed,let index=find(event.identity),let flight=self[index].flight else{return result()}
        self[index] = .empty
        let current=flight.ticket.run==run
        if !event.completed {
            let abandoned=current ? stop().abandoned:[]
            return result(matched:true,failed:current,terminal:event,releasedSlot:index,abandoned:abandoned)
        }
        guard current else{return result(matched:true,terminal:event,releasedSlot:index,abandoned:[event.identity])}
        if let shown=flight.displayed{return reconcile(shown,from:flight.ticket.run,terminal:event,releasedSlot:index)}
        var abandoned=[CityStageCommandIdentity]()
        if awaiting.count==Self.maxCompletedAwaitingPresentation {
            abandoned.append(awaiting.removeFirst().identity)
        }
        awaiting.append(.init(run:flight.ticket.run,identity:event.identity))
        return result(matched:true,terminal:event,releasedSlot:index,abandoned:abandoned)
    }
    mutating func presented(_ event:CityStageDrawablePresentation)->Completion{
        guard !closed,event.presentedTime.isFinite,event.presentedTime>0,let run else{return result()}
        if let index=find(event.identity),var f=self[index].flight {
            guard f.ticket.run==run,f.displayed==nil else{return result()}
            f.displayed=event;self[index] = .flight(f)
            return result(matched:true,presentationReceived:event)
        }
        guard let i=awaiting.firstIndex(where:{$0.run==run && $0.identity==event.identity}) else{return result()}
        let item=awaiting.remove(at:i)
        return reconcile(event,from:item.run,received:true)
    }
}
