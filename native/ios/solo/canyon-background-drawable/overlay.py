#!/usr/bin/env python3
"""Read-only pinned Build56 graph. Emit ONLY two scratch source replacements."""
import hashlib,json,sys
from pathlib import Path
src,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
original={p.name:p.read_bytes() for p in src.iterdir()}
assert len(original)==344 and digest(original)=='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
def once(s,a,b):
 assert s.count(a)==1,(a[:180],s.count(a))
 return s.replace(a,b)
p='NativeRenderer.swift'
# Only actual selected HIGHWAY_RESTRICTED_PRACTICE branch. Keep historical
# alternative branch byte-identical.
s,rest=original[p].decode().split('\n#else\nimport Foundation\nimport MetalKit',1)
rest='\n#else\nimport Foundation\nimport MetalKit'+rest
assert 'private final class NativeRenderCompletion' in s and s.count('private final class NativeRenderCompletion')==1
s=once(s,'''// Only the small independent completion token outlives each submitted frame.''','''// BEGIN PORTABLE DRAWABLE BACKGROUND EPOCH
/// One background resource reclamation request per exact existing view run.
/// This never authorizes rendering or mutates a physics/lifecycle lease.
private struct NativeDrawableReleaseEpoch {
    private enum State {case vacant,waiting(UUID),resolved(UUID)}
    private var state:State = .vacant
    mutating func request()->UUID? {
        guard case .vacant=state else{return nil}
        let ticket=UUID();state = .waiting(ticket);return ticket
    }
    mutating func revoke()->UUID? {
        let waiting:UUID?
        if case .waiting(let id)=state{waiting=id}else{waiting=nil}
        state = .vacant;return waiting
    }
    // Consume this exact notification once, including a refused release.
    // A resumed/new view can never be touched by a stale idle signal.
    mutating func resolve(_ id:UUID,stillBackground:Bool,sameView:Bool,paused:Bool,idle:Bool)->Bool {
        guard case .waiting(let current)=state,current==id else{return false}
        state = .resolved(id)
        return stillBackground && sameView && paused && idle
    }
}
// END PORTABLE DRAWABLE BACKGROUND EPOCH

// Only the small independent completion token outlives each submitted frame.''')
s=once(s,'''    private var drainWaiters: [Waiter] = []
    private let vehicleID: Int''','''    private var drainWaiters: [Waiter] = []
    // One optional observation of the SAME actual admitted-frame count.
    // Distinct from permanent worker retirement: can be revoked while the
    // app is inactive, with no wait or second command admission authority.
    private struct IdleSignal {
        let id:UUID
        let notify:@Sendable(UUID)->Void
    }
    private var idleSignal:IdleSignal?
    private let vehicleID: Int''')
s=once(s,'''    private func drainedLocked() -> Delivery? {''','''    /// A background pause only needs the existing real idle census.  An
    /// already idle completion owner notifies immediately; callback code
    /// never executes under the counter lock.
    func observeIdle(_ id:UUID,notify:@escaping @Sendable(UUID)->Void)->Bool {
        let signal=IdleSignal(id:id,notify:notify)
        lock.lock()
        guard !retired,idleSignal==nil else{lock.unlock();return false}
        if inFlight==0 {lock.unlock();signal.notify(signal.id)}
        else{idleSignal=signal;lock.unlock()}
        return true
    }
    func cancelIdle(_ id:UUID) {
        lock.lock()
        if idleSignal?.id==id{idleSignal=nil}
        lock.unlock()
    }
    func idleForDrawableRelease()->Bool {
        lock.lock();defer{lock.unlock()}
        return !retired && inFlight==0
    }
    private func idleLocked()->IdleSignal? {
        guard !retired,inFlight==0,let signal=idleSignal else{return nil}
        idleSignal=nil;return signal
    }
    private func deliverIdle(_ signal:IdleSignal?) {
        if let signal{signal.notify(signal.id)}
    }
    private func drainedLocked() -> Delivery? {''')
s=once(s,'''        abandoned += 1
        let delivery = drainedLocked()
        lock.unlock()
        deliver(delivery)''','''        abandoned += 1
        let delivery = drainedLocked(),idle=idleLocked()
        lock.unlock()
        deliver(delivery);deliverIdle(idle)''')
s=once(s,'''        let delivery = drainedLocked()
        lock.unlock()
        if reportReady {''','''        let delivery = drainedLocked(),idle=idleLocked()
        lock.unlock()
        if reportReady {''')
s=once(s,'''        deliver(delivery)
        return deliverLiveError ? detail : nil''','''        deliver(delivery);deliverIdle(idle)
        return deliverLiveError ? detail : nil''')
s=once(s,'''        retired = true
        let delivery = drainedLocked()''','''        retired = true
        idleSignal=nil
        let delivery = drainedLocked()''')
s=once(s,'''    private var detachedOwnDelegate = false
    var onTelemetry:''','''    private var detachedOwnDelegate = false
    private var drawableRelease=NativeDrawableReleaseEpoch()
    var onTelemetry:''')
s=once(s,'''    func setActive(_ active: Bool) {
        guard !retiring, let resources else { return }
        switch resources {''','''    func setActive(_ active: Bool) {
        guard !retiring, let resources else { return }
        // Defensive same-renderer cut before any later actual drawing.
        // No scheduling, physics or readiness mutation beyond the existing
        // method; a canceled old idle signal has no reclaim authority.
        if active{cancelBackgroundDrawableRelease()}
        switch resources {''')
s=once(s,'''    /// Permanent synchronous admission retirement; detach only our own view.''','''    /// Apple MetalKit owns its depth and multisample intermediate textures.
    /// The existing Stage first stops scheduling on a real background edge.
    /// Wait asynchronously for its exact actual GPU census, then check the
    /// still-background source on MainActor before releasing attachments.
    /// No ordinary pause/inactive or screenshot event calls this method.
    func requestBackgroundDrawableRelease(stillBackground:@escaping @MainActor @Sendable ()->Bool) {
        guard !retiring,let view,view.delegate===self,view.isPaused,let ticket=drawableRelease.request() else{return}
        if !completion.observeIdle(ticket,notify:{[weak self] id in
            Task { @MainActor [weak self] in
                self?.releaseBackgroundDrawables(id,stillBackground:stillBackground)
            }
        }){ _=drawableRelease.revoke() }
    }
    func cancelBackgroundDrawableRelease(){
        if let id=drawableRelease.revoke(){completion.cancelIdle(id)}
    }
    private func releaseBackgroundDrawables(_ id:UUID,stillBackground:@MainActor ()->Bool){
        guard !retiring else{return}
        let view=self.view
        let same=view.map{$0.delegate===self}==true
        // Actual actor, not a sampled MTL status or a delay. A new
        // foreground edge may arrive before this idle observer is delivered.
        guard drawableRelease.resolve(id,stillBackground:stillBackground(),sameView:same,
             paused:view?.isPaused==true,idle:completion.idleForDrawableRelease()),let view else{return}
        view.releaseDrawables()
        // Device, pixel/depth formats, sampleCount, resolution and all
        // immutable scene resources are unchanged. MetalKit recreates its
        // attachments on the next real draw. No forced Resume or draw.
    }

    /// Permanent synchronous admission retirement; detach only our own view.''')
s=once(s,'''        retiring = true
        liveDrawActive = false
        completion.stopAdmission()''','''        retiring = true
        liveDrawActive = false
        cancelBackgroundDrawableRelease()
        completion.stopAdmission()''')
(out/p).write_text(s+rest)
q='CanyonModeStageController.swift'
# Actual active StageController branch, no changes to historical fallback.
t=original[q].decode()
t=once(t,'''        lifecycle=actual
        apply(coordinator.updateLifecycle(actual))
        if !actual.practiceFocused { checkpointDiagnostics(force:true) }''','''        lifecycle=actual
        // Revoke before any effects can start rendering again. The same
        // existing Stage foreground observation, not a screenshot/inactive
        // notification or user Pause, is the reclamation trigger.
        if actual.foreground && !prior.foreground{slot?.renderer?.cancelBackgroundDrawableRelease()}
        apply(coordinator.updateLifecycle(actual))
        if prior.foreground && !actual.foreground,let current=slot {
            // Scheduler/renderer stop has already been applied. Verify the
            // actual slot and fresh platform lifecycle again on delivery;
            // pending GPU terminal may arrive after a later foreground.
            current.renderer?.requestBackgroundDrawableRelease(stillBackground:{[weak self,weak current] in
                guard let self,let current,self.slot===current,!self.closing else{return false}
                return !self.actualLifecycle.foreground
            })
        }
        if !actual.practiceFocused { checkpointDiagnostics(force:true) }''')
t=once(t,'''        if mayRelease {
            current.renderer=nil;current.binding=nil;current.metal=nil;current.controls=nil;current.mailbox=nil''','''        if mayRelease {
            // Exactly the detached old view and actual renderer drain,
            // not a retained replacement delegate or early removal. Free
            // MetalKit attachments even if UIKit temporarily retains view.
            current.metal?.releaseDrawables()
            current.metal?.device=nil
            current.renderer=nil;current.binding=nil;current.metal=nil;current.controls=nil;current.mailbox=nil''')
(out/q).write_text(t)
for n in (p,q):
 original[n]=(out/n).read_bytes()
 print(n,hashlib.sha256(original[n]).hexdigest())
print("candidate graph",digest(original))
