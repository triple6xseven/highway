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
    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
    case trialFinished,trialInvalid
    #endif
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
    let practiceRoute:NativeDownhillPracticeRoute

    fileprivate init(route: NativeGroundedRoad, snapshot: GroundedRideSnapshot) throws {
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
        practiceRoute=route.selection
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

/// Shared existing frame input and clock owner. A Stage constructs one typed
/// subclass, so exactly one touch reducer, frame lease and TickClock exists
/// in that resource. The subclass supplies its actual committed drive kernel.
/// No UIKit, renderer, timer, command injection or parallel clock.
class NativeStageFrameInputClock {
    static let maxDeltaSeconds = 0.5
    static let maxMonotonicSeconds = 1_000_000_000.0
    private let foregroundGapPolicy: GroundedForwardGapPolicy
    private var input = LandscapeArrowInput()
    private var clock = TickClock()
    private var lastTimestamp: Double?
    #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
    // Last accepted timestamp delta from the existing scheduler. A native
    // Academy camera flow may observe it, never schedule another frame.
    fileprivate private(set) var sourceFrameDelta=0.0
    #endif
    private(set) var phase: GroundedRideFramePhase = .driving
    private(set) var foreground = true, focused = true
    private(set) var interruption: GroundedFrameInterruption?
    private(set) var discardedForegroundGaps = 0
    private(set) var frameLease: GroundedFrameLease?
    var interruptions:Int {clock.interruptions}
    var fractionalTicks:Double {clock.remainder}
    var frameInput:GroundedRideFrameInput {
        .init(phase:input.phase,gasLocked:input.gasLocked,gasLockArming:input.gasLockArming,
              manualDriveActive:input.manualDriveActive,gasLockProgress:input.gasLockProgress,liveCount:input.liveCount)
    }

    fileprivate init(foregroundGapPolicy:GroundedForwardGapPolicy) {
        self.foregroundGapPolicy=foregroundGapPolicy
        input.beginRide();frameLease=GroundedFrameLease()
    }
    // Both subclasses reset their actual typed drive before this shared
    // transition. The old reducer serials remain invalid forever.
    fileprivate final func resetControls() {
        let canDrive=foreground && focused && (phase == .driving || phase == .terminal)
        interruption=nil
        discardFrameTime();clock=TickClock();discardedForegroundGaps=0
        input.beginRide()
        if canDrive {phase = .driving;frameLease=GroundedFrameLease()}
        else {input.pause();phase = .paused}
    }
    func reset() throws {throw GroundedFrameError.inactiveOwner}
    fileprivate final func accepts(_ lease: GroundedFrameLease) -> Bool {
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
    /// Only the one real surface attachment can choose the durable Thumb
    /// profile while this owner is paused and has no captured input.
    func configureThumb(_ preferences:NativeOriginalThumbPreferences?)->Bool {
        guard frameLease==nil,phase != .driving else{return false}
        return input.configureThumb(preferences,cityDrift:false)
    }
    var thumbVisual:NativeOriginalThumbVisual? {input.thumbVisual}
    var frameThumbEnabled:Bool {input.thumbEnabled}
    func beginThumb(_ start:NativeOriginalThumbStart,lease:GroundedFrameLease)->NativeTouchReceipt? {
        guard accepts(lease)else{return nil}
        return input.beginThumb(start)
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
        #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        sourceFrameDelta=0
        #endif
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

    func leave() {
        input.leaveRide(); discardFrameTime(); phase = .inactive
        interruption = nil
    }


    fileprivate final func stopControls() {
        phase = .terminal
        input.leaveRide();discardFrameTime()
    }
    private func interruptControls(_ reason:GroundedFrameInterruption) {
        input.pause();discardFrameTime();phase = .interrupted;interruption=reason
    }

    // The existing mountain sampling order lives here. One raw command
    // per due batch, no sample on zero ticks, baseline, ignored or gap.
    enum Sample {
        case noTicks(GroundedFrameDisposition,discardedGapSeconds:Double?)
        case invalidPose(scheduled:Int)
        case due(scheduled:Int,raw:NativeArrowCommand,command:PassAssistCommand)
    }
    fileprivate final func sampleFrame(at monotonicSeconds:Double,lease:GroundedFrameLease,prior:GroundedPassState)->Sample {
        #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        sourceFrameDelta=0
        #endif
        guard accepts(lease) else { return .noTicks(.ignored,discardedGapSeconds:nil) }
        guard monotonicSeconds.isFinite, monotonicSeconds >= 0,
              monotonicSeconds <= Self.maxMonotonicSeconds else {
            _ = clock.add(.nan); interruptControls(.invalidTimestamp); return .noTicks(.interrupted,discardedGapSeconds:nil)
        }
        guard let last = lastTimestamp else {
            lastTimestamp = monotonicSeconds; return .noTicks(.baseline,discardedGapSeconds:nil)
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
                return .noTicks(.schedulerGap,discardedGapSeconds:elapsed)
            }
            interruptControls(elapsed < 0 ? .reversedTimestamp : .longInterval); return .noTicks(.interrupted,discardedGapSeconds:nil)
        }
        lastTimestamp = monotonicSeconds
        #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA && HIGHWAY_NATIVE_SWITCHBACK_SOURCE
        sourceFrameDelta=elapsed
        #endif
        // Native scheduling policy: no actual control sample until at least
        // one fixed tick can consume it. This preserves short touches
        // through zero-tick presentation callbacks. One immutable sample is
        // used for THIS due batch, matching the ordinary source run-loop's
        // sample-and-hold structure; there is no retained command on resume.
        // The Web's pre-clock / zero-tick grid activation semantics are not
        // asserted as identical to this deliberately narrow native owner.
        guard due > 0 else { return .noTicks(.idle,discardedGapSeconds:nil) }
        let raw:NativeArrowCommand
        if input.thumbEnabled {
            let prior=prior.motion
            let sample=NativeOriginalThumbSample(speed:prior.v,slip:prior.slip,dt:elapsed)
            guard sample.valid else{stopControls();return .invalidPose(scheduled:due)}
            raw=input.sample(thumb:sample)
        }else{raw=input.sample()}
        let command = PassAssistCommand(steer: raw.steer, throttle: raw.throttle,
                                        brake: raw.brake, handbrake: raw.handbrake, nitro: raw.nitro)
        return .due(scheduled:due,raw:raw,command:command)
    }
}

/// Development-only owner of one admitted stock, clear, standalone Canyon
/// practice ride and ONE touch reducer. Call synchronously on the same
/// input/frame owner thread; no timers, UIKit, Metal, global event hooks,
/// replay, telemetry or network authority. Actual device integration and the
/// complete original-source native ride parity gate are still required.
final class GroundedRideFrameAdapter: NativeStageFrameInputClock {
    private let allowsPracticeBacking: Bool
    private let allowsPracticeFlight: Bool
    private let allowsPracticePureRoll: Bool
    private let referenceTrig: PassReferenceTrig
    private let configuration: GroundedPassConfiguration
    private let objective:NativeSoloObjective
    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
    private(set) var trial:NativeDownhillTrialRun?
    func invalidateTrial(){if trial?.result==nil{trial?.invalidate()}}
    #endif
    private let route: NativeGroundedRoad
    private var ride: NativeGroundedPracticeRide
    private var pose: GroundedRidePose
    private var terminal: GroundedFrameTerminal?

    var practiceRoute:NativeDownhillPracticeRoute {route.selection}
    var vehicleID: Int { ride.vehicleID }
    var vehicleName: String { ride.vehicleName }
    var snapshot: GroundedRideFrameState {
        .init(phase: phase, pose: pose,
              input: frameInput,
              ride: ride.snapshot, foreground: foreground, focused: focused,
              interruption: interruption, interruptions: interruptions,
              discardedForegroundGaps: discardedForegroundGaps,
              terminal: terminal, fractionalTicks: fractionalTicks)
    }

    init(vehicleID: Int, configuration: GroundedPassConfiguration, allowsPracticeBacking: Bool = false,
         allowsPracticeFlight: Bool = false, allowsPracticePureRoll: Bool = false,
         foregroundGapPolicy: GroundedForwardGapPolicy = .interrupt, referenceTrig: PassReferenceTrig = .platform,practiceRoute:NativeDownhillPracticeRoute = .canyon,objective:NativeSoloObjective = .practice) throws {
        guard configuration.practice == (objective == .practice) else{throw GroundedFrameError.unsupportedGapPolicy}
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
        let route = try NativeGroundedRoad(practiceRoute,configuration:configuration,referenceTrig:referenceTrig)
        let ride = try NativeGroundedPracticeRide(practiceRoute,vehicleID: vehicleID, configuration: configuration, allowsPracticeBacking: allowsPracticeBacking, allowsPracticeFlight: allowsPracticeFlight, allowsPracticePureRoll: allowsPracticePureRoll, referenceTrig: referenceTrig,objective:objective)
        let pose = try GroundedRidePose(route: route, snapshot: ride.snapshot)
        self.allowsPracticeBacking = allowsPracticeBacking
        self.allowsPracticeFlight = allowsPracticeFlight
        self.allowsPracticePureRoll = allowsPracticePureRoll
        self.referenceTrig = referenceTrig
        self.configuration = configuration; self.route = route;self.objective=objective
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        if objective != .practice {trial=try .init(route:practiceRoute,objective:objective,initial:ride.snapshot)}
        #endif
        self.ride = ride; self.pose = pose
        super.init(foregroundGapPolicy:foregroundGapPolicy)
    }

    /// Explicit new practice from the pinned starting grid, not a hot Retry
    /// or Recover. All touch receipts/latch/taps/old render callbacks retire.
    /// A paused/interrupted or background/focus-ineligible owner stays
    /// paused: changing ride data never implicitly resumes from lifecycle.
    /// Leaving this owner is permanent; create another owner explicitly.
    override func reset() throws {
        guard phase != .inactive else { throw GroundedFrameError.inactiveOwner }
        let next = try NativeGroundedPracticeRide(route.selection,vehicleID: ride.vehicleID, configuration: configuration, allowsPracticeBacking: allowsPracticeBacking, allowsPracticeFlight: allowsPracticeFlight, allowsPracticePureRoll: allowsPracticePureRoll, referenceTrig: referenceTrig,objective:objective)
        let nextPose = try GroundedRidePose(route: route, snapshot: next.snapshot)
        ride = next; pose = nextPose; terminal = nil
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        if objective != .practice{trial=try .init(route:route.selection,objective:objective,initial:next.snapshot)}
        #endif
        resetControls()
    }

    private func result(_ disposition: GroundedFrameDisposition, scheduled: Int = 0,
                        attempted: Int = 0, committed: Int = 0,
                        command: NativeArrowCommand? = nil, discardedGapSeconds: Double? = nil) -> GroundedRideFrame {
        .init(state: snapshot, disposition: disposition, scheduledTicks: scheduled,
              attemptedTicks: attempted, committedTicks: committed, command: command,
              discardedGapSeconds: discardedGapSeconds)
    }

    private func stop(_ reason: GroundedFrameTerminal) {
        terminal=reason;stopControls()
    }

    /// Frame timestamps must be one monotonic seconds domain (e.g.
    /// CADisplayLink timestamp), not wall dates or an externally accumulated
    /// dt. First frame of every lease establishes baseline only. A stale
    /// lease does NOTHING, even if its timestamp is invalid or far ahead.
    /// Exact TickClock admits at most 60 steps from a single valid interval.
    /// Invalid or backwards time always interrupts. The strict default also
    /// interrupts a >0.5 s gap. Restricted offline practice may explicitly
    /// discard a finite forward interval on the same eligible driving lease.
    func frame(at monotonicSeconds: Double, lease: GroundedFrameLease, onCommitted:((GroundedRideSnapshot,GroundedRidePose)->Void)?=nil) -> GroundedRideFrame {
        let sampled=sampleFrame(at:monotonicSeconds,lease:lease,prior:ride.snapshot.ground)
        let due:Int,raw:NativeArrowCommand,command:PassAssistCommand
        switch sampled {
        case .noTicks(let disposition,let gap):return result(disposition,discardedGapSeconds:gap)
        case .invalidPose(let scheduled):terminal = .invalidPose;return result(.terminal,scheduled:scheduled)
        case .due(let scheduled,let r,let c):due=scheduled;raw=r;command=c
        }
        var attempted = 0, committed = 0
        for _ in 0..<due {
            // Keep each candidate atomic with its finite world projection.
            // The ride itself holds a value-copy transaction for unsupported
            // branch detection; the frame never changes its math or status.
            var candidate = ride
            var consumed=command
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            if let trial {
                do{consumed=try trial.consumed(command,started:ride.snapshot.history.started)}
                catch{stop(.trialInvalid);return result(.terminal,scheduled:due,attempted:attempted,committed:committed,command:raw)}
            }
            #endif
            let receipt = candidate.step(consumed)
            attempted += 1
            switch receipt.disposition {
            case .waiting:
                continue
            case .advanced:
                do {
                    let nextPose = try GroundedRidePose(route: route, snapshot: candidate.snapshot)
                    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
                    if trial != nil {
                        do{try trial!.observe(candidate.snapshot,receipt:receipt,command:consumed,halfWidth:route.trialHalfWidth)}
                        catch{stop(.trialInvalid);return result(.terminal,scheduled:due,attempted:attempted,committed:committed,command:raw)}
                    }
                    #endif
                    ride = candidate; pose = nextPose; committed += 1
                    onCommitted?(ride.snapshot,pose)
                    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
                    if trial?.result != nil {stop(.trialFinished);return result(.terminal,scheduled:due,attempted:attempted,committed:committed,command:raw)}
                    #endif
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

#if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
/// Different typed kernel, SAME existing frame-control owner. A lesson is
/// not a mountain route or a view of one. No fake GroundedRidePose.
struct NativeAcademyFrameState {
    let phase:GroundedRideFramePhase, input:GroundedRideFrameInput
    let player:GroundedRideSnapshot,pace:GroundedRideSnapshot?
    let lesson:AcademyLesson, cue:String, generation:UUID
    let foreground,focused:Bool
    let interruption:GroundedFrameInterruption?
    let interruptions:Int,fractionalTicks:Double
    let terminal:NativeAcademyFrameTerminal?
}
enum NativeAcademyFrameTerminal: Equatable {case completed,failed,physicalRefusal}
struct NativeAcademyFrame {
    let state:NativeAcademyFrameState,disposition:GroundedFrameDisposition
    let scheduledTicks,attemptedTicks,committedTicks:Int
    let command:NativeArrowCommand?
}
/// Opaque finish receipt; only actual committed successful lesson generates
/// it. Store and Stage additionally authenticate the exact current owner.
struct NativeAcademyCompletion:Equatable {
    let generation:UUID,lesson:Int,ticks:Int,time:Double
    fileprivate init(generation:UUID,lesson:Int,ticks:Int,time:Double) {
        self.generation=generation;self.lesson=lesson;self.ticks=ticks;self.time=time
    }
}
final class NativeAcademyFrameAdapter:NativeStageFrameInputClock {
    private var session:NativeAcademySession
    private var generation=UUID()
    private var initialPlayer:GroundedRideSnapshot,initialPace:GroundedRideSnapshot?
    private var terminal:NativeAcademyFrameTerminal?
    private(set) var completion:NativeAcademyCompletion?
    private var renderDomain:NativeAcademyRenderDomain
    private let seed:UInt32,start:SoloHighwayDistrict
    private var frameSerial:UInt64=0
    #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA
    private var sourceFlow=NativeAcademySourceFlow()
    private func advanceSourceFlow() {
        let j=session.player.judge
        sourceFlow.advance(dt:sourceFrameDelta,started:session.lesson.started,terminal:session.completed || session.failed,drifting:j.drifting,multiplier:j.multiplier)
    }
    var sourceCameraFlow:Double {sourceFlow.value}
    #endif
    init(index:Int,seed:UInt32,start:SoloHighwayDistrict)throws {
        let actual=try NativeAcademySession(index:index)
        session=actual;initialPlayer=actual.player.snapshot;initialPace=actual.pace?.snapshot
        self.seed=seed;self.start=start
        renderDomain=try .init(generation:generation,lesson:index,seed:seed,start:start)
        super.init(foregroundGapPolicy:.interrupt)
    }
    var snapshot:NativeAcademyFrameState {
        let lesson=session.lesson
        let fallback=lesson.index==6 ? "0 / 1680 m  ·  Straight":
            (frameThumbEnabled ? "Steer right + pull down firmly":"Steer right + tap E-brake")
        return .init(phase:phase,input:frameInput,player:session.player.snapshot,pace:session.pace?.snapshot,
                     lesson:lesson,cue:session.lastObservation.map{lesson.cue($0,thumb:frameThumbEnabled)} ?? fallback,
                     generation:generation,foreground:foreground,focused:focused,interruption:interruption,
                     interruptions:interruptions,fractionalTicks:fractionalTicks,terminal:terminal)
    }
    var isFreshGrid:Bool {
        let s=snapshot
        return s.player==initialPlayer && s.pace==initialPace && s.player.history.ticks==0 && !s.player.history.started &&
            !s.lesson.started && !s.lesson.complete && !s.lesson.failed && s.input.liveCount==0 && !s.input.gasLocked && !s.input.gasLockArming
    }
    override func reset()throws {
        try replace(lesson:session.lesson.index)
    }
    // Original Next only from a successfully completed lesson. Final lesson
    // returns to menu; cannot create index 8. Stage must retire old draw epoch
    // before invoking this, and re-check current operation receipt after.
    func next()throws {
        guard phase == .terminal,terminal == .completed,session.lesson.index<7 else{throw GroundedFrameError.inactiveOwner}
        try replace(lesson:session.lesson.index+1)
        pause()
    }
    private func replace(lesson:Int)throws {
        guard phase != .inactive else{throw GroundedFrameError.inactiveOwner}
        let newGeneration=UUID(),newSession=try NativeAcademySession(index:lesson)
        let domain=try NativeAcademyRenderDomain(generation:newGeneration,lesson:lesson,seed:seed,start:start)
        renderDomain.retire();session=newSession;generation=newGeneration;renderDomain=domain;frameSerial=0
        #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA
        sourceFlow.reset()
        #endif
        initialPlayer=newSession.player.snapshot;initialPace=newSession.pace?.snapshot
        terminal=nil;completion=nil;resetControls()
    }
    override func leave() {
        renderDomain.retire();completion=nil;super.leave()
    }
    private func finish(_ why:NativeAcademyFrameTerminal) {
        terminal=why
        if why == .completed {
            let history=session.player.history
            completion = .init(generation:generation,lesson:session.lesson.index,ticks:history.ticks,time:history.time)
        }
        stopControls()
    }
    /// A restricted exact-generation visual transaction from the actual
    /// committed value, not one caller-supplied pose. Renderer uses this only
    /// inside the real current Stage/command lifetime. No GPU is owned here.
    func withRenderFrame<T>(generation:UUID,presentation:NativeAcademyRenderDomain.Presentation,_ encode:(NativeAcademyRenderDomain,NativeAcademyRenderDomain.Packet)throws->T)throws->T {
        guard phase != .inactive,generation==self.generation,frameSerial<UInt64.max else{throw NativeAcademyRenderDomain.Failure.wrongOwner}
        frameSerial+=1
        #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA
        let actualFlow=sourceFlow.value
        #else
        let actualFlow=presentation.flow
        #endif
        let exact=NativeAcademyRenderDomain.Presentation(clock:presentation.clock,dream:presentation.dream,flow:actualFlow,detail:presentation.detail,factor:presentation.factor,aspect:presentation.aspect,reverse:presentation.reverse,eco:presentation.eco,reduced:presentation.reduced,paused:phase != .driving)
        return try renderDomain.withFrame(generation:generation,serial:frameSerial,session:session,presentation:exact){packet in
            try encode(renderDomain,packet)
        }
    }
    func ownsRenderDomain(_ domain:NativeAcademyRenderDomain)->Bool {
        phase != .inactive && domain===renderDomain && domain.generation==generation
    }
    private func result(_ d:GroundedFrameDisposition,_ due:Int=0,_ attempted:Int=0,_ committed:Int=0,_ raw:NativeArrowCommand?=nil)->NativeAcademyFrame {
        .init(state:snapshot,disposition:d,scheduledTicks:due,attemptedTicks:attempted,committedTicks:committed,command:raw)
    }
    func frame(at time:Double,lease:GroundedFrameLease)->NativeAcademyFrame {
        let sampled=sampleFrame(at:time,lease:lease,prior:session.player.snapshot.ground)
        let due:Int,raw:NativeArrowCommand,command:PassAssistCommand
        switch sampled {
        case .noTicks(let d,_):
            #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA
            if d == .idle{advanceSourceFlow()}
            #endif
            return result(d)
        case .invalidPose(let scheduled):finish(.physicalRefusal);return result(.terminal,scheduled)
        case .due(let d,let r,let c):due=d;raw=r;command=c
        }
        var attempted=0,committed=0
        for _ in 0..<due {
            attempted+=1
            var candidate=session
            do {
                guard try candidate.step(command) != nil else{continue}
                session=candidate;committed+=1
                if session.completed {finish(.completed);return result(.terminal,due,attempted,committed,raw)}
                if session.failed {finish(.failed);return result(.terminal,due,attempted,committed,raw)}
            }catch{finish(.physicalRefusal);return result(.terminal,due,attempted,committed,raw)}
        }
        #if HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA
        // main.js terminal and interrupted branches returned above. The
        // actual one input-sampled batch is the source flow cadence.
        advanceSourceFlow()
        #endif
        return result(committed==0 ? .waiting:.advanced,due,attempted,committed,raw)
    }
}
#endif
