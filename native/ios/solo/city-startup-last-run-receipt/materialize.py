#!/usr/bin/env python3
"""Exact HUD/Close base; only expose existing first-gate timeout facts."""
from pathlib import Path
import hashlib,json,sys
assert __debug__
base,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();r={p.name:H(p.read_bytes())for p in base.glob('*.swift')};assert len(r)==len(list(base.iterdir()))==460 and H(C(r))=='a0c9d47763f9301678fa252b658bd5695b1f291df55531020a8df0708417198a'
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b,1)
def src(n):return (base/n).read_text()
out.mkdir()
def emit(n,s):(out/n).write_text(s)
n='CityDriveLaunchReceipt.swift';s=src(n)
s=exact(s,'    func canDrive(_ captured:CityStageRun)->Bool {','''    /// Read-only current first command identity for the same run's diagnosis.
    func startupSubmission(_ captured:CityStageRun)->(tick:Int,identity:CityStageCommandIdentity?)? {
        guard run==captured,let firstTick else{return nil};return (firstTick,command)
    }
    func canDrive(_ captured:CityStageRun)->Bool {''')
emit(n,s)
n='CityPracticeFrameEvents.swift';s=src(n)
s=exact(s,'    var retainedPresentationCount:Int {observations.count}','''    var retainedPresentationCount:Int {observations.count}
    /// Existing exact terminal observation only; never infer GPU completion
    /// merely from an empty pending slot or from an older equal-tick run.
    func terminalStatus(for identity:CityStageCommandIdentity)->CityStageCommandStatus? {
        guard let lastTerminal,lastTerminal.identity==identity else{return nil};return lastTerminal.status
    }''')
emit(n,s)
n='CityAsterionPresentationProof.swift';s=src(n)
s=exact(s,'struct CityAsterionPresentationProof {','''/// Bounded last-run startup failure. No command UUID, presentation time,
/// coordinates or raw error text leave the existing receipt owners.
struct CityStartupTimeoutEvidence:Codable,Equatable {
    enum Reason:String,Codable {case uploadTimeout,displayTimeout,invalidClock}
    enum CommandState:String,Codable {
        case notSubmitted,commandPending,terminalCompletedAwaitingPresentation,terminalFailed,submissionStatusUnavailable
    }
    let reason:Reason,commandState:CommandState
    let firstTick:Int
    let uploadReadyAtTerminalPoll:Bool
    var notice:String {
        switch reason {
        case .uploadTimeout:return "City GPU upload timed out · Copy log"
        case .invalidClock:return "Invalid City frame clock · Copy log"
        case .displayTimeout:
            switch commandState {
            case .notSubmitted:return "First City scene not submitted · Copy log"
            case .commandPending:return "First City command still pending · Copy log"
            case .terminalCompletedAwaitingPresentation:return "First City frame not displayed · Copy log"
            case .terminalFailed,.submissionStatusUnavailable:return "First City display unavailable · Copy log"
            }
        }
    }
    func attaching(to startup:[String:Any])throws->[String:Any] {
        var result=startup
        result["lastRunTimeout"]=try JSONSerialization.jsonObject(with:JSONEncoder().encode(self))
        return result
    }
}
struct CityAsterionPresentationProof {''')
s=exact(s,'    private var owner:UUID?','    private var owner:UUID?\n    private(set) var lastStartupTimeout:CityStartupTimeoutEvidence?')
s=exact(s,'        self.owner=owner;return true','        self.owner=owner;lastStartupTimeout=nil;return true')
s=exact(s,'        launch.poll(run,at:time,uploadReady:uploadReady,gpuPending:pending != nil)','''        let decision=launch.poll(run,at:time,uploadReady:uploadReady,gpuPending:pending != nil)
        // Observe the actual existing terminal decision; never change the
        // gate, deadline or physical authority. First failure stays frozen
        // even if its exact old command later drains after Pause.
        guard lastStartupTimeout==nil,self.run==run,!launch.canDrive(run),
              let source=launch.startupSubmission(run) else{return decision}
        let reason:CityStartupTimeoutEvidence.Reason
        switch decision {
        case .uploadTimeout:reason = .uploadTimeout
        case .displayTimeout:reason = .displayTimeout
        case .invalidClock:reason = .invalidClock
        default:return decision
        }
        let commandState:CityStartupTimeoutEvidence.CommandState
        if let i=source.identity {
            if pending==i {commandState = .commandPending}
            else {switch frames.terminalStatus(for:i) {
            case .completed?:commandState = .terminalCompletedAwaitingPresentation
            case .failed?:commandState = .terminalFailed
            case nil:commandState = .submissionStatusUnavailable
            }}
        }else{commandState = .notSubmitted}
        lastStartupTimeout = .init(reason:reason,commandState:commandState,firstTick:source.tick,uploadReadyAtTerminalPoll:uploadReady)
        return decision''')
s=exact(s,'    mutating func stop(){frames.stop();launch.stop();owner=nil}','''    // Pause retires real command/display authority but preserves this last
    // run's terminal observation for explicit Copy/Send. Restart is distinct.
    mutating func stop(){frames.stop();launch.stop();owner=nil}
    mutating func clearStartupTimeoutAfterRestart(){lastStartupTimeout=nil}''')
emit(n,s)
n='CityAsterionProductController.swift';s=src(n)
s=exact(s,'                case .uploadTimeout,.displayTimeout,.invalidClock:budget.record(.interrupted);pause("First City display unavailable · Copy log");return','''                case .uploadTimeout,.displayTimeout,.invalidClock:
                    budget.record(.interrupted)
                    pause(proof.lastStartupTimeout?.notice ?? "First City display unavailable · Copy log");return''')
s=exact(s,'            renderFailure.restarted()','            renderFailure.restarted();proof.clearStartupTimeoutAfterRestart()')
s=exact(s,'            var report:[String:Any]=["mode":"cityExpanded","physicalScope":(resources?.domain.label ?? "unavailable")+"-clear-stock-eco-experimental","diagnostics":payload,\n                "ticks":committedTick,"cityStartup":["status":startupNotice,"firstFrameDisplayed":shown,"committedTick":committedTick]]','''            var startup:[String:Any]=["status":startupNotice,"firstFrameDisplayed":shown,"committedTick":committedTick]
            if let failure=proof.lastStartupTimeout {startup=try failure.attaching(to:startup)}
            var report:[String:Any]=["mode":"cityExpanded","physicalScope":(resources?.domain.label ?? "unavailable")+"-clear-stock-eco-experimental","diagnostics":payload,
                "ticks":committedTick,"cityStartup":startup]''')
emit(n,s)
o={p.name:H(p.read_bytes())for p in out.glob('*.swift')};assert len(o)==4 and all(r[n]!=v for n,v in o.items());assert {p.name:H(p.read_bytes())for p in base.glob('*.swift')}==r
print(json.dumps({'base':H(C(r)),'candidate':H(C(r|o)),'overlayLeaves':o,'unchangedGate':r['CityFirstPresentationGate.swift'],'unchangedStage':r['CityPracticeStage.swift'],'unchangedCamera':r['CityAdvancedChaseCamera.swift'],'productActivation':False},sort_keys=True))
