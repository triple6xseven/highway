// Appended to the generated SceneDelegate.swift alongside the Foundation-only
// store and the existing simulator controller. This is Release code: the
// original Capacitor origin, storage, policy and WebKit recovery remain intact.
import WebKit

// Forward every navigation callback implemented by the pinned Capacitor
// delegate, including policy and authentication exactly once. The packaging
// step locks those original source files, so an upstream delegate change
// cannot silently introduce an unforwarded optional callback. WKUIDelegate,
// bridge message handling and scroll delegation are never replaced.
@MainActor private final class HighwayDiagnosticNavigationProxy: NSObject, WKNavigationDelegate {
    private let downstream: WebViewDelegationHandler
    private let observe: @MainActor (HighwayDiagnosticEventKind, HighwayWrapperOrigin, Error?) -> Void

    init(downstream: WebViewDelegationHandler, observe: @escaping @MainActor (HighwayDiagnosticEventKind, HighwayWrapperOrigin, Error?) -> Void) {
        self.downstream = downstream
        self.observe = observe
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if navigationAction.targetFrame == nil || navigationAction.targetFrame?.isMainFrame == true { observe(.navigationPolicy, HighwayWrapperOrigin.classify(navigationAction.request.url), nil) }
        downstream.webView(webView, decidePolicyFor: navigationAction, decisionHandler: decisionHandler)
    }

    func webView(_ webView: WKWebView, didReceive challenge: URLAuthenticationChallenge,
                 completionHandler: @escaping @MainActor (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        downstream.webView(webView, didReceive: challenge, completionHandler: completionHandler)
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        observe(.navigationStart, HighwayWrapperOrigin.classify(webView.url), nil)
        downstream.webView(webView, didStartProvisionalNavigation: navigation)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        observe(.navigationFinish, HighwayWrapperOrigin.classify(webView.url), nil)
        downstream.webView(webView, didFinish: navigation)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        observe(.navigationFailed, HighwayWrapperOrigin.classify(webView.url), error)
        downstream.webView(webView, didFail: navigation, withError: error)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        observe(.provisionalFailed, HighwayWrapperOrigin.classify(webView.url), error)
        downstream.webView(webView, didFailProvisionalNavigation: navigation, withError: error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        observe(.webProcessTerminated, HighwayWrapperOrigin.classify(webView.url), nil)
        downstream.webViewWebContentProcessDidTerminate(webView)
    }
}

class HighwayDiagnosticController: CAPBridgeViewController, UIGestureRecognizerDelegate {
    private let began = ProcessInfo.processInfo.systemUptime
    private var journal: HighwayDiagnosticJournal?
    private var navigationProxy: HighwayDiagnosticNavigationProxy?
    private var observing: [NSObjectProtocol] = []
    private weak var boundScene: UIWindowScene?
    private var timer: Timer?
    private var active = false
    private var lastTick = 0.0
    private var activeSince = 0.0
    private var nextSample = 0.0
    private var lastWebStatus: HighwayDiagnosticWebStatus?
    private var generation: UInt64 = 0
    private var requestSerial: UInt64 = 0
    private var pendingRequest: Request?
    private var evaluationLane = HighwayDiagnosticEvaluationLane()
    private var navigationWitness = HighwayWrapperNavigationWitness()
    private var controllerDidLoad = false
    var currentWrapperOrigin: HighwayWrapperOrigin { HighwayWrapperOrigin.classify(webView?.url) }
    var navigationAdmission: HighwayWrapperNavigationWitness.Admission { navigationWitness.admission(for: currentWrapperOrigin) }
    var navigationReceipt: [String: Any] {
        var receipt = navigationWitness.receipt(origin: currentWrapperOrigin, loading: webView?.isLoading ?? false)
        receipt["controllerDidLoad"] = controllerDidLoad
        receipt["bridgeReady"] = bridge != nil
        receipt["webViewPresent"] = webView != nil
        receipt["observerInstalled"] = navigationProxy != nil && (webView?.navigationDelegate as? HighwayDiagnosticNavigationProxy) === navigationProxy
        return receipt
    }

    // DEBUG smoke owns the startup probe cadence. Production samples are
    // explicitly requested after a real ready smoke read; Release uses the
    // ordinary single timer. Both execute the same sampleScript and store.
    var automaticWebDiagnosticSamples: Bool { true }
    private var lastSave = -Double.infinity
    private var writing = false
    private var pendingWrite: HighwayDiagnosticJournal?
    private var exportOpen = false

    private struct Request {
        let serial: UInt64
        let generation: UInt64
        let began: Double
        var waitingReported = false
    }

    private static let storeDirectory = "HighwayWrapperDiagnostics"
    private static let storeName = "current.json"
    private static var storeURL: URL? {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first?
            .appendingPathComponent(storeDirectory, isDirectory: true).appendingPathComponent(storeName)
    }

    // Replaced by the exact adjacent WrapperDiagnosticSample.js at packaging
    // time. No game asset modification, extra bridge plugin, or URL fetch.
    private static let sampleScript = #"""
    /* HIGHWAY_DIAGNOSTIC_SAMPLE */
    """#

    private var now: Double { ProcessInfo.processInfo.systemUptime }
    private func milliseconds(_ seconds: Double) -> Int {
        Int(min(2_147_483_647, max(0, seconds * 1000)).rounded())
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        guard let webView = webView,
              let game = Bundle.main.object(forInfoDictionaryKey: "HighwayGameRevision") as? String,
              let wrapper = Bundle.main.object(forInfoDictionaryKey: "HighwayWrapperRevision") as? String else { return }
        let revision = HighwayDiagnosticRevision(game: game, wrapper: wrapper)
        guard revision.valid else { return }
        let previous = Self.storeURL.flatMap { url -> Data? in
            guard let file = try? FileHandle(forReadingFrom: url) else { return nil }
            defer { try? file.close() }
            return try? file.read(upToCount: HighwayDiagnosticJournal.byteLimit + 1)
        }
        journal = HighwayDiagnosticJournal(revision: revision, previous: previous)
        record(.launch, persist: true)
        record(.thermal, value: thermalValue, persist: true)

        if let downstream = webView.navigationDelegate as? WebViewDelegationHandler {
            let proxy = HighwayDiagnosticNavigationProxy(downstream: downstream) { [weak self] event, origin, error in
                self?.navigation(event, origin: origin, error: error)
            }
            navigationProxy = proxy
            webView.navigationDelegate = proxy
        }
        let center = NotificationCenter.default
        for name in [UIScene.didActivateNotification, UIScene.willDeactivateNotification,
                     UIScene.willEnterForegroundNotification, UIScene.didEnterBackgroundNotification] {
            observing.append(center.addObserver(forName: name, object: nil, queue: .main) { [weak self] note in
                Task { @MainActor in self?.sceneChanged(note) }
            })
        }
        observing.append(center.addObserver(forName: UIApplication.didReceiveMemoryWarningNotification, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor in self?.record(.memoryWarning, persist: true) }
        })
        observing.append(center.addObserver(forName: ProcessInfo.thermalStateDidChangeNotification, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor in
                guard let self = self else { return }
                self.record(.thermal, value: self.thermalValue, persist: true)
            }
        })
        let gesture = UILongPressGestureRecognizer(target: self, action: #selector(exportDiagnostics(_:)))
        gesture.numberOfTouchesRequired = 4
        gesture.minimumPressDuration = 1.2
        gesture.allowableMovement = 16
        gesture.cancelsTouchesInView = false
        gesture.delaysTouchesBegan = false
        gesture.delaysTouchesEnded = false
        gesture.delegate = self
        view.addGestureRecognizer(gesture)
    }

    override func viewDidLoad() {
        // Observe entry to Capacitor's existing loader. Never substitute the
        // URL, call load again, or alter the original navigation policy.
        controllerDidLoad = true
        super.viewDidLoad()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        boundScene = view.window?.windowScene
        if boundScene?.activationState == .foregroundActive { enterActive() }
    }

    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        leaveActive()
    }

    deinit {
        timer?.invalidate()
        for observer in observing { NotificationCenter.default.removeObserver(observer) }
    }

    private var thermalValue: Int {
        switch ProcessInfo.processInfo.thermalState {
        case .nominal: return 0
        case .fair: return 1
        case .serious: return 2
        case .critical: return 3
        @unknown default: return 4
        }
    }

    private func sceneChanged(_ note: Notification) {
        guard let scene = note.object as? UIWindowScene, scene === (viewIfLoaded?.window?.windowScene ?? boundScene) else { return }
        boundScene = scene
        switch note.name {
        case UIScene.didActivateNotification:
            if scene.activationState == .foregroundActive { enterActive() }
        case UIScene.willDeactivateNotification: leaveActive()
        case UIScene.willEnterForegroundNotification: record(.foreground, persist: true)
        case UIScene.didEnterBackgroundNotification:
            leaveActive()
            record(.background, persist: true)
        default: break
        }
    }

    private func enterActive() {
        guard journal != nil, !active else { return }
        active = true
        generation &+= 1
        lastTick = now
        activeSince = lastTick
        nextSample = lastTick
        lastWebStatus = nil
        record(.active, persist: true)
        let t = Timer(timeInterval: 2, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.tick() }
        }
        t.tolerance = 0.25
        timer = t
        RunLoop.main.add(t, forMode: .common)
        tick()
    }

    private func leaveActive() {
        guard active else { return }
        active = false
        generation &+= 1
        timer?.invalidate()
        timer = nil
        record(.inactive, persist: true)
    }

    private func navigation(_ event: HighwayDiagnosticEventKind, origin: HighwayWrapperOrigin, error: Error?) {
        let classification = error.map { classify($0) }
        navigationWitness.observe(event, origin: origin, error: classification)
        switch event {
        case .navigationStart:
            // Reject stale callbacks from previous document generations. Keep
            // at most one outstanding IPC request even across a navigation.
            generation &+= 1
            nextSample = now
            activeSince = now
            lastWebStatus = nil
        case .webProcessTerminated:
            // The terminated process cannot service its request; an eventual
            // old callback is rejected by its unique serial.
            generation &+= 1
            pendingRequest = nil
            evaluationLane.terminatedProcess()
            nextSample = now
            activeSince = now
            lastWebStatus = nil
        default: break
        }
        if let description = classification {
            record(event, value: description.1, error: description.0, persist: true)
        } else { record(event, persist: event != .navigationPolicy) }
    }

    private func classify(_ error: Error) -> (HighwayDiagnosticErrorCategory, Int?) {
        let e = error as NSError
        guard (-10_000...10_000).contains(e.code) else { return (.other, nil) }
        if e.domain == NSURLErrorDomain { return (e.code == NSURLErrorCancelled ? .cancelled : .network, e.code) }
        if e.domain == WKError.errorDomain { return (.webKit, e.code) }
        return (.other, nil)
    }

    private func tick() {
        guard active, !exportOpen, webView != nil else { return }
        // An app deactivation can arrive while a queued timer callback runs.
        guard view.window?.windowScene?.activationState == .foregroundActive else { leaveActive(); return }
        let t = now
        let timerGap = t - lastTick
        lastTick = t
        if timerGap > 3.0 { record(.nativeTimerGap, value: milliseconds(timerGap), persist: true) }
        if var pending = pendingRequest {
            let admittedAt = max(pending.began, activeSince)
            if !pending.waitingReported && t - admittedAt >= 3 {
                pending.waitingReported = true
                pendingRequest = pending
                record(.webEvalWaiting, value: milliseconds(t - admittedAt), persist: true)
            }
            return
        }
        if automaticWebDiagnosticSamples { requestWebDiagnosticSample() }
    }

    // Shared by real Release sampling and the original DEBUG smoke witness.
    // Do not queue a second evaluation while the process is still evaluating
    // the first. Navigations invalidate results; process termination retires
    // the whole lane, and a late old completion cannot release its successor.
    @discardableResult
    func evaluateWrapperProbe(_ script: String, owner: HighwayDiagnosticEvaluationLane.Owner,
                              completion: @escaping (Any?, Error?, Bool) -> Void) -> Bool {
        guard let webView = webView, let token = evaluationLane.admit(owner) else { return false }
        let admittedGeneration = generation
        webView.evaluateJavaScript(script) { [weak self] value, error in
            guard let self = self, self.evaluationLane.finish(token) else { return }
            completion(value, error, admittedGeneration == self.generation)
        }
        return true
    }

    func requestWebDiagnosticSample() {
        guard active, !exportOpen, pendingRequest == nil, evaluationLane.current == nil,
              view.window?.windowScene?.activationState == .foregroundActive,
              let webView = webView else { return }
        let t = now
        guard t >= nextSample, let url = webView.url, url.scheme == "capacitor", url.host == "localhost",
              url.port == nil || url.port == 0, url.user == nil, url.password == nil else { return }
        requestSerial &+= 1
        let request = Request(serial: requestSerial, generation: generation, began: t)
        pendingRequest = request
        nextSample = t + 1.75 // 2-second timer, allowing bounded timer coalescing
        let admitted = evaluateWrapperProbe(Self.sampleScript, owner: .production) { [weak self] value, error, current in
            guard let self = self, request.serial == self.pendingRequest?.serial else { return }
            self.pendingRequest = nil
            guard current, self.active, request.generation == self.generation, !self.exportOpen,
                  self.view.window?.windowScene?.activationState == .foregroundActive else { return }
            let duration = self.now - request.began
            if duration >= 0.5 {
                self.record(.webEvalSlow, value: self.milliseconds(duration), persist: true)
                self.nextSample = self.now + 8 // back off if probing impacts responsiveness
            }
            if let error = error {
                let c = self.classify(error)
                self.record(.webEvalFailed, value: c.1, error: c.0, persist: true)
            } else if let sample = HighwayDiagnosticWebSample(value) {
                // Release has only this one periodic probe. Avoid repeatedly
                // waking the JavaScript process while it assembles the world.
                if sample.status == .starting || (sample.reportCost ?? 0) >= 800 { self.nextSample = self.now + 8 }
                let changed = self.lastWebStatus != sample.status
                self.lastWebStatus = sample.status
                self.record(.webSample, web: sample, persist: changed || (sample.frameMax ?? 0) >= 10_000 || sample.lost == true)
            } else {
                self.record(.webEvalFailed, error: .other, persist: true)
            }
        }
        if !admitted { pendingRequest = nil }
    }

    private func record(_ kind: HighwayDiagnosticEventKind, value: Int? = nil,
                        error: HighwayDiagnosticErrorCategory? = nil, web: HighwayDiagnosticWebSample? = nil,
                        persist: Bool = false) {
        guard journal != nil else { return }
        journal?.current.append(.init(ms: milliseconds(now - began), kind: kind, value: value, error: error, web: web))
        if persist || now - lastSave >= 10 { save() }
    }

    private func save() {
        guard let snapshot = journal, Self.storeURL != nil else { return }
        lastSave = now
        // Coalesce writes: one background writer and at most one newest
        // pending snapshot, no synchronous disk writes on frame callbacks.
        pendingWrite = snapshot
        drainWrites()
    }

    private func drainWrites() {
        guard !writing, let snapshot = pendingWrite, let url = Self.storeURL else { return }
        pendingWrite = nil
        writing = true
        DispatchQueue.global(qos: .utility).async { [weak self] in
            if let bytes = snapshot.encoded() {
                do {
                    var folder = url.deletingLastPathComponent()
                    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                    var values = URLResourceValues()
                    values.isExcludedFromBackup = true
                    try folder.setResourceValues(values)
                    try bytes.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                } catch { /* local-only diagnostics must never prevent gameplay */ }
            }
            DispatchQueue.main.async {
                guard let self = self else { return }
                self.writing = false
                self.drainWrites()
            }
        }
    }

    func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
                           shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer) -> Bool { true }

    // Explicit native four-finger long press. Works without a responsive JS
    // process. No network upload, file chooser, clipboard or share until the
    // player chooses this gesture and a destination in the system share UI.
    @objc private func exportDiagnostics(_ sender: UILongPressGestureRecognizer) {
        guard sender.state == .began, !exportOpen, presentedViewController == nil,
              view.window?.windowScene?.activationState == .foregroundActive else { return }
        record(.exportOpened, persist: true)
        guard let bytes = journal?.encoded() else { return }
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("Highway-iOS-Diagnostics.json")
        do { try bytes.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) }
        catch { return }
        exportOpen = true
        generation &+= 1
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        sheet.completionWithItemsHandler = { [weak self] _, _, _, _ in
            Task { @MainActor in
                try? FileManager.default.removeItem(at: url)
                guard let self = self else { return }
                self.exportOpen = false
                self.lastTick = self.now
                self.activeSince = self.now
                self.nextSample = self.now
                if self.view.window?.windowScene?.activationState == .foregroundActive { self.enterActive() }
            }
        }
        present(sheet, animated: true)
    }
}
