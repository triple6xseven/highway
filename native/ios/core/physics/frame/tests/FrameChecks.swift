import Foundation

/// Host-only integration test of input sampling, fixed tick scheduling,
/// lifecycle and committed world projection. It is not a second solver or
/// substitute for the original-JS cumulative physics parity gate.
@main
enum FrameChecks {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }
    static let pad = NativeInputPoint(x: 120, y: 120)
    static let gas = NativeArrowCommand(steer: 0, throttle: 1, brake: 0, handbrake: 0, nitro: false)
    static let brake = NativeArrowCommand(steer: 0, throttle: 0, brake: 1, handbrake: 0, nitro: false)
    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws {
        if !yes() { throw Failure(why) }
    }
    static func config(_ handling: String = "sport") throws -> GroundedPassConfiguration {
        try .init(handling: handling, ruleset: GroundedPassConfiguration.ruleset,
                  scope: "standalone-pass", stock: true, resolvedRailHistory: true)
    }
    static func lease(_ a: GroundedRideFrameAdapter) throws -> GroundedFrameLease {
        guard let lease = a.frameLease else { throw Failure("expected active lease") }
        return lease
    }
    static func touch(_ a: GroundedRideFrameAdapter, _ control: NativeArrowControl,
                      _ l: GroundedFrameLease, primary: Bool = false) throws -> NativeTouchReceipt {
        guard let r = a.begin(control, at: pad, startsNewSequence: primary, lease: l) else {
            throw Failure("missing touch receipt \(control)")
        }
        return r
    }
    static func projection(_ frame: GroundedRideFrameState, _ ride: GroundedRideSnapshot,
                           _ route: CanyonPassRoute, _ why: String) throws {
        let p = ride.ground.motion, q = ride.ground.suspension, actual = frame.pose
        let point = try route.point(at: p.s, lateral: p.x)
        let heading = try route.heading(at: p.s)
        let grade = try route.grade(at: p.s)
        let worldYaw = atan2(sin(heading + p.yaw), cos(heading + p.yaw))
        // Unlike JS-to-Swift transcendental parity this is direct invocation
        // of the exact SAME native solver/route, so equality is intentional.
        try require(frame.ride == ride && actual.t == ride.history.time && actual.s == p.s &&
                    actual.lateral == p.x && actual.x == point.x && actual.y == point.y && actual.z == point.z &&
                    actual.yaw == worldYaw && actual.roadHeading == heading && actual.roadGrade == grade &&
                    actual.speed == hypot(p.v, p.vx) && actual.relativeRoll == q.roll &&
                    actual.relativePitch == q.pitch && !frame.scoringAvailable, why + " state/pose projection")
    }

    struct Direct {
        var ride: GroundedCanyonRide
        var clock = TickClock()
        let route: CanyonPassRoute
        var timestamp: Double?
        var frames = 0, attempts = 0, commits = 0
        init(vehicleID: Int, configuration: GroundedPassConfiguration) throws {
            ride = try GroundedCanyonRide(vehicleID: vehicleID, configuration: configuration)
            route = try CanyonPassRoute(mode: configuration.drivetrainMode)
        }
        mutating func witness(_ frame: GroundedRideFrame, at time: Double,
                              command raw: NativeArrowCommand?, _ why: String) throws {
            frames += 1
            guard let last = timestamp else {
                timestamp = time
                try require(frame.disposition == .baseline && frame.scheduledTicks == 0 && frame.command == nil,
                            why + " epoch baseline")
                try projection(frame.state, ride.snapshot, route, why); return
            }
            timestamp = time
            let due = clock.add(time - last)
            try require(due >= 0 && frame.scheduledTicks == due, why + " original tick allocation")
            if due == 0 {
                try require(frame.disposition == .idle && frame.attemptedTicks == 0 && frame.committedTicks == 0 &&
                            frame.command == nil && frame.state.fractionalTicks == clock.remainder,
                            why + " zero-tick sample/commit")
                try projection(frame.state, ride.snapshot, route, why); return
            }
            guard let raw else { throw Failure(why + " missing expected manual command") }
            try require(frame.command == raw, why + " sampled manual command")
            let command = PassAssistCommand(steer: raw.steer, throttle: raw.throttle, brake: raw.brake,
                                            handbrake: raw.handbrake, nitro: raw.nitro)
            var attempted = 0, committed = 0
            var stopped: GroundedRideReceipt?
            for _ in 0..<due {
                let before = ride.snapshot
                let receipt = ride.step(command)
                attempted += 1
                if receipt.disposition == .advanced { committed += 1 }
                else if receipt.disposition != .waiting {
                    stopped = receipt
                    try require(ride.snapshot == before, why + " direct failed tick committed")
                    break
                }
            }
            attempts += attempted; commits += committed
            try require(frame.attemptedTicks == attempted && frame.committedTicks == committed,
                        why + " frame attempted/committed counts")
            if let stopped {
                try require(frame.disposition == .terminal && frame.state.phase == .terminal &&
                            frame.state.terminal == .ride(stopped) && frame.state.fractionalTicks == 0,
                            why + " exact terminal witness and discarded credit")
            } else {
                try require(frame.disposition == (committed > 0 ? .advanced : .waiting) &&
                            frame.state.phase == .driving && frame.state.terminal == nil &&
                            frame.state.fractionalTicks == clock.remainder, why + " active frame disposition")
            }
            try projection(frame.state, ride.snapshot, route, why)
        }
    }

    // Equal physically held command across distinct presentation schedules
    // must produce identical cumulative physics when allocated ticks agree.
    static func constantRide(_ id: Int, _ handling: String, _ hz: Int) throws -> GroundedRideSnapshot {
        let c = try config(handling)
        let a = try GroundedRideFrameAdapter(vehicleID: id, configuration: c)
        var d = try Direct(vehicleID: id, configuration: c)
        let l = try lease(a)
        _ = try touch(a, .gas, l, primary: true)
        let why = "constant \(id)/\(handling)/\(hz)hz"
        for n in 0...hz {
            let t = Double(n) / Double(hz)
            try d.witness(a.frame(at: t, lease: l), at: t, command: gas, why + " \(n)")
        }
        try require(d.commits == 120 && d.attempts == 120 && a.snapshot.ride.history.started &&
                    a.snapshot.pose.s > 0 && a.snapshot.pose.speed > 0, why + " actual admitted driving")
        return a.snapshot.ride
    }

    // Native pressure/steering/boost changes must reach the actual typed
    // ride once per sample. No artificial assist or replay takeover.
    static func variedRide(_ id: Int, _ handling: String) throws {
        let c = try config(handling)
        let a = try GroundedRideFrameAdapter(vehicleID: id, configuration: c)
        var d = try Direct(vehicleID: id, configuration: c)
        let l = try lease(a)
        var total = 0
        try d.witness(a.frame(at: 0, lease: l), at: 0, command: nil, "varied baseline")
        // Start on grid with no input (all due attempts wait, no true time).
        func batch(_ ticks: Int, _ command: NativeArrowCommand, _ label: String) throws {
            total += ticks
            let t = Double(total) / 120
            try d.witness(a.frame(at: t, lease: l), at: t, command: command, label)
        }
        try batch(4, .neutral, "initial grid wait")
        try require(a.snapshot.ride.history.ticks == 0 && !a.snapshot.ride.history.started, "grid did not advance")
        let g = try touch(a, .gas, l, primary: true)
        try batch(40, gas, "launch")
        let left = try touch(a, .left, l)
        a.move(g, to: .init(x: 120, y: 90), lease: l)
        try batch(12, .init(steer: -1, throttle: 0.5, brake: 0, handbrake: 0, nitro: false), "half pressure/left")
        let right = try touch(a, .right, l)
        try batch(9, .init(steer: 0, throttle: 0.5, brake: 0, handbrake: 0, nitro: false), "opposed arrows")
        a.end(left, terminal: .ended, lease: l)
        try batch(9, .init(steer: 1, throttle: 0.5, brake: 0, handbrake: 0, nitro: false), "right only")
        a.end(right, terminal: .lostCapture, lease: l)
        // Real pedal transfer from held gas to brake, rather than inventing
        // a simultaneous burn/unsupported line lock.
        a.move(g, to: pad, over: .brake, lease: l)
        try batch(8, brake, "pedal transfer/brake")
        a.move(g, to: pad, over: .nitro, lease: l)
        try batch(8, .init(steer: 0, throttle: 1, brake: 0, handbrake: 0, nitro: true), "pedal transfer/Nitro")
        a.end(g, terminal: .ended, lease: l)
        try batch(9, .neutral, "release")
        try require(d.commits == 95 && d.attempts == 99 && a.snapshot.ride.history.ticks == 95 &&
                    a.snapshot.phase == .driving, "varied controls fully exercised")
    }

    static func tapAndBounds() throws {
        let a = try GroundedRideFrameAdapter(vehicleID: 31, configuration: config())
        let l = try lease(a)
        let first = try touch(a, .gas, l)
        a.end(first, terminal: .cancelled, lease: l)
        let unrelated = try touch(a, .right, l)
        a.end(unrelated, terminal: .lostCapture, lease: l)
        let nitro = try touch(a, .nitro, l)
        a.end(nitro, terminal: .ended, lease: l)
        try require(a.frame(at: 0, lease: l).disposition == .baseline, "baseline consumes no input")
        let waiting = a.frame(at: 1.0 / 120, lease: l)
        try require(waiting.command == .neutral && waiting.disposition == .waiting && waiting.committedTicks == 0,
                    "cancel/lost/Nitro tap synthesized drive")
        let tap = try touch(a, .gas, l)
        a.end(tap, terminal: .ended, lease: l)
        let idle = a.frame(at: 1.5 / 120, lease: l)
        try require(idle.disposition == .idle && idle.command == nil, "fractional callbacks consumed tap")
        let duplicate = a.frame(at: 1.5 / 120, lease: l)
        try require(duplicate == idle, "same-time callback changed state")
        let one = a.frame(at: 2.0 / 120, lease: l)
        try require(one.command == gas && one.committedTicks == 1, "buffered gas not consumed once")
        let next = a.frame(at: 3.0 / 120, lease: l)
        try require(next.command == .neutral && next.committedTicks == 1, "buffered tap repeated across frames")
        // Maximum original admitted interval stays bounded and is not
        // converted into a 60-tick held command on invalid long gaps.
        let maxFrame = a.frame(at: 3.0 / 120 + 0.5, lease: l)
        try require(maxFrame.scheduledTicks == 60 && maxFrame.attemptedTicks == 60 &&
                    maxFrame.committedTicks == 60, "exact half-second bound")
        let before = a.snapshot.ride
        let stop = a.frame(at: 3.0 / 120 + 1.00001, lease: l)
        try require(stop.disposition == .interrupted && stop.state.interruption == .longInterval &&
                    stop.discardedGapSeconds == nil && stop.state.ride == before && stop.command == nil && stop.state.interruptions == 1 &&
                    stop.state.fractionalTicks == 0 && stop.state.discardedForegroundGaps == 0 && a.frameLease == nil, "long interval catch-up")
        try require(a.frame(at: .nan, lease: l).disposition == .ignored && a.snapshot == stop.state,
                    "stale invalid callback altered interruption")
        try require(a.resume(), "explicit interruption recovery")
        let fresh = try lease(a)
        try require(fresh != l && a.frame(at: 50_000, lease: fresh).disposition == .baseline && a.snapshot.ride == before,
                    "fresh interruption baseline retained elapsed debt")
        try require(a.snapshot.interruptions == 1 && a.snapshot.interruption == nil, "interruption diagnostic")
    }

    static func foregroundGapPolicy() throws {
        let c = try config()
        let a = try GroundedRideFrameAdapter(vehicleID: 31, configuration: c,
                                             foregroundGapPolicy: .discardForegroundInterval)
        var direct = try GroundedCanyonRide(vehicleID: 31, configuration: c)
        let route = try CanyonPassRoute(mode: c.drivetrainMode)
        let originalLease = try lease(a)
        func rejectPolicy(_ id: Int, _ cfg: GroundedPassConfiguration) throws {
            do {
                _ = try GroundedRideFrameAdapter(vehicleID: id, configuration: cfg,
                                                  foregroundGapPolicy: .discardForegroundInterval)
                throw Failure("foreground gap policy admitted outside ZXC Sport practice")
            } catch GroundedFrameError.unsupportedGapPolicy { }
        }
        try rejectPolicy(1,c)
        try rejectPolicy(31,config("pro"))
        try rejectPolicy(31,config("noobies"))
        try rejectPolicy(31,GroundedPassConfiguration(handling: "sport", ruleset: GroundedPassConfiguration.ruleset,
                       scope: "standalone-pass", stock: true, practice: false, resolvedRailHistory: true))
        try rejectPolicy(31,GroundedPassConfiguration(handling: "sport", ruleset: GroundedPassConfiguration.ruleset,
                       scope: "standalone-pass", stock: true, resolvedRailHistory: false))

        // The direct ride receives ONLY actual freshly scheduled command
        // ticks. Compare the complete state and pose after each step; no
        // catch-up/touch replay/reconstructed pose can satisfy this check.
        func sample(_ timestamp: Double, _ l: GroundedFrameLease, _ raw: NativeArrowCommand,
                    _ why: String, ticks: Int = 1) throws {
            let f = a.frame(at: timestamp, lease: l)
            try require(f.discardedGapSeconds == nil && f.command == raw && f.scheduledTicks == ticks &&
                        f.attemptedTicks == ticks && f.committedTicks == ticks && f.disposition == .advanced,
                        why + " actual fresh allocated/committed ticks")
            let command = PassAssistCommand(steer: raw.steer, throttle: raw.throttle, brake: raw.brake,
                                            handbrake: raw.handbrake, nitro: raw.nitro)
            for _ in 0..<ticks {
                let receipt = direct.step(command)
                try require(receipt.disposition == .advanced, why + " direct admitted tick")
            }
            try projection(f.state,direct.snapshot,route,why)
        }
        func gap(_ timestamp: Double, after previous: Double, _ l: GroundedFrameLease, _ why: String) throws {
            let before = a.snapshot, f = a.frame(at: timestamp, lease: l)
            try require(timestamp - previous > 0.5 && f.disposition == .schedulerGap &&
                        f.discardedGapSeconds == timestamp - previous && f.command == nil &&
                        f.scheduledTicks == 0 && f.attemptedTicks == 0 && f.committedTicks == 0,
                        why + " interval was not discarded without sampling")
            try require(a.frameLease == l && f.state.phase == .driving && f.state.foreground && f.state.focused &&
                        f.state.ride == before.ride && f.state.pose == before.pose && f.state.input == before.input &&
                        f.state.interruption == nil && f.state.terminal == nil && f.state.fractionalTicks == 0 &&
                        f.state.interruptions == before.interruptions + 1 &&
                        f.state.discardedForegroundGaps == before.discardedForegroundGaps + 1 && !a.resume(),
                        why + " changed explicit live owner, physics, touch ownership or clock count")
            try projection(f.state,direct.snapshot,route,why)
        }
        let pedal = try touch(a,.gas,originalLease)
        try require(a.frame(at: 0, lease: originalLease).disposition == .baseline, "gap setup baseline")
        let fraction = a.frame(at: 1.0 / 240, lease: originalLease)
        try require(fraction.disposition == .idle && fraction.state.fractionalTicks == 0.5 &&
                    fraction.command == nil, "gap setup accumulated half tick without sample")
        try gap(2,after:1.0/240,originalLease,"first foreground gap while held before launch")
        let rebased = a.frame(at: 2, lease: originalLease)
        let fractionalFresh = a.frame(at: 2 + 1.0/240, lease: originalLease)
        try require(rebased.disposition == .idle && rebased.state.fractionalTicks == 0 && rebased.command == nil &&
                    fractionalFresh.disposition == .idle && fractionalFresh.command == nil &&
                    fractionalFresh.state.ride == direct.snapshot,
                    "old fraction/time debt carried into the rebased frame")
        try sample(2 + 1.0/120,originalLease,gas,"same authentic held pedal after rebase")
        // A genuine release of an already sampled held pedal survives a
        // missed scheduler interval; no old sampled Gas command is reused.
        a.end(pedal,terminal:.ended,lease:originalLease)
        try gap(12,after:2+1.0/120,originalLease,"prolonged foreground gap after actual release")
        try sample(12+1.0/120,originalLease,.neutral,"fresh frame after real release")
        // A real unsampled ordinary tap preserves its existing reducer
        // semantics: pending until ONE fresh positive-tick command sample.
        let tap = try touch(a,.gas,originalLease)
        a.end(tap,terminal:.ended,lease:originalLease)
        try gap(30,after:12+1.0/120,originalLease,"unsampled ordinary tap across foreground gap")
        try sample(30+1.0/120,originalLease,gas,"genuine pending tap consumed once")
        try sample(30+2.0/120,originalLease,.neutral,"no old tap or sampled command replay")
        // A real ongoing swipe is not cancelled or synthesized by a mere
        // scheduler gap on the same eligible foreground lease.
        let lock = try touch(a,.gasLock,originalLease)
        a.move(lock,to:.init(x:120,y:70),lease:originalLease)
        try require(a.snapshot.input.gasLockArming && !a.snapshot.input.gasLocked,"provisional lock setup")
        try gap(60,after:30+2.0/120,originalLease,"same physical provisional swipe ownership")
        a.end(lock,terminal:.ended,at:.init(x:120,y:70),lease:originalLease)
        try require(a.snapshot.input.gasLocked && !a.snapshot.input.gasLockArming,"real completion latches only after gap")
        try sample(60+1.0/120,originalLease,gas,"intentional same-owner Gas Lock")
        try require(a.begin(.gasLock,at:pad,lease:originalLease) == nil && !a.snapshot.input.gasLocked,
                    "real unlock retained across scheduler policy")
        let admittedEdge = 60+1.0/120+0.5
        try sample(admittedEdge,originalLease,.neutral,"exact original half-second admitted bound",ticks:60)
        try gap(1000,after:admittedEdge,originalLease,"very long finite foreground interval discarded, not compressed")

        // Real coordinate invalidation and disabled lifecycle are still
        // independent gates. A scheduler gap cannot activate a stale lease,
        // restore a retired tap, or resume a suspended scene.
        a.layoutChanged(coordinatesInvalidated:true,lease:originalLease)
        let rotated = try lease(a), rotatedBefore = a.snapshot
        try require(rotated != originalLease && a.frame(at:50000,lease:originalLease).disposition == .ignored &&
                    a.snapshot == rotatedBefore,"stale epoch attempted foreground rebase")
        try require(a.frame(at:0,lease:rotated).disposition == .baseline,"new coordinate epoch baseline")
        a.backgrounded(); a.focusLost()
        let paused = a.snapshot
        try require(paused.phase == .paused && a.frameLease == nil &&
                    a.frame(at:99999,lease:rotated).disposition == .ignored && a.snapshot == paused &&
                    !a.resume(), "real background/focus cannot take foreground discard path")
        a.foregrounded(); try require(!a.resume(), "independent focus gate under scheduler policy")
        a.focusGained(); try require(a.snapshot.phase == .paused && a.frameLease == nil && a.resume(),"explicit resume after real lifecycle")
        let resumed = try lease(a)
        try require(a.frame(at:900,lease:resumed).disposition == .baseline,"resume clock does not catch up")
        try gap(902,after:900,resumed,"new explicit foreground epoch may discard a missed scheduler interval")
        let count = a.snapshot.interruptions, gapCount = a.snapshot.discardedForegroundGaps
        let beforeBackward = a.snapshot.ride
        let backward = a.frame(at:901,lease:resumed)
        try require(backward.disposition == .interrupted && backward.discardedGapSeconds == nil &&
                    backward.state.interruption == .reversedTimestamp && backward.state.ride == beforeBackward &&
                    backward.state.interruptions == count + 1 && backward.state.discardedForegroundGaps == gapCount && a.frameLease == nil,
                    "negative time cannot use foreground discard policy")
        try require(a.resume(), "explicit invalid-time recovery")
        let invalid = try lease(a)
        let bad = a.frame(at:.nan,lease:invalid)
        try require(bad.disposition == .interrupted && bad.discardedGapSeconds == nil &&
                    bad.state.interruption == .invalidTimestamp && a.frameLease == nil && bad.state.ride == beforeBackward &&
                    bad.state.interruptions == count + 2 && bad.state.discardedForegroundGaps == gapCount,
                    "non-finite time cannot use foreground discard policy")
        try a.reset()
        try require(a.snapshot.phase == .paused && a.snapshot.interruptions == 0 &&
                    a.snapshot.discardedForegroundGaps == 0 && a.frameLease == nil,
                    "new practice must clear discarded interval diagnostics and stay paused")

        // A genuine unsupported physical stop is not a missed scheduler
        // interval and cannot be bypassed with a later valid timestamp.
        let b = try GroundedRideFrameAdapter(vehicleID:31,configuration:c,foregroundGapPolicy:.discardForegroundInterval)
        let terminalLease = try lease(b)
        _ = try touch(b,.gas,terminalLease)
        _ = b.frame(at:0,lease:terminalLease)
        let launched = b.frame(at:1.0/120,lease:terminalLease)
        try require(launched.committedTicks == 1,"terminal loaded launch setup")
        _ = try touch(b,.brake,terminalLease)
        let stop = b.frame(at:2.0/120,lease:terminalLease)
        guard case .ride(let receipt)? = stop.state.terminal else { throw Failure("missing unsupported physical terminal") }
        try require(stop.disposition == .terminal && receipt.disposition == .unsupportedComponent &&
                    stop.state.ride == launched.state.ride && stop.discardedGapSeconds == nil && b.frameLease == nil,
                    "physical terminal confused with scheduler gap")
        try require(b.frame(at:1_000_000,lease:terminalLease).disposition == .ignored &&
                    b.snapshot == stop.state && !b.resume(),"terminal lease resurrected by later forward timestamp")
    }

    static func lifecycle() throws {
        let a = try GroundedRideFrameAdapter(vehicleID: 31, configuration: config())
        let old = try lease(a)
        let b = try GroundedRideFrameAdapter(vehicleID: 31, configuration: config())
        try require(b.frame(at: .nan, lease: old).disposition == .ignored && b.snapshot.interruptions == 0,
                    "different owner epoch admitted")
        let r = try touch(a, .gas, old)
        let turn = try touch(a, .right, old)
        let arming = try touch(a, .gasLock, old)
        a.move(arming, to: .init(x: 120, y: 70), lease: old)
        try require(a.frame(at: 0, lease: old).disposition == .baseline && a.snapshot.input.gasLockArming,
                    "provisional lock/input setup")
        _ = a.frame(at: 1.0 / 240, lease: old)
        try require(a.snapshot.fractionalTicks > 0, "missing fractional timing witness")
        a.backgrounded(); a.focusLost()
        let parked = a.snapshot
        try require(parked.phase == .paused && !parked.foreground && !parked.focused &&
                    parked.input.liveCount == 0 && !parked.input.gasLockArming && !parked.input.gasLocked &&
                    parked.fractionalTicks == 0 && a.frameLease == nil && !a.resume(), "background ownership/clock revoke")
        a.end(arming, terminal: .ended, at: .init(x: 120, y: 70), lease: old)
        try require(a.frame(at: 1_000, lease: old).disposition == .ignored && a.snapshot == parked,
                    "old callback or provisional latch after background")
        a.foregrounded()
        try require(!a.resume() && a.snapshot.phase == .paused, "focus is independently ineligible")
        a.focusGained()
        try require(a.snapshot.phase == .paused && a.frameLease == nil && a.resume(), "foreground auto-resume")
        let l = try lease(a)
        try require(l != old && a.begin(.gas, at: pad, lease: old) == nil,
                    "stale begin lease reused")
        a.move(r, to: pad, over: .nitro, lease: l)
        a.end(turn, terminal: .ended, lease: l)
        try require(a.frame(at: 5_000, lease: l).disposition == .baseline, "resume baseline")
        let sample = a.frame(at: 5_000 + 1.0 / 120, lease: l)
        try require(sample.command == .neutral && sample.committedTicks == 0 &&
                    sample.state.ride == parked.ride, "stale touch/catch-up after resume")
        // Deliberate same-ride latch survives pause, but only explicit
        // eligible Resume activates it. A sampled brake ends it.
        let lock = try touch(a, .gasLock, l)
        a.end(lock, terminal: .ended, at: .init(x: 120, y: 70), lease: l)
        try require(a.snapshot.input.gasLocked, "intentional Gas Lock not set")
        a.pause(); a.backgrounded()
        try require(a.snapshot.input.gasLocked && !a.resume(), "deliberate latch changed/auto-resumed")
        a.foregrounded(); try require(a.resume(), "eligible resume")
        let active = try lease(a)
        _ = a.frame(at: 8_000, lease: active)
        let held = a.frame(at: 8_000 + 1.0 / 120, lease: active)
        try require(held.command == gas && held.committedTicks == 1 && held.state.input.gasLocked, "deliberate resumed Gas Lock")
        let brakeTouch = try touch(a, .brake, active)
        let slowed = a.frame(at: 8_000 + 2.0 / 120, lease: active)
        try require(slowed.command == brake && !slowed.state.input.gasLocked, "brake not unlatching Gas Lock")
        a.end(brakeTouch, terminal: .cancelled, lease: active)
        let staleGas = try touch(a, .gas, active)
        a.layoutChanged(coordinatesInvalidated: false, lease: active)
        try require(a.frameLease == active && a.snapshot.input.liveCount == 1, "toolbar resize lost valid captured pedal")
        a.layoutChanged(coordinatesInvalidated: true, lease: active)
        let rotated = try lease(a)
        try require(rotated != active && a.snapshot.input.liveCount == 0 && a.snapshot.fractionalTicks == 0,
                    "coordinate invalidation failed")
        try require(a.frame(at: 8_001, lease: active).disposition == .ignored &&
                    a.frame(at: 8_001, lease: rotated).disposition == .baseline, "rotation stale frame catch-up")
        a.end(staleGas, terminal: .ended, lease: rotated)
        let rotationStep = a.frame(at: 8_001 + 1.0 / 120, lease: rotated)
        try require(rotationStep.command == .neutral, "rotation stale receipt synthesized tap")
        let pending = try touch(a, .gas, rotated)
        a.end(pending, terminal: .ended, lease: rotated)
        let lockReset = try touch(a, .gasLock, rotated)
        a.end(lockReset, terminal: .ended, at: .init(x: 120, y: 70), lease: rotated)
        try require(a.snapshot.input.gasLocked, "reset latch setup")
        try a.reset()
        let fresh = try lease(a)
        try require(fresh != rotated && a.snapshot.ride.history.ticks == 0 && !a.snapshot.input.gasLocked &&
                    a.snapshot.pose.s == 0 && a.snapshot.pose.speed == 0 && a.snapshot.interruptions == 0,
                    "fresh reset not clearing state")
        try require(a.frame(at: 99_999, lease: rotated).disposition == .ignored, "reset old frame lease")
        _ = a.frame(at: 99_999, lease: fresh)
        let first = a.frame(at: 99_999 + 1.0 / 120, lease: fresh)
        try require(first.command == .neutral && first.disposition == .waiting, "reset pending tap/latch replay")
        a.pause(); try a.reset()
        try require(a.snapshot.phase == .paused && a.frameLease == nil && a.resume(), "reset while paused auto-resumed")
        a.backgrounded(); try a.reset()
        try require(a.snapshot.phase == .paused && a.frameLease == nil && !a.resume(), "background reset resurrected owner")
        a.foregrounded(); try require(a.resume(), "explicit reset resume")
        let last = try lease(a); let heldGas = try touch(a, .gas, last)
        a.leave()
        let departed = a.snapshot
        a.foregrounded(); a.focusGained(); a.end(heldGas, terminal: .ended, lease: last)
        try require(!a.resume() && a.frame(at: 0, lease: last).disposition == .ignored &&
                    a.snapshot == departed && a.frameLease == nil, "departed owner resurrected by callback")
        do { try a.reset(); throw Failure("departed owner reset") }
        catch GroundedFrameError.inactiveOwner { }
    }

    static func timestampRefusals() throws {
        let a = try GroundedRideFrameAdapter(vehicleID: 31, configuration: config())
        for (i,t) in [Double.nan, .infinity, -.infinity, -1, GroundedRideFrameAdapter.maxMonotonicSeconds + 1].enumerated() {
            let l = try lease(a)
            _ = try touch(a, .gas, l)
            let before = a.snapshot.ride
            let result = a.frame(at: t, lease: l)
            try require(result.disposition == .interrupted && result.state.interruption == .invalidTimestamp &&
                        result.command == nil && result.state.ride == before && result.state.interruptions == i + 1 &&
                        result.state.input.liveCount == 0 && result.state.fractionalTicks == 0,
                        "invalid timestamp \(i)")
            try require(a.resume(), "invalid-time resume \(i)")
        }
        let l = try lease(a)
        try require(a.frame(at: 20, lease: l).disposition == .baseline, "reversed test baseline")
        let backward = a.frame(at: 19, lease: l)
        try require(backward.disposition == .interrupted && backward.state.interruption == .reversedTimestamp &&
                    backward.state.interruptions == 6 && backward.scheduledTicks == 0 && backward.command == nil,
                    "reverse timestamp not refused")
    }

    // Actual supported launch then original reverse gate. The multi-tick
    // frame stops at the exact first unsupported attempted native tick;
    // any remainder of that render callback is never silently executed.
    static func terminalReverse(_ id: Int) throws -> Int {
        let c = try config()
        let a = try GroundedRideFrameAdapter(vehicleID: id, configuration: c)
        var d = try Direct(vehicleID: id, configuration: c)
        let l = try lease(a), pedal = try touch(a, .gas, l)
        try d.witness(a.frame(at: 0, lease: l), at: 0, command: nil, "terminal initial")
        var total = 0
        for _ in 0..<10 {
            total += 20
            let t = Double(total) / 120
            try d.witness(a.frame(at: t, lease: l), at: t, command: gas, "terminal launch")
        }
        try require(a.snapshot.ride.history.ticks == 200 && a.snapshot.phase == .driving, "reverse launch")
        a.move(pedal, to: pad, over: .brake, lease: l)
        var stopped: GroundedRideFrame?
        // 16-tick batches straddle both original unsupported reverse ticks
        // (389 Kaido; 508 ZXC); compare the direct native witness, not a
        // relaxation of the separate original-JS numerical parity gate.
        for _ in 0..<30 {
            total += 16
            let t = Double(total) / 120
            let frame = a.frame(at: t, lease: l)
            try d.witness(frame, at: t, command: brake, "terminal brake \(total)")
            if frame.disposition == .terminal { stopped = frame; break }
        }
        guard let stopped, case .ride(let receipt)? = stopped.state.terminal else { throw Failure("missing actual reverse stop") }
        try require(receipt.disposition == .unsupportedReverse && receipt.reverse?.wouldReverse == true &&
                    receipt.attemptedTick == (id == 1 ? 389 : 508) &&
                    receipt.attemptedTick == receipt.committedTick + 1 &&
                    stopped.attemptedTicks < stopped.scheduledTicks && a.frameLease == nil &&
                    stopped.state.ride.history.ticks == receipt.committedTick && stopped.state.pose.t == stopped.state.ride.history.time,
                    "unsupported reverse not terminal at exact failed tick")
        a.end(pedal, terminal: .ended, lease: l)
        try require(a.begin(.gas, at: pad, lease: l) == nil && !a.resume() &&
                    a.frame(at: 100_000, lease: l).disposition == .ignored && a.snapshot == stopped.state,
                    "unsupported state bypass or stale input")
        try a.reset()
        try require(a.snapshot.terminal == nil && a.snapshot.phase == .driving &&
                    a.snapshot.ride.history.ticks == 0 && a.frameLease != l, "explicit reset after terminal")
        return receipt.attemptedTick
    }

    static func terminalTakeoffAndLineLock() throws {
        let c = try config()
        let a = try GroundedRideFrameAdapter(vehicleID: 31, configuration: c)
        var d = try Direct(vehicleID: 31, configuration: c)
        let l = try lease(a)
        _ = try touch(a, .nitro, l)
        let boosted = NativeArrowCommand(steer: 0, throttle: 1, brake: 0, handbrake: 0, nitro: true)
        try d.witness(a.frame(at: 0, lease: l), at: 0, command: nil, "takeoff baseline")
        var terminal: GroundedRideFrame?
        for n in 1...25 {
            let t = Double(n * 16) / 120
            let result = a.frame(at: t, lease: l)
            try d.witness(result, at: t, command: boosted, "takeoff tick batch \(n)")
            if result.disposition == .terminal { terminal = result; break }
        }
        guard let terminal, case .ride(let receipt)? = terminal.state.terminal else { throw Failure("missing takeoff stop") }
        try require(receipt.disposition == .unsupportedTakeoff && receipt.takeoff?.wouldLiftOff == true &&
                    receipt.attemptedTick == 321 && receipt.committedTick == 320 &&
                    terminal.attemptedTicks == 1 && terminal.scheduledTicks == 16 && terminal.committedTicks == 0 &&
                    a.frameLease == nil && !a.resume(), "actual airborne branch was not refused atomically")
        try a.reset()
        let fresh = try lease(a)
        _ = try touch(a, .gas, fresh)
        _ = a.frame(at: 0, lease: fresh)
        let ground = a.frame(at: 1.0 / 120, lease: fresh)
        try require(ground.committedTicks == 1 && ground.state.ride.ground.suspension.frontLoad > 0 &&
                    ground.state.ride.ground.suspension.rearLoad > 0, "line-lock loaded setup")
        _ = try touch(a, .brake, fresh)
        let blocked = a.frame(at: 11.0 / 120, lease: fresh)
        guard case .ride(let overlap)? = blocked.state.terminal else { throw Failure("missing unsupported two-pedal stop") }
        try require(overlap.disposition == .unsupportedComponent && overlap.component == "unsupportedLineLock" &&
                    overlap.attemptedTick == 2 && overlap.committedTick == 1 && blocked.scheduledTicks == 10 &&
                    blocked.attemptedTicks == 1 && blocked.committedTicks == 0 && blocked.state.ride == ground.state.ride &&
                    blocked.state.pose == ground.state.pose && !blocked.state.input.manualDriveActive && a.frameLease == nil,
                    "unsupported two-pedal maneuver silently reduced/committed")
    }

    static func main() throws {
        var deterministic = 0
        for id in [1,31] {
            for handling in ["sport","pro","noobies"] {
                let base = try constantRide(id, handling, 120)
                for hz in [30,60,90,144] {
                    let other = try constantRide(id, handling, hz)
                    try require(base == other, "held input depends on rendering rate \(id)/\(handling)/\(hz)")
                    deterministic += 1
                }
                try variedRide(id, handling)
            }
        }
        try tapAndBounds(); try foregroundGapPolicy(); try lifecycle(); try timestampRefusals()
        let reverseKaido = try terminalReverse(1), reverseZxc = try terminalReverse(31)
        try terminalTakeoffAndLineLock()
        print("PASS grounded frame owner: \(deterministic) exact cross-rate trajectories, six varied touch traces, bounded clock, scoped foreground scheduler gap discard, stale-owner/reset/lifecycle guards, reverse stops \(reverseKaido)/\(reverseZxc), takeoff 321, unsupported two-pedal 2")
    }
}
