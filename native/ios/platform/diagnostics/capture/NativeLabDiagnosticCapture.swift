import Foundation
#if os(iOS) && canImport(UIKit) && canImport(Metal) && canImport(QuartzCore)
import UIKit
import Metal
import QuartzCore
#endif

// These receipts exist only in this process and are never encoded. A new
// capture or another owner cannot accept an old renderer callback.
struct NativeLabCaptureLease: Hashable, Sendable {
    fileprivate let token = UUID()
}
struct NativeLabCallbackReceipt: Sendable {
    fileprivate let lease: NativeLabCaptureLease
    fileprivate let ticket: NativeFrameTicket
}

// The command's EXISTING asynchronous completion handler retains only a
// small receipt with a weak collector reference. It cannot retain a stopped
// capture's rows or route a late completion to a replacement capture.
struct NativeLabCompletionReceipt: Sendable {
    fileprivate let finish: @Sendable (Bool, Double, Double?, Double?) -> Bool
    @discardableResult
    func complete(succeeded: Bool, at now: Double, gpuStart: Double? = nil, gpuEnd: Double? = nil) -> Bool {
        finish(succeeded,now,gpuStart,gpuEnd)
    }
    #if os(iOS) && canImport(Metal)
    // Only call from the real Metal terminal closure. Nonterminal status
    // is not a failed GPU completion. No GPU wait or timestamp-before-end.
    @discardableResult
    func completeMetal(_ command: MTLCommandBuffer, at now: Double) -> Bool {
        let status=command.status
        guard status == .completed || status == .error else { return false }
        if status == .completed {
            return complete(succeeded:true,at:now,gpuStart:command.gpuStartTime,gpuEnd:command.gpuEndTime)
        }
        return complete(succeeded:false,at:now)
    }
    #endif
}

// Evidence supplied by the actual stage owner, not a second render gate.
// This diagnostic activity can NEVER pause/resume physics, alter FPS or
// graphics, schedule a draw, or assume a scene has resumed rendering.
struct NativeLabActivity: Encodable, Sendable, Equatable {
    let processForeground, processActive, sceneActive, stageVisible, drawing: Bool
    fileprivate var valid: Bool { !processActive || processForeground }
    fileprivate var rendering: Bool { processForeground && processActive && sceneActive && stageVisible && drawing }
}

enum NativeLabMarkerKind: String, CaseIterable, Encodable, Sendable, Equatable {
    case captureStarted, captureStopped, ownerActivityChanged, ownerActivityRefreshed, renderingActive, renderingInactive
    case notificationObservationStarted
    case appWillResignActive, appDidEnterBackground, appWillEnterForeground, appDidBecomeActive
    case sceneWillDeactivate, sceneDidEnterBackground, sceneWillEnterForeground, sceneDidActivate, sceneDidDisconnect
    case screenshotNotification, memoryWarningNotification
}
enum NativeLabNotificationSource: String, Encodable, Sendable, Equatable {
    case notObserved, uiKit, hostFixture
}

struct NativeLabMarker: Encodable, Sendable {
    let kind: NativeLabMarkerKind
    let receivedAtMs: Double
    let renderingActive: Bool
    let awaitingOwnerRefresh: Bool
}

struct NativeLabDiagnosticReport: Encodable, Sendable {
    let schemaVersion = 1
    let stopped: Bool
    let initialActivity, latestOwnerActivity: NativeLabActivity
    let renderingActiveAtSnapshot: Bool
    let awaitingOwnerRefresh: Bool
    let notificationSource: NativeLabNotificationSource
    let notificationObservationStartedAtMs: Double?
    let markerCount, evictedMarkers: UInt64
    let markerCounts: [String: UInt64]
    let recentMarkers: [NativeLabMarker]
    let frames: NativeFrameReport

    // Only the real bounded capture can construct an exportable report.
    fileprivate init(stopped:Bool,initialActivity:NativeLabActivity,latestOwnerActivity:NativeLabActivity,
                     renderingActiveAtSnapshot:Bool,awaitingOwnerRefresh:Bool,notificationSource:NativeLabNotificationSource,
                     notificationObservationStartedAtMs:Double?,markerCount:UInt64,evictedMarkers:UInt64,
                     markerCounts:[String:UInt64],recentMarkers:[NativeLabMarker],frames:NativeFrameReport) {
        self.stopped=stopped;self.initialActivity=initialActivity;self.latestOwnerActivity=latestOwnerActivity
        self.renderingActiveAtSnapshot=renderingActiveAtSnapshot;self.awaitingOwnerRefresh=awaitingOwnerRefresh
        self.notificationSource=notificationSource;self.notificationObservationStartedAtMs=notificationObservationStartedAtMs
        self.markerCount=markerCount;self.evictedMarkers=evictedMarkers;self.markerCounts=markerCounts
        self.recentMarkers=recentMarkers;self.frames=frames
    }

    // Unknown observation start is explicit null, not zero or an inferred
    // device capability. Do not serialize leases, clock origins, GPU start
    // and end timestamps, scene objects, paths, or any screenshot data.
    enum CodingKeys: String,CodingKey {
        case schemaVersion,stopped,initialActivity,latestOwnerActivity,renderingActiveAtSnapshot,awaitingOwnerRefresh
        case notificationSource,notificationObservationStartedAtMs,markerCount,evictedMarkers,markerCounts,recentMarkers,frames
    }
    func encode(to encoder: Encoder) throws {
        var c=encoder.container(keyedBy:CodingKeys.self)
        try c.encode(schemaVersion,forKey:.schemaVersion)
        try c.encode(stopped,forKey:.stopped)
        try c.encode(initialActivity,forKey:.initialActivity)
        try c.encode(latestOwnerActivity,forKey:.latestOwnerActivity)
        try c.encode(renderingActiveAtSnapshot,forKey:.renderingActiveAtSnapshot)
        try c.encode(awaitingOwnerRefresh,forKey:.awaitingOwnerRefresh)
        try c.encode(notificationSource,forKey:.notificationSource)
        try c.encode(notificationObservationStartedAtMs,forKey:.notificationObservationStartedAtMs)
        try c.encode(markerCount,forKey:.markerCount)
        try c.encode(evictedMarkers,forKey:.evictedMarkers)
        try c.encode(markerCounts,forKey:.markerCounts)
        try c.encode(recentMarkers,forKey:.recentMarkers)
        try c.encode(frames,forKey:.frames)
    }
}

// Local, explicit opt-in only. No constructor side effects. Main-thread
// entrypoints reject other threads before touching state; the only path
// allowed off-main is the per-submission weak NativeFrameDiagnostics
// completion receipt, whose collector already synchronizes its own state.
// NotificationCenter's .main delivery also checks the actual main thread.
final class NativeLabDiagnosticCapture: @unchecked Sendable {
    static let markerCapacity=128
    static let maxExportBytes=512*1024
    static let maxMonotonicSeconds=1_000_000_000.0
    enum ExportFailure: Error, Equatable { case reportExceedsBounds }

    private struct ObservedOS {
        var processForeground, processActive, sceneActive: Bool
        var allowsDrawing: Bool { processForeground && processActive && sceneActive }
        var valid: Bool { !processActive || processForeground }
    }
    private final class Capture {
        let lease=NativeLabCaptureLease()
        let collector=NativeFrameDiagnostics()
        let start: Double
        let initial: NativeLabActivity
        var owner: NativeLabActivity
        var latestMain: Double
        var renderingActive: Bool
        var awaitingRefresh=false
        var os: ObservedOS?
        var notificationSource: NativeLabNotificationSource = .notObserved
        var observationAtMs: Double?
        var markers=[NativeLabMarker?](repeating:nil,count:NativeLabDiagnosticCapture.markerCapacity)
        var nextMarker=0, retainedMarkers=0
        var markerCount: UInt64=0, evicted: UInt64=0
        var counts=Dictionary(uniqueKeysWithValues:NativeLabMarkerKind.allCases.map { ($0.rawValue,UInt64(0)) })
        #if os(iOS) && canImport(UIKit) && canImport(Metal) && canImport(QuartzCore)
        var observationTokens: [NSObjectProtocol]=[]
        func removeObservers() {
            observationTokens.forEach { NotificationCenter.default.removeObserver($0) }
            observationTokens.removeAll(keepingCapacity:false)
        }
        deinit { removeObservers() }
        #else
        func removeObservers() {}
        #endif
        init(at now:Double,activity:NativeLabActivity) {
            start=now; latestMain=now; initial=activity; owner=activity; renderingActive=activity.rendering
        }
        func relativeMs(_ now:Double) -> Double { (now-start)*1000 }
        func acceptsTime(_ now:Double) -> Bool {
            NativeLabDiagnosticCapture.validHostTime(now) && now>=latestMain && now-start<=NativeFrameDiagnostics.maxCaptureSeconds
        }
        var osAllowsDrawing: Bool { os?.allowsDrawing ?? true }
        func append(_ kind:NativeLabMarkerKind,at now:Double) {
            if markerCount < UInt64.max { markerCount += 1 }
            if let count=counts[kind.rawValue],count < UInt64.max { counts[kind.rawValue]=count+1 }
            if retainedMarkers==markers.count {
                if evicted < UInt64.max { evicted+=1 }
            } else { retainedMarkers+=1 }
            markers[nextMarker]=NativeLabMarker(kind:kind,receivedAtMs:relativeMs(now),renderingActive:renderingActive,
                                                awaitingOwnerRefresh:awaitingRefresh)
            nextMarker=(nextMarker+1)%markers.count
        }
        func report(frames:NativeFrameReport,stopped:Bool) -> NativeLabDiagnosticReport {
            let first=(nextMarker+markers.count-retainedMarkers)%markers.count
            let ordered=(0..<retainedMarkers).compactMap { markers[(first+$0)%markers.count] }
            return NativeLabDiagnosticReport(stopped:stopped,initialActivity:initial,latestOwnerActivity:owner,
                renderingActiveAtSnapshot:renderingActive,awaitingOwnerRefresh:awaitingRefresh,
                notificationSource:notificationSource,notificationObservationStartedAtMs:observationAtMs,
                markerCount:markerCount,evictedMarkers:evicted,markerCounts:counts,recentMarkers:ordered,frames:frames)
        }
    }
    private var capture: Capture?

    fileprivate static func validHostTime(_ now:Double) -> Bool {
        now.isFinite && (0...maxMonotonicSeconds).contains(now)
    }
    private func accepted(_ lease:NativeLabCaptureLease,at now:Double) -> Capture? {
        guard Thread.isMainThread,let c=capture,c.lease==lease,c.acceptsTime(now) else { return nil }
        return c
    }
    // Explicit owner action; one bounded fresh capture per opt-in. The
    // host timestamps are CACurrentMediaTime seconds in the iOS adapter.
    func start(at now:Double,activity:NativeLabActivity) -> NativeLabCaptureLease? {
        guard Thread.isMainThread,capture==nil,Self.validHostTime(now),activity.valid else { return nil }
        let c=Capture(at:now,activity:activity)
        guard c.collector.start(at:now,renderingActive:activity.rendering) else { return nil }
        c.append(.captureStarted,at:now);capture=c
        return c.lease
    }
    var activeLease: NativeLabCaptureLease? { Thread.isMainThread ? capture?.lease : nil }

    // Owner measures actual drawing/lifecycle state, not desired settings.
    // When observers are installed, an OS loss clamps diagnostics inactive
    // until true OS availability AND a later actual owner activity refresh.
    // A gain marker alone is deliberately not proof a draw resumed.
    @discardableResult
    func updateActivity(_ activity:NativeLabActivity,lease:NativeLabCaptureLease,at now:Double) -> Bool {
        guard activity.valid,let c=accepted(lease,at:now) else { return false }
        let next=activity.rendering && c.osAllowsDrawing
        guard c.collector.setRenderingActive(next,at:now) else { return false }
        let changed=c.owner != activity,previous=c.renderingActive,priorRefresh=c.awaitingRefresh
        c.owner=activity;c.awaitingRefresh=activity.rendering && !c.osAllowsDrawing
        c.renderingActive=next;c.latestMain=now
        if changed { c.append(.ownerActivityChanged,at:now) }
        else if priorRefresh != c.awaitingRefresh { c.append(.ownerActivityRefreshed,at:now) }
        if previous != next { c.append(next ? .renderingActive:.renderingInactive,at:now) }
        return true
    }

    func beginCallback(lease:NativeLabCaptureLease,at now:Double) -> NativeLabCallbackReceipt? {
        guard let c=accepted(lease,at:now),c.renderingActive,let ticket=c.collector.beginCallback(at:now) else { return nil }
        c.latestMain=now
        return NativeLabCallbackReceipt(lease:lease,ticket:ticket)
    }
    @discardableResult
    func recordSkip(_ callback:NativeLabCallbackReceipt,reason:NativeFrameSkip,at now:Double) -> Bool {
        guard let c=accepted(callback.lease,at:now),c.renderingActive,
              c.collector.recordSkip(callback.ticket,reason:reason,at:now) else { return false }
        c.latestMain=now;return true
    }
    // Call right before command.commit(), register before its completion
    // closure can fire. The existing model measures host wall preparation,
    // not CPU utilization or commit duration. It retains at most 8 tracked
    // in-flight commands; untracked actual submissions never stall rendering.
    func recordSubmission(_ callback:NativeLabCallbackReceipt,at now:Double) -> NativeLabCompletionReceipt? {
        guard let c=accepted(callback.lease,at:now),c.renderingActive,
              c.collector.recordSubmission(callback.ticket,at:now) else { return nil }
        c.latestMain=now
        let collector=c.collector,ticket=callback.ticket
        return NativeLabCompletionReceipt(finish:{ [weak collector] succeeded,terminal,gpuStart,gpuEnd in
            guard Self.validHostTime(terminal) else { return false }
            return collector?.recordCompletion(ticket,succeeded:succeeded,at:terminal,gpuStart:gpuStart,gpuEnd:gpuEnd) ?? false
        })
    }

    private func sampleResources(lease:NativeLabCaptureLease,at now:Double,read:()->NativeDeviceReading) -> Bool {
        guard let c=accepted(lease,at:now),c.renderingActive else { return false }
        // Existing collector timestamps even an accepted not-due attempt;
        // reserve wrapper Main time too before a synchronous external read
        // that could Stop/restart. Old result stays on old collector only.
        c.latestMain=now
        return c.collector.sampleResourcesIfDue(at:now,read:read)
    }
    #if os(iOS) && canImport(Darwin) && canImport(Metal)
    // Only from the existing foreground HUD tick, not in draw/completion
    // or screenshot callback. Qualified sampler returns simulator unknowns.
    @discardableResult
    func sampleDeviceIfDue(lease:NativeLabCaptureLease,at now:Double,device:MTLDevice?) -> Bool {
        sampleResources(lease:lease,at:now) { NativeDeviceReadings.sample(device:device) }
    }
    #else
    // Compiled out of iOS: deterministic host seam; never an app data source.
    @discardableResult
    func sampleResourcesForHostTest(lease:NativeLabCaptureLease,at now:Double,read:()->NativeDeviceReading) -> Bool {
        sampleResources(lease:lease,at:now,read:read)
    }
    #endif

    // Notification installation is also an explicit opt-in substep. The
    // capture begins without assuming screenshot notification coverage.
    private func beginObservation(source:NativeLabNotificationSource,os:ObservedOS,lease:NativeLabCaptureLease,at now:Double) -> Bool {
        guard source != .notObserved,os.valid,let c=accepted(lease,at:now),c.os==nil else { return false }
        let previous=c.renderingActive,next=previous && os.allowsDrawing
        guard c.collector.setRenderingActive(next,at:now) else { return false }
        c.os=os;c.notificationSource=source;c.observationAtMs=c.relativeMs(now)
        c.awaitingRefresh = !os.allowsDrawing;c.renderingActive=next;c.latestMain=now
        c.append(.notificationObservationStarted,at:now)
        if previous != next { c.append(.renderingInactive,at:now) }
        return true
    }
    private func observed(_ event:NativeLabMarkerKind,lease:NativeLabCaptureLease,at now:Double) -> Bool {
        guard let c=accepted(lease,at:now),var os=c.os else { return false }
        var loss=false
        switch event {
        case .appWillResignActive: os.processActive=false; loss=true
        case .appDidEnterBackground: os.processForeground=false;os.processActive=false;loss=true
        case .appWillEnterForeground: os.processForeground=true;os.processActive=false;loss=true
        case .appDidBecomeActive: os.processForeground=true;os.processActive=true
        case .sceneWillDeactivate,.sceneDidEnterBackground,.sceneWillEnterForeground,.sceneDidDisconnect:
            os.sceneActive=false;loss=true
        case .sceneDidActivate: os.sceneActive=true
        case .screenshotNotification,.memoryWarningNotification:
            // Correlation marker only. Screenshot notification is AFTER the
            // system screenshot, not its capture interval/cause. No sampler,
            // frame gate/cadence reset, image access, file or OS query here.
            c.latestMain=now;c.append(event,at:now);return true
        default: return false // owner/derived markers cannot be injected as an OS event
        }
        let awaiting=c.awaitingRefresh || loss
        let next=c.owner.rendering && os.allowsDrawing && !awaiting
        guard c.collector.setRenderingActive(next,at:now) else { return false }
        let prior=c.renderingActive
        c.os=os;c.awaitingRefresh=awaiting;c.latestMain=now;c.renderingActive=next
        c.append(event,at:now)
        if prior != next { c.append(next ? .renderingActive:.renderingInactive,at:now) }
        return true
    }

    #if os(iOS) && canImport(UIKit) && canImport(Metal) && canImport(QuartzCore)
    /// Call from main after local opt-in, with the ACTUAL stage UIWindowScene.
    /// Observer closures carry the exact capture lease and are removed on
    /// Stop/deinit. Process-wide screenshot notification cannot identify
    /// which scene/content was captured. No notification userInfo is read.
    @MainActor
    @discardableResult
    func attachNotificationMarkers(to scene:UIWindowScene,lease:NativeLabCaptureLease,at now:Double) -> Bool {
        let app=UIApplication.shared.applicationState
        let os=ObservedOS(processForeground:app != .background,processActive:app == .active,
                          sceneActive:scene.activationState == .foregroundActive)
        guard beginObservation(source:.uiKit,os:os,lease:lease,at:now),let c=capture else { return false }
        let center=NotificationCenter.default
        let appEvents:[(Notification.Name,NativeLabMarkerKind)]=[
            (UIApplication.willResignActiveNotification,.appWillResignActive),
            (UIApplication.didEnterBackgroundNotification,.appDidEnterBackground),
            (UIApplication.willEnterForegroundNotification,.appWillEnterForeground),
            (UIApplication.didBecomeActiveNotification,.appDidBecomeActive),
            (UIApplication.userDidTakeScreenshotNotification,.screenshotNotification),
            (UIApplication.didReceiveMemoryWarningNotification,.memoryWarningNotification)]
        let sceneEvents:[(Notification.Name,NativeLabMarkerKind)]=[
            (UIScene.willDeactivateNotification,.sceneWillDeactivate),
            (UIScene.didEnterBackgroundNotification,.sceneDidEnterBackground),
            (UIScene.willEnterForegroundNotification,.sceneWillEnterForeground),
            (UIScene.didActivateNotification,.sceneDidActivate),
            (UIScene.didDisconnectNotification,.sceneDidDisconnect)]
        func install(_ list:[(Notification.Name,NativeLabMarkerKind)],object:AnyObject?) {
            for (name,event) in list {
                c.observationTokens.append(center.addObserver(forName:name,object:object,queue:.main) { [weak self] _ in
                    // This is the actual delivery time on the same host
                    // clock, not a wall date or claimed screenshot instant.
                    _=self?.observed(event,lease:lease,at:CACurrentMediaTime())
                })
            }
        }
        install(appEvents,object:nil);install(sceneEvents,object:scene)
        return true
    }
    #else
    // Explicit synthetic marker source for host tests only. On device the
    // screenshot kind is private to the real UIKit observation callback.
    @discardableResult
    func attachFixtureNotifications(lease:NativeLabCaptureLease,at now:Double,processForeground:Bool,processActive:Bool,sceneActive:Bool) -> Bool {
        beginObservation(source:.hostFixture,os:ObservedOS(processForeground:processForeground,processActive:processActive,sceneActive:sceneActive),lease:lease,at:now)
    }
    @discardableResult
    func fixtureNotification(_ event:NativeLabMarkerKind,lease:NativeLabCaptureLease,at now:Double) -> Bool {
        observed(event,lease:lease,at:now)
    }
    #endif

    // Explicit snapshot or Stop only; never in draw/Metal completion or a
    // notification. Stop invalidates the collector BEFORE dropping its
    // reference, even if a resource sampler retained it during a race.
    func snapshot(lease:NativeLabCaptureLease,at now:Double) -> NativeLabDiagnosticReport? {
        guard let c=accepted(lease,at:now),let report=c.collector.snapshot(at:now) else { return nil }
        return c.report(frames:report,stopped:false)
    }
    func stop(lease:NativeLabCaptureLease,at now:Double) -> NativeLabDiagnosticReport? {
        guard Thread.isMainThread,let c=capture,c.lease==lease,Self.validHostTime(now),now>=c.latestMain else { return nil }
        let end=min(now,c.start+NativeFrameDiagnostics.maxCaptureSeconds)
        guard let report=c.collector.stop(at:end) else { return nil }
        c.append(.captureStopped,at:end);c.removeObservers();capture=nil
        return c.report(frames:report,stopped:true)
    }
    // Consumer may present a LOCAL save/share flow only on explicit user action.
    // No automatic writes, storage location, logging, image attachment, or
    // network. Encode bounded immutable reports outside the capture lock.
    static func localJSON(_ report:NativeLabDiagnosticReport) throws -> Data {
        guard report.recentMarkers.count<=markerCapacity,report.markerCounts.count==NativeLabMarkerKind.allCases.count,
              Set(report.markerCounts.keys)==Set(NativeLabMarkerKind.allCases.map { $0.rawValue }),
              report.frames.recentFrames.count<=NativeFrameDiagnostics.frameCapacity,
              report.frames.recentResources.count<=NativeFrameDiagnostics.resourceCapacity else { throw ExportFailure.reportExceedsBounds }
        let encoder=JSONEncoder();encoder.outputFormatting=[.sortedKeys]
        let data=try encoder.encode(report)
        guard data.count<=maxExportBytes else { throw ExportFailure.reportExceedsBounds }
        return data
    }
}
