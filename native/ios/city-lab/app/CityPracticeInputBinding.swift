import Foundation

/// The existing Arrows reducer, with the *actual* City's run token as the
/// touch lease. No Canyon frame owner or second physics clock is constructed.
@MainActor final class CityPracticeInputBinding {
    enum Failure:Error {case ineligible}
    private var reducer=LandscapeArrowInput()
    private var offered=false, attached=false, retired=false
    private(set) var run:CityStageRun?
    private let eligible:()->Bool
    private let interrupted:(NativeArrowSurfaceInterruption,CityStageRun?)->Void

    init(eligible:@escaping ()->Bool,interrupted:@escaping (NativeArrowSurfaceInterruption,CityStageRun?)->Void) {
        self.eligible=eligible;self.interrupted=interrupted
    }
    var currentLease:CityStageRun? {attached && !retired && eligible() ? run:nil}
    var liveCount:Int {reducer.liveCount}
    var gasLocked:Bool {reducer.gasLocked}
    var gasLockArming:Bool {reducer.gasLockArming}
    var gasLockProgress:Double {reducer.gasLockProgress}
    private func accepts(_ value:CityStageRun)->Bool {currentLease==value}

    /// One actual surface attachment per stage. A detach is terminal for
    /// this binding, not permission to hand stale UITouch receipts to a new one.
    func handlers()->NativeArrowSurfaceHandlers<CityStageRun>? {
        guard !offered,!retired else{return nil};offered=true
        return .init(currentLease:{[weak self] in self?.currentLease},
            newPrimary:{[weak self] token in guard let self,self.accepts(token) else{return};self.reducer.newPrimarySequence()},
            begin:{[weak self] control,point,token in guard let self,self.accepts(token) else{return nil};return self.reducer.begin(control,at:point)},
            move:{[weak self] receipt,point,over,token in guard let self,self.accepts(token) else{return};self.reducer.move(receipt,to:point,over:over)},
            end:{[weak self] receipt,terminal,point,token in guard let self,self.accepts(token) else{return};self.reducer.end(receipt,terminal:terminal,at:point)},
            allEnded:{[weak self] terminal,token in guard let self,self.accepts(token) else{return};self.reducer.allTouchesEnded(terminal:terminal)},
            layoutChanged:{[weak self] invalid,token in guard let self,self.accepts(token) else{return};if invalid {self.interrupt(.layoutUnavailable)}else{self.reducer.layoutChanged(coordinatesInvalidated:false)}},
            interrupted:{[weak self] reason in self?.interrupt(reason)})
    }
    @discardableResult func confirmAttachment(_ actual:Bool)->Bool {
        guard offered,!attached,!retired else{return false}
        if actual {attached=true}else{retire()};return actual
    }
    /// A fresh explicit City resume always begins neutral. In particular
    /// LandscapeArrowInput.pause() retains a same-ride Gas Lock latch; the
    /// City stage's stricter new-run contract must NOT retain that latch.
    @discardableResult func start(_ request:CityStageRun)->Bool {
        guard attached,!retired,run==nil,eligible() else{return false}
        reducer.beginRide();run=request;return true
    }
    func revoke() {run=nil;reducer.leaveRide()}
    func retire() {revoke();attached=false;retired=true}
    private func interrupt(_ reason:NativeArrowSurfaceInterruption) {
        guard !retired else{return}
        let old=run
        if reason == .detached {retire()}else{revoke()}
        interrupted(reason,old)
    }
    /// Called only by CityPracticeStage.advance's synchronous due-batch
    /// closure. No separate sample/timer/queue; completed taps are consumed
    /// once by the existing reducer only when the stage actually needs input.
    func sample(run request:CityStageRun)throws->PassAssistCommand {
        guard accepts(request) else{throw Failure.ineligible}
        let raw=reducer.sample()
        return .init(steer:raw.steer,throttle:raw.throttle,brake:raw.brake,handbrake:raw.handbrake,nitro:raw.nitro)
    }
}
