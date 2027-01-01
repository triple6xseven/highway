# Exact City reef pressure-boundary layer — source-only candidate

Owner: isolated visual boundary lane. No physical collider, new application,
shared Stage/renderer/product change, release workflow, repo push, new
render pass, full-screen effect, refraction or replacement geometry. Exact
original 9c9b6057e748332cb172de3b7a96a4158debb9c6 / src
b6ee798ba74c022ec92094864d083bbe56fb7cd1 before optional improvements.

## What the actual original does (verified Three r187)
Actual original makeReefBoundary(scene,u) creates precisely one mesh, using
actual reefOutline() 45 points including closed duplicate endpoint, both
heights -1.2/43, source accumulated station per point, 90 Float32 vertices
(16 B position+station), 264 UInt16 indices / 88 triangles. 1,440+528 =
1,968 immutable GPU bytes. Exact source data/winding:
- vertex SHA 4a2494924ea77ee6bc392c9659bd41b8f7c458ec50c7b61e878e0f3944f6b959
- index SHA d3b251060430c7315fb3924edf5accc95527035d3630a08bda205297f8cbd6e0
- combined SHA 04565a53e10be1a34e96b0dd09cda51440bd79df39a21df6901ec7c2c2e6eb09

Native CityReefBoundaryGeometry.original() calculates independent exact
source math once, verifies all three hashes before publishing immutable
geometry and caches it statically. Native pure arithmetic check generated all
1,968 bytes byte-identical to actual Three, all 360 Float32 words /264 index
words. 2,375 actual Three seam probes: 1,225 visible incl 1,176 shifted,
exact visibility and translation, signed-distance worst residual 2.85e-14.
Source-only coordinate probe does not mint a Stage or draw grant.

Visibility is original abs(reefBoundary(x,z)) < 182, **not** p13 > 0.
Original wall transform (x-wrap(x),0,z-wrap(z+840)+840) uses the full
periodic source image. Hidden wall retains stale transform in JS; native
issues no draw/uniform if hidden. Actual original source route observation:
63,055 positions = 30,112 visible (11,646 dry) and 32,943 hidden
(3,612 nonzero abyss inside pressure region); 8 genuine visibility transitions.
Visibility changes, before abyss in some cases:
- north-spine 3856 owner155 outside reef
- east-glassline 3856 owner155 appears, 12699 owner67 disappears
- west-lateral 3856 owner155 appears, 9357 owner82 hides while fully submerged,
  12688 owner79 reappears while still submerged
- west-bridge 7542 owner151 dry appears, 14487 owner98 hides submerged
Original 4 tape SHA pins, source geometry/shader SHA, route observations and
seam points in captures/boundary-source.json. No generic depth gate bypass.

## CPU source packet and future shared draw seam
One new Swift component overlay/CityReefBoundary.swift (owned here).
Typed CityReefBoundaryDrawPlan.prepare(f) exists only under
HIGHWAY_CITY_STAGE_HOST_ONLY + HIGHWAY_CITY_REEF_BOUNDARY_SOURCE_QUALIFICATION
+ HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION +
HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE. Use strictly in the earlier actual
private Stage withObserved91ReefSource current-source closure. It requires the
actual observed91 matched archive/source capability, same readout/camera/clip,
material/eye/tide/p13, no population or presentation grant. Old ordinary dry
source cannot mint this host-only boundary plan. No changes to earlier
palette/terrain material gate or physical ownership.

Fixed 96-byte uniform: 4 GL clip columns, Float32 eye+actual committed
source tideTime, exact wrapped origin. Native original clip packing verifies
actual GL planes; MSL vertex converts GL Z [-w,w] to Metal Z [0,w]. No per-frame
geometry allocation. Hidden plan contains no uniform and zero draws; visible
plan emits exactly one original indexed triangle surface, no cull. The
optional standalone CityReefBoundaryMetal.swift Apple candidate (not built
or installed here) has two once-created immutable buffers, one pipeline
and depth state. Takes **typed existing** terrain MaterialTextures.tide,
exact 192×192 RGBA8 linear, repeat, mip-linear, 8 mip levels; waits for
no new GPU command (requires existing upload already completed), never
creates texture/mips/command queue/encoder/render pass, never commits,
clears, waits or presents. Encoder invocation must belong to a future actual
current shared compositor pass with attachment/lease/transparent order
qualification; immutable source data or candidate binder is not authority.

Original actual Three state verified: renderOrder 8, DoubleSide,
forceSinglePass, normal non-premultiplied alpha blend, depthTest,
LessEqualDepth, depthWrite=false, opacity1/colorWrite, no stencil/shadow
casting/receiving, frustumCulled=false. Native candidate matches normal
blend (srcAlpha/1-srcAlpha RGB, one/1-srcAlpha alpha), .lessEqual no depth
write, none cull, one indexed draw. Future source-order integration must
preserve Three group/render/depth ordering: boundary is renderOrder8,
after original negative-order fauna/wraith layers and before original tide
plankton renderOrder12 in their shared source group. Do not blindly add
another pass or reorder current street/optics/air transparent list.

## Exact fragment source qualification
Actual original material shader captures ReefBoundary.{vert,frag}.glsl
derive from unmodified source reef-boundary.js, not inferred colors.
CityReefBoundary.metal uses same source distance/crest discards, same
waterPattern two tide samples and UVs, dynamic seam/foam/shore and near/far
fades, raw RGB and alpha. Canonical verification of entire original fragment
(733 canonical chars, SHA d47a66c42e9b10d4258b1da8a44e658c18f673d307934558d08cb5dfb56cf6e6),
waterPattern (324 chars, SHA 2f090432533ef5609f39017c42742254816f8b739463bd46929ed560d6b784df)
after only syntax/ABI conversion; 3 deliberate mutations rejected. Actual
original generator tideField() returns exact existing authenticated
147,456 B texture SHA 50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06,
not a new texture (the same existing source tide resource).
Original 3D source uses linear offscreen target before final lens OETF.
Native shared sRGB target uses linear-light blend/OETF, no manual double
color conversion. A real paired translucent GPU raster is still required:
source can emit raw RGB >1, and linear RGBA8 intermediate / blending
quantization versus native normalized sRGB target may differ. Do not
silently clamp source shader or claim pixel parity from source tokens.

Numeric source witness uses actual genuine Stage source cameras, true
pack outline/stations, exact source tide texture base-level linear repeat
samples, original shader terms at points on actual world surface. It is
a LOD0 CPU term check, not GPU pixels, derivatives, render timing or a
complete frame. Distances >179 / crest discarded, alpha zero at exact
near/far edges, source periodic world+camera shifts tested. Source shader
station closure (duplicate endpoint) is preserved as authored, no invented
seam reconstruction.

## Reproduce isolated actual Stage host qualification
Prerequisites exact hardened graph f18f728311cf16e38f44bfd7788115e9b8905a1bcd73971c89254c4e507478c2,
original physical+visual resources from observed91, previous verified
/tmp/hwy-city-reef91/ source-only palette overlays and palette oracle.
These previous 3 source overlays were copied byte-for-byte, not modified.
Only new boundary component and isolated check belong to this lane.
Use workspace-backed scratch directory (not /tmp tmpfs for compile).

    node source-tests/capture-original.mjs /tmp/hwy-city-reef91/source \
      /workspace/scratch/54db85c7c904/highway-proof-artifacts/north118-reach/replay captures
    python3 source-tests/verify-shader.py "$PWD" /tmp/hwy-city-reef91/source /tmp/hwy-city-observed91/resources
    SWIFTC=/tmp/hwy-swift-bin/swiftc TMPDIR="$PWD/tmp" python3 compile.py
    overlay/stage /tmp/hwy-city-observed91/resources \
      /workspace/scratch/54db85c7c904/highway-proof-artifacts/north118-reach/replay \
      /tmp/hwy-city-reef91/captures captures
    python3 source-tests/probe-fragment.py "$PWD" captures/boundary-native-frames.json /tmp/hwy-city-observed91/resources

The 197-source Linux host replay checks real private Stage touch/clock/
camera across all four authenticated routes, original Three wall
observations each tick, actual typed boundary source receipts at every
visibility transition, genuine Abyss entry/exit, exact material/clip/
eye/tide/origin words and same source. Negative old dry source scope,
stale/retired receipts and raw terrain gate checks. No full drawable
permission, GPU command, CI launch or packing.

Explicit remaining deep Reef visual layers: original tide reef garden
with actual assets, glider/ray fauna, plankton/bubbles/shafts, original
air shoal wraith/medusae and whales/shoals, reef object/facade/street/traffic/
sky/palm layers and actual shared transparency order, full Apple GPU &
physical iPhone validation. This isolated layer is not full visual parity
or evidence of iPhone FPS.

## VERIFIED actual private Stage host result
Swift6.2.3 Linux host compile PASS (197 selected sources). All four exact
actual Stage routes passed in one run: 63,051 committed ticks plus 4
baseline positions = 63,055 actual source positions, 30,112 visible /
32,943 hidden; 11,646 dry-visible and 3,612 submerged-hidden; all eight
source visibility transitions exactly matched. Max Double signed-distance
residual 1.137e-13, no visibility or periodic origin discrepancies.
62 genuine current source-camera-boundary packets (48 visible exactly one
draw-plan each, 14 hidden zero draws, including 11 visible dry and 4 hidden
fully submerged). 1,152 Float32 clip/eye/tide/origin uniform word bitwise
checks, actual old selected48 ordinary dry source denial, 62 stale/retired
source refusals, 123 prior raw terrain gate refusals, 12 old dry terrain
admissions unchanged and 50 old terrain scope/dry restrictions denied.
Prior original palette again 1,008,880/1,008,880 bit-exact (zero ULP/residual).
Genuine source frames directly serialized by Swift in
captures/boundary-native-frames.json (and exact object-substring subsets).
No GPU draw occurred, no actual presentation or product permission.
