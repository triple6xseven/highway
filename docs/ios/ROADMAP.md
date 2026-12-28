# iOS roadmap: gates before expansion

## A · Stabilize the bundled release

- [x] Build unsigned arm64 local IPA from pinned source; owner reported launch on actual iPhone.
- [ ] Fix native-origin multiplayer and records, without changing protocol or save origin. Verify Worker negative cases and web compatibility before deploying.
- [ ] Consistent genuine font weights and wide responsive layout; verify physical landscape touch and no overlap.
- [ ] Deliver the rotation/allocation fix and new Wide Fisheye default; retain explicit opt-out and graphics quality.
- [ ] Repeat matched sustained PWA/IPA device runs, including background/foreground and screen rotation. Compare exact effective settings, not just menu labels.

## B · Native vertical slice

1. Build an isolated, reproducible arm64 MetalKit target with macOS CI; no signing secrets in Git.
2. Select one existing downhill and one car. Export an immutable route/vehicle
   reference from the same commit, with stable IDs, units, licensing and hashes.
3. Render road, sky, car, camera and the essential light/material witnesses.
   Use recorded inputs / poses first; do not introduce new driving physics.
4. Capture identical views, resolution, AA and environmental settings on the
   actual target. Instrument CPU tick, render submission, GPU interval,
   frame misses, memory, resource lifetime and available thermal state.
5. Measure cold and warm runs (at least 60 s and 20 min), interruptions,
   resume and repeated route entry. Record p50/p95/p99 frame times,
   stalls over 50/100 ms, native memory high-water mark, and drift after
   repeat loads. Aim for stable 60 FPS (16.67 ms), but report actual measured
   outcomes; no FPS guarantee or artificial degradation to reach a target.

Proceed only if the physical-device result is materially better at matched
visual quality, with no correctness or memory regression. Otherwise retain
the bundled release and revise the experiment; no forced migration.

## C · Transfer validated mechanics and online

- [ ] Deterministic reference runs: braking, launch, drift, jump, land, reset,
  contact, tuning and score. Compare serialized checkpoints to existing code.
- [ ] One native road session, same handling, tuning and finish rules.
- [ ] Two-client local relay and real web/native interoperability; close,
  reconnect, incompatible versions, lost responses and invalid input.
- [ ] Native save migrations bounded and reversible. Never erase PWA/IPA saves.
- [ ] Only after these gates, more routes, streaming City, garage, HUD, radio
  and social interactions. Maintain a working Web/IPA alongside.

## Release evidence

A built binary, green CI, uploaded artifact, actual deployment and physical
iPhone validation are distinct states. Mark each separately with exact
source SHA, artifact checksum, device/configuration and test results. A
failure in one gate is a blocker for expanding that target, not for shipping
unrelated qualified web fixes.
