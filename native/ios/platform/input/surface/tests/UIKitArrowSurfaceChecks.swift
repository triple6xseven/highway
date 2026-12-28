import UIKit

// Optional test-only check for the integrator's foreground landscape UIKit
// fixture. It deliberately does not fabricate UITouch or invoke recognizer
// callbacks. Actual physical simultaneous touches remain a device gate.
@MainActor
enum UIKitArrowSurfaceChecks {
    struct Failure: Error, CustomStringConvertible { let description: String }
    private static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws {
        if !yes() { throw Failure(description:why) }
    }
    static func run(in emptyRoot: UIView) throws {
        try require(emptyRoot.subviews.isEmpty && emptyRoot.bounds.minX == 0 && emptyRoot.bounds.minY == 0 &&
                    emptyRoot.bounds.width > emptyRoot.bounds.height && emptyRoot.window != nil &&
                    emptyRoot.window?.windowScene?.activationState == .foregroundActive &&
                    UIApplication.shared.applicationState == .active,
                    "use a dedicated empty foreground landscape fixture")
        let local = emptyRoot.safeAreaInsets, window = emptyRoot.window?.safeAreaInsets ?? .zero
        let safe = emptyRoot.bounds.inset(by:UIEdgeInsets(top:max(local.top,window.top)+8,
            left:max(local.left,window.left)+12,bottom:max(local.bottom,window.bottom)+8,right:max(local.right,window.right)+12))
        let sibling=UIButton(type:.system)
        sibling.frame=CGRect(x:safe.minX,y:safe.maxY-44,width:160,height:44)
        sibling.setTitle("Other HUD",for:.normal)
        emptyRoot.addSubview(sibling)
        let surface=NativeArrowTouchSurface(frame:emptyRoot.bounds)
        emptyRoot.addSubview(surface) // deliberately above sibling: transparent hit-test must still pass through
        var inputCalls=0, interrupted: [NativeArrowSurfaceInterruption]=[]
        let owner=NativeArrowSurfaceHandlers<Int>(currentLease:{1},newPrimary:{ _ in inputCalls+=1 },
            begin:{ _,_,_ in inputCalls+=1; return nil },move:{ _,_,_,_ in inputCalls+=1 },
            end:{ _,_,_,_ in inputCalls+=1 },allEnded:{ _,_ in inputCalls+=1 },
            layoutChanged:{ _,_ in },interrupted:{ interrupted.append($0) })
        let recognizerCount=emptyRoot.gestureRecognizers?.count ?? 0
        defer { surface.detach(); surface.removeFromSuperview(); sibling.removeFromSuperview() }
        try require(surface.attach(to:emptyRoot,handlers:owner),"cannot attach")
        try require(!surface.attach(to:emptyRoot,handlers:owner),"duplicate binding")
        let observer=emptyRoot.gestureRecognizers?.last
        try require(emptyRoot.gestureRecognizers?.count == recognizerCount+1 &&
                    observer?.cancelsTouchesInView == false && observer?.delaysTouchesBegan == false &&
                    observer?.delaysTouchesEnded == false,"observer can consume another HUD action")
        try require(surface.updateLayout(safe:safe,occupied:[sibling.frame],heading:nil),"real viewport layout failed")
        surface.present(acceptsInput:true,gasLocked:false,gasLockArming:false,gasLockProgress:0)
        var targets=0
        for control in NativeArrowControl.allCases {
            let id="native.drive.\(control.rawValue)"
            guard let target=surface.subviews.first(where:{ $0.accessibilityIdentifier==id }) else { throw Failure(description:"missing \(id)") }
            targets+=1
            try require(target.isAccessibilityElement && target.accessibilityTraits.contains(.button) &&
                        !(target.accessibilityLabel ?? "").isEmpty && target.frame.width>=44 && target.frame.height>=44 &&
                        safe.contains(target.frame) && !target.frame.intersects(sibling.frame) && !target.isHidden,
                        "invalid UIKit \(id) target")
            let center=CGPoint(x:target.frame.midX,y:target.frame.midY)
            try require(emptyRoot.hitTest(center,with:nil) === target,"actual UIKit \(id) hit test")
            try require(!target.accessibilityActivate(),"synthetic activation manufactured a physical input")
        }
        try require(targets==7,"missing accessible controls")
        let hud=CGPoint(x:sibling.frame.midX,y:sibling.frame.midY)
        try require(emptyRoot.hitTest(hud,with:nil) === sibling && surface.hitTest(CGPoint(x:safe.midX,y:safe.midY),with:nil)==nil,
                    "overlay blocks unrelated UIKit HUD or road")
        surface.present(acceptsInput:false,gasLocked:true,gasLockArming:false,gasLockProgress:0)
        let gas=surface.subviews.first(where:{ $0.accessibilityIdentifier=="native.drive.gas" })!
        try require(surface.hitTest(CGPoint(x:gas.frame.midX,y:gas.frame.midY),with:nil)==nil &&
                    gas.accessibilityTraits.contains(.notEnabled),"inactive presentation still captures")
        try require(!surface.updateLayout(safe:safe,occupied:[safe],heading:nil) && interrupted==[.layoutUnavailable],"impossible layout did not fail closed")
        try require(surface.subviews.allSatisfy{ $0.isHidden } && inputCalls==0,"layout/hit tests emitted input")
        surface.detach()
        try require((emptyRoot.gestureRecognizers?.count ?? 0) == recognizerCount && interrupted==[.layoutUnavailable,.detached],"observer/owner retirement")
    }
}
