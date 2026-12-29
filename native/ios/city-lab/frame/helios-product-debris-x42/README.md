# X42 / original traffic debris fragment layer

Base public X41 `374ff5795a0d04923d187716cd58708c8c1cbd8e`. Original City
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src`
(`b6ee798ba74c022ec92094864d083bbe56fb7cd1`), Node24.24/V8 x64 and Three
r187. New isolated source + Apple leaf candidate only. No change to
existing physics, NPC terrain, player window, body/parked renderer,
app, alias or Ashley. **Existing X41 body-only missing-debris refusal
remains active**. A product frame eventually needs a shared current
body + debris + remaining visual layer transaction, not just this leaf.

## Original geometry and ordered lifecycle

Actual original `traffic-view.js` creates a nonindexed
`IcosahedronGeometry(.27,0)` (60 vertices), white MeshBasicMaterial,
FrontSide, opaque, depth-write/test, LessEqualDepth, and 60 actual
instance slots. Colors are the material's genuine source linear RGB
instanceColor words, not invented emissive colors. Every source burst
draws 10 fragments in normal mode, 5 in Eco, none only when the original
quiet flag is active. Each occupying row preserves exact (burst ID,
fragment index), matrix, and RGB order. Source draw lifespan is
age **0...1.25**; the actual physical FIFO retains the burst until age
exceeds **1.3**. They are intentionally different.

- `Debris.native.bin`: 113,272 bytes, SHA-256
  `38a0f021b18be3689392db7e8ca2535fc89dc7be237d6dc64a02d5468817e1d2`.
  Source header + 60 original Float32 xyz vertices + ten actual RGB
  Float32 palette rows + 351×10×4 original V8 Double angle terms.
  The original discrete Y angle is `id+i*2.399`, its full and half
  angles can exceed the existing physics trig's bounded ±128-radian
  domain. The immutable table handles the exact original finite ID
  universe (288 moving + 63 parked) and 10 local indices. Dynamic age X/Z
  angles remain within the already qualified Node24 trig; no physics
  math change, approximation or platform fallback.
- Original Euler XYZ -> quaternion -> matrix composition retains the
  same Double expression order and final Float32 values as Three.
  Original forward ballistic z drift and local torus images preserved.
- Actual live frame owner binds weak physical session, exact lease,
  window revision, committed clock/warp/tick/position + full unchanged
  traffic history, query/run/sequence. No invented burst history,
  second physics owner or independent clock. A→B→A window change,
  pause/resume generation, invalid query and foreign/stale receipt
  refuse; identical window admission remains current.
- The Metal adapter uses original unlit linear colors on BGRA8 sRGB,
  Depth32Float, FrontSide back cull and lessEqual depth/write. Source
  projection and view are packed separately to preserve original tiny
  pixel geometry. The actual GL clip must match their multiplication
  and frustum. It admits only a source projection with far <1600,
  before the first actual stock-City fog sample. Longer or unrelated
  projection fails closed; no approximation of unknown source fog.
  Contiguous source order is preserved for 60 rows using 48 × 80-byte
  instance batches below Metal's 4096-byte copied-constant limit.

## Measured source/host result

Source captures the original full 480-tick West truck209 drive using
actual original City.step and the old physical rules. Native actual
session reproduces source clock/position/physical burst FIFO. The
original truck collision appears tick285, draw still available tick435,
tick436 no original fragments despite live physical burst, tick441
ledger retains the burst, tick442 removes it. In addition, actual
original TrafficPasses component tape contributes 22 diagnostic
records (parked IDs, hidden lifetime and six-burst FIFO), not new
uninterrupted driving routes.

110 actual original Three CPU views; 675 exact ordered fragment rows,
**12,825 bit-identical matrix/color words**, 285 parked-ID rows, maximum
60. All 44 quiet views contain zero draws. The old X41 body-only guard
still rejects the eight actual active normal/Eco views. 46 stale
controls, real window replacement/no-op, invalid query and projection.
Compiled late-visual-expiry mutant (draw through 1.30s) fails the
actual source expected zero fragment count at tick436.

## Original raster and Apple gate

Eight actual source-derived controlled orthographic 512² views were
rendered by real Three/WebGL2 using the original geometry/standard
MeshBasicMaterial/actual Float32 matrices and color bytes, real source
camera, sRGB color target and depth, unchanged original fog.
Repeat A/A byte-identical in each view; 295 covered pixels in total
(including the actual three X41-refused normal views at ticks285,286,350).
Quiet and actual expired views have no draw/no pixels; actual tick435
has a valid source draw yet subpixel zero coverage. This is the
original isolated fragment layer only, not a complete gameplay raster.

`OriginalDebrisRaster.v1.{json,rgba.gz}` pins all eight source views.
Raw RGBA lower-left SHA
`d3bd4dd4a9c6b900fdae55a0e75f95db0bd137634c6c136e49910b030f9408fd`,
gzip SHA `b09631721199dea327c67a480b506e7a4d5b028382eb61e859fc683c5c68aefa`.
The actual Apple test compiles original-source-matching MSL with
-fno-fast-math, uses the real current native session receipt, real
device render command + exact source ordered IDs/count and actual
BGRA sRGB readback. Requires repeat-identical A/A, exact original
coverage, all RGB residuals ≤1 U8. No synthetic Apple fallback.
**Apple SDK and Metal GPU execution not run on this Linux host**.
This does not independently qualify opaque occlusion with the rest of
the City or physical iPhone performance; keep the existing refusal.

## Reproduce

From repository root, pinned Node24.24 / Linux V8 and Three r187:
```bash
node native/ios/city-lab/world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs /tmp/registry.json /tmp/traffic-component.json
q=native/ios/city-lab/frame/helios-product-debris-x42
node "$q/capture.mjs" /tmp/debris-fixture node_modules/three /tmp/traffic-component.json
X42_DEBRIS_MUTANT=1 bash "$q/verify.sh" /tmp/debris-fixture/oracle.json
node "$q/capture-raster.mjs" /tmp/debris-fixture/oracle.json node_modules/three /tmp/debris-raster
```
Original component SHA `22fa81be425aeb14a56ccc1684f1ac155374138a91ad8a2fd21d28b2c04b73e1`;
debris source oracle SHA
`a21eeb6021133744383a21280198fd72e1bad912f61233ef6abfe8a7f1a26bea`.
The same exact source data can be transferred to a real Darwin Xcode
runner:
```bash
bash "$q/verify.sh" /tmp/debris-fixture/oracle.json apple-sdk
bash "$q/verify.sh" /tmp/debris-fixture/oracle.json apple-gpu
```
These require actual iPhoneOS SDK or actual Mac Metal respectively.
