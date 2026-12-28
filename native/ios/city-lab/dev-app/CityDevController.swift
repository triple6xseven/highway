import Foundation

enum CityDevHUDMetrics {
    static let width: CGFloat = 286, height: CGFloat = 44, top: CGFloat = 3
}

#if canImport(UIKit)
import UIKit
import Metal
import QuartzCore

/// One actual CADisplayLink per explicit run; a callback already queued
/// for an old link carries only that old token, never the current token.
@MainActor private final class CityDevPulse: NSObject {
    weak var owner: CityDevController?
    let run: CityStageRun
    init(_ owner: CityDevController, run: CityStageRun) { self.owner = owner; self.run = run }
    @objc func tick(_ link: CADisplayLink) { owner?.advance(link, run: run) }
}

@MainActor final class CityDevController: UIViewController {
    private var adapter: CityPracticeStageAdapter?
    private var link: CADisplayLink?
    private var focused = false, closing = false
    private var retirementID: UUID?, releasePermit: (() -> Void)?
    private var lastPresentedTick: Int?, lastStatusAt = -Double.infinity
    private var issue: CityPracticeStageAdapter.Issue?
    private var evidence = CityDevRuntimeEvidence()
    private let hud = UIStackView(), label = UILabel()
    private let play = UIButton(type: .system), reset = UIButton(type: .system)

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }
    override var prefersStatusBarHidden: Bool { true }
    override var shouldAutorotate: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        hud.axis = .horizontal; hud.alignment = .fill; hud.spacing = 4
        hud.backgroundColor = UIColor.black.withAlphaComponent(0.78)
        hud.layer.cornerRadius = 6
        label.textColor = .white; label.numberOfLines = 2
        label.font = UIFont.monospacedDigitSystemFont(ofSize: 11, weight: .medium)
        label.textAlignment = .center; label.adjustsFontSizeToFitWidth = true
        label.minimumScaleFactor = 0.75
        label.accessibilityIdentifier = "city.dev.status"
        label.isAccessibilityElement = true
        play.setTitle("Resume", for: .normal); reset.setTitle("Restart", for: .normal)
        play.accessibilityIdentifier = "city.dev.run"; reset.accessibilityIdentifier = "city.dev.restart"
        play.addTarget(self, action: #selector(toggleRun), for: .touchUpInside)
        reset.addTarget(self, action: #selector(restart), for: .touchUpInside)
        for button in [play, reset] {
            button.widthAnchor.constraint(equalToConstant: 64).isActive = true
            button.isEnabled = false
        }
        for item in [label, play, reset] { hud.addArrangedSubview(item) }
        view.addSubview(hud)
        hud.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            hud.centerXAnchor.constraint(equalTo: view.safeAreaLayoutGuide.centerXAnchor),
            hud.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: CityDevHUDMetrics.top),
            hud.widthAnchor.constraint(equalToConstant: CityDevHUDMetrics.width), hud.heightAnchor.constraint(equalToConstant: CityDevHUDMetrics.height)
        ])
        guard let device = MTLCreateSystemDefaultDevice() else { label.text = "City Lab\nMetal unavailable"; return }
        do {
            // These are the three real source owners in the target's default
            // metallib, not runtime strings, test shaders or a fallback.
            let library = try device.makeDefaultLibrary(bundle: .main)
            let candidate = try CityPracticeStageAdapter(bundle: .main, liveMaterialQualification: .canonicalFourTileChase,
                device: device, groundLibrary: library, palmLibrary: library, vehicleLibrary: library,
                onEvent: { [weak self] in self?.observe($0) })
            adapter = candidate
            for child in [candidate.surface as UIView, candidate.controls as UIView] {
                view.insertSubview(child, belowSubview: hud)
                child.frame = view.bounds
                child.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            }
            guard candidate.attach(to: view) else { renderedStatus(); return }
            candidate.setFocused(focused)
            renderedStatus()
        } catch { label.text = "City Lab unavailable\nCheck device / sealed assets" }
    }
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        guard !closing, let adapter else { return }
        _ = adapter.certifyLayout(occupiedHUD: [hud], heading: nil)
        if adapter.activeRun == nil { stopClock() }
        renderedStatus()
    }
    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        focus(false)
        super.viewWillTransition(to: size, with: coordinator)
        coordinator.animate(alongsideTransition: nil) { [weak self] _ in
            guard let self else { return }
            self.focus(self.view.window?.windowScene?.activationState == .foregroundActive)
        }
    }
    func focus(_ value: Bool) {
        guard !closing else { return }
        focused = value
        if !value { stopClock() }
        adapter?.setFocused(value)
        if isViewLoaded { view.setNeedsLayout(); renderedStatus() }
    }

    private func stopClock() { link?.invalidate(); link = nil }
    @objc private func toggleRun() {
        guard !closing, let adapter else { return }
        if adapter.activeRun != nil {
            stopClock(); adapter.pause(); renderedStatus(); return
        }
        guard focused, link == nil, let run = adapter.resume() else { renderedStatus(); return }
        issue = nil; lastPresentedTick = nil; lastStatusAt = -.infinity
        evidence.beginRun()
        let next = CADisplayLink(target: CityDevPulse(self, run: run), selector: #selector(CityDevPulse.tick(_:)))
        link = next
        next.add(to: .main, forMode: .common)
        renderedStatus()
    }
    @objc private func restart() {
        guard !closing, link == nil, let adapter, adapter.activeRun == nil else { return }
        issue = nil; lastPresentedTick = nil
        if adapter.restart() { evidence.clearFrames() }
        renderedStatus() // restart always leaves the stage paused
    }
    fileprivate func advance(_ source: CADisplayLink, run: CityStageRun) {
        guard !closing, source === link, let adapter else { return }
        guard adapter.activeRun == run else { stopClock(); renderedStatus(); return }
        adapter.advance(at: source.timestamp, run: run)
        sampleEvidence(adapter.readout)
        if adapter.activeRun != run { stopClock(); renderedStatus(); return }
        if source.timestamp - lastStatusAt >= 0.25 {
            lastStatusAt = source.timestamp
            renderedStatus()
        }
    }
    private func observe(_ event: CityPracticeStageAdapter.Event) {
        // Facts only. Never call back into the adapter within its observer.
        switch event {
        case .issue(let why): issue = why
        case .presented(let frame):
            lastPresentedTick = frame.identity.tick
            evidence.presented(evidenceKey(frame.identity), at: frame.presentedTime)
        case .drained(let receipt):
            Task { @MainActor [weak self] in self?.finishRetirement(receipt) }
        case .layoutCertified(true): if issue == .layoutUnavailable { issue = nil }
        case .submitted(let identity):
            evidence.submitted(evidenceKey(identity))
            if issue == .drawableUnavailable { issue = nil }
        case .completed(let terminal):
            evidence.terminal(evidenceKey(terminal.identity), success: terminal.completed)
        case .layoutCertified(false), .readout: break
        }
    }
    private func evidenceKey(_ identity: CityStageCommandIdentity) -> CityDevFrameKey {
        return .init(command: identity.id, stage: identity.stageID, owner: identity.ownerID,
                     epoch: identity.frameEpoch, tick: identity.tick, view: identity.viewID, material: identity.materialID, presentationRequested: identity.presentationRequested)
    }
    private func sampleEvidence(_ state: CityStageReadout) {
        let p = state.snapshot.pose.body, assist = state.snapshot.controls.assists
        evidence.sample(tick: state.snapshot.ticks, pose: .init(x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth,v:p.v,steer:assist.steer,boost:assist.boost),
                        running: state.phase == .running)
    }
    private func renderedStatus() {
        guard let adapter, !closing else { return }
        let state = adapter.readout
        let running = adapter.activeRun != nil, ready = focused && adapter.layoutCertified
        var canResume = false
        let phase: String
        switch state.phase {
        case .running: phase = "Running"
        case .paused(.materialUnavailable): phase = "Material limit: restart"
        case .paused(let why): canResume = true; phase = "Paused: \(why)"
        case .refused(let why): phase = "Limit: \(why)"
        case .retired: phase = "Retired"
        }
        let title = running ? "Pause" : "Resume"
        if play.title(for: .normal) != title { play.setTitle(title, for: .normal) }
        play.isEnabled = running || (ready && canResume)
        reset.isEnabled = ready && !running
        let detail = lastPresentedTick.map { "shown \($0)" } ?? "not shown"
        let message = "\(issue.map { String(describing:$0) } ?? phase)\ntick \(state.snapshot.ticks) · \(detail)"
        if label.text != message { label.text = message }
        label.accessibilityLabel = "City Lab: \(phase); tick \(state.snapshot.ticks); \(detail)"
        let owner = adapter.preparedDrawableOwner
        let drawable = adapter.surface.metalLayer.drawableSize
        evidence.status(owner:owner, width:owner == nil ? 0 : Int(drawable.width), height:owner == nil ? 0 : Int(drawable.height),
                        phase:running ? "running" : (canResume ? "paused" : "refused"),
                        issue:issue.map { String(describing:$0) })
        sampleEvidence(state)
        // Bounded cold prefix plus latest committed state; 4 Hz ordinary HUD.
        // No logs, screenshot or raw touch stream is sent anywhere.
        if let json = try? JSONEncoder().encode(evidence) { label.accessibilityValue = String(data:json,encoding:.utf8) }
    }

    func retire(release: @escaping () -> Void) {
        guard !closing else { return }
        closing = true; stopClock(); play.isEnabled = false; reset.isEnabled = false
        guard let adapter else { release(); return }
        releasePermit = release
        retirementID = adapter.beginRetire()
        // A nil/mismatched retirement ID deliberately blocks a replacement.
    }
    private func finishRetirement(_ receipt: CityStageDrainReceipt) {
        guard closing, retirementID == receipt.id, adapter?.resourcesDrained == true else { return }
        adapter = nil; retirementID = nil
        let done = releasePermit
        releasePermit = nil
        done?()
    }
}
#endif
