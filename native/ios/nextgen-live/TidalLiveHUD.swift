import UIKit

@MainActor private enum TidalInk {
    static let asphalt = UIColor(red:20/255,green:27/255,blue:31/255,alpha:0.9)
    static let paper = UIColor(red:242/255,green:235/255,blue:215/255,alpha:1)
    static let ember = UIColor(red:1,green:171/255,blue:106/255,alpha:1)
    static let pencil = UIColor(red:170/255,green:184/255,blue:181/255,alpha:1)
    static let mint = UIColor(red:103/255,green:1,blue:235/255,alpha:1)
}

/// Native projection of the existing PS/gamepad seatGauge (split-view.js,
/// split.css). Speed, KM/H unit, outlined forward/reverse gear and nitro strip.
/// Its identity and central space are separate from Route Folio actions.
@MainActor private final class TidalSeatGauge: UIView {
    private let speed = UILabel(), unit = UILabel(), gear = UILabel()
    private let track = UIView(), fill = UIView()
    private var reading: TidalHUDReading?
    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .clear
        isUserInteractionEnabled = false
        isAccessibilityElement = true
        accessibilityLabel = "Speed, gear and nitro"
        accessibilityTraits = [.updatesFrequently]
        for l in [speed,unit,gear] {
            l.textColor = .white
            l.textAlignment = .center
            l.adjustsFontSizeToFitWidth = true
            l.minimumScaleFactor = 0.62
            addSubview(l)
        }
        configureScale(1)
        speed.textAlignment = .right
        speed.layer.shadowOpacity = 0.9
        speed.layer.shadowRadius = 2
        speed.layer.shadowOffset = CGSize(width:0,height:1)
        unit.text = "KM/H"; unit.textColor = TidalInk.mint
        gear.backgroundColor = UIColor(red:25/255,green:9/255,blue:51/255,alpha:0.75)
        gear.layer.borderColor = UIColor.white.withAlphaComponent(0.58).cgColor
        gear.layer.borderWidth = 1; gear.layer.cornerRadius = 6
        gear.layer.maskedCorners = [.layerMinXMinYCorner,.layerMaxXMaxYCorner]
        track.backgroundColor = UIColor(red:29/255,green:18/255,blue:55/255,alpha:1)
        fill.backgroundColor = TidalInk.mint; track.layer.cornerRadius = 2; track.clipsToBounds = true
        addSubview(track); track.addSubview(fill)
        speed.text = "–"; gear.text = "–"
    }
    required init?(coder: NSCoder) { nil }
    func configureScale(_ f:CGFloat) {
        let base = UIFont.monospacedDigitSystemFont(ofSize:34*f,weight:.bold)
        speed.font = base.fontDescriptor.withSymbolicTraits([.traitBold,.traitItalic]).map {
            UIFont(descriptor:$0,size:34*f)
        } ?? base
        unit.font = .boldSystemFont(ofSize:11*f)
        gear.font = .monospacedDigitSystemFont(ofSize:16*f,weight:.bold)
        setNeedsLayout()
    }
    override func layoutSubviews() {
        super.layoutSubviews()
        let w = bounds.width, f = bounds.height/49
        let gw: CGFloat = (w >= 132*f ? 30 : 23)*f, uw: CGFloat = (w >= 132*f ? 35 : 28)*f
        gear.frame = CGRect(x:w-gw-2*f,y:9*f,width:gw,height:25*f)
        unit.frame = CGRect(x:gear.frame.minX-uw-3*f,y:18*f,width:uw,height:17*f)
        speed.frame = CGRect(x:0,y:0,width:max(1,unit.frame.minX-3*f),height:38*f)
        track.frame = CGRect(x:2*f,y:42*f,width:max(0,w-4*f),height:4*f)
        updateTank()
    }
    private func updateTank() {
        fill.frame = CGRect(x:0,y:0,width:track.bounds.width * CGFloat(reading?.tankPercent ?? 0)/100,height:track.bounds.height)
    }
    func apply(_ value: TidalHUDReading) {
        guard reading != value else { return }
        let old = reading; reading = value
        if old?.kmh != value.kmh { speed.text = String(value.kmh) }
        if old?.reverse != value.reverse || old?.gear != value.gear {
            gear.text = value.reverse ? "R" : String(value.gear)
        }
        if old?.tankPercent != value.tankPercent { updateTank() }
    }
    override var accessibilityValue: String? {
        get {
            guard let v = reading else { return nil }
            let g = v.reverse ? "reverse" : String(v.gear)
            return "\(v.kmh) kilometres per hour, gear \(g), nitro \(v.tankPercent) percent"
        }
        set { super.accessibilityValue = newValue }
    }
}

@MainActor private final class TidalDrivePad: UIView {
    let control: NativeArrowControl
    weak var owner: TidalLiveHUD?
    private let label = UILabel()
    private let arrow = CAShapeLayer()
    private var pressed = false
    private var scale:CGFloat = 1
    init(_ c: NativeArrowControl, name: String, caption: String) {
        control = c
        super.init(frame: .zero)
        isMultipleTouchEnabled = true; isExclusiveTouch = false
        isAccessibilityElement = true; accessibilityTraits = [.button]; accessibilityLabel = name
        accessibilityHint = "Hold while driving. With VoiceOver, double-tap for one command."
        label.text = caption; label.font = .systemFont(ofSize:13,weight:.semibold)
        label.textAlignment = .center; label.textColor = TidalInk.paper
        label.adjustsFontSizeToFitWidth = true; label.minimumScaleFactor = 0.75
        label.isUserInteractionEnabled = false; addSubview(label)
        backgroundColor = TidalInk.asphalt
        layer.borderWidth = 1; layer.borderColor = TidalInk.pencil.withAlphaComponent(0.8).cgColor
        layer.cornerRadius = 7; layer.maskedCorners = [.layerMinXMinYCorner,.layerMaxXMaxYCorner]
        arrow.fillColor = nil
        arrow.strokeColor = TidalInk.paper.cgColor; arrow.lineWidth = 2.5
        arrow.lineJoin = .round; arrow.lineCap = .round
        if c == .left || c == .right { layer.addSublayer(arrow) }
    }
    required init?(coder:NSCoder) { nil }
    func configureScale(_ f:CGFloat) {
        scale = f
        label.font = .systemFont(ofSize:13*f,weight:.semibold)
        setNeedsLayout()
    }
    override func layoutSubviews() {
        super.layoutSubviews()
        label.frame = bounds.insetBy(dx:2,dy:1)
        if control == .left || control == .right {
            let sign: CGFloat = control == .left ? -1 : 1
            let x = bounds.midX, y = bounds.midY
            let p = UIBezierPath()
            p.move(to:CGPoint(x:x-7*sign*scale,y:y-9*scale))
            p.addLine(to:CGPoint(x:x+5*sign*scale,y:y))
            p.addLine(to:CGPoint(x:x-7*sign*scale,y:y+9*scale))
            CATransaction.begin(); CATransaction.setDisableActions(true)
            arrow.frame = bounds; arrow.path = p.cgPath; arrow.lineWidth = 2.5*scale; CATransaction.commit()
        }
    }
    func showPressed(_ now: Bool) {
        guard pressed != now else { return }
        pressed = now
        backgroundColor = now ? UIColor(red:80/255,green:53/255,blue:32/255,alpha:0.95) : TidalInk.asphalt
        layer.borderColor = (now ? TidalInk.ember : TidalInk.pencil).cgColor
    }
    override func touchesBegan(_ touches:Set<UITouch>,with event:UIEvent?) {
        owner?.route(touches, phase:.began, origin:control)
    }
    override func touchesMoved(_ touches:Set<UITouch>,with event:UIEvent?) {
        owner?.route(touches, phase:.moved, origin:control)
    }
    override func touchesEnded(_ touches:Set<UITouch>,with event:UIEvent?) {
        owner?.route(touches, phase:.ended, origin:control)
    }
    override func touchesCancelled(_ touches:Set<UITouch>,with event:UIEvent?) {
        owner?.route(touches, phase:.cancelled, origin:control)
    }
    override func accessibilityActivate() -> Bool { owner?.accessPulse(self) ?? false }
}

@MainActor final class TidalLiveHUD: UIView {
    var onUserMenu: (() -> Void)?
    var onRecover: (() -> Void)?
    /// Sample ONLY when the stage consumes a command. Rendering must not consume
    /// short taps. The immutable result is owned by that stage transaction.
    var command: PassAssistCommand {
        let c = input.sample()
        if !virtualReceipts.isEmpty {
            for id in virtualReceipts { input.end(id,terminal:.ended,at:.init(x:0,y:0)) }
            virtualReceipts.removeAll(keepingCapacity:true)
            refreshHighlights()
        }
        return c
    }
    private var input = TidalHUDInput<ObjectIdentifier>()
    private var virtualReceipts = Set<ObjectIdentifier>()
    private var pads: [NativeArrowControl:TidalDrivePad] = [:]
    private let menu = UIButton(type:.system), recover = UIButton(type:.system), legend = UILabel()
    var onCopyLog:(()->Void)?
    private let gauge = TidalSeatGauge()
    private var layout: TidalHUDLayout?
    private var measuredSafe: CGRect?
    private var interfacePercent = 100
    private var requestedDriving = false, requestedRecovery = false, focusAvailable = true, retired = false
    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .clear; isOpaque = false
        isMultipleTouchEnabled = true; isExclusiveTouch = false
        for (c,n,s) in [(NativeArrowControl.left,"Steer left",""),(.right,"Steer right",""),
                        (.gas,"Accelerate","Gas"),(.brake,"Brake","Brake"),
                        (.handbrake,"Handbrake","E-brake"),(.nitro,"Nitro","Nitro")] {
            let p = TidalDrivePad(c,name:n,caption:s)
            p.accessibilityIdentifier = "tidal.drive." + c.rawValue
            p.owner = self; pads[c] = p; addSubview(p)
        }
        configure(menu,"Menu",#selector(userMenu),"tidal.menu")
        configure(recover,"Recover",#selector(userRecover),"tidal.recover")
        legend.font = .systemFont(ofSize:13,weight:.medium)
        legend.textColor = TidalInk.paper; legend.backgroundColor = TidalInk.asphalt
        legend.textAlignment = .center; legend.numberOfLines = 2; legend.lineBreakMode = .byTruncatingTail
        legend.text = "Tidal Switchyard"; legend.accessibilityIdentifier = "tidal.status"
        legend.isUserInteractionEnabled=true
        legend.accessibilityHint="Hold to copy local diagnostics"
        legend.addGestureRecognizer(UILongPressGestureRecognizer(target:self,action:#selector(copyLocalLog(_:))))
        legend.accessibilityCustomActions=[UIAccessibilityCustomAction(name:"Copy diagnostics",target:self,selector:#selector(copyAccessibleLog))]
        gauge.accessibilityIdentifier = "tidal.gauge"
        addSubview(legend); addSubview(gauge)
        let nc = NotificationCenter.default
        for name in [UIApplication.willResignActiveNotification, UIApplication.didEnterBackgroundNotification,
                     UIScene.willDeactivateNotification, UIScene.didEnterBackgroundNotification] {
            nc.addObserver(self,selector:#selector(focusLost(_:)),name:name,object:nil)
        }
        for name in [UIApplication.didBecomeActiveNotification, UIScene.didActivateNotification] {
            nc.addObserver(self,selector:#selector(focusRestored(_:)),name:name,object:nil)
        }
        refreshAvailability()
    }
    required init?(coder: NSCoder) { nil }
    private func configure(_ b:UIButton,_ title:String,_ action:Selector,_ id:String) {
        b.setTitle(title,for:.normal); b.setTitleColor(TidalInk.paper,for:.normal)
        b.titleLabel?.font = .systemFont(ofSize:13,weight:.semibold)
        b.titleLabel?.adjustsFontSizeToFitWidth = true
        b.titleLabel?.minimumScaleFactor = 0.75
        b.backgroundColor = TidalInk.asphalt; b.layer.cornerRadius = 4
        b.layer.borderWidth = 1; b.layer.borderColor = TidalInk.pencil.cgColor
        b.accessibilityIdentifier = id
        b.addTarget(self,action:action,for:.touchUpInside); addSubview(b)
    }
    func render(_ snapshot:TidalSportSession.Snapshot, status:String? = nil) {
        guard !retired else { return }
        gauge.apply(.init(metresPerSecond:snapshot.speed,gear:snapshot.controls.drivetrain.gear,
                          reverse:snapshot.reverse,tank:snapshot.controls.assists.tank))
        if let status { showStatus(status) }
    }
    /// Real owner may describe loading/failure without fabricating a vehicle snapshot.
    func showStatus(_ status:String) {
        guard !retired else { return }
        if legend.text != status { legend.text = status }
    }
    @discardableResult func configureScale(_ percent:Int) -> Bool {
        guard !retired, NativeSoloSettings.interfaceChoices.contains(percent) else { return false }
        guard percent != interfacePercent else { return true }
        interfacePercent = percent
        let f = CGFloat(percent)/100
        cancelInput()
        for p in pads.values { p.configureScale(f) }
        for b in [menu,recover] { b.titleLabel?.font = .systemFont(ofSize:13*f,weight:.semibold) }
        legend.font = .systemFont(ofSize:13*f,weight:.medium)
        gauge.configureScale(f)
        measuredSafe = nil
        setNeedsLayout(); layoutIfNeeded()
        return true
    }
    func setDrivingEnabled(_ enabled:Bool) {
        guard !retired else { return }
        requestedDriving = enabled; refreshAvailability()
    }
    func setRecoveryEnabled(_ enabled:Bool) {
        guard !retired else{return};requestedRecovery=enabled;refreshAvailability()
    }
    func cancelInput() {
        input.cancel(); virtualReceipts.removeAll(keepingCapacity:true); refreshHighlights()
    }
    func retire() {
        guard !retired else { return }
        retired = true; requestedDriving = false; requestedRecovery = false
        refreshAvailability(); cancelInput()
        NotificationCenter.default.removeObserver(self)
        onUserMenu = nil; onRecover = nil; onCopyLog=nil; isHidden = true
    }
    override func didMoveToWindow() {
        super.didMoveToWindow()
        cancelInput()
        focusAvailable = activeScene()
        refreshAvailability()
    }
    private func activeScene() -> Bool {
        guard let w = window else { return false }
        return w.windowScene?.activationState == .foregroundActive ||
               (w.windowScene == nil && UIApplication.shared.applicationState == .active)
    }
    private func matchesScene(_ n:Notification) -> Bool {
        guard let s = n.object as? UIScene else { return true }
        return s === window?.windowScene
    }
    @objc private func focusLost(_ n:Notification) {
        guard !retired, matchesScene(n) else { return }
        focusAvailable = false; refreshAvailability(); cancelInput()
    }
    @objc private func focusRestored(_ n:Notification) {
        guard !retired, matchesScene(n) else { return }
        focusAvailable = activeScene(); refreshAvailability()
    }
    private func refreshAvailability() {
        let availability=TidalHUDActionAvailability(attached:window != nil,focused:focusAvailable,laidOut:layout != nil,retired:retired,drivingRequested:requestedDriving,recoveryRequested:requestedRecovery)
        let drive=availability.drive
        input.setEnabled(drive)
        if !drive { virtualReceipts.removeAll(keepingCapacity:true) }
        for p in pads.values {
            p.isUserInteractionEnabled = drive; p.alpha = drive ? 1 : 0.45
            p.accessibilityElementsHidden = !drive
        }
        recover.isEnabled = availability.recover; recover.alpha = availability.recover ? 1 : 0.45
        menu.isEnabled = !retired
        refreshHighlights()
    }
    private func refreshHighlights() {
        for (c,p) in pads { p.showPressed(input.pressed(c)) }
    }
    @objc private func copyLocalLog(_ sender:UILongPressGestureRecognizer){if sender.state == .began && !retired{onCopyLog?()}}
    @objc private func copyAccessibleLog()->Bool {guard !retired,onCopyLog != nil else{return false};onCopyLog?();return true}
    @objc private func userMenu() {
        guard !retired else { return }
        cancelInput(); onUserMenu?()
    }
    @objc private func userRecover() {
        guard recover.isEnabled, !retired else { return }
        cancelInput(); onRecover?()
    }
    fileprivate func route(_ touches:Set<UITouch>, phase:UITouch.Phase, origin:NativeArrowControl) {
        guard input.enabled, let layout else { return }
        for touch in touches {
            let id = ObjectIdentifier(touch), pt = touch.location(in:self)
            let p = NativeInputPoint(x:Double(pt.x),y:Double(pt.y))
            switch phase {
            case .began: input.begin(id,origin,p)
            case .moved: input.move(id,p,over:layout.pads.first(where: { $0.value.contains(pt) })?.key)
            case .ended,.cancelled: input.end(id,terminal:phase == .ended ? .ended : .cancelled,at:p)
            default: break
            }
        }
        refreshHighlights()
    }
    fileprivate func accessPulse(_ pad:TidalDrivePad) -> Bool {
        guard input.enabled, !retired else { return false }
        let id = ObjectIdentifier(pad)
        guard !virtualReceipts.contains(id) else { return false }
        guard input.begin(id,pad.control,.init(x:Double(pad.frame.midX),y:Double(pad.frame.midY))) else { return false }
        virtualReceipts.insert(id); refreshHighlights(); return true
    }
    override func layoutSubviews() {
        super.layoutSubviews()
        let safe = safeAreaLayoutGuide.layoutFrame
        guard measuredSafe != safe else { return }
        measuredSafe = safe
        let next = TidalHUDLayout.make(safe:safe,interfaceScale:interfacePercent)
        if layout != next { cancelInput(); layout = next; refreshAvailability() }
        let unavailable = next == nil
        for (c,p) in pads { p.isHidden = unavailable; if let f = next?.pads[c] { p.frame = f } }
        gauge.isHidden = unavailable; recover.isHidden = unavailable
        if let m = next {
            legend.isHidden = false
            menu.frame = m.menu; recover.frame = m.recover; gauge.frame = m.gauge; legend.frame = m.legend
        } else {
            // Even a refused/portrait/zero-safe-area layout must leave a way back.
            let f = CGFloat(interfacePercent)/100
            menu.frame = CGRect(x:safe.minX+6,y:safe.minY+6,width:72*f,height:max(44,44*f))
            let available = min(240*f,safe.maxX-menu.frame.maxX-14)
            if available >= 100 {
                let candidate = CGRect(x:menu.frame.maxX+8,y:menu.frame.minY,width:available,height:max(40,40*f))
                legend.isHidden = !safe.contains(candidate)
                if !legend.isHidden { legend.frame = candidate }
            } else { legend.isHidden = true }
        }
    }
    override func hitTest(_ point:CGPoint,with event:UIEvent?) -> UIView? {
        let hit = super.hitTest(point,with:event)
        return hit === self ? nil : hit
    }
}
