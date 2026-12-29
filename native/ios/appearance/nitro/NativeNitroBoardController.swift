#if canImport(UIKit)
import UIKit

/// Native editor for one vehicle. Inject a scoped, sound-settings-aware garage
/// audition only if available. Play must run a short burst; Stop must synchronously
/// retire this panel's own audition, never another car's. No implicit boost.
@MainActor final class NativeNitroBoardController: UIViewController {
    struct Audition {
        let play: @MainActor (Int, NativeNitroLook) throws -> Void
        let stop: @MainActor () -> Void
    }
    private let session: NativeNitroGarage
    private let audition: Audition?
    private let isCurrent: @MainActor () -> Bool
    private let onClose: @MainActor (Bool) -> Void
    private let status = UILabel(), field = UITextField()
    private let body = UIStackView(), colorGrid = UIStackView(), effectGrid = UIStackView()
    private var chips: [UIButton] = [], effects: [UIButton] = []
    private var dirtyInput = false, finish = false
    private var scaleWidth = false

    init(session: NativeNitroGarage, audition: Audition? = nil,
         isCurrent: @escaping @MainActor () -> Bool, onClose: @escaping @MainActor (Bool) -> Void) {
        self.session = session; self.audition = audition; self.isCurrent = isCurrent; self.onClose = onClose
        super.init(nibName: nil, bundle: nil)
    }
    required init?(coder: NSCoder) { return nil }

    private func button(_ title: String, _ action: @escaping () -> Void) -> UIButton {
        let b = UIButton(type: .system)
        b.setTitle(title, for: .normal)
        b.addAction(UIAction { _ in action() }, for: .touchUpInside)
        b.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        b.titleLabel?.adjustsFontSizeToFitWidth = true
        return b
    }
    private func row(_ controls: [UIView]) -> UIStackView {
        let r = UIStackView(arrangedSubviews: controls)
        r.axis = .horizontal; r.distribution = .fillEqually; r.spacing = 4
        return r
    }
    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Nitro look"; view.backgroundColor = .systemBackground
        status.numberOfLines = 0; status.accessibilityTraits = .staticText
        field.borderStyle = .roundedRect; field.autocapitalizationType = .allCharacters
        field.autocorrectionType = .no; field.spellCheckingType = .no; field.keyboardType = .asciiCapable
        field.accessibilityLabel = "Custom nitro color, six hexadecimal digits"
        field.placeholder = "#72FFEC"
        field.addAction(UIAction { [weak self] _ in
            self?.audition?.stop(); self?.dirtyInput = true
        }, for: .editingChanged)
        field.addAction(UIAction { [weak self] _ in self?.audition?.stop() }, for: .editingDidBegin)
        field.addAction(UIAction { [weak self] _ in _ = self?.acceptTypedColor() }, for: .editingDidEndOnExit)

        chips = NativeNitroLook.palette.map { chip in
            let b = button(chip.label) { [weak self] in self?.edit { try .init(color: chip.color, effect: $0.effect) } }
            b.accessibilityLabel = chip.label + " nitro color"
            if let c = chip.color {
                let rgb = UIColor(red: CGFloat((c >> 16) & 255) / 255, green: CGFloat((c >> 8) & 255) / 255,
                                  blue: CGFloat(c & 255) / 255, alpha: 1)
                b.layer.cornerRadius = 7; b.layer.borderWidth = 2; b.layer.borderColor = rgb.cgColor
            }
            return b
        }
        effects = NativeNitroEffect.allCases.map { effect in
            button(effect.label) { [weak self] in self?.edit { try .init(color: $0.color, effect: effect) } }
        }
        for g in [colorGrid, effectGrid] { g.axis = .vertical; g.spacing = 4 }
        body.axis = .vertical; body.spacing = 8; body.layoutMargins = UIEdgeInsets(top: 8, left: 12, bottom: 8, right: 12)
        body.isLayoutMarginsRelativeArrangement = true
        let scroll = UIScrollView(); scroll.keyboardDismissMode = .onDrag
        view.addSubview(scroll); scroll.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(body); body.translatesAutoresizingMaskIntoConstraints = false
        let safe = view.safeAreaLayoutGuide, cg = scroll.contentLayoutGuide
        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: safe.topAnchor), scroll.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            scroll.leadingAnchor.constraint(equalTo: safe.leadingAnchor), scroll.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            body.topAnchor.constraint(equalTo: cg.topAnchor), body.bottomAnchor.constraint(equalTo: cg.bottomAnchor),
            body.leadingAnchor.constraint(equalTo: cg.leadingAnchor), body.trailingAnchor.constraint(equalTo: cg.trailingAnchor),
            body.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor)])
        for (name, grid) in [("Nitro effect", effectGrid), ("Nitro color", colorGrid)] {
            let label = UILabel(); label.text = name; label.font = .preferredFont(forTextStyle: .headline)
            body.addArrangedSubview(label); body.addArrangedSubview(grid)
        }
        let custom = button("Set color") { [weak self] in _ = self?.acceptTypedColor() }
        body.addArrangedSubview(row([field, custom]))
        let reset = button("Reset nitro") { [weak self] in self?.edit { _ in .stock } }
        let play = button("Preview nitro") { [weak self] in
            guard let self, self.isCurrent(), self.acceptTypedColor(), let v = self.session.view, let a = self.audition else { return }
            do { a.stop(); try a.play(v.vehicleID, v.draft) } catch { self.showFailure() }
        }
        play.isEnabled = audition != nil
        body.addArrangedSubview(row([reset, play]))
        body.addArrangedSubview(status)
        let cancel = button("Cancel") { [weak self] in self?.close(save: false) }
        let apply = button("Save look") { [weak self] in self?.close(save: true) }
        body.addArrangedSubview(row([cancel, apply]))
        rebuildGrids(wide: view.bounds.width >= 520); refresh()
    }
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        let wide = view.safeAreaLayoutGuide.layoutFrame.width >= 520
        if scaleWidth != wide { rebuildGrids(wide: wide) }
    }
    private func rebuildGrids(wide: Bool) {
        scaleWidth = wide
        for (grid, controls, n) in [(colorGrid, chips, wide ? 8 : 4), (effectGrid, effects, wide ? 5 : 3)] {
            for old in grid.arrangedSubviews { old.removeFromSuperview() }
            for start in stride(from: 0, to: controls.count, by: n) {
                var chunk: [UIView] = Array(controls[start..<min(start + n, controls.count)])
                while chunk.count < n { chunk.append(UIView()) }
                grid.addArrangedSubview(row(chunk))
            }
        }
    }
    private func refresh() {
        guard let v = session.view else { return }
        status.text = v.draft.summary + (v.dirty ? " (unsaved)" : "")
        for (i,b) in chips.enumerated() { highlight(b, NativeNitroLook.palette[i].color == v.draft.color) }
        for (i,b) in effects.enumerated() { highlight(b, NativeNitroEffect.allCases[i] == v.draft.effect) }
        dirtyInput = false
        field.text = v.draft.color.map { String(format: "#%06X", $0) } ?? ""
    }
    private func highlight(_ b: UIButton, _ value: Bool) {
        b.backgroundColor = value ? .tertiarySystemFill : .clear
        if value { b.accessibilityTraits.insert(.selected) } else { b.accessibilityTraits.remove(.selected) }
    }
    private func showFailure() { status.text = "Could not apply. Check the color or reopen this vehicle." }
    private func edit(_ next: (NativeNitroLook) throws -> NativeNitroLook) {
        guard !finish, isCurrent(), let v = session.view else { return }
        audition?.stop()
        do { try session.preview(next(v.draft), using: v); refresh() } catch { showFailure() }
    }
    private func acceptTypedColor() -> Bool {
        guard isCurrent(), !finish else { return false }
        guard dirtyInput else { return true }
        guard !finish, let v = session.view else { return false }
        do {
            let rgb = try NativeNitroLook.parseHex(field.text ?? "")
            try session.preview(.init(color: rgb, effect: v.draft.effect), using: v)
            refresh(); field.resignFirstResponder(); return true
        } catch { status.text = "Enter # followed by six hexadecimal digits."; return false }
    }
    private func close(save: Bool) {
        guard !finish else { return }
        audition?.stop()
        if save && (!isCurrent() || !acceptTypedColor()) { return }
        guard let v = session.view else { return }
        do {
            if save { _ = try session.confirm(using: v) } else { _ = try session.cancel(using: v) }
            finish = true; onClose(save)
        } catch { showFailure() }
    }
    func cancelAndClose() { close(save: false) }
    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated); audition?.stop()
    }
    /// Host must call before replacing the selected car, scene, or ownership.
    func retire() { finish = true; audition?.stop(); session.abandon() }
}
#endif
