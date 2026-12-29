# X31 independent Stage lifecycle qualification and future integration seam

This is **host qualification only**, not a Stage edit, project target,
installed game or enhanced visual mode. Reviewed public base
`5d41369275626990abbf399d1ba007d9dbe117d7`, tree
`88faaf8dede27e13b230ab3d91099f5150956c21`. The existing
`stage/CityPracticeStage.swift` is SHA-256
`e8457637f26b709bed1fd589c0c7582abe7703557eb36a4e2a91b5f0174a8d88`.
Only new files here are owned by this qualification. The independent
`app/stage-composed-source-binding` owner supplies its separate proposed
same-file Stage capability overlay; this gate builds a **disposable** copy
from that exact owner, never writes the actual Stage or pretends the
overlay is shipped. The exact Stage copy and binder hashes are pinned in
`verify-stage-lifecycle.py`.

## What the real Stage currently permits

- The stock legacy four-tile visible route owns a real
  `CityVehiclePoseBinding`, `CityChaseCamera`,
  `CitySharedChaseViewOwner` and optional actual
  `CityLiveClearMaterialOwner`. `withBound` checks the opaque Stage epoch and
  readout. `withBoundChaseScene` checks the accepted joint camera, pose,
  material, replay and tile ownership before calling an encoder.
- The advanced `openQualifiedLocalRecovery` is intentionally
  **physics-only**. Its original source reference policy has
  `wallPolicy != .refuseBroadPhase`, so `vehiclePose` is nil. Its
  `visualAvailability` explicitly reports advanced unavailable, or outside
  the qualified zone, even when the body's center is clear. `frame()` and
  `withBound` refuse it; `openChaseOwners` also requires the same fixed
  physical and visual tile set. `sampleChasePair` and
  `withBoundChaseScene` independently require the legacy no-wall lane.
  These are real boundaries, not superficial switches to remove.
- X30's offscreen `CityLogicalFrameAdmission` is valuable proof but opens its
  own one physical session; it must **never** be constructed beside a real
  app Stage and called the live Stage's current frame. The new Stage-only
  source binder borrows the actual Stage's private session and original
  registry, does not own mutable physics or a clock and does not add a
  scene/drawable. Its production live acceptance seam consumes only a
  genuine current Stage Chase+material frame. Presently that seam
  correctly refuses all advanced drawables. There is still no advanced
  real camera/pose/art/presentation proof.

## Minimal source-side hooks and why they belong there

These are the independently supplied proposed overlay's precise narrow
changes, qualified by this test without editing the tracked Stage.

| Stage location | New opt-in capability action |
|---|---|
| Private Stage state near `acceptingFrame` | Optional binding/receipt IDs and noncyclic Stage-owned binder callbacks. Binder borrows Stage/session weakly; Stage retains binder until explicit replacement/retirement. No physical session construction, no duplicate visual clock or second Stage owner. |
| Stage factory while running the advanced route | Create the read-only source binder using this exact `session`, privately captured original `lease`, recovery registry/catalogue, authenticated immutable visual assets and renderer-owned exact terrain selection cache. Never create an independent numerically identical selector for the live renderer. Replace prior binder only once the new binder has been validated. Permit constructor stays fileprivate in Stage's file. Raw session and lease do not escape. |
| `invalidateStageFrame()` after new epoch | Revoke any current composed receipt; invalidate source CPU generations. Actual positive committed ticks, `clearEpoch`, focus/input/timing freeze, explicit Pause/Resume and successful Recover reach this hook. No cut for a fractional zero-tick interval or failed foreign Recover. |
| `dropChasePresentation()` | Revoke composed frame authorization along with old shared camera/material ownership. No reset of independent effective appearance. Keep an installed old flight alive if it has really been submitted. |
| Successful current source camera request | Capture one actual current view and material ID, scope/quality, physical snapshot and independent look generation; supersede earlier receipt even at the same clock. Do not reinterpret numerical equality as authority. Only the exact original fixed Eco reach Double (292 + 172 × .08) is admitted here, not the widened shader Float32. |
| Stage guarded source resolve/prepare | Hold the existing `acceptingFrame` guard across the synchronous binder operation. Recheck all currentness after callbacks. No reentrant Stage input/advance/Pause/Restart or partial output. Independent current look changes and source recapture still invalidate the whole result. |
| `restart()`, before old actual session retirement | Retire/detach the Stage-owned old binder; then let the existing actual Restart complete and replace its own session. On a subsequent explicit running request, create a fresh binding to that fresh actual session only. |
| `retire()`, before physical retirement | Revoke then retire/detach source owner. Do not convert a retained old GPU flight into a false no-flight terminal. Existing Stage retirement remains responsible for actual physical/cache resources. |

The full proposed same-file capability source and generated diff belong to
the separate binding owner. Its corrected exact reach/private-lease/shared-cache variant
uses Stage overlay SHA-256
`0d74421c4e313a0d98408e349411a967241c6012f6db6146ed643d1c6edb8540`,
binder SHA-256
`497beb9bbeb45ec3ac5f1972b3faa1ef32a90ac8b5360671e4a8d909f57b899e`.
Only the explicit host gate can request controlled test camera receipts;
their exact fixture does not qualify a genuine advanced Chase view.

## Actual renderer and GPU-retirement boundary still outstanding

The existing Stage's `pendingMetal:MetalFlight?` is the authoritative
single in-flight command boundary. Its private `commitMetal` registers the
actual driver's terminal callback, retains `VehicleMetalOwners` and the
command; release occurs only after the actual matching
`CityStageTerminalLatch` receives completed/failed terminal. The
`beginRetire` path captures the real old flight and closes the stage; it
asynchronously delivers its exact real drain receipt. The app event reducer
independently tracks actual terminal vs actual presentation. A drawable
already submitted before a cut may still present; clearing UI callbacks
cannot retract that draw. Simulation cannot create a fake completed/presented
receipt. The current source binder overlay does **not** alter any of this.

For a later approved actual advanced camera/renderer integration:

1. Qualify advanced player pose, true camera world across physical window
   changes/Recover, actual source sky/material and current art scope. The
   old wall-policy/fixed-window/visual-availability guards intentionally
   remain in force now. Do not unlock them simply because the controlled
   terrain/traffic/street receipt passes.
2. Extract only the prepared shared Metal pass layer API from X30's offscreen
   coordinator, not its privately constructed `CityLogicalFrameAdmission`
   or synchronous `waitUntilCompleted`. Feed it the real Stage-bound
   accepted source/material/pose and independent actual appearance
   snapshot. In the actual Stage's single synchronous acceptance scope,
   validate the same exact view/projection, targets and every layer before
   opening the shared encoder; recheck current whole-frame admission and
   look after callbacks and immediately before private commit/present.
   A failed layer discards the entire uncommitted command.
3. Extend the private Stage GPU owner/flight retention to carry the
   actual composed render resources and exact accepted immutable look
   snapshot with the submitted command. Preserve the existing single
   `pendingMetal`, `requireNoPendingMetal`, terminal latch, actual device
   identities and submission/retirement handshake. No separate queue
   ownership, forged completion or generic timer-based drain. Old source
   authorization may be revoked immediately; the old submitted resource
   payload must remain strongly held through its real matching terminal.
   Distinguish the old resource owner from the newest effective look.
4. Actual UI must disable/hide stale visible surface on a cut as appropriate,
   and wait for its existing real drain receipt before replacing layer or
   GPU owner. Closure of the stage does not create displayed-time evidence.
   Verify old A flight / B pending, A→B→A, cancelled/stale appearance,
   interruption, physical tick, same-clock Recover/Restart, failure
   terminal, exact old drain, and actual device presentation separately.
   Preserve physical histories and existing app control reset semantics.
   Do not add a new production render path until real Apple SDK/device
   gates and visual content coverage pass.

## Independent host proof

Use exact original source lock
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src` /
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, original Node 24.24/V8 and
Three r187. Reuse actual sealed X24 Recover tape SHA-256
`02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7`
(66,157,197 bytes), actual X30 source corpus
`6e003d43ce970f87fef0b0a42cef0b5c6d0131a0b18298bfbed2d6a4ee9dec33`,
and existing sealed legacy, advanced, composed resource folders.

The new controlled Eco/quiet 305.76 m original Three perspective fixture
comes from the original terrain/street/traffic functions under one actual
camera/frustum. It is not the installed gameplay Chase. Its 23,698 bytes
are SHA-256
`0bc83beca55d0fd57373e177c58ae63dc1ee40396b28e698b5c0980f636d6356`.
It has 32 actual ordered terrain instances, 82 scoped actually drawn street
props, 10 moving traffic candidates (4 sedan and 1 truck visual matrices).
The material values are explicit fixed clear ABI probes, not a claim of
full original live illumination. No generated fixture is added to Git.

```sh
# Once in a shallow clone, fetch only these public historical objects.
git fetch --depth=1 origin 9c9b6057e748332cb172de3b7a96a4158debb9c6 fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f
q=native/ios/city-lab/app/stage-composed-lifecycle-qualification
node "$q/generate-eco-perspective.mjs" /path/to/x30-source.json /exact/node_modules/three /tmp/x31-eco.json
python3 "$q/verify-stage-lifecycle.py" /path/to/oracle-recover.json \
  /path/to/CityPracticeAssets /path/to/CityPracticeAdvancedAssetsV1 \
  /path/to/CityComposedVisualAssetsV1 /tmp/x31-eco.json --negative-controls
```

The optional `X31_BINDING_SOURCE` environment variable selects the exact
separate owner worktree before source composition. The verifier checks the
frozen owner SHA and temporary Stage SHA; it does not silently rebase or
truncate the exact existing Stage. Actual appearance authority uses the
unchanged Ashley owner at `fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f`,
with its own deterministic host store fixture; no Ashley source changes,
new dependencies, real Metal accessory execution or user project access.

The baseline and the overlay execute genuine stock live camera/material
A→B→A, same-clock Pause/Resume, Restart and actual retirement. Advanced
stage executes the real two same-clock original Recover actions and next
120 original raw-control ticks with exactly one existing physical owner,
and all current advanced drawables remain refused. The unchanged and
candidate builds print byte-identical actual native feedback digests
(4,320 Double words, SHA-256
`8cd1af4f6941198f185b7f932ced47adee60e81e526845beca27785203c72476`
on this Linux x86_64 profile) and exact lifecycle query outcomes (122 source action/tick no-draw checks, plus independent initial and Restart refusals). Two fresh original Eco fixture regenerations match byte-for-byte. The
separate controlled source receipt checks prove actual Stage-private
source ownership, exact shared-cache currentness, explicit binder ownership/lifetime and cleanup, not actual GPU/phone/display. Host old packet tests use
the actual portable latch and frame event reducer with explicitly artificial
terminal identities, never a fake drawable/presented time or a device
completion claim. The strict gate compiles independent fault controls. Source compilation failures and fixture failures do not count as negative results. Actual iPhone/Apple GPU activation and
performance remain separate gates.
