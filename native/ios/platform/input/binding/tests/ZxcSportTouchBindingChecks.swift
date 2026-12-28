import Foundation
#if canImport(CoreGraphics)
import CoreGraphics
#endif

// Host-only composition of the actual restricted frame adapter, original
// reducer and actual physical identity transport. No alternate solver in
// the binding; direct lab below is solely an independent test witness.
@main
@MainActor
enum ZxcSportTouchBindingChecks {
    struct TestFailure: Error, CustomStringConvertible { let description:String }
    typealias Router = NativeArrowTouchDispatch<Int,GroundedFrameLease>
    typealias Handlers = NativeArrowSurfaceHandlers<GroundedFrameLease>
    static let pad=NativeInputPoint(x:120,y:120)
    static let swipe=NativeInputPoint(x:120,y:162)
    static let gas=NativeArrowCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:false)
    static let viewport=CGRect(x:0,y:0,width:896,height:414)
    static let safe=CGRect(x:56,y:8,width:784,height:377)
    static let title=CGRect(x:56,y:8,width:214,height:46)
    static let chrome=[title,CGRect(x:656,y:8,width:184,height:28),CGRect(x:56,y:353,width:180,height:32),CGRect(x:656,y:341,width:184,height:44)]
    static func require(_ yes:@autoclosure ()->Bool,_ why:String) throws { if !yes() { throw TestFailure(description:why) } }
    static func lease(_ binding:ZxcSportTouchBinding) throws -> GroundedFrameLease {
        guard let l=binding.frameLease else { throw TestFailure(description:"missing permitted frame lease") }
        return l
    }
    static func make() throws -> (ZxcSportTouchBinding,Handlers) {
        let binding=try ZxcSportTouchBinding()
        guard let handlers=binding.attachForHostTest() else { throw TestFailure(description:"host attachment refused") }
        return (binding,handlers)
    }
    static func makeReady(_ binding:ZxcSportTouchBinding) throws {
        binding.foregrounded(); binding.focusGained()
        try require(binding.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title),"real surface geometry not certified")
        try require(binding.hasCertifiedLayout && binding.frameLease == nil && binding.snapshot.phase == .paused,"certification/foreground auto-resumed")
        try require(binding.resume(),"explicit eligible Resume refused")
    }
    static func main() throws {
        try startupAndComposition()
        try foregroundSchedulerGap()
        try staleLifecycle()
        try collisionAndCoordinates()
        try resetDetachAndFreshOwner()
        try failedAttachmentAndWeakOwner()
        print("Restricted ZXC Sport touch binding: 6 host scenario groups; actual frame/reducer/identity/geometry stack, no UIKit activation")
    }

    static func startupAndComposition() throws {
        let (binding,h)=try make()
        let initial=binding.snapshot
        try require(binding.vehicleID == GroundedZxcSportLab.vehicleID && binding.vehicleName == StockPassData.profiles[binding.vehicleID].name && initial.ride.ground.handling == GroundedZxcSportLab.handling && !initial.scoringAvailable,
                    "binding admitted a different stock mode")
        try require(initial.phase == .paused && !initial.foreground && !initial.focused && binding.frameLease == nil && h.currentLease() == nil && !binding.resume() && !binding.hasCertifiedLayout,
                    "constructor/attachment granted live authority")
        try require(binding.attachForHostTest() == nil,"duplicate surface attachment")
        binding.foregrounded(); binding.focusGained()
        try require(!binding.resume() && h.currentLease() == nil,"gain without layout drove")
        try require(!binding.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:[safe],heading:nil) && !binding.resume(),"colliding HUD admitted")
        try makeReady(binding)
        let active=try lease(binding)
        try require(h.currentLease() == active,"handler lease differs from frame lease")
        var r=Router(handlers:h)
        // A shared-root non-driving HUD touch is a real primary, but moving
        // it over a pedal never manufactures an input owner.
        try require(r.begin(1,control:nil,point:pad),"HUD physical identity not observed")
        r.move(1,point:pad,over:.gas)
        try require(binding.snapshot.input.liveCount == 0,"unrelated HUD drag drove")
        try require(r.begin(2,control:.gas,point:pad) && r.begin(3,control:.left,point:pad),"secondary physical touches")
        try require(binding.snapshot.input.liveCount == 2,"missing two simultaneous owners")
        var direct=try GroundedZxcSportLab()
        try require(binding.frame(at:0,lease:active).disposition == .baseline && binding.snapshot.ride == direct.snapshot,"initial baseline/state")
        var tick=0
        func next(_ expected:NativeArrowCommand,_ why:String) throws {
            tick+=1
            let f=binding.frame(at:Double(tick)/120,lease:active)
            let witness=direct.step(PassAssistCommand(steer:expected.steer,throttle:expected.throttle,brake:expected.brake,handbrake:expected.handbrake,nitro:expected.nitro))
            try require(f.command == expected && f.scheduledTicks == 1 && f.attemptedTicks == 1 && f.committedTicks == 1 && witness.disposition == .advanced && f.state.ride == direct.snapshot && f.state.ride.history.ticks == tick && !f.state.scoringAvailable,why)
        }
        try next(NativeArrowCommand(steer:-1,throttle:1,brake:0,handbrake:0,nitro:false),"hold gas and steer through real frame owner")
        r.move(2,point:NativeInputPoint(x:120,y:90),over:nil)
        r.begin(4,control:.right,point:pad)
        try next(NativeArrowCommand(steer:0,throttle:0.5,brake:0,handbrake:0,nitro:false),"pressure and opposed arrows")
        r.end(3,terminal:.cancelled,point:nil)
        try next(NativeArrowCommand(steer:1,throttle:0.5,brake:0,handbrake:0,nitro:false),"one canceled owner only")
        r.end(4,terminal:.ended,point:pad)
        r.move(2,point:pad,over:.nitro)
        try next(NativeArrowCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:true),"captured pedal transfer Nitro")
        r.move(2,point:pad,over:.brake)
        try next(NativeArrowCommand(steer:0,throttle:0,brake:1,handbrake:0,nitro:false),"captured pedal transfer brake")
        r.end(2,terminal:.ended,point:NativeInputPoint(x:850,y:410))
        r.end(1,terminal:.ended,point:pad); r.finishPhysicalSequence(terminal:.ended)
        try next(.neutral,"real release outside buttons")
        try require(binding.snapshot.input.liveCount == 0 && binding.snapshot.pose.s > 0,"actual six committed ticks")
        binding.leave()
    }

    // Real binding opt-in, not merely the raw frame adapter policy. A
    // finite foreground scheduler gap is NOT a new touch/drive epoch. The
    // original physical receipts still control the same owner, but no
    // unsampled command or time from the discarded gap can be committed.
    static func foregroundSchedulerGap() throws {
        let (binding,h)=try make(); try makeReady(binding)
        let active=try lease(binding); var r=Router(handlers:h)
        let turned=NativeArrowCommand(steer:1,throttle:1,brake:0,handbrake:0,nitro:false)
        var direct=try GroundedZxcSportLab()
        func witness(_ frame:GroundedRideFrame,_ expected:NativeArrowCommand,_ why:String) throws {
            let receipt=direct.step(PassAssistCommand(steer:expected.steer,throttle:expected.throttle,
                brake:expected.brake,handbrake:expected.handbrake,nitro:expected.nitro))
            try require(frame.disposition == .advanced && frame.discardedGapSeconds == nil && frame.command == expected &&
                        frame.scheduledTicks == 1 && frame.attemptedTicks == 1 && frame.committedTicks == 1 &&
                        receipt.disposition == .advanced && frame.state.ride == direct.snapshot,why)
        }
        try require(r.begin(1,control:.gas,point:pad) && r.begin(2,control:.right,point:pad),"two held physical contacts")
        try require(binding.frame(at:0,lease:active).disposition == .baseline,"gap witness baseline")
        try witness(binding.frame(at:1.0/120,lease:active),turned,"real held gas/right prior to delayed frame")
        try require(binding.frame(at:1.0/80,lease:active).disposition == .idle && binding.snapshot.fractionalTicks > 0,"fractional debt witness")
        func gap(at timestamp:Double,previous:Double,_ why:String) throws {
            let before=binding.snapshot
            let frame=binding.frame(at:timestamp,lease:active)
            try require(frame.disposition == .schedulerGap && frame.discardedGapSeconds == timestamp-previous &&
                        frame.scheduledTicks == 0 && frame.attemptedTicks == 0 && frame.committedTicks == 0 && frame.command == nil &&
                        frame.state.phase == .driving && frame.state.interruption == nil && frame.state.terminal == nil &&
                        frame.state.interruptions == before.interruptions+1 && frame.state.discardedForegroundGaps == before.discardedForegroundGaps+1 &&
                        frame.state.fractionalTicks == 0 &&
                        frame.state.ride == before.ride && frame.state.pose == before.pose && frame.state.input == before.input &&
                        binding.frameLease == active && h.currentLease() == active,why)
        }
        try gap(at:1,previous:1.0/80,"foreground scheduler gap must NOT manufacture Pause/Resume or simulate debt")
        // Same immutable captured receipts are valid after the actual gap.
        // Release one owner and prove the other's still-real held input.
        r.end(2,terminal:.ended,point:pad)
        try require(binding.snapshot.input.liveCount == 1,"old right-arrow receipt could not release after gap")
        try witness(binding.frame(at:1+1.0/120,lease:active),gas,"no stale steer or catch-up after foreground gap")
        r.end(1,terminal:.ended,point:pad); r.finishPhysicalSequence(terminal:.ended)
        try require(binding.snapshot.input.liveCount == 0,"old accelerator receipt could not release after gap")
        try gap(at:10,previous:1+1.0/120,"a second foreground gap must not latch released throttle")
        try witness(binding.frame(at:10+1.0/120,lease:active),.neutral,"released gas resurrected or old time simulated")
        try require(binding.snapshot.ride.history.ticks == 3,"discarded intervals changed cumulative tick count")

        // Genuine focus/background transitions still revoke the epoch and
        // never accept an arbitrarily late callback as eligible recovery.
        r.begin(3,control:.gas,point:pad); r.interrupt(.focusLost)
        let loss=binding.snapshot
        try require(loss.phase == .paused && binding.frameLease == nil && loss.input.liveCount == 0 &&
                    binding.frame(at:500,lease:active).disposition == .ignored && binding.snapshot == loss && !binding.resume(),"foreground recovery bypassed actual capture/focus loss")
        binding.focusGained()
        try require(binding.frameLease == nil && binding.resume(),"focus regain auto-resumed or denied explicit action")
        let fresh=try lease(binding)
        try require(fresh != active && binding.frame(at:600,lease:fresh).disposition == .baseline &&
                    binding.frame(at:600+1.0/120,lease:fresh).command == .neutral,"new physical epoch after genuine focus loss")
        let invalid=binding.frame(at:.nan,lease:fresh)
        try require(invalid.disposition == .interrupted && invalid.discardedGapSeconds == nil &&
                    invalid.state.interruption == .invalidTimestamp && invalid.state.phase == .interrupted &&
                    invalid.state.discardedForegroundGaps == 2 && binding.frameLease == nil,"invalid timestamp silently recovered")
        try require(binding.resume(),"explicit Resume after invalid clock refused")
        let newer=try lease(binding)
        try require(newer != fresh && binding.frame(at:700,lease:newer).disposition == .baseline,"invalid clock epoch not retired")
        let backwards=binding.frame(at:699,lease:newer)
        try require(backwards.disposition == .interrupted && backwards.discardedGapSeconds == nil &&
                    backwards.state.interruption == .reversedTimestamp && backwards.state.discardedForegroundGaps == 2 && binding.frameLease == nil,"reversed timestamp silently recovered")
        try require(binding.resume(),"explicit Resume after reversed clock refused")
        let background=try lease(binding)
        _=binding.frame(at:800,lease:background); r.begin(4,control:.gas,point:pad)
        r.interrupt(.backgrounded)
        let stopped=binding.snapshot
        try require(stopped.phase == .paused && stopped.input.liveCount == 0 && !stopped.foreground &&
                    binding.frame(at:2_000,lease:background).disposition == .ignored && binding.snapshot == stopped &&
                    binding.frameLease == nil && !binding.resume(),"literal background interval revived stale frame or gas")
        binding.foregrounded(); binding.focusGained()
        try require(binding.frameLease == nil && binding.snapshot.phase == .paused,"foreground gain auto-resumed")
        binding.leave()
    }

    static func staleLifecycle() throws {
        let (binding,h)=try make(); try makeReady(binding)
        let old=try lease(binding); var r=Router(handlers:h)
        r.begin(1,control:.gasLock,point:pad); r.move(1,point:swipe,over:nil)
        try require(binding.snapshot.input.gasLockArming && !binding.snapshot.input.gasLocked,"arming commands before terminal")
        r.end(1,terminal:.ended,point:swipe); r.finishPhysicalSequence(terminal:.ended)
        try require(binding.snapshot.input.gasLocked,"source swipe not delivered")
        _=binding.frame(at:0,lease:old)
        try require(binding.frame(at:1.0/120,lease:old).command==gas,"lock not sampled by sole owner")
        guard let staleReceipt=h.begin(.right,pad,old) else { throw TestFailure(description:"missing captured stale receipt") }
        r.interrupt(.backgrounded)
        let stopped=binding.snapshot
        try require(stopped.phase == .paused && !stopped.foreground && !stopped.focused && stopped.input.liveCount == 0 && stopped.input.gasLocked && binding.frameLease == nil,"background did not revoke movement/lease")
        h.move(staleReceipt,swipe,.gas,old); h.end(staleReceipt,.ended,swipe,old)
        h.newPrimary(old); h.allEnded(.ended,old); h.layoutChanged(true,old)
        try require(h.begin(.nitro,pad,old) == nil && binding.frame(at:.nan,lease:old).disposition == .ignored && binding.snapshot == stopped,"stale background callbacks mutated owner")
        binding.foregrounded()
        try require(!binding.resume() && binding.frameLease == nil,"foreground alone resumed backgrounded owner")
        binding.focusGained()
        try require(binding.frameLease == nil && binding.snapshot.phase == .paused,"gain auto-resume")
        try require(binding.resume(),"explicit Resume failed")
        let new=try lease(binding)
        try require(new != old && binding.frame(at:50,lease:new).disposition == .baseline,"new lease did not discard old clock")
        try require(binding.frame(at:50+1.0/120,lease:new).command == gas,"deliberate same-ride latch lost across explicit Resume")
        // Old callbacks on a now-driving owner cannot release new input.
        let freshReceipt=h.begin(.right,pad,new)
        try require(freshReceipt != nil,"fresh owner rejected")
        let before=binding.snapshot
        h.end(staleReceipt,.ended,swipe,old); h.allEnded(.ended,old); h.layoutChanged(true,old)
        try require(binding.snapshot == before && binding.frameLease == new,"old generation changed fresh owner")
        h.end(freshReceipt!,.cancelled,nil,new)
        r.begin(3,control:.gasLock,point:pad); r.end(3,terminal:.ended,point:pad); r.finishPhysicalSequence(terminal:.ended)
        try require(!binding.snapshot.input.gasLocked,"tap-off did not release explicit latch")
        r.interrupt(.focusLost)
        try require(!binding.resume() && binding.frameLease == nil,"focus loss bypass")
        binding.focusGained()
        try require(binding.frameLease == nil && binding.resume(),"explicit regain and resume")
        binding.leave()
    }

    static func collisionAndCoordinates() throws {
        let (binding,h)=try make(); try makeReady(binding)
        let old=try lease(binding); var r=Router(handlers:h)
        r.begin(1,control:.gas,point:pad); _=binding.frame(at:0,lease:old); _=binding.frame(at:1.0/240,lease:old)
        try require(binding.snapshot.input.liveCount == 1 && binding.snapshot.fractionalTicks > 0,"setup held/fractional state")
        try require(binding.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title) && binding.frameLease == old && binding.snapshot.input.liveCount == 1,"identical layout invalidated drive")
        // Same coordinate space, actual target moved: native surface's
        // layoutChanged event rotates lease and clears only momentary input.
        r.layoutChanged(coordinatesInvalidated:true)
        let new=try lease(binding)
        try require(new != old && binding.snapshot.input.liveCount == 0 && binding.snapshot.fractionalTicks == 0,"moved target retained touch/frame epoch")
        r.end(1,terminal:.ended,point:pad); r.finishPhysicalSequence(terminal:.ended)
        try require(binding.frame(at:.nan,lease:old).disposition == .ignored && binding.frame(at:20,lease:new).disposition == .baseline && binding.frame(at:20+1.0/120,lease:new).command == .neutral,"moved layout stale terminal/debt")
        r.begin(2,control:.gas,point:pad)
        try require(!binding.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:[safe],heading:nil),"blocked HUD accepted")
        let paused=binding.snapshot
        try require(paused.phase == .paused && paused.input.liveCount == 0 && binding.frameLease == nil && !binding.hasCertifiedLayout && !binding.resume(),"collision retained lease/controls")
        r.end(2,terminal:.ended,point:pad); r.finishPhysicalSequence(terminal:.ended)
        try require(binding.frame(at:1_000,lease:new).disposition == .ignored && binding.snapshot == paused,"stale collision callback drove")
        try require(binding.certifyLayoutForHostTest(viewport:viewport,safe:safe,occupied:chrome,heading:title) && binding.frameLease == nil && binding.resume(),"recertification auto-resume or no explicit path")
        let restored=try lease(binding)
        // Geometry changed before surface callback: wrapper must revoke the
        // old raw epoch before issuing another valid layout certification.
        let shifted=safe.insetBy(dx:4,dy:2)
        try require(binding.certifyLayoutForHostTest(viewport:viewport,safe:shifted,occupied:chrome,heading:title) && binding.frameLease == nil && binding.snapshot.phase == .paused,
                    "new coordinate space revived old epoch")
        try require(binding.frame(at:1,lease:restored).disposition == .ignored && binding.resume(),"old geometry advanced or fresh explicit resume failed")
        let newest=try lease(binding)
        try require(newest != restored && binding.frame(at:4,lease:newest).disposition == .baseline,"geometry reset baseline")
        binding.leave()
    }

    static func resetDetachAndFreshOwner() throws {
        let (first,h)=try make(); try makeReady(first)
        let old=try lease(first)
        guard let receipt=h.begin(.gas,pad,old) else { throw TestFailure(description:"old gas receipt") }
        _=first.frame(at:0,lease:old); _=first.frame(at:1.0/120,lease:old)
        try first.reset()
        let new=try lease(first)
        let reset=first.snapshot
        try require(new != old && reset.ride.history.ticks == 0 && reset.input.liveCount == 0 && !reset.input.gasLocked,"fresh reset retained input/ride")
        h.move(receipt,swipe,.nitro,old); h.end(receipt,.ended,swipe,old); h.allEnded(.ended,old)
        try require(first.frame(at:.nan,lease:old).disposition == .ignored && first.snapshot == reset,"stale reset callback effects")
        first.pause(); try first.reset()
        try require(first.snapshot.phase == .paused && first.frameLease == nil && first.resume(),"paused reset auto-resume")
        let fresh=try lease(first)
        h.interrupted(.captureLost)
        try require(first.frameLease == nil && !first.resume(),"lost observer capture still drives")
        first.focusGained(); try require(first.frameLease == nil && first.resume(),"capture recovery auto-resume or explicit failure")
        h.interrupted(.detached)
        let retired=first.snapshot
        try require(retired.phase == .inactive && first.frameLease == nil && !first.hasCertifiedLayout && h.currentLease() == nil,"detach not permanent")
        first.foregrounded(); first.focusGained(); h.interrupted(.layoutUnavailable)
        try require(!first.resume() && first.attachForHostTest() == nil && first.frame(at:.nan,lease:fresh).disposition == .ignored && first.snapshot == retired,"retired owner revived")
        do { try first.reset(); throw TestFailure(description:"retired reset accepted") } catch ZxcSportTouchBinding.Failure.unavailable {}
        let (replacement,_)=try make(); try makeReady(replacement)
        let replacementState=replacement.snapshot, replacementLease=try lease(replacement)
        try require(replacementLease != fresh && replacement.frame(at:.nan,lease:fresh).disposition == .ignored,"cross-owner lease admitted")
        h.interrupted(.backgrounded); h.newPrimary(replacementLease)
        try require(replacement.snapshot == replacementState && replacement.frameLease == replacementLease,"old bound callbacks touched new owner")
        replacement.leave()
    }

    static func failedAttachmentAndWeakOwner() throws {
        let failed=try ZxcSportTouchBinding()
        try require(failed.attachForHostTest(success:false) == nil && failed.snapshot.phase == .inactive && failed.attachForHostTest() == nil && !failed.resume(),"failed attachment reused owner")
        var binding: ZxcSportTouchBinding? = try ZxcSportTouchBinding()
        weak var weakOwner=binding
        let h=binding!.attachForHostTest()!
        try makeReady(binding!)
        let old=try lease(binding!)
        binding!.leave(); binding=nil
        try require(weakOwner == nil && h.currentLease() == nil && h.begin(.gas,pad,old) == nil,"handler retained retired owner")
        h.newPrimary(old); h.allEnded(.cancelled,old); h.interrupted(.detached)
    }
}
