import UIKit
import UIKit.UIGestureRecognizerSubclass

// No timers, Metal calls, physics ticks, network or independent input state.
// A single main-thread owner attaches this surface only to a qualified
// offline lab, supplies the current opaque frame lease, and renders the
// reducer's actual lock state using present(...).
final class NativeArrowTouchSurface: UIView {
    private var buttons: [NativeArrowControl: ArrowTarget] = [:]
    private var layout: NativeArrowSurfaceLayout?
    private var layoutBounds: CGRect?
    private var binding: SurfaceDispatch?
    private weak var observedRoot: UIView?
    private var observer: ArrowTouchObserver?
    private var inputShownActive = false
    private var layoutUnavailable = false
    private var lockState = LockPresentation.off

    override init(frame: CGRect) {
        super.init(frame:frame)
        setup()
    }
    required init?(coder: NSCoder) {
        super.init(coder:coder)
        setup()
    }

    private func setup() {
        backgroundColor = .clear
        isOpaque = false
        isMultipleTouchEnabled = true
        isExclusiveTouch = false
        isAccessibilityElement = false
        accessibilityViewIsModal = false
        for control in NativeArrowControl.allCases {
            let item = ArrowTarget(control:control)
            item.isHidden = true
            addSubview(item)
            buttons[control] = item
        }
        accessibilityElements = NativeArrowControl.allCases.compactMap { buttons[$0] }
    }

    // Attach once, after installing this view into the actual common
    // ancestor of the controls AND the other HUD. Prefer z-order BELOW
    // unrelated sibling HUD. The observer passively sees their physical
    // sequences too, but never consumes their UIKit button actions.
    @discardableResult
    func attach<Lease: Equatable>(to root: UIView, handlers: NativeArrowSurfaceHandlers<Lease>) -> Bool {
        guard binding == nil, root !== self, isDescendant(of:root) else { return false }
        let dispatcher = BoundSurfaceDispatch(handlers:handlers)
        binding = dispatcher
        observedRoot = root
        let recognizer = ArrowTouchObserver(surface:self)
        observer = recognizer
        root.addGestureRecognizer(recognizer)
        let center = NotificationCenter.default
        center.addObserver(self,selector:#selector(appResigned),name:UIApplication.willResignActiveNotification,object:nil)
        center.addObserver(self,selector:#selector(appBackgrounded),name:UIApplication.didEnterBackgroundNotification,object:nil)
        center.addObserver(self,selector:#selector(sceneResigned(_:)),name:UIScene.willDeactivateNotification,object:nil)
        center.addObserver(self,selector:#selector(sceneBackgrounded(_:)),name:UIScene.didEnterBackgroundNotification,object:nil)
        updateTargetPresentation()
        return true
    }

    func detach() {
        guard let old = binding else { return }
        // Disconnect first, so UIKit reset or stale notification can't call
        // a former owner after reattachment. The captured owner gets exactly
        // this synchronous retirement signal, never a delayed task.
        binding = nil
        inputShownActive = false
        lockState = .off
        NotificationCenter.default.removeObserver(self)
        if let observer { observedRoot?.removeGestureRecognizer(observer) }
        observedRoot = nil
        observer = nil
        layout = nil; layoutBounds = nil; layoutUnavailable = false
        updateTargetPresentation()
        old.interrupt(.detached)
    }

    // All rectangles must be in THIS view's local logical-point space,
    // with actual attached-window safe margins. Include full visible
    // sibling plates/buttons (not only their labels), even if transparent.
    // Reserve a stable HUD envelope for changing text where possible.
    // Called after the real HUD layout; not on every frame or speed update.
    @discardableResult
    func updateLayout(safe: CGRect, occupied: [CGRect], heading: CGRect?) -> Bool {
        guard let next = NativeArrowSurfaceLayout.make(viewport:bounds,safe:safe,occupied:occupied,heading:heading) else {
            invalidateLayout(failClosed:true)
            return false
        }
        let changed = next != layout || bounds != layoutBounds
        if changed && layout != nil {
            binding?.layoutChanged(coordinatesInvalidated:true)
            if case .arming = lockState { lockState = .off }
        }
        layout = next; layoutBounds = bounds; layoutUnavailable = false
        if changed {
            for (control,target) in buttons {
                target.frame = next.frames[control] ?? .zero
            }
        }
        updateTargetPresentation()
        return true
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        // Catch a rotation/resize before the outer controller has supplied
        // new safe rectangles. Old geometry cannot continue capturing input.
        if let old = layoutBounds, old != bounds { invalidateLayout(failClosed:true) }
    }

    private func invalidateLayout(failClosed: Bool) {
        if layout != nil { binding?.layoutChanged(coordinatesInvalidated:true) }
        layout = nil; layoutBounds = nil
        if failClosed && !layoutUnavailable {
            layoutUnavailable = true
            interrupt(.layoutUnavailable)
        }
        updateTargetPresentation()
    }

    override func didMoveToSuperview() {
        super.didMoveToSuperview()
        if let observedRoot, !isDescendant(of:observedRoot) { detach() }
    }
    override func didMoveToWindow() {
        super.didMoveToWindow()
        if binding != nil && window == nil { detach() }
    }

    // Read-only actual reducer presentation. Throttle is never implied by
    // the local panel, and no UI update is allowed to create a touch/lease.
    // The owner may poll this with its bounded HUD refresh or on input/state
    // changes. UI text/progress is updated only when the displayed state changes.
    func present(acceptsInput: Bool, gasLocked: Bool, gasLockArming: Bool, gasLockProgress: Double) {
        let progress = gasLockProgress.isFinite ? min(1,max(0,gasLockProgress)) : 0
        let next: LockPresentation = gasLocked ? .on : gasLockArming ? .arming(Int((progress*10).rounded())) : .off
        if inputShownActive != acceptsInput || lockState != next {
            inputShownActive = acceptsInput; lockState = next
            updateTargetPresentation()
        }
    }

    // The stage calls focusLost on its own disappearance as well. This
    // independent process/scene safety net is loss-only; foregrounding alone
    // never rebinds receipts or resumes the live session. Duplicate lifecycle
    // notifications are benign idempotent loss edges to the bound owner.
    func interrupt(_ reason: NativeArrowSurfaceInterruption) {
        binding?.interrupt(reason)
        retirePresentation()
    }
    private func retirePresentation() {
        inputShownActive = false
        if case .arming = lockState { lockState = .off }
        updateTargetPresentation()
    }
    @objc private func appResigned() { interrupt(.focusLost) }
    @objc private func appBackgrounded() { interrupt(.backgrounded) }
    @objc private func sceneResigned(_ note: Notification) {
        if let scene = window?.windowScene, (note.object as? UIScene) === scene { interrupt(.focusLost) }
    }
    @objc private func sceneBackgrounded(_ note: Notification) {
        if let scene = window?.windowScene, (note.object as? UIScene) === scene { interrupt(.backgrounded) }
    }

    private var canRoute: Bool {
        guard inputShownActive, layout != nil, layoutBounds == bounds,
              let root = observedRoot, isDescendant(of:root), !isHidden, alpha >= 0.01,
              isUserInteractionEnabled, window != nil,
              UIApplication.shared.applicationState == .active,
              window?.windowScene?.activationState == .foregroundActive,
              let binding, binding.acceptsInput else { return false }
        return true
    }

    // Only actual seven certified rectangles hit. The transparent overlay
    // and spaces between buttons never grab a HUD, drag, pause or other
    // unrelated click/touch. Targets retain a fixed frame while held.
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        guard canRoute, let control = layout?.control(at:point), let target = buttons[control],
              !target.isHidden, target.isUserInteractionEnabled else { return nil }
        return target
    }

    fileprivate func control(of hit: UIView?) -> NativeArrowControl? {
        guard canRoute, let hit else { return nil }
        for (control,target) in buttons where hit === target || hit.isDescendant(of:target) { return control }
        return nil
    }
    fileprivate func control(over touch: UITouch, event: UIEvent) -> NativeArrowControl? {
        guard let root = observedRoot else { return nil }
        return control(of:root.hitTest(touch.location(in:root),with:event))
    }
    fileprivate func point(_ touch: UITouch) -> NativeInputPoint {
        let p = touch.location(in:self)
        return NativeInputPoint(x:Double(p.x),y:Double(p.y))
    }

    fileprivate func begin(_ touch: UITouch, observedBy source: ArrowTouchObserver) -> Bool {
        guard source === observer, let binding else { return false }
        let accepted = binding.begin(ObjectIdentifier(touch),control:control(of:touch.view),point:point(touch))
        if binding.overflowed { retirePresentation() }
        return accepted
    }
    fileprivate func move(_ touch: UITouch, event: UIEvent, observedBy source: ArrowTouchObserver) {
        guard source === observer else { return }
        binding?.move(ObjectIdentifier(touch),point:point(touch),over:control(over:touch,event:event))
    }
    fileprivate func end(_ touch: UITouch, terminal: NativeTouchTerminal, observedBy source: ArrowTouchObserver) {
        guard source === observer else { return }
        binding?.end(ObjectIdentifier(touch),terminal:terminal,point:terminal == .ended ? point(touch) : nil)
    }
    fileprivate func finish(_ terminal: NativeTouchTerminal, observedBy source: ArrowTouchObserver) {
        guard source === observer else { return }
        binding?.finish(terminal)
    }
    fileprivate func newSequence(_ touches: Set<UITouch>, observedBy source: ArrowTouchObserver) {
        guard source === observer else { return }
        binding?.abandonPreviousSequence(Set(touches.map { ObjectIdentifier($0) }))
    }
    fileprivate func resetObserver(_ source: ArrowTouchObserver) {
        guard source === observer else { return }
        if binding?.observerReset() == true { retirePresentation() }
    }
    fileprivate func overflowed(_ source: ArrowTouchObserver) -> Bool {
        source !== observer || binding?.overflowed != false
    }
    fileprivate func hasContacts(_ source: ArrowTouchObserver) -> Bool {
        source === observer && (binding?.trackedCount ?? 0) > 0
    }

    private func updateTargetPresentation() {
        let shown = layout != nil && binding != nil
        let enabled = shown && inputShownActive && binding?.acceptsInput == true
        for (control,target) in buttons {
            target.isHidden = !shown
            target.present(enabled:enabled,lock:control == .gasLock ? lockState : .off)
        }
    }
}

// Type erase only the owner's opaque lease type. The event dispatcher
// holds physical IDs + reducer receipts; it cannot sample or drive a car.
private protocol SurfaceDispatch: AnyObject {
    var acceptsInput: Bool { get }
    var trackedCount: Int { get }
    var overflowed: Bool { get }
    func begin(_ identity: ObjectIdentifier, control: NativeArrowControl?, point: NativeInputPoint) -> Bool
    func move(_ identity: ObjectIdentifier, point: NativeInputPoint, over: NativeArrowControl?)
    func end(_ identity: ObjectIdentifier, terminal: NativeTouchTerminal, point: NativeInputPoint?)
    func finish(_ terminal: NativeTouchTerminal)
    func abandonPreviousSequence(_ identities: Set<ObjectIdentifier>)
    func observerReset() -> Bool
    func layoutChanged(coordinatesInvalidated: Bool)
    func interrupt(_ reason: NativeArrowSurfaceInterruption)
}
private final class BoundSurfaceDispatch<Lease: Equatable>: SurfaceDispatch {
    private let handlers: NativeArrowSurfaceHandlers<Lease>
    private var router: NativeArrowTouchDispatch<ObjectIdentifier,Lease>
    init(handlers: NativeArrowSurfaceHandlers<Lease>) {
        self.handlers=handlers; router=NativeArrowTouchDispatch(handlers:handlers)
    }
    var acceptsInput: Bool { handlers.currentLease() != nil && !router.overflowed }
    var trackedCount: Int { router.trackedCount }
    var overflowed: Bool { router.overflowed }
    func begin(_ identity: ObjectIdentifier, control: NativeArrowControl?, point: NativeInputPoint) -> Bool {
        router.begin(identity,control:control,point:point)
    }
    func move(_ identity: ObjectIdentifier, point: NativeInputPoint, over: NativeArrowControl?) { router.move(identity,point:point,over:over) }
    func end(_ identity: ObjectIdentifier, terminal: NativeTouchTerminal, point: NativeInputPoint?) { router.end(identity,terminal:terminal,point:point) }
    func finish(_ terminal: NativeTouchTerminal) { router.finishPhysicalSequence(terminal:terminal) }
    func abandonPreviousSequence(_ identities: Set<ObjectIdentifier>) { router.abandonPreviousSequence(ifDisjointWith:identities) }
    func observerReset() -> Bool { router.observerReset() }
    func layoutChanged(coordinatesInvalidated: Bool) { router.layoutChanged(coordinatesInvalidated:coordinatesInvalidated) }
    func interrupt(_ reason: NativeArrowSurfaceInterruption) { router.interrupt(reason) }
}

// A concrete passive observer on the common HUD ancestor. Remaining in
// .possible and eventually failing means no recognized gesture can steal
// an unrelated HUD tap or swipe. Its capture lifetime is real UIKit touch
// delivery, not independent per-button gesture recognizers.
fileprivate final class ArrowTouchObserver: UIGestureRecognizer {
    private weak var surface: NativeArrowTouchSurface?
    init(surface: NativeArrowTouchSurface) {
        self.surface = surface
        super.init(target:nil,action:nil)
        cancelsTouchesInView = false
        delaysTouchesBegan = false
        delaysTouchesEnded = false
        requiresExclusiveTouchType = false
        allowedTouchTypes = [NSNumber(value:UITouch.TouchType.direct.rawValue)]
    }
    override func canPrevent(_ preventedGestureRecognizer: UIGestureRecognizer) -> Bool { false }
    override func canBePrevented(by preventingGestureRecognizer: UIGestureRecognizer) -> Bool { false }

    // UIKit batches simultaneous events in a Set. Equal timestamps use a
    // stable spatial order; at an identical point the same target is hit.
    private func ordered(_ touches: Set<UITouch>) -> [UITouch] {
        touches.sorted { a,b in
            if a.timestamp != b.timestamp { return a.timestamp < b.timestamp }
            let ap=a.location(in:view),bp=b.location(in:view)
            if ap.x != bp.x { return ap.x < bp.x }
            return ap.y < bp.y
        }
    }
    // Cross-check against the window event's actual directly touched
    // descendants, rather than assuming a single terminal implies all-up.
    private func physical(_ event: UIEvent) -> Set<UITouch>? {
        guard let root=view,let touches=event.allTouches,
              !touches.contains(where:{ $0.type == .direct && $0.view == nil }) else { return nil }
        return Set(touches.filter { touch in
            guard touch.type == .direct,let target=touch.view else { return false }
            return target === root || target.isDescendant(of:root)
        })
    }
    private func terminal(_ touch: UITouch) -> Bool { touch.phase == .ended || touch.phase == .cancelled }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
        guard let surface else { state = .failed; return }
        if let actual=physical(event), !actual.isEmpty,
           actual==touches && actual.allSatisfy({ $0.phase == .began }) {
            surface.newSequence(actual,observedBy:self)
        }
        for touch in ordered(touches) where touch.type == .direct {
            _=surface.begin(touch,observedBy:self)
            if surface.overflowed(self) { state = .failed; return }
        }
    }
    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent) {
        guard let surface else { state = .failed; return }
        // Ignore coalesced/predicted touches; only real dispatched positions
        // determine pressure, transfer or Gas Lock's final threshold.
        for touch in ordered(touches) { surface.move(touch,event:event,observedBy:self) }
    }
    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent) { finish(touches,event:event,defaultTerminal:.ended) }
    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent) { finish(touches,event:event,defaultTerminal:.cancelled) }

    private func finish(_ delivered: Set<UITouch>, event: UIEvent, defaultTerminal: NativeTouchTerminal) {
        guard let surface else { state = .failed; return }
        let actual=physical(event)
        // UIKit may deliver separate callbacks for simultaneously ending
        // subviews. Use the actual terminal phases and positions in this
        // event first; a later duplicate callback has no receipt left.
        let completed = delivered.union(actual?.filter { terminal($0) } ?? [])
        for touch in ordered(completed) {
            let kind: NativeTouchTerminal = touch.phase == .cancelled ? .cancelled :
                touch.phase == .ended ? .ended : .lostCapture
            surface.end(touch,terminal:kind,observedBy:self)
        }
        if let actual,!actual.isEmpty,actual.allSatisfy({ terminal($0) }) {
            let kind: NativeTouchTerminal = actual.contains(where:{ $0.phase == .cancelled }) ? .cancelled : defaultTerminal
            surface.finish(kind,observedBy:self)
            state = .failed
        } else if (actual == nil || actual?.isEmpty == true) && !surface.hasContacts(self) {
            // No OS-wide proof: no all-ended fallback, just retire recognizer.
            state = .failed
        }
    }
    override func reset() {
        surface?.resetObserver(self)
        super.reset()
    }
}

private enum LockPresentation: Equatable { case off, on, arming(Int) }
private final class ArrowTarget: UIView {
    let action: NativeArrowControl
    private let title=UILabel()
    private let progress=UIView()
    private var lastEnabled: Bool?
    private var lastLock: LockPresentation?
    init(control: NativeArrowControl) {
        action=control
        super.init(frame:.zero)
        isMultipleTouchEnabled=true
        isExclusiveTouch=false
        isAccessibilityElement=true
        accessibilityIdentifier="native.drive.\(control.rawValue)"
        accessibilityLabel=Self.semantic(control)
        accessibilityHint=Self.hint(control)
        layer.cornerRadius=13
        layer.borderWidth=1
        clipsToBounds=true
        title.font = .systemFont(ofSize:13,weight:.semibold)
        title.textColor=UIColor(red:0.98,green:0.95,blue:0.99,alpha:1)
        title.textAlignment = .center
        title.numberOfLines=2
        title.adjustsFontSizeToFitWidth=true
        title.minimumScaleFactor=0.82
        title.isUserInteractionEnabled=false
        title.isAccessibilityElement=false
        progress.backgroundColor=UIColor(red:0.36,green:0.94,blue:0.83,alpha:0.28)
        progress.isUserInteractionEnabled=false
        progress.isAccessibilityElement=false
        progress.isHidden=true
        addSubview(progress); addSubview(title)
    }
    required init?(coder: NSCoder) { return nil }
    override func layoutSubviews() {
        super.layoutSubviews()
        title.frame=bounds.insetBy(dx:4,dy:3)
        let fraction: CGFloat
        if case .some(.arming(let step)) = lastLock { fraction=CGFloat(step)/10 } else { fraction=0 }
        progress.frame=CGRect(x:0,y:bounds.height*(1-fraction),width:bounds.width,height:bounds.height*fraction)
    }
    func present(enabled: Bool,lock: LockPresentation) {
        guard lastEnabled != enabled || lastLock != lock else { return }
        lastEnabled=enabled; lastLock=lock
        accessibilityTraits=enabled ? [.button] : [.button,.notEnabled]
        if action == .gasLock && lock == .on { accessibilityTraits.insert(.selected) }
        alpha=enabled ? 1 : 0.50
        let normal=UIColor(red:0.075,green:0.055,blue:0.14,alpha:0.78)
        let mint=UIColor(red:0.42,green:0.99,blue:0.87,alpha:0.92)
        let pink=UIColor(red:1,green:0.53,blue:0.73,alpha:0.86)
        switch action {
        case .gas: backgroundColor=UIColor(red:0.03,green:0.20,blue:0.23,alpha:0.84); layer.borderColor=mint.cgColor
        case .brake,.handbrake,.nitro: backgroundColor=UIColor(red:0.24,green:0.07,blue:0.21,alpha:0.84); layer.borderColor=pink.cgColor
        default: backgroundColor=normal; layer.borderColor=UIColor(white:0.92,alpha:0.65).cgColor
        }
        if action == .gasLock {
            switch lock {
            case .off: title.text="GAS LOCK\nSWIPE"; accessibilityValue="Off"; progress.isHidden=true
            case .arming(let step): title.text="GAS LOCK\nSWIPE"; accessibilityValue="Arming \(step*10) percent"; progress.isHidden=false
            case .on:
                title.text="GAS LOCK\nON"; accessibilityValue="On. Tap to release"; progress.isHidden=true
                backgroundColor=UIColor(red:0.07,green:0.29,blue:0.31,alpha:0.92); layer.borderColor=mint.cgColor
            }
            setNeedsLayout()
        } else {
            title.text=Self.display(action)
        }
    }

    // Continuous multi-touch/drag accessibility actuation is not yet a
    // supported input method. Do not transform VoiceOver's synthetic
    // activation into a latched throttle or an unverified physical receipt.
    override func accessibilityActivate() -> Bool { false }
    private static func display(_ c: NativeArrowControl) -> String {
        switch c {
        case .left: return "LEFT"
        case .right: return "RIGHT"
        case .gas: return "GAS"
        case .brake: return "BRAKE"
        case .handbrake: return "E-BRAKE"
        case .nitro: return "NITRO"
        case .gasLock: return "GAS LOCK"
        }
    }
    private static func semantic(_ c: NativeArrowControl) -> String {
        switch c {
        case .left: return "Steer left"
        case .right: return "Steer right"
        case .gas: return "Accelerator"
        case .brake: return "Brake"
        case .handbrake: return "Handbrake"
        case .nitro: return "Nitro"
        case .gasLock: return "Gas Lock"
        }
    }
    private static func hint(_ c: NativeArrowControl) -> String {
        switch c {
        case .gas,.brake,.handbrake: return "Hold; slide upward to reduce pressure."
        case .gasLock: return "Swipe vertically to lock gas. Tap when on to release. Brake also releases."
        default: return "Press and hold."
        }
    }
}
