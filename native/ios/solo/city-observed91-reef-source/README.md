# Observed91 reef source qualification (no playable admission)

The existing stock terrain shader already implements the original wet-land/reef branch.
It was withheld by two separate CPU gates, not missing GLSL/MSL source: palette lookup
only permits the selected48 visual domain, and the typed terrain material requires
zero abyss. It is incorrect to clamp p13, substitute a dry shader or globally enable
the 91-owner render domain. The parent physical graph is the exact hardened91 graph,
347 sources SHA256 f18f728311cf16e38f44bfd7788115e9b8905a1bcd73971c89254c4e507478c2,
with both observed91 drawable factories still denied. No changes were made to that
graph, the repo, main, packaging, GPU shader or owner files.

## Isolated patch and integration seam
`overlay.py <hardened graph directory>` prepares three source overlays in this lane.
See overlay.sha, compile.py, and StageChecks.swift. The host-only scope requires
HIGHWAY_CITY_STAGE_HOST_ONLY, HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION and
HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE. The new source is opened only through
the actual private Stage in an explicit physical-only run, with authenticated
observed91 archive/anchor/sibling matched collision receipt, exact91 canonical
owners/350 static/3275 street/seekable heights. No supplied coordinate list can
mint this capability. Source-only palette takes the actual current accepted readout
and same private source instance. Its owner must be canonical, in the actual 1–4
resident bound and exact admitted domain. Existing coordinate API and visual ID gate
stay unchanged. It shares the existing unmodified source palette arithmetic.
The actual camera, terrain LOD selection, source clock and committed source tide time
are the existing private Stage source, not a raw parameter oracle.

The host-only `CityHeliosProductSession.withObserved91ReefSource(frame, body)` checks
the actual private current source/frame, Stage/run/epoch/archive identity, accepted
camera, and lack of presentation. `CityStockTerrainUniforms.observed91ReefSourceCandidate(frame)`
produces only the source material ABI (16 float4s, 256 bytes), preserving wet/abyss
exactly incl `wet >= depth` and range 0...1. The raw existing constructors and selected48
asterionSceneCandidate still require zero abyss; no production scene material or
new draw permit is supplied. Immutable source numbers cannot be mistaken for a
frame submission or presentation receipt. The source-only population is nil. No
change to physics, archive, region asset ownership, draw passes, textures or shader.

## Original source evidence (complete)
Pinned original revision 9c9b6057e748332cb172de3b7a96a4158debb9c6,
src tree b6ee798ba74c022ec92094864d083bbe56fb7cd1; actual original Three r187
`makeAtmosphere` calls `oceanDepth`, not a duplicate palette function. Exactly
4 previously authenticated physical route tapes and initial positions:
63,055 positions / 1,008,880 Float32 values including 22,078 nonzero abyss, 20,878
full abyss, 97 reefAlpha transition, 21,575 deep liquid branch and 2,565 shallow
caustic conditions; east-glassline actually exits reef at tick10934. First depth
north/east/lateral tick5457 owner119 and west-bridge tick12620 owner116.
`capture-palette.mjs`, palette-original.log, four .palette.u32le files, and
selected 46 original source-only palette rows, plus strict source hashes.
Original palette binaries encode little-endian 16 Float32 words for initial +
each 120 Hz physical tick, not copied from the candidate. `makeAtmosphere`
uses actual source sky and fauna APIs; no browser/GPU invocation in this capture.
At canonical previous48 wet-land threshold, original caustic term can switch
abruptly at submerged=.15 while abyss=0 (north/east/lateral actual source
ticks1634 and2419). Preserved here; future visual quality fix can fade it
independently, do not claim perfect continuity of all source effects.

`verify-shader-source.py` proves exact semantic tokens (only syntax/ABI conversion,
comments/whitespace, MSL f suffix, GLSL vs MSL sampler calls and cityMod translation)
for ORIGINAL paving.js + ocean.js, authenticated packaged GLSL (SHA122e6579),
existing stock Metal (SHAa2cd7f42), and actual generated context Metal
(SHAefa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146).
Reef/shore/handoff/shallow block 1453 canonical bytes, SHA6034f989…;
waterPattern/filteredSun 455 bytes, SHA37b43dbe… .
The exact five original immutable source textures (including linear RGBA8
rough/cityInk/tideMap with repeat/linear/mipmap-linear) and bendField r32f
and gardens are SHA-verified, 5,430,080 payload bytes. 2 deliberate term
mutations refused. Existing context generator unchanged; no extra uniforms,
textures, geometry, draw passes, or per-frame GPU buffers. Source code proof
does not qualify actual Metal rendering/timing, WebGL vs Metal image equality,
Apple SDK, iPhone XS Max, or visual quality.

## Actual private Stage host check
Run from workspace-backed directory, not /tmp tmpfs; no release build.
Prerequisites: exact hardened physical graph and resources from tidal_route,
exact original pinned git source directory and original Three r187 dependencies,
four authenticated route tapes and palette binaries. `compile.py` validates the
347-source graph and pinned existing host compiler source as prerequisites; Swift
6.2.3 Linux host only. It overlays the 3 files and test-only previous Stage physical
constructor helper, never touches the shared repository. Run:
```
SWIFTC=/tmp/hwy-swift-bin/swiftc TMPDIR="$PWD/tmp" python3 compile.py
overlay/stage /tmp/hwy-city-observed91/resources \
  /workspace/scratch/54db85c7c904/highway-proof-artifacts/north118-reach/replay captures
```
Optional route label as fourth argument; actual frames cached incrementally in
captures/actual-frames.json. This tests real touch, clock, camera/air timeline,
material ABI, terrain LOD and clip CPU staging at selected genuine routes;
source sample on every accepted tick, legacy raw/dry/foreign scope negative,
stale/retired receipt denial and never any drawable permit. The original source
comparison records exact Float32 words, worst absolute and ULP residual, and
fails on residual > 1e-7. It is not a GPU execution receipt.

Remaining independent blockers before a visual 91 gate: native downstream sky,
palm and parked traffic nonzero-abyss guards (tidal_renderer), scope/facade and
other scene layers, original deep reef shoal medusae/wraiths/fauna and reef
architectural/tide elements as appropriate. Actual renderer + Apple GPU paired
tests plus dedicated physical iPhone test required. Do not silently widen scene
admission, claim unchanged graphics or FPS, or ship this host-only proof.

## VERIFIED result
Linux Swift6.2.3 host compile PASS (196 actual selected Swift sources).
The single complete actual private Stage replay passed all four physical
routes (63,051 ticks plus baseline per route), exact source readout
palette 1,008,880 of 1,008,880 Float32 words BIT-IDENTICAL, max ULP and
absolute residual zero. 22,078 actual nonzero-abyss frames. 46 genuinely
minted source-camera-material-terrain packets, sum 1,777 original terrain
draw-plan instances, 46 superseded/retired source refusals, 105 old raw
material refusals, 42 old scope/dry-terrain gate refusals, 4 old dry
admissions numerically unchanged. Existing drawable factory refuses 91.
The actual terrain material arrays are the same unchanged source receipt
vectors; comparison against original Web in this lane is exact **palette**
words, not every original Web camera/headlamp value. No GPU or actual
presentation performed.

All actual source frames in captures/actual-frames.json were written by
the actual Swift Stage test directly. Exact byte-preserving subsets
*-exact.json retain signed-zero matrix values; use these rather than the
early Python-reserialized subset files. The source-only path verifies
actual current phase/epoch/run/physical owner and camera; no source
material packet becomes permission to draw. Ground scene exact original
Metal source and texture proof passed separately without shader changes.
Original source tide code explicitly resets sonar.w and choirChord then
only activates note pulses when !reduced; current stock reduced-motion
source lane preserves zero, no general active effects claimed.

Host-only arithmetic cross-check used a disposable exact private evaluator
on original route coordinates: independently 1,008,880/1,008,880 exact.
This earlier test had no Stage authority and is NOT needed for the stronger
actual Stage proof above.

## Repository proof storage and portable preparation

The original host scripts and SHA256SUMS are retained as an exact historical source proof. SHA256SUMS references temporary compiled stage, generated overlay files, palettes and capture subsets: those are reproducible scratch outputs, not checked-in binaries. The exact actual 46 source frames (including signed zero) are retained here and used by later proofs. The files under evidence/ are the same original logs with .txt extensions. Instead of requiring the original /tmp checkout paths use portable preparation:
`python3 -B prepare-host.py REPO HARDENED91_GRAPH OWNER NEW_WORK` with SWIFTC and TMPDIR set appropriately. This regenerates the exact three overlay sources plus the actual host Stage helper and test harness from pinned source; native compiler only, no product authority. Then run NEW_WORK/overlay/stage ASSETS AUTHENTICATED_TAPES CAPTURE_OUTPUT containing regenerated palette .u32le files from capture-palette.mjs. The original host test fix and actual source graph digest remain identical.
