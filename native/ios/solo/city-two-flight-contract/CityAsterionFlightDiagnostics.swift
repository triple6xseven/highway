import Foundation

/// A read-only accounting adapter for the two-flight proof's accepted
/// dispositions. It has no permit, run or renderer authority. UI metrics
/// and opt-in JSON may consume accepted CPU/GPU timings using these keys.
/// Keep legacy one-flight metrics/diagnostics unchanged.
struct CityAsterionFlightDiagnostics {
    typealias Proof=CityAsterionPresentationProof
    struct Counts:Equatable {
        private(set) var submitted=0,terminalSuccess=0,terminalFailure=0,shown=0,unshown=0
        private(set) var cpuSamples=0,gpuSamples=0,receivedPresentationCallbacks=0,earlyPresentationCallbacks=0
        fileprivate mutating func submit(){submitted+=1}
        fileprivate mutating func complete(_ success:Bool){if success{terminalSuccess+=1}else{terminalFailure+=1}}
        fileprivate mutating func display(){shown+=1}
        fileprivate mutating func abandon(){unshown+=1}
        fileprivate mutating func cpu(){cpuSamples+=1}
        fileprivate mutating func gpu(){gpuSamples+=1}
        fileprivate mutating func received(early:Bool){receivedPresentationCallbacks+=1;if early{earlyPresentationCallbacks+=1}}
    }
    private struct Slot {
        let identity:CityStageCommandIdentity
        var cpuSeen=false,eligible=true
        var earlyPresentation:CityStageDrawablePresentation?
    }
    private var first:Slot?,second:Slot?
    private var awaiting=[CityStageCommandIdentity]()
    private(set) var counts=Counts()
    private static let cap=1_000_000
    var pendingCount:Int{(first==nil ? 0:1)+(second==nil ? 0:1)}
    var awaitingCount:Int{awaiting.count}
    var valid:Bool{
        pendingCount<=Proof.maxFlights && awaitingCount<=Proof.maxCompletedAwaitingPresentation &&
        counts.submitted==counts.terminalSuccess+counts.terminalFailure+pendingCount &&
        counts.terminalSuccess==counts.shown+counts.unshown+awaitingCount &&
        counts.cpuSamples<=counts.submitted && counts.gpuSamples<=counts.terminalSuccess &&
        counts.receivedPresentationCallbacks<=counts.submitted && counts.earlyPresentationCallbacks<=counts.receivedPresentationCallbacks &&
        counts.shown<=counts.receivedPresentationCallbacks
    }
    private subscript(_ index:Int)->Slot?{
        get{index==0 ? first:second}
        set{if index==0{first=newValue}else{second=newValue}}
    }
    private func agrees(_ p:Proof.Pending)->Bool{
        first?.identity==p.first && second?.identity==p.second && pendingCount==p.commandCount &&
            awaitingCount==p.awaitingPresentationCount && valid
    }
    @discardableResult mutating func admitted(_ a:Proof.Admission)->Bool{
        guard (0..<Proof.maxFlights).contains(a.depthSlot),self[a.depthSlot]==nil,
              a.pending.identity(in:a.depthSlot)==a.identity,counts.submitted<Self.cap else{return false}
        var next=self;next[a.depthSlot] = .init(identity:a.identity);next.counts.submit()
        guard next.agrees(a.pending)else{return false};self=next;return true
    }
    /// Return true only for the one actual encode-time observation of this
    /// accepted slot. Report histogram/rolling values separately.
    @discardableResult mutating func cpu(identity:CityStageCommandIdentity,milliseconds:Double)->Bool{
        guard milliseconds.isFinite,(0...10_000).contains(milliseconds) else{return false}
        for index in 0..<Proof.maxFlights{
            if var s=self[index],s.identity==identity,s.eligible,!s.cpuSeen{
                s.cpuSeen=true;self[index]=s;counts.cpu();return true
            }
        }
        return false
    }
    /// Includes early presented callbacks (no terminal or display yet),
    /// terminal events that may reconcile a prior presentation, delayed
    /// presentations and bounded expiry. Applying twice fails closed.
    @discardableResult mutating func consume(_ e:Proof.Completion)->Bool{
        guard e.matched else{return false}
        var next=self
        guard e.terminal==nil || e.presentationReceived==nil else{return false}
        if let terminal=e.terminal {
            guard let index=e.releasedSlot,(0..<Proof.maxFlights).contains(index),
                  let s=next[index],s.identity==terminal.identity else{return false}
            if let shown=e.shown{guard s.earlyPresentation==shown else{return false}}
            next[index]=nil;next.counts.complete(terminal.completed)
            if terminal.completed{
                if s.eligible,let ms=terminal.gpuMilliseconds,ms.isFinite,(0...10_000).contains(ms){next.counts.gpu()}
                next.awaiting.append(terminal.identity)
            }
        }else{
            guard e.releasedSlot==nil,let p=e.presentationReceived,p.presentedTime.isFinite,p.presentedTime>0 else{return false}
            if let index=(0..<Proof.maxFlights).first(where:{next[$0]?.identity==p.identity}) {
                guard var slot=next[index],slot.eligible,slot.earlyPresentation==nil,e.shown==nil,e.abandoned.isEmpty else{return false}
                slot.earlyPresentation=p;next[index]=slot;next.counts.received(early:true)
            }else{
                guard next.awaiting.contains(p.identity),e.shown==p || e.abandoned==[p.identity] else{return false}
                next.counts.received(early:false)
            }
        }
        for i in e.abandoned{
            guard let index=next.awaiting.firstIndex(of:i) else{return false}
            next.awaiting.remove(at:index);next.counts.abandon()
        }
        if let shown=e.shown {
            guard let index=next.awaiting.firstIndex(of:shown.identity) else{return false}
            next.awaiting.remove(at:index);next.counts.display()
        }
        if e.failed{
            // The proof already cut the current run. Other terminal slots
            // remain pending, but their old display/GPU samples are ineligible.
            next.first?.eligible=false;next.second?.eligible=false
        }
        guard next.agrees(e.pending)else{return false};self=next;return true
    }
    @discardableResult mutating func cut(_ c:Proof.Cut)->Bool{
        var next=self
        for i in c.abandoned {
            guard let index=next.awaiting.firstIndex(of:i)else{return false}
            next.awaiting.remove(at:index);next.counts.abandon()
        }
        next.first?.eligible=false;next.second?.eligible=false
        guard next.awaiting.isEmpty,next.agrees(c.pending)else{return false}
        self=next;return true
    }
}
