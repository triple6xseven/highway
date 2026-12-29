import UIKit

/// A child of the existing Native Lab screen. No MTKView, camera, update loop,
/// storage, vehicle registry, second application or physics is owned here.
/// Actions update existing buttons; they do not reconstruct the board or orbit.
@MainActor
final class NativeGarageBodyBoardController: UIViewController {
    enum Failure: Error { case unsupportedVehicle, alreadyOpen }
    enum Finish { case applied, cancelled }
    private enum Command {
        case part(NativeBodySlot, Int), preset(GarageBodyBoardPreset), stock, apply, cancel
    }

    private let session: NativeGarageEditSession
    private var ticket: NativeGarageEditSession.View?
    private var inspection = GarageBodyInspection()
    private let inspectYaw: (Double) -> Void
    private let didFinish: (Finish) -> Void
    private let didRefuse: (Error) -> Void
    private let status = UILabel()
    private var commands: [ObjectIdentifier: Command] = [:]
    private var controls: [UIButton] = []
    private var contacts: [ObjectIdentifier: NativeGarageEditSession.View] = [:]
    private var pendingDisplay: NativeGarageEditSession.View?
    private var dispatching = false

    /// Call when the owner's existing car preview is ready. This is the only
    /// panel entry. A second owner or unsupported car must not steal a session.
    @discardableResult
    static func open(in parent: UIViewController, vehicleID: Int, session: NativeGarageEditSession,
                     inspectYaw: @escaping (Double) -> Void = { _ in },
                     didFinish: @escaping (Finish) -> Void = { _ in },
                     didRefuse: @escaping (Error) -> Void = { _ in }) throws -> NativeGarageBodyBoardController {
        guard vehicleID == ZxcBodyBoardCatalog.vehicleID else { throw Failure.unsupportedVehicle }
        guard !parent.children.contains(where: { $0 is NativeGarageBodyBoardController }) else { throw Failure.alreadyOpen }
        let ticket = try session.open(vehicleID: vehicleID)
        let board = NativeGarageBodyBoardController(session: session, ticket: ticket, inspectYaw: inspectYaw,
                                                   didFinish: didFinish, didRefuse: didRefuse)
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

    private init(session: NativeGarageEditSession, ticket: NativeGarageEditSession.View,
                 inspectYaw: @escaping (Double) -> Void, didFinish: @escaping (Finish) -> Void,
                 didRefuse: @escaping (Error) -> Void) {
        self.session = session; self.ticket = ticket
        self.inspectYaw = inspectYaw; self.didFinish = didFinish; self.didRefuse = didRefuse
        super.init(nibName: nil, bundle: nil)
    }
    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("Use open(in:vehicleID:session:)") }

    override func loadView() {
        // If UIKit/the host recreates the view, retire every old control and
        // contact instead of retaining duplicate chip hierarchies.
        controls.removeAll(keepingCapacity: true); commands.removeAll(keepingCapacity: true)
        contacts.removeAll(keepingCapacity: true); pendingDisplay = nil
        let panel = UIView()
        panel.backgroundColor = UIColor(red: 0.06, green: 0.065, blue: 0.10, alpha: 1)
        panel.layer.cornerRadius = 12
        panel.clipsToBounds = true
        panel.accessibilityIdentifier = "garage.body.board"
        view = panel
        let title = label("ZXC mobile  /  Body", .headline)
        title.accessibilityTraits.insert(.header)
        status.font = .preferredFont(forTextStyle: .footnote)
        status.adjustsFontForContentSizeCategory = true
        status.textColor = .lightGray
        status.numberOfLines = 0
        status.accessibilityIdentifier = "garage.body.status"
        let header = stack(.vertical, gap: 1, items: [title, status])
        let content = stack(.vertical, gap: 4, items: [])
        let list = UIScrollView()
        list.showsHorizontalScrollIndicator = false
        list.accessibilityIdentifier = "garage.body.rows"
        list.isDirectionalLockEnabled = true
        constrain(content, in: list, vertical: true)
        content.addArrangedSubview(row(label: "Kits", choices: [
            button("Stock", .stock, id: "garage.body.stock", voice: "Stock body kit or restore previous kit")
        ] + GarageBodyBoardPreset.allCases.map { preset in
            button(preset.rawValue, .preset(preset), id: "garage.body.preset." + preset.rawValue.lowercased(),
                   voice: "Preview " + preset.rawValue + " body kit")
        }))
        for spec in ZxcBodyBoardCatalog.rows {
            let options = spec.choices.map { choice in
                button(choice.title, .part(spec.slot, choice.id),
                       id: "garage.body.31.\(spec.slot.rawValue).\(choice.id)",
                       voice: spec.title + ", " + choice.title)
            }
            content.addArrangedSubview(row(label: spec.title, choices: options))
        }
        let footer = stack(.horizontal, gap: 8, items: [
            button("Cancel", .cancel, id: "garage.body.cancel", voice: "Cancel and restore equipped body"),
            button("Apply", .apply, id: "garage.body.apply", voice: "Save and apply this body kit")
        ])
        footer.distribution = .fillEqually
        let layout = stack(.vertical, gap: 6, items: [header, list, footer])
        layout.translatesAutoresizingMaskIntoConstraints = false
        panel.addSubview(layout)
        NSLayoutConstraint.activate([layout.topAnchor.constraint(equalTo: panel.topAnchor, constant: 8),
            layout.bottomAnchor.constraint(equalTo: panel.bottomAnchor, constant: -8),
            layout.leadingAnchor.constraint(equalTo: panel.leadingAnchor, constant: 8),
            layout.trailingAnchor.constraint(equalTo: panel.trailingAnchor, constant: -8)])
        if let ticket { refresh(ticket) }
    }

    private func label(_ text: String, _ style: UIFont.TextStyle) -> UILabel {
        let l = UILabel(); l.text = text; l.textColor = .white
        l.font = .preferredFont(forTextStyle: style); l.adjustsFontForContentSizeCategory = true
        l.numberOfLines = 0
        return l
    }
    private func stack(_ axis: NSLayoutConstraint.Axis, gap: CGFloat, items: [UIView]) -> UIStackView {
        let s = UIStackView(arrangedSubviews: items); s.axis = axis; s.spacing = gap
        return s
    }
    private func constrain(_ child: UIView, in scroll: UIScrollView, vertical: Bool) {
        child.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(child)
        let c = scroll.contentLayoutGuide, f = scroll.frameLayoutGuide
        NSLayoutConstraint.activate([child.leadingAnchor.constraint(equalTo: c.leadingAnchor),
            child.trailingAnchor.constraint(equalTo: c.trailingAnchor), child.topAnchor.constraint(equalTo: c.topAnchor),
            child.bottomAnchor.constraint(equalTo: c.bottomAnchor),
            vertical ? child.widthAnchor.constraint(equalTo: f.widthAnchor) : child.heightAnchor.constraint(equalTo: f.heightAnchor)])
    }
    private func row(label text: String, choices: [UIButton]) -> UIView {
        let title = label(text, .caption1)
        title.widthAnchor.constraint(equalToConstant: 49).isActive = true
        let scroll = UIScrollView()
        scroll.isDirectionalLockEnabled = true
        scroll.alwaysBounceHorizontal = false
        scroll.accessibilityIdentifier = "garage.body.options." + text.lowercased()
        let content = stack(.horizontal, gap: 4, items: choices)
        for b in choices { b.setContentCompressionResistancePriority(.required, for: .horizontal) }
        constrain(content, in: scroll, vertical: false)
        let r = stack(.horizontal, gap: 4, items: [title, scroll])
        r.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        return r
    }
    private func button(_ title: String, _ cmd: Command, id: String, voice: String) -> UIButton {
        let b = UIButton(type: .system)
        var style = UIButton.Configuration.tinted()
        style.title = title; style.cornerStyle = .medium
        style.contentInsets = .init(top: 5, leading: 8, bottom: 5, trailing: 8)
        style.baseForegroundColor = .white
        style.baseBackgroundColor = UIColor(red: 0.38, green: 0.40, blue: 0.57, alpha: 1)
        b.configuration = style
        b.configurationUpdateHandler = { button in
            var cfg = button.configuration
            cfg?.baseBackgroundColor = button.isSelected ? .systemTeal : UIColor(red: 0.38, green: 0.40, blue: 0.57, alpha: 1)
            cfg?.baseForegroundColor = button.isEnabled ? .white : .lightGray
            button.configuration = cfg
        }
        b.accessibilityIdentifier = id; b.accessibilityLabel = voice
        NSLayoutConstraint.activate([b.widthAnchor.constraint(greaterThanOrEqualToConstant: 44),
                                     b.heightAnchor.constraint(greaterThanOrEqualToConstant: 44)])
        b.addTarget(self, action: #selector(startContact(_:)), for: .touchDown)
        b.addTarget(self, action: #selector(dropContact(_:)), for: [.touchCancel, .touchUpOutside])
        b.addTarget(self, action: #selector(activate(_:forEvent:)), for: .primaryActionTriggered)
        controls.append(b); commands[ObjectIdentifier(b)] = cmd
        return b
    }
    @objc private func startContact(_ button: UIButton) { contacts[ObjectIdentifier(button)] = ticket }
    @objc private func dropContact(_ button: UIButton) { contacts.removeValue(forKey: ObjectIdentifier(button)) }
    @objc private func activate(_ button: UIButton, forEvent event: UIEvent?) {
        guard !dispatching, let live = ticket, let cmd = commands[ObjectIdentifier(button)] else { return }
        let captured = contacts.removeValue(forKey: ObjectIdentifier(button))
        // Touch belongs to the revision that was visible on finger-down.
        // VoiceOver, keyboard and programmatic primary actions have no touch.
        guard let token = event?.type == .touches ? captured : (captured ?? live) else { return }
        dispatching = true
        defer { dispatching = false }
        do {
            switch cmd {
            case let .part(slot, id):
                let next = try session.preview(slot: slot, part: id, using: token)
                ticket = next
                refresh(next)
                if let yaw = inspection.accepted(slot: slot, before: token.draft, after: next.draft) {
                    inspectYaw(yaw)
                }
            case let .preset(preset):
                let next = try session.preview(kit: preset.kit(from: token.draft), using: token)
                ticket = next; refresh(next)
            case .stock:
                let next = try session.previewStock(using: token)
                ticket = next; refresh(next)
            case .apply:
                _ = try session.apply(using: token)
                detach(); didFinish(.applied)
            case .cancel:
                _ = try session.cancel(using: token)
                detach(); didFinish(.cancelled)
            }
        } catch {
            // No installed selection or persisted state is inferred from a failed
            // operation. A failed Apply remains editable, never a fake success.
            let text: String
            if (error as? NativeGarageEditError) == .previewNotConfirmed {
                text = "Preview not shown yet. Wait for the car, then tap Apply."
            } else if let failure = error as? NativeGarageEditError,
                      failure == .staleView || failure == .stalePresentation {
                text = "The preview changed. Cancel and reopen the garage."
            } else if (error as? NativeGarageStoreError) == .conflict {
                text = "This car changed in another garage. Cancel to reload."
            } else {
                switch cmd {
                case .apply: text = "Not saved. Check storage or reopen the garage."
                case .cancel: text = "Could not restore the equipped kit."
                default: text = "Preview unavailable. No change was saved."
                }
            }
            status.text = text
            UIAccessibility.post(notification: .announcement, argument: text)
            didRefuse(error)
        }
    }

    private func refresh(_ v: NativeGarageEditSession.View) {
        for b in controls {
            guard let c = commands[ObjectIdentifier(b)] else { continue }
            let selected: Bool
            switch c {
            case let .part(slot, id): selected = v.draft.part(at: slot) == id
            case let .preset(preset): selected = v.draft == preset.kit(from: v.draft)
            case .stock: selected = v.draft == .stock; b.isEnabled = v.canToggleStock
            case .apply: selected = false; b.isEnabled = v.dirty
            case .cancel: selected = false
            }
            if b.isSelected != selected { b.isSelected = selected }
            if selected { b.accessibilityTraits.insert(.selected) }
            else { b.accessibilityTraits.remove(.selected) }
        }
        let waiting = v.dirty && !session.canApply(using: v)
        pendingDisplay = waiting ? v : nil
        status.text = v.dirty ? (waiting ? "Preview pending · Not saved" : "Preview · Not saved") : "Equipped"
    }

    /// Optional edge-triggered update from the exact presenter receipt. No
    /// polling, display link or "shown" claim from selection admission alone.
    func presentationDidChange() {
        guard let waiting = pendingDisplay, waiting == ticket, isViewLoaded,
              session.canApply(using: waiting) else { return }
        // Only a label changes. Duplicate completions don't touch the chip
        // hierarchy, create actions/constraints, or generate more frames.
        pendingDisplay = nil; status.text = "Preview · Not saved"
    }

    /// User exits through the owner's Back button: rollback first, then close.
    /// On failure stay open; an unsuccessful rollback is not Cancel.
    func cancelAndClose() throws {
        guard let t = ticket else { return }
        _ = try session.cancel(using: t)
        detach(); didFinish(.cancelled)
    }
    /// Only after the preview owner/scene is destroyed. No renderer callback,
    /// disk write or optimistic equipped selection during teardown.
    func abandonDestroyedScene() throws {
        guard let t = ticket else { return }
        try session.abandon(using: t)
        detach()
    }
    private func detach() {
        ticket = nil; pendingDisplay = nil; contacts.removeAll()
        willMove(toParent: nil)
        viewIfLoaded?.removeFromSuperview()
        removeFromParent()
    }
}
