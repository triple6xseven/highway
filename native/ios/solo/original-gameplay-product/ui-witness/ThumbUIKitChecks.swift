#if canImport(UIKit) && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
import UIKit

/// TEST ONLY. Actual visible landscape UIKit settings child + real native
/// binding attachment and hit-test. No synthetic UITouch, no Metal claim,
/// no externally injected physics. Physical phone taps remain separate.
@MainActor enum ThumbUIKitChecks {
    struct Fault:Error{let detail:String}
    static func run(parent:UIViewController)throws->Int {
        var count=0
        func require(_ yes:Bool,_ what:String)throws{count+=1;if !yes{throw Fault(detail:what)}}
        func all(_ root:UIView)->[UIView]{[root]+root.subviews.flatMap(all)}
        func b(_ text:String,_ root:UIView)throws->UIButton {
            let hits=all(root).compactMap{$0 as? UIButton}.filter{$0.title(for:.normal)==text}
            guard hits.count==1,let item=hits.first else{throw Fault(detail:"not unique "+text)}
            return item
        }
        func tap(_ text:String,_ root:UIView)throws {
            let button=try b(text,root);try require(button.isEnabled,"actual enabled "+text)
            button.sendActions(for:.touchUpInside);root.layoutIfNeeded()
        }
        func slider(_ label:String,_ root:UIView)throws->UISlider{
            let hits=all(root).compactMap{$0 as? UISlider}.filter{$0.accessibilityLabel==label}
            guard hits.count==1,let item=hits.first else{throw Fault(detail:"slider "+label)}
            return item
        }
        let root=parent.view!
        try require(root.window?.windowScene?.activationState == .foregroundActive && root.bounds.width>root.bounds.height,"actual active landscape scene")
        try require(OriginalHighwayUI.fontsReady,"actual original fonts")
        let folder=FileManager.default.temporaryDirectory.appendingPathComponent("hwy-thumb-ui-"+UUID().uuidString,isDirectory:true)
        defer{try? FileManager.default.removeItem(at:folder)}
        let store=NativeSoloSettingsStore(directory:folder,reducedMotion:false)
        let baseline=try store.read()
        var outcome:NativeSoloSettingsPanel.Outcome?
        let panel=try NativeSoloSettingsPanel.open(in:parent,store:store,isCurrent:{true},finish:{outcome=$0},refuse:{_ in})
        defer{panel.retire()}
        root.layoutIfNeeded();panel.view.layoutIfNeeded()
        try tap("Controls",panel.view)
        let oldArrows=try b("Arrows",panel.view)
        try tap("Thumb",panel.view)
        oldArrows.sendActions(for:.touchUpInside)
        try tap("Anywhere",panel.view)
        try tap("Left hand",panel.view)
        try tap("Pull for E-brake",panel.view)
        let size=try slider("Control size",panel.view)
        try require(size.minimumValue==90 && size.maximumValue==400 && size.isEnabled,"actual full original size range")
        size.value=400;size.sendActions(for:.touchUpInside)
        let steer=try slider("Steering",panel.view);steer.value=150;steer.sendActions(for:.touchUpInside)
        try require(try store.read()==baseline,"draft only and stale old tab refused")
        try tap("Apply settings",panel.view)
        guard case .saved(let saved)?=outcome else{throw Fault(detail:"no applied outcome")}
        var expected=baseline.settings;expected.control = .thumb;expected.padAnchor = .anywhere;expected.leftHanded=true
        expected.driftPull=false;expected.controlSize=400;expected.analog.steerSensitivity=150
        try require(saved.settings==expected && saved.revision==baseline.revision+1 && (try store.read())==saved,"exact actual persisted options")
        let applied=NativeSoloAppliedPreferences(saved.settings),scale=NativeDrivingHUDScale(applied)
        guard let profile=scale.thumbPreferences else{throw Fault(detail:"no actual qualified Thumb profile")}
        try require(profile.anchor == .anywhere && profile.controlSize==400 && profile.leftHanded && !profile.driftPull && profile.steerSensitivity==1.5,"actual projection")
        // Mount the existing actual stage binding's input view below any
        // interactive siblings. No fake UIKit hit zones or stage activation.
        let stage=UIView(frame:root.bounds);stage.autoresizingMask=[.flexibleWidth,.flexibleHeight];root.addSubview(stage)
        defer{stage.removeFromSuperview()}
        let controls=NativeArrowTouchSurface(frame:stage.bounds)
        controls.autoresizingMask=[.flexibleWidth,.flexibleHeight];controls.configureDrivingHUDScale(scale)
        stage.addSubview(controls);root.layoutIfNeeded();stage.layoutIfNeeded()
        let binding=try ZxcSportTouchBinding()
        defer{binding.leave()}
        try require(binding.attach(controls,to:stage),"actual UIKit attach to one owner")
        let local=stage.safeAreaInsets,outer=stage.window?.safeAreaInsets ?? .zero
        let insets=UIEdgeInsets(top:max(local.top,outer.top)+8,left:max(local.left,outer.left)+12,bottom:max(local.bottom,outer.bottom)+8,right:max(local.right,outer.right)+12)
        let measured=stage.layoutMarginsGuide.layoutFrame.intersection(stage.bounds.inset(by:insets))
        let certified=stage.convert(measured,to:controls)
        guard let layout=NativeOriginalThumbSurfaceLayout.make(viewport:controls.bounds,safe:certified,occupied:[],heading:nil,preferences:profile)else{throw Fault(detail:"actual Thumb measured geometry")}
        try require(binding.updateLayout(occupiedHUD:[],heading:nil),"actual UIKit layout gate")
        let open=CGPoint(x:certified.midX,y:certified.minY+CGFloat(0.20)*certified.height)
        try require(layout.open(at:open) && controls.hitTest(open,with:nil)==nil,"not driving before explicit Resume")
        binding.foregrounded();binding.focusGained();try require(binding.frameLease==nil,"no inferred drive on focus")
        try require(UIApplication.shared.applicationState == .active,"actual host app active before binding Resume")
        try require(binding.hasCertifiedLayout,"actual current binding layout before Resume")
        let state=binding.snapshot
        try require(state.foreground && state.focused && state.phase == .paused,"actual focused paused owner before Resume, phase=\(state.phase) foreground=\(state.foreground) focused=\(state.focused)")
        try require(binding.resume(),"actual binding resume, app=\(UIApplication.shared.applicationState.rawValue) scene=\(stage.window?.windowScene?.activationState.rawValue ?? -1) layout=\(binding.hasCertifiedLayout) ownerPhase=\(binding.snapshot.phase) inputPhase=\(binding.snapshot.input.phase)")
        binding.refreshPresentation()
        try require(controls.hitTest(open,with:nil)===controls,"Anywhere actual open-view capture")
        for (c,box) in layout.frames {
            let hit=controls.hitTest(CGPoint(x:box.midX,y:box.midY),with:nil)
            try require(hit?.accessibilityIdentifier=="native.drive."+c.rawValue,"actual measured native hold target")
        }
        try require((controls.accessibilityElements?.count ?? 0)==3,"no fake hidden Arrows targets")
        binding.pause();binding.refreshPresentation()
        try require(binding.frameLease==nil && controls.hitTest(open,with:nil)==nil,"actual paused hit-testing closed")
        return count
    }
}
#endif
