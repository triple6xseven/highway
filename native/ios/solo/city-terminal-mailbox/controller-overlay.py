#!/usr/bin/env python3
"""Disposable Build55 candidate; keep the exact one-flight product proof.
No repo write, no actual Metal evidence or activation.
"""
from pathlib import Path
import hashlib,sys,json
HERE=Path(__file__).resolve().parent
src,dst=map(Path,sys.argv[1:]);dst.mkdir()
files={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in src.iterdir()}
graph=hashlib.sha256((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
assert len(files)==344 and graph in {
 '726f201c42a31b5f60e9b18d2a44eaba1ee976405d16334557adb81ba1772591', # Build55 final
 'cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22', # 41 graph-hardened
},graph
def exact(n,h):
 b=(src/n).read_bytes();assert hashlib.sha256(b).hexdigest()==h,n;return b.decode()
def edit(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
s=exact('CityAsterionProductController.swift','11ae8e56d631c5f69dc26c22b021747c612797001eeec781f7866fb76178bedf')
s=edit(s,'    private var commandLatency=CityCommandLatency()','''    private var commandLatency=CityCommandLatency()
    private let terminalMailbox=CityTerminalReceiptMailbox()''')
s=edit(s,'        if diagnostics.recording{resourceTrace.observe(at:CACurrentMediaTime()){NativePracticeDeviceSampler.sample(device:queue.device)}}\n        do{','''        // The real completion handler may have published while its
        // MainActor Task was waiting. Consume only actual exact pending
        // terminal observations; never wait, poll predicted GPU time or
        // create a second flight. The original proof remains the gate.
        var reclaimed=drainTerminalMailbox(origin:.callbackEntry)
        guard !closing,d === link,session.activeRun==run,actualFocus else{return}
        if diagnostics.recording{resourceTrace.observe(at:CACurrentMediaTime()){NativePracticeDeviceSampler.sample(device:queue.device)}}
        do{''')
s=edit(s,'                let busy=proof.pending != nil\n                let permitted = !busy && drawCadence.permit(at:d.timestamp)','''                // Physics advance can occupy MainActor while the actual
                // GPU terminal arrives on its completion thread.
                reclaimed = drainTerminalMailbox(origin:.afterAdvance) || reclaimed
                guard !closing,d === link,session.activeRun==run,actualFocus else{return}
                let busy=proof.pending != nil
                let permitted = !busy && drawCadence.permit(at:d.timestamp)''')
s=edit(s,'                budget.record(.attemptedDriving)\n','''                budget.record(.attemptedDriving)
                if reclaimed{commandLatency.reclaimedEligibleDraw()}
''')
s=edit(s,'            guard proof.submit(i,run:run,view:f.camera.id,tick:f.tick) else{throw CityHeliosRenderFailureX43.stale}','''            // Reserve the transport before the real proof admission.
            // No handler registered and no command committed on refusal.
            guard terminalMailbox.arm(i)else{throw CityHeliosRenderFailureX43.stale}
            guard proof.submit(i,run:run,view:f.camera.id,tick:f.tick) else{
                _=terminalMailbox.cancelUncommitted(i);throw CityHeliosRenderFailureX43.stale
            }''')
s=edit(s,'            submitted.command.addCompletedHandler{[weak self] command in','''            let mailbox=terminalMailbox
            submitted.command.addCompletedHandler{[weak self] command in''')
s=edit(s,'                Task{@MainActor in self?.completed(value,issuedAt:issuedAt,gpuStart:gpuStart,gpuEnd:gpuEnd,arrivedAt:arrivedAt)}','''                // Publish immutable actual terminal observation before
                // scheduling delivery. Task and display-link are competing
                // consumers of the SAME bounded receipt, not authorities.
                guard mailbox.publish(.init(event:value,issuedAt:issuedAt,gpuStart:gpuStart,gpuEnd:gpuEnd,arrivedAt:arrivedAt)) else{return}
                Task{@MainActor in _=self?.drainTerminalMailbox(expected:i,origin:.completionTask)}''')
s=edit(s,'    private func completed(_ event:CityStageCommandCompletion,issuedAt:Double,gpuStart:Double,gpuEnd:Double,arrivedAt:Double){','''    @discardableResult private func drainTerminalMailbox(expected:CityStageCommandIdentity?=nil,origin:CityCommandLatency.MailboxOrigin)->Bool {
        guard let pending=proof.pending,expected.map({$0==pending}) ?? true,
              let observation=terminalMailbox.take(pending)else{return false}
        // Synchronous MainActor delivery. No await/callback/second admission
        // between take and the existing actual terminal proof reducer.
        completed(observation.event,issuedAt:observation.issuedAt,gpuStart:observation.gpuStart,
                  gpuEnd:observation.gpuEnd,arrivedAt:observation.arrivedAt,origin:origin)
        return true
    }
    private func completed(_ event:CityStageCommandCompletion,issuedAt:Double,gpuStart:Double,gpuEnd:Double,arrivedAt:Double,origin:CityCommandLatency.MailboxOrigin){''')
s=edit(s,'        if result.matched{\n            if observedCommand?.identity==event.identity{','''        if result.matched{
            commandLatency.mailboxConsumed(origin)
            if observedCommand?.identity==event.identity{''')
(dst/'CityAsterionProductController.swift').write_text(s)
# Additive bounded diagnostics. No changes to timing definitions or FPS.
n='CityCommandLatency.swift';s=exact(n,'921af5f3c00671a01db406a6f63dc141208deb7574899fed03cd3044b4009c04')
assert s.count('struct CityCommandLatency {')==1
s=edit(s,'    enum Status { case queued, scheduled, terminal, unavailable }','''    enum Status { case queued, scheduled, terminal, unavailable }
    enum MailboxOrigin {case callbackEntry,afterAdvance,completionTask}
    private var mailboxEntry=0,mailboxAfterAdvance=0,mailboxTask=0,reclaimedEligible=0
    mutating func mailboxConsumed(_ origin:MailboxOrigin){
        guard mailboxEntry+mailboxAfterAdvance+mailboxTask<Self.cap else{saturated=true;return}
        switch origin{case .callbackEntry:mailboxEntry+=1;case .afterAdvance:mailboxAfterAdvance+=1;case .completionTask:mailboxTask+=1}
    }
    mutating func reclaimedEligibleDraw(){if reclaimedEligible<Self.cap{reclaimedEligible+=1}else{saturated=true}}''')
s=edit(s,'        let invalidOrUnavailableTiming:Int','''        let invalidOrUnavailableTiming:Int
        let mailboxAtCallbackEntry,mailboxAfterAdvance,mailboxCompletionTask,reclaimedEligibleDraws:Int''')
s=edit(s,'              invalidOrUnavailableTiming:invalid,saturated:saturated,mainActorDeliveryLast60:delivery.export(),','''              invalidOrUnavailableTiming:invalid,mailboxAtCallbackEntry:mailboxEntry,mailboxAfterAdvance:mailboxAfterAdvance,
              mailboxCompletionTask:mailboxTask,reclaimedEligibleDraws:reclaimedEligible,saturated:saturated,mainActorDeliveryLast60:delivery.export(),''')
s=edit(s,'mutating func reset(){queued=0;scheduled=0;terminal=0;unavailable=0;invalid=0;saturated=false;','mutating func reset(){queued=0;scheduled=0;terminal=0;unavailable=0;invalid=0;saturated=false;mailboxEntry=0;mailboxAfterAdvance=0;mailboxTask=0;reclaimedEligible=0;')
(dst/n).write_text(s)
(dst/'CityTerminalReceiptMailbox.swift').write_bytes((HERE/'CityTerminalReceiptMailbox.swift').read_bytes())
merged=dict(files);merged.update({p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in dst.iterdir()})
print('BUILD55_TERMINAL_CONTROLLER_OVERLAY_PLAN baseline='+graph+' candidate='+hashlib.sha256((json.dumps(merged,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()+' sourceCount='+str(len(merged)),sorted(p.name for p in dst.iterdir()),'oneFlight=true rendererUnchanged=true gateUnchanged=true')
