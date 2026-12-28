# Restricted ZXC Sport live projection — full v2 scene only

Inactive candidate. The `GroundedSceneProjection` v1 implementation and its
replay-coverage refusal are **unchanged**. This separate path depends on the
restricted `GroundedZxcSportLab` / `ZxcSportTouchBinding` source, the v1 pure
sprung-matrix helper and the explicit v2 actual full-scene loader/ribbon.
It neither modifies an app project/renderer nor activates a practice mode.

## Exact residency and binding

`CanyonFullSceneryAsset(device:library:colorPixelFormat:depthPixelFormat:
sampleCount:asset:)` accepts only the stock source ZXC Mobile ID, name and
mechanical dimensions backed by the pinned suspension registry. It first
constructs the **actual** `CanyonFullScenery` v2 loader (no raw/manifest
injection, no fallback path or v1 allocation), then constructs one actual
`CanyonFullRibbonMetal` from the exact same immutable verified `SliceAsset`.
Either failure refuses the capability; both GPU owners are private, created
once, and live for its lifetime. No v1 short ribbon is used. It neither
creates a second physical owner nor loads `Playback` from the asset.

Construct `GroundedFullSceneProjection(binding:asset:)` on the same actor as
the actual `ZxcSportTouchBinding`. It holds the capability and a **weak**
reference to the restricted binding. There is no API to choose another
vehicle/mode, recover or restore arbitrary state, get the private frame
owner, fetch/retag a lease, inject a command, forward touch events, advance
physics or sample a second input reducer. `ZxcSportTouchBinding` remains the
sole physical frame and cancellation owner. The controller admits its actual
frame timestamps/leases independently of GPU availability; never gate the
physics clock on MTKView drawable, semaphore, renderer admission or callback.

## Main actor synchronous frame seam

For an admitted drawable, use one scope and the same frame throughout:

```swift
let result = try liveProjection.withFrame(
    drawableWidth: drawable.texture.width,
    drawableHeight: drawable.texture.height
) { frame in
    // Exactly one immutable committed snapshot was read. The v2 scene-view
    // capability was prepared before encoding. Do not query another state,
    // call physics/touch/lifecycle APIs, yield, dispatch or retain the token.
    let pose = frame.pose
    // Draw existing native sky; scene/ribbon/car share pose.camera.
    try liveProjection.drawSkyline(encoder, frame: frame)
    // Bind existing road pipeline/depth and identity model with pose.camera.
    try liveProjection.drawRibbon(encoder, frame: frame)
    try liveProjection.drawBody(encoder, frame: frame)
    // Car: body/optical use pose.sprungModel, wheel ranges use
    // pose.chassisModel; shadow uses pose.position/pose.shadowAxes.
    // Brake lamps use pose.braking (committed normalized filtered value).
    return pose.committedTick
}
```

No duplicate render-time input sample or GPU-dependent simulation. `nil`
means retired/released binding: caller must not keep presenting an old pose.
A throwing preparation means incompatible actual source scope/size/camera;
terminate that render without geometry clamping, replay fallback or changing
controls. Paused/interrupted/terminal yield the last committed mechanical
pose unchanged (the stage can present it once and stop drawing). Explicit
binding reset is the only fresh starting grid. An actual pending drawable
must never advance physics itself; `withFrame` has no timestamp or step API.

`withFrame` prohibits nested/reentrant presentation. A unique process-local
projection token plus generation remains valid **only within the synchronous
non-escaping render callback**; every draw verifies it, and even a throwing
render callback retires it. Copying a frame out of the callback, reusing it
for a subsequent render or a different projection/binding is rejected. No
second snapshot lookup while encoding: the stage must not mutate lifecycle
within its synchronous callback. The binding is never kept alive by this
renderer. `GroundedFullSceneFrame.scenery` is from the actual v2 loader, and
`pose.camera` is exactly that immutable validated view. Source station must
be 0…2400 metres, lateral within Canyon ground contact, actual source yaw/
analytical grade; the v2 camera/three-lap ribbon view gate further validates
its exact 68° projection, current drawable aspect and route corridor.

The body pivot matches the original frozen authored child geometry (pivot
0.347 m, actual committed deflection and relative XYZ spring pitch/roll).
The four unsprung wheels, world origin, ground shadow and stable existing
chase axes use the original ground-aligned chassis transform, not the sprung
model. Source indices 0..<45,948 body and 45,948..<56,796 wheels are unchanged;
actual optical cover/pane path receives the sprung matrix. No fabricated rack,
wheel spin, flight/tumble, dynamic scorer, sound or network activity is added.
The currently qualified material renderer still requires the root's explicit
body/wheel matrix draw-range integration; no app activation by this adapter.

## Independent acceptance

The new source probe reuses the repository's existing unmodified original
ride-oracle/twin trace. For the actual restricted original ZXC Sport 960
committed grounded ticks, three counted rail hits and 123 rail contacts:

- 2,880 chase projections across landscape, portrait and 2.4 aspect;
- **471 formerly missing rail views restored**, exactly original source
  sections 15, 16, 17, 18 in lap −1; all 5,687,632 added triangle submissions
  over these views are the authentic original source windows, not per-frame;
- explicit negative/positive lap boundary controls: five and six original
  section draws respectively;
- 15,360 exact source sprung hierarchy matrix lane checks, original wheels
  would incorrectly move up to 8.885 cm if their ground matrix used spring
  tilt; source ground pose and camera remain separate.

`tests/verify-zxc-full-scene-projection.sh --cpu-only` on macOS replays these
compact **test-only** original commands through the actual fixed native
`GroundedZxcSportLab` and strict native physics tolerance, checks each
mechanical source field, both matrices, exact full v2 selected window ranges,
source missed-view recovery and real previous/next-lap ribbon visibility.
Analogue source commands in this independent test are not a production
projection/arrow injection API. The actual host touch-binding test uses its
only physical transport in the separate GPU gate.

`tests/verify-zxc-full-scene-projection.sh` adds actual compiled native Metal
source shaders, the real v2 bound capability and host touch binding. The
host-resource bundle contains **only v2** scenery resources. It rejects wrong
vehicle, dimensions, and modified route identity; tests inactive grid,
nested/stale/throw/cross-owner frame tokens and invalid drawable, advances
200 actual independent CPU ticks during no rendering, submits the actual
full road and scenery with the single frame, and checks non-flat GPU output
(test-only readback/wait). It then verifies the actual source reverse stop
attempted tick 508, last committed 507, stale freeze, rotation, explicit fresh
reset and retired/abandoned owner rejection. Missing GPU is not a successful
qualification. `--ios-sdk` is the separate actual simulator SDK typecheck
of the projection plus UIKit binding (not runtime).

The original source probe ran on Linux and passed all figures above using
the full v2 resources. Actual macOS Swift/Metal and integrated iOS runtime
must still qualify; no app activation or physical-iPhone FPS claim.
