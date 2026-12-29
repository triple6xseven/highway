import UIKit

/// Insert into the existing garage. The parent owns exclusivity with its
/// other editors. All 33 original rows are inspectable; the view explicitly
/// calls the operation "Save preference", not "Drive" or "Equip".
@MainActor final class NativeGarageCatalogController: UIViewController, UITableViewDataSource, UITableViewDelegate {
    enum Failure: Error { case alreadyOpen, staleOwner }
    enum Outcome { case saved(NativeGarageVehiclePreference), cancelled }

    private let session: NativeGarageCatalogSession
    private let rows: [NativeGarageVehicleCard]
    private let isCurrent: @MainActor () -> Bool
    private let didFinish: (Outcome) -> Void
    private let didRefuse: (Error) -> Void
    private let table = UITableView(frame: .zero, style: .plain)
    private let details = UILabel()
    private let message = UILabel()
    private let columns = UIStackView()
    private let actions = UIStackView()
    private let detailScroll = UIScrollView()
    private var wideWidth: NSLayoutConstraint?
    private var narrowHeight: NSLayoutConstraint?
    private var saveButton: UIButton?

    @discardableResult
    static func open(in parent: UIViewController, store: NativeGarageVehiclePreferenceStore,
                     isCurrent: @escaping @MainActor () -> Bool,
                     didFinish: @escaping (Outcome) -> Void = { _ in },
                     didRefuse: @escaping (Error) -> Void = { _ in }) throws -> NativeGarageCatalogController {
        guard isCurrent() else { throw Failure.staleOwner }
        guard !parent.children.contains(where: { $0 is NativeGarageCatalogController }) else { throw Failure.alreadyOpen }
        let controller = try NativeGarageCatalogController(store: store, isCurrent: isCurrent, didFinish: didFinish, didRefuse: didRefuse)
        parent.addChild(controller)
        let panel = controller.view!
        parent.view.addSubview(panel)
        let safe = parent.view.safeAreaLayoutGuide
        panel.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([panel.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            panel.trailingAnchor.constraint(equalTo: safe.trailingAnchor), panel.topAnchor.constraint(equalTo: safe.topAnchor),
            panel.bottomAnchor.constraint(equalTo: safe.bottomAnchor)])
        controller.didMove(toParent: parent)
        return controller
    }

    private init(store: NativeGarageVehiclePreferenceStore, isCurrent: @escaping @MainActor () -> Bool, didFinish: @escaping (Outcome) -> Void,
                 didRefuse: @escaping (Error) -> Void) throws {
        session = try NativeGarageCatalogSession(store: store)
        rows = try NativeGarageCatalog.all()
        self.isCurrent = isCurrent; self.didFinish = didFinish; self.didRefuse = didRefuse
        super.init(nibName: nil, bundle: nil)
    }
    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("Use open(in:store:)") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .secondarySystemBackground
        view.accessibilityIdentifier = "garage.collection"
        view.accessibilityViewIsModal = true
        let header = UILabel()
        header.font = .preferredFont(forTextStyle: .headline)
        header.adjustsFontForContentSizeCategory = true
        header.text = "Collection  /  \(rows.count) cars"
        header.accessibilityTraits.insert(.header)
        table.rowHeight = UITableView.automaticDimension; table.estimatedRowHeight = 55
        table.dataSource = self; table.delegate = self
        table.accessibilityIdentifier = "garage.collection.list"
        details.numberOfLines = 0
        details.font = .preferredFont(forTextStyle: .body); details.adjustsFontForContentSizeCategory = true
        details.accessibilityIdentifier = "garage.collection.specs"
        details.translatesAutoresizingMaskIntoConstraints = false; detailScroll.addSubview(details)
        let content = detailScroll.contentLayoutGuide, frame = detailScroll.frameLayoutGuide
        NSLayoutConstraint.activate([details.topAnchor.constraint(equalTo: content.topAnchor), details.bottomAnchor.constraint(equalTo: content.bottomAnchor),
            details.leadingAnchor.constraint(equalTo: content.leadingAnchor), details.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            details.widthAnchor.constraint(equalTo: frame.widthAnchor)])
        columns.spacing = 12; columns.addArrangedSubview(table); columns.addArrangedSubview(detailScroll)
        wideWidth = table.widthAnchor.constraint(equalTo: columns.widthAnchor, multiplier: 0.39)
        narrowHeight = table.heightAnchor.constraint(equalTo: columns.heightAnchor, multiplier: 0.48)
        actions.axis = .horizontal; actions.distribution = .fillEqually; actions.spacing = 8
        actions.addArrangedSubview(button("Cancel", "garage.collection.cancel") { [weak self] in self?.cancelAndClose() })
        message.numberOfLines = 0; message.font = .preferredFont(forTextStyle: .footnote)
        message.adjustsFontForContentSizeCategory = true
        message.text = "Card preview only. A saved preference does not switch the active car."
        message.accessibilityIdentifier = "garage.collection.status"
        let stack = UIStackView(arrangedSubviews: [header, columns, message, actions])
        stack.axis = .vertical; stack.spacing = 6; stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([stack.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 12),
            stack.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -12),
            stack.topAnchor.constraint(equalTo: view.topAnchor, constant: 6),
            stack.bottomAnchor.constraint(equalTo: view.bottomAnchor, constant: -6)])
        updateAxis()
        refresh()
        NotificationCenter.default.addObserver(self, selector: #selector(backgrounded),
            name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    override func viewDidLayoutSubviews() { super.viewDidLayoutSubviews(); updateAxis() }
    private func updateAxis() {
        let wide = view.bounds.width >= 580
        if columns.axis == (wide ? NSLayoutConstraint.Axis.horizontal : .vertical)
            && (wide ? wideWidth : narrowHeight)?.isActive == true { return }
        wideWidth?.isActive = false; narrowHeight?.isActive = false
        columns.axis = wide ? .horizontal : .vertical
        (wide ? wideWidth : narrowHeight)?.isActive = true
    }
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        table.scrollToRow(at: IndexPath(row: session.selectedID, section: 0), at: .middle, animated: false)
    }
    private func button(_ title: String, _ id: String, action: @escaping () -> Void) -> UIButton {
        let b = UIButton(type: .system)
        b.setTitle(title, for: .normal); b.accessibilityIdentifier = id
        b.titleLabel?.font = .preferredFont(forTextStyle: .body)
        b.titleLabel?.adjustsFontForContentSizeCategory = true
        b.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        b.addAction(UIAction { _ in action() }, for: .primaryActionTriggered)
        return b
    }

    func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int { rows.count }
    func tableView(_ tableView: UITableView, cellForRowAt path: IndexPath) -> UITableViewCell {
        let card = rows[path.row]
        let cell = tableView.dequeueReusableCell(withIdentifier: "collection.car")
            ?? UITableViewCell(style: .subtitle, reuseIdentifier: "collection.car")
        cell.textLabel?.text = card.title
        cell.detailTextLabel?.text = String(format: "%02d · %@", card.id + 1, card.subtitle)
        cell.textLabel?.adjustsFontForContentSizeCategory = true
        cell.detailTextLabel?.adjustsFontForContentSizeCategory = true
        cell.accessoryType = card.id == session.selectedID ? .checkmark : .none
        cell.accessibilityIdentifier = "garage.collection.car.\(card.id)"
        return cell
    }
    func tableView(_ tableView: UITableView, didSelectRowAt path: IndexPath) {
        guard rows.indices.contains(path.row), !session.closed, isCurrent() else { return }
        do {
            try session.preview(rows[path.row].id)
            refresh()
        } catch { didRefuse(error) }
    }
    private func refresh() {
        let c = rows[session.selectedID], s = c.source, stock = c.stock
        let formatted = String(format: "0–100 km/h: %.2f s  ·  Peak: %d km/h  ·  100–0: %.1f m",
                               s.secondsTo100, s.peakKmh, s.stopMetres)
        let specs = String(format: "%d hp  ·  %.0f N·m  ·  %.0f kg  ·  %@",
                           stock.hp, stock.torque, stock.mass, stock.drive)
        let classic = "Limit \(s.classicTopKmh) km/h  ·  Power \(s.classicPowerPercent)%  ·  Grip \(s.classicGrip) m/s²  ·  Slide \(s.classicSlideDegrees)°"
        details.text = [c.title, c.subtitle, "Stock benchmark · Sport / Street", formatted,
                        specs, stock.style, stock.drift, "Classic Free Roam", classic].joined(separator: "\n\n")
        detailScroll.setContentOffset(.zero, animated: false)
        table.reloadData()
        if let old = saveButton { actions.removeArrangedSubview(old); old.removeFromSuperview() }
        // Capture the exact card; a delayed click on an obsolete control cannot
        // save the newly selected row, including select A → B → A.
        let token = session.choice
        let save = button("Save preference", "garage.collection.save") { [weak self] in
            guard let self, !self.session.closed else { return }
            guard self.isCurrent() else { self.didRefuse(Failure.staleOwner); return }
            do { let record = try self.session.save(token); self.end(.saved(record)) }
            catch {
                self.message.text = "Preference was not saved. Cancel and reopen to reload the current selection."
                self.didRefuse(error)
            }
        }
        actions.addArrangedSubview(save); saveButton = save
    }

    @objc private func backgrounded() { cancelAndClose() }
    func cancelAndClose() {
        guard !session.closed else { return }
        session.cancel(); end(.cancelled)
    }
    private func end(_ outcome: Outcome) {
        NotificationCenter.default.removeObserver(self)
        willMove(toParent: nil); view.removeFromSuperview(); removeFromParent()
        didFinish(outcome)
    }
}
