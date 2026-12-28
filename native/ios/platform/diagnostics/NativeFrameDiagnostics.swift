import Foundation

// Capture-local receipts, not user/device/session identifiers.
// A renderer may carry a ticket into its asynchronous completed handler.
struct NativeFrameTicket: Hashable, Sendable {
    fileprivate let generation: UInt64
    fileprivate let sequence: UInt64
    fileprivate let segment: UInt64
}

enum NativeFrameSkip: String, CaseIterable, Encodable, Sendable, Equatable {
    case backpressure, noDrawable, noCommandBuffer, noEncoder, other
}
enum NativeFrameOutcome: String, Encodable, Sendable, Equatable {
    case unresolved, skipped, submitted, completed, failed
}
enum NativeThermalLevel: String, Encodable, Sendable, Equatable {
    case nominal, fair, serious, critical
}

// Optional measurements deliberately encode as null, never a guessed zero.
// These counters have different meanings and must not be added together.
struct NativeDeviceReading: Encodable, Sendable {
    let physicalFootprintBytes: UInt64?
    let residentBytes: UInt64?
    let metalAllocatedBytes: UInt64?
    let thermal: NativeThermalLevel?

    enum CodingKeys: String, CodingKey {
        case physicalFootprintBytes, residentBytes, metalAllocatedBytes, thermal
    }
    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(physicalFootprintBytes, forKey: .physicalFootprintBytes)
        try c.encode(residentBytes, forKey: .residentBytes)
        try c.encode(metalAllocatedBytes, forKey: .metalAllocatedBytes)
        try c.encode(thermal, forKey: .thermal)
    }
}

struct NativeResourceObservation: Encodable, Sendable {
    let atMs: Double
    let reading: NativeDeviceReading
}

struct NativeFrameObservation: Encodable, Sendable {
    let sequence: UInt64
    let callbackAtMs: Double
    let callbackGapMs: Double?
    var outcome: NativeFrameOutcome = .unresolved
    var skipReason: NativeFrameSkip?
    var cpuPreparationMs: Double?
    var terminalAtMs: Double?
    var gpuExecutionMs: Double?

    enum CodingKeys: String, CodingKey {
        case sequence, callbackAtMs, callbackGapMs, outcome, skipReason
        case cpuPreparationMs, terminalAtMs, gpuExecutionMs
    }
    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(sequence, forKey: .sequence)
        try c.encode(callbackAtMs, forKey: .callbackAtMs)
        try c.encode(callbackGapMs, forKey: .callbackGapMs)
        try c.encode(outcome, forKey: .outcome)
        try c.encode(skipReason, forKey: .skipReason)
        try c.encode(cpuPreparationMs, forKey: .cpuPreparationMs)
        try c.encode(terminalAtMs, forKey: .terminalAtMs)
        try c.encode(gpuExecutionMs, forKey: .gpuExecutionMs)
    }
}

// Fixed-bin all-capture distribution. Quantiles are upper bounds of the
// nearest-rank bucket (null if empty or in the >1024 ms open tail).
// Max and hitch counts retain exact observations, not just recent history.
struct NativeTimingSummary: Encodable, Sendable {
    let samples: UInt64
    let maxMs: Double?
    let over50Ms: UInt64
    let over100Ms: UInt64
    let over1024Ms: UInt64
    let p50UpperMs: Double?
    let p95UpperMs: Double?
    let p99UpperMs: Double?

    enum CodingKeys: String, CodingKey {
        case samples, maxMs, over50Ms, over100Ms, over1024Ms
        case p50UpperMs, p95UpperMs, p99UpperMs
    }
    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(samples, forKey: .samples)
        try c.encode(maxMs, forKey: .maxMs)
        try c.encode(over50Ms, forKey: .over50Ms)
        try c.encode(over100Ms, forKey: .over100Ms)
        try c.encode(over1024Ms, forKey: .over1024Ms)
        try c.encode(p50UpperMs, forKey: .p50UpperMs)
        try c.encode(p95UpperMs, forKey: .p95UpperMs)
        try c.encode(p99UpperMs, forKey: .p99UpperMs)
    }
}

struct NativeResourceCoverage: Encodable, Sendable {
    var footprintSamples: UInt64 = 0
    var residentSamples: UInt64 = 0
    var metalSamples: UInt64 = 0
    var thermalSamples: UInt64 = 0
    var thermalCounts = Dictionary(uniqueKeysWithValues:
        ["nominal", "fair", "serious", "critical"].map { ($0, UInt64(0)) })
}

struct NativeFrameReport: Encodable, Sendable {
    let schemaVersion = 1
    let elapsedMs: Double
    let activeMs: Double
    let callbacks: UInt64
    let submitted: UInt64
    let completed: UInt64
    let failed: UInt64
    let skippedByReason: [String: UInt64]
    let unresolvedCallbacks: UInt64
    let trackedInFlight: Int
    let untrackedSubmissions: UInt64
    let unknownGPUForCompleted: UInt64
    let ignoredCompletionCadence: UInt64
    let callbackGap: NativeTimingSummary
    let submissionGap: NativeTimingSummary
    let completionGap: NativeTimingSummary
    let skippedGap: NativeTimingSummary
    let cpuPreparation: NativeTimingSummary
    let gpuExecution: NativeTimingSummary
    let resourceSamples: UInt64
    let resourceCoverage: NativeResourceCoverage
    let maxPhysicalFootprintBytes: UInt64?
    let maxResidentBytes: UInt64?
    let maxMetalAllocatedBytes: UInt64?
    let recentFrames: [NativeFrameObservation]
    let recentResources: [NativeResourceObservation]

    enum CodingKeys: String, CodingKey {
        case schemaVersion, elapsedMs, activeMs, callbacks, submitted, completed, failed
        case skippedByReason, unresolvedCallbacks, trackedInFlight, untrackedSubmissions
        case unknownGPUForCompleted, ignoredCompletionCadence
        case callbackGap, submissionGap, completionGap, skippedGap, cpuPreparation, gpuExecution
        case resourceSamples, resourceCoverage, maxPhysicalFootprintBytes, maxResidentBytes, maxMetalAllocatedBytes
        case recentFrames, recentResources
    }
    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(schemaVersion, forKey: .schemaVersion)
        try c.encode(elapsedMs, forKey: .elapsedMs)
        try c.encode(activeMs, forKey: .activeMs)
        try c.encode(callbacks, forKey: .callbacks)
        try c.encode(submitted, forKey: .submitted)
        try c.encode(completed, forKey: .completed)
        try c.encode(failed, forKey: .failed)
        try c.encode(skippedByReason, forKey: .skippedByReason)
        try c.encode(unresolvedCallbacks, forKey: .unresolvedCallbacks)
        try c.encode(trackedInFlight, forKey: .trackedInFlight)
        try c.encode(untrackedSubmissions, forKey: .untrackedSubmissions)
        try c.encode(unknownGPUForCompleted, forKey: .unknownGPUForCompleted)
        try c.encode(ignoredCompletionCadence, forKey: .ignoredCompletionCadence)
        try c.encode(callbackGap, forKey: .callbackGap)
        try c.encode(submissionGap, forKey: .submissionGap)
        try c.encode(completionGap, forKey: .completionGap)
        try c.encode(skippedGap, forKey: .skippedGap)
        try c.encode(cpuPreparation, forKey: .cpuPreparation)
        try c.encode(gpuExecution, forKey: .gpuExecution)
        try c.encode(resourceSamples, forKey: .resourceSamples)
        try c.encode(resourceCoverage, forKey: .resourceCoverage)
        try c.encode(maxPhysicalFootprintBytes, forKey: .maxPhysicalFootprintBytes)
        try c.encode(maxResidentBytes, forKey: .maxResidentBytes)
        try c.encode(maxMetalAllocatedBytes, forKey: .maxMetalAllocatedBytes)
        try c.encode(recentFrames, forKey: .recentFrames)
        try c.encode(recentResources, forKey: .recentResources)
    }
}

private struct DiagnosticHistogram {
    private static let upper: [Double] = {
        var result = (1...64).map { Double($0) }
        result += stride(from: 68, through: 256, by: 4).map { Double($0) }
        result += stride(from: 272, through: 1024, by: 16).map { Double($0) }
        return result
    }()
    private var bins = Array(repeating: UInt64(0), count: DiagnosticHistogram.upper.count + 1)
    private var samples: UInt64 = 0
    private var maximum: Double?
    private var over50: UInt64 = 0
    private var over100: UInt64 = 0

    mutating func add(_ ms: Double) {
        guard ms.isFinite, ms >= 0 else { return }
        samples += 1
        maximum = max(maximum ?? ms, ms)
        if ms > 50 { over50 += 1 }
        if ms > 100 { over100 += 1 }
        var lo = 0, hi = Self.upper.count
        while lo < hi {
            let mid = lo + (hi - lo) / 2
            if ms <= Self.upper[mid] { hi = mid } else { lo = mid + 1 }
        }
        bins[lo] += 1
    }

    private func upperBound(_ fraction: Double) -> Double? {
        guard samples > 0 else { return nil }
        let rank = max(UInt64(1), UInt64((Double(samples) * fraction).rounded(.up)))
        var seen: UInt64 = 0
        for (i, n) in bins.enumerated() {
            seen += n
            if seen >= rank { return i < Self.upper.count ? Self.upper[i] : nil }
        }
        return nil
    }

    func report() -> NativeTimingSummary {
        NativeTimingSummary(samples: samples, maxMs: maximum, over50Ms: over50,
                            over100Ms: over100, over1024Ms: bins.last ?? 0,
                            p50UpperMs: upperBound(0.5), p95UpperMs: upperBound(0.95),
                            p99UpperMs: upperBound(0.99))
    }
}

// Preallocated, bounded FIFO; only snapshot allocates a linear copy.
private struct DiagnosticRing<T> {
    private var entries: [T?]
    private var next = 0
    private(set) var count = 0

    init(capacity: Int) { entries = Array(repeating: nil, count: capacity) }
    mutating func append(_ value: T) {
        entries[next] = value
        next = (next + 1) % entries.count
        count = min(count + 1, entries.count)
    }
    func ordered() -> [T] {
        let start = (next + entries.count - count) % entries.count
        return (0..<count).compactMap { entries[(start + $0) % entries.count] }
    }
}

private extension DiagnosticRing where T == NativeFrameObservation {
    // Called with the original capture-local ordinal (append once per callback).
    mutating func update(sequence: UInt64, _ edit: (inout T) -> Void) {
        guard sequence > 0 else { return }
        let i = Int((sequence - 1) % UInt64(entries.count))
        guard entries[i]?.sequence == sequence else { return } // evicted
        if var item = entries[i] { edit(&item); entries[i] = item }
    }
}

// A capture may persist across intentional pauses, but every gap series is
// reset at a foreground render boundary. Completion can arrive on another
// thread; an old segment may still terminalize its own submitted command.
final class NativeFrameDiagnostics: @unchecked Sendable {
    static let frameCapacity = 512
    static let resourceCapacity = 128
    static let resourceIntervalSeconds = 2.0
    static let pendingLimit = 8 // renderer admits at most three today
    static let maxCaptureSeconds = 86400.0

    private struct Submission {
        let ticket: NativeFrameTicket
        let sent: Double
    }
    private struct OpenCallback {
        let ticket: NativeFrameTicket
        let began: Double
    }

    private final class Capture {
        let generation: UInt64
        let start: Double
        var latestMain: Double
        var latestAny: Double
        var segment: UInt64 = 1
        var activeSince: Double?
        var activeSeconds = 0.0
        var callbacks: UInt64 = 0
        var submitted: UInt64 = 0
        var completed: UInt64 = 0
        var failed: UInt64 = 0
        var skips = Dictionary(uniqueKeysWithValues: NativeFrameSkip.allCases.map { ($0.rawValue, UInt64(0)) })
        var untracked: UInt64 = 0
        var ignoredCadence: UInt64 = 0
        var open: OpenCallback?
        var pending: [UInt64: Submission] = [:]
        var priorCallback: Double?
        var priorSubmission: Double?
        var priorCompletion: Double?
        var priorSkip: Double?
        var callbackGap = DiagnosticHistogram()
        var submissionGap = DiagnosticHistogram()
        var completionGap = DiagnosticHistogram()
        var skippedGap = DiagnosticHistogram()
        var cpu = DiagnosticHistogram()
        var gpu = DiagnosticHistogram()
        var frames = DiagnosticRing<NativeFrameObservation>(capacity: NativeFrameDiagnostics.frameCapacity)
        var resources = DiagnosticRing<NativeResourceObservation>(capacity: NativeFrameDiagnostics.resourceCapacity)
        var resourceSamples: UInt64 = 0
        var resourceCoverage = NativeResourceCoverage()
        var lastResourceAttempt: Double?
        var maxFootprint: UInt64?
        var maxResident: UInt64?
        var maxMetal: UInt64?

        init(generation: UInt64, start: Double, active: Bool) {
            self.generation = generation; self.start = start
            latestMain = start; latestAny = start
            activeSince = active ? start : nil
            pending.reserveCapacity(NativeFrameDiagnostics.pendingLimit)
        }
        func valid(_ now: Double) -> Bool {
            now.isFinite && now >= start && now - start <= NativeFrameDiagnostics.maxCaptureSeconds
        }
        func acceptMain(_ now: Double) -> Bool {
            guard valid(now), now >= latestMain else { return false }
            latestMain = now; latestAny = max(latestAny, now)
            return true
        }
        func relativeMs(_ now: Double) -> Double { (now - start) * 1000 }

        func clearCadence() {
            priorCallback = nil; priorSubmission = nil; priorCompletion = nil; priorSkip = nil
        }

        func report(at now: Double) -> NativeFrameReport {
            let observed = max(now, latestAny)
            let active = activeSeconds + (activeSince.map { observed - $0 } ?? 0)
            return NativeFrameReport(elapsedMs: relativeMs(observed), activeMs: active * 1000,
                callbacks: callbacks, submitted: submitted, completed: completed, failed: failed,
                skippedByReason: skips,
                unresolvedCallbacks: callbacks - submitted - skips.values.reduce(0, +),
                trackedInFlight: pending.count, untrackedSubmissions: untracked,
                unknownGPUForCompleted: completed - gpu.report().samples,
                ignoredCompletionCadence: ignoredCadence,
                callbackGap: callbackGap.report(), submissionGap: submissionGap.report(),
                completionGap: completionGap.report(), skippedGap: skippedGap.report(),
                cpuPreparation: cpu.report(), gpuExecution: gpu.report(),
                resourceSamples: resourceSamples, resourceCoverage: resourceCoverage,
                maxPhysicalFootprintBytes: maxFootprint,
                maxResidentBytes: maxResident, maxMetalAllocatedBytes: maxMetal,
                recentFrames: frames.ordered(), recentResources: resources.ordered())
        }
    }

    private let lock = NSLock()
    private var generation: UInt64 = 0
    private var state: Capture?

    // Create only on user opt-in. All times are monotonic seconds in the same
    // host clock (e.g. CACurrentMediaTime); no absolute time is exported.
    @discardableResult
    func start(at now: Double, renderingActive: Bool) -> Bool {
        lock.lock(); defer { lock.unlock() }
        guard state == nil, now.isFinite, now >= 0, generation < UInt64.max else { return false }
        generation += 1
        state = Capture(generation: generation, start: now, active: renderingActive)
        return true
    }

    @discardableResult
    func setRenderingActive(_ active: Bool, at now: Double) -> Bool {
        lock.lock(); defer { lock.unlock() }
        guard let c = state, c.acceptMain(now) else { return false }
        if active == (c.activeSince != nil) { return true }
        c.open = nil // a programming/lifecycle gap is unresolved, not a fake skip
        c.clearCadence()
        if active {
            c.segment += 1; c.activeSince = now
        } else if let began = c.activeSince {
            c.activeSeconds += now - began; c.activeSince = nil
        }
        return true
    }

    // One callback receipt per active draw callback, before checking the
    // non-blocking semaphore. At most one open callback on the render thread.
    func beginCallback(at now: Double) -> NativeFrameTicket? {
        lock.lock(); defer { lock.unlock() }
        guard let c = state, c.activeSince != nil, c.acceptMain(now) else { return nil }
        c.callbacks += 1
        let gap = c.priorCallback.map { (now - $0) * 1000 }
        if let gap { c.callbackGap.add(gap) }
        c.priorCallback = now
        let ticket = NativeFrameTicket(generation: c.generation, sequence: c.callbacks, segment: c.segment)
        c.frames.append(NativeFrameObservation(sequence: ticket.sequence, callbackAtMs: c.relativeMs(now), callbackGapMs: gap))
        c.open = OpenCallback(ticket: ticket, began: now)
        return ticket
    }

    @discardableResult
    func recordSkip(_ ticket: NativeFrameTicket, reason: NativeFrameSkip, at now: Double) -> Bool {
        lock.lock(); defer { lock.unlock() }
        guard let c = state, c.open?.ticket == ticket, c.activeSince != nil, c.acceptMain(now) else { return false }
        c.open = nil
        c.skips[reason.rawValue, default: 0] += 1
        if let last = c.priorSkip { c.skippedGap.add((now - last) * 1000) }
        c.priorSkip = now
        c.frames.update(sequence: ticket.sequence) { $0.outcome = .skipped; $0.skipReason = reason }
        return true
    }

    // Immediately before command.commit(), so completion can never race
    // registration. This is wall-clock preparation, NOT CPU utilization or
    // commit() call duration, and skipped callbacks never enter this metric.
    @discardableResult
    func recordSubmission(_ ticket: NativeFrameTicket, at now: Double) -> Bool {
        lock.lock(); defer { lock.unlock() }
        guard let c = state, let open = c.open, open.ticket == ticket,
              c.activeSince != nil, c.acceptMain(now) else { return false }
        c.open = nil
        c.submitted += 1
        let cpu = (now - open.began) * 1000
        c.cpu.add(cpu)
        if let last = c.priorSubmission { c.submissionGap.add((now - last) * 1000) }
        c.priorSubmission = now
        c.frames.update(sequence: ticket.sequence) { $0.outcome = .submitted; $0.cpuPreparationMs = cpu }
        if c.pending.count < Self.pendingLimit {
            c.pending[ticket.sequence] = Submission(ticket: ticket, sent: now)
        } else {
            // Diagnostics must not throttle actual rendering. This submission
            // remains counted but its completion cannot be claimed later.
            c.untracked += 1
        }
        return true
    }

    // Only the native asynchronous completion closure calls this. The GPU
    // clock values are optional and used solely as a duration when successful.
    // 0/0 (Metal has no available timestamps), failures and invalid pairs
    // never become measured zero. Never wait for a GPU timestamp.
    @discardableResult
    func recordCompletion(_ ticket: NativeFrameTicket, succeeded: Bool, at now: Double,
                          gpuStart: Double? = nil, gpuEnd: Double? = nil) -> Bool {
        lock.lock(); defer { lock.unlock() }
        guard let c = state, c.generation == ticket.generation,
              let pending = c.pending[ticket.sequence], pending.ticket == ticket,
              c.valid(now), now >= pending.sent else { return false }
        c.pending.removeValue(forKey: ticket.sequence)
        c.latestAny = max(c.latestAny, now)
        if succeeded { c.completed += 1 } else { c.failed += 1 }
        if c.activeSince != nil, c.segment == ticket.segment {
            if let last = c.priorCompletion {
                // Capture time on a completion thread can precede a later
                // lock acquisition. Never invent a negative gap or reorder
                // earlier events by mutating the high-water timestamp.
                if now >= last {
                    c.completionGap.add((now - last) * 1000)
                    c.priorCompletion = now
                } else { c.ignoredCadence += 1 }
            } else { c.priorCompletion = now }
        } else { c.ignoredCadence += 1 }
        var duration: Double?
        if succeeded, let a = gpuStart, let b = gpuEnd, a.isFinite, b.isFinite,
           a > 0, b >= a, b - a <= Self.maxCaptureSeconds {
            duration = (b - a) * 1000
        }
        if let duration { c.gpu.add(duration) }
        c.frames.update(sequence: ticket.sequence) {
            $0.outcome = succeeded ? .completed : .failed
            $0.terminalAtMs = c.relativeMs(now)
            $0.gpuExecutionMs = duration
        }
        return true
    }

    // Intended for an already existing low-frequency foreground timer.
    // The sample closure is never run when disabled/inactive/not due, and
    // OS calls run outside the collector lock. If Stop or lifecycle changes
    // during the closure, its late result is discarded rather than attached
    // to the next capture/segment.
    @discardableResult
    func sampleResourcesIfDue(at now: Double, read: () -> NativeDeviceReading) -> Bool {
        guard let reserved = reserveResourceSample(at: now) else { return false }
        let reading = read()
        lock.lock(); defer { lock.unlock() }
        guard let current = state, current.generation == reserved.generation,
              current.segment == reserved.segment, current.activeSince != nil,
              current.lastResourceAttempt == now else { return false }
        current.resources.append(NativeResourceObservation(atMs: current.relativeMs(now), reading: reading))
        current.resourceSamples += 1
        if let value = reading.physicalFootprintBytes {
            current.maxFootprint = max(current.maxFootprint ?? value, value)
            current.resourceCoverage.footprintSamples += 1
        }
        if let value = reading.residentBytes {
            current.maxResident = max(current.maxResident ?? value, value)
            current.resourceCoverage.residentSamples += 1
        }
        if let value = reading.metalAllocatedBytes {
            current.maxMetal = max(current.maxMetal ?? value, value)
            current.resourceCoverage.metalSamples += 1
        }
        if let thermal = reading.thermal {
            current.resourceCoverage.thermalSamples += 1
            current.resourceCoverage.thermalCounts[thermal.rawValue, default: 0] += 1
        }
        return true
    }

    private func reserveResourceSample(at now: Double) -> (generation: UInt64, segment: UInt64)? {
        lock.lock(); defer { lock.unlock() }
        guard let c = state, c.activeSince != nil, c.acceptMain(now),
              c.lastResourceAttempt.map({ now - $0 >= Self.resourceIntervalSeconds }) ?? true else { return nil }
        c.lastResourceAttempt = now
        // Return only a scalar receipt; a stale OS read cannot retain its
        // stopped capture with hundreds of old rows.
        return (c.generation, c.segment)
    }

    // Snapshots are an explicit UI/export action, not part of draw().
    func snapshot(at now: Double) -> NativeFrameReport? {
        lock.lock(); defer { lock.unlock() }
        guard let c = state, c.valid(now), now >= c.latestMain else { return nil }
        return c.report(at: now)
    }

    // Stop immediately invalidates every outstanding receipt. The final
    // report still labels previously submitted but uncompleted work honestly.
    func stop(at now: Double) -> NativeFrameReport? {
        lock.lock(); defer { lock.unlock() }
        guard let c = state, now.isFinite, now >= c.latestMain else { return nil }
        let end = min(now, c.start + Self.maxCaptureSeconds)
        let report = c.report(at: end)
        state = nil
        return report
    }
}
