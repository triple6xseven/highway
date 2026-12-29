import Foundation

@main @MainActor enum FramePumpChecks {
    typealias Pump=CityPausedGarageFramePump
    enum Failure:Error {case test(String)}
    static var assertions=0
    static func check(_ actual:Bool,_ label:String)throws {
        assertions += 1
        guard actual else{throw Failure.test(label)}
    }
    static func selection(_ generation:UInt64,_ yaw:Double=0)->Pump.Selection {
        .init(generation:generation,yaw:yaw,width:1280,height:576)
    }
    static func identity(_ s:Pump.Scope,tick:Int=24,presents:Bool=true)->CityStageCommandIdentity {
        .init(id:UUID(),stageID:s.stage,ownerID:s.resourceOwner,frameEpoch:s.frameEpoch,tick:tick,
              viewID:UUID(),presentationRequested:presents,materialID:UUID())
    }
    static func terminal(_ i:CityStageCommandIdentity,_ pass:Bool=true)->CityStageCommandCompletion {
        .init(identity:i,status:pass ? .completed:.failed)
    }
    static func shown(_ i:CityStageCommandIdentity,_ t:Double=1)->CityStageDrawablePresentation {
        .init(identity:i,presentedTime:t)
    }
    static func main()throws {
        let scope=Pump.Scope(stage:UUID(),resourceOwner:UUID(),frameEpoch:UUID())
        let wrong=Pump.Scope(stage:scope.stage,resourceOwner:UUID(),frameEpoch:scope.frameEpoch)
        let pump=Pump(scope:scope,frozenTick:24)
        let gate=NativeGaragePreviewReceiptGate(scope:scope)
        var frames=CityPracticeFrameEvents()
        try check(!pump.canSubmit && pump.canReleaseScope,"idle")
        try check(!pump.request(.init(generation:0,yaw:.nan,width:1280,height:576)),"invalid yaw")
        try check(!pump.request(.init(generation:0,yaw:0,width:0,height:576)),"zero extent")
        try check(pump.request(selection(0)) && gate.select(0),"initial")
        let first=pump.begin(at:0)!,a=identity(scope)
        try check(first.ordinal==1 && pump.begin(at:0)==nil && !pump.canReleaseScope,"one reservation")
        try check(!frames.submittedPaused(identity(wrong),scope:scope,frozenTick:24),"foreign owner")
        try check(!frames.submittedPaused(identity(scope,tick:25),scope:scope,frozenTick:24),"wrong tick")
        try check(!frames.submittedPaused(identity(scope,presents:false),scope:scope,frozenTick:24),"non presentation")
        try check(frames.submittedPaused(a,scope:scope,frozenTick:24) && pump.submitted(first,identity:a),"exact committed command")
        func witness(_ i:CityStageCommandIdentity,_ attempt:Pump.Attempt)->NativeGaragePreviewReceiptGate.Submission {
            .init(scope:scope,generation:attempt.selection.generation,view:i.viewID!,material:i.materialID!,
                  command:i.id,ordinal:attempt.ordinal,presentationRequested:i.presentationRequested)
        }
        let wa=witness(a,first)
        try check(gate.submitted(wa) && !gate.hasPresented(0),"commit not visible")
        try check(!frames.submittedPaused(identity(scope),scope:scope,frozenTick:24),"one shared slot")
        // Real source selection can change many times between GPU callbacks.
        for n in 1...4096 {
            try check(pump.request(selection(UInt64(n),Double(n%20)/10)) && gate.select(UInt64(n)),"latest edit")
            try check(!pump.canSubmit && pump.begin(at:0)==nil,"no drawable during busy")
        }
        try check(!pump.request(selection(4095)),"older edit refused")
        try check(!pump.presented(shown(a)) && !gate.presented(wa,actualTime:1),"old callback cannot confirm")
        let end=terminal(a)
        let actual=frames.complete(end)
        try check(actual?.completion==end && actual?.currentRun==false && actual?.presented==nil,"paused terminal outside driving metrics")
        try check(pump.terminal(end) && pump.canSubmit && !pump.pendingGPU,"terminal releases gpu")
        try check(!pump.terminal(end) && frames.complete(end)==nil,"duplicate")
        let last=pump.begin(at:0.1)!,b=identity(scope)
        try check(last.ordinal==2 && last.selection==selection(4096,1.6),"4096 edits collapse to one")
        try check(frames.submittedPaused(b,scope:scope,frozenTick:24) && pump.submitted(last,identity:b),"latest commit")
        let wb=witness(b,last)
        try check(gate.submitted(wb),"witness")
        try check(!pump.presented(shown(b,0)) && !pump.presented(shown(b,.nan)),"invalid time")
        try check(pump.presented(shown(b)) && gate.presented(wb,actualTime:1) && pump.confirmed==nil && !gate.hasPresented(4096),"presentation alone")
        try check(frames.presented(shown(b))==nil,"not driving presentation")
        try check(frames.complete(terminal(b)) != nil && pump.terminal(terminal(b)) && gate.terminal(wb,completed:true),"terminal and shown")
        try check(pump.confirmed?.attempt==last && gate.hasPresented(4096) && !pump.canSubmit,"actual pair")
        try check(pump.request(last.selection) && !pump.canSubmit,"unchanged value no redraw")
        // Same-generation camera movement draws only one latest orbit;
        // it does not manufacture another appearance generation or upload.
        for n in 0..<100 {try check(pump.request(selection(4096,Double(n)/100)),"orbit")}
        let orbit=pump.begin(at:0.2)!,c=identity(scope)
        try check(orbit.ordinal==3 && orbit.selection==selection(4096,0.99),"orbit coalesced")
        try check(frames.submittedPaused(c,scope:scope,frozenTick:24) && pump.submitted(orbit,identity:c),"orbit slot")
        try check(frames.complete(terminal(c)) != nil && pump.terminal(terminal(c)) && pump.confirmed==nil,"terminal alone")
        try check(pump.presented(shown(c,2)) && pump.confirmed?.attempt==orbit,"reverse callback order")
        // Timeout waiting for terminal; no early release, no hidden retries.
        try check(pump.request(selection(4097)),"next")
        let timed=pump.begin(at:0.3)!,d=identity(scope)
        try check(frames.submittedPaused(d,scope:scope,frozenTick:24) && pump.submitted(timed,identity:d),"timed command")
        try check(!pump.checkDeadline(at:3.29) && pump.checkDeadline(at:3.31),"deadline")
        try check(pump.pendingGPU && !pump.canReleaseScope && !pump.retry() && !pump.presented(shown(d)),"timeout retains flight")
        try check(frames.complete(terminal(d)) != nil && pump.terminal(terminal(d)) && pump.canReleaseScope && pump.retry(),"drain then explicit retry")
        let retry=pump.begin(at:3.4)!,e=identity(scope)
        try check(retry.ordinal==timed.ordinal+1 && retry.selection==timed.selection,"fresh attempt")
        try check(frames.submittedPaused(e,scope:scope,frozenTick:24) && pump.submitted(retry,identity:e),"retry")
        try check(frames.complete(terminal(e)) != nil && pump.terminal(terminal(e)),"terminal only")
        try check(pump.checkDeadline(at:6.41) && pump.canReleaseScope && !pump.presented(shown(e,3)) && pump.retry(),"lost presentation")
        let fail=pump.begin(at:6.5)!
        try check(pump.refused(fail) && !pump.canSubmit && pump.retry(),"drawable admission refusal not spin")
        let failed=pump.begin(at:6.6)!,f=identity(scope)
        try check(frames.submittedPaused(f,scope:scope,frozenTick:24) && pump.submitted(failed,identity:f),"failed GPU")
        try check(pump.presented(shown(f,4)) && frames.complete(terminal(f,false)) != nil && pump.terminal(terminal(f,false)) && pump.confirmed==nil && pump.retry(),"GPU failure never confirms")
        let closing=pump.begin(at:6.7)!,g=identity(scope)
        try check(frames.submittedPaused(g,scope:scope,frozenTick:24) && pump.submitted(closing,identity:g),"retirement flight")
        pump.retire();gate.retire()
        try check(!pump.canReleaseScope && !pump.request(selection(4098)) && !pump.presented(shown(g)),"retirement drops UI, not GPU")
        let close=UUID()
        try check(frames.beginClosing() && frames.bindClose(close),"real adapter drain")
        try check(!frames.drain(.init(id:close,stageID:scope.stage,closingEpoch:UUID(),terminal:nil)),"no invented drain")
        try check(!frames.drain(.init(id:close,stageID:scope.stage,closingEpoch:UUID(),terminal:terminal(f))),"wrong drain")
        try check(frames.drain(.init(id:close,stageID:scope.stage,closingEpoch:UUID(),terminal:terminal(g))) && pump.terminal(terminal(g)) && pump.canReleaseScope && frames.drained,"exact drain")
        // An invalid receipt must fail closed even if command already committed.
        let other=Pump(scope:scope,frozenTick:24)
        try check(other.request(selection(0)),"other")
        let oa=other.begin(at:0)!,foreign=identity(wrong)
        try check(!other.submitted(oa,identity:foreign) && other.pendingGPU && !other.retry(),"foreign committed terminal retained")
        try check(other.terminal(terminal(foreign)) && other.canReleaseScope && !other.retry(),"invalid identity requires new scope")
        let clock=Pump(scope:scope,frozenTick:24)
        try check(clock.request(selection(0)) && clock.begin(at:1) != nil && !clock.checkDeadline(at:0) && clock.fault == .invalidClock,"reversed time fails closed")
        print("ASHLEY_GARAGE_FRAME_PUMP_PASS assertions=\(assertions) rapidEdits=4096 coalescedDraws=2 orbitEdits=100 coalescedOrbitDraws=1 sharedSlot=true gpuCustody=true actualOwnerReceiptTypes=true physicalDisplay=false")
    }
}
