# Original native City stock reduced Chase (inactive)

Exact integration base: published stage/pose commit
`0e528bfd6d65342f36ddedb84172b92fd0092a71`, tree
`661c6c1794ba8c4e57552836449893f2606e1d98`. The existing pose paths from
`b7427c556d0ce703f26f96a9a24209382e096d2b` are identical. Original City web
source `9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src` tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187.

This component supplies an authentic bounded **reduced motion, ordinary
stock ZXC31 Chase, no fisheye** camera for the already committed City pose.
It does not activate a stage/application or claim full City visibility,
normal-motion cinematic mount, special optical capture, glance/rear,
bonnet/cockpit/driver, ridge/flight/rigid tumble or physical phone FPS.
No alternate camera or Canyon helper is used when the scope is unavailable.

## Exact source camera and clearance

`city/view.js` supplies stock reduced-motion exterior Chase: landscape
53° vertical FOV, eye height 2.32m, desired boom 6.14m; portrait 64°,
2.78m and 7.53m. Original source `camera.near=.23`, `far=915`; aspect is
actual width/height (bounded admission 0.4…2.6, dimensions 128…16,384).
Reduced mode disables cinematic ChaseMount, Nitro lens cue, procedural
shake/roll; original non-fisheye `lens.framedFov` is identity. No ridge
blend/view offset; call equivalent `commitCityProjection` and original
Three `lookAt` view/perspective with GL→Metal clip z only.

Consume the already verified `CityVehiclePoseFrame.sceneBearing` and
`verticalBase` directly. Its source signed slip/reverse direction and
bearing/base damping are not reimplemented. Original camera **boom only**:
first ray from base+1.12 with signed source grade; pull in immediately,
damp extension at 5.6 using actual display interval; source squeeze,
re-rise and optional second clearance ray; position above actual original
terrain `elevation` at the eye (+.71 minimum), source lookahead and target
height. Source `city/view.js` verbatim branch is the independent oracle,
not a guessed chase distance or a simulated visual vehicle.

`CityChaseWorld` borrows the existing actual `CityTileCache` and accepted
immutable window; stage owns the real cache/archive. It checks the original
camera-relevant source static membership, full bounds, area and optional
local mouth rail `(c,s,hw,hd)`, and all 41×41 original height words **once
per admitted window**. Independent actual original JS regenerates four
per-tile SHA-256 receipts including canonical JSON zero sign; Linux host
SHA seam exists only when Apple CryptoKit is absent. No additional cache,
height decode, per-frame hashing, renderer collision or physics solver.

The full original nearby arrays in the four Helios scope tiles are exactly
38 original static objects (tower, sceneProp, portal including four actual
mouth rails). Source proof checks there are **no** copper/orchid stems,
canopies, shaped rocks, gallery lamps, or tape-beach dynamic shelter
objects. Copy the original slab math from `walls.js::boomLength`, including
near-plane pad, strict interval overlap, axis/rise deadbands, torus-relative
positions and actual rotated-mouth local frame. Select original **midpoint
nearby list**, not the physical body wall occupancy mask. For camera eye
ground use existing source triangular `baseHeight` from the exact admitted
window, not collision-floor/curb, nearest vertex or bilinear approximation.
If the midpoint or eye crosses an unavailable owner, fail closed. No scope
extension, fabricated obstacle, dynamic shelter handling or other district
camera geometry is qualified.

## Lifecycle and stage hand-off

A camera binds the actual existing `CityVehiclePoseBinding` and a validated
world receipt. `sample(displaySeconds:resetView:width:height:mode:pose:)`
is a single deliberate presentation event. Pass the stage's **actual
pose sampling closure** using the exact dt/reset supplied to it; this calls
the existing pose sample once and the camera consumes the same accepted
pose generation. Do not separately pre-sample or calculate camera time from
fixed physics ticks. First use needs an actual explicit Chase cut/reset;
subsequent samples retain only source boom history. Reusing an already
accepted pose token is refused; duplicated GPU/read callbacks do not
advance source boom, yield new poses, rehash assets, or step/mutate physics.

New camera receipt is authoritative only while exact pose token, camera
generation and validated cache window are current. Stage's own epoch is
still mandatory for same-tick pause→resume, and must invalidate camera
frame admission alongside the existing pose invalidation. `replaceWorld`
accepts a newly authenticated current window of the **same cache**, not a
foreign cache; valid changes keep source boom history. A rejected camera
query *after* a legitimate pose sample or late presentation callback failure
cannot silently skip that source interval and draw old state: next camera
sample needs a deliberate source reset. Refusal before pose sampling leaves
current state unchanged. This projection does not own stage, input, lease
admission, app, view mode or draw submission. Existing fixed overhead draw
owner must NOT be advertised as playable Chase until an actual joint view
integration and Apple acceptance; the `metalClip` columns and eye are
prepared for one shared scene/vehicle-camera contract.

## Qualification

`sh tests/verify-city-chase.sh --cpu-only` independently executes the
original raw City.step traces, original pose sample witness, original
`walls.js::boomLength` and verbatim exterior camera block, and real Three
`PerspectiveCamera`/projection. Test landscape, portrait and resize
cadences, signed reverse, source actual blocked starts, and direct read-only
ray diagnostics over every scoped original static object. The source
instrumentation only records which already-original slabs shorten each
actual ray; its numeric result is checked against unchanged original
`boomLength`. Native tests drive actual admitted City session from raw
commands, use actual world/pose owners, compare source eye/target/boom and
all view/projection matrices, and challenge invalid mode/dt/viewport,
missing neighbouring tile/actual camera reset, stale/foreign world and
pose, repeated read/sample, callback failure and same-length source
height/collider changes. No caller pose is written into simulation.

Verified Linux source fixture includes 2,712 camera samples (237 reverse,
57 aspect changes, two actual occluded/squeezed camera rays) and 13,680
actual static ray diagnostics (8,238 shortened, 756 limited by mouth
rails, 4,161 zero clearance). Original eye height floor-dominant branch
was not hit in these real trajectory samples; its exact expression and
actual eye floor height are checked, no positive-clamp or whole-City claim.
`--negative` compiles actual wrong body occupancy and snapped release
mutants and requires source oracle failure. `--ios-sdk` additionally
requires actual Apple Swift target typecheck; host math does not establish
Apple GPU rendering, app integration, camera visibility or device FPS.
