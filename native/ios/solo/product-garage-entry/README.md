# Native Lab: direct Garage menu (candidate Build 46)

The original menu already contained a Garage callback, but the product
never supplied it. The player previously had to enter City, wait for
the first real frame, pause, open Garage, and choose Body/Finish.
The home menu now supplies its actual guarded Garage action. It uses
the existing bounded City lease, existing ZXC body/finish editor,
existing persistent appearance, and the same app/dashboard; no fourth
edition, mode, new bundle, duplicate renderer, or physics owner.

The explicit Garage launch is a rendering-only startup of the existing
owner. It cannot grant driving input or engine audio even if a valid
first frame is displayed. The actual matched successful GPU terminal
and positive drawable callback synchronously freeze the world at tick
zero; only then does a deferred UIKit action open the existing Body
board. Existing Finish remains accessible from the Garage menu after
closing Body. Apply/Cancel, stock, saved configurations and manual yaw
remain owned by the qualified existing garage. Dedicated entry never
starts a drive; choose Modes for City Expanded or Downhill. Missing or
unreadable saves are not replaced with stock, and focus/close/cancel,
wrong owner, old display, invalid layout or failed preparation do not
automatically reopen the editor. Ordinary City startup remains its
old path. No new save schema or asset substitutions.

- Build45 base exact graph 008fff2f129e41999bab7fa78ffb89c9119cc7f41a5bc98ffa7a164310481983.
- Candidate 311 source files, graph 4096c9c3ce183988eafc998de039583836d343d95baa970db645c7ad86e9703a.
- Locally verified menu owner and intent: 2,528 assertions, including
  stale/unfocused/occupied selection, incomplete drain, duplicate launch
  and cancellation before/after preparation. Full 311-source parse.
- Actual Stage source regression uses two synthetic receipt orders on
  real zero-tick bounded City, original body and paint, exact orbit and
  rollback, no old-run advance. Synthetic notices are host-only.
- Separate Apple gate reuses the already qualified source/shader asset
  inventory, renders the real frozen garage at 986×455 offscreen,
  compares original fitted/stock pixels, exact rollback and orbit.
  Offscreen GPU completion is explicitly *not* an actual displayed
  frame or UIKit receipt. Device testing still required.
- Same 94 assets, 13 Metal libraries and 47 AIR targets at iOS 16;
  only after both source and Apple checks is an unsigned 0.1.15 (46)
  generated. Existing build 45 unchanged. No main/direct-port changes.

Physical XS Max acceptance: cold launch → Garage → Body automatically
opens after first frame; orbit, switch a body part, Apply/Cancel; then
Finish (paint), return Modes → City Expanded and check saved look.
No driving, audible engine or unexpected auto-resume in Garage. Exit
on focus loss and verify no stale draft reopens. Apple's offscreen
tests cannot validate this device-only path.
