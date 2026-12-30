import Foundation

/// A one-shot proof minted only by the reconciled command/display ledger.
/// A submitted or completed command alone can never arm driving input.
struct CityAsterionDisplayedPermit {
    let run:CityStageRun
    let shown:CityStageDrawablePresentation
    fileprivate init(run:CityStageRun,shown:CityStageDrawablePresentation){self.run=run;self.shown=shown}
}
struct CityAsterionPresentationProof {
    private var frames=CityPracticeFrameEvents()
    private var launch=CityDriveLaunchReceipt()
    private var owner:UUID?
    var pending:CityStageCommandIdentity?{frames.pending}
    var run:CityStageRun?{frames.run}
    var canDrive:Bool{run.map{launch.canDrive($0)}==true}
    mutating func begin(_ run:CityStageRun,tick:Int,owner:UUID)->Bool{
        guard pending==nil,frames.run==nil,frames.start(run) else{return false}
        guard launch.begin(run,tick:tick)else{frames.stop();return false}
        self.owner=owner;return true
    }
    mutating func poll(_ run:CityStageRun,time:Double,uploadReady:Bool)->CityFirstPresentationGate.Decision{
        launch.poll(run,at:time,uploadReady:uploadReady,gpuPending:pending != nil)
    }
    mutating func submit(_ identity:CityStageCommandIdentity,run:CityStageRun,view:UUID,tick:Int)->Bool{
        guard let owner else{return false}
        var nextFrames=frames,nextLaunch=launch
        guard nextFrames.submitted(identity,run:run,ownerID:owner,viewID:view,tick:tick),
              nextLaunch.canDrive(run) || nextLaunch.submitted(identity,run:run,owner:owner) else{return false}
        frames=nextFrames;launch=nextLaunch;return true
    }
    struct Completion {
        let matched:Bool,failed:Bool
        let shown:CityStageDrawablePresentation?
        let permit:CityAsterionDisplayedPermit?
    }
    private mutating func accept(_ shown:CityStageDrawablePresentation?)->CityAsterionDisplayedPermit?{
        guard let shown,let run,!launch.canDrive(run),launch.observe(shown,run:run)else{return nil}
        return .init(run:run,shown:shown)
    }
    mutating func complete(_ event:CityStageCommandCompletion)->Completion{
        guard let r=frames.complete(event)else{return .init(matched:false,failed:false,shown:nil,permit:nil)}
        return .init(matched:true,failed:!event.completed&&r.currentRun,shown:r.presented,permit:accept(r.presented))
    }
    mutating func presented(_ event:CityStageDrawablePresentation)->Completion{
        let shown=frames.presented(event)
        return .init(matched:shown != nil,failed:false,shown:shown,permit:accept(shown))
    }
    mutating func stop(){frames.stop();launch.stop();owner=nil}
}
