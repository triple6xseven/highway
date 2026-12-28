# Native stage-mode coordinator — staged pure state machine

Base `83fd9c09cd822de4c5bcfc91571d7f568d008575` of the composed candidate.
No UIKit, renderer, controller, project, workflow, existing `PlaybackGate`,
binding, physics, or application activation changes. This work only adds a
pure main-actor transition owner, typed receipts/effects and host tests.
It contains no renderer instantiation, actual physics state, timer, FPS
policy, graphics policy, raw frame-owner access, or network.

## Fixed scope and labels

`NativeStageModeCoordinator()` defaults to recorded preview and recorded
`PlaybackGate.wantsPlayback == true`, as the existing native stage does.
Practice is unavailable by default. Only a **qualified build** of the
restricted ZXC Sport offline practice candidate may create the coordinator
with `.qualifiedRestrictedZxcSport`; the caller must enforce the existing
source, model, input, full-scene and native gates before that compile/link
step. This enum is a build admission signal, not a way to bypass a failed
qualification. Mode selection accepts exactly `.recordedPreview` or
`.zxcSportPractice` (no arbitrary cars, routes, modes, handling, server,
scoring or state import). Practice selection starts paused, and the mode
cannot become driving without actual eligible binding Resume evidence.
The immutable `presentation` supplies simple English mode/status labels,
button availability and reasons. A failed selected practice remains
**practice unavailable**, never subtly replaced by recorded playback.
Explicit selection of Recorded is a different user action.

## Integration interface (future actual stage/controller only)

Call every coordinator method on main; execute returned effect arrays in
order. The coordinator is the single transition owner, not the actual
resource owner. Keep exact resource/operation/run receipts from effects;
never reinterpret a callback using the current mode or current lease.
All real lifecycle and layout evidence is synchronous on main. Preparation
and resource retirement may be async; their callbacks carry exact receipts
back to main. One pending generation and at most one stage operation/run
are tracked; no task queues or parallel resource builds here.

### One resource generation, cancellation and actual drain

| Effect / receipt | Actual stage contract |
| --- | --- |
| `start()` → `.prepare(g)` | Check `permitsPreparation(g)` before allocating that exact mode. Build exactly one candidate renderer/resource generation, paused, off network. Practice creates its sole `ZxcSportTouchBinding`, attaches actual controls and verifies no live frame lease; recorded uses the existing recorded preview. Never adopt a candidate after cancellation. |
| `prepared(g, result: .readyPaused/.failed(reason)/.cancelled)` | Exactly one real terminal prepare receipt after success, failure **or cancellation**; a cancel request is not a terminal receipt. UI/admission still depend on current scope. An old prepare completing after a switch is cleanup-only and never grants drawing. |
| `.cancelPreparation(g)` | Cancel old preparation (check the exact generation with `permitsCancellation`); wait for its terminal receipt even if cancellation loses a race to success. Do not send drain early. |
| `.retire(t)` | Check `permitsRetirement(t)`. Stop that exact scheduler/draw path, retire callback consumers, leave its binding and detach surface, stop its diagnostic capture if applicable. Retain the old generation privately until actual previously submitted work terminates and all mode-owned resources are relinquished. Do not block the main thread waiting for GPU. |
| `retired(t, result: .drained(evidence))` | Report actual evidence: `NativeStageDrainEvidence(preparationSettled:...,callbacksRetired:...,bindingRetired:...,submittedWorkDrained:...,ownedResourcesReleased:...)`. All five must be true. “No binding exists” is explicit true for recorded. This covers mode-owned resources/terminal GPU work, not a claim that device/driver caches are freed. A detached view alone, Metal pause, cancel request or partially failed cleanup is not drain. |
| `retired(t, result: .blocked)` / `retryCleanup()` | Failed or partial retirement holds the old generation and reports cleanup blocked; a fresh user/controller cleanup attempt receives a **different** retirement ticket. Late/duplicate receipts from earlier attempts cannot authorize a new renderer. |

A→B→A includes a fresh A resource generation after the old generation's
actual prepare terminal **and** successful drain, not reusing an existing
owner. Latest explicit selection is remembered while cleanup is pending.
If selected preparation fails, first retire any partial resources; only
then allow an explicit mode Retry. `select` of the same selected mode does
not implicitly retry. If `close()` arrives during preparation, cancel and
retire; if already blocked, Close permits one fresh cleanup attempt.
Remain responsible for teardown until `isRetired`, even if stage UI is no
longer visible. No new resource creation after Close. A delayed cleanup
callback cannot reopen the stage. Do not silently drop a blocked generation.

### Drawing epoch versus actual binding frame lease

`drawing(g, run)` starts the exact resource's scheduler only after
`accepts(run)` is true; `drawing(g, nil)` revokes that resource's draw/HUD
scheduling **before** later effects. Stopping drawing is not itself a
practice binding Pause (a voluntary running reset stops scheduling but
needs to see its real active binding before resetting). Actual pause/loss/
leave uses the dedicated effects below. This lets recorded preview retain
its original `PlaybackGate` choice on background/foreground or restart.
A natural recorded endpoint retires its **run**, not the user's saved
play choice: Resume cannot replay a finished tape by itself; Restart
preserves manual Pause versus Play. New recorded resource on returning from
practice retains the previous explicit recorded play choice.

Every presentation/frame/telemetry callback captures its original
`NativeStageRun` at authentic dispatch and checks `accepts(run)` before
advancing/publishing to the current stage. Actual live driving also
captures the binding's separate original `GroundedFrameLease` at the
real frame dispatch and calls `binding.frame(at:lease:)` with that exact
lease on main; never substitute a current lease into an old callback.
`NativeStageRun` is a presentation epoch, **not** a physics authority.
Pause, mode switch, restart, actual terminal or epoch loss revokes it.
Existing old GPU completions may still release their own exact semaphore/
resource receipts during teardown, but never mutate replacement UI or
trigger a new generation. `recordedFinished(run)`, `frameResourceFailed(run,
reason:)`, and `practiceFrameObserved(run, observation)` refuse stale or
foreign run receipts. The controller must not wait on a GPU synchronously.

### Actual practice lifecycle and explicit Resume / Restart

1. `updateLifecycle(NativeStageLifecycle(foreground:...,processActive:...,
   sceneActive:...,visible:...))` uses actual process/scene/stage evidence.
   For recorded, `PlaybackGate` drives presentation as before. For practice,
   any real loss clears the run and running intent. `.practiceLifecycle(g,
   foreground, focused)` is the exact current binding's actual lifecycle:
   call `foregrounded()/backgrounded()` and `focusGained()/focusLost()` as
   appropriate, with `focused` already including stage visibility and
   foreground. Gain is eligibility only, never Resume. If a real observer
   capture loss revokes the binding's internal focus while coarse app/scene
   flags stay equal, use `revalidatePracticeFocus(g, actual: newlyObservedLifecycle)`
   for the exact paused/interrupted/terminal resource after actual stage
   focus is reacquired. Terminal refresh restores eligibility for explicit
   Restart only; it cannot clear the terminal reason or permit Resume.
   This emits only actual eligibility evidence, not Resume;
   don't manufacture evidence from a cached `true` flag. No artificial
   protective pause based on FPS, hitches or temperature is introduced.
2. Controller performs actual `binding.updateLayout(...)` and supplies
   `practiceLayoutObserved(g, observation)` synchronously for that resource.
   Convert only the binding's actual immutable snapshot, its current real
   `hasCertifiedLayout` and whether `frameLease != nil` to
   `NativeStagePracticeObservation`. Valid geometry alone does not grant
   driving; actual layout loss or binding-reported pause revokes scheduling.
   A moved target while binding still proves valid driving may continue
   without arbitrary stage pausing. The binding itself handles precise
   geometry changes and raw lease rotation. Do not queue layout reports or
   use this entrypoint for an old frame completion; use the run-checked
   `practiceFrameObserved` for that. Contradictory non-driving owner evidence
   with an active lease retires the failed resource rather than pretending
   UI is safe. Unexpected driving observation without an accepted Resume/
   Reset never creates a run; it requests real Pause.
3. `userResume()` for practice requires certified controls, actual visible
   and focused foreground, and a paused/interrupted owner. It returns
   `.resumePractice(operation)`. Check `permitsOperation` immediately before
   calling actual `binding.resume()` synchronously on main. Report
   `practiceResumed(operation, result: NativeStagePracticeResumeResult(
   resumed: actualReturn, observation: actualBindingState))`. Only the
   exact current request with positive successful return, layout and a
   real live lease can issue a fresh drawing epoch. Refusal remains paused/
   interrupted or reports the actual terminal. Revoked or stale ack is
   inert; apply the actual new lifecycle/pause/retire effects before any
   scheduler can run. Never invoke delayed effects after their permission
   is revoked. `userPause()` sends `.pausePractice` (actual `binding.pause`)
   as well as closing the old run; duplicates are benign.
4. Underlying actual frame `.interrupted` maps to the real invalid/reversed
   timestamp or long-interval receipt; do not generate that receipt from
   independent monitoring. Terminal maps the actual reverse/takeoff/
   unported-component/invalid-command/invalid-pose refusal and stops
   scheduling without fallback. Terminal permits explicit Restart only,
   not Resume. An unexpected inactive binding retires the failed resource.
   Render/score/online behavior remains outside this coordinator.
5. `userRestart()` yields `.resetRecorded(operation)` or
   `.resetPractice(operation,preserveRunning:)` after revoking the old run.
   Check exact operation before synchronous work. Recorded resets the
   actual old playback clock, reports `recordedReset(... succeeded:)`, and
   preserves `PlaybackGate.wantsPlayback`. Practice **terminal or paused**
   restart creates a fresh grid, then explicitly calls `binding.pause()`
   before acknowledging if binding.reset can return driving; the new grid
   awaits deliberate Resume. A deliberate **running** restart with actual
   eligible stage preserves the running choice only when the controller
   captures the old raw nonnil binding lease, performs successful
   `binding.reset()`, proves actual fresh grid (history/ticks/initial pose)
   and compares the new raw nonnil lease to the old, verifies different
   lease plus actual drive phase/layout/foreground. Report exact
   `practiceReset(operation,result: NativeStagePracticeResetResult(
   resetSucceeded:...,atFreshGrid:...,freshDrivingLease:...,observation:...))`.
   A failed reset or absent proof of a new live lease must not drive: pause
   any unproven owner, show Resume or refusal, and do not silently repeat
   an old run. This does not claim unported hot Retry/Recover semantics.
   Reset/pause/Resume effects never retag an asynchronously queued callback.

On stage close/switch, keep cleanup independent of UI visibility.
Preparation, drain and both actual binding and render receipts remain
separate evidence. Coordinator does not own real resources, so tests of
this pure state machine are not proof that future controller or GPU teardown
is implemented; the real composed stage must exercise the actual effect
executor, binding, renderer and lifecycle on simulator and physical iPhone.

## Host tests

From the assembled repository root on macOS with Swift:

```sh
sh native/ios/platform/stage/tests/verify-stage-mode-coordinator.sh
```

This compiles the original unchanged `PlaybackGate.swift`, the new reducer,
and eight deterministic state-machine groups: original recorded lifecycle,
manual play choice and natural finish/Restart (including return from
practice); A→B→A cancellation and all five partial drain evidence checks,
unique cleanup attempts and foreign/late/duplicate receipts; selected
practice preparation failure and unqualified admission/no fallback; explicit
practice Resume/focus/background/layout/visible handling; unsupported
terminal restart versus fresh voluntary running reset/refusal and actual
frame interruption; stale pending Resume/Reset and Close during preparation/
blocked cleanup; contradictory owner/actual runtime failure; 128 alternating
resource switches with 129 unique generations and no activation before actual
ready evidence. No compiler is installed on the Linux worker. Shell syntax
and static patch review are not native execution; host gate still required.
No actual app activation, GPU, iPhone performance or image evidence is
asserted by this patch.
