# Restricted native live ride integration gates

Current published IPA remains the recorded ZXC Canyon preview. This branch is
a **composition candidate**, not an enabled live game.

- Single `ZxcSportTouchBinding` is the authoritative restricted Sport owner.
  It accepts real touch events and owns ticks/leases/lifecycle. Its immutable
  snapshot is the only input to the live renderer.
- The stage owns an independent frame clock/tick callback. GPU admission and
  drawable availability may drop a visual frame, never physics ticks or touch
  releases. Pause/focus/background/retirement use the binding's existing
  explicit rules; a foreground return does not silently resume.
- Live and recorded modes select one scene representation at initialization;
  do not retain both full scenery/ribbon and old replay scenery/road GPU
  meshes. Share the existing sky/road/material pipelines. This candidate
  uses the actual full source scenery and ribbon, not the replay-scoped
  resource or a synthetic visual fallback.
- `withFrame` provides exactly one committed snapshot and a synchronous
  scoped render token. Use the same camera/station for sky, full ribbon,
  canyon bodies and vehicle, with separate chassis/wheels and sprung
  body/optics transforms. Keep road contact shadow beneath the chassis.
- Unsupported reverse, takeoff, unsupported layout or coverage must be
  visible lab states. Freeze the last committed state, do not synthesize
  motion or silently switch to the recording. Explicit reset/restart creates
  a fresh owner.
- No online transport, save migration, unconstrained vehicle/profile
  selection, global physics parity, or physical iPhone performance claims
  follow from this bounded practice lab.

## Acceptance before any live release

1. Original exact restricted ZXC Sport physics gate; frame/binding host and
   iOS SDK tests, with actual lifecycle/terminal negatives.
2. Source full 20-section/ribbon geometry and native v2 loader GPU A/B;
   recorded camera visuals must remain unchanged, missing live source
   geometry restored.
3. This composed scope test (actual hosted Metal frame, independent CPU
   ticks, stale/nested/token rejection and full source witness); iOS SDK
   typecheck and existing recorded project check.
4. App mode entry must be explicit, accessible and labeled as restricted
   offline practice. Test switching, reset, pause, rotation, background,
   actual UI touch, resource teardown, frame/CPU/GPU diagnostics and
   original recorded baseline.
5. Exact unsigned device build, actual simulator render/control evidence,
   then versioned IPA publication. Physical iPhone FPS/heat and after-
   screenshot behavior remain separate device tests.

The full v2 projection and owner are separately qualified before their
activation; the all-mode Kaido Pro numerical issue remains a different
strict gate, not excused or silently changed by this first ZXC Sport scope.
