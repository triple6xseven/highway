# Native UIKit Arrows surface — staged, no replay/live activation

Base: `03d760f54bcc41e117e3231567f941aecc50fcfb` (grounded practice
candidate). Actual preview HUD inspected at `14b039d` (SwiftUI stage,
Metal underneath; heading/mode above, metrics/restart/pause below).
This folder adds a standalone input **view + lease transport**, not
another `LandscapeArrowInput` and not a new game mode. The cumulative
qualified frame adapter must own the sole reducer and choose when to
sample/step. No app, replay, renderer, project, Web, network, or default
settings have been changed. Keep this component disconnected until the
cumulative grounded host gate qualifies the live lab.

## Wiring (one owner, main thread)

App source files: `NativeArrowTouchSurface.swift`, `ArrowTouchDispatch.swift`,
`ArrowSurfaceLayout.swift`; plus the existing Arrows reducer/generated anchors.
Parent/controller is responsible for adding those app files to the iOS target.

1. Install a full-window surface in the actual stage common ancestor, above
   Metal and preferably **below** other HUD siblings. Attach once with
   `surface.attach(to: stageRoot, handlers: NativeArrowSurfaceHandlers<GroundedFrameLease>(...))`.
   Do not attach this to playback, another app/window, an online runtime,
   or a transparent substitute for the actual stage.
2. Bind **synchronous**, non-reentrant closures to the single current
   frame-adapter owner. The surface never receives or samples commands:

   | `handlers` | Current frame owner |
   | --- | --- |
   | `currentLease` | `frameLease` (optional; nil when not driving) |
   | `newPrimary(lease)` | `newPrimarySequence(lease:)` |
   | `begin(control,point,lease)` | `begin(control,at:point,lease:)` |
   | `move(receipt,point,over,lease)` | `move(receipt,to:point,over:over,lease:)` |
   | `end(receipt,terminal,point,lease)` | `end(receipt,terminal:terminal,at:point,lease:)` |
   | `allEnded(terminal,lease)` | `allTouchesEnded(terminal:terminal,lease:)` |
   | `layoutChanged(invalidated,lease)` | `layoutChanged(coordinatesInvalidated:invalidated,lease:)` |
   | `interrupted(reason)` | `.backgrounded` → `backgrounded()`; other cases → `focusLost()` or explicit owner leave on detach |

   Break any retain cycle by capturing the owner weakly. Handler callbacks
   call the owner, not the surface again; no delayed callback, dispatch to
   another queue, rebinding a stale event to `currentLease`, or synthetic
   gesture invocation. The controller handles actual scene/process
   foreground and focus gains, and any geometry recovery eligibility;
   these signals never imply Resume. Before hiding/disappearing, interrupt
   or leave. `detach()` retires the observer and previous owner. Existing
   stage lifecycle may supply duplicate loss signals; the frame owner
   treats them as idempotent. Explicit manual Pause/Resume/Reset stays in
   its existing owner, not in this surface.
3. After the stage really lays out, convert its safe bounds and complete
   visible HUD plate/action bounds to **this view's logical coordinates**,
   typically `stageRoot.layoutMarginsGuide.layoutFrame` converted to the
   surface, and `plate.convert(plate.bounds, to: surface)`. Include all
   unrelated chrome that is visually present, heading separately for its
   preferred Gas Lock dock, and a stable envelope for variable-width
   telemetry where possible. Call `updateLayout(safe:occupied:heading:)`;
   require `true` before permitting interactive play. This uses actual
   attached-window safe margins from the controller, not an assumed phone
   model or Metal drawable size. Repeat on actual layout/inset changes,
   not on every frame. Changed control geometry invalidates receipts;
   identical geometry does not. Impossible/portrait/stale-sized layout
   hides all seven targets, clears capture, and reports a fail-closed
   interruption rather than overlapping the HUD or inventing tiny hitboxes.
4. Display only the owner's immutable state using
   `present(acceptsInput:gasLocked:gasLockArming:gasLockProgress:)`.
   `acceptsInput` reflects real driving eligibility; the surface also checks
   the live lease, actual foreground scene/process, attachment and layout
   at hit-test time. The owner pauses/leaves before presenting disabled
   input. `present` never starts a ride or creates receipts. Progress is
   quantized to ten display steps and updates only on presentation changes.

## Ownership and UI constraints

- UIKit provides real direct `UITouch` identities. A passive recognizer on
  the common ancestor monitors all its direct physical contacts, even
  unrelated HUD touches. It stays `.possible`, never recognizes, never
  delays/cancels another view's events, cannot prevent/be prevented by
  sibling gestures, and eventually fails at a real terminal sequence.
  The surface itself returns a hit only for one of seven certified target
  rectangles. Existing HUD and empty road receive their normal hit tests.
- At most 16 physical identities (including unrelated HUD), and only the
  original reducer's 8 live control/lock owners. Every returned reducer
  receipt is paired with the lease at its actual DOWN. Secondary contacts
  never retire existing owners. Genuine new-primary event evidence also
  covers a non-driving target; duplicate touch IDs do not clear owners.
  A movement hit tests the current real ancestor before a pedal transfer;
  the original reducer keeps steering captured and makes all pressure,
  transfer, tap, Brake/Nitro and Gas Lock decisions.
- Real terminal events preserve valid final positions outside a target;
  canceled terminals have no fabricated position or tap. Actual terminal
  phases of simultaneously ending contacts are read from the same UIKit
  event before retiring the recognizer. An all-ended fallback is emitted
  only on observed physical all-up; missing individual terminal evidence
  is lost capture, not a synthesized tap or completed lock swipe. Unknown,
  duplicate and old-generation moves/releases never get a current lease.
- Observer overflow/unexpected reset, resign, background, layout loss and
  detachment fail closed. No auto-resume, no momentary controls restored
  from a previous lease, no independent sensor/timer/frame path. The source
  owner may retain a deliberate same-ride Gas Lock while paused; it drives
  nothing until explicit permitted resume. Same-drive hot Retry/Recover
  carry is not asserted here (current frame-owner fresh reset policy).
- The unmirrored wide anchor fractions and normal button size ranges come
  from `src/touch-layout.js`, `src/style.css`, `src/analog.css`. Native
  layout packs the left steering pair/right pedal pair+second row as two
  thumb clusters around actual measured sibling plates using the source
  nearest-clear boundary-grid idea, then ports `gasLockDock`'s top-left
  reference/beside-card/next-row/full-safe fallback. This is a new bounded
  native packing stage, **not pixel-exact dynamic web HUD parity**. If the
  source-size clusters do not fit, a compact calibrated rectangle set is
  tried; all targets must remain at least 44×44 pt, safe, distinct and free
  of occupied HUD. Compact and wider asymmetric notches are covered in
  geometry fixtures, not a claim of device measurements.
- Native controls use text (no emoji), semantic accessibility labels,
  identifiers, button/disabled traits and labels/hints for gestures; the
  lock communicates its actual OFF/arming/ON state. The hit rectangle does
  not transform when pressed. VoiceOver synthetic activation intentionally
  cannot invent multi-touch/hold receipts: an alternate accessible driving
  input transport, customized/rearrangeable HUD, mirrored layout, Thumb
  Anywhere, wheel, advanced gestures, sensors, keyboards/gamepads and
  persistent preferences still need separately qualified support.

UIKit references: [UIGestureRecognizer](https://developer.apple.com/documentation/uikit/uigesturerecognizer),
[non-canceling delivery](https://developer.apple.com/documentation/uikit/uigesturerecognizer/cancelstouchesinview),
[non-delayed delivery](https://developer.apple.com/documentation/uikit/uigesturerecognizer/delaystouchesbegan),
[UIEvent](https://developer.apple.com/documentation/uikit/uievent).

## Gates

From the repository root on macOS with Node and Swift:

```sh
sh native/ios/platform/input/surface/tests/verify-touch-surface.sh --ios-sdk
```

This regenerates a pinned real JS `gasLockDock` / `meterDock` source witness
(8 cases including both no-fit cases, first-row fallback and full-safe
fallback); host Swift compares exact dock outcomes and checks six event
scenario groups using the **actual single** `LandscapeArrowInput`, plus
26 geometry/hit/invalid cases (18 realistic landscape/notch/header shapes,
1 unblocked anchor case, 7 adversarial geometry cases). `--ios-sdk` also
requires the iOS simulator SDK and typechecks UIKit files and an optional
runtime check. Still independently run the already existing reducer and
cumulative practice gates. The source witness was regenerated twice
byte-identical (`d88b350ec2e71382c84e0498ff8907a2b63eab252e69e73b46aea98febbcdffc`).
A separate arithmetic model also fit the 18 realistic shapes. These are
**not native Swift executions**: Swift/Xcode are absent on the current
Linux workstation.

`tests/UIKitArrowSurfaceChecks.swift` is test-only: an integrator can call
`UIKitArrowSurfaceChecks.run(in:)` from a dedicated empty foreground
landscape UIKit test view to verify actual target hit-testing, safe-area
frames, labels, no fake activation, sibling pass-through, closed layout
and observer retirement. It must not be added to the released app target.
Typechecking that probe is not executing it. Simulator UI and real iPhone
simultaneous steering/pedals, swipe/latch/release, focus interruption,
rotation, rendered visibility and sustained performance remain mandatory
before claiming mobile input parity. No performance number or learning
from physical handset tests is asserted by this patch.
