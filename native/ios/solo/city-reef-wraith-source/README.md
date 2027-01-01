# Exact original Reef medusa/wraith/dust source lane

Independent source-only visual layer. No game/physical topology, shared
Stage/renderer, product activation, CI, packaging, texture or refraction
changes. Root owns whale/shoal source, other agents own sky/palm/parked,
shared transparent ordering. Do not copy this source-only layer into a
playable release before actual Apple shared-pass/raster qualification.

Pinned original revision 9c9b6057e748332cb172de3b7a96a4158debb9c6,
src tree b6ee798ba74c022ec92094864d083bbe56fb7cd1, actual Three r187,
src/wraiths.js SHA96c7f8f5ec0b7d60658d0a8852fdcbf01c8d25e89d32f074ac6b2a78caa27ab2.
Original air.makeAtmosphere invokes makeWraiths(shoal,clock,at,true).
This is actual special reef adapter and compact source update, not the
highway/menu wraith implementation with a guessed position:
- group origin (x-wrap(x),0,z), diver.s=1015-wrap(z+840);
- at(d,x,to) -> (x*1.52,5,-d), original drift/rotation/scale, YXZ Euler;
- raw depth oceanDepth > .002 (outer shoal and original medusae group);
- CPU clock = raw original committed g.time * .31 (reduced motion);
  Float32 only at shader upload. No accumulated native display time.
- source ECO near=21, farLimit139, dust87; high-quality pure source
  near44, farLimit186, dust178 + exact secondary original placements.
  Product source host lane remains its existing stock clear reduced ECO.
- exact original source LOD choice d > near + 6*r, filter d in
  [-6,farLimit+6], at most12 combined. No extra culling or lower LOD.
- original far renderOrder −5, near −4, dust −2. Skip empty batches,
  hidden source has zero draws and no new uniforms.
- update all active matrix rows exactly, no persistent animation phase
  divergence. Original same tick repeats and callback skip remain stable.

## Authenticated actual source capture
source-tests/capture-original.mjs uses the unmodified original source
air.makeAtmosphere on four previously authenticated exact actual
original route tapes. Raw g.time is omitted in those source tapes;
it is re-derived with the exact source drive.js sole time += dt,
initialized 0, not tick/120. Actual original City simulation prefix
120 ticks verified both source time and actual positions; previous
complete authenticated original simulated trajectories not re-generated
just for a clock field. Actual native Stage compares raw Double time
on every committed position. No browser/GPU.

Actual source geometries from actual original Three:
- near 2,518 encoded position/strand vertices, 11,004 UInt16 indices;
  50,360+22,008 bytes; source vertex SHA2698b58b..., index SHA6e1a2cf1...
- far 949 vertices, 3,480 UInt16 indices; 18,980+6,960 B;
  SHA872834c4..., a8445668...
- dust 178 original pseudo-random Float32 xyz seeds, 2,136 B,
  SHAa8983533...
- exact 100,444 B immutable geometry, 20 B medusa vertex, 12 B dust.
Native cached generator independently reconstructs all source bytes,
verifies exact hashes before publishing; fail-closed if other SDK
rounds a source value differently. Native pure source check PASS,
1,143,216/1,143,216 active Float32 matrix words bit-identical, 0 ULP,
0 residual; 336 actual source wrap/hidden-threshold/Eco+high probes,
20,736/20,736 Float32 active matrix words exact. 56 source same-time
repeats and independent fresh skip same output. Original source
matrix update ranges verified one active prefix count*16, no inactive
tail copied.

Original 63,055 positions: 22,048 visible/41,007 hidden, near22,964
active rows, far48,487, max4 combined (max2 near,3 far), far/dust
22,048 nonempty source frame plans, near20,868. Original route
max9,656 medusa triangles +87 dust points. All 119 changes in batch
counts preserved, source near/far threshold unchanged. These are source
work counts, not measured GPU/FPS. Original visible counts differ
from p13>0 because strength>.002 (30 tiny nonzero abyss frames hidden).
Actual raw source clock and signed depth, group origin/station, counts
and active Float32 matrix words stored compact variable-record binary,
not a new runtime resource. Each row: 6 little-endian Float64
(committed seconds, tide clock, depth, originX, originZ, station),
4 UInt32 (near count,far count,dust count,visible), then active near
and far 64 B matrix rows, exactly source order.

## Native source staging and memory
overlay/CityReefWraith.swift is the owned source component. Previous
three Stage/palette/terrain host overlays copied byte-identically,
not edited. Geometry static cache built once; fixed contiguous twelve-row
native matrix storage per batch, no heap-backed per-frame matrix array,
hidden no active rows and original cap applied jointly. GPU inline
active rows at most 12*64=768 B combined (actual max256 B), not all
inactive capacity. No per-frame geometry/instance MTLBuffer allocations.
Typed source-only CityReefWraithDrawPlan.prepare(f) requires the existing
actual observed91 matched Stage source capability and same actual camera,
readout, source material clock, p13 Float32 and raw original depth mask.
Use only inside withObserved91ReefSource. Host-only flags
HIGHWAY_CITY_STAGE_HOST_ONLY, HIGHWAY_CITY_REEF_WRAITH_SOURCE_QUALIFICATION,
HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION,
HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE. Old ordinary dry selected48
frame cannot mint new source plan; no draw/presentation permission.

176 B uniform consists of original Double Three modelViewMatrix
(view * pure original group translation, composed then Float32),
original GL projection and eye/tide/strength/origin/station/farLimit/
resolution. Shader converts GL depth to Metal. Avoid multiplying
separately rounded view/model matrices in shader. No fabricated camera.
Independent Node verify-native-packets.mjs uses actual Three
Matrix4.multiplyMatrices with the genuine native Stage camera view
and original group transform then compares exact uploaded Float32
uniform words; this is original matrix math on that camera, not an
independent Web browser camera or GPU image match.

## Metal source contract (not Apple SDK/GPU qualified)
CityReefWraith.metal is generated via source-tests/generate-metal.py
from exact actual original material vertex/fragment GLSL (4 bodies,
derivative wire helper; source files captured in captures/).
Independent canonical verifier source-tests/verify-shader.py compares
all source body tokens (only type/ABI/GL viewport syntax translation)
and rejects 4 deliberate source term mutations. Original procedural
hood/ribbons/veil/halo/heart/jewels, derivative-filtered wire, flat kind
ID, original source gl_FrontFacing branch, subpixel ribbon width,
strength/distance/far fade, point dust glint and floor-mod all retained.
No texture accesses or area post pass. Original custom medusa
ONE / ONE_MINUS_SRC_ALPHA for RGB **and alpha**; luminous parts
can intentionally have alpha0 but nonzero RGB (do not multiply by
alpha again). Dust non-premultiplied additive SRC_ALPHA/ONE RGB and
ONE/ONE alpha; verified actual Three r187 WebGL state functions.
Double-sided forceSinglePass, depthTest LessEqual, depthWrite=false.
Native source-only binder CityReefWraithMetal.swift builds exactly
5 immutable mesh/index/point buffers once, 2 pipelines, 1 depth state,
no textures/mips/command creation/encoder/pass/wait/present; each active
named source layer exactly one existing shared indexed instanced or
point draw. Source instance rows inline active bytes only, 176 B uniform.
Future actual compositor must own actual current frame/attachment and
transparent source ordering. CCW follows current renderer convention;
real Apple hood front/back, derivative filtering, point coordinates,
normalized linear blend/raw RGB and output resolution parity require
paired actual GPU test. Code source syntax/canonical equality is not
an Apple compile or pixel claim.

Same-order caveat: original whale/shoals transparent depthWrite=true
also order −5, distant wraith transparent no depth write order −5.
Three r187 opaque/transparent sorting uses groupOrder, renderOrder,
descending undivided clipZ, id. InstancedMesh renderer calculates
boundingSphere only when null and reuses cached center on later
instance updates. Do not recompute arbitrary active bounding spheres
or append same-order layers incorrectly. source-order-witness.json
captures actual original Three method on 12 genuine source-camera
frames (selected first visible frame per route, cached local sphere
and source clipZ on subsequent updates; renderer method simulated,
no real WebGL rendering). Future shared source-order coordinator
must prove cache/first actual draw lifecycle with whale owner.
Other original reef tide garden/gliders/shafts/plankton and fauna/
facade/traffic/sky full combined scene remain separate; no section
is permission to install or claim full original underwater scene.

## Reproduce isolated host test
Prerequisites exact hardened graph f18f728311cf16e38f44bfd7788115e9b8905a1bcd73971c89254c4e507478c2,
original observed91 resources, previous verified /tmp/hwy-city-reef91
palette overlay/captures, pinned original source archive and original
Three r187 dependency. Workspace-backed storage (not tmpfs). Run:

    node source-tests/capture-original.mjs /tmp/hwy-city-reef91/source \
      /workspace/scratch/54db85c7c904/highway-proof-artifacts/north118-reach/replay captures
    python3 source-tests/generate-metal.py
    python3 source-tests/verify-shader.py "$PWD" /tmp/hwy-city-reef91/source
    SWIFTC=/tmp/hwy-swift-bin/swiftc TMPDIR="$PWD/tmp" python3 compile.py
    overlay/stage /tmp/hwy-city-observed91/resources \
      /workspace/scratch/54db85c7c904/highway-proof-artifacts/north118-reach/replay \
      /tmp/hwy-city-reef91/captures captures
    node source-tests/verify-native-packets.mjs /tmp/hwy-city-reef91/source captures

No product/CI edits. Actual iPhone FPS and visual quality remain unknown.

## VERIFIED actual private Stage host result
Swift6.2.3 Linux host compile PASS (197 selected sources). One full
actual Stage run across all four exact continuous routes, 63,051
committed ticks plus 4 baseline = 63,055 positions. All 126,110 raw
committed/tide Double clock words exactly match original source, raw
depth residual zero; all 1,143,216 Float32 original active matrix words
bit-identical, original visibility and LOD/draw counts exact. 22,048
visible, 41,007 hidden, near22,964/far48,487 rows, max4 combined;
all 119 original batch-count transitions. Real actual threshold
5462→5463, east10927→10928, west12625→12626; real same-total LOD
example north5574 far3/near0→5575 far2/near1, 6419 near1/far3→6420
near2/far2. 61 current genuine source packets, 40 visible/21 hidden,
2048 packet active matrix words bit-identical. Independent actual Three
Matrix4 calculation on each genuine Stage camera verifies all 1,760
Float32 modelView/projection/eye/tide/origin/strength/parameter words
bit-identical, 183 source clock/station values and all 2048 packet
matrix words exact against captured original source records. Old
ordinary dry actual source refuses new scope; existing dry terrain
works unchanged, 61 stale/retired source refusals, 150 raw terrain
refusals, 57 old terrain scope/dry restrictions. Original palette
again 1,008,880/1,008,880 exact. No actual Metal draw/presentation.

Actual current packet JSON captures/wraith-native-frames.json direct
Swift output, selected exact visibility+LOD subsets preserve all
original bytes/Float32 words. Original matrix/depth/clock fixtures
are source test evidence only, not a future production animation
tape. Native runtime computes all actual current rows from source
math/committed time and fixed geometry.
