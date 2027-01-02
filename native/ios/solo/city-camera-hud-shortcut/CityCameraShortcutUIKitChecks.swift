#if canImport(UIKit) && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS && HIGHWAY_CITY_CLOSE_CHASE_SOURCE
import UIKit
/// Real HUD/paused Camera components only. The product controller is excluded on simulator.
@MainActor enum CityCameraShortcutUIKitChecks {
    enum Fault:Error{case bad(String)}
    static func run(in root:UIView)throws->Int {
        var checks=0,shortcut=0,pauseCount=0,choices=0,resumes=0,maps=0,recovers=0,selected="Chase",ready=false
        var card:NativeOriginalStagePause?,chrome:NativeOriginalStageChrome?
        func require(_ yes:Bool,_ what:String)throws {checks+=1;if !yes {throw Fault.bad(what)}}
        func all(_ v:UIView)->[UIView]{[v]+v.subviews.flatMap(all)}
        func button(_ id:String,_ v:UIView)throws->UIButton {guard let b=all(v).first(where:{$0.accessibilityIdentifier==id})as? UIButton else{throw Fault.bad(id)};return b}
        func layout(){root.layoutIfNeeded();chrome?.tools.layoutIfNeeded();card?.overlay.layoutIfNeeded()}
        defer{card?.remove();chrome?.remove();card=nil;chrome=nil}
        // Real shortcut callback mounts the real Pause card directly at Camera.
        // This local gate stands for controller-owned state, not a live City proof.
        chrome=NativeOriginalStageChrome(in:root,title:"City",map:{maps+=1},recover:{recovers+=1},menu:{pauseCount+=1},camera:{
            shortcut+=1;chrome?.setCameraAvailable(false)
            card=NativeOriginalStagePause(in:root,settings:nil,resume:{resumes+=1;card?.remove();card=nil;chrome?.setCameraAvailable(true)},exit:{card?.remove();card=nil},cityCamera:(selected:{selected},enabled:{ready},choose:{v in guard ready else{return false};selected=v;choices+=1;return true}),initialTab:.camera)
            card?.update(canResume:ready,canRestart:ready,status:ready ? "Paused":"Waiting for terminal")
        })
        guard let hud=chrome else{throw Fault.bad("actual HUD")};hud.layout(in:root);layout()
        let cam=try button("original.hud.camera",root),normal=try button("original.hud.pause",root),recover=try button("original.hud.recover",root)
        try require(cam.accessibilityLabel=="Camera" && !cam.isEnabled && !cam.isHidden,"visible accessible Camera, not enabled before actual gate")
        cam.sendActions(for:.touchUpInside);try require(shortcut==0 && card==nil,"disabled shortcut cannot open")
        hud.setCameraAvailable(true);hud.update(speed:0,reverse:false,running:true,status:"",canMap:true,canRecover:true);layout()
        try require(cam.isEnabled && hud.tools.frame.width==148 && hud.tools.frame.height==44 && hud.tools.arrangedSubviews.count==3,"real three-button row")
        let native=[recover,cam,normal].map{$0.convert($0.bounds,to:root)}
        try require(native.allSatisfy{$0.width>=43.5 && $0.height>=43.5 && root.safeAreaLayoutGuide.layoutFrame.contains($0)} && abs(native[1].minX-native[0].maxX-8)<0.5 && abs(native[2].minX-native[1].maxX-8)<0.5,"real 44pt targets and spacing")
        let point=CGPoint(x:native[1].midX,y:native[1].midY),hit=root.hitTest(point,with:nil)
        try require(hit===cam || hit?.isDescendant(of:cam)==true,"actual camera center hit test")
        try require(Set(hud.directViews.map{ObjectIdentifier($0)})==Set(root.subviews.map{ObjectIdentifier($0)}),"entire tools row direct occupied sibling, no undeclared overlay")
        cam.sendActions(for:.touchUpInside);layout();try require(shortcut==1 && pauseCount==0 && maps==0 && recovers==0 && choices==0 && resumes==0,"only real explicit shortcut callback")
        guard let over=card?.overlay else{throw Fault.bad("no actual pause card")}
        let tab=try button("original.options.tab.camera",over),resume=try button("original.pause.resume",over)
        let row=all(over).first(where:{$0.accessibilityIdentifier=="original.pause.cityCamera"});try require(tab.accessibilityTraits.contains(.selected) && row != nil && !resume.isEnabled,"initial Camera tab really selected; pending locks Resume")
        let disabled=all(row!).compactMap{$0 as? UIButton}.first(where:{$0.title(for:.normal)=="Close"})!;try require(!disabled.isEnabled,"pending blocks Close")
        disabled.sendActions(for:.touchUpInside);cam.sendActions(for:.touchUpInside);try require(choices==0 && shortcut==1,"stale/disabled HUD and choice do not reopen")
        ready=true;card?.update(canResume:true,canRestart:true,status:"Paused");layout()
        guard let updated=all(over).first(where:{$0.accessibilityIdentifier=="original.pause.cityCamera"}),let choose=all(updated).compactMap({$0 as? UIButton}).first(where:{$0.title(for:.normal)=="Close"})else{throw Fault.bad("fresh Close")}
        try require(choose.isEnabled && resume.isEnabled,"actual terminal update re-enables component")
        choose.sendActions(for:.touchUpInside);try require(selected=="Close" && choices==1 && resumes==0,"select does not resume or mutate physical Stage")
        resume.sendActions(for:.touchUpInside);try require(resumes==1 && card==nil && cam.isEnabled,"explicit Resume retires the modal")
        choose.sendActions(for:.touchUpInside);try require(choices==1,"old retired choice inert")
        hud.setCameraAvailable(false);cam.sendActions(for:.touchUpInside);try require(shortcut==1,"owner revocation blocks stale HUD")
        hud.remove();cam.sendActions(for:.touchUpInside);try require(shortcut==1,"retired HUD cannot open")
        let cityWithoutProvider=NativeOriginalStageChrome(in:root,title:"City",map:{},recover:{},menu:{});defer{cityWithoutProvider.remove()};cityWithoutProvider.layout(in:root);root.layoutIfNeeded()
        try require(cityWithoutProvider.tools.frame.width==96 && !all(root).contains{$0.accessibilityIdentifier=="original.hud.camera"},"other City controller old tools remain")
        cityWithoutProvider.remove()
        let downhill=NativeOriginalStageChrome(in:root,title:"Downhill",map:nil,recover:nil,menu:{});defer{downhill.remove()};downhill.layout(in:root);root.layoutIfNeeded()
        try require(downhill.tools.frame.width==44 && !all(root).contains{$0.accessibilityIdentifier=="original.hud.camera"},"no fake Downhill camera shortcut")
        return checks
    }
}
#endif
