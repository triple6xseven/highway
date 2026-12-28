# Native landscape Arrows reducer (not yet attached to a drive)

Branch checkpoint is the pinned web source
`2bb35b1ea71b80acae63d5effbf8e616adc08274`. The current fresh-phone source
selects Arrows (`control: 'touch'`) with modern Sport; a later selection of
Thumb or Wheel remains that user's explicit preference. This reducer is
only the current modern touch-button path for the first interactively
controlled **offline standalone practice** road. It changes no Web/IPA
settings, replay, physics, records, networking, or app UI. A replay may
not be started/steered by it; the eventual platform/physics owner must
explicitly qualify and begin an offline live ride.

## Source-matched control rules

- The six actions have independent touch ownership: left, right, gas,
  brake, handbrake, nitro. Simultaneous opposed arrows cancel; manual
  steering is `-1 / 0 / +1`. No invented steering sensitivity or auto
  centering beyond the source's neutral command. Independent gas and
  brake can both be held; strongest pressure of all owners wins each
  pedal. An upward 60 logical-point slide eases gas, brake or handbrake
  from full pressure to zero, with the original clamp. A captured pedal
  crossing any of the four pedal actions transfers the single owner's
  pressure, starting full; arrows remain captured.
- An ordinary unsampled completed left/right/gas/brake tap survives exactly
  one input sample (last steering tap wins). A held sample marks its
  owner sampled, so later release does not create another tap. Nitro
  and E-brake are strictly held in this mode. Cancel/lost capture never
  manufacture a tap. Touch Nitro provides full gas unless brake is
  active; a simultaneous real manual gas is not silently overridden
  by brake.
- Gas Lock starts off. A dedicated switch requires a completed up OR
  down swipe of **at least 42** logical points and **less than 44**
  horizontal points; repeated taps, canceled swipes, moving a normal
  pedal and unknown terminal coordinates cannot latch. The in-progress
  swipe owns no driver input. One down on the latched switch turns it
  off immediately. A sampled brake or handbrake unlatches it. A deliberate
  latch commands throttle=1; this is the current solo modern code, not
  the old Classic Auto or a speed governor.
- On same-ride solo Pause/blur/background the explicit latch can remain
  selected, but no command is emitted while paused. Only an **explicit**
  same-drive Resume can return to driving. Foregrounding never does so
  automatically. Begin another ride/leave/recover/retry clears the latch,
  just as the current outer source policies for this mode.
- Manual Pause may park actual held Gas at its true pressure for the
  same-drive successful synchronous Retry. Nothing parked provides
  throttle while paused; normal Resume, failure, a real release, lost
  capture, fresh primary touch, blur/background or coordinate invalidation
  revokes the parked receipt. Active hot Retry retains held steering and
  Gas; Recover retains held steering only, both marked sampled (not
  fresh taps).
- A primary physical sequence retires missed stale touch terminals
  without generating new taps. Multiple secondary touches do not cancel
  one another. All-touch fallback must only be sent when the OS confirms
  no real touch remains. Ordinary resize clears provisional Gas Lock
  arming only, while orientation/invalidated coordinates clear all
  momentary and parked contacts. A new sole primary also retires a stale
  native lock grip (defensive ownership boundary; not a claim that the
  old browser explicitly handles a missing lock terminal).

The source implementation is `src/input.js`, `src/gas-lock.js`,
`src/main.js` (modern Gas Lock overlay and solo lifecycle), and
`src/pass-restart-input.js`. Numeric thresholds are **logical view
points**, not Metal drawable pixels; future UIKit hit testing supplies
a coordinate in this shared space.

## Native integration boundary

`LandscapeArrowInput` is a pure Swift, main/drive-owner-thread value
type with explicit begin/move/end/sample methods and a maximum of
8 retained live touch owners, 4 completed tap actions and one active lock
grip (counted within the live-owner limit). The adapter stores only the
small process-local receipt per genuine UIKit touch. Distinct,
monotonically issued receipts across rides make old, duplicate terminals
inert even if UIKit reuses object identities. The reducer rejects
non-finite/excessive coordinates and never serializes a receipt or touch
point. It issues no actions automatically and has no timers, persistent
storage, auth, networking or telemetry. A sample is an immutable
`NativeArrowCommand(steer, throttle, brake, handbrake, nitro)`, with
finite bounded axes; the outer fixed-tick owner chooses when to sample.

Suggested later wiring: only attach to the explicitly selected active
offline driving session; feed on-demand input to the verified offline
step adapter. The current native replay owns evidence poses, and must
not consume these gameplay commands. Use physical pointer/capture
ownership (not independent Gesture-only shortcuts), one receipt per
touch across moves, real hit-test pedal candidate, terminal callbacks
even outside the original view, new-primary/last-touch OS evidence,
and release hooks for lifecycle and screen changes. Only call
`retryPaused(resetSucceeded:)` from the exact same-drive synchronous
successful/failed Retry transaction, never from a delayed async callback.
Do not start a new ride to implement the same-drive Retry carry.

`LandscapeArrowLayout` exposes the exact unmirrored stock wide
(>=730 logical points) center fractions from `src/touch-layout.js`. Its
helper clamps the measured 44-point-minimum target to the actual legal
safe rectangle by the existing `fitHudCenter` equation. It refuses
impossible/narrow layouts rather than pretending a target fits.
Dynamic overlap/obstacle avoidance, actual Gas Lock dock (not fixed
fraction), small-width flow, mirrored/custom persistent layout, camera,
Thumb Anywhere / thumb-wheel advanced gestures, sensors, keyboard,
gamepad, Bluetooth, haptics, and special stunt controls are deferred.
Those can be transferred only with real UI/gesture parity and device
checks; this starter does not override the owner's choices.

## Reproducible checks

Generate the actual original JavaScript witness with pinned
`createInput` and `gasLock` in a deterministic EventTarget/capture
fixture. The modern solo Gas Lock overlay is matched verbatim against
`main.js` and exercised in the harness, not a claim of full application
execution. The source layout anchors and `fitHudCenter` are used
directly. The original source SHA-256 lock covers the input dependencies,
scope and layout owners; no gameplay code edits.

From the repo root on macOS:

```sh
sh native/ios/platform/input/tests/verify-input.sh
```

Source witness generated twice byte-identical:
27 scenarios (all 9 sequences in Sport/Pro/Noobies), 735 events,
264 sampled commands, 12 actual source-clamped stock centers.
SHA-256 `421d3313baf2cbffe231723cd61cb6bb16cd597aae4b54ee502925028b8f39bb`.
Existing adjacent JS contact/restart tests: 58/58 pass. Swift parity
fixture checks every event state and command, plus bounded contact
capacity, invalid-coordinate/lost/duplicate/stale receipts, unknown
Gas Lock terminal, lifecycle irrevocability and bad layout constraints.
Swift/Xcode is unavailable in this Linux development environment, so
native host parity and iPhone touch/landscape verification are still
outstanding. Do not equate Node or host fixtures with physical phone
multi-touch or rendered visual behavior.
