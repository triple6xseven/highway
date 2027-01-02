#if !targetEnvironment(simulator)
#error("Private Stage UIKit witness is simulator-only")
#endif
import UIKit
import SwiftUI

/// Exact production Stage instantiated in an actual foreground UIKit
/// simulator scene, with only original verified local fixture records.
/// No artificial ghost publication or injected player physics.
@MainActor enum AuroraStageUIKitChecks {
    struct Fault:Error,CustomStringConvertible {let description:String}
    static func require(_ yes:@autoclosure ()throws->Bool,_ message:String)throws {if try !yes(){throw Fault(description:message)}}
    static func find(_ root:UIView,_ id:String)->UIView? {
        if root.accessibilityIdentifier==id{return root}
        for v in root.subviews {if let hit=find(v,id){return hit}}
        return nil
    }
    static func status(_ c:StageController)->String? {(find(c.view,"original.hud.status") as? UILabel)?.text}
    static func button(_ c:StageController,_ id:String)throws->UIButton {
        guard let b=find(c.view,id) as? UIButton else{throw Fault(description:"actual Stage control missing "+id)}
        return b
    }
    static func wait(_ message:String,seconds:Int=90,_ predicate:@MainActor ()->Bool)async throws {
        for _ in 0..<(seconds*100) {
            if predicate(){return}
            try await Task.sleep(nanoseconds:10_000_000)
        }
        throw Fault(description:"Stage timeout "+message)
    }
    static func gasAccepts(_ c:StageController)->Bool {
        guard let gas=find(c.view,"native.drive.gas") else{return false}
        var p:UIView?=gas
        while let v=p {
            if let surface=v as? NativeArrowTouchSurface{
                let target=gas.convert(CGPoint(x:gas.bounds.midX,y:gas.bounds.midY),to:surface)
                return surface.hitTest(target,with:nil) != nil
            }
            p=v.superview
        }
        return false
    }
    static func actualTape(_ name:String,_ scope:NativeSoloTougeScope)throws->NativeSoloAttackReplayAudit.Qualified {
        guard let url=Bundle.main.url(forResource:name,withExtension:"json")else{throw Fault(description:"missing original tape")}
        let tape=try NativeSoloAttackTape.decode(Data(contentsOf:url),scope:scope)
        var replay=try NativeDownhillTrialReplay(tape:tape)
        while try !replay.advance(maximum:512){}
        guard let qualified=replay.qualified else{throw Fault(description:"actual physical qualification")}
        return qualified
    }
    static func run(window:UIWindow,parent:UIViewController)async throws->Int {
        let scope=try NativeSoloTougeScope(index:7,direction:.downhill)
        let slow=try actualTape("route7-attack-drift.attack",scope)
        let fast=try actualTape("route7-attack-clean.attack",scope)
        try require(slow.penalizedTicks==12328 && fast.penalizedTicks==12033,"original PB identities")
        guard let folder=FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask).first else{throw Fault(description:"private witness sandbox")}
        let store=NativeSoloRecordStore(directory:folder)
        let immutableRoot=folder.appendingPathComponent("Highway.SoloRecords.v1")
        let priorFiles=try FileManager.default.contentsOfDirectory(at:immutableRoot,includingPropertiesForKeys:nil).filter{$0.pathExtension=="hgsr"}
        let priorBytes=try Dictionary(uniqueKeysWithValues:priorFiles.map{($0.lastPathComponent,try Data(contentsOf:$0))})
        try require(!priorBytes.isEmpty,"prior real Stage records remain in app sandbox")
        try require(try store.attackCandidate(scope)==nil,"fresh isolated Stage records")
        try require(try store.saveAttack(slow,incumbent:nil,isCurrent:{true}),"actual verified slower incumbent stored")
        let oldStatus="Best run · "+NativeDownhillTrialResult.format(slow.penalizedTicks)
        let newStatus="Best run · "+NativeDownhillTrialResult.format(fast.penalizedTicks)
        let c=StageController()
        try require(c.configureInitialSoloPractice(route:.aurora,objective:.attack),"actual Aurora attack selected")
        c.configureDrivingHUDScale(.factory);c.onUnifiedReturn={};c.setScenePhase(.active)
        window.rootViewController=c;window.layoutIfNeeded();c.view.layoutIfNeeded()
        defer{if window.rootViewController===c{window.rootViewController=parent}}
        try await wait("initial checking"){c.view.layoutIfNeeded();return status(c)=="Checking best run…"}
        try require(!gasAccepts(c),"no touch authority during check")
        try button(c,"original.hud.pause").sendActions(for:.touchUpInside)
        let blockedResume=try button(c,"original.pause.resume")
        let blockedRetry=try button(c,"original.pause.restart")
        try require(!blockedResume.isEnabled && !blockedRetry.isEnabled,"actual Pause Resume and Retry disabled")
        blockedResume.sendActions(for:.touchUpInside);blockedRetry.sendActions(for:.touchUpInside)
        try require(find(c.view,"original.pause.resume")===blockedResume && !gasAccepts(c),"retained checking actions did not resume or retry")
        try await wait("first verified ghost"){status(c)==oldStatus}
        try require(!gasAccepts(c) && (try button(c,"original.pause.resume")).isEnabled && (try button(c,"original.pause.restart")).isEnabled,"verified ghost requires explicit Resume")
        try require(try store.saveAttack(fast,incumbent:slow,isCurrent:{true}),"actual faster PB stored")
        try require(status(c)==oldStatus,"active selected opponent did not change")
        try button(c,"original.pause.restart").sendActions(for:.touchUpInside)
        c.view.layoutIfNeeded()
        try await wait("new current ghost check"){c.view.layoutIfNeeded();return status(c)=="Checking best run…"}
        try require(!gasAccepts(c),"retry gate")
        // Actual Stage lifecycle entry (not a fabricated OS background event).
        c.setScenePhase(.inactive)
        try await wait("focus loss invalidated"){status(c) != "Checking best run…"}
        c.setScenePhase(.active);c.view.layoutIfNeeded()
        try await Task.sleep(nanoseconds:300_000_000)
        try require(status(c) != newStatus && !gasAccepts(c),"no delayed stale publication or implicit Resume")
        if find(c.view,"original.pause.restart")==nil {try button(c,"original.hud.pause").sendActions(for:.touchUpInside)}
        try await wait("restart allowed after canceled ghost"){(find(c.view,"original.pause.restart") as? UIButton)?.isEnabled==true}
        try button(c,"original.pause.restart").sendActions(for:.touchUpInside)
        c.view.layoutIfNeeded()
        try await wait("fresh current PB admitted"){c.view.layoutIfNeeded();return status(c)==newStatus}
        try require(!gasAccepts(c),"new verified opponent remains paused")
        try button(c,"original.hud.pause").sendActions(for:.touchUpInside)
        let resume=try button(c,"original.pause.resume")
        try require(resume.isEnabled,"fresh Resume ready")
        resume.sendActions(for:.touchUpInside)
        try await wait("genuine Stage input lease"){gasAccepts(c)}
        try require((try button(c,"original.hud.pause")).accessibilityLabel=="Pause","actual running UI")
        try button(c,"original.hud.pause").sendActions(for:.touchUpInside)
        try require(!gasAccepts(c),"real Pause revoked input")
        var retired:NativeEditionRetirementResult?
        c.retireForUnifiedMode(retry:false){retired=$0}
        try await wait("Stage drained"){retired != nil}
        guard case .drained(let evidence)?=retired,evidence.complete else{throw Fault(description:"actual resource owner not drained")}
        window.rootViewController=parent;window.layoutIfNeeded();parent.view.layoutIfNeeded()
        try await wait("original root restored"){window.rootViewController===parent && parent.view.window===window}
        for (n,raw) in priorBytes{try require((try Data(contentsOf:immutableRoot.appendingPathComponent(n)))==raw,"other route attack record mutated")}
        try require((try store.attackCandidate(scope))?.originalJSON==fast.tape.originalJSON,"actual current route verified faster PB persists")
        print("AURORA_UIKIT_ACTUAL_STAGE_PASS initial verified opponent, disabled controls, stale cancellation, fresh PB and actual input lease/drain")
        return 18
    }
}
