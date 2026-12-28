# Native grounded frame owner (development only)

**Core owner only, no automatic app/race activation, scoring, replay, network
or release authority.** It composes the existing pinned current-stock
`GroundedCanyonRide`, `TickClock`, exact `CanyonPassRoute` and the existing
pure `LandscapeArrowInput` reducer. The underlying cumulative original-JS
ride parity gate must qualify separately. No solver formula, component
state bound or oracle tolerance is changed.

## Ownership and boundary

`GroundedRideFrameAdapter(vehicleID:configuration:foregroundGapPolicy:)`
owns exactly one native grounded clear Canyon standalone practice ride and
one touch reducer. A supported `GroundedPassConfiguration` must explicitly
allow the practice and resolved-rail scope, including current
Sport/Pro/Noobies. `foregroundGapPolicy` defaults to `.interrupt`, the
original development contract; the separate `.discardForegroundInterval`
policy is admitted only by an explicit construction of the restricted
ZXC ID31 Sport offline practice with resolved rail history. Other vehicle,
handling and default callers retain their previous interval behavior.
There is no alternate mode substituted for an invalid configuration. Keep this final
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
  interruption/terminal evidence, clock fraction and the subset count of
  explicitly discarded foreground scheduler intervals. The renderer consumes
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
  callback. The fraction accumulates across frames. Invalid/nonfinite or
  reversed time always uses the existing accumulator's interruption
  contract, revoking the active lease, clearing physical input and
  reporting `.interrupted` (no step). The default `.interrupt` policy
  retains this exact behavior also for a finite forward interval >0.5 s.
  The explicitly selected restricted ZXC Sport `.discardForegroundInterval`
  policy treats such a missed scheduler interval differently: **only if
  the exact same lease is still driving, foreground and focused**, the
  existing TickClock rejects/counts the interval and discards its fractional
  credit, then the adapter rebases its previous timestamp to this frame.
  It reports `.schedulerGap` with exact `discardedGapSeconds`, zero allocated,
  attempted or committed ticks, no sampled command, and increments the
  `discardedForegroundGaps` subset of clock discontinuities. The same ride,
  pose, physical touch reducer, active lease and `.driving` phase remain.
  The next legitimate frame sees only its fresh elapsed interval. There
  is no 60-tick clamp/catch-up, synthesized touch, replay of an old sampled
  command, fake motion, or implicit Resume. A genuine held/released touch
  or ordinary unsampled tap retains the existing receipt semantics. Actual
  background, focus loss, coordinate invalidation, deliberate Pause and
  terminal unsupported physics still revoke their leases normally and
  cannot enter this foreground path.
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
  and leases are discarded, including the foreground-gap diagnostic count.
  Paused/interrupted or ineligible owners remain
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
reset and terminal-owner retirement. It independently tests the explicit
ZXC-only policy (other vehicles/handling/unsupported configuration refuse),
prolonged finite foreground gaps with a held physical pedal, actual release,
one genuine pending tap, provisional lock swipe, no stale fractional debt,
exact fresh direct-stock ticks, unchanged 0.5 s admission edge, stale old
lease/real background and focus rejection, invalid/backward timestamp
interruption, fresh reset count reset, and actual unsupported terminal
refusal. It retains the old default-development long-gap interruption
assertion. No source TickClock or physics threshold/step math changed. It cannot certify native JS parity by
comparing a native solver to itself; `verify-ride.sh` and all prerequisite
component gates remain mandatory. No tolerance changed. Swift/Xcode are
unavailable in this Linux environment; these host checks still require an
actual compatible Swift/macOS run. No physical iPhone test or FPS claim.

## Observed simulator-interruption evidence

At exact `d5395778053edca2a3402fa53a96adb94a2e6e8a`, UI job
`161487449080` (run `52221249967`) passed the real held accelerator sample,
then line249 reported `Practice interrupted · Resume`, 0:01.0 / 31 km/h,
all seven drive controls disabled. This is the frame owner's actual clock
interruption phase, not unsupported terminal physics or a captured touch
failure. The previous UI failure did not emit which timestamp rejection
occurred; a finite scheduler stall during simulator/AX work is a grounded
hypothesis, not a measured interval. The restricted platform adapter must
log the actual `.schedulerGap` seconds/count or true interruption reason.
A read-only original source Sport simulation (22 initial steering ticks,
72 full-gas ticks, 0/24/48/72/96/120 coasting ticks, then 34 right-only
ticks) produced the genuine waiting grid, 29.99 km/h launch and normal
continued 30.17–30.38 km/h driving without hits, reverse, flight or tumble
in each sequence. That shows this intended short control recipe is not
intrinsically outside grounded scope; it is not the actual simulator trace.
The explicit owner scheduling policy changes no valid fixed-step physics,
and no native device performance or iPhone stability claim follows from
source simulation or these host tests.
