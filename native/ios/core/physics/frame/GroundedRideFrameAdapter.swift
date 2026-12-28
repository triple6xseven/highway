import Foundation

/// Process-local epoch, not persistent authority. The platform retains the
/// lease captured at a real callback's dispatch; an old callback must never
/// be retagged with the current lease. Distinct owners cannot share epochs.
struct GroundedFrameLease: Equatable {
    fileprivate let token: UUID
    fileprivate init() { token = UUID() }
}

enum GroundedRideFramePhase: Equatable {
    case driving, paused, interrupted, terminal, inactive
}

enum GroundedFrameInterruption: Equatable {
    case invalidTimestamp, reversedTimestamp, longInterval
}

enum GroundedFrameTerminal: Equatable {
    case ride(GroundedRideReceipt)
    case invalidPose
}

enum GroundedFrameDisposition: Equatable {
    case baseline, idle, waiting, advanced, ignored, interrupted, terminal
    // Same eligible owner; missed scheduler interval, no sampled command or ticks.
    case schedulerGap
}

enum GroundedForwardGapPolicy: Equatable {
    case interrupt, discardForegroundInterval
}

enum GroundedFrameError: Error, Equatable { case invalidPose, inactiveOwner, unsupportedGapPolicy }

/// Renderer-independent projection of the last committed ride state.
/// X right at the start, Y up, forward -Z. World
/// yaw is right-positive. Chassis pitch/roll remain raw solver-relative
/// values, not guessed rendering rotations. No reference-tape sampling,
/// smoothing, extrapolation or graphics settings are involved.
struct GroundedRidePose: Equatable {
    let t, s, lateral, x, y, z, yaw, speed: Double
    let roadHeading, roadGrade, relativeRoll, relativePitch: Double
    let groundY, airY, airPitch, rigidRoll: Double
    let airborne: Bool

    fileprivate init(route: CanyonPassRoute, snapshot: GroundedRideSnapshot) throws {
        let motion = snapshot.ground.motion, suspension = snapshot.ground.suspension
        let point = try route.point(at: motion.s, lateral: motion.x)
        let roadHeading = try route.heading(at: motion.s)
        let roadGrade = try route.grade(at: motion.s)
        let combined = roadHeading + motion.yaw
        let yaw = atan2(sin(combined), cos(combined))
        let speed = snapshot.history.reverseSpeed > 0 ? snapshot.history.reverseSpeed : hypot(motion.v, motion.vx)
        let height = snapshot.crest?.airY ?? 0
        let values = [height, point.y + height, suspension.airPitch, suspension.tumbleRoll, snapshot.history.time, motion.s, motion.x, point.x, point.y, point.z,
                      yaw, speed, roadHeading, roadGrade, suspension.roll, suspension.pitch]
        guard values.allSatisfy({ $0.isFinite }), snapshot.history.time >= 0,
              motion.s >= 0, speed >= 0, height >= 0 else { throw GroundedFrameError.invalidPose }
        t = snapshot.history.time; s = motion.s; lateral = motion.x
        x = point.x; y = point.y + height; z = point.z
        groundY = point.y; airY = height; airPitch = suspension.airPitch; rigidRoll = suspension.tumbleRoll
        airborne = snapshot.crest?.airborne ?? false; self.yaw = yaw; self.speed = speed
        self.roadHeading = roadHeading; self.roadGrade = roadGrade
        relativeRoll = suspension.roll; relativePitch = suspension.pitch
    }
}

/// Read-only input presentation. No touch receipt, physical coordinate,
/// mutable reducer or independently synthesised command leaves the owner.
struct GroundedRideFrameInput: Equatable {
    let phase: NativeArrowPhase
    let gasLocked, gasLockArming, manualDriveActive: Bool
    let gasLockProgress: Double
    let liveCount: Int
}

struct GroundedRideFrameState: Equatable {
    let phase: GroundedRideFramePhase
    let pose: GroundedRidePose
    let input: GroundedRideFrameInput
    let ride: GroundedRideSnapshot
    let foreground, focused: Bool
    let interruption: GroundedFrameInterruption?
    let interruptions: Int
    let discardedForegroundGaps: Int
    let terminal: GroundedFrameTerminal?
    // Diagnostic only; not a pose interpolation input or a game timer.
    let fractionalTicks: Double
    var scoringAvailable: Bool { false }
}

/// Per-callback evidence distinguishes elapsed fixed-clock ticks, attempted
/// steps (including a waiting start grid or failed attempt) and actual
/// commits. The last sampled command is a diagnostic immutable snapshot;
/// there is deliberately no command-injection method.
struct GroundedRideFrame: Equatable {
    let state: GroundedRideFrameState
    let disposition: GroundedFrameDisposition
    let scheduledTicks, attemptedTicks, committedTicks: Int
    let command: NativeArrowCommand?
    // Diagnostic only, populated for a discarded eligible forward interval.
    let discardedGapSeconds: Double?
}

/// Development-only owner of one admitted stock, clear, standalone Canyon
/// practice ride and ONE touch reducer. Call synchronously on the same
/// input/frame owner thread; no timers, UIKit, Metal, global event hooks,
/// replay, telemetry or network authority. Actual device integration and the
/// complete original-source native ride parity gate are still required.
final class GroundedRideFrameAdapter {
    static let maxDeltaSeconds = 0.5 // original TickClock admission limit
    static let maxMonotonicSeconds = 1_000_000_000.0
    private let allowsPracticeBacking: Bool
    private let allowsPracticeFlight: Bool
    private let allowsPracticePureRoll: Bool
    private let referenceTrig: PassReferenceTrig
    private let configuration: GroundedPassConfiguration
    private let foregroundGapPolicy: GroundedForwardGapPolicy
    private let route: CanyonPassRoute
    private var ride: GroundedCanyonRide
    private var input = LandscapeArrowInput()
    private var clock = TickClock()
    private var lastTimestamp: Double?
    private var phase: GroundedRideFramePhase = .driving
    private var pose: GroundedRidePose
    private var foreground = true, focused = true
    private var interruption: GroundedFrameInterruption?
    private var discardedForegroundGaps = 0
    private var terminal: GroundedFrameTerminal?
    private(set) var frameLease: GroundedFrameLease?

    var vehicleID: Int { ride.vehicleID }
    var vehicleName: String { ride.vehicleName }
    var snapshot: GroundedRideFrameState {
        .init(phase: phase, pose: pose,
              input: .init(phase: input.phase, gasLocked: input.gasLocked,
                           gasLockArming: input.gasLockArming, manualDriveActive: input.manualDriveActive,
                           gasLockProgress: input.gasLockProgress, liveCount: input.liveCount),
              ride: ride.snapshot, foreground: foreground, focused: focused,
              interruption: interruption, interruptions: clock.interruptions,
              discardedForegroundGaps: discardedForegroundGaps,
              terminal: terminal, fractionalTicks: clock.remainder)
    }

    init(vehicleID: Int, configuration: GroundedPassConfiguration, allowsPracticeBacking: Bool = false,
         allowsPracticeFlight: Bool = false, allowsPracticePureRoll: Bool = false,
         foregroundGapPolicy: GroundedForwardGapPolicy = .interrupt, referenceTrig: PassReferenceTrig = .platform) throws {
        // The default stays strict. Admit dropped foreground time only in
        // the explicitly chosen, fixed offline ZXC Sport practice context.
        // GroundedPassConfiguration already enforces stock standalone-pass.
        if foregroundGapPolicy == .discardForegroundInterval {
            guard vehicleID == 31, configuration.handling == .sport,
                  configuration.practice, configuration.resolvedRailHistory,
                  configuration.assistMode.speedAssist == 1, configuration.assistMode.lockAssist == 1,
                  configuration.assistMode.counterAssist == 1 else {
                throw GroundedFrameError.unsupportedGapPolicy
            }
        }
        // Construct both against the same typed mode; do not silently
        // replace an invalid/unsupported requested configuration.
        let route = try CanyonPassRoute(mode: configuration.drivetrainMode, referenceTrig: referenceTrig)
        let ride = try GroundedCanyonRide(vehicleID: vehicleID, configuration: configuration, allowsPracticeBacking: allowsPracticeBacking, allowsPracticeFlight: allowsPracticeFlight, allowsPracticePureRoll: allowsPracticePureRoll, referenceTrig: referenceTrig)
        let pose = try GroundedRidePose(route: route, snapshot: ride.snapshot)
        self.allowsPracticeBacking = allowsPracticeBacking
        self.allowsPracticeFlight = allowsPracticeFlight
        self.allowsPracticePureRoll = allowsPracticePureRoll
        self.referenceTrig = referenceTrig
        self.foregroundGapPolicy = foregroundGapPolicy
        self.configuration = configuration; self.route = route
        self.ride = ride; self.pose = pose
        input.beginRide(); frameLease = GroundedFrameLease()
    }

    private func accepts(_ lease: GroundedFrameLease) -> Bool {
        phase == .driving && foreground && focused && frameLease == lease
    }

    // Event adapters use only the authentic captured lease and receipt. The
    // reducer's existing per-touch ownership decides all held/tap/pressure,
    // brake/nitro and deliberate Gas Lock behaviour.
    @discardableResult
    func begin(_ control: NativeArrowControl, at point: NativeInputPoint,
               startsNewSequence: Bool = false, lease: GroundedFrameLease) -> NativeTouchReceipt? {
        guard accepts(lease) else { return nil }
        return input.begin(control, at: point, startsNewSequence: startsNewSequence)
    }
    func move(_ receipt: NativeTouchReceipt, to point: NativeInputPoint,
              over: NativeArrowControl? = nil, lease: GroundedFrameLease) {
        guard accepts(lease) else { return }
        input.move(receipt, to: point, over: over)
    }
    func end(_ receipt: NativeTouchReceipt, terminal: NativeTouchTerminal,
             at point: NativeInputPoint? = nil, lease: GroundedFrameLease) {
        guard accepts(lease) else { return }
        input.end(receipt, terminal: terminal, at: point)
    }
    func allTouchesEnded(terminal: NativeTouchTerminal, lease: GroundedFrameLease) {
        guard accepts(lease) else { return }
        input.allTouchesEnded(terminal: terminal)
    }
    func newPrimarySequence(lease: GroundedFrameLease) {
        guard accepts(lease) else { return }
        input.newPrimarySequence()
    }
    func layoutChanged(coordinatesInvalidated: Bool, lease: GroundedFrameLease) {
        guard accepts(lease) else { return }
        input.layoutChanged(coordinatesInvalidated: coordinatesInvalidated)
        if coordinatesInvalidated {
            // Old coordinates, queued events and any partial frame clock
            // are no longer applicable; the intentional same-ride latch
            // has the exact preservation semantics of the input reducer.
            discardFrameTime(); frameLease = GroundedFrameLease()
        }
    }

    private func discardFrameTime() {
        frameLease = nil; lastTimestamp = nil; clock.reset()
    }

    // Deliberate same-ride pause preserves a deliberate Gas Lock selection,
    // but no physical owner, buffered tap or provisional lock gesture. This
    // is not the yet-unported synchronous same-drive Retry/Recover path.
    func pause() {
        guard phase == .driving else { return }
        input.pause(); phase = .paused; discardFrameTime()
    }
    func backgrounded() { foreground = false; pause() }
    func foregrounded() { foreground = true } // never auto-resume
    func focusLost() { focused = false; pause() }
    func focusGained() { focused = true } // never auto-resume

    @discardableResult
    func resume() -> Bool {
        guard (phase == .paused || phase == .interrupted), foreground, focused,
              input.resume() else { return false }
        discardFrameTime(); interruption = nil
        phase = .driving; frameLease = GroundedFrameLease(); return true
    }

    /// Explicit new practice from the pinned starting grid, not a hot Retry
    /// or Recover. All touch receipts/latch/taps/old render callbacks retire.
    /// A paused/interrupted or background/focus-ineligible owner stays
    /// paused: changing ride data never implicitly resumes from lifecycle.
    /// Leaving this owner is permanent; create another owner explicitly.
    func reset() throws {
        guard phase != .inactive else { throw GroundedFrameError.inactiveOwner }
        let next = try GroundedCanyonRide(vehicleID: ride.vehicleID, configuration: configuration, allowsPracticeBacking: allowsPracticeBacking, allowsPracticeFlight: allowsPracticeFlight, allowsPracticePureRoll: allowsPracticePureRoll, referenceTrig: referenceTrig)
        let nextPose = try GroundedRidePose(route: route, snapshot: next.snapshot)
        let canDrive = foreground && focused && (phase == .driving || phase == .terminal)
        ride = next; pose = nextPose; terminal = nil; interruption = nil
        discardFrameTime(); clock = TickClock(); discardedForegroundGaps = 0
        // Keep the SAME reducer instance so serial receipts from previous
        // rides cannot become valid again after the reset.
        input.beginRide()
        if canDrive { phase = .driving; frameLease = GroundedFrameLease() }
        else { input.pause(); phase = .paused }
    }

    func leave() {
        input.leaveRide(); discardFrameTime(); phase = .inactive
        interruption = nil
    }

    private func result(_ disposition: GroundedFrameDisposition, scheduled: Int = 0,
                        attempted: Int = 0, committed: Int = 0,
                        command: NativeArrowCommand? = nil, discardedGapSeconds: Double? = nil) -> GroundedRideFrame {
        .init(state: snapshot, disposition: disposition, scheduledTicks: scheduled,
              attemptedTicks: attempted, committedTicks: committed, command: command,
              discardedGapSeconds: discardedGapSeconds)
    }

    private func interrupt(_ reason: GroundedFrameInterruption) -> GroundedRideFrame {
        // Caller already submitted the invalid interval once to TickClock;
        // its interruption counter remains after reset. It is not a FPS
        // policy or a catch-up loop, and no physics or input was sampled.
        input.pause(); discardFrameTime(); phase = .interrupted; interruption = reason
        return result(.interrupted)
    }

    private func stop(_ reason: GroundedFrameTerminal) {
        terminal = reason; phase = .terminal
        input.leaveRide(); discardFrameTime()
    }

    /// Frame timestamps must be one monotonic seconds domain (e.g.
    /// CADisplayLink timestamp), not wall dates or an externally accumulated
    /// dt. First frame of every lease establishes baseline only. A stale
    /// lease does NOTHING, even if its timestamp is invalid or far ahead.
    /// Exact TickClock admits at most 60 steps from a single valid interval.
    /// Invalid or backwards time always interrupts. The strict default also
    /// interrupts a >0.5 s gap. Restricted offline practice may explicitly
    /// discard a finite forward interval on the same eligible driving lease.
    func frame(at monotonicSeconds: Double, lease: GroundedFrameLease) -> GroundedRideFrame {
        guard accepts(lease) else { return result(.ignored) }
        guard monotonicSeconds.isFinite, monotonicSeconds >= 0,
              monotonicSeconds <= Self.maxMonotonicSeconds else {
            _ = clock.add(.nan); return interrupt(.invalidTimestamp)
        }
        guard let last = lastTimestamp else {
            lastTimestamp = monotonicSeconds; return result(.baseline)
        }
        let elapsed = monotonicSeconds - last
        let due = clock.add(elapsed)
        guard due >= 0 else {
            if foregroundGapPolicy == .discardForegroundInterval,
               elapsed.isFinite, elapsed > Self.maxDeltaSeconds {
                // Narrow policy adapted from the other-owner 3ff52b7 design.
                // accepts(lease) and timestamp validation already proved the
                // same live foreground/focused owner. TickClock has cleared
                // fractional debt and counted the discontinuity exactly once.
                // Preserve genuine held/cancel/release receipts and deliberate
                // latch; no sample, physics step, resume, or replacement lease.
                lastTimestamp = monotonicSeconds
                discardedForegroundGaps += 1
                return result(.schedulerGap, discardedGapSeconds: elapsed)
            }
            return interrupt(elapsed < 0 ? .reversedTimestamp : .longInterval)
        }
        lastTimestamp = monotonicSeconds
        // Native scheduling policy: no actual control sample until at least
        // one fixed tick can consume it. This preserves short touches
        // through zero-tick presentation callbacks. One immutable sample is
        // used for THIS due batch, matching the ordinary source run-loop's
        // sample-and-hold structure; there is no retained command on resume.
        // The Web's pre-clock / zero-tick grid activation semantics are not
        // asserted as identical to this deliberately narrow native owner.
        guard due > 0 else { return result(.idle) }
        let raw = input.sample()
        let command = PassAssistCommand(steer: raw.steer, throttle: raw.throttle,
                                        brake: raw.brake, handbrake: raw.handbrake, nitro: raw.nitro)
        var attempted = 0, committed = 0
        for _ in 0..<due {
            // Keep each candidate atomic with its finite world projection.
            // The ride itself holds a value-copy transaction for unsupported
            // branch detection; the frame never changes its math or status.
            var candidate = ride
            let receipt = candidate.step(command)
            attempted += 1
            switch receipt.disposition {
            case .waiting:
                continue
            case .advanced:
                do {
                    let nextPose = try GroundedRidePose(route: route, snapshot: candidate.snapshot)
                    ride = candidate; pose = nextPose; committed += 1
                } catch {
                    stop(.invalidPose)
                    return result(.terminal, scheduled: due, attempted: attempted, committed: committed, command: raw)
                }
            case .invalidCommand, .unsupportedReverse, .unsupportedTakeoff, .unsupportedComponent:
                // GroundedCanyonRide guarantees prior physics and time are
                // unchanged on refusal. Retain its real stop receipt; do
                // not run the remaining allocated ticks or change controls
                // to skip the unsupported attempted tick.
                ride = candidate; stop(.ride(receipt))
                return result(.terminal, scheduled: due, attempted: attempted, committed: committed, command: raw)
            }
        }
        return result(committed == 0 ? .waiting : .advanced, scheduled: due,
                      attempted: attempted, committed: committed, command: raw)
    }
}
