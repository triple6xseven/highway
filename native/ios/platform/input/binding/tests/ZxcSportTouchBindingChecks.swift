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
        try gapPolicyAdmission()
        try diagnosticAggregateAndHUD()
        try staleLifecycle()
        try collisionAndCoordinates()
        try resetDetachAndFreshOwner()
        try failedAttachmentAndWeakOwner()
        print("Restricted ZXC Sport touch binding: 8 host scenario groups; actual frame/reducer/identity/geometry stack, no UIKit activation")
    }

    static func diagnosticAggregateAndHUD()throws {
        let (binding,h)=try make();try makeReady(binding)
        var observed:[NativeBindingDiagnosticInput]=[]
        binding.onDiagnosticInput={ observed.append($0) }
        let active=try lease(binding);var router=Router(handlers:h)
        try require(router.begin(1,control:.gas,point:pad),"diagnostic genuine receipt")
        router.move(1,point:pad,over:.gas)
        router.end(1,terminal:.cancelled,point:nil);router.finishPhysicalSequence(terminal:.cancelled)
        try require(h.begin(.gas,NativeInputPoint(x:.nan,y:0),active)==nil,"invalid actual begin")
        guard let old=h.begin(.gas,pad,active) else { throw TestFailure(description:"diagnostic stale receipt witness") }
        router.interrupt(.focusLost);h.end(old,.ended,pad,active)
        try require(observed.contains(.primarySequence) && observed.contains(.beginGranted) &&
                    observed.contains(.beginNoReceipt) && observed.contains(.move) && observed.contains(.cancelled) &&
                    observed.contains(.allEnded) && observed.contains(.surfaceInterrupted) &&
                    observed.contains(.staleOrIneligible),"fixed-category diagnostic hook misses actual event/refusal")
        let stopped=binding.snapshot
        binding.onDiagnosticInput=nil;h.end(old,.ended,pad,active)
        try require(binding.snapshot==stopped && observed.last == .staleOrIneligible,
                    "diagnostic sink changed lifecycle or logs after disabled")
        binding.leave()
        // Verify the stable extra 92x44 top-right Logs obstacle cannot
        // occupy steering/pedals in the same measured host layout fixtures.
        let logs=CGRect(x:safe.maxX-106-8-92,y:safe.minY+50,width:92,height:44)
        guard let layout=NativeArrowSurfaceLayout.make(viewport:viewport,safe:safe,occupied:chrome+[logs],heading:title) else {
            throw TestFailure(description:"Logs HUD obstacle made normal landscape controls uncertifiable")
        }
        try require(layout.frames.count==7 && layout.frames.values.allSatisfy{ !$0.intersects(logs) },
                    "Logs HUD overlaps certified touch target")
    }

    // The test uses the same restricted configuration and backing/flight
    // flags as the actual Practice stage, through the real physical router.
    static func foregroundSchedulerGap() throws {
        let binding=try ZxcSportTouchBinding(allowsPracticeBacking:true,allowsPracticeFlight:true,
                                            foregroundGapPolicy:.discardForegroundInterval)
        guard let h=binding.attachForHostTest() else { throw TestFailure(description:"gap attachment") }
        try makeReady(binding)
        let l=try lease(binding);var r=Router(handlers:h)
        var direct=try GroundedCanyonRide(vehicleID:31,configuration:GroundedZxcSportLab.configuration(),
                                        allowsPracticeBacking:true,allowsPracticeFlight:true)
        let gasRight=NativeArrowCommand(steer:1,throttle:1,brake:0,handbrake:0,nitro:false)
        func step(_ at:Double,_ raw:NativeArrowCommand,_ why:String) throws {
            let f=binding.frame(at:at,lease:l)
            let receipt=direct.step(PassAssistCommand(steer:raw.steer,throttle:raw.throttle,brake:raw.brake,
                                                     handbrake:raw.handbrake,nitro:raw.nitro))
            try require(f.command == raw && f.scheduledTicks == 1 && f.attemptedTicks == 1 &&
                        f.committedTicks == 1 && f.disposition == .advanced &&
                        receipt.disposition == .advanced && f.state.ride == direct.snapshot,
                        why + " must equal exactly one direct physics tick")
        }
        var previousTimestamp=0.0
        func gap(_ at:Double,_ why:String) throws {
            let before=binding.snapshot, f=binding.frame(at:at,lease:l)
            try require(f.state.phase == .driving && binding.frameLease == l && h.currentLease() == l,
                        why + " eligible foreground delay must not manufacture Pause")
            try require(f.scheduledTicks == 0 && f.attemptedTicks == 0 && f.committedTicks == 0 &&
                        f.command == nil && f.state.pose == before.pose && f.state.ride == before.ride &&
                        f.state.input == before.input && f.state.fractionalTicks == 0 &&
                        f.disposition == .schedulerGap && f.discardedGapSeconds == at-previousTimestamp &&
                        f.state.discardedForegroundGaps == before.discardedForegroundGaps+1 &&
                        f.state.interruption == nil && f.state.interruptions == before.interruptions+1 &&
                        !binding.resume(),why + " must discard all elapsed time without resuming or sampling")
            previousTimestamp=at
        }
        try require(r.begin(1,control:.gas,point:pad) && r.begin(2,control:.right,point:pad),"gap held gas/right")
        try require(binding.frame(at:0,lease:l).disposition == .baseline,"gap baseline")
        try step(1.0/120,gasRight,"first held tick")
        try require(binding.frame(at:1.0/80,lease:l).disposition == .idle && binding.snapshot.fractionalTicks > 0,"gap fraction witness")
        previousTimestamp=1.0/80
        try gap(2,"held before long frame")
        try require(binding.frame(at:2,lease:l).disposition == .idle && binding.snapshot.fractionalTicks == 0,
                    "must rebase exact late timestamp")
        r.end(2,terminal:.cancelled,point:nil)
        try step(2+1.0/120,gas,"surviving held gas after actual cancelled steer")
        r.end(1,terminal:.ended,point:pad);r.finishPhysicalSequence(terminal:.ended)
        previousTimestamp=2+1.0/120
        try gap(4,"released gas")
        try step(4+1.0/120,.neutral,"released gas cannot resurrect")
        // A cancelled, never sampled Gas touch never creates a tap.
        try require(r.begin(3,control:.gas,point:pad),"new unsampled pedal")
        r.end(3,terminal:.cancelled,point:nil);r.finishPhysicalSequence(terminal:.cancelled)
        previousTimestamp=4+1.0/120
        try gap(6,"cancelled unsampled gas")
        try step(6+1.0/120,.neutral,"cancelled gas not buffered")
        // One genuinely completed short tap keeps the existing one-sample
        // reducer contract, with no accumulation of old elapsed ticks.
        try require(r.begin(4,control:.gas,point:pad),"real completed tap")
        r.end(4,terminal:.ended,point:pad);r.finishPhysicalSequence(terminal:.ended)
        previousTimestamp=6+1.0/120
        try gap(8,"completed tap")
        try step(8+1.0/120,gas,"completed tap consumed once")
        try step(8+2.0/120,.neutral,"completed tap not replayed")
        // A provisional swipe cannot latch merely because time was missed.
        try require(r.begin(5,control:.gasLock,point:pad),"lock swipe begin")
        r.move(5,point:swipe,over:nil)
        previousTimestamp=8+2.0/120
        try gap(10,"provisional lock")
        try require(binding.snapshot.input.gasLockArming && !binding.snapshot.input.gasLocked,"gap latched uncompleted lock")
        r.end(5,terminal:.cancelled,point:nil);r.finishPhysicalSequence(terminal:.cancelled)
        try step(10+1.0/120,.neutral,"cancelled lock not driving")
        try require(r.begin(6,control:.gasLock,point:pad),"intentional lock begin")
        r.move(6,point:swipe,over:nil);r.end(6,terminal:.ended,point:swipe);r.finishPhysicalSequence(terminal:.ended)
        previousTimestamp=10+1.0/120
        try gap(12,"intentional same-owner lock")
        try step(12+1.0/120,gas,"latched throttle remains deliberate")
        r.begin(7,control:.gasLock,point:pad);r.end(7,terminal:.ended,point:pad);r.finishPhysicalSequence(terminal:.ended)
        try step(12+2.0/120,.neutral,"unlock after gap")

        // Real lifecycle loss must retire old lease/held contacts, even if
        // the next delivered timestamp is a perfectly finite forward one.
        guard let stale=h.begin(.gas,pad,l) else { throw TestFailure(description:"stale receipt setup") }
        r.interrupt(.focusLost)
        let paused=binding.snapshot
        h.end(stale,.ended,pad,l)
        try require(binding.frame(at:900,lease:l).disposition == .ignored && binding.snapshot == paused &&
                    binding.frameLease == nil && !binding.resume(),"focus loss must fail closed")
        binding.focusGained()
        try require(binding.snapshot.phase == .paused && binding.frameLease == nil && binding.resume(),"focus gain requires deliberate Resume")
        let fresh=try lease(binding)
        try require(fresh != l && binding.frame(at:1000,lease:fresh).disposition == .baseline &&
                    binding.frame(at:1000+1.0/120,lease:fresh).command == .neutral,"stale gas at fresh lease")
        h.end(stale,.ended,pad,l);h.allEnded(.ended,l)
        try require(binding.frame(at:1000+2.0/120,lease:fresh).command == .neutral,"old receipt resurrected")
        r.interrupt(.backgrounded)
        let background=binding.snapshot
        try require(binding.frame(at:5000,lease:fresh).disposition == .ignored && binding.snapshot == background &&
                    !binding.resume(),"background gap did not remain paused")
        binding.foregrounded();binding.focusGained()
        try require(binding.frameLease == nil && binding.snapshot.phase == .paused && binding.resume(),"background gain cannot auto-resume")
        let resumed=try lease(binding)
        _=binding.frame(at:2000,lease:resumed)
        let reverse=binding.frame(at:1999,lease:resumed)
        try require(reverse.disposition == .interrupted && reverse.state.interruption == .reversedTimestamp && binding.frameLease == nil,
                    "backward timestamp must interrupt even opted in")
        try require(binding.resume(),"deliberate recovery from reversal")
        let valid=try lease(binding)
        let bad=binding.frame(at:.nan,lease:valid)
        try require(bad.disposition == .interrupted && bad.state.interruption == .invalidTimestamp && binding.frameLease == nil,
                    "invalid timestamp must interrupt even opted in")
        try require(bad.state.discardedForegroundGaps == 6 && bad.state.interruptions == 8,
                    "invalid/reversed callbacks counted as foreground drops")
        try binding.reset()
        try require(binding.snapshot.phase == .paused && binding.frameLease == nil &&
                    binding.snapshot.discardedForegroundGaps == 0 && binding.snapshot.interruptions == 0,
                    "new explicit ride resets diagnostics but cannot resume paused owner")
        binding.leave()
    }

    static func gapPolicyAdmission() throws {
        let fixed=try GroundedZxcSportLab.configuration()
        let pro=try GroundedPassConfiguration(handling:"pro",ruleset:GroundedPassConfiguration.ruleset,
                     scope:"standalone-pass",stock:true,resolvedRailHistory:true)
        let timed=try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,
                     scope:"standalone-pass",stock:true,practice:false,resolvedRailHistory:true)
        let unresolved=try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,
                     scope:"standalone-pass",stock:true,resolvedRailHistory:false)
        let adjusted=try GroundedPassConfiguration(handling:"sport",ruleset:GroundedPassConfiguration.ruleset,
                     scope:"standalone-pass",stock:true,speedAssist:0.5,resolvedRailHistory:true)
        for (id,config) in [(1,fixed),(31,pro),(31,timed),(31,unresolved),(31,adjusted)] {
            do {
                _=try GroundedRideFrameAdapter(vehicleID:id,configuration:config,foregroundGapPolicy:.discardForegroundInterval)
                throw TestFailure(description:"unqualified mode admitted foreground gap policy")
            } catch GroundedFrameError.unsupportedGapPolicy { }
        }
        // The default binding and generic frame owner are still strict.
        let (strict,_)=try make();try makeReady(strict)
        let old=try lease(strict)
        _=strict.frame(at:0,lease:old)
        let strictStop=strict.frame(at:1,lease:old)
        try require(strictStop.disposition == .interrupted && strictStop.state.interruption == .longInterval &&
                    strictStop.state.discardedForegroundGaps == 0 && strict.frameLease == nil,"default binding must stay strict")
        strict.leave()
        // The observed Release UI failure was still at the no-throttle grid.
        // Establish that exact eligibility state with a real explicit Resume.
        let grid=try ZxcSportTouchBinding(allowsPracticeBacking:true,allowsPracticeFlight:true,
                                        foregroundGapPolicy:.discardForegroundInterval)
        guard let gh=grid.attachForHostTest() else { throw TestFailure(description:"grid attachment") }
        try makeReady(grid)
        let gl=try lease(grid),start=grid.snapshot
        _=grid.frame(at:0,lease:gl)
        let delayed=grid.frame(at:1,lease:gl)
        try require(delayed.disposition == .schedulerGap && delayed.state.phase == .driving &&
                    delayed.state.ride == start.ride && delayed.state.pose == start.pose &&
                    delayed.command == nil && grid.frameLease == gl,"eligible grid delay changed mode/physics")
        let waiting=grid.frame(at:1+1.0/120,lease:gl)
        try require(waiting.disposition == .waiting && waiting.command == .neutral &&
                    waiting.committedTicks == 0 && waiting.state.ride == start.ride,"fresh neutral tick must keep grid")
        var router=Router(handlers:gh)
        try require(router.begin(1,control:.gas,point:pad),"grid actual gas after delay")
        let launch=grid.frame(at:1+2.0/120,lease:gl)
        try require(launch.disposition == .advanced && launch.command == gas && launch.committedTicks == 1,
                    "grid launches only from actual fresh gas")
        grid.leave()
        let a=try GroundedRideFrameAdapter(vehicleID:31,configuration:fixed,foregroundGapPolicy:.discardForegroundInterval)
        guard let l=a.frameLease else { throw TestFailure(description:"eligible gap test lease") }
        _=a.frame(at:0,lease:l)
        let exactly=a.frame(at:0.5,lease:l)
        try require(exactly.scheduledTicks == 60 && exactly.disposition == .waiting &&
                    exactly.state.discardedForegroundGaps == 0,"exact original admitted half-second boundary")
        // Explicit pause and layout invalidation are independent of timing.
        let held=a.begin(.gas,at:pad,lease:l)
        try require(held != nil,"held gas before layout")
        a.layoutChanged(coordinatesInvalidated:true,lease:l)
        guard let changed=a.frameLease else { throw TestFailure(description:"new layout lease") }
        try require(changed != l && a.frame(at:100,lease:l).disposition == .ignored,"old layout cannot discard gap")
        _=a.frame(at:1,lease:changed)
        a.end(held!,terminal:.ended,at:pad,lease:l)
        try require(a.frame(at:2,lease:changed).disposition == .schedulerGap &&
                    a.frame(at:2+1.0/120,lease:changed).command == .neutral,"stale gas not admitted by new gap")
        a.pause()
        let paused=a.snapshot
        try require(a.frame(at:500,lease:changed).disposition == .ignored && a.snapshot == paused &&
                    a.frameLease == nil,"explicit pause cannot admit foreground gap")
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
