# X32 actual Stage advanced view lifecycle: qualification, not activation

This is a new independent host review on X31 public
`6a8e18e2c2f3df27a06c3a1b7160ed531bb2b66c`, tree
`33602496a5912b3e3232c545b42c6b5cf1000222`.
The actual `stage/CityPracticeStage.swift` still has SHA-256
`e8457637f26b709bed1fd589c0c7582abe7703557eb36a4e2a91b5f0174a8d88`.
The existing X31 source-binding proposal is separate from the tracked
Stage. This qualification **never edits the tracked Stage, app, original
pose owner, current player renderer, source binder, project or CI**.

It first compiles the original unchanged native Stage for an independent
baseline. It then generates a fresh, disposable X31 proposed Stage copy
and appends a narrowly host-only X32 controlled review seam. A new
accepted advanced grounded pose wrapper and a deliberately unsafe legacy
pose projection both borrow **the exact same actual private physical
session** solely for numerical A/B comparison. Neither advances physics or
is allowed to draw. No extra production presentation owner is proposed.
The actual advanced Stage continues to return no current drawable/Chase
frame. This is separate from an iPhone proof app or a playable native city.

## Concrete defect before the seam

The pinned original `src/city/view.js` lines 370–377 establish:

- `newRide=g!==last||g.warps!==warp`
- `reset=newRide||effectiveView!==previousView`

The source passes that exact cut to the original `SteeringPose.update`
(line 396), resets yaw/base at line 419 and resets boom at line 471.
A successful Recover increments the actual source warp even at identical
clock/odometer/coordinates. The original steering owner's reset is
not merely a new receipt token: both wheel phases are re-anchored to
`car.s/radius%tau`, excess is cleared, and yaw/base/boom settle to the
new ride without interpolation from the previous location.

The legacy `CityVehiclePoseBinding.invalidateFrame()` deliberately
preserves the original presentation history (axle phase, previous
bearing, vertical base). Its `sample(...resetView:false)` detects a
new binding and explicit reset, **not** an advanced native recoveryWarp.
This is correct for the legacy four-tile no-Recover route but incorrect
if it is merely installed for the advanced physical lane and the
existing Stage `clearEpoch()` calls are mistaken for genuine source
ride resets. The actual Stage `recover` currently commits the native
receipt then calls `freeze(.paused(.recovered))`. It keeps the actual
physical owner, clock, station, damage/traffic history and lease.

The harness supplies the missing counterexample: from the real original
`recover-orbital-stopped` (tick 480) and `recover-original-pass`
(tick 198) actions, sample the actual native Stage with nontrivial
visual history before Recover, then prove the correct source reset
against the unchanged legacy projection's actual **different** numeric
result. At the stopped Orbital Recover the legacy continuation is wrong
by 1.524 rad on the front axle and 0.936 rad on the rear; at the pass
Recover its old vertical camera-base reference is 1.280646 m rather
than the source reset 0.950204 m (0.330442 m error). Also test two original same-position/t0 Recover actions, where
values can be numerically equal but new warp/receipt authority is still
mandatory. No source expected pose, position or history is injected into
native simulation; it receives only original raw control commands.

## Correct actual Stage seam for a future advanced view

The following are exact source-side boundaries to preserve. The X32
controlled host probe is intentionally not an installed Stage route.

| Actual Stage operation | Required prospective view effect |
|---|---|
| Open an advanced Stage | Actual one native session remains private. Construct the advanced grounded pose owner from that exact session and its original privately captured lease. Attach one advanced camera to that actual pose owner and authenticated immutable camera world; bind source terrain/cache, material and look to the same current receipt. No new physical session or uncontrolled external clock. |
| Positive committed native tick / `invalidateStageFrame()` | Revoke only current pose/camera/source packet admission before another render. New outer frame/pose generation is required; retain source axle/yaw/base/boom histories and effective look. `advanceBatch` performs actual physical window hysteresis before each raw step; failed admission/step freezes and cuts, even with zero committed ticks. |
| Fractional or zero-due callback, rejected stale run/receipt, invalid pre-sample inputs | Do not simulate, advance presentation history, reset ride, or revoke a still-current valid frame unless the real lifecycle specifically invalidates it. |
| Plain Pause/Resume, focus interruption | Existing `clearEpoch` resets raw input and fixed-clock remainder, invalidates the run/current views. Same numeric readout after resume is not a valid old token. Ordinary source pause without a ride/view change preserves existing visual history; explicit reselected camera mode remains a separate source reset. Do not blanket-conflate every epoch with warp. Legacy app's previously qualified reset behavior is not changed here. |
| Actual successful Recover | Let actual source native transaction commit first, then invalidate current pose/camera/material/source receipts as part of the existing stage cut. The advanced pose wrapper must observe the actual changed recoveryWarp and force source reset even with unchanged tick/time/position and caller `resetView:false`. Camera's effective boom reset must come from this same accepted pose cut, not an independent time or pose sample. |
| False/foreign/missing Recover | Native source receipt authority and competitive terrain check must refuse before any mutation or source cut; no pose reset or old-frame discard at this boundary. |
| Restart | Build fresh native owner only through existing explicit Stage Restart. Retire old prospective view and composed binder before retiring old physical lease. New owner has fresh actual ride semantics; no previous warp, rack/base/boom or lease can authorize it. Preserve an already submitted old GPU flight to exact terminal. |
| Close / retire | Revoke admission and retire prospective view/binder; existing Stage handles actual native/cache retirement. Do not report a drawable, completion or clear a real outstanding flight solely because the Stage or view is no longer current. |

The old `CityPracticeStage` remains deliberately unable to draw advanced
physics: `vehiclePose` is nil by policy, `visualAvailability` is
unavailable, `frame()` and `withBound` refuse, old
`openChaseOwners` needs equal physical/visual four-tile windows,
and `sampleChasePair` plus `withBoundChaseScene` require
`wallPolicy == .refuseBroadPhase`. Do not delete these independently
qualified legacy guards. The new route must have separately source-
qualified advanced pose, camera geometry, actual material and view
receipt; ordinary stock Chase must remain on its tested path.

### Camera/lease/failure audit (independent source review)

The old `CityChaseWorld` borrows a fixed accepted visual-cache window,
authenticates only four source tile IDs and uses only the corresponding
original static collider schema. It is not safe to silently reuse it
for six-tile rolling advanced physical windows or infer its height
geometry from the physical collider lease. The actual original
`walls.js::boomLength` includes the dynamic tape-shelter check and
copper/canopy/orchid/gallery/rock branches. A broader immutable camera
world must source all those geometry values, preserve exact original
traversal/height interpolation, and conservatively refuse potentially
relevant dynamic shelter state if the actual live state is not qualified.
No fabricated floor or wall response. Keep camera-world visual context
separate from actual physical admission.

The X32 advanced camera candidate accepts the typed advanced pose
receipt and uses its effective `didReset` to compute boom, genuine
GL clip/frustum and separately converted Metal projection. Original
`city/view.js` sets near=.23 and far=915 on this source mode; the
Eco skyline is a separate material/reach limit, not a replacement far
plane. Exact original source material reach remains Double
`292+172*.08`; widening a Float32 uniform is not numerical identity.
A candidate camera with `needsReset` after creation or a failed late
camera sample requires an explicit source view reset to proceed; real
Stage must provide the initial/late-failure reset, not assume a nil old
receipt is proof of no pose advancement. If a legal ongoing view observes
a committed warp, the accepted pose's mandatory warp reset must settle
boom even if caller resetView is false. Ordinary frame invalidation
alone must not erase source boom history.

Keep source sampling/inspection guarded under the existing private
Stage `acceptingFrame` boundary, not a separate public callback that
can pause/Restart/step the actual session during a partially composed
frame. Reject reentrant source changes; check exact current Stage
after external appearance or resource preparation. A failed view
after pose sample may require a deliberate fresh view cut; do not
advance another pose interval as an implicit retry or roll back actual
committed physics. The prospective new view binder must derive its
Stage, run, epoch, actual owner/lease, source tick/warp, pose/view/
material and current appearance from real authority. A copied numerical
readout is never a substitute. The X31 same-stage source binder
already validates exact current Stage capability; a host controlled
camera fixture is not a production advanced camera receipt.

### Old actual committed GPU flight

Do not replace the real Stage's single `pendingMetal:MetalFlight?` or
`commitMetal` path. Extend only private resource retention needed for
an admitted genuinely composed command (actual render assets + exact
immutable pose/view/appearance snapshot). Clear current authority at
the actual source cut, but strongly retain already submitted old A
payload while B is prepared/equipped and until the actual exact driver
terminal. The current stage/camera/appearance can be different by then.
A failed command is terminal, not a displayed frame. A stale completion
or presentation callback cannot become a fresh view receipt. The
existing `beginRetire` captures the old real flight and sends exact
asynchronous drain; the app waits before replacing the real layer.
A drawable already actually submitted before a cut may still present
and cannot be retracted by changing a receipt. No fake presented time
or synchronously waiting/rendering a replacement partial frame.

Existing X31 portable old-flight and actual source lifecycle tests
remain required; this X32 test does not run or simulate a Metal driver
or claim old command lifetime was verified on an Apple device.

## Reproduce

Original source archive commit
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src`, tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`. Reuse the exact original
X24 Recover tape SHA-256
`02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7`
(66,157,197 bytes), legacy/advanced/composed sealed packages and exact
X31 controlled Eco witness SHA-256
`0bc83beca55d0fd57373e177c58ae63dc1ee40396b28e698b5c0980f636d6356`.
The new compact source witness uses the original pinned SteeringPose
class on the immutable original source snapshots and the exact source
reduced yaw/base formulas. A deliberately broken replay omits warp reset
but retains the same numerical snapshot/presentation cadence. Actual
native controls are exclusively the original raw input commands.

Original Linux x64 Node24.24/V8 `13.6.233.17-node.66`, Swift 6.4.4.
A shallow clone requires the original source object, not another agent's
mutable repository. Use the independent fixed advanced pose source in
its new path (or `X32_POSE_SOURCE` for pre-composition worktree).
The verifier pins its exact hash
`847b15d544fe59cc94e8b7450037208159b6174400c60526218ef86d7e2c723c`,
the exact public X31 composed binder
`497beb9bbeb45ec3ac5f1972b3faa1ef32a90ac8b5360671e4a8d909f57b899e`
and original disposable X31 overlay
`0d74421c4e313a0d98408e349411a967241c6012f6db6146ed643d1c6edb8540`.
It copies the foreign pose source into temporary storage before compiling
any test/control, so concurrent owner changes cannot mix versions.

```sh
git fetch --depth=1 origin 9c9b6057e748332cb172de3b7a96a4158debb9c6
q=native/ios/city-lab/app/advanced-view-lifecycle-x32
node "$q/generate-warp-witness.mjs" /path/to/oracle-recover.json /tmp/x32-warp-source.json
python3 "$q/verify-stage-view-lifecycle.py" /path/to/oracle-recover.json \
  /tmp/x32-warp-source.json /path/to/CityPracticeAssets \
  /path/to/CityPracticeAdvancedAssetsV1 /path/to/CityComposedVisualAssetsV1 \
  /path/to/x31-eco-camera.json --negative-controls --jobs 2
```

The new original witness is 213,294 bytes SHA-256
`acefe3aac8917c42255c9d3d910f8679d57bd5dc76fb495b6e5cbbf82498c767`,
706 sampled source states (390+249+60 periodic, three initial, four
actual Recover), four mandatory source warp resets and two nonzero
legacy numerical counterexamples. Two independent source generations
produce identical fixture bytes. The real original Stage baseline
commits 1,398 selected raw source ticks, preserves all four original
Recover outcomes, refuses actual missing terrain and zero-commit line
lock, and still accepts genuine stock A/B current live Chase. The actual baseline and disposable probe output match exactly: 45,120
binary64 native feedback words (SHA-256
`9e7eb040f323b9feb1a633768b09ca4727f133333970ac2cf68c6f1b4e49ed98`
on the tested Linux x86_64 host). The 706 actual source view comparisons
check 8,472 numbers of the safe advanced and unsafe legacy outputs,
all four mandatory source resets, three ordinary same-clock pauses
with retained history, 703 stale old sample refusals, two same-Stage
X31 composed/X32 pose cuts, 1,405 actual no-draw checks, and unchanged
stock camera acceptance. The
independent frozen camera/world owner, real advanced render/Metal/Apple
device and app activation are separate future gates. Nothing here changes
visible game, IPA, actual performance or the installed Stage.
