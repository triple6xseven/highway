# Native Lab: render-only frame rate, candidate Build45
Adds View → Frame rate (Auto/30/60) to the existing settings transaction.
Original iOS graphics source explicitly returns 30 and 60 for the same
saved target across 32 quality/PC/adaptation combinations with saver off.
Native Auto retains the historical behaviour (display callback City,
60 FPS Canyon). Saved unsupported 120/Unlimited values are preserved on
unrelated edits and shown as unsupported Auto fallback, not silently reset.
Other quality/AA/resolution/adaptive controls remain unavailable.

Actual Bounded City and Expanded City keep their original scheduler,
120 Hz input/physics/collection and camera/material lifecycle. A permitted
render attempts a fresh drawable; otherwise the existing observe-only path
consumes the exact current interval with no draw-plan construction, no stale
frame, no catch-up burst, and no new timer. First-display gates bypass the
limiter; each new run resets it. Pending GPU still takes priority. In Canyon
only the actual MTKView preferred frame rate changes after renderer setup;
its separately-owned CPU display link is untouched. No shader, asset,
draw distance, sample count or contact solver changes. City logs describe
the requested target; Downhill labels its export target separately from
historical capture data. A requested rate is not a measured presented FPS.

Pinned Build44 graph 06d01b31057c22fd0c1449f367cf00f26b8f93439c12b26e782a3e226100ea12;
generated 310-file graph 008fff2f129e41999bab7fa78ffb89c9119cc7f41a5bc98ffa7a164310481983.
New rate type, six localized owner changes. No change to previous recipes,
main, direct port, assets, Bundle ID or existing saved schema.

Local original JS comparisons 32/32, 6,309 cadence callbacks under 30/60/120
Hz timestamp streams, five actual settings file round-trips, no stale
draft write, exact 120 Hz reference clock. Actual product Stage comparison
at 30 and 60 on a common 120 Hz input stream: each A/B 240 total physical
ticks, respectively 90/60 deliberately observed-only intervals, 31/61
matching fresh draws with exactly equal physics, camera, materials. The
existing 240-tick gate test and source regressions (including actual atomic
collection) passed unchanged. These are source-plan counts, not phone FPS,
thermal, battery or actual GPU timing. Apple iPhoneOS SDK check, strict
previous actual Metal A/A/B and archive verification gate the same-bundle
unsigned 0.1.14 (45) engineering IPA. No claim of physical phone validation.
