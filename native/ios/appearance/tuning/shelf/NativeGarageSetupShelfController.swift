#if canImport(UIKit)
import UIKit

/// A UIKit child owned by the existing garage. Nothing is presented or loaded
/// on startup. The host must give this sheet exclusive ownership of the
/// Workshop screen and close it when the vehicle or garage session changes.
@MainActor final class NativeGarageSetupShelfController: UIViewController {
    private let shelf: NativeGarageSetupShelf
    private var bank: NativeSetupShelfSnapshot
    private var choice: NativeGarageSetupShelf.Choice?
    private var open = true
    private var epoch = UUID()
    private let didClose: () -> Void
    private let isCurrent: @MainActor () -> Bool
    private let body = UIStackView()
    private let info = UILabel()
    private let nameField = UITextField()
    private let status = UILabel()

    private init(vehicleID: Int, shelf: NativeGarageSetupShelf, isCurrent: @escaping @MainActor () -> Bool,
                 didClose: @escaping () -> Void) throws {
        guard isCurrent() else { throw NativeSetupShelfError.closed }
        self.isCurrent = isCurrent
        self.shelf = shelf; bank = try shelf.read(vehicleID); self.didClose = didClose
        super.init(nibName: nil, bundle: nil)
        if let first = bank.rows.first { choice = try shelf.preview(id: first.id, in: bank) }
    }
    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError() }

    static func attach(to parent: UIViewController, vehicleID: Int, shelf: NativeGarageSetupShelf,
                       isCurrent: @escaping @MainActor () -> Bool, didClose: @escaping () -> Void = {}) throws -> NativeGarageSetupShelfController {
        guard !parent.children.contains(where: { $0 is NativeGarageSetupShelfController }) else { throw NativeGarageTuningError.activeEditor }
        let child = try NativeGarageSetupShelfController(vehicleID: vehicleID, shelf: shelf, isCurrent: isCurrent, didClose: didClose)
        parent.addChild(child)
        child.view.translatesAutoresizingMaskIntoConstraints = false
        parent.view.addSubview(child.view)
        NSLayoutConstraint.activate([
            child.view.leadingAnchor.constraint(equalTo: parent.view.leadingAnchor),
            child.view.trailingAnchor.constraint(equalTo: parent.view.trailingAnchor),
            child.view.topAnchor.constraint(equalTo: parent.view.topAnchor),
            child.view.bottomAnchor.constraint(equalTo: parent.view.bottomAnchor)])
        child.didMove(toParent: parent)
        return child
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        let scroll = UIScrollView(); scroll.translatesAutoresizingMaskIntoConstraints = false
        scroll.keyboardDismissMode = .interactive; view.addSubview(scroll)
        body.axis = .vertical; body.spacing = 6; body.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(body)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: safe.topAnchor), scroll.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: safe.trailingAnchor), scroll.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            body.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 8),
            body.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -12),
            body.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor, constant: 12),
            body.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor, constant: -12),
            body.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor, constant: -24)])
        for label in [info, status] { label.numberOfLines = 0; label.font = .preferredFont(forTextStyle: .body); label.adjustsFontForContentSizeCategory = true }
        nameField.borderStyle = .roundedRect; nameField.placeholder = "New setup name"
        nameField.accessibilityLabel = "New setup name"; nameField.autocorrectionType = .no
        render()
    }

    private func button(_ title: String, _ id: String, _ action: @escaping () throws -> Void) -> UIButton {
        let captured = epoch
        let b = UIButton(type: .system)
        b.setTitle(title, for: .normal); b.accessibilityIdentifier = "workshop.shelf." + id
        b.titleLabel?.adjustsFontForContentSizeCategory = true; b.titleLabel?.font = .preferredFont(forTextStyle: .body)
        b.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        b.addAction(UIAction { [weak self] _ in
            guard let self, self.open, self.epoch == captured, self.isCurrent() else { return }
            do { try action() } catch { self.show(error) }
        }, for: .primaryActionTriggered)
        return b
    }
    private func show(_ error: Error) {
        switch error as? NativeSetupShelfError {
        case .name: status.text = "Enter a name between 1 and 24 characters."
        case .duplicate: status.text = "That name is already in use for this car."
        case .limit: status.text = "All 8 slots are full. Replace or delete a setup."
        default: status.text = "Nothing changed. Reload the shelf and select the setup again."
        }
        UIAccessibility.post(notification: .announcement, argument: status.text)
    }
    private func pair(_ a: UIButton, _ b: UIButton) -> UIStackView {
        let s = UIStackView(arrangedSubviews: [a, b]); s.spacing = 6; s.distribution = .fillEqually; return s
    }
    private func reload(selected id: String? = nil, message: String = "") throws {
        let next = try shelf.read(bank.vehicleID)
        let liveID = id.flatMap { candidate in next.rows.contains(where: { $0.id == candidate }) ? candidate : nil }
        let nextChoice = try (liveID ?? next.rows.first?.id).map { try shelf.preview(id: $0, in: next) }
        bank = next; choice = nextChoice; render(); status.text = message
    }
    private func render() {
        epoch = UUID()
        for v in body.arrangedSubviews { body.removeArrangedSubview(v); v.removeFromSuperview() }
        let title = UILabel(); title.font = .preferredFont(forTextStyle: .headline); title.adjustsFontForContentSizeCategory = true
        title.text = "My setups · \(bank.rows.count) / 8"; body.addArrangedSubview(title)
        let strips = UIStackView(); strips.axis = .vertical; strips.spacing = 3
        var buttons: [UIButton] = []
        for row in bank.rows {
            let b = button(row.name, "slot." + row.id) { [weak self] in
                guard let self else { return }; try self.reload(selected: row.id)
            }
            if row.id == choice?.row.id { b.accessibilityTraits.insert(.selected) }
            buttons.append(b)
        }
        for i in stride(from: 0, to: buttons.count, by: 2) {
            strips.addArrangedSubview(i+1 < buttons.count ? pair(buttons[i], buttons[i+1]) : buttons[i])
        }
        body.addArrangedSubview(strips)
        if let captured = choice {
            let t = captured.row.tuning
            info.text = "\(captured.row.name) · \(t.preset.rawValue) · \(captured.calculated.hp) hp. Preview only."
            body.addArrangedSubview(info)
            body.addArrangedSubview(button("Use for future drives", "apply") { [weak self] in self?.request(.saveForFutureDrive, captured) })
            body.addArrangedSubview(pair(
                button("Rename", "rename") { [weak self] in self?.request(.rename(""), captured) },
                button("Replace", "replace") { [weak self] in self?.request(.replaceWithEquipped, captured) }))
            body.addArrangedSubview(button("Delete", "delete") { [weak self] in self?.request(.delete, captured) })
        }
        body.addArrangedSubview(nameField)
        body.addArrangedSubview(button("Save equipped setup", "add") { [weak self] in
            guard let self else { return }
            let record = try self.shelf.equipped(self.bank.vehicleID)
            let saved = try self.shelf.add(name: self.nameField.text ?? "", from: record)
            self.nameField.text = ""; try self.reload(selected: saved.rows.last?.id, message: "Setup saved.")
        })
        body.addArrangedSubview(status)
        body.addArrangedSubview(pair(button("Reload", "reload") { [weak self] in try self?.reload() },
                                     button("Close", "close") { [weak self] in self?.close() }))
    }
    private func request(_ action: NativeGarageSetupShelf.Action, _ captured: NativeGarageSetupShelf.Choice) {
        guard open, presentedViewController == nil else { return }
        let gate = epoch, question: String, verb: String, destructive: Bool
        switch action {
        case .rename: question = "Rename"; verb = "Save name"; destructive = false
        case .delete: question = "Delete"; verb = "Delete"; destructive = true
        case .replaceWithEquipped: question = "Replace with the equipped setup:"; verb = "Replace"; destructive = true
        case .saveForFutureDrive: question = "Use for future drives:"; verb = "Use"; destructive = false
        }
        let alert = UIAlertController(title: "\(question) \(captured.row.name)?", message: "Your current drive will not change.", preferredStyle: .alert)
        if case .rename = action { alert.addTextField { $0.text = captured.row.name; $0.accessibilityLabel = "New name" } }
        alert.addAction(.init(title: "Cancel", style: .cancel))
        alert.addAction(.init(title: verb, style: destructive ? .destructive : .default) { [weak self, weak alert] _ in
            guard let self, self.open, self.epoch == gate, self.isCurrent() else { return }
            do {
                let command: NativeGarageSetupShelf.Action
                if case .rename = action { command = .rename(alert?.textFields?.first?.text ?? "") } else { command = action }
                let result = try self.shelf.confirm(command, choice: captured)
                let message: String
                switch result { case .bank: message = "Setup shelf updated."; case .futureDrive: message = "Saved for a future drive." }
                try self.reload(selected: captured.row.id, message: message)
            } catch { self.show(error) }
        })
        present(alert, animated: true)
    }
    override func willMove(toParent parent: UIViewController?) {
        if parent == nil, open {
            open = false; epoch = UUID(); choice = nil
            presentedViewController?.dismiss(animated: false)
        }
        super.willMove(toParent: parent)
    }
    /// Invalidate alerts and delayed button events when the owner leaves.
    func close() {
        guard open else { return }; open = false; epoch = UUID(); choice = nil
        presentedViewController?.dismiss(animated: false)
        if parent != nil {
            willMove(toParent: nil)
            view.removeFromSuperview()
            removeFromParent()
        }
        didClose()
    }
}
#endif
