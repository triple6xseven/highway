# Held Burnout / Donut — actual pedals, all compatible driving modes

Source baseline: `1f82e206e08e25eb6a8e63a7e5a40cd6e96fddee`.
Direct/web iOS game only. No native Swift target, vehicle geometry,
physics revision, gearbox, scoring, network or record format change.

The existing Donut / Burnout button (keyboard E on the single driver)
now follows the *actual* selected/negotiated modern axle model. Holding
it gives ordinary throttle + brake; steer with the normal driver input
to turn. The existing grounded staged rollout then line-lock uses the
same real tyre/brake forces, not a spin animation, orientation write,
score award, teleport, or imposed speed. Pressing at speed never stages
a hold later as the car slows. It does not change the preset, override
nitro or treat an explicit handbrake as if it were the dedicated button.

## Mode matrix

| Live mode | Dedicated hold |
| --- | --- |
| Solo Race, guest Race, Free Roam, Drift, Academy | Modern Sport/Pro/Noobies when grounded at low speed. |
| Downhill / Pass practice, timed attack incl. a ghost opponent, both directions | Same modern tyres, route clocks and original quantized input tape. No wider road/guardrail bypass. |
| City streets and connected ridge/mountain | All actual modern City presets, including Adrenaline and Downhill. |
| City LAN/Global and Downhill network guest/host | Same local driver's negotiated physics and unchanged normal command/pose protocol. No host-only preset switch. |
| Live City arena/event/daily, competitive Race | Explicit hold supplies only the ordinary inputs a driver could hold manually. Existing scoring untouched. |
| Split/co-drive on fine-pointer desktops and supported hybrid clients | Separate remappable E (P1) and N (P2) in split-input, ordinary per-seat key/pad gas+brake still works. |
| Classic, pre-crest archival model, unsupported prototype | Not a line-lock-capable current axle profile. No fake burnout or automatic preset change. |
| Paused, rewind/replay, countdown, away/waiting/finished network stages, cinematic, garage or non-owning seat | No driving authority; no stale hold to restore. |

A pure-touch phone/iOS device does not offer a separate split driving
touch surface: main.js disables the split entry key owner on coarse
devices with no fine pointer. On supported split clients, both the
standalone split screen and the shared-road companion run consume
`splitInput.states[0/1]`, not the original single-driver `createInput`
HUD. No fake second touch HUD or cross-seat pedal injection is added.

Do not infer that a particular narrow road can support a full 360°
rotation. Normal curbs, guardrails, body contact, original reverse and
score protections still apply. The connected road can physically block
or stop a turn.

## Ownership

The existing single-driver contact remains the only input owner. All
current HUD instances share a canonical action via the separate HUD
instance helper, while each pointer retains its own captured surface and
effective slide target. Removing or hiding a copy revokes only its
contact and any parked Restart receipt; a stale duplicate cannot own
a subsequent driver's move. A dedicated hold ends on release/cancel/
lost capture, hidden page/blur/reset, route/role/warp/preset mismatch,
unavailable command source, or invalid contact. Existing manual pedals
remain when the dedicated hold is released. The former implicit
throttle+handbrake stunt interpretation is retained only in its original
casual scope: widening the explicit control does not transmute unrelated
manual competitive input.

The split input has independent per-seat owners. E/N only occupy new
canonical slots; the existing keymap preserves a saved mapping that used
either physical key. Device exclusivity, phase change, role/warp or
preset change retire the old hold with no rearm until a new contact.

## Qualification

- Before change, original actual solo Race, Pass practice, City guest
  and Mountain guest all failed eligibility. The new split tests fail
  5/5 on the exact baseline (no key mapping/hold).
- After change, 111 focused tests (real route feedback and input/
  duplicate-contact/keyboard/ghost and pad-policy regressions) pass
  with the exact current separate HUD instance helper. Thirty-four
  uninterrupted modern driving cases compare the dedicated command to
  the original manual two-pedal command using separate real game
  owners: actual line-lock and driven-wheel slip, identical body and
  scores, including both pass directions and locked online guest
  presets. Four dedicated steered turns (City Sport / Free Roam Pro,
  both directions) cross 360° using the real solver. No seeded speed or
  turn; rolling constructors are physically braked to a crawl first.
- Original Chromium landscape `tests/burnout-input-live.mjs` passes with
  actual CDP touchStart/touchEnd/touchCancel, keyboard and independent
  gamepad gas/brake; straight stopped wheel-spin reaches ~30.48 m/s,
  real steered arcs exceed 13.74 radians in both directions. The normal
  accelerator remains usable when the hold or regular brake is released.
- Split actual standalone downhill and co-drive City tests confirm
  separate seat ownership, physical wheel spin and release, custom
  keymap compatibility, exclusive controller, pause, recovery and stale
  mode/role refusal.

Run:

    node --test tests/burnout-control.test.js tests/donut-gesture.test.js tests/touch-contact-lifetime.test.js tests/highway-brake-pivot.test.js tests/split-burnout.test.js tests/split.test.js tests/browser-gamepads.test.js
    CHROMIUM_EXECUTABLE=/path/to/chromium node tests/burnout-input-live.mjs

This is cloud host/Chromium evidence, not physical iPhone or native
Lab evidence. Final integrated HUD layout, web build and IPA packaging
remain the responsibility of the integrating owner.
