import Foundation

/// Expanded City owns its own external command queue. The original Stage
/// adapter's single GPU slot is unchanged. Before first actual display,
/// there is still only one attempt and no control lease. After display a
/// separately qualified candidate can own at most two immutable commands.
private struct CityAsterionFrameWindow {
    struct Received {
        let currentRun:Bool
        let presented:CityStageDrawablePresentation?
    }
    private struct Flight {
        let identity:CityStageCommandIdentity,run:CityStageRun
    }
    private struct Observation {
        let identity:CityStageCommandIdentity,run:CityStageRun
        var completed=false
        var shown:CityStageDrawablePresentation?
    }
    let capacity:Int
    private(set) var run:CityStageRun?
    private var flights=[Flight](),observations=[Observation](),recent=[UUID]()
    private var stageID:UUID?,epoch:UUID?,lastTick:Int?,lastPresentedTime=0.0
    var pending:CityStageCommandIdentity?{flights.first?.identity}
    var count:Int{flights.count}
    init(capacity:Int){precondition((1...2).contains(capacity));self.capacity=capacity}
    mutating func start(_ r:CityStageRun)->Bool{
        guard run==nil,flights.isEmpty else{return false}
        run=r;epoch=nil;lastTick=nil;return true
    }
    mutating func stop(){run=nil;observations.removeAll(keepingCapacity:true);epoch=nil;lastTick=nil}
    mutating func submit(_ i:CityStageCommandIdentity,run r:CityStageRun,owner:UUID,view:UUID,tick:Int,driving:Bool)->Bool{
        guard run==r,flights.count<(driving ? capacity:1),i.presentationRequested,i.viewID==view,i.materialID != nil,
              i.ownerID==owner,i.tick==tick,tick>=0,(lastTick.map{tick >= $0} ?? true),
              (stageID==nil || stageID==i.stageID),(epoch==nil || epoch==i.frameEpoch),
              !recent.contains(i.id),!flights.contains(where:{$0.identity.id==i.id}),!observations.contains(where:{$0.identity.id==i.id})else{return false}
        // Pending commands must NEVER be evicted to make room for a later
        // callback. Only completed, undisplayed bounded observations may go.
        if observations.count==3 {
            guard let evict=observations.firstIndex(where:{$0.completed})else{return false}
            observations.remove(at:evict)
        }
        stageID=i.stageID;epoch=i.frameEpoch;lastTick=tick
        flights.append(.init(identity:i,run:r));observations.append(.init(identity:i,run:r,shown:nil))
        if recent.count==8{recent.removeFirst()};recent.append(i.id)
        return true
    }
    private mutating func consume(_ index:Int)->CityStageDrawablePresentation?{
        let o=observations[index]
        guard o.run==run,o.completed,let shown=o.shown else{return nil}
        observations.remove(at:index)
        // A late main-actor callback must not go backward in actual display
        // time or create a synthetic cadence sample.
        guard shown.presentedTime>=lastPresentedTime else{return nil}
        lastPresentedTime=shown.presentedTime;return shown
    }
    mutating func terminal(_ event:CityStageCommandCompletion)->Received?{
        guard let i=flights.firstIndex(where:{$0.identity==event.identity})else{return nil}
        let f=flights.remove(at:i),current=run != nil && f.run==run
        var shown:CityStageDrawablePresentation?
        if let n=observations.firstIndex(where:{$0.identity==event.identity}){
            if event.completed{observations[n].completed=true;shown=consume(n)}else{observations.remove(at:n)}
        }
        return .init(currentRun:current,presented:shown)
    }
    mutating func presented(_ event:CityStageDrawablePresentation)->CityStageDrawablePresentation?{
        guard event.presentedTime.isFinite,event.presentedTime>0,
              let i=observations.firstIndex(where:{$0.identity==event.identity && $0.run==run}),observations[i].shown==nil else{return nil}
        observations[i].shown=event;return consume(i)
    }
}
struct CityAsterionDisplayedPermit {
    let run:CityStageRun
    let shown:CityStageDrawablePresentation
    fileprivate init(run:CityStageRun,shown:CityStageDrawablePresentation){self.run=run;self.shown=shown}
}
struct CityAsterionPresentationProof {
    private var frames:CityAsterionFrameWindow
    private var launch=CityDriveLaunchReceipt()
    private var owner:UUID?
    init(maxPending:Int=1){frames = .init(capacity:maxPending)}
    var pending:CityStageCommandIdentity?{frames.pending}
    var pendingCount:Int{frames.count}
    var run:CityStageRun?{frames.run}
    var canDrive:Bool{run.map{launch.canDrive($0)}==true}
    var canSubmitFrame:Bool{run != nil && pendingCount<(canDrive ? frames.capacity:1)}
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
        guard nextFrames.submit(identity,run:run,owner:owner,view:view,tick:tick,driving:nextLaunch.canDrive(run)),
              nextLaunch.canDrive(run) || nextLaunch.submitted(identity,run:run,owner:owner)else{return false}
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
        guard let received=frames.terminal(event)else{return .init(matched:false,failed:false,shown:nil,permit:nil)}
        return .init(matched:true,failed:!event.completed && received.currentRun,shown:received.presented,permit:accept(received.presented))
    }
    mutating func presented(_ event:CityStageDrawablePresentation)->Completion{
        let shown=frames.presented(event)
        return .init(matched:shown != nil,failed:false,shown:shown,permit:accept(shown))
    }
    mutating func stop(){frames.stop();launch.stop();owner=nil}
}
