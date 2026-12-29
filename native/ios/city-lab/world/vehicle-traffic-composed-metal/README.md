# X30 moving traffic in the shared City pass (isolated candidate)

The X29 material and X28 exact moving mesh remain unchanged. The preceding
X27 traffic source adapter admitted just four visual tiles; every complete,
nonempty source view in that restricted proof had reach 85 m. The X29 full
terrain selector expects reach 292–464 m. Thus directly combining X27 and
X29 could not yield a genuine broad, complete same-camera City frame.

This new directory makes the existing exact original full-world visual height
field available to the same physical City session's read-only moving traffic
authority. It does not expand the physical archive or mutate the game, input,
collision, car timetable, parked cars, debris, world or Stage. The source
registry and heightfield loads use the existing pinned immutable owners.
There is no per-frame digest, JSON parse or rescan of the 720² height field.
Each center/axle is the original ordered periodic triangle interpolation of
the source Float32 grid. The Data handle retains immutable shared backing;
each sample reads four little-endian values, without rebuilding a tile owner.

CityTrafficFullContextAuthority owns one process-local epoch and latest
capture sequence. It binds a weak actual session, same physical lease,
verified registry, immutable terrain resource and live source history. The
stamp includes tick, exact clock, recovery warp and position. A foreign frame,
wrong query, missing/retired owner, paused session, changed history/warp/tick,
explicitly cut generation or superseded capture cannot pass. A failed
same-owner query retires the previous capture, not a fallback. As before,
the coordinator must cut on pause/resume, Recover, focus or resource retarget.
This type does not infer a pause/resume epoch from an unchanged physical
snapshot. It cannot authorize a Metal submission, and it does not fabricate
the not-yet-composed parked and explosion meshes.

## Coordinated render API

All types are in the new directory, without project or app target edits.

1. Source coordinator creates CityTrafficFullContextAuthority(session:registry:resource:),
   calls begin(), capture(query, run:), and matchesCurrent(frame,run:query:)
   in its actual current source frame. Ordered stable sedan/truck IDs and
   original compacted transforms are frozen in that frame. Use a single
   capture for the shared camera. Generation change via invalidate() and
   begin(); retire() is terminal.
2. CityTrafficComposedMetal(device:library:archive:) builds just one immutable
   mesh/index pair per original moving model and one opaque pipeline. Pass its
   dedicated X30 generated library, not the original X29 standalone library.
3. The coordinator's accepted source closure calls
   prepare(authority:run:query:frame:glClipColumns:material:width:height:).
   The full source frustum must agree with the exact Double Three GL matrix,
   before packing. Material reach agrees with that query. The outer
   coordinator still binds one genuine current eye/material/camera/generation
   and attachment, including the actual render target dimensions.
4. validate(command:descriptor:plan:) checks source, owner, device, and a
   single 2D .bgra8Unorm_srgb / .depth32Float attachment pair, sample
   count 1, exact width/height, level/slice 0, render-target usage, no resolve,
   stencil or extra color target. This is before constructing the encoder;
   the caller retains exclusive ownership of the exact validated descriptor.
5. The same coordinator opens its one encoder and sets its viewport/scissor.
   encode(encoder,descriptor:plan:) rechecks source and descriptor before
   any commands, preserves original stable sedan then truck group order, sets
   opaque depth write / LessEqual and no cull. Copied instance constants are
   bounded at 48 matrices/3,072 bytes per chunk; no borrowed cyclic buffer.
   Returns actual stable ID and draw/index/instance-constant counts. It
   neither starts/ends a pass nor clears, commits, presents, changes targets,
   or advances simulation. Metal cannot introspect an encoder's descriptor,
   so the outer coordinator's single exact validated pass is mandatory.

The original X29 shader material outputs linear values after Three r187
EOTF. The shared sRGB BGRA attachment encodes them once at storage;
nothing swizzles fragment colors or applies another transfer. The X30
generator verifies both old MSL and shared material-header SHA-256, preserves
all old paint, brake, lamp, trim, derivative/light, glass, reflection and fog
expressions, changes only the clip depth conversion and entry names. GL
[-w,w] to Metal [0,w] occurs after world projection, with precisely the
same 0.5f*(clip.z+clip.w) operation as X29 terrain. Separate names
highwayCityTrafficComposedVertex/Fragment prevent accidentally loading
the standalone X29 library with a different clip convention.

## Actual independent source and host proof

On actual Linux Node24.24/V8 with Three 0.187.0, sealed original X27 source
tape (2,315 raw ticks, 177 true source CPU camera/frustum views, 3 same-clock
Recover actions), every source stable candidate order and original moving
matrix:

- 3,757 original candidates, 2,678 original rendered matrices (42,848
  Float32 words exactly), 13,390 exact Double center and axle heights.
- 59 real original source views with reach ≥292 m containing both kinds.
- 177 actual original matrices reconstructed independently from the original
  camera recipe (all 6 original Three frustum planes exact), bound to current
  traffic and terrain material ABI; source clock, physical snapshot and
  stable order independently checked.
- The previous 2,397 source-visible rows losing their center/axle coverage
  under X27 are accounted for here. No physics coverage or app activation
  claim. The actual broad west-return / initial / tick 0 / wide witness
  has reach 400 m, 35 source moving draws. This is the original qualification
  top-down camera, not an actual playable Chase frame.
- Actual optimized Swift 6.4.4 host: source/tick/Recover/wrong camera/foreign
  authority and superseded frame checks. Invalid new queries cannot
  resurrect old frame. All four optimized Swift mutants compiled and failed
  the intended source assertion: flattened height, omitted latest-capture
  identity, omitted Recover stamp and omitted frustum. These are separate
  from Apple SDK/GPU qualification.

The differential uses a real Mesa 25.0.7 GLES 3.2 llvmpipe 1024² sRGB
RGBA attachment and Depth32Float, not a linear RGBA or mocked GPU. Actual
same 35 original source models/matrices from the broad witness; actual
original Three shader versus candidate X29 shared material math with
precomposed GL clip. Introduces a synthetic nearer opaque rectangle to
audit order in a single pass, not artistic content:

| Evidence | Actual Linux GLES result |
|---|---:|
| Pixel count | 1,048,576 |
| Original moving traffic covered pixels | 1,047 |
| Traffic pixels occluded by strictly nearer rectangle | 462 |
| Different pixels, candidate vs actual source composition | 0 |
| Different pixels, reversed opaque draw order | 0 |
| Wrong depth (actual depth disabled) mutant | 462 pixels |
| Wrong attachment transfer (linear RGBA instead of sRGB) | all 1,047 traffic pixels |
| Raw R/B channel swap discrimination | all 1,047 traffic pixels |

No Apple Metal or physical iPhone claim. The actual Mac gate below draws, in
the coordinator-owned encoder, standalone traffic-only, rectangle then
traffic, and traffic then rectangle. It reads actual physical BGRA bytes
in upper-left order, reorders only readback comparison to the source
RGBA lower-left layout; rejects wrong attachment before creating an encoder;
checks actual command completion, opaque order equality, original coverage,
and color agreement (≤16 pixels with >1 U8 residual, no coverage discrepancy).
The dedicated MSL and this app-side adapter still require actual Apple
SDK/GPU execution; a green Linux software reference does not qualify either.

## Reproduce

From repository root, exact X29 source bundle from
vehicle-traffic-material-metal/verify.py prepare, and exact
CityComposedVisualAssetsV1 with admitted X29 terrain context and old
CityPracticeAssets. Have exact existing Three 0.187.0 already installed.
No new dependencies. The X30 reference producer seals its 177-camera source
tape and two original RGBA bytesets before use.

    q=native/ios/city-lab/world/vehicle-traffic-composed-metal
    python3 "$q/verify-composed.py" prepare /path/to/x29-bundle /path/to/CityComposedVisualAssetsV1 /tmp/x30-traffic
    python3 "$q/verify-composed.py" host /path/to/x29-bundle /path/to/CityComposedVisualAssetsV1 /tmp/x30-traffic
    python3 "$q/verify-composed.py" mutants /path/to/x29-bundle /path/to/CityComposedVisualAssetsV1 /tmp/x30-traffic

Transfer those immutable exact inputs to a real Mac:

    python3 "$q/verify-composed.py" apple-sdk /path/to/x29-bundle /path/to/CityComposedVisualAssetsV1 /tmp/x30-traffic
    python3 "$q/verify-composed.py" apple-gpu /path/to/x29-bundle /path/to/CityComposedVisualAssetsV1 /tmp/x30-traffic

The X30 shader is generated at qualification from the pinned X29 source:

    node "$q/make-composed-traffic-shader.mjs" /fresh/TrafficComposed.metal

Compile with metal -fno-fast-math, link the standalone library, keep the old
X29 standalone library unchanged. Exact generated bytes SHA-256
1c508ca9913bf63c6043780e229d6eab0f9ccd67434e535ec7c02bdfea699c76.
The SDK action rejects Linux instead of using a substitute compiler. The
GPU action additionally requires the actual Mac Metal device. This folder
does not publish compiled libraries, resource images or installable apps.
