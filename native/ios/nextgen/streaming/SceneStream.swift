// Scene streaming policy only. The simulation owns physical contacts and tile identity.
struct NGChunkID: Hashable, Comparable {
    let district: UInt16     // persistent world/catalogue ID, not array index or hashValue
    let part: UInt16         // stable partition within district
    static func < (a: Self, b: Self) -> Bool {
        (a.district, a.part) < (b.district, b.part)
    }
}
enum NGSceneDetail: UInt8 { case near, distance }
enum NGSceneQuality: UInt8, CaseIterable {
    case eco, sharp, high
    // Provisional incremental stream quotas, NOT whole app budgets or timings.
    var limits: NGStreamLimits {
        switch self {
        case .eco: return .init(cpuMiB: 6, gpuMiB: 12, uploadKiB: 512, slots: 12, commands: 1)
        case .sharp:    return .init(cpuMiB: 8, gpuMiB: 16, uploadKiB: 768, slots: 14, commands: 2)
        case .high:     return .init(cpuMiB: 12, gpuMiB: 24, uploadKiB: 1024, slots: 16, commands: 2)
        }
    }
}
struct NGStreamLimits {
    let cpuBytes, gpuBytes, uploadBytes, slots, commands: Int
    fileprivate init(cpuMiB: Int, gpuMiB: Int, uploadKiB: Int, slots: Int, commands: Int) {
        cpuBytes = cpuMiB * 1048576; gpuBytes = gpuMiB * 1048576
        uploadBytes = uploadKiB * 1024; self.slots = slots; self.commands = commands
    }
}
// A conservative advisory about headroom, not a sensor or an FPS estimate. Supply rolling
// p95 CPU/GPU service, NOT display cadence (a 60 Hz interval is normally already 16.67 ms).
// For Auto resolve the actual target first. No profiling work runs in draw().
enum NGFrameHeadroom: Equatable {
    case ample, tight, unknown
    init(targetHz: Int, cpuP95ms: Double?, gpuP95ms: Double?) {
        guard targetHz > 0, targetHz <= 240, let c = cpuP95ms, let g = gpuP95ms,
              c.isFinite, g.isFinite, c > 0, g > 0 else { self = .unknown; return }
        let interval = 1000 / Double(targetHz)
        self = max(c, g) + max(2, 0.12 * interval) <= interval ? .ample : .tight
    }
}
struct NGSceneAsset: Hashable {
    let id: NGChunkID
    let contentRevision: UInt64 // manifest-assigned revision; never synthesized per frame
    let quality: NGSceneQuality
    let detail: NGSceneDetail
}
struct NGChunkDescriptor: Equatable {
    let asset: NGSceneAsset
    let stagingBytes: Int      // maximum combined compressed/decode/scratch/staging bytes
    let deviceBytes: Int       // aligned allocation bound
    let transferBytes: Int     // upper bound submitted to blit, including padding
    func fits(_ l: NGStreamLimits) -> Bool {
        stagingBytes > 0 && stagingBytes <= l.cpuBytes &&
        deviceBytes > 0 && deviceBytes <= l.gpuBytes &&
        transferBytes > 0 && transferBytes <= deviceBytes && transferBytes <= l.uploadBytes
    }
}

// Input: ordered nearby chunks along the actual predicted route (split before junctions,
// reverse order when reversing). Distances are along route, not Euclidean proximity.
struct NGRouteSample {
    let id: NGChunkID
    let distanceM: Double // negative: recently behind. 0: current.
}
struct NGRouteLoad: Equatable {
    let id: NGChunkID
    let detail: NGSceneDetail
}
struct NGStreamPlanner {
    // At most 24 candidates and 8 selected. Plan on route/pose changes, not in draw().
    // No random hash ordering and no retained history beyond the last eight entries.
    private var last: [NGRouteLoad] = []
    mutating func clear() { last.removeAll(keepingCapacity: true) }
    mutating func plan(_ window: [NGRouteSample], speedMps: Double) -> [NGRouteLoad]? {
        guard speedMps.isFinite, window.count <= 24, !window.isEmpty,
              window.filter({ $0.distanceM == 0 }).count == 1 else { return nil }
        let forward = 135 + min(85, abs(speedMps)) * 2.8
        var ranked: [(sample: NGRouteSample, load: NGRouteLoad, priority: Double)] = []
        var ids = Set<NGChunkID>()
        for s in window {
            guard s.distanceM.isFinite, ids.insert(s.id).inserted else { return nil }
            let old = last.first(where: { $0.id == s.id })
            let lo = old == nil ? -45.0 : -70.0
            let hi = forward + (old == nil ? 0 : 35)
            guard s.distanceM >= lo, s.distanceM <= hi else { continue }
            let detail: NGSceneDetail = abs(s.distanceM) <= (old?.detail == .near ? 95 : 75) ? .near : .distance
            let priority = s.distanceM < 0 ? 2 * abs(s.distanceM) + 35 : s.distanceM
            ranked.append((s, .init(id: s.id, detail: detail), priority))
        }
        ranked.sort { $0.priority == $1.priority ? $0.sample.id < $1.sample.id : $0.priority < $1.priority }
        last = ranked.prefix(8).map { $0.load }
        return last
    }
}

struct NGStreamTicket: Equatable, Hashable {
    let owner: UInt64   // assigned by the game's monotonically advancing session owner
    let serial: UInt64  // unique across all requests within that owner, including A→B→A
    let asset: NGSceneAsset
}
enum NGStreamPhase { case loading, staged, uploading, resident, retiring }
struct NGStreamUsage {
    var cpuBytes = 0, gpuBytes = 0, slots = 0, uploading = 0
}
enum NGStreamReject: Error, Equatable { case invalidPlan, serialExhausted, stale, retired }

enum NGScenePublication: Equatable {
    case inactive, invalidRequiredSet
    case preparing(missing: [NGChunkID])
    case ready([NGStreamTicket]) // correct-quality upload terminal, NOT an onscreen receipt
}

// Single sequenced producer owner: call maintenance/receipts on the owning queue;
// publish the immutable snapshot to the render owner at a safe boundary. No I/O,
// Swift tasks, Metal allocation, implicit downscaling or synchronous wait in this type.
final class NGStreamOwner {
    private struct Slot {
        let ticket: NGStreamTicket, spec: NGChunkDescriptor
        var phase: NGStreamPhase = .loading
        var wanted = true, holdsCPU = true
    }
    let quality: NGSceneQuality
    let ownerID: UInt64
    private var slots: [Slot] = [], demand: [NGChunkDescriptor] = []
    private var nextSerial: UInt64 = 0, lastFrame: UInt64?
    private(set) var closed = false
    init(ownerID: UInt64, quality: NGSceneQuality) {
        self.ownerID = ownerID; self.quality = quality
        slots.reserveCapacity(quality.limits.slots); demand.reserveCapacity(8)
    }
    var usage: NGStreamUsage {
        var u = NGStreamUsage()
        for s in slots {
            u.slots += 1; u.gpuBytes += s.spec.deviceBytes
            if s.holdsCPU { u.cpuBytes += s.spec.stagingBytes }
            if s.phase == .uploading { u.uploading += 1 }
        }
        return u
    }
    // Atomic validation: reject malformed, oversized, mixed-quality and conflicting manifests.
    // Asset revision must change when payload OR serialized bounds change.
    func replaceDemand(_ d: [NGChunkDescriptor]) throws {
        guard !closed else { throw NGStreamReject.retired }
        guard d.count <= 8, Set(d.map { $0.asset.id }).count == d.count,
              d.allSatisfy({ spec in
                  spec.asset.quality == quality && spec.fits(quality.limits) &&
                  !slots.contains(where: { $0.spec.asset == spec.asset && $0.spec != spec })
              }) else { throw NGStreamReject.invalidPlan }
        demand = d
        for i in slots.indices where slots[i].wanted && !d.contains(slots[i].spec) {
            slots[i].wanted = false
            if slots[i].phase == .staged || slots[i].phase == .resident { slots[i].phase = .retiring }
        }
    }
    func retire() {
        if !closed { try? replaceDemand([]); closed = true }
    }
    // Call after plan changes or receipts. O(8 * slots); absence of a ticket means backpressure.
    func issueLoads() throws -> [NGStreamTicket] {
        guard !closed else { throw NGStreamReject.retired }
        let l = quality.limits
        var u = usage, result: [NGStreamTicket] = []
        for d in demand where !slots.contains(where: { $0.wanted && $0.spec == d }) {
            guard u.slots < l.slots, d.stagingBytes <= l.cpuBytes - u.cpuBytes,
                  d.deviceBytes <= l.gpuBytes - u.gpuBytes else { break } // never leapfrog the current tile
            guard nextSerial < UInt64.max else { throw NGStreamReject.serialExhausted }
            nextSerial += 1
            let t = NGStreamTicket(owner: ownerID, serial: nextSerial, asset: d.asset)
            slots.append(Slot(ticket: t, spec: d))
            u.slots += 1; u.cpuBytes += d.stagingBytes; u.gpuBytes += d.deviceBytes
            result.append(t)
        }
        return result
    }
    // Decoder must enforce preflight bounds before allocating/copying. Failed/refused loads
    // still require release acknowledgement after cancellation or physical cleanup.
    @discardableResult func decoded(_ t: NGStreamTicket, fitsPreflight: Bool) -> Bool {
        guard let i = slots.firstIndex(where: { $0.ticket == t && $0.phase == .loading }) else { return false }
        let accept = fitsPreflight && slots[i].wanted
        slots[i].phase = accept ? .staged : .retiring
        if !accept { slots[i].wanted = false }; return accept
    }
    // At most one grant per monotonically increasing frame and at most 'commands'
    // outstanding uploads even if previous frames' commands have not finished.
    func issueUploads(frame: UInt64, headroom: NGFrameHeadroom = .unknown) -> [NGStreamTicket] {
        guard !closed, lastFrame.map({ frame > $0 }) ?? true else { return [] }
        lastFrame = frame
        let l = quality.limits
        var bytes = l.uploadBytes, available = l.commands - usage.uploading, result: [NGStreamTicket] = []
        // Even when overloaded, the current (first) route chunk must progress. Other
        // geometry keeps its exact preset and order; admit one opportunistic chunk
        // every eighth frame under sustained pressure instead of starvation.
        if headroom != .ample { available = min(available, max(0, 1 - usage.uploading)) }
        for (index, d) in demand.enumerated() {
            if index > 0 && headroom == .tight && frame % 8 != 0 { break }
            guard available > 0 else { break }
            guard let s = slots.firstIndex(where: { $0.wanted && $0.spec == d && $0.phase == .staged }) else { continue }
            guard d.transferBytes <= bytes else { break }
            slots[s].phase = .uploading; result.append(slots[s].ticket)
            bytes -= d.transferBytes; available -= 1
        }
        return result
    }
    // Call only from terminal upload callback after staging was physically released.
    @discardableResult func uploaded(_ t: NGStreamTicket, success: Bool) -> Bool {
        guard let i = slots.firstIndex(where: { $0.ticket == t && $0.phase == .uploading }) else { return false }
        let accept = success && slots[i].wanted
        slots[i].holdsCPU = false; slots[i].phase = accept ? .resident : .retiring
        if !accept { slots[i].wanted = false }; return accept
    }
    // No storage or GPU resource release inferred from cancellation alone. For a previously
    // drawn resident wait until ALL referencing command buffers/snapshots have retired.
    @discardableResult func released(_ t: NGStreamTicket) -> Bool {
        guard let i = slots.firstIndex(where: { $0.ticket == t && $0.phase == .retiring }) else { return false }
        slots.remove(at: i); return true
    }
    var awaitingRelease: [NGStreamTicket] { slots.filter { $0.phase == .retiring }.map { $0.ticket } }
    var cancelledWork: [NGStreamTicket] { slots.filter { !$0.wanted && ($0.phase == .loading || $0.phase == .uploading) }.map { $0.ticket } }
    // Producer-side publish: cache this value between transitions. Do not query/rebuild it
    // inside draw(). A ticket is not a GPU draw/presentation receipt.
    var residentSnapshot: [NGStreamTicket] {
        demand.compactMap { d in slots.first(where: { $0.wanted && $0.spec == d && $0.phase == .resident })?.ticket }
    }
    // Gate new route publication: a partial upload is never "a frame of City". The
    // renderer can show an explicit loading state on teleport, not an empty scene.
    func publication(requiring required: [NGChunkID]) -> NGScenePublication {
        guard !closed, !demand.isEmpty else { return .inactive }
        guard !required.isEmpty, required.count <= demand.count,
              Set(required).count == required.count,
              required.allSatisfy({ id in demand.contains(where: { $0.asset.id == id }) }),
              required.contains(demand[0].asset.id) else { return .invalidRequiredSet }
        let live = residentSnapshot
        let missing = required.filter { id in !live.contains(where: { $0.asset.id == id }) }
        return missing.isEmpty ? .ready(live) : .preparing(missing: missing)
    }
}
