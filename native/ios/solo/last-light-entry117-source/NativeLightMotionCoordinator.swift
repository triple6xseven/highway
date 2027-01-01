import Foundation

/// Private source candidate. Not a City physics, grid travel or presentation
/// owner. Never install this as a mode itself. The existing physical owner
/// must supply real observations and execute its single motion transaction.
struct LightPreMotionEffects: Equatable {
    let rank: Int
    let overdrive: Double
    let active: Bool
    let suppressFreeDriveNitroRule: Bool
    let event: LightRoundEffect
}
struct LightPreMotionPlan: Equatable {
    fileprivate let owner: UUID, attempt: UUID
    let predecessorTick, targetTick: Int
    let effects: LightPreMotionEffects
}
enum LightMotionDisposition: Equatable {
    case committedExact, refusedNoEffect, uncertain
}
/// A receipt reports independently observed committed tick and applied
/// effect intents. The enclosing physical owner, NOT this reducer or the
/// supplied plan, is responsible for making that observation genuine.
struct LightMotionReceipt {
    fileprivate let attempt: UUID
    let actualOwner: UUID
    let actualPredecessorTick, actualCommittedTick: Int
    let effectObservation: LightPreMotionEffects?
    let actualPostMotion: LightDriverObservation?
    let disposition: LightMotionDisposition
    init(plan: LightPreMotionPlan, actualOwner: UUID, actualPredecessorTick: Int,
         actualCommittedTick: Int, effectObservation: LightPreMotionEffects?,
         actualPostMotion:LightDriverObservation?,disposition: LightMotionDisposition) {
        attempt = plan.attempt
        self.actualOwner=actualOwner
        self.actualPredecessorTick=actualPredecessorTick
        self.actualCommittedTick=actualCommittedTick
        self.effectObservation=effectObservation
        self.actualPostMotion=actualPostMotion
        self.disposition=disposition
    }
}
enum LightMotionFault: Equatable {
    case eventRejected, motionRefused, motionThrew, unmatchedReceipt, cancelledBeforeMotion, cancelledDuringMotion
}
enum LightMotionOutcome: Equatable {
    case committed(LightPreMotionEffects)
    /// This is a one-shot logical event retirement, not a confirmed physical
    /// rollback or release. The Stage must reconcile any attempted effects.
    case retired(LightMotionRetirement)
}
struct LightMotionRetirement: Equatable {
    let fault: LightMotionFault
    let lastVerifiedPhysicalTick: Int
    let disposition: LightMotionDisposition
    let requiresStageReconciliation: Bool
}
enum LightMotionGuard: Error, Equatable { case wrongOwner, busy, staleTick, noRound, invalidRank, staleObservation }
enum LightMotionStop: Equatable { case pendingMotion, stopped(LightRoundEffect) }

/// Existing round logic stays unchanged. During the synchronous motion
/// transaction it is private speculative state: cannot display, honk,
/// create another tick, retry a mutated heat, or consume a second receipt.
/// Physics receives the current event rank/refill/release before motion.
/// Only a matching actual commit makes the new heat readout observable.
/// On any uncertainty retire the heat; never replay an already-mutated
/// reducer or claim that the physical owner rolled back its own work.
/// No async clock, drawable, scene access, I/O, or physics mutation here.
@MainActor final class NativeLightMotionCoordinator {
    private let owner: UUID, round: NativeLightRound
    private var startTick: Int?, confirmedTick: Int?
    private var confirmedPose: LightDriverObservation?
    private var confirmedRank=0, inFlight=false, stopRequested=false
    init(owner: UUID, course: NativeLightCourse) {
        self.owner=owner; round=NativeLightRound(owner: owner, course: course)
    }
    var readout: LightHeatReadout? { inFlight ? nil : round.readout }
    var confirmedPhysicalTick: Int? { inFlight ? nil : confirmedTick }
    var publishedPhase: String? { inFlight ? nil : round.phase }
    var publishedActive: Bool? { inFlight ? nil : round.isActive }
    private func ready(_ lease: UUID) throws {
        guard lease==owner else { throw LightMotionGuard.wrongOwner }
        guard !inFlight else { throw LightMotionGuard.busy }
    }
    func request(owner lease: UUID, bots: Bool, seed: UInt32, current: LightDriverObservation,
                 ordinaryCity: Bool, practice: Bool, streetDuel: Bool) throws -> LightEntryTicket {
        try ready(lease)
        guard confirmedTick==nil else { throw LightMotionGuard.staleTick }
        return try round.request(bots:bots,seed:seed,current:current,ordinaryCity:ordinaryCity,
                                 practice:practice,streetDuel:streetDuel)
    }
    func admit(owner lease: UUID, _ receipt: LightEntryReceipt) throws {
        try ready(lease)
        guard confirmedTick==nil else { throw LightMotionGuard.staleTick }
        try round.admit(receipt)
        startTick=receipt.tick;confirmedTick=receipt.tick;confirmedPose=receipt.driver;confirmedRank=1
    }
    func cancelEntry(owner lease: UUID, _ ticket: LightEntryTicket) throws -> Bool {
        try ready(lease);return round.cancel(ticket)
    }
    func honk(owner lease: UUID) throws -> Bool {
        try ready(lease);return round.honk(owner:lease)
    }
    func stop(owner lease: UUID) throws -> LightMotionStop {
        guard lease==owner else { throw LightMotionGuard.wrongOwner }
        if inFlight {
            stopRequested=true
            return .pendingMotion
        }
        let e=round.leave(owner:lease)
        clearConfirmed()
        return .stopped(e)
    }
    private func clearConfirmed() {
        confirmedTick=nil;startTick=nil;confirmedPose=nil;confirmedRank=0
    }

    private func valid(_ p:LightDriverObservation)->Bool {
        [p.point.x,p.point.z,p.azimuth,p.altitude,p.groundHeight].allSatisfy{$0.isFinite} &&
            abs(p.point.x)<=1080 && abs(p.point.z)<=1080 && p.warp>=0
    }
    private func identical(_ a:LightDriverObservation,_ b:LightDriverObservation)->Bool {
        let pa=[a.point.x,a.point.z,a.azimuth,a.altitude,a.groundHeight]
        let pb=[b.point.x,b.point.z,b.azimuth,b.altitude,b.groundHeight]
        return zip(pa,pb).allSatisfy{$0.bitPattern==$1.bitPattern} && a.warp==b.warp &&
            a.ridge==b.ridge && a.prototype==b.prototype && a.away==b.away
    }

    /// previous MUST be the observation of the exact last committed
    /// physical tick, not the current tick's predicted or already moved
    /// pose. motion is a private existing-Stage transaction seam; this
    /// source candidate supplies no physical receipt itself.
    func tick(owner lease: UUID, predecessorTick: Int, targetTick: Int,
              previous: LightDriverObservation?,
              geometry: (Int,Double,Double)->LightArcSite?,
              motion: (LightPreMotionPlan)throws->LightMotionReceipt) throws -> LightMotionOutcome {
        try ready(lease)
        guard let start=startTick,let prior=confirmedTick else { throw LightMotionGuard.noRound }
        guard prior==predecessorTick,prior<Int.max,targetTick==prior+1 else { throw LightMotionGuard.staleTick }
        guard let old=confirmedPose,let previous,valid(previous),identical(old,previous) else { throw LightMotionGuard.staleObservation }
        inFlight=true;stopRequested=false
        let wasActive=round.isActive
        defer {inFlight=false;stopRequested=false}
        func retire(_ fault:LightMotionFault,_ disposition:LightMotionDisposition,_ last:Int,
                    reconciliation:Bool)->LightMotionOutcome {
            let cleanup=wasActive || round.isActive || reconciliation
            _=round.leave(owner:owner)
            clearConfirmed()
            return .retired(.init(fault:fault,lastVerifiedPhysicalTick:last,
                                  disposition:disposition,requiresStageReconciliation:cleanup))
        }
        let event:LightRoundEffect, rank:Int
        do {
            // Call the older exact heat reducer in private; it cannot escape
            // as a public committed state until the real motion receipt.
            event=try round.committed(owner:owner,tick:targetTick,driver:previous,geometry:geometry)
            if !round.isActive || round.result != nil {rank=0}
            else if (targetTick-start)%4==0 {
                guard let r=round.readout?.cars.first,(1...5).contains(r.rank) else {
                    throw LightMotionGuard.invalidRank
                }
                rank=r.rank
            } else {rank=confirmedRank}
        } catch {return retire(.eventRejected,.refusedNoEffect,prior,reconciliation:false)}
        if stopRequested {
            return retire(.cancelledBeforeMotion,.refusedNoEffect,prior,reconciliation:event.release)
        }
        let effects=LightPreMotionEffects(rank:rank,overdrive:rank>1 ? Double(rank-1)*0.063:0,
                                          active:round.isActive,suppressFreeDriveNitroRule:round.isActive,event:event)
        let plan=LightPreMotionPlan(owner:owner,attempt:UUID(),predecessorTick:prior,targetTick:targetTick,effects:effects)
        let receipt:LightMotionReceipt
        do {receipt=try motion(plan)}
        catch {return retire(.motionThrew,.uncertain,prior,reconciliation:true)}
        guard receipt.attempt==plan.attempt,receipt.actualOwner==owner,
              receipt.actualPredecessorTick==prior else {
            return retire(.unmatchedReceipt,.uncertain,prior,reconciliation:true)
        }
        if receipt.disposition == .refusedNoEffect,receipt.actualCommittedTick==prior,
           receipt.effectObservation==nil,receipt.actualPostMotion==nil {
            return retire(stopRequested ? .cancelledDuringMotion:.motionRefused,.refusedNoEffect,prior,reconciliation:event.release)
        }
        guard receipt.disposition == .committedExact,receipt.actualCommittedTick==targetTick,
              receipt.effectObservation==effects,let post=receipt.actualPostMotion,valid(post) else {
            return retire(.unmatchedReceipt,.uncertain,prior,reconciliation:true)
        }
        if stopRequested {
            return retire(.cancelledDuringMotion,.committedExact,targetTick,reconciliation:true)
        }
        if event.retired {clearConfirmed()}
        else {confirmedTick=targetTick;confirmedPose=post;confirmedRank=rank}
        return .committed(effects)
    }
}
