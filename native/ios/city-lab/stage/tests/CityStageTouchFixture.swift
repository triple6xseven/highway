import Foundation

/// Test-only app-like wiring of the unchanged actual platform input reducer
/// and virtual identity transport to the actual stage sampler. No UIKit
/// UITouch, no new reducer/solver, no production surface/owner mutation.
@MainActor final class CityStageTouchFixture {
    let stage:CityPracticeStage
    private(set) var run:CityStageRun?
    private var reducer=LandscapeArrowInput()
    private(set) var samples=0
    private(set) var last=NativeArrowCommand.neutral
    let pad=NativeInputPoint(x:120,y:120)
    private lazy var router=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:.init(
        currentLease:{[weak self] in self?.run},
        newPrimary:{[weak self] token in guard let self,self.run==token else{return};self.reducer.newPrimarySequence()},
        begin:{[weak self] control,point,token in guard let self,self.run==token else{return nil};return self.reducer.begin(control,at:point)},
        move:{[weak self] receipt,point,over,token in guard let self,self.run==token else{return};self.reducer.move(receipt,to:point,over:over)},
        end:{[weak self] receipt,terminal,point,token in guard let self,self.run==token else{return};self.reducer.end(receipt,terminal:terminal,at:point)},
        allEnded:{[weak self] terminal,token in guard let self,self.run==token else{return};self.reducer.allTouchesEnded(terminal:terminal)},
        layoutChanged:{[weak self] invalid,token in guard let self,self.run==token else{return};self.reducer.layoutChanged(coordinatesInvalidated:invalid)},
        interrupted:{[weak self] reason in
            guard let self else{return}
            if reason == .backgrounded{self.reducer.backgrounded()}else{self.reducer.focusLost()}
            if let run=self.run{_=self.stage.pause(run:run,reason:.focusLost)}
            self.run=nil
        }))
    init(_ stage:CityPracticeStage){self.stage=stage}
    func beginRide()throws {run=try stage.resume();reducer.beginRide()}
    func resume()throws->Bool {
        guard reducer.phase == .paused else{return false}
        run=try stage.resume();return reducer.resume()
    }
    @discardableResult func begin(_ id:Int,_ control:NativeArrowControl)->Bool {router.begin(id,control:control,point:pad)}
    func end(_ id:Int,_ terminal:NativeTouchTerminal = .ended){router.end(id,terminal:terminal,point:pad)}
    func finish(){router.finishPhysicalSequence(terminal:.ended)}
    func interrupt(){router.interrupt(.focusLost)}
    var liveCount:Int {reducer.liveCount}
    var trackedCount:Int {router.trackedCount}
    var phase:NativeArrowPhase {reducer.phase}
    func advance(_ seconds:Double)->CityStageAdvance? {
        guard let run else{return nil}
        return stage.advance(seconds:seconds,run:run){
            self.samples+=1;self.last=self.reducer.sample();return Self.physical(self.last)
        }
    }
    static func physical(_ raw:NativeArrowCommand)->PassAssistCommand {
        .init(steer:raw.steer,throttle:raw.throttle,brake:raw.brake,handbrake:raw.handbrake,nitro:raw.nitro)
    }
}
