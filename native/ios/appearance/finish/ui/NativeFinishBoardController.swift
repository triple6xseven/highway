import UIKit

/// A UIKit child of the *existing* Native Lab garage. No mesh, material
/// owner, camera, update loop, save file or alternate product is owned here.
/// Text and RGB sliders stage a local form; explicit Preview is one actual
/// appearance transaction, not 60 renderer requests per second.
@MainActor
final class NativeFinishBoardController: UIViewController, UITextFieldDelegate {
    enum Failure: Error { case unsupportedVehicle, alreadyOpen }
    enum Outcome { case applied, cancelled }
    private enum Command {
        case paint(Int), rim(Int), custom, reset, apply, cancel
    }

    private let session: NativeFinishEditSession
    private let didFinish: (Outcome) -> Void
    private let didRefuse: (Error) -> Void
    private var ticket: NativeFinishEditSession.View?
    private var editor: FinishHexEditor
    private var sliderContacts: [ObjectIdentifier: NativeFinishEditSession.View] = [:]
    private var buttonContacts: [ObjectIdentifier: NativeFinishEditSession.View] = [:]
    private var commands: [ObjectIdentifier: Command] = [:]
    private var buttons: [UIButton] = []
    private var sliders: [UISlider] = []
    private var readouts: [UILabel] = []
    private var fieldTicket: NativeFinishEditSession.View?
    private var pendingDisplay: NativeFinishEditSession.View?
    private var dispatching = false
    private var status = UILabel()
    private var hex = UITextField()
    private var sample = UIView()
    private var sampleLabel = UILabel()
    private var formStatus = UILabel()
    private weak var customButton: UIButton?
    private weak var applyButton: UIButton?

    // Explicitly ZXC only until another vehicle has a qualified renderer and
    // the real Native Lab owner exposes it. The pure finish data covers all IDs.
    @discardableResult
    static func open(in parent: UIViewController, vehicleID: Int, session: NativeFinishEditSession,
                     didFinish: @escaping (Outcome) -> Void = { _ in },
                     didRefuse: @escaping (Error) -> Void = { _ in }) throws -> NativeFinishBoardController {
        guard vehicleID == 31 else { throw Failure.unsupportedVehicle }
        guard !parent.children.contains(where: {
            $0 is NativeFinishBoardController || $0 is NativeGarageBodyBoardController
        }) else { throw Failure.alreadyOpen }
        let ticket = try session.open(vehicleID: vehicleID)
        let board = NativeFinishBoardController(session: session, ticket: ticket, didFinish: didFinish, didRefuse: didRefuse)
        parent.addChild(board)
        let panel = board.view!
        parent.view.addSubview(panel)
        let safe = parent.view.safeAreaLayoutGuide
        panel.translatesAutoresizingMaskIntoConstraints = false
        let ratio = panel.widthAnchor.constraint(equalTo: safe.widthAnchor, multiplier: 0.55)
        ratio.priority = .defaultHigh
        let minimum = panel.widthAnchor.constraint(greaterThanOrEqualToConstant: 300)
        minimum.priority = UILayoutPriority(751)
        NSLayoutConstraint.activate([ratio, minimum, panel.widthAnchor.constraint(lessThanOrEqualTo: safe.widthAnchor),
            panel.widthAnchor.constraint(lessThanOrEqualToConstant: 600),
            panel.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            panel.topAnchor.constraint(equalTo: safe.topAnchor), panel.bottomAnchor.constraint(equalTo: safe.bottomAnchor)])
        board.didMove(toParent: parent)
        return board
    }

    private init(session: NativeFinishEditSession, ticket: NativeFinishEditSession.View,
                 didFinish: @escaping (Outcome) -> Void, didRefuse: @escaping (Error) -> Void) {
        self.session = session; self.ticket = ticket
        self.editor = .init(finish: ticket.draft)
        self.didFinish = didFinish; self.didRefuse = didRefuse
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("Use open(in:vehicleID:session:)") }

    override func loadView() {
        sliderContacts.removeAll(); buttonContacts.removeAll()
        commands.removeAll(); buttons.removeAll(); sliders.removeAll(); readouts.removeAll()
        fieldTicket = nil; pendingDisplay = nil
        // Retire old view controls and targets on any explicit recreation.
        hex.resignFirstResponder()
        status = UILabel(); hex = UITextField(); sample = UIView()
        sampleLabel = UILabel(); formStatus = UILabel()
        let panel = UIView()
        panel.backgroundColor = UIColor(red: 0.06, green: 0.065, blue: 0.10, alpha: 1)
        panel.layer.cornerRadius = 12; panel.clipsToBounds = true
        panel.accessibilityIdentifier = "garage.finish.board"
        view = panel
        let title = heading("ZXC mobile  /  Finish")
        status.font = .preferredFont(forTextStyle: .footnote)
        status.adjustsFontForContentSizeCategory = true
        status.textColor = .lightGray; status.numberOfLines = 0
        status.accessibilityIdentifier = "garage.finish.status"
        let content = stack(.vertical, gap: 6, items: [])
        let list = UIScrollView()
        list.showsHorizontalScrollIndicator = false
        list.isDirectionalLockEnabled = true
        list.keyboardDismissMode = .interactive
        list.accessibilityIdentifier = "garage.finish.rows"
        content.translatesAutoresizingMaskIntoConstraints = false
        list.addSubview(content)
        let c = list.contentLayoutGuide, f = list.frameLayoutGuide
        NSLayoutConstraint.activate([content.leadingAnchor.constraint(equalTo: c.leadingAnchor),
            content.trailingAnchor.constraint(equalTo: c.trailingAnchor), content.topAnchor.constraint(equalTo: c.topAnchor),
            content.bottomAnchor.constraint(equalTo: c.bottomAnchor), content.widthAnchor.constraint(equalTo: f.widthAnchor)])
        content.addArrangedSubview(heading("Paint"))
        let paint = NativeVehicleFinish.paints.enumerated().map { index, sw in
            button(sw.name, .paint(index), id: "garage.finish.paint.\(index)", voice: sw.name + " paint", color: sw.rgb)
        }
        // Two accessible rows instead of hiding most palette values behind
        // another horizontal menu. Preserve original display/ID order.
        content.addArrangedSubview(equalRow(Array(paint.prefix(4))))
        content.addArrangedSubview(equalRow(Array(paint.dropFirst(4))))
        content.addArrangedSubview(heading("Rims"))
        let rims = NativeVehicleFinish.rims.enumerated().map { index, sw in
            button(sw.name, .rim(index), id: "garage.finish.rim.\(index)", voice: sw.name + " rims", color: sw.rgb)
        }
        content.addArrangedSubview(equalRow(rims))
        content.addArrangedSubview(heading("Custom paint"))
        sample.layer.cornerRadius = 8
        sample.isAccessibilityElement = false
        NSLayoutConstraint.activate([sample.widthAnchor.constraint(equalToConstant: 44), sample.heightAnchor.constraint(equalToConstant: 44)])
        sampleLabel.font = .preferredFont(forTextStyle: .caption1)
        sampleLabel.adjustsFontForContentSizeCategory = true
        sampleLabel.textColor = .white; sampleLabel.numberOfLines = 0
        sampleLabel.accessibilityIdentifier = "garage.finish.paint.sample"
        content.addArrangedSubview(stack(.horizontal, gap: 8, items: [sample, sampleLabel]))
        hex.placeholder = "#RRGGBB"
        hex.textColor = .white; hex.backgroundColor = UIColor(white: 0.2, alpha: 1)
        hex.tintColor = .systemTeal; hex.borderStyle = .roundedRect
        hex.font = .monospacedSystemFont(ofSize: 17, weight: .regular)
        hex.autocapitalizationType = .allCharacters; hex.autocorrectionType = .no
        hex.spellCheckingType = .no; hex.keyboardType = .asciiCapable; hex.returnKeyType = .done
        hex.clearButtonMode = .whileEditing; hex.delegate = self
        hex.accessibilityLabel = "Paint hex code"; hex.accessibilityIdentifier = "garage.finish.custom.hex"
        hex.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        hex.widthAnchor.constraint(greaterThanOrEqualToConstant: 110).isActive = true
        hex.addTarget(self, action: #selector(textChanged), for: .editingChanged)
        let custom = button("Preview custom", .custom, id: "garage.finish.custom.preview",
                            voice: "Preview custom paint on the car")
        customButton = custom
        content.addArrangedSubview(stack(.horizontal, gap: 6, items: [hex, custom]))
        for (index, channel) in ["Red", "Green", "Blue"].enumerated() {
            let slider = UISlider()
            slider.minimumValue = 0; slider.maximumValue = 255
            slider.tag = index; slider.accessibilityLabel = channel
            slider.accessibilityIdentifier = "garage.finish.custom.\(channel.lowercased())"
            slider.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
            slider.minimumTrackTintColor = [.systemRed, .systemGreen, .systemBlue][index]
            slider.addTarget(self, action: #selector(sliderDown(_:)), for: .touchDown)
            slider.addTarget(self, action: #selector(sliderDone(_:)), for: [.touchCancel,.touchUpInside,.touchUpOutside])
            slider.addTarget(self, action: #selector(sliderChanged(_:forEvent:)), for: .valueChanged)
            let l = label(channel, .caption1)
            l.widthAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
            let value = label("0", .caption1); value.textAlignment = .right
            value.widthAnchor.constraint(greaterThanOrEqualToConstant: 32).isActive = true
            sliders.append(slider); readouts.append(value)
            content.addArrangedSubview(stack(.horizontal, gap: 6, items: [l, slider, value]))
        }
        formStatus.font = .preferredFont(forTextStyle: .caption1); formStatus.numberOfLines = 0
        formStatus.adjustsFontForContentSizeCategory = true
        formStatus.textColor = .lightGray; formStatus.accessibilityIdentifier = "garage.finish.custom.status"
        content.addArrangedSubview(formStatus)
        content.addArrangedSubview(button("Reset paint", .reset, id: "garage.finish.reset",
                                          voice: "Restore factory paint and rims"))
        content.addArrangedSubview(label("Stripe and vinyl are not available in this preview.", .caption1))
        let cancel = button("Cancel", .cancel, id: "garage.finish.cancel", voice: "Cancel and restore equipped finish")
        let apply = button("Apply", .apply, id: "garage.finish.apply", voice: "Save and apply this finish")
        applyButton = apply
        let footer = equalRow([cancel, apply])
        let layout = stack(.vertical, gap: 6, items: [title, status, list, footer])
        layout.translatesAutoresizingMaskIntoConstraints = false
        panel.addSubview(layout)
        let bottom = layout.bottomAnchor.constraint(equalTo: panel.bottomAnchor, constant: -8)
        bottom.priority = .defaultHigh
        let keyboard = layout.bottomAnchor.constraint(lessThanOrEqualTo: panel.keyboardLayoutGuide.topAnchor, constant: -4)
        // Keep the content scrollable and footer accessible above the
        // keyboard on a landscape phone. In extreme accessibility/keyboard
        // combinations preserve the safe panel and permit return/dismiss.
        keyboard.priority = UILayoutPriority(751)
        NSLayoutConstraint.activate([layout.topAnchor.constraint(equalTo: panel.topAnchor, constant: 8),
            bottom, keyboard, layout.bottomAnchor.constraint(lessThanOrEqualTo: panel.bottomAnchor, constant: -4),
            layout.leadingAnchor.constraint(equalTo: panel.leadingAnchor, constant: 8),
            layout.trailingAnchor.constraint(equalTo: panel.trailingAnchor, constant: -8)])
        if let ticket { refresh(ticket, resetEditor: true) }
    }

    private func label(_ text: String, _ style: UIFont.TextStyle) -> UILabel {
        let l = UILabel(); l.text = text; l.textColor = .white
        l.font = .preferredFont(forTextStyle: style); l.adjustsFontForContentSizeCategory = true
        l.numberOfLines = 0
        return l
    }
    private func heading(_ text: String) -> UILabel {
        let l = label(text,.headline); l.accessibilityTraits.insert(.header); return l
    }
    private func stack(_ axis: NSLayoutConstraint.Axis, gap: CGFloat, items: [UIView]) -> UIStackView {
        let s = UIStackView(arrangedSubviews: items); s.axis = axis; s.spacing = gap
        return s
    }
    private func equalRow(_ choices: [UIButton]) -> UIStackView {
        let r = stack(.horizontal, gap: 4, items: choices); r.distribution = .fillEqually; return r
    }
    private static func color(_ rgb: UInt32) -> UIColor {
        UIColor(red: CGFloat(rgb >> 16 & 255) / 255, green: CGFloat(rgb >> 8 & 255) / 255,
                blue: CGFloat(rgb & 255) / 255, alpha: 1)
    }
    private static func lightText(_ rgb: UInt32) -> Bool {
        // Contrast against a solid swatch, with no color-only selected state.
        let r = Double(rgb >> 16 & 255), g = Double(rgb >> 8 & 255), b = Double(rgb & 255)
        return 0.299*r + 0.587*g + 0.114*b < 143
    }
    private func button(_ title: String, _ cmd: Command, id: String, voice: String, color: UInt32? = nil) -> UIButton {
        let b = UIButton(type: .system)
        var style = UIButton.Configuration.filled()
        style.title = title; style.cornerStyle = .medium
        style.contentInsets = .init(top: 5, leading: 4, bottom: 5, trailing: 4)
        let base = color.map(Self.color) ?? UIColor(red: 0.20, green: 0.25, blue: 0.34, alpha: 1)
        let fg: UIColor = color.map(Self.lightText) == false ? .black : .white
        style.baseForegroundColor = fg; style.baseBackgroundColor = base
        style.titleLineBreakMode = .byWordWrapping
        b.configuration = style; b.layer.cornerRadius = 8
        b.configurationUpdateHandler = { button in
            var cfg = button.configuration
            cfg?.baseBackgroundColor = base
            cfg?.baseForegroundColor = fg
            button.configuration = cfg
            button.layer.borderWidth = button.isSelected ? 3 : 1
            button.layer.borderColor = (button.isSelected ? UIColor.systemTeal : UIColor(white: 0.65, alpha: 1)).cgColor
            button.alpha = button.isEnabled ? 1 : 0.5
        }
        b.accessibilityIdentifier = id; b.accessibilityLabel = voice
        NSLayoutConstraint.activate([b.widthAnchor.constraint(greaterThanOrEqualToConstant: 44),
                                     b.heightAnchor.constraint(greaterThanOrEqualToConstant: 44)])
        b.addTarget(self, action: #selector(buttonDown(_:)), for: .touchDown)
        b.addTarget(self, action: #selector(buttonDone(_:)), for: [.touchCancel,.touchUpOutside])
        b.addTarget(self, action: #selector(activate(_:forEvent:)), for: .primaryActionTriggered)
        buttons.append(b); commands[ObjectIdentifier(b)] = cmd
        return b
    }

    func textFieldDidBeginEditing(_ textField: UITextField) { fieldTicket = ticket }
    func textFieldDidEndEditing(_ textField: UITextField) { fieldTicket = nil }
    func textField(_ textField: UITextField, shouldChangeCharactersIn range: NSRange, replacementString string: String) -> Bool {
        guard let old = textField.text, let r = Range(range,in:old), fieldTicket == ticket, ticket != nil else { return false }
        // Bound paste size; permit invalid form input to be corrected rather
        // than silently substituting some prior valid custom color.
        return old.replacingCharacters(in: r,with:string).utf8.count <= 7
    }
    @objc private func textChanged() {
        guard fieldTicket == ticket, ticket != nil, let value = hex.text else { return }
        editor.input(value)
        // A held Apply/Preview button must not later save/submit another
        // text proposal, even when the admitted session ticket is unchanged.
        buttonContacts.removeAll(keepingCapacity: true)
        refreshForm()
    }
    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        guard let token = fieldTicket else { return false }
        handle(.custom, using: token)
        return false
    }
    @objc private func sliderDown(_ control: UISlider) { sliderContacts[ObjectIdentifier(control)] = ticket }
    @objc private func sliderDone(_ control: UISlider) { sliderContacts.removeValue(forKey: ObjectIdentifier(control)) }
    @objc private func sliderChanged(_ control: UISlider, forEvent event: UIEvent?) {
        guard !dispatching, let live = ticket else { return }
        let captured = sliderContacts[ObjectIdentifier(control)]
        guard (event?.type == .touches ? captured : (captured ?? live)) == live else { return }
        fieldTicket = nil; hex.resignFirstResponder()
        if editor.channel(control.tag, byte: Int(control.value.rounded())) {
            buttonContacts.removeAll(keepingCapacity: true)
            hex.text = editor.text; refreshForm()
        }
    }

    private func refreshForm() {
        let rgb = editor.sliderRGB
        sample.backgroundColor = Self.color(rgb)
        for i in sliders.indices {
            let channel = Int(rgb >> (16-8*i) & 255)
            sliders[i].value = Float(channel); sliders[i].accessibilityValue = String(channel)
            readouts[i].text = String(channel)
        }
        let valid = editor.parsed != nil
        switch editor.status {
        case .unchanged:
            formStatus.text = "Custom paint requires Preview before Apply."
            let factory = ticket.flatMap { try? NativeVehicleFinish.stock(vehicleID: $0.vehicleID) }
            sampleLabel.text = (factory == editor.finish ? "Factory " : "Admitted ") + FinishHexEditor.string(editor.finish.paintRGB)
        case .staged(let value):
            formStatus.text = "Color entered. Tap Preview custom to see it on the car."
            sampleLabel.text = "Pending " + FinishHexEditor.string(value)
        case .invalid:
            formStatus.text = "Enter exactly 6 hex digits, optionally prefixed by #."
            sampleLabel.text = "Admitted " + FinishHexEditor.string(editor.finish.paintRGB)
        }
        customButton?.isEnabled = valid
        applyButton?.isEnabled = ticket?.dirty == true && editor.status == .unchanged
    }

    @objc private func buttonDown(_ b: UIButton) { buttonContacts[ObjectIdentifier(b)] = ticket }
    @objc private func buttonDone(_ b: UIButton) { buttonContacts.removeValue(forKey: ObjectIdentifier(b)) }
    @objc private func activate(_ b: UIButton, forEvent event: UIEvent?) {
        guard let live = ticket, let cmd = commands[ObjectIdentifier(b)] else { return }
        let captured = buttonContacts.removeValue(forKey: ObjectIdentifier(b))
        guard let token = event?.type == .touches ? captured : (captured ?? live) else { return }
        handle(cmd, using: token)
    }
    private func handle(_ cmd: Command, using token: NativeFinishEditSession.View) {
        guard !dispatching else { return }
        dispatching = true; defer { dispatching = false }
        do {
            // Reject late UI actions even before they can use an old text form.
            guard token == ticket else { throw NativeGarageEditError.staleView }
            let next: NativeFinishEditSession.View
            switch cmd {
            case let .paint(i): next = try session.previewPaint(i, using: token)
            case let .rim(i):
                // Preserve pending custom input until explicitly previewed.
                next = try session.previewRim(i, using: token)
                ticket = next
                let oldText = editor.text, wasEditing = editor.status != .unchanged
                refresh(next, resetEditor:true)
                if wasEditing { editor.input(oldText); hex.text = oldText; refreshForm() }
                return
            case .custom:
                let color = try NativeVehicleFinish.parseHex(editor.text)
                next = try session.previewCustom(color, using: token)
            case .reset: next = try session.previewReset(using: token)
            case .apply:
                guard editor.status == .unchanged else { throw NativeVehicleFinish.Failure.invalidCoat }
                _ = try session.apply(using: token)
                detach(); didFinish(.applied); return
            case .cancel:
                _ = try session.cancel(using: token)
                detach(); didFinish(.cancelled); return
            }
            ticket = next; refresh(next, resetEditor: true)
        } catch {
            let message: String
            if (error as? NativeGarageEditError) == .previewNotConfirmed {
                message = "Preview not shown yet. Wait for the car, then tap Apply."
            } else if let failure = error as? NativeGarageEditError,
                      failure == .staleView || failure == .stalePresentation {
                message = "The preview changed. Cancel and reopen the garage."
            } else if (error as? NativeGarageStoreError) == .conflict {
                message = "This car changed in another garage. Cancel to reload."
            } else if (error as? NativeVehicleFinish.Failure) == .invalidCoat {
                message = "Enter a valid hex color and preview it first."
            } else {
                switch cmd {
                case .apply: message = "Not saved. Check storage or cancel to reload."
                case .cancel: message = "Could not restore the equipped finish."
                default: message = "Preview unavailable. No finish was saved."
                }
            }
            status.text = message
            UIAccessibility.post(notification: .announcement, argument: message)
            didRefuse(error)
        }
    }

    private func refresh(_ v: NativeFinishEditSession.View, resetEditor: Bool) {
        for b in buttons {
            guard let c = commands[ObjectIdentifier(b)] else { continue }
            let selected: Bool
            switch c {
            case let .paint(i): selected = v.draft.coat == nil && v.draft.paint == i
            case let .rim(i): selected = v.draft.rim == i
            case .reset: selected = (try? NativeVehicleFinish.stock(vehicleID: v.vehicleID)) == v.draft
            case .custom: selected = v.draft.coat != nil
            case .apply,.cancel: selected = false
            }
            if b.isSelected != selected { b.isSelected = selected }
            if selected { b.accessibilityTraits.insert(.selected) }
            else { b.accessibilityTraits.remove(.selected) }
        }
        if resetEditor {
            // End old keyboard contacts before changing text/ticket. A
            // rejected delayed field or slider event cannot mutate the car.
            fieldTicket = nil; hex.resignFirstResponder()
            sliderContacts.removeAll(keepingCapacity:true); buttonContacts.removeAll(keepingCapacity:true)
            editor.accepted(v.draft); hex.text = editor.text
        }
        let waiting = v.dirty && !session.canApply(using: v)
        pendingDisplay = waiting ? v : nil
        status.text = v.dirty ? (waiting ? "Preview pending · Not saved" : "Preview · Not saved") : "Equipped"
        refreshForm()
    }

    /// Exact matching real display receipt edge from the scene owner. No
    /// polling, fake timestamps, new frame generation or rebuilding UI.
    func presentationDidChange() {
        guard let waiting = pendingDisplay, waiting == ticket, isViewLoaded,
              session.canApply(using: waiting) else { return }
        pendingDisplay = nil; status.text = "Preview · Not saved"
    }

    func cancelAndClose() throws {
        guard let t = ticket else { return }
        _ = try session.cancel(using: t)
        detach(); didFinish(.cancelled)
    }

    /// Only after the owner has destroyed its preview renderer/generation.
    func abandonDestroyedScene() throws {
        guard let t = ticket else { return }
        try session.abandon(using: t)
        detach()
    }

    private func detach() {
        ticket = nil; pendingDisplay = nil; fieldTicket = nil
        sliderContacts.removeAll(); buttonContacts.removeAll()
        hex.resignFirstResponder()
        willMove(toParent: nil)
        viewIfLoaded?.removeFromSuperview()
        removeFromParent()
    }
}
