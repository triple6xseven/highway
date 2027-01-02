#if canImport(UIKit) && HIGHWAY_NATIVE_MOUNTAIN_TRIALS
import UIKit
@MainActor enum TrialResultUIKitChecks {
    enum Fault:Error{case bad(String)}
    static func run(parent:UIViewController)throws->Int {
        var count=0,resumes=0,retries=0,exits=0
        func require(_ value:Bool,_ what:String)throws{count+=1;if !value{throw Fault.bad(what)}}
        let pause=NativeOriginalStagePause(in:parent.view,settings:nil,exitTitle:"Exit run",resume:{resumes+=1},exit:{exits+=1},restart:{retries+=1})
        defer{pause.remove()}
        let text="1:49.883 · 2 hits (+4s) · new local best"
        pause.update(canResume:false,canRestart:false,status:"1:49.883 · checking local record");parent.view.layoutIfNeeded()
        func find(_ id:String,_ v:UIView)->[UIView]{(v.accessibilityIdentifier==id ? [v]:[])+v.subviews.flatMap{find(id,$0)}}
        func hasText(_ v:UIView)->Bool{(v as? UILabel)?.text==text || v.subviews.contains{hasText($0)}}
        guard let resume=find("original.pause.resume",parent.view).first as? UIButton,let retry=find("original.pause.restart",parent.view).first as? UIButton,let exit=find("original.pause.exit",parent.view).first as? UIButton else{throw Fault.bad("actual result buttons")}
        try require(!resume.isEnabled && !retry.isEnabled && exit.isEnabled,"checking state preserves explicit Exit and refuses Retry")
        retry.sendActions(for:.touchUpInside);try require(retries==0,"cannot discard pending validation accidentally")
        pause.update(canResume:false,canRestart:true,status:"1:49.883 · record not saved (interrupted)")
        try require(retry.isEnabled,"interrupted record validation releases Retry")
        pause.update(canResume:false,canRestart:true,status:text);parent.view.layoutIfNeeded()
        try require(!resume.isEnabled && retry.isEnabled && exit.isEnabled,"terminal result actions")
        try require(hasText(parent.view),"actual result label: time and penalty")
        try require(retry.bounds.width>=43.5 && retry.bounds.height>=43.5 && exit.bounds.width>=43.5 && exit.bounds.height>=43.5,"accessible retry/exit")
        resume.sendActions(for:.touchUpInside);try require(resumes==0,"completed result cannot resume")
        retry.sendActions(for:.touchUpInside);try require(retries==1,"one actual retry callback")
        exit.sendActions(for:.touchUpInside);try require(exits==1,"one actual exit callback")
        pause.remove();retry.sendActions(for:.touchUpInside);resume.sendActions(for:.touchUpInside);exit.sendActions(for:.touchUpInside)
        try require(retries==1 && resumes==0 && exits==1,"retired result ignores stale actions")
        return count
    }
}
#endif
