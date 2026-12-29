import UIKit

/// A child of the existing Native Lab screen. No MTKView, camera, update loop,
/// storage, vehicle registry, second application or physics is owned here.
/// Actions update existing buttons; they do not reconstruct the board or orbit.
@MainActor
final class NativeGarageBodyBoardController: UIViewController, UITextFieldDelegate {
    enum Failure: Error { case unsupportedVehicle, alreadyOpen, incompleteShelfOwner }
    enum Finish { case applied, cancelled }
    private enum Command {
        case part(NativeBodySlot, Int), preset(GarageBodyBoardPreset), stock, apply, cancel
        case looksToggle, lookSave, lookRow(Int), lookEnd, lookDelete, lookKeep, lookConfirmDelete
    }
    private struct SelectedLook: Equatable {
        let record: NativeBodyLookShelfRecord
        let row: NativeBodyLook
    }
    private struct DeleteIntent: Equatable {
        let selection: SelectedLook
        let ticket: NativeGarageEditSession.View
    }

    private let shelf: NativeBodyLookShelfStore?
    private let readEquipped: (() throws -> NativeBodyAppearanceDescriptor)?
    private var shelfRecord: NativeBodyLookShelfRecord?
    private var selectedLook: SelectedLook?
    private var pendingDelete: DeleteIntent?
    private var looksExpanded = false
    private var lookNameDraft = ""
    private var lookNameTicket: NativeGarageEditSession.View?
    private var lookNameRecord: NativeBodyLookShelfRecord?
    private var lookMessage = ""
    private var lookToggle: UIButton?
    private weak var lookContainer: UIStackView?
    private var lookArea: UIStackView?
    private var lookRowStack: UIStackView?
    private var lookNameField: UITextField?
    private var lookSaveButton: UIButton?
    private var lookRowButtons: [UIButton] = []
    private var lookTools: UIStackView?
    private var lookConfirmGroup: UIStackView?
    private var lookDeleteButton: UIButton?
    private var lookDetails: UILabel?
    private var lookWarning: UILabel?
    private var lookStatus: UILabel?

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
                     shelf: NativeBodyLookShelfStore? = nil,
                     readEquipped: (() throws -> NativeBodyAppearanceDescriptor)? = nil,
                     inspectYaw: @escaping (Double) -> Void = { _ in },
                     didFinish: @escaping (Finish) -> Void = { _ in },
                     didRefuse: @escaping (Error) -> Void = { _ in }) throws -> NativeGarageBodyBoardController {
        guard vehicleID == ZxcBodyBoardCatalog.vehicleID else { throw Failure.unsupportedVehicle }
        guard (shelf == nil) == (readEquipped == nil) else { throw Failure.incompleteShelfOwner }
        guard !parent.children.contains(where: { $0 is NativeGarageBodyBoardController }) else { throw Failure.alreadyOpen }
        let ticket = try session.open(vehicleID: vehicleID)
        let board = NativeGarageBodyBoardController(session: session, ticket: ticket,
                                                   shelf: shelf, readEquipped: readEquipped, inspectYaw: inspectYaw,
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
                 shelf: NativeBodyLookShelfStore?, readEquipped: (() throws -> NativeBodyAppearanceDescriptor)?,
                 inspectYaw: @escaping (Double) -> Void, didFinish: @escaping (Finish) -> Void,
                 didRefuse: @escaping (Error) -> Void) {
        self.session = session; self.ticket = ticket
        self.shelf = shelf; self.readEquipped = readEquipped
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
        endLookNameInput()
        lookRowButtons.removeAll(keepingCapacity: true)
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
        list.keyboardDismissMode = .interactive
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
        if shelf != nil { installLooks(in: content) }
        let footer = stack(.horizontal, gap: 8, items: [
            button("Cancel", .cancel, id: "garage.body.cancel", voice: "Cancel and restore equipped body"),
            button("Apply", .apply, id: "garage.body.apply", voice: "Save and apply this body kit")
        ])
        footer.distribution = .fillEqually
        let layout = stack(.vertical, gap: 6, items: [header, list, footer])
        layout.translatesAutoresizingMaskIntoConstraints = false
        panel.addSubview(layout)
        let bottom = layout.bottomAnchor.constraint(equalTo: panel.bottomAnchor, constant: -8)
        bottom.priority = .defaultHigh
        let keyboard = layout.bottomAnchor.constraint(lessThanOrEqualTo: panel.keyboardLayoutGuide.topAnchor, constant: -4)
        keyboard.priority = UILayoutPriority(751)
        NSLayoutConstraint.activate([layout.topAnchor.constraint(equalTo: panel.topAnchor, constant: 8),
            bottom, keyboard, layout.bottomAnchor.constraint(lessThanOrEqualTo: panel.bottomAnchor, constant: -4),
            layout.leadingAnchor.constraint(equalTo: panel.leadingAnchor, constant: 8),
            layout.trailingAnchor.constraint(equalTo: panel.trailingAnchor, constant: -8)])
        if let ticket { refresh(ticket) }
        refreshShelf()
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
        perform(cmd, using: token)
    }

    private func perform(_ cmd: Command, using token: NativeGarageEditSession.View) {
        guard !dispatching else { return }
        dispatching = true
        defer { dispatching = false }
        do {
            guard token == ticket else { throw NativeGarageEditError.staleView }
            switch cmd {
            case let .part(slot, id):
                let next = try session.preview(slot: slot, part: id, using: token)
                ticket = next
                clearShelfAfterManualEdit()
                refresh(next)
                if !token.isLookPreview, let yaw = inspection.accepted(slot: slot, before: token.draft, after: next.draft) {
                    inspectYaw(yaw)
                }
            case let .preset(preset):
                let next = try session.previewTransform(using: token) { preset.kit(from: $0) }
                ticket = next; clearShelfAfterManualEdit(); refresh(next)
            case .stock:
                let next = try session.previewStock(using: token)
                ticket = next; clearShelfAfterManualEdit(); refresh(next)
            case .apply:
                if token.isLookPreview {
                    guard let shelf, let selected = selectedLook else { throw NativeGarageEditError.staleView }
                    _ = try session.apply(using: token, validateLook: { exactRow in
                        guard exactRow == selected.row,
                              try shelf.look(rowID: exactRow.id, in: selected.record) == exactRow
                        else { throw NativeGarageStoreError.conflict }
                    })
                } else {
                    _ = try session.apply(using: token)
                }
                detach(); didFinish(.applied)
            case .cancel:
                _ = try session.cancel(using: token)
                detach(); didFinish(.cancelled)
            case .looksToggle, .lookSave, .lookRow, .lookEnd, .lookDelete, .lookKeep, .lookConfirmDelete:
                try performShelf(cmd, using: token)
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
                text = "The kit or shelf changed. End preview or cancel to reload."
            } else if let failure = error as? NativeBodyLookError {
                switch failure {
                case .invalidName: text = "Choose a name of 1–24 characters."
                case .duplicate: text = "This car already has a look with that name."
                case .limit: text = "Shelf full. Delete a look to free a slot."
                default: text = "This look could not be saved."
                }
            } else {
                switch cmd {
                case .apply: text = "Not saved. Check storage or reopen the garage."
                case .cancel: text = "Could not restore the equipped kit."
                case .lookSave, .lookConfirmDelete: text = "Look not saved. Check storage or reopen Saved looks."
                case .lookEnd, .looksToggle: text = "Could not restore the previous kit. Try again or Cancel."
                default: text = "Preview unavailable. No change was saved."
                }
            }
            status.text = text
            if looksExpanded { lookMessage = text; lookStatus?.text = text }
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
            case .apply:
                selected = false; b.isEnabled = v.dirty || v.isLookPreview
                var cfg = b.configuration; cfg?.title = v.isLookPreview ? "Apply look" : "Apply"
                b.configuration = cfg
                b.accessibilityLabel = v.isLookPreview ? "Apply saved body look" : "Save and apply this body kit"
            case .cancel: selected = false
            default: continue // Shelf controls have their own bounded UI refresh.
            }
            if b.isSelected != selected { b.isSelected = selected }
            if selected { b.accessibilityTraits.insert(.selected) }
            else { b.accessibilityTraits.remove(.selected) }
        }
        let previewing = v.dirty || v.isLookPreview
        let waiting = previewing && !session.canApply(using: v)
        pendingDisplay = waiting ? v : nil
        status.text = previewing ? (waiting ? "Preview pending · Not saved" : "Preview · Not saved") : "Equipped"
    }

    // MARK: Original named body-kit shelf (local save owner)
    // Layout/controls survive normal changed selections; bounded six rows.
    private func installLooks(in content: UIStackView) {
        let toggle = button("Saved looks", .looksToggle, id: "garage.body.looks", voice: "Saved looks")
        lookToggle = toggle
        lookContainer = content
        content.addArrangedSubview(toggle)
        let field = UITextField()
        field.placeholder = "Look name"; field.accessibilityLabel = "Look name"
        field.accessibilityIdentifier = "garage.body.look.name"
        field.textColor = .white; field.backgroundColor = UIColor(white: 0.18, alpha: 1)
        field.borderStyle = .roundedRect; field.font = .preferredFont(forTextStyle: .body)
        field.returnKeyType = .done; field.clearButtonMode = .whileEditing
        field.autocorrectionType = .no; field.delegate = self
        field.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        field.addTarget(self, action: #selector(lookNameChanged), for: .editingChanged)
        lookNameField = field
        let save = button("Save equipped", .lookSave, id: "garage.body.look.save", voice: "Save the equipped body kit")
        lookSaveButton = save
        let area = stack(.vertical, gap: 5, items: [
            label("Save the equipped body kit", .caption1), field, save,
            label("Try a saved look", .caption1)
        ])
        let rowStack = stack(.vertical, gap: 4, items: [])
        lookRowStack = rowStack
        area.addArrangedSubview(rowStack)
        for i in 0..<NativeBodyLookBook.maximumLooks {
            let item = button("", .lookRow(i), id: "garage.body.look.row.\(i)", voice: "Saved look")
            lookRowButtons.append(item)
        }
        let details = label("", .caption1)
        details.accessibilityIdentifier = "garage.body.look.details"
        lookDetails = details
        let end = button("End preview", .lookEnd, id: "garage.body.look.end", voice: "Show the previous body draft")
        let remove = button("Delete…", .lookDelete, id: "garage.body.look.delete", voice: "Delete the selected look")
        lookDeleteButton = remove
        let actions = stack(.horizontal, gap: 4, items: [end, remove]); actions.distribution = .fillEqually
        let warning = label("", .caption1)
        warning.accessibilityIdentifier = "garage.body.look.warning"
        lookWarning = warning
        let keep = button("Keep look", .lookKeep, id: "garage.body.look.keep", voice: "Keep the selected look")
        let confirm = button("Delete look", .lookConfirmDelete, id: "garage.body.look.confirmDelete", voice: "Confirm delete selected look")
        let confirmationButtons = stack(.horizontal, gap: 4, items: [keep, confirm]); confirmationButtons.distribution = .fillEqually
        let confirmGroup = stack(.vertical, gap: 4, items: [warning, confirmationButtons])
        lookConfirmGroup = confirmGroup
        let tools = stack(.vertical, gap: 4, items: [details, actions])
        lookTools = tools
        let message = label("", .caption1)
        message.accessibilityIdentifier = "garage.body.look.status"
        lookStatus = message; area.addArrangedSubview(message)
        lookArea = area
    }

    /// Reattach only existing arranged views on explicit shelf events.
    /// Hiding a required 44pt UIStackView child instead imposes an
    /// incompatible 0pt constraint; detached controls have no layout/hit area.
    private func arrange(_ child: UIView?, in stack: UIStackView?, visible: Bool, index: Int? = nil) {
        guard let child, let stack else { return }
        let installed = stack.arrangedSubviews.contains(where: { $0 === child })
        if visible && !installed {
            if let index { stack.insertArrangedSubview(child, at: index) }
            else { stack.addArrangedSubview(child) }
        } else if !visible && installed {
            stack.removeArrangedSubview(child); child.removeFromSuperview()
        }
    }

    private func endLookNameInput() {
        lookNameTicket = nil; lookNameRecord = nil
        lookNameField?.resignFirstResponder()
    }

    func textFieldDidBeginEditing(_ textField: UITextField) {
        guard textField === lookNameField, looksExpanded else { return }
        lookNameTicket = ticket; lookNameRecord = shelfRecord
    }
    func textFieldDidEndEditing(_ textField: UITextField) {
        guard textField === lookNameField else { return }
        lookNameTicket = nil; lookNameRecord = nil
    }
    func textField(_ textField: UITextField, shouldChangeCharactersIn range: NSRange, replacementString string: String) -> Bool {
        guard textField === lookNameField, looksExpanded, lookNameTicket == ticket, ticket != nil,
              lookNameRecord == shelfRecord, shelfRecord != nil,
              let old = textField.text, let r = Range(range,in:old) else { return false }
        return old.replacingCharacters(in: r,with:string).utf16.count <= 100
    }
    @objc private func lookNameChanged() {
        guard looksExpanded, lookNameTicket == ticket, ticket != nil,
              lookNameRecord == shelfRecord, shelfRecord != nil, let text = lookNameField?.text else { return }
        lookNameDraft = text; lookMessage = ""; lookStatus?.text = ""
        // A held Save must not capture a newer name or delete intent.
        contacts.removeAll(keepingCapacity: true)
    }
    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        guard textField === lookNameField, looksExpanded, let token = lookNameTicket,
              lookNameRecord == shelfRecord else { return false }
        perform(.lookSave, using: token)
        return false
    }

    private func refreshShelf() {
        guard let area = lookArea else { return }
        // Every shelf mutation retires old touch-down ownership, even if
        // the body ticket itself didn't change (Save/Keep/Delete/close).
        contacts.removeAll(keepingCapacity: true)
        endLookNameInput()
        arrange(area, in: lookContainer, visible: looksExpanded)
        let rows = shelfRecord?.rows ?? []
        let caption = looksExpanded ? "Saved looks  \(rows.count) / \(NativeBodyLookBook.maximumLooks)" : "Saved looks"
        var config = lookToggle?.configuration; config?.title = caption
        lookToggle?.configuration = config
        lookToggle?.accessibilityValue = looksExpanded ? "Expanded" : "Collapsed"
        lookNameField?.text = lookNameDraft
        let canSave = looksExpanded && shelfRecord != nil && rows.count < NativeBodyLookBook.maximumLooks
        lookSaveButton?.isEnabled = canSave; lookNameField?.isEnabled = canSave
        lookNameField?.placeholder = canSave ? "Look name" : "Shelf full"
        for (i,b) in lookRowButtons.enumerated() {
            guard rows.indices.contains(i) else {
                arrange(b, in: lookRowStack, visible: false)
                b.isEnabled = false; b.isSelected = false
                b.accessibilityTraits.remove(.selected); continue
            }
            let row = rows[i]
            arrange(b, in: lookRowStack, visible: true)
            b.isEnabled = true
            var cfg = b.configuration; cfg?.title = row.name; b.configuration = cfg
            b.accessibilityLabel = row.name
            b.isSelected = selectedLook?.row == row
            if b.isSelected { b.accessibilityTraits.insert(.selected) }
            else { b.accessibilityTraits.remove(.selected) }
        }
        let messageIndex = lookStatus.flatMap { message in area.arrangedSubviews.firstIndex(where: { $0 === message }) }
        arrange(lookTools, in: area, visible: selectedLook != nil, index: messageIndex)
        arrange(lookConfirmGroup, in: lookTools, visible: pendingDelete != nil)
        lookDeleteButton?.isEnabled = pendingDelete == nil
        lookDetails?.text = selectedLook.map { selected in
            ZxcBodyBoardCatalog.rows.map { row in
                let part = selected.row.kit.part(at: row.slot)
                return row.title + ": " + (row.choices.first(where: { $0.id == part })?.title ?? "Unavailable")
            }.joined(separator: " · ")
        }
        lookWarning?.text = pendingDelete.map { "Delete “\($0.selection.row.name)” from this car? The equipped kit stays on." }
        lookStatus?.text = lookMessage
    }

    private func clearShelfAfterManualEdit() {
        selectedLook = nil; pendingDelete = nil; shelfRecord = nil
        looksExpanded = false; lookNameDraft = ""; lookMessage = ""
        refreshShelf()
    }

    private func validated(_ selected: SelectedLook, shelf: NativeBodyLookShelfStore) throws -> NativeBodyLook {
        let row = try shelf.look(rowID: selected.row.id, in: selected.record)
        guard row == selected.row else { throw NativeGarageStoreError.conflict }
        return row
    }

    private func performShelf(_ cmd: Command, using token: NativeGarageEditSession.View) throws {
        guard let shelf, let readEquipped else { throw Failure.incompleteShelfOwner }
        if case .looksToggle = cmd {
            if looksExpanded {
                // End restores the exact former draft *including Stock spare*,
                // using the body session owner; never reconstruct from a code.
                if token.isLookPreview {
                    let next = try session.endLookPreview(using: token)
                    ticket = next; refresh(next)
                }
                clearShelfAfterManualEdit()
            } else {
                guard !token.isLookPreview else { throw NativeGarageEditError.staleView }
                let loaded = try shelf.load(vehicleID: token.vehicleID)
                guard loaded.vehicleID == token.vehicleID else { throw NativeGarageStoreError.invalidRecord }
                shelfRecord = loaded; looksExpanded = true; lookMessage = ""
                refreshShelf()
            }
            return
        }
        guard looksExpanded, let record = shelfRecord, record.vehicleID == token.vehicleID
        else { throw NativeGarageEditError.staleView }
        switch cmd {
        case .lookSave:
            // Read the authoritative durable equipped value. A dirty named
            // preview (even if shown) must never be saved as equipped.
            let descriptor = try readEquipped()
            guard descriptor.vehicleID == token.vehicleID, descriptor.equipped == token.equipped
            else { throw NativeGarageStoreError.conflict }
            let next = try shelf.append(name: lookNameDraft, equipped: descriptor, replacing: record)
            // Appending is our own checked change; retain selected preview only
            // if the exact original row survived. Any old Delete is invalid.
            if let selected = selectedLook, next.rows.contains(selected.row) {
                selectedLook = SelectedLook(record: next, row: selected.row)
            }
            shelfRecord = next; pendingDelete = nil; lookNameDraft = ""
            lookMessage = "Saved equipped body kit."
        case let .lookRow(index):
            guard record.rows.indices.contains(index) else { throw NativeGarageEditError.staleView }
            let selected = SelectedLook(record: record, row: record.rows[index])
            let row = try validated(selected, shelf: shelf)
            let next = try session.previewLook(row, using: token)
            ticket = next; selectedLook = selected; pendingDelete = nil
            lookMessage = "Preview only. Apply changes the body parts, not paint or tuning."
            refresh(next)
        case .lookEnd:
            guard selectedLook != nil, token.isLookPreview else { throw NativeGarageEditError.staleView }
            let next = try session.endLookPreview(using: token)
            ticket = next; selectedLook = nil; pendingDelete = nil
            lookMessage = "Showing the previous body draft."
            refresh(next)
        case .lookDelete:
            guard let selected = selectedLook, selected.record == record, token.isLookPreview
            else { throw NativeGarageEditError.staleView }
            _ = try validated(selected, shelf: shelf)
            pendingDelete = DeleteIntent(selection: selected, ticket: token)
        case .lookKeep:
            guard let pending = pendingDelete, pending.ticket == token, pending.selection == selectedLook
            else { throw NativeGarageEditError.staleView }
            pendingDelete = nil
        case .lookConfirmDelete:
            guard let pending = pendingDelete, pending.ticket == token,
                  pending.selection == selectedLook, pending.selection.record == record, token.isLookPreview
            else { throw NativeGarageEditError.staleView }
            let row = try validated(pending.selection, shelf: shelf)
            // Restore the valid prior manual draft first. A refusal here
            // must NOT delete a named row. If storage subsequently refuses,
            // the prior draft remains visible and the row remains durable.
            let next = try session.endLookPreview(using: token)
            ticket = next; selectedLook = nil; pendingDelete = nil
            lookMessage = "Showing the previous body draft."
            refresh(next); refreshShelf()
            shelfRecord = try shelf.delete(rowID: row.id, replacing: record)
            lookMessage = "Deleted “\(row.name)”."
        default: throw NativeGarageEditError.invalidChoice
        }
        refreshShelf()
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
        endLookNameInput()
        selectedLook = nil; pendingDelete = nil; shelfRecord = nil
        willMove(toParent: nil)
        viewIfLoaded?.removeFromSuperview()
        removeFromParent()
    }
}
