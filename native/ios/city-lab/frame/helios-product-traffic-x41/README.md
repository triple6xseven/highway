# X41 moving traffic, actual expanded Helios session

Source pin `9c9b6057e748332cb172de3b7a96a4158debb9c6:src`
(`b6ee798ba74c022ec92094864d083bbe56fb7cd1`), Node24.24/V8 x64,
Three r187. This is additive host/Apple qualification, **not enabled**
in the production app. Existing moving traffic geometry, source paint,
Metal draw ABI, original legacy authority and separate parked owner
remain unchanged. No new physical player capability.

The prior full visual traffic authority assumed a complete 720² f32
height field. Its exact source overlay adds a typed initializer for the
already source-sealed compact `CityTrafficOnlyTerrain` (1,049,904 bytes).
The existing legacy initializer remains available; both produce the
same exact ordered rows. Private NPC base height queries use the exact
original sample center and four actual axle offsets. They do not read
or admit player tiles, synthesize floor/road grade or omit unavailable rows.
The typed receipt includes the actual native player's window revision
(via a one-line read-only disposable session overlay), in addition to
existing owner/lease, clock, warp, tick, capture and query identity.
A→B→A real physical window replacement cannot resurrect an old frame.

## Evidence

- 1,550 actual committed native session ticks: the two original X38
  600-step routes 134→133 and 135→134, and a distinct actual previously
  qualified West truck209 impact route (350 ticks).
- 1,202 actual original X41 Chase views at 896×414, Eco/reduced, from
  original full source camera tape. Plus independent controlled wide and
  tight Three frusta. 2,476 source queries, 2,473 accepted complete body
  frames. All accepted rows preserve original stable candidate IDs,
  source draw/disposition order and paint/brake slots; 64,125 exact
  Float32 matrices and 320,625 exact Double center/axle samples.
- 55,655 moving poses require real NPC terrain beyond the resident
  player's native physical window. These are valid base-elevation
  queries, not permission to drive there. 2 actual planner replacements,
  2,476 stale controls, real no-op and A→B→A window tests.
- Three actual original normal-mode truck209 views contain 30 fragment
  instances. Current moving-body MSL has no fragment renderer, so the
  typed full-moving-layer capture fails closed on every such view,
  including a same-tick valid quiet capture followed by invalid normal.
  Original quiet mode truly suppresses those fragments and matches the
  actual original body draws. No fake fragment mesh or silent suppression.
- Paint cap is preserved from the original kernel; not reached in these
  actual near-area cohorts. Optional full-PC nearest-motion actor path
  is **not covered**. No full City rendering, device FPS or Metal runtime
  claim from the host result.

## Reproduce

From repository root generate the original X38 oracle and use the exact
X41 camera tape (peer X41 original Chase qualification):
```bash
node native/ios/city-lab/app/helios-runtime-window-x38/generate-route.mjs /tmp/route.json
q=native/ios/city-lab/frame/helios-product-traffic-x41
node "$q/capture.mjs" /tmp/traffic.json node_modules/three /tmp/route.json /path/to/advanced.json
bash "$q/verify.sh" /tmp/route.json /tmp/traffic.json
```
No fixture is downloaded. Source camera SHA
`de5b15a986dc0104a356ea6ec2f8eba835971ec870da1dc25aef3d2de76f96ff`.
Source traffic oracle SHA
`dbc5ea2835d8706be9d09f1b8f1960428ad120acf3d41e6f236b837b65c022cd`.
All temporary generated files stay private. Node optionally emits
controlled-only diagnostic JSON without the exact camera tape; that
diagnostic is not admitted by the full host verifier.

Actual Apple SDK gate (same source bytes):
```bash
bash "$q/verify.sh" /tmp/route.json /tmp/traffic.json apple-sdk
```
Requires Darwin Xcode with iPhoneOS SDK; compiles the existing exact MSL
with `-fno-fast-math` and effective Swift source graph. The original host
success is **not** an Apple SDK or GPU execution result.

## Actual original GPU witness and independent Apple gate

In addition to full matrix/axle parity, `capture-raster.mjs` uses the real
original Three r187 moving meshes and source ShaderMaterial, exact original
source camera/Float32 instance bytes, a WebGL2 sRGB color target and depth.
Eight genuine Chase snapshots (both physical seam routes, including a real
empty draw) rendered twice with exact A/A bytes. **13,467 covered pixels**
across the seven nonempty images; 0 in the empty source frame. No proxy
vehicles, no terrain occluder, no invented scene colors. This is the
isolated original moving layer, not a complete composed City raster.

The pinned source RGBA readback is stored as 18 KiB gzip, with manifest:
`OriginalTrafficRaster.v1.{json,rgba.gz}`. Generate in a fresh directory
using actual Three/Chromium Vite/Playwright:
```bash
node "$q/capture-raster.mjs" /tmp/traffic.json /path/to/advanced.json node_modules/three /tmp/reference
```
Real Apple GPU gate (no Linux Metal stand-in):
```bash
bash "$q/verify.sh" /tmp/route.json /tmp/traffic.json apple-gpu
```
It compiles the original X30 MSL, then the effective X41 Swift session,
source authority and unchanged composed Metal adapter. At each exact
selected actual session receipt it creates real BGRA8 sRGB / Depth32Float
attachments, validates the command and pass, draws the original indexed
meshes with the exact source ordered IDs and instance counts, waits for
actual command completion, reorders only readback BGRA/top-left to the
original RGBA/lower-left convention and requires repeat-identical A/A.
Keeps the previous X30 strict source coverage equality and ≤16 pixels
above 1 U8 residual per frame. **The Apple gate is prepared, not executed
on this Linux host.** It may genuinely fail and must not be bypassed.
