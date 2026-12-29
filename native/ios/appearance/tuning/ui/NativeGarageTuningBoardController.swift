import UIKit

@MainActor private final class GarageWorkshopSlider: UISlider {
    var step: ((Int) -> Void)?
    override func accessibilityIncrement() { step?(1) }
    override func accessibilityDecrement() { step?(-1) }
}

/// Existing Native Lab child panel. Calculated configuration previews and
/// app-local future-drive value saves only. No live setup install, renderer,
/// presentation receipt, clock, camera, update loop or physics owner here.
@MainActor
final class NativeGarageTuningBoardController: UIViewController {
    enum Failure: Error { case alreadyOpen }
    enum Outcome { case saved(NativeGarageTuningRecord), cancelled }
    private enum Page: String, CaseIterable {
        case presets = "Presets", parts = "Parts", adjustments = "Adjustments"
    }
    private enum Command {
        case page(Page), group(GarageTuningGroup)
        case preset(TuningPreset), compound(TuningCompound), part(TuningPartSlot,TuningPartStage)
        case nudge(Int,Int), reset, save, cancel
    }
    private struct Contact {
        let epoch: UUID
        let token: NativeGarageTuningEditSession.View
    }
    private struct SliderContact {
        let index: Int
        let identity: ObjectIdentifier
        let contact: Contact
    }
    private struct HeldValue {
        let index, value: Int
        let preview: GarageTuningPreview
    }
    private struct ScalarRow {
        let index: Int
        let slider: GarageWorkshopSlider
        let readout: UILabel
        let less, more: UIButton
    }

    private let session: NativeGarageTuningEditSession
    private let stock: TuningSetup
    private let didFinish: (Outcome) -> Void
    private let didRefuse: (Error) -> Void
    private var ticket: NativeGarageTuningEditSession.View?
    private var epoch = UUID()
    private var buttonContacts: [ObjectIdentifier:Contact] = [:]
    private var sliderContact: SliderContact?
    private var held: HeldValue?
    private var dispatching = false
    private var page: Page = .presets, group: GarageTuningGroup = .tires
    private var controls: [(UIButton,Command)] = []
    private var commandByButton: [ObjectIdentifier:Command] = [:]
    private var scalarRows: [ScalarRow] = []
    private var partsNotes: [(TuningPartSlot, UILabel)] = []
    private weak var compoundNote: UILabel?
    private weak var presetHint: UILabel?
    private var summary = UILabel()
    private var status = UILabel()
    private var activePreset = UILabel()
    private var scroll = UIScrollView()
    private var body = UIStackView()
    private var presetPage: UIStackView?
    private var partsPage: UIStackView?
    private var adjustmentsPage: UIStackView?
    private var groupHost: UIStackView?
    private var groupViews: [GarageTuningGroup:UIStackView] = [:]
    private var parkedPage: UIView?
    private weak var activePageView: UIView?
    private weak var resetButton: UIButton?
    private weak var saveButton: UIButton?

    @discardableResult
    static func open(in parent: UIViewController, vehicleID: Int, session: NativeGarageTuningEditSession,
                     didFinish: @escaping (Outcome) -> Void = { _ in },
                     didRefuse: @escaping (Error) -> Void = { _ in }) throws -> NativeGarageTuningBoardController {
        guard !parent.children.contains(where: { $0 is NativeGarageTuningBoardController }) else { throw Failure.alreadyOpen }
        let stock = try NativeTuning.setup(vehicleID: vehicleID)
        let ticket = try session.open(vehicleID: vehicleID)
        let controller = NativeGarageTuningBoardController(session: session, stock: stock, ticket: ticket,
                                                           didFinish: didFinish, didRefuse: didRefuse)
        parent.addChild(controller)
        let panel = controller.view!
        parent.view.addSubview(panel)
        let safe = parent.view.safeAreaLayoutGuide
        panel.translatesAutoresizingMaskIntoConstraints = false
        let ratio = panel.widthAnchor.constraint(equalTo: safe.widthAnchor, multiplier: 0.62)
        ratio.priority = .defaultHigh
        let minimum = panel.widthAnchor.constraint(greaterThanOrEqualToConstant: 300)
        minimum.priority = UILayoutPriority(751)
        NSLayoutConstraint.activate([ratio, minimum, panel.widthAnchor.constraint(lessThanOrEqualTo: safe.widthAnchor),
            panel.widthAnchor.constraint(lessThanOrEqualToConstant: 650),
            panel.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            panel.topAnchor.constraint(equalTo: safe.topAnchor), panel.bottomAnchor.constraint(equalTo: safe.bottomAnchor)])
        controller.didMove(toParent: parent)
        return controller
    }

    private init(session: NativeGarageTuningEditSession, stock: TuningSetup, ticket: NativeGarageTuningEditSession.View,
                 didFinish: @escaping (Outcome) -> Void, didRefuse: @escaping (Error) -> Void) {
        self.session = session; self.stock = stock; self.ticket = ticket
        self.didFinish = didFinish; self.didRefuse = didRefuse
        super.init(nibName: nil, bundle: nil)
    }
    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("Use open(in:vehicleID:session:)") }

    override func loadView() {
        invalidateContacts()
        controls.removeAll(); commandByButton.removeAll(); scalarRows.removeAll(); partsNotes.removeAll()
        presetPage = nil; partsPage = nil; adjustmentsPage = nil
        groupHost = nil; groupViews.removeAll(); parkedPage = nil; activePageView = nil
        let panel = UIView()
        panel.backgroundColor = UIColor(red: 0.06, green: 0.065, blue: 0.10, alpha: 1)
        panel.layer.cornerRadius = 12; panel.clipsToBounds = true
        panel.accessibilityIdentifier = "garage.tuning.board"
        view = panel
        let title = heading(stock.name + "  /  Tuning")
        let reset = button("Reset tune", .reset, id: "garage.tuning.reset", voice: "Reset mechanical tune")
        resetButton = reset
        let top = stack(.horizontal, gap: 5, items: [title,reset])
        status = label("", .caption1); status.accessibilityIdentifier = "garage.tuning.status"
        let nav = equalRow(Page.allCases.map { p in
            button(p.rawValue,.page(p),id:"garage.tuning.page."+p.rawValue.lowercased(),voice:p.rawValue)
        })
        scroll = UIScrollView()
        scroll.isDirectionalLockEnabled = true; scroll.showsHorizontalScrollIndicator = false
        scroll.accessibilityIdentifier = "garage.tuning.rows"
        body = stack(.vertical,gap:6,items:[])
        body.translatesAutoresizingMaskIntoConstraints = false
        scroll.addSubview(body)
        let c = scroll.contentLayoutGuide, f = scroll.frameLayoutGuide
        NSLayoutConstraint.activate([body.leadingAnchor.constraint(equalTo: c.leadingAnchor),
            body.trailingAnchor.constraint(equalTo: c.trailingAnchor), body.topAnchor.constraint(equalTo: c.topAnchor),
            body.bottomAnchor.constraint(equalTo: c.bottomAnchor), body.widthAnchor.constraint(equalTo: f.widthAnchor)])
        summary = label("", .footnote); summary.accessibilityIdentifier = "garage.tuning.calculated"
        activePreset = label("", .footnote); activePreset.accessibilityIdentifier = "garage.tuning.activePreset"
        body.addArrangedSubview(activePreset)
        body.addArrangedSubview(heading("Calculated setup · compare with stock"))
        body.addArrangedSubview(summary)
        body.addArrangedSubview(label("Estimated setup values only, not a measured or installed configuration.", .caption1))
        let cancel = button("Cancel",.cancel,id:"garage.tuning.cancel",voice:"Cancel unsaved setup changes")
        cancel.widthAnchor.constraint(greaterThanOrEqualToConstant: 82).isActive = true
        let save = button("Save setup for future qualifying drive",.save,id:"garage.tuning.save",
                          voice:"Save setup for future qualifying drive, not install it now")
        saveButton = save
        let footer = stack(.horizontal,gap:6,items:[cancel,save])
        let content = stack(.vertical,gap:6,items:[top,status,nav,scroll,footer])
        content.translatesAutoresizingMaskIntoConstraints = false
        panel.addSubview(content)
        NSLayoutConstraint.activate([content.leadingAnchor.constraint(equalTo:panel.leadingAnchor,constant:8),
            content.trailingAnchor.constraint(equalTo:panel.trailingAnchor,constant:-8),
            content.topAnchor.constraint(equalTo:panel.topAnchor,constant:8),
            content.bottomAnchor.constraint(equalTo:panel.bottomAnchor,constant:-8)])
        installCurrentPage()
        repaint()
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        NotificationCenter.default.removeObserver(self, name:UIApplication.willResignActiveNotification,object:nil)
        NotificationCenter.default.addObserver(self, selector:#selector(suspendControls), name:UIApplication.willResignActiveNotification,object:nil)
    }
    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated); suspendControls()
    }
    deinit { NotificationCenter.default.removeObserver(self) }

    private func label(_ value: String, _ style: UIFont.TextStyle) -> UILabel {
        let l = UILabel(); l.text = value; l.textColor = .white
        l.numberOfLines = 0; l.font = .preferredFont(forTextStyle: style)
        l.adjustsFontForContentSizeCategory = true
        return l
    }
    private func heading(_ value: String) -> UILabel {
        let l = label(value,.headline); l.accessibilityTraits.insert(.header); return l
    }
    private func stack(_ axis: NSLayoutConstraint.Axis,gap:CGFloat,items:[UIView]) -> UIStackView {
        let s = UIStackView(arrangedSubviews:items); s.axis = axis; s.spacing = gap; return s
    }
    private func equalRow(_ items: [UIButton]) -> UIStackView {
        let s = stack(.horizontal,gap:4,items:items); s.distribution = .fillEqually; return s
    }
    private func chipRows(_ choices: [UIButton], width: Int) -> [UIStackView] {
        stride(from:0,to:choices.count,by:width).map { start in
            equalRow(Array(choices[start..<min(start+width,choices.count)]))
        }
    }
    private func button(_ title: String,_ command: Command,id:String,voice:String) -> UIButton {
        let b = UIButton(type:.system)
        var style = UIButton.Configuration.tinted()
        style.title = title; style.cornerStyle = .medium
        style.titleLineBreakMode = .byWordWrapping
        style.contentInsets = .init(top:5,leading:5,bottom:5,trailing:5)
        style.baseForegroundColor = .white
        style.baseBackgroundColor = UIColor(red:0.38,green:0.40,blue:0.57,alpha:1)
        b.configuration = style
        b.configurationUpdateHandler = { b in
            var config = b.configuration
            config?.baseBackgroundColor = b.isSelected ? .systemTeal : UIColor(red:0.38,green:0.40,blue:0.57,alpha:1)
            config?.baseForegroundColor = b.isEnabled ? .white : .lightGray
            b.configuration = config
        }
        NSLayoutConstraint.activate([b.widthAnchor.constraint(greaterThanOrEqualToConstant:44),
                                     b.heightAnchor.constraint(greaterThanOrEqualToConstant:44)])
        b.accessibilityIdentifier = id; b.accessibilityLabel = voice
        b.addTarget(self,action:#selector(buttonDown(_:)),for:.touchDown)
        b.addTarget(self,action:#selector(buttonCancel(_:)),for:[.touchCancel,.touchUpOutside])
        b.addTarget(self,action:#selector(buttonActivated(_:forEvent:)),for:.primaryActionTriggered)
        controls.append((b,command)); commandByButton[ObjectIdentifier(b)] = command
        return b
    }

    private func makePresets() -> UIStackView {
        if let presetPage { return presetPage }
        let s = stack(.vertical,gap:6,items:[heading("Garage presets")])
        let choices = GarageTuningCatalog.presets.filter { $0.key != .zxcRaw || ticket?.vehicleID == 31 }.map { p in
            button(p.title,.preset(p.key),id:"garage.tuning.preset."+p.key.rawValue,voice:p.title+" garage preset")
        }
        chipRows(choices,width:3).forEach { s.addArrangedSubview($0) }
        let hint = label("",.footnote); presetHint = hint
        s.addArrangedSubview(hint)
        s.addArrangedSubview(label("Quick presets change fine adjustments and retain your selected parts. Garage presets are not the Sport/Pro/Noobies driving modes.",.caption1))
        presetPage = s; return s
    }

    private func makeParts() -> UIStackView {
        if let partsPage { return partsPage }
        let s = stack(.vertical,gap:6,items:[heading(GarageTuningCatalog.compoundTitle),label(GarageTuningCatalog.compoundHelp,.caption1)])
        let choices = GarageTuningCatalog.compounds.map { p in
            button(p.title,.compound(p.key),id:"garage.tuning.compound."+p.key.rawValue,voice:p.title+" tyre compound")
        }
        chipRows(choices,width:3).forEach { s.addArrangedSubview($0) }
        let note = label("",.footnote); compoundNote = note; s.addArrangedSubview(note)
        for row in GarageTuningCatalog.parts {
            s.addArrangedSubview(heading(row.title)); s.addArrangedSubview(label(row.help,.caption1))
            let buttons = row.choices.map { p in
                button(p.title,.part(row.key,p.key),id:"garage.tuning.part."+row.key.rawValue+".\(p.key.rawValue)",voice:row.title+", "+p.title)
            }
            chipRows(buttons,width:2).forEach { s.addArrangedSubview($0) }
            let note = label("",.footnote); partsNotes.append((row.key,note)); s.addArrangedSubview(note)
        }
        partsPage = s; return s
    }

    private func makeAdjustments() -> UIStackView {
        if let adjustmentsPage { return adjustmentsPage }
        let choices = GarageTuningGroup.allCases.map { g in
            button(g.title,.group(g),id:"garage.tuning.group."+g.rawValue,voice:g.title+" adjustments")
        }
        let host = stack(.vertical,gap:6,items:[]); groupHost = host
        let rows = chipRows(choices,width:2)
        let s = stack(.vertical,gap:6,items:rows.map { $0 as UIView } + [host])
        adjustmentsPage = s; return s
    }

    private func installGroup() {
        guard let host = groupHost else { return }
        let child: UIStackView
        if let existing = groupViews[group] { child = existing }
        else {
            child = stack(.vertical,gap:6,items:[])
            for (index,spec) in GarageTuningCatalog.scalars.enumerated() where spec.group == group {
                child.addArrangedSubview(heading(spec.title))
                child.addArrangedSubview(label(spec.help,.caption1))
                let read = label("",.footnote); read.accessibilityIdentifier = "garage.tuning.value."+spec.key.id
                child.addArrangedSubview(read)
                let slider = GarageWorkshopSlider()
                slider.minimumValue = Float(spec.range.lowerBound); slider.maximumValue = Float(spec.range.upperBound)
                slider.isContinuous = true; slider.tag = index
                slider.accessibilityIdentifier = "garage.tuning.scalar."+spec.key.id
                slider.accessibilityLabel = spec.title
                slider.heightAnchor.constraint(greaterThanOrEqualToConstant:44).isActive = true
                slider.addTarget(self,action:#selector(sliderDown(_:)),for:.touchDown)
                slider.addTarget(self,action:#selector(sliderChanged(_:)),for:.valueChanged)
                slider.addTarget(self,action:#selector(sliderReleased(_:)),for:[.touchUpInside,.touchUpOutside])
                slider.addTarget(self,action:#selector(sliderCancelled(_:)),for:.touchCancel)
                slider.step = { [weak self,weak slider] delta in
                    guard let self,let slider,slider.isDescendant(of:self.view),slider.isEnabled else{return}
                    self.nudgeAccessible(index,delta:delta)
                }
                let less = button("−",.nudge(index,-1),id:"garage.tuning.minus."+spec.key.id,voice:"Decrease "+spec.title)
                let more = button("+",.nudge(index,1),id:"garage.tuning.plus."+spec.key.id,voice:"Increase "+spec.title)
                child.addArrangedSubview(stack(.horizontal,gap:5,items:[less,slider,more]))
                child.setNeedsLayout()
                scalarRows.append(.init(index:index,slider:slider,readout:read,less:less,more:more))
            }
            groupViews[group] = child
        }
        if host.arrangedSubviews.first !== child {
            for old in host.arrangedSubviews { host.removeArrangedSubview(old); old.removeFromSuperview() }
            host.addArrangedSubview(child)
        }
    }

    private func installCurrentPage() {
        guard let ticket else { return }
        let next: UIView
        if ticket.partsParked && page != .presets {
            if let parkedPage { next = parkedPage }
            else {
                let note = label("ZXC Raw uses the original stock build. Your selected parts and dials are parked. Select another garage preset to use or edit them.",.body)
                note.accessibilityIdentifier = "garage.tuning.rawParked"
                parkedPage = note; next = note
            }
        } else {
            switch page {
            case .presets: next = makePresets()
            case .parts: next = makeParts()
            case .adjustments: next = makeAdjustments(); installGroup()
            }
        }
        if activePageView !== next {
            if let old = activePageView { body.removeArrangedSubview(old); old.removeFromSuperview() }
            body.addArrangedSubview(next); activePageView = next
        }
    }

    private func repaint() {
        guard let ticket else { return }
        let draft = held?.preview.selection ?? ticket.draft
        let calculated = held?.preview.calculated ?? ticket.calculated
        let preset = GarageTuningCatalog.presets.first(where: { $0.key == draft.preset })
        activePreset.text = "Selected garage preset: "+(preset?.title ?? draft.preset.rawValue)
        summary.text = GarageTuningReadout.summary(calculated,stock:stock)
        presetHint?.text = preset?.help
        let dirty = draft != ticket.saved.selection
        status.text = sliderContact != nil ? "Provisional readout · release to keep draft" :
            dirty ? "Draft not saved or installed." : "Stored setup · not installed by this editor."
        if ticket.canUndoReset {
            var cfg = resetButton?.configuration; cfg?.title = "Undo reset"; resetButton?.configuration = cfg
            resetButton?.accessibilityLabel = "Undo mechanical reset"
        } else {
            var cfg = resetButton?.configuration; cfg?.title = "Reset tune"; resetButton?.configuration = cfg
            resetButton?.accessibilityLabel = "Reset mechanical tune"
        }
        resetButton?.isEnabled = ticket.canUndoReset || (try? TuningSelection()) != ticket.draft
        saveButton?.isEnabled = ticket.dirty && sliderContact == nil
        compoundNote?.text = GarageTuningCatalog.compounds.first(where:{ $0.key == GarageTuningReadout.compound(in:draft) })?.help
        for (slot,note) in partsNotes {
            let stage = GarageTuningReadout.part(slot,in:draft)
            if ticket.vehicleID == 32 && slot == .engine && stage == .three {
                note.text = "RAMANCHIK race powertrain swap: high-rev turbo, close ratios, limited-slip differential and wider drift rear tyres. Factory engines stay unchanged."
            } else {
                note.text = GarageTuningCatalog.parts.first(where:{ $0.key == slot })?.choices.first(where:{ $0.key == stage })?.help
            }
        }
        for (b,cmd) in controls {
            let selected: Bool
            switch cmd {
            case let .page(p): selected = p == page
            case let .group(g): selected = g == group
            case let .preset(p): selected = p == draft.preset
            case let .compound(c): selected = c == GarageTuningReadout.compound(in:draft); b.isEnabled = !ticket.partsParked
            case let .part(k,v): selected = v == GarageTuningReadout.part(k,in:draft); b.isEnabled = !ticket.partsParked
            default: continue
            }
            if b.isSelected != selected { b.isSelected = selected }
            if selected { b.accessibilityTraits.insert(.selected) } else { b.accessibilityTraits.remove(.selected) }
        }
        for row in scalarRows {
            let spec = GarageTuningCatalog.scalars[row.index], value = spec.key.value(in:draft)
            // While held, do not move the owning thumb underneath the finger.
            if sliderContact?.identity != ObjectIdentifier(row.slider) { row.slider.value = Float(value) }
            row.slider.isEnabled = !ticket.partsParked
            row.less.isEnabled = !ticket.partsParked && value > spec.range.lowerBound
            row.more.isEnabled = !ticket.partsParked && value < spec.range.upperBound
            let read = spec.key.readout(selection:draft,setup:calculated)
            row.readout.text = read
            row.slider.accessibilityValue = read
        }
    }

    private func invalidateContacts() {
        epoch = UUID()
        buttonContacts.removeAll(keepingCapacity:true)
        sliderContact = nil; held = nil
    }
    @objc private func suspendControls() {
        invalidateContacts()
        if isViewLoaded { repaint() }
    }

    private func commit(_ spec: GarageTuningScalarSpec,value:Int,using token:NativeGarageTuningEditSession.View) throws -> NativeGarageTuningEditSession.View {
        guard spec.range.contains(value) else { throw GarageTuningControlError.outOfRange }
        switch spec.key {
        case let .offset(key): return try session.previewOffset(key,value,using:token)
        case let .dial(key): return try session.previewDial(key,value,using:token)
        }
    }

    private func accepted(_ next: NativeGarageTuningEditSession.View) {
        ticket = next; invalidateContacts(); installCurrentPage(); repaint()
    }
    private func refused(_ error: Error) {
        invalidateContacts(); repaint()
        let message: String
        if (error as? NativeGarageTuningError) == .rawPartsParked { message = "Parts are parked in ZXC Raw. Select another preset." }
        else if (error as? NativeGarageTuningError) == .conflict { message = "Not saved. This car’s setup changed in another garage. Cancel to reload." }
        else if (error as? NativeGarageTuningError) == .staleEditor { message = "The editor changed. Cancel and reopen." }
        else { message = "Setup not changed or saved. Check the selection or storage." }
        status.text = message; UIAccessibility.post(notification:.announcement,argument:message); didRefuse(error)
    }

    @objc private func buttonDown(_ b: UIButton) {
        guard let ticket else { return }
        buttonContacts[ObjectIdentifier(b)] = Contact(epoch:epoch,token:ticket)
    }
    @objc private func buttonCancel(_ b: UIButton) { buttonContacts.removeValue(forKey:ObjectIdentifier(b)) }
    @objc private func buttonActivated(_ b: UIButton,forEvent event:UIEvent?) {
        guard let live = ticket,b.isDescendant(of:view),b.isEnabled,let cmd = commandByButton[ObjectIdentifier(b)] else { return }
        let captured = buttonContacts.removeValue(forKey:ObjectIdentifier(b))
        guard let contact = event?.type == .touches ? captured : (captured ?? Contact(epoch:epoch,token:live)),
              contact.epoch == epoch else { return }
        perform(cmd,using:contact)
    }
    private func perform(_ cmd:Command,using contact:Contact) {
        guard !dispatching,contact.epoch == epoch else { return }
        dispatching = true; defer { dispatching = false }
        let token = contact.token
        invalidateContacts()
        do {
            if !session.scopeEditable {
                if case .cancel = cmd {} else { throw NativeGarageTuningError.staleEditor }
            }
            switch cmd {
            case let .page(p): page = p; installCurrentPage(); repaint(); scroll.setContentOffset(.zero,animated:false)
            case let .group(g): group = g; installCurrentPage(); repaint(); scroll.setContentOffset(.zero,animated:false)
            case let .preset(p):
                if p == token.draft.preset { repaint(); return }
                accepted(try session.select(p,using:token))
            case let .compound(p):
                if p == GarageTuningReadout.compound(in:token.draft) { repaint(); return }
                accepted(try session.previewCompound(p,using:token))
            case let .part(k,v):
                if v == GarageTuningReadout.part(k,in:token.draft) { repaint(); return }
                accepted(try session.previewPart(k,v,using:token))
            case let .nudge(i,delta):
                let spec = GarageTuningCatalog.scalars[i], prior = spec.key.value(in:token.draft)
                let next = prior + delta
                guard spec.range.contains(next) else { repaint(); return }
                accepted(try commit(spec,value:next,using:token))
            case .reset: accepted(try session.resetOrUndo(using:token))
            case .save:
                let record = try session.saveForFutureDrive(using:token)
                detach(); didFinish(.saved(record))
            case .cancel:
                try session.cancel(using:token)
                detach(); didFinish(.cancelled)
            }
        } catch { refused(error) }
    }

    @objc private func sliderDown(_ control: GarageWorkshopSlider) {
        guard session.scopeEditable,!dispatching, sliderContact == nil,let ticket,!ticket.partsParked,
              control.isEnabled,control.isDescendant(of:view) else { return }
        buttonContacts.removeAll(keepingCapacity:true)
        sliderContact = .init(index:control.tag,identity:ObjectIdentifier(control),contact:.init(epoch:epoch,token:ticket))
        held = nil; repaint()
    }
    @objc private func sliderChanged(_ control: GarageWorkshopSlider) {
        // Only a captured physical gesture can stage a drag. VoiceOver uses
        // explicit increment/decrement and +/- buttons, not ambiguous late
        // valueChanged callbacks from a canceled tracking operation.
        guard session.scopeEditable,let own = sliderContact,own.identity == ObjectIdentifier(control),own.contact.epoch == epoch,
              control.isDescendant(of:view) else { repaint(); return }
        guard control.value.isFinite else { refused(GarageTuningControlError.outOfRange);return }
        let value = Int(control.value.rounded()), spec = GarageTuningCatalog.scalars[own.index], token = own.contact.token
        guard held?.value != value else { return }
        do {
            let p = try spec.proposal(in:token.draft,vehicleID:token.vehicleID,value:value)
            held = .init(index:own.index,value:value,preview:p)
            repaint()
        } catch { refused(error) }
    }
    @objc private func sliderReleased(_ control: GarageWorkshopSlider) {
        guard let own = sliderContact,own.identity == ObjectIdentifier(control),own.contact.epoch == epoch else { return }
        let staged = held,token = own.contact.token
        invalidateContacts()
        guard session.scopeEditable else { repaint(); return }
        guard let staged,staged.index == own.index,
              staged.preview.selection != token.draft else { repaint(); return }
        do { accepted(try commit(GarageTuningCatalog.scalars[own.index],value:staged.value,using:token)) }
        catch { refused(error) }
    }
    @objc private func sliderCancelled(_ control: GarageWorkshopSlider) {
        guard sliderContact?.identity == ObjectIdentifier(control) else { return }
        invalidateContacts(); repaint()
    }
    private func nudgeAccessible(_ index:Int,delta:Int) {
        guard session.scopeEditable,let ticket,!ticket.partsParked else { return }
        perform(.nudge(index,delta),using:.init(epoch:epoch,token:ticket))
    }

    func cancelAndClose() throws {
        guard let ticket else { return }
        try session.cancel(using:ticket)
        detach(); didFinish(.cancelled)
    }

    /// The actual scene owner is being destroyed. Cancel only this local
    /// unsaved value, without any done/resume callback into the dead owner.
    func abandonDestroyedScene() throws {
        guard let ticket else { return }
        try session.cancel(using:ticket)
        detach()
    }

    private func detach() {
        ticket = nil; invalidateContacts()
        willMove(toParent:nil); viewIfLoaded?.removeFromSuperview(); removeFromParent()
    }
}
