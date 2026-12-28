import Foundation
import MetalKit
import os
import SwiftUI
import UIKit

@main
struct HighwayNativeApp: App {
    var body: some Scene {
        WindowGroup {
            NativeStage()
                .ignoresSafeArea()
                .statusBarHidden(true)
        }
    }
}

private struct NativeStage: UIViewControllerRepresentable {
    @Environment(\.scenePhase) private var scenePhase

    func makeUIViewController(context: Context) -> StageController {
        StageController()
    }

    func updateUIViewController(_ controller: StageController, context: Context) {
        controller.setSceneActive(scenePhase == .active)
    }

    static func dismantleUIViewController(_ controller: StageController, coordinator: ()) {
        controller.close()
    }
}

// Latest-only, bounded handoff. A draw callback never dispatches UI work.
// UIKit reads at 4 Hz in the foreground and reuses the same label.
private final class TelemetrySlot {
    private let lock = NSLock()
    private var value: (seconds: Double, speed: Double)?

    func submit(_ seconds: Double, _ speed: Double) {
        guard seconds.isFinite, (0...86400).contains(seconds),
              speed.isFinite, abs(speed) < 1000 else { return }
        lock.lock()
        value = (seconds, speed)
        lock.unlock()
    }

    func read() -> (seconds: Double, speed: Double)? {
        lock.lock()
        defer { lock.unlock() }
        return value
    }
}

private final class StageController: UIViewController {
    private var gate = PlaybackGate()
    private var drawing = false
    private var renderer: NativeRenderer?
    private var surface: MTKView?
    private let sample = TelemetrySlot()
    private var hudTimer: Timer?
    private let route = UILabel(), vehicle = UILabel(), telemetry = UILabel(), mode = UILabel()
    private let issue = UILabel()
    private var headingWidth: NSLayoutConstraint?
    private var hudLayoutWitness = false
    private let layoutLog = Logger(subsystem: "io.github.triple6xseven.highway.nativeprototype", category: "layout")
    private let playPause = UIButton(type: .system), restart = UIButton(type: .system)
    private var lastDecisecond = -1, lastKmh = -1
    private var preparedTitle = "Recorded run"
    private let panelColor = UIColor(red: 0.075, green: 0.055, blue: 0.14, alpha: 0.87)
    private let ink = UIColor(red: 0.98, green: 0.95, blue: 0.99, alpha: 1)
    private let accent = UIColor(red: 0.51, green: 0.97, blue: 0.92, alpha: 1)

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.06, green: 0.035, blue: 0.12, alpha: 1)
        view.insetsLayoutMarginsFromSafeArea = false
        installChrome()
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(resign), name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(activate), name: UIApplication.didBecomeActiveNotification, object: nil)
        gate.processActive = UIApplication.shared.applicationState == .active
        prepare()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        gate.visible = true
        gate.processActive = UIApplication.shared.applicationState == .active
        updateChromeInsets()
        reconcile()
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        gate.visible = false
        reconcile()
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        updateChromeInsets()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        updateChromeInsets()
        witnessLandscapeHUD()
    }

    // The title plate is not allowed to shrink to the shorter vehicle label
    // when UIKit resolves two competing horizontal content-size priorities.
    // Use measured intrinsic widths, not a hard-coded phone model size.
    private func updateHeadingWidth() {
        headingWidth?.constant = ceil(max(route.intrinsicContentSize.width,
                                         vehicle.intrinsicContentSize.width)) + 22
        view.setNeedsLayout()
    }

    // This receipt uses actual laid-out native controls. It is not a
    // simulator screenshot assumption and is emitted at most once.
    private func witnessLandscapeHUD() {
        guard gate.prepared, !hudLayoutWitness, view.bounds.width > view.bounds.height,
              route.bounds.width + 0.5 >= route.intrinsicContentSize.width,
              vehicle.bounds.width + 0.5 >= vehicle.intrinsicContentSize.width,
              !playPause.isHidden, !restart.isHidden else { return }
        let safe = view.layoutMarginsGuide.layoutFrame.insetBy(dx: -1, dy: -1)
        let controls: [UIView] = [route, vehicle, mode, telemetry, restart, playPause]
        let boxes = controls.map { $0.convert($0.bounds, to: view) }
        guard boxes.allSatisfy({ safe.contains($0) }),
              boxes[4].width >= 43.5, boxes[4].height >= 43.5,
              boxes[5].width >= 43.5, boxes[5].height >= 43.5,
              !boxes[4].intersects(boxes[5]), !boxes[0].intersects(boxes[2]),
              !boxes[3].intersects(boxes[4]) && !boxes[3].intersects(boxes[5]) else { return }
        hudLayoutWitness = true
        layoutLog.notice("NATIVE_HUD_LAYOUT_READY full_route=1 full_vehicle=1 touch_targets=44")
    }

    // The Metal surface fills the window. SwiftUI can present its UIKit child
    // with zero safe insets when ignoring safe areas, so use the attached
    // window too. Insets are not accumulated when layout/orientation changes.
    private func updateChromeInsets() {
        guard isViewLoaded else { return }
        let local = view.safeAreaInsets, window = view.window?.safeAreaInsets ?? .zero
        let next = UIEdgeInsets(top: max(local.top, window.top) + 8,
                                left: max(local.left, window.left) + 12,
                                bottom: max(local.bottom, window.bottom) + 8,
                                right: max(local.right, window.right) + 12)
        if view.layoutMargins != next { view.layoutMargins = next }
    }

    func setSceneActive(_ active: Bool) {
        gate.sceneActive = active
        reconcile()
    }

    @objc private func resign() {
        gate.processActive = false
        reconcile()
    }

    @objc private func activate() {
        gate.processActive = true
        reconcile()
    }

    func close() {
        gate.close()
        reconcile()
        hudTimer?.invalidate()
        hudTimer = nil
        NotificationCenter.default.removeObserver(self)
        renderer?.onTelemetry = nil
        surface?.isPaused = true
        surface?.delegate = nil
        renderer = nil
        surface = nil
    }

    private func reconcile() {
        let next = gate.canDraw
        guard next != drawing else { return }
        drawing = next
        renderer?.setActive(next)
        hudTimer?.invalidate()
        hudTimer = nil
        if next {
            let timer = Timer(timeInterval: 0.25, target: self, selector: #selector(refreshHUD), userInfo: nil, repeats: true)
            timer.tolerance = 0.05
            RunLoop.main.add(timer, forMode: .common)
            hudTimer = timer
        }
        refreshHUD()
    }

    private func prepare() {
        guard !gate.closed, renderer == nil else { return }
        guard let device = MTLCreateSystemDefaultDevice() else {
            showFailure("Metal is unavailable on this device. The native preview cannot render.")
            return
        }
        do {
            let asset = try SliceAsset.load()
            let metal = MTKView(frame: .zero, device: device)
            metal.isPaused = true
            metal.translatesAutoresizingMaskIntoConstraints = false
            metal.isAccessibilityElement = false
            metal.isUserInteractionEnabled = false
            view.insertSubview(metal, at: 0)
            NSLayoutConstraint.activate([
                metal.leadingAnchor.constraint(equalTo: view.leadingAnchor),
                metal.trailingAnchor.constraint(equalTo: view.trailingAnchor),
                metal.topAnchor.constraint(equalTo: view.topAnchor),
                metal.bottomAnchor.constraint(equalTo: view.bottomAnchor)
            ])
            let engine: NativeRenderer
            do {
                engine = try NativeRenderer(view: metal, asset: asset)
            } catch {
                metal.isPaused = true
                metal.delegate = nil
                metal.removeFromSuperview()
                throw error
            }
            surface = metal
            renderer = engine // MTKView's delegate is weak.
            let inbox = sample
            engine.onTelemetry = { seconds, speed in inbox.submit(seconds, speed) }
            route.text = asset.route.name
            vehicle.text = asset.vehicle.name
            updateHeadingWidth()
            preparedTitle = "Offline · recorded playback"
            mode.text = preparedTitle
            issue.isHidden = true
            gate.prepared = true
            engine.reset()
            updateButtons()
            refreshHUD()
            reconcile()
        } catch {
            showFailure("Could not start the bundled native scene. " + error.localizedDescription)
        }
    }

    private func showFailure(_ reason: String) {
        gate.prepared = false
        reconcile()
        mode.text = "Offline · unavailable"
        issue.text = reason
        issue.isHidden = false
        playPause.isHidden = true
        restart.isHidden = false
        configure(restart, title: "Retry", primary: true)
        restart.accessibilityLabel = "Retry native preview"
        telemetry.text = "No active run"
    }

    private func updateButtons() {
        playPause.isHidden = false
        configure(playPause, title: gate.wantsPlayback ? "Pause" : "Play", primary: true)
        playPause.accessibilityLabel = gate.wantsPlayback ? "Pause recorded run" : "Play recorded run"
        configure(restart, title: "Restart", primary: false)
        restart.accessibilityLabel = "Restart recorded run"
        mode.text = gate.wantsPlayback ? preparedTitle : "Offline · playback paused"
    }

    @objc private func togglePlayback() {
        guard gate.prepared, !gate.closed else { return }
        gate.wantsPlayback.toggle()
        updateButtons()
        reconcile()
    }

    @objc private func resetPlayback() {
        guard !gate.closed else { return }
        guard let renderer else { prepare(); return }
        renderer.reset()
        // Restart resets the timeline but preserves the user's pause choice.
        refreshHUD()
    }

    @objc private func refreshHUD() {
        guard let point = sample.read() else { return }
        let ds = Int(point.seconds * 10), kmh = Int((abs(point.speed) * 3.6).rounded())
        guard ds != lastDecisecond || kmh != lastKmh else { return }
        lastDecisecond = ds
        lastKmh = kmh
        telemetry.text = String(format: "%d:%02d.%d   ·   %d km/h", ds / 600, ds / 10 % 60, ds % 10, kmh)
    }

    private func configure(_ button: UIButton, title: String, primary: Bool) {
        var c = UIButton.Configuration.filled()
        c.title = title
        c.baseBackgroundColor = primary ? accent : panelColor
        c.baseForegroundColor = primary ? UIColor(red: 0.07, green: 0.075, blue: 0.13, alpha: 1) : ink
        c.cornerStyle = .medium
        c.contentInsets = NSDirectionalEdgeInsets(top: 6, leading: 14, bottom: 6, trailing: 14)
        button.configuration = c
    }

    private func label(_ item: UILabel, id: String, size: CGFloat, weight: UIFont.Weight, color: UIColor) {
        item.accessibilityIdentifier = id
        item.font = .systemFont(ofSize: size, weight: weight)
        item.textColor = color
        item.lineBreakMode = .byTruncatingTail
        item.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
    }

    private func plate(_ items: [UIView], axis: NSLayoutConstraint.Axis = .vertical) -> UIStackView {
        let stack = UIStackView(arrangedSubviews: items)
        stack.axis = axis
        stack.spacing = 2
        stack.isLayoutMarginsRelativeArrangement = true
        stack.directionalLayoutMargins = NSDirectionalEdgeInsets(top: 6, leading: 11, bottom: 6, trailing: 11)
        stack.backgroundColor = panelColor
        stack.layer.cornerRadius = 9
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        return stack
    }

    private func installChrome() {
        label(route, id: "native.route", size: 16, weight: .semibold, color: ink)
        label(vehicle, id: "native.vehicle", size: 12, weight: .medium, color: accent)
        label(mode, id: "native.mode", size: 12, weight: .medium, color: accent)
        label(telemetry, id: "native.telemetry", size: 14, weight: .medium, color: ink)
        telemetry.font = .monospacedDigitSystemFont(ofSize: 14, weight: .medium)
        mode.text = "Native iOS preview"
        route.text = "Highway Afterglow"
        vehicle.text = "Downhill"
        telemetry.text = "0:00.0   ·   0 km/h"
        let heading = plate([route, vehicle]), badge = plate([mode]), metrics = plate([telemetry])
        route.setContentCompressionResistancePriority(.defaultHigh, for: .horizontal)
        vehicle.setContentCompressionResistancePriority(.defaultHigh, for: .horizontal)
        route.adjustsFontSizeToFitWidth = true
        vehicle.adjustsFontSizeToFitWidth = true
        route.minimumScaleFactor = 0.8
        vehicle.minimumScaleFactor = 0.8
        let minTitle = heading.widthAnchor.constraint(greaterThanOrEqualToConstant: 0)
        minTitle.priority = UILayoutPriority(999)
        minTitle.isActive = true
        headingWidth = minTitle
        updateHeadingWidth()
        let actions = UIStackView(arrangedSubviews: [restart, playPause])
        actions.axis = .horizontal
        actions.spacing = 8
        actions.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(actions)
        let margins = view.layoutMarginsGuide
        NSLayoutConstraint.activate([
            heading.leadingAnchor.constraint(equalTo: margins.leadingAnchor),
            heading.topAnchor.constraint(equalTo: margins.topAnchor),
            heading.trailingAnchor.constraint(lessThanOrEqualTo: badge.leadingAnchor, constant: -8),
            badge.trailingAnchor.constraint(equalTo: margins.trailingAnchor),
            badge.topAnchor.constraint(equalTo: margins.topAnchor),
            metrics.leadingAnchor.constraint(equalTo: margins.leadingAnchor),
            metrics.bottomAnchor.constraint(equalTo: margins.bottomAnchor),
            metrics.trailingAnchor.constraint(lessThanOrEqualTo: actions.leadingAnchor, constant: -8),
            actions.trailingAnchor.constraint(equalTo: margins.trailingAnchor),
            actions.bottomAnchor.constraint(equalTo: margins.bottomAnchor)
        ])
        for button in [restart, playPause] {
            button.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
            button.widthAnchor.constraint(greaterThanOrEqualToConstant: 74).isActive = true
        }
        playPause.accessibilityIdentifier = "native.playPause"
        restart.accessibilityIdentifier = "native.restart"
        playPause.addTarget(self, action: #selector(togglePlayback), for: .touchUpInside)
        restart.addTarget(self, action: #selector(resetPlayback), for: .touchUpInside)
        label(issue, id: "native.error", size: 15, weight: .medium, color: ink)
        issue.numberOfLines = 0
        issue.textAlignment = .center
        issue.isHidden = true
        issue.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(issue)
        NSLayoutConstraint.activate([
            issue.centerYAnchor.constraint(equalTo: margins.centerYAnchor),
            issue.leadingAnchor.constraint(equalTo: margins.leadingAnchor, constant: 12),
            issue.trailingAnchor.constraint(equalTo: margins.trailingAnchor, constant: -12)
        ])
    }
}
