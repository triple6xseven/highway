# ZXC Sport touch binding (staged, not linked to app)

This is the single fixed-scope UI/frame bridge for the candidate grounded
Canyon practice lab. It depends on frame adapter `a6c5e05`, the restricted
`GroundedZxcSportLab` gate with its shared `configuration() throws ->
GroundedPassConfiguration` factory, and the staged UIKit Arrows surface
`05628e3` plus CoreGraphics import fix `21b35d2`. The shared factory is
owned by the restricted lab integrator: both lab and binding construct
from that one fixed configuration, not from separately copied presets.
The binding's no-argument initializer checks fixed stock ID, actual
metadata name and handling; raw `GroundedRideFrameAdapter` is private.
There is no arbitrary route/car/profile selector, no separate reducer,
no duplicate live lab/ride construction, replay selection, online
operation, settings persistence or additional scoring authority.

Do **not** link this candidate into the application until the strict
restricted original-JS physics gate, frame and input gates qualify.
No renderer/controller/project/workflow/app code is touched by this patch.
The all-vehicle/profile physics parity gate remains separate.

## Controller wiring, after qualification

Everything is synchronous on the main actor. Create one
`try ZxcSportTouchBinding()` for the one selected offline practice lab.
Its underlying frame owner starts explicitly paused/background/focus
ineligible; the initializer's original raw lease is retired before it
can escape. The stage installs one full-window `NativeArrowTouchSurface`
as a direct child above its noninteractive Metal view, preferably below
the unrelated HUD siblings. Call `binding.attach(surface, to: stageRoot)`
with the actual view. It is one-shot: failure, permanent detach or leave
retires the owner rather than reusing closures with a replacement view.

After actual foreground layout, call
`binding.updateLayout(occupiedHUD: [headingPlate, modePlate, metricsPlate,
actionGroup, ...], heading: headingPlate)` with all **full visible direct
sibling** HUD plates/actions; hidden actual siblings can remain in this
list. It verifies the real view hierarchy/window, full overlay geometry,
Metal z-order and the absence of omitted visible non-Metal siblings. It
converts actual view bounds into surface coordinates, intersects current
layout margins with actual local/window safe margins plus stage padding,
and relies on the surface's all-seven-controls / minimum 44 pt / nonoverlap
geometry gate. Never supply arbitrary pixel coordinates, partial label
bounds, another window's views, or a Metal surface as HUD. Every visible
non-Metal sibling must be accounted for. A covering view/impossible
layout hides the controls, revokes lease/held input and requires another
valid measurement plus explicit Resume. Re-measure on real HUD/inset/
viewport changes, not each telemetry number/frame; reserve stable full
plate envelopes. An actual changed safe region or viewport is also
checked at lease/frame admission and retires the old coordinate epoch
before recertification. A moved target within the same coordinate space
uses the surface's existing exact `layoutChanged` callback/lease rotation.
The binding does not independently rearrange any HUD.

Controller supplies `foregrounded()`, `focusGained()`, `backgrounded()`,
`focusLost()` on authentic stage lifecycle evidence. The surface's loss
notifications also forward to the binding (duplicate losses are harmless).
`layoutUnavailable` suppresses eligibility without falsely declaring that
OS focus itself changed. `captureLost` requires actual focus reacquisition;
`detached` permanently retires the owner. Gains restore eligibility only;
**explicit `resume()`** is required even for the first drive. Keep game
state paused when the surface is unavailable/hidden/disappearing, and call
`leave()` when closing/switching mode. The controller does not need to
reach through the binding to the frame adapter or reducer.

Use the binding's optional opaque `frameLease` captured at real frame
dispatch and `frame(at: monotonicSeconds, lease: captured)`; never retag
queued timestamps. A stale/foreign lease is refused by the actual owner;
if the currently captured lease races an unavailable stage/scene/layout,
eligibility is withdrawn before forwarding to the owner. No wall clock,
frame interpolation, hidden physics batching, timer, direct command
injection, input receipt queue, or automatic Resume. Use `snapshot`/frame
state for read-only telemetry and `refreshPresentation()` outside of touch
handler callbacks at bounded HUD/state refresh. In the actual stage, call
that method after explicit pause/resume/reset or lifecycle transitions as
well. The handler closure forwards only the **original** captured lease
and real receipt to the private frame owner, with no view reentry, no async
work and weak ownership. Retired callbacks cannot bind to a different ride.
`reset()` requires actual eligible stage geometry/lifecycle and follows
the actual frame owner's fresh-session reset contract (not unported hot
Retry/Recover); it does not resume a paused/interrupted owner.

The actual restricted Practice stage passes
`foregroundGapPolicy: .discardForegroundInterval` explicitly alongside
its existing backing/flight flags. All other binding call sites default
to strict interruption. This opt-in does not bypass eligibility: a
finite forward scheduler delay on the same live lease rebases without
sampling, physics, or synthetic resume. Actual focus/background/layout
loss and old touch receipts remain subject to the same eligibility gate.
The stage logs the actual discarded callback interval and count (first
four, then powers of two), and logs invalid/reversed interruption reasons;
these are not measurements of GPU cost or sustained FPS.

## Tests and evidence

From the assembled repo root on macOS, compile the actual frame owner,
restricted fixed factory, exact source reducer, identity router and
layout model, and run independent composition tests:

```sh
sh native/ios/platform/input/binding/tests/verify-zxc-touch-binding.sh --ios-sdk
```

Seven groups cover: refused startup/failed attachment and real HUD geometry
certification, six committed native physics ticks with exact direct
restricted-lab state equality and pressure/steering/transfer/cancel/release
commands, deliberate Gas Lock/explicit foreground+focus Resume/stale
leases, identical/moved/covered/recovered/changed coordinate geometry and
fractional-clock retirement, fresh Reset/capture loss/detach/foreign lease
and weak retired callback lifetime. The added foreground scheduler group
checks the actual backing/flight binding against direct one-tick native
state, zero elapsed debt, genuine held/cancelled/released/short-tap
receipts, Gas Lock, stale epochs, and no implicit Resume; the admission
group retains the strict default, exact half-second bound and rejects
non-ZXC/non-practice policy requests. The reference lab exists **only** in
host tests; application initializer creates exactly one frame owner.
The host synthetic attachment/layout seam compiles out for UIKit. The
optional SDK typecheck compiles the actual UIKit binding and all its
app-module dependencies including the surface, **not** the host seam.

The host-only checks can run on Linux with an available Swift toolchain.
The actual UIKit SDK gate and simulator input test require macOS/Xcode.
Host/static checks do not imply native iPhone execution.
The separately passing frame adapter checks (Mac run `52206987207`,
job `161441670170`) qualified that owner alone; the previous surface host
compile failed without explicit CoreGraphics imports, addressed by the
separate minimal commit above. The strict restricted source gate and
surface/binding cumulative proof still determine actual integration
readiness. Actual foreground simulator view hierarchy and iPhone physical
multi-touch/interruptions, sustained performance and unsupported stop
receipts remain required before release. Nothing here activates the
existing recorded playback or the live build.
