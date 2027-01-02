#if HIGHWAY_NATIVE_PRACTICE_PB
import Foundation

/// One local first-lap judge for the actual existing restricted practice
/// owner. Never drives physics, samples a render frame, invents a ghost or
/// writes a network record. A new accepted grid, not a recycled receipt,
/// must construct a new value. The controller owns lifecycle and persistence.
struct NativePracticePBOwner {
    enum Failure:Error,Equatable {case wrongGrid,wrongOwner,missingRailObservation,sequence,unsupported}
    enum Phase:Equatable {case waiting,running,finished,invalid}
    struct Presentation:Equatable {let phase:Phase,time,score:Int;let slide:NativePassSlide,links:Int;let multiplier:Double;let valid:Bool}
    let route:NativeDownhillPracticeRoute,board:NativePassBoardKey
    private let expectsCrest:Bool
    private var judge:NativeSoloPassJudge
    private(set) var phase:Phase = .waiting
    private var lastTick=0
    private(set) var finish:NativeSoloPassReceipt?
    var presentation:Presentation {
        .init(phase:phase,time:finish?.time ?? judge.elapsed,score:finish?.drift ?? judge.score,slide:judge.slide,links:judge.links,multiplier:judge.multiplier,valid:phase != .invalid && (finish?.valid ?? judge.valid))
    }
    init(route:NativeDownhillPracticeRoute,initial:GroundedRideSnapshot)throws {
        let q=initial.ground,h=initial.history
        guard route.layout==1,route.direction==1,q.vehicleID==31,q.handling=="sport",q.tick==0,h.ticks==0,h.time==0,!h.started,q.motion.s==0,q.motion.x==0,h.hits==0,h.reverseSpeed==0,initial.crest?.airborne != true,(initial.crest?.airY ?? 0)==0 else{throw Failure.wrongGrid}
        self.route=route;expectsCrest=initial.crest != nil;board=try NativePassBoardKey(mode:.standalone,direction:.downhill,index:route.index,division:.standard)
        // The original pinned oracle maps initial absent p.railGap to 99.
        // At bind the judge consumes station/time/slip/identity, never this
        // sentinel as a contact observation. It is forbidden on every commit.
        let first=try Self.sample(initial,initial:true)
        judge=try NativeSoloPassJudge(board:board,at:first,eligibleOwner:true,armedByRealStart:true)
    }
    private static func sample(_ snapshot:GroundedRideSnapshot,initial:Bool=false)throws->NativeSoloPassTick {
        let q=snapshot.ground,h=snapshot.history,m=q.motion
        guard q.vehicleID==31,q.handling=="sport",q.tick==h.ticks,h.ticks>=0,h.hits>=0,h.reverseSpeed.isFinite,h.reverseSpeed>=0,m.s.isFinite,m.v.isFinite else{throw Failure.wrongOwner}
        let gap:Double
        if let observed=h.railGap,observed.isFinite,observed>=0{gap=observed}
        else if initial && h.ticks==0 && h.railGap==nil{gap=99}
        else{throw Failure.missingRailObservation}
        // Exact JS PassRun reads p.v, not HUD hypot(v,vx), and the rear tire
        // ALPHA/force history (not flex/slide memory). Fixed clear native scope.
        return .init(time:h.time,station:m.s,vehicleID:q.vehicleID,handling:.sport,weather:.clear,weatherRevision:0,hits:h.hits,slip:m.slip,railGap:gap,impact:h.impact,reverseSpeed:h.reverseSpeed,speed:m.v,reverse:h.reverseSpeed>0,airborne:snapshot.crest?.airborne ?? false,dynamics:.init(recovering:m.recovering,yawRate:m.yawRate,longitudinal:m.longitudinal,rearLoad:q.suspension.rearLoad,rearSlip:q.force.rear.slip))
    }
    /// A duplicate, gap, stale route or missing contact evidence irreversibly
    /// invalidates this local judge. Only one genuine finish can be returned.
    mutating func observe(route:NativeDownhillPracticeRoute,committed snapshot:GroundedRideSnapshot)throws->NativeSoloPassReceipt? {
        guard phase != .finished && phase != .invalid else{return nil}
        do {
            guard route==self.route,(snapshot.crest != nil)==expectsCrest else{throw Failure.wrongOwner}
            guard snapshot.ground.tick==lastTick+1,snapshot.history.ticks==lastTick+1,snapshot.history.started else{throw Failure.sequence}
            let tick=try Self.sample(snapshot);lastTick+=1
            if let result=try judge.step(tick){finish=result;phase=result.valid ? .finished:.invalid;return result.valid ? result:nil}
            phase=judge.waiting ? .waiting:.running;return nil
        }catch{invalidate();throw error}
    }
    mutating func invalidate(){if phase != .finished{judge.invalidate();phase = .invalid}}
}
#endif
