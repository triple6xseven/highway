# Native grounded frame owner (development only)

**Not wired to the app, scene, renderer, actual UIKit touch stream, scoring,
replay, network or an IPA.** It composes the existing pinned current-stock
`GroundedCanyonRide`, `TickClock`, exact `CanyonPassRoute` and the existing
pure `LandscapeArrowInput` reducer. The underlying cumulative original-JS
ride parity gate must qualify separately. No solver formula, component
state bound or oracle tolerance is changed.

## Ownership and boundary

`GroundedRideFrameAdapter(vehicleID:configuration:)` owns exactly one
native grounded clear Canyon standalone practice ride and one touch reducer.
A supported `GroundedPassConfiguration` must explicitly allow the practice
and resolved-rail scope, including current Sport/Pro/Noobies. There is no
alternate mode substituted for an invalid configuration. Keep this final
class on a single synchronous input/frame owner thread; it does not marshal
callbacks, start a timer, acquire application/desktop control or mutate a
rendering/physics object elsewhere. Scene/UI ownership must remain outside.

- Use `frameLease` (optional, process-local opaque `GroundedFrameLease`) on
  authentic physical-touch and frame callbacks as captured at their dispatch.
  Never rebind a queued old event to a new lease. Separate owner instances
  issue distinct epochs. The adapter alone owns `LandscapeArrowInput` and
  the immutable command sample; a UI must not own a competing reducer or
  synthesize a `PassAssistCommand`. The platform forwards `begin`, `move`,
  `end`, `newPrimarySequence`, `allTouchesEnded` and `layoutChanged` with
  captured lease, original real hit-test coordinates and native touch
  receipt. Last-touch fallback requires real physical count zero. Stale
  epoch calls have no effects; reducer receipt checks remain in force.
- `snapshot` is a read-only `GroundedRideFrameState`: phase, current exact
  world pose, input presentation (`gasLocked`, `gasLockArming`, progress,
  live owners and `manualDriveActive`), underlying mechanical ride snapshot,
  interruption/terminal evidence and clock fraction. The renderer consumes
  **pose only**. Never use physics snapshot/receipt as a result, score, or
  leaderboard proof. No score, event reward, telemetry or arbitrary state
  injection exists. Touch receipts are ephemeral, never logged/persisted.
- `frame(at:lease:)` accepts a single monotonic seconds domain (e.g.
  CADisplayLink timestamp), finite 0...1e9 seconds. Every newly admitted
  epoch's initial frame establishes a baseline without sampling, stepping
  or restoring elapsed debt. Each later timestamp contributes its difference
  to the existing exact `TickClock` (120 Hz, original 0...0.5 s interval
  bound). The caller must not provide wall dates, already-accumulated catch-up
  time or retag stale timestamps. At most 60 due fixed ticks per admitted
  callback. The fraction accumulates across frames. No stopwatch or
  protective-FPS threshold is introduced here. The default `.interrupt`
  policy retains the original >0.5 s/invalid/reversed interruption contract:
  discard time/physical input and report `.interrupted` (no step).
- Following the independently staged foreground policy at `3ff52b7`, the
  explicit restricted ZXC Sport offline Practice stage with the original
  default assist strengths can select
  `.discardForegroundInterval`. A finite forward interval >0.5 s is
  discarded **only** on the same eligible driving/foreground/focused
  lease after timestamp validation. `TickClock` still clears the fraction
  and counts one discontinuity; the owner rebases the last timestamp with
  zero samples/allocated/attempted/committed ticks, unchanged pose/history
  and unchanged actual touch receipts or intentional Gas Lock. The next
  valid interval is fresh. This follows the offline practice dropped-time
  intent of the Web's `mayDropDriveTime`, but is not byte-identical
  scheduling: the Web can admit one fresh step at that callback; this
  native callback admits none. Invalid/reversed/out-of-bound timestamps,
  actual background/focus/layout loss and stale or terminal epochs remain
  fail-closed. No auto-resume, no timed/online or records authority.
  `.schedulerGap`, discarded seconds and the same-ride gap count are
  diagnostics, not GPU/FPS measurements. New explicit Reset clears the count.
- For a due positive-tick frame, sample the reducer once and map its typed
  `NativeArrowCommand` fields directly to `PassAssistCommand`. Hold that
  exact immutable command for the currently allocated fixed-tick batch
  only. There is no retained sample on another frame or resume. An ordinary
  buffered tap remains unconsumed on a zero-tick presentation callback. This
  is the **native scheduling policy**, not a claim that the Web's pre-clock
  `input.sample` or zero-tick start-grid activation has exact UI parity.
  The ride itself keeps the genuine start-grid waiting state and time.
  `GroundedRideFrame` reports allocated, attempted and actual committed
  ticks separately, sampled diagnostic command if any, and resulting state.
- For every successful physics tick the adapter projects the actual station
  and lateral offset via the analytical route (not the 2 m reference tape),
  ground y, right-positive wrapped world yaw = route heading + body yaw, and
  speed = `hypot(v,vx)`, plus original grade and solver-relative pitch/roll.
  Only a finite projection and admitted candidate tick are adopted together.
  It is the last committed mechanical pose, without invented interpolation,
  flight, ground following, extra assist, visual chassis angle or collision.
- For an unsupported physics branch (`unsupportedReverse`, takeoff or
  component/command refusal), preserve the actual last committed pose and
  state, expose the exact terminal ride receipt, and revoke the input/frame
  epoch. Never finish the remaining scheduled ticks, clamp motion, restart
  from a tape or inject another command to hide the failure. Unexpected
  invalid pose projection also terminally aborts the candidate without
  exposing an unsupported state. `.terminal` cannot resume. Only explicit
  fresh `reset()` or construction of another practice can begin again.

## Lifecycle contract for the later UI adapter

These are immediate synchronous calls from the actual current owner and
explicit user intent, not work scheduled for a later callback.

- `pause()`, `backgrounded()`, `focusLost()` revoke the current frame lease,
  clear momentary/pending/parking state and discard timing debt. An explicit
  deliberate Gas Lock selection remains latched for the *same* ride per the
  existing reducer; it emits no command while paused. A physical touch
  cancel/lost capture uses its real terminal; it does not manufacture a tap
  or pause other valid secondary contacts. `foregrounded()` / `focusGained()`
  only update eligibility, not resume. Both eligible flags and explicit
  `resume()` are required for a new epoch/baseline. This preserves current
  same-ride latch semantics without stale input or background catch-up.
- Toolbar-only layout changes preserve existing valid held contacts while
  revoking provisional latch arming. An invalidating coordinate/layout
  change clears momentary input and rotates the epoch and clock baseline;
  old touch coordinates, terminal callbacks and partial clock credit cannot
  enter the new coordinate system. The touch reducer's deliberate same-ride
  latch semantics stay unchanged.
- `reset()` is explicitly a **fresh starting-grid practice**, not the
  original same-drive hot Retry or Recover. It makes a complete new ride
  before replacing state; the reducer instance remains so touch receipt
  serials cannot repeat. All old input, latch, clock/interruption history
  and leases are discarded. Paused/interrupted or ineligible owners remain
  paused until explicit eligible Resume. The separate same-drive physical
  held-Gas Retry and steering-only Recover carry contract is deferred;
  do not call this fresh reset as if it implemented those semantics.
- `leave()` clears all input and lease/timing and permanently retires the
  owner. Resume and reset cannot resurrect it. The scene must create a new
  explicit qualified practice. Old callbacks (even invalid timestamps)
  are inert. No UI, scoring, tuned vehicle, other route, reverse, flight,
  full body collision, special stunt, City, wet, challenge or online
  capability is enabled by this owner.

## Checks

```sh
node native/ios/core/physics/frame/tests/probe-frame-recipes.mjs
sh native/ios/core/physics/frame/tests/verify-frame.sh
```

The first command archives the exact committed original source tree and runs
actual `Drift` / `startPass` / `activatePass` / `passCommand` / `stepPass` and
`TickClock`. On Linux it passes 24 same-command cross-rate trajectories
(Kaido/ZXC × Sport/Pro/Noobies × 30/60/90/144Hz vs 120Hz), six varied touch
command recipes (95 actual grounded commits each), actual source reverse
at attempted 389/508, a real constant ZXC Nitro takeoff at 321, and loaded
positive two-pedal line-lock at attempted tick 2. Source verification pins
`2bb35b1ea71b80acae63d5effbf8e616adc08274` and exact complete `src` tree
`bdbde5d7dbbece7035d350a02891de8e59e17daf` without copying/editing production
physics. No large fixture or network access needed.

The host Swift test compares every admitted frame's *full* state and world
pose for equality against direct invocations of the very same native ride
and exact clock, across the same rates/vehicles/presets, six physical
pressure/held steering/pedal transfer/Nitro sequences, the real source
terminal branch ticks, zero-tick buffered taps, original half-second bound,
stop in the middle/first tick of multi-tick frames, stale cross-owner and
same-owner callbacks, invalid/reversed timestamps, focus/background
eligibility, same-ride intentional Gas Lock, coordinate invalidation,
reset and terminal-owner retirement. It cannot certify native JS parity by
comparing a native solver to itself; `verify-ride.sh` and all prerequisite
component gates remain mandatory. No tolerance changed. Swift/Xcode are
unavailable in this Linux environment; these host checks still require an
actual compatible Swift/macOS run. No physical iPhone test or FPS claim.
