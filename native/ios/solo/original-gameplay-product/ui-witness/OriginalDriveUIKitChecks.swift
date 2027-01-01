#if canImport(UIKit) && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS
import UIKit

/// TEST ONLY, no product owner creation. Mounts real UIKit views and invokes
/// control events on the actual durable Settings store/session. Actual physical
/// Stage/Metal input activation and screenshot parity are separate gates.
@MainActor enum OriginalDriveUIKitChecks {
    enum Failure:Error{case check(String)}
    static func run(parent:UIViewController)throws->Int {
        var count=0
        func require(_ value:Bool,_ what:String)throws{count+=1;guard value else{throw Failure.check(what)}}
        func all(_ root:UIView)->[UIView]{[root]+root.subviews.flatMap(all)}
        func find(_ id:String,_ root:UIView)throws->UIView {
            let matches=all(root).filter{$0.accessibilityIdentifier==id}
            guard matches.count==1,let item=matches.first else{throw Failure.check("not unique "+id)}
            return item
        }
        func button(_ id:String,_ root:UIView)throws->UIButton {
            guard let item=try find(id,root) as? UIButton else{throw Failure.check("not a button "+id)}
            return item
        }
        func tap(_ id:String,_ root:UIView)throws {
            let b=try button(id,root);try require(b.isEnabled,"actual enabled "+id);b.sendActions(for:.touchUpInside);root.layoutIfNeeded()
        }
        let root=parent.view!
        try require(root.window != nil && root.bounds.width>root.bounds.height,"actual visible landscape parent")
        try require(OriginalHighwayUI.fontsReady,"actual original four fonts registered")
        let folder=FileManager.default.temporaryDirectory.appendingPathComponent("hwy-settings-ui-"+UUID().uuidString,isDirectory:true)
        defer{try? FileManager.default.removeItem(at:folder)}
        let store=NativeSoloSettingsStore(directory:folder,reducedMotion:false)
        let baseline=try store.read()
        var eligible=true,outcome:NativeSoloSettingsPanel.Outcome?,errors=[Error]()
        let panel=try NativeSoloSettingsPanel.open(in:parent,store:store,isCurrent:{eligible},finish:{outcome=$0},refuse:{errors.append($0)})
        defer{panel.retire()}
        root.layoutIfNeeded();panel.view.layoutIfNeeded()
        for tab in NativeOriginalOptionsCard.Tab.allCases {
            let item=try button("original.options.tab."+tab.rawValue.lowercased(),panel.view)
            try require(item.bounds.width>0 && item.bounds.height>=43.5,"actual six usable source tabs")
        }
        try tap("original.options.tab.view",panel.view)
        let old=try button("solo.settings.frameRate.30",panel.view)
        try tap("solo.settings.frameRate.60",panel.view)
        old.sendActions(for:.touchUpInside)
        try require(try store.read()==baseline,"preview and stale detached old control cannot write")
        let range=try find("solo.settings.interface",panel.view)
        guard let slider=all(range).compactMap({$0 as? UISlider}).first else{throw Failure.check("original interface slider")}
        try require(slider.isEnabled,"real interface range")
        slider.value=85;slider.sendActions(for:.touchUpInside)
        try tap("original.options.tab.sound",panel.view)
        try tap("solo.settings.vehicleEffects",panel.view)
        try require(try store.read()==baseline,"no save before explicit Apply")
        try tap("solo.settings.save",panel.view)
        guard case .saved(let saved)?=outcome else{throw Failure.check("actual durable save outcome")}
        var expected=baseline.settings;expected.graphics.target = .f60;expected.interfaceScale=85;expected.effects=false
        let actual=try store.read()
        try require(saved==actual && actual.settings==expected && actual.revision==baseline.revision+1,"three actual admitted fields, other durable fields exact")
        try require(errors.isEmpty,"no hidden error")
        let stale=try NativeSoloSettingsPanel.open(in:parent,store:store,isCurrent:{eligible},finish:{outcome=$0},refuse:{errors.append($0)})
        defer{stale.retire()}
        root.layoutIfNeeded();stale.view.layoutIfNeeded()
        let apply=try button("solo.settings.save",stale.view)
        eligible=false;apply.sendActions(for:.touchUpInside);stale.retire()
        try require(try store.read()==actual,"revoked generation may not save")
        var map=0,recover=0,pause=0,resume=0,exit=0,restart=0,copy=0
        let chrome=NativeOriginalStageChrome(in:root,title:"City",map:{map+=1},recover:{recover+=1},menu:{pause+=1})
        defer{chrome.remove()}
        chrome.layout(in:root)
        chrome.update(speed:20,reverse:false,running:true,status:"",canMap:true,canRecover:true)
        try require(chrome.speed.accessibilityValue=="72 km/h","actual committed speed projection")
        for v in chrome.directViews {try require(v.superview===root && v.window===root.window && v.bounds.width>0,"direct accounted sibling")}
        try tap("original.hud.route",root);try tap("original.hud.recover",root);try tap("original.hud.pause",root)
        try require(map==1 && recover==1 && pause==1,"actual control callbacks exactly once")
        chrome.update(speed:20,reverse:false,running:false,status:"Paused",canMap:false,canRecover:false)
        try require(!(try button("original.hud.recover",root)).isEnabled,"actual unavailable recovery")
        let card=NativeOriginalStagePause(in:root,settings:actual.settings,resume:{resume+=1},exit:{exit+=1},restart:{restart+=1},copy:{copy+=1})
        defer{card.remove()}
        card.update(canResume:true,canRestart:true,status:"Paused")
        root.layoutIfNeeded();card.overlay.layoutIfNeeded()
        try tap("original.options.tab.help",card.overlay)
        try tap("original.help.copy",card.overlay)
        try tap("original.pause.restart",card.overlay)
        let resumeBtn=try button("original.pause.resume",card.overlay)
        try tap("original.pause.resume",card.overlay)
        try tap("original.pause.exit",card.overlay)
        try require(copy==1 && restart==1 && resume==1 && exit==1,"only explicit ordinary callback events")
        card.remove();resumeBtn.sendActions(for:.touchUpInside)
        try require(resume==1,"detached modal action refused")
        return count
    }
}
#endif
