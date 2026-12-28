import Foundation

@main
struct DiagnosticsChecks {
    static func near(_ a: Double?, _ b: Double) {
        precondition(a.map { abs($0 - b) < 0.00001 } ?? false, "\(String(describing: a)) != \(b)")
    }

    static let missing = NativeDeviceReading(physicalFootprintBytes: nil, residentBytes: nil,
                                             metalAllocatedBytes: nil, thermal: nil)

    static func main() throws {
        try receiptsAndUnknowns()
        pauseAndStaleReceipts()
        boundedCapture()
        pendingAndOutOfOrder()
        resourcesAndStopRace()
        print("Native diagnostics model: receipts, bounds, missing data, cadence, lifecycle, resources passed")
    }

    static func receiptsAndUnknowns() throws {
        let c = NativeFrameDiagnostics()
        precondition(c.beginCallback(at: 1) == nil)
        precondition(!c.sampleResourcesIfDue(at: 1) { preconditionFailure("disabled sample") })
        precondition(!c.start(at: .nan, renderingActive: true))
        precondition(!c.start(at: -1, renderingActive: true))
        precondition(c.start(at: 100, renderingActive: true))
        precondition(!c.start(at: 100, renderingActive: true))
        let a = c.beginCallback(at: 100)!
        precondition(c.recordSkip(a, reason: .noDrawable, at: 100.002))
        precondition(!c.recordSubmission(a, at: 100.003))
        let b = c.beginCallback(at: 100.020)!
        precondition(!c.recordSubmission(b, at: 100.019))
        precondition(c.recordSubmission(b, at: 100.024))
        precondition(!c.recordCompletion(b, succeeded: true, at: 100.023))
        precondition(c.recordCompletion(b, succeeded: true, at: 100.033, gpuStart: 500, gpuEnd: 500.003))
        precondition(!c.recordCompletion(b, succeeded: true, at: 100.034))
        let d = c.beginCallback(at: 100.040)!
        precondition(c.recordSubmission(d, at: 100.042))
        precondition(c.recordCompletion(d, succeeded: true, at: 100.046, gpuStart: 0, gpuEnd: 0))
        let e = c.beginCallback(at: 100.060)!
        precondition(c.recordSubmission(e, at: 100.062))
        precondition(c.recordCompletion(e, succeeded: false, at: 100.070, gpuStart: 500, gpuEnd: 501))
        let f = c.beginCallback(at: 100.080)!
        precondition(c.recordSubmission(f, at: 100.081))
        precondition(c.recordCompletion(f, succeeded: true, at: 100.090, gpuStart: 3, gpuEnd: 2))
        let g = c.beginCallback(at: 100.1)!
        precondition(c.recordSkip(g, reason: .backpressure, at: 100.101))
        let r = c.snapshot(at: 100.12)!
        precondition(r.callbacks == 6 && r.submitted == 4 && r.completed == 3 && r.failed == 1)
        precondition(r.skippedByReason["noDrawable"] == 1 && r.skippedByReason["backpressure"] == 1)
        precondition(r.unresolvedCallbacks == 0 && r.trackedInFlight == 0)
        precondition(r.unknownGPUForCompleted == 2 && r.gpuExecution.samples == 1)
        near(r.gpuExecution.maxMs, 3)
        near(r.cpuPreparation.maxMs, 4)
        precondition(r.cpuPreparation.samples == 4 && r.callbackGap.samples == 5)
        precondition(r.submissionGap.samples == 3 && r.completionGap.samples == 3 && r.skippedGap.samples == 1)
        near(r.elapsedMs, 120)
        near(r.activeMs, 120)
        near(r.recentFrames[0].callbackAtMs, 0)
        precondition(r.recentFrames[0].callbackGapMs == nil && r.recentFrames[0].skipReason == .noDrawable)
        precondition(r.recentFrames[2].outcome == .completed && r.recentFrames[2].gpuExecutionMs == nil)
        precondition(r.recentFrames[3].outcome == .failed && r.recentFrames[3].gpuExecutionMs == nil)
        // JSON explicitly signals unknown; export does not leak absolute host
        // times, hardware fingerprints or original GPU timestamps.
        let json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(r)) as! [String: Any]
        precondition(json["maxPhysicalFootprintBytes"] is NSNull)
        precondition(json["maxMetalAllocatedBytes"] is NSNull)
        let rows = json["recentFrames"] as! [[String: Any]]
        precondition(rows[2]["gpuExecutionMs"] is NSNull)
        precondition(rows[0]["callbackGapMs"] is NSNull)
        precondition(json["deviceID"] == nil && json["start"] == nil)
        precondition(rows[1]["gpuStart"] == nil && rows[1]["gpuEnd"] == nil)
        precondition(c.stop(at: 100.12) != nil)
        precondition(c.snapshot(at: 100.13) == nil)
    }

    static func pauseAndStaleReceipts() {
        let c = NativeFrameDiagnostics()
        precondition(c.start(at: 10, renderingActive: false))
        precondition(c.beginCallback(at: 10) == nil)
        precondition(c.setRenderingActive(true, at: 11))
        precondition(c.setRenderingActive(true, at: 11.001)) // idempotent
        let a = c.beginCallback(at: 11.01)!
        precondition(c.recordSubmission(a, at: 11.012))
        let oldOpen = c.beginCallback(at: 11.02)!
        precondition(c.setRenderingActive(false, at: 11.03))
        precondition(!c.recordSkip(oldOpen, reason: .other, at: 11.04))
        precondition(c.recordCompletion(a, succeeded: true, at: 11.04))
        precondition(c.beginCallback(at: 40) == nil)
        precondition(!c.sampleResourcesIfDue(at: 40) { preconditionFailure("paused sample") })
        precondition(c.setRenderingActive(true, at: 50))
        let b = c.beginCallback(at: 50.01)!
        precondition(c.recordSubmission(b, at: 50.02))
        let first = c.snapshot(at: 50.03)!
        precondition(first.callbacks == 3 && first.unresolvedCallbacks == 1)
        precondition(first.recentFrames.last!.callbackGapMs == nil) // no pause hitch
        precondition(first.callbackGap.samples == 1 && first.submissionGap.samples == 0)
        precondition(first.completionGap.samples == 0 && first.ignoredCompletionCadence == 1)
        near(first.activeMs, 60)
        precondition(c.snapshot(at: 49) == nil && c.stop(at: 49) == nil)
        let stopped = c.stop(at: 50.04)!
        precondition(stopped.trackedInFlight == 1 && stopped.submitted == 2 && stopped.completed == 1)
        precondition(c.start(at: 51, renderingActive: true))
        let fresh = c.beginCallback(at: 51.01)!
        precondition(c.recordSubmission(fresh, at: 51.02))
        precondition(!c.recordCompletion(b, succeeded: true, at: 51.03))
        precondition(c.recordCompletion(fresh, succeeded: true, at: 51.04))
        precondition(c.stop(at: 51.05)!.completed == 1)
    }

    static func boundedCapture() {
        let c = NativeFrameDiagnostics()
        precondition(c.start(at: 1, renderingActive: true))
        var now = 1.0
        for i in 0..<4096 {
            now += i < 1 ? 0 : (i == 1 ? 1.5 : 0.016)
            let ticket = c.beginCallback(at: now)!
            precondition(c.recordSkip(ticket, reason: .other, at: now))
        }
        let r = c.snapshot(at: now)!
        precondition(r.callbacks == 4096 && r.skippedByReason["other"] == 4096)
        precondition(r.recentFrames.count == NativeFrameDiagnostics.frameCapacity)
        precondition(r.recentFrames.first!.sequence == 4096 - UInt64(NativeFrameDiagnostics.frameCapacity) + 1)
        precondition(r.recentFrames.last!.sequence == 4096)
        precondition(r.callbackGap.samples == 4095 && r.skippedGap.samples == 4095)
        precondition(r.callbackGap.over50Ms == 1 && r.callbackGap.over100Ms == 1 && r.callbackGap.over1024Ms == 1)
        near(r.callbackGap.maxMs, 1500)
        precondition(r.callbackGap.p95UpperMs! >= 16 && r.callbackGap.p95UpperMs! <= 17)
        precondition(r.gpuExecution.p95UpperMs == nil)
        // Long capture hard time bound: stale/drifting clock never makes a
        // huge unbounded or infinite report. Stop still returns final data.
        precondition(c.beginCallback(at: 1 + NativeFrameDiagnostics.maxCaptureSeconds + 1) == nil)
        let final = c.stop(at: 1 + NativeFrameDiagnostics.maxCaptureSeconds + 1)!
        near(final.elapsedMs, NativeFrameDiagnostics.maxCaptureSeconds * 1000)
        let d = NativeFrameDiagnostics()
        precondition(d.start(at: 1, renderingActive: true))
        let a = d.beginCallback(at: 1)!, b = d.beginCallback(at: 3)!
        precondition(!d.recordSubmission(a, at: 3))
        precondition(d.recordSkip(b, reason: .other, at: 3))
        let tail = d.stop(at: 3)!
        precondition(tail.callbackGap.samples == 1 && tail.callbackGap.p95UpperMs == nil)
        precondition(tail.callbackGap.over1024Ms == 1 && tail.unresolvedCallbacks == 1)
    }

    static func pendingAndOutOfOrder() {
        let c = NativeFrameDiagnostics()
        precondition(c.start(at: 0, renderingActive: true))
        var tickets: [NativeFrameTicket] = []
        let n = NativeFrameDiagnostics.pendingLimit + 2
        for i in 0..<n {
            let at = Double(i) * 0.01
            let t = c.beginCallback(at: at)!
            precondition(c.recordSubmission(t, at: at))
            tickets.append(t)
        }
        let all = c.snapshot(at: 0.1)!
        precondition(all.submitted == UInt64(n) && all.trackedInFlight == NativeFrameDiagnostics.pendingLimit && all.untrackedSubmissions == 2)
        precondition(!c.recordCompletion(tickets.last!, succeeded: true, at: 0.2))
        // Cross-thread lock order differs from timestamp order.
        precondition(c.recordCompletion(tickets[1], succeeded: true, at: 0.2, gpuStart: 5, gpuEnd: 5.005))
        precondition(c.recordCompletion(tickets[0], succeeded: true, at: 0.19, gpuStart: .nan, gpuEnd: 5))
        precondition(c.recordCompletion(tickets[2], succeeded: false, at: 0.21))
        let ordered = c.snapshot(at: 0.3)!
        precondition(ordered.completed == 2 && ordered.failed == 1)
        precondition(ordered.completionGap.samples == 1 && ordered.ignoredCompletionCadence == 1)
        near(ordered.completionGap.maxMs, 10)
        precondition(ordered.unknownGPUForCompleted == 1)
        // The original submitted row is evicted while still in flight; its
        // terminal outcome counts once without overwriting a newer row.
        for i in 0..<1024 {
            let at = 0.3 + Double(i) * 0.01
            let t = c.beginCallback(at: at)!
            precondition(c.recordSkip(t, reason: .other, at: at))
        }
        precondition(c.recordCompletion(tickets[3], succeeded: true, at: 11))
        precondition(!c.recordCompletion(tickets[3], succeeded: true, at: 11.1))
        let final = c.stop(at: 11.1)!
        precondition(final.completed == 3 && final.recentFrames.allSatisfy { $0.outcome == .skipped })
    }

    static func resourcesAndStopRace() {
        let c = NativeFrameDiagnostics()
        var calls = 0
        precondition(c.start(at: 0, renderingActive: true))
        let n = NativeFrameDiagnostics.resourceCapacity + 10
        for i in 0..<n {
            let now = Double(i) * NativeFrameDiagnostics.resourceIntervalSeconds
            precondition(c.sampleResourcesIfDue(at: now) {
                calls += 1
                return i == 0
                    ? NativeDeviceReading(physicalFootprintBytes: 1200, residentBytes: 1400, metalAllocatedBytes: 300, thermal: .fair)
                    : missing
            })
            precondition(!c.sampleResourcesIfDue(at: now + 0.1) { preconditionFailure("rate limit") })
        }
        let latest = Double(n - 1) * NativeFrameDiagnostics.resourceIntervalSeconds + 0.2
        let report = c.snapshot(at: latest)!
        precondition(calls == n && report.resourceSamples == UInt64(n))
        precondition(report.recentResources.count == NativeFrameDiagnostics.resourceCapacity)
        precondition(report.recentResources.allSatisfy { $0.reading.physicalFootprintBytes == nil })
        precondition(report.maxPhysicalFootprintBytes == 1200 && report.maxResidentBytes == 1400 && report.maxMetalAllocatedBytes == 300)
        precondition(report.resourceCoverage.footprintSamples == 1 && report.resourceCoverage.residentSamples == 1)
        precondition(report.resourceCoverage.metalSamples == 1 && report.resourceCoverage.thermalSamples == 1)
        precondition(report.resourceCoverage.thermalCounts["fair"] == 1 && report.resourceCoverage.thermalCounts["critical"] == 0)
        precondition(c.setRenderingActive(false, at: latest))
        precondition(!c.sampleResourcesIfDue(at: latest + 50) { preconditionFailure("inactive") })
        precondition(c.setRenderingActive(true, at: latest + 100))
        let now = latest + 101
        // The sampler cannot deadlock the lock and cannot fill the next
        // capture when Stop/restart happened during the OS read.
        precondition(!c.sampleResourcesIfDue(at: now) {
            precondition(c.stop(at: now) != nil)
            precondition(c.start(at: now + 1, renderingActive: true))
            return missing
        })
        precondition(c.snapshot(at: now + 1)!.resourceSamples == 0)
        precondition(c.sampleResourcesIfDue(at: now + 2) { missing })
        let fresh = c.stop(at: now + 2)!
        precondition(fresh.realResourceNulls)
    }
}

private extension NativeFrameReport {
    var realResourceNulls: Bool {
        guard resourceSamples == 1, let observation = recentResources.first,
              let data = try? JSONEncoder().encode(observation),
              let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let reading = obj["reading"] as? [String: Any] else { return false }
        return reading["physicalFootprintBytes"] is NSNull && reading["residentBytes"] is NSNull
            && reading["metalAllocatedBytes"] is NSNull && reading["thermal"] is NSNull
    }
}
