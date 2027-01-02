#if canImport(UIKit) && HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS && HIGHWAY_CITY_CLOSE_CHASE_SOURCE
import UIKit

/// Actual native menu component, no fabricated City drawable/Stage proof.
/// Invoke from the existing real iOS Simulator witness host with landscape root.
@MainActor enum CityCloseUIKitChecks {
    enum Failure:Error {case check(String)}
    static func run(in root:UIView)throws->Int {
        var count=0,selected="Chase",enabled=false,choices=0,resumes=0,restarts=0
        func require(_ value:@autoclosure ()throws->Bool,_ what:String)throws {guard try value() else{throw Failure.check(what)};count+=1}
        func all(_ node:UIView)->[UIView]{[node]+node.subviews.flatMap(all)}
        func find(_ name:String,_ source:UIView)throws->UIView{
            guard let x=all(source).first(where:{$0.accessibilityIdentifier==name})else{throw Failure.check(name)}
            return x
        }
        let pause=NativeOriginalStagePause(in:root,settings:nil,resume:{resumes+=1},exit:{},restart:{restarts+=1},
            cityCamera:(selected:{selected},enabled:{enabled},choose:{v in
                guard enabled,["Close","Chase"].contains(v)else{return false};selected=v;choices+=1;return true
            }))
        defer{pause.remove()}
        func button(_ id:String)throws->UIButton{guard let x=try find(id,pause.overlay) as? UIButton else{throw Failure.check(id)};return x}
        func cameraChoice(_ title:String)throws->UIButton{
            let row=try find("original.pause.cityCamera",pause.overlay)
            guard let b=all(row).compactMap({$0 as? UIButton}).first(where:{$0.title(for:.normal)==title})else{throw Failure.check(title)}
            return b
        }
        pause.update(canResume:false,canRestart:false,status:"Waiting for exact terminal")
        try button("original.options.tab.camera").sendActions(for:.touchUpInside)
        root.layoutIfNeeded()
        let staleDisabled=try cameraChoice("Close")
        try require(!staleDisabled.isEnabled,"pending GPU blocks selection")
        try require(!(try button("original.pause.resume")).isEnabled,"pending GPU blocks Resume")
        staleDisabled.sendActions(for:.touchUpInside);try require(choices==0 && resumes==0,"disabled action no mutation")
        enabled=true;pause.update(canResume:true,canRestart:true,status:"Paused")
        root.layoutIfNeeded()
        let close=try cameraChoice("Close"),chase=try cameraChoice("Chase")
        try require(close.isEnabled && chase.isEnabled,"actual camera controls enabled on terminal")
        try require((try button("original.pause.resume")).isEnabled,"actual Resume re-enabled")
        try require(close.bounds.height>=44 && chase.bounds.height>=44,"accessible native camera targets")
        staleDisabled.sendActions(for:.touchUpInside);try require(choices==0,"old disabled callback inert")
        close.sendActions(for:.touchUpInside);try require(selected=="Close" && choices==1 && resumes==0 && restarts==0,"Close selects without restarting")
        chase.sendActions(for:.touchUpInside);try require(selected=="Close" && choices==1,"old sibling rejected after rebuild")
        let currentChase=try cameraChoice("Chase")
        currentChase.sendActions(for:.touchUpInside);try require(selected=="Chase" && choices==2,"Chase selects on fresh menu")
        let stale=try cameraChoice("Close")
        try button("original.options.tab.drive").sendActions(for:.touchUpInside)
        stale.sendActions(for:.touchUpInside);try require(choices==2,"old callback rejected after tab switch")
        try button("original.options.tab.camera").sendActions(for:.touchUpInside)
        let beforeFocus=try cameraChoice("Close");enabled=false
        pause.update(canResume:false,canRestart:false,status:"Focus lost")
        beforeFocus.sendActions(for:.touchUpInside);try require(choices==2,"focus refusal")
        enabled=true;pause.update(canResume:true,canRestart:true,status:"Paused")
        let afterFocus=try cameraChoice("Close")
        afterFocus.sendActions(for:.touchUpInside);try require(choices==3 && selected=="Close","fresh open selection after focus")
        let resume=try button("original.pause.resume")
        resume.sendActions(for:.touchUpInside);try require(resumes==1 && restarts==0,"explicit Resume only")
        let afterDispose=try cameraChoice("Chase");pause.remove()
        afterDispose.sendActions(for:.touchUpInside);try require(choices==3,"retired modal refuses old input")
        let other=NativeOriginalStagePause(in:root,settings:nil,resume:{},exit:{})
        defer{other.remove()}
        let tab=try find("original.options.tab.camera",other.overlay) as! UIButton
        tab.sendActions(for:.touchUpInside)
        try require(!all(other.overlay).contains{$0.accessibilityIdentifier=="original.pause.cityCamera"},"non-City menu unchanged")
        return count
    }
}
#endif
