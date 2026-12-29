# X43: current Helios stage building glow, shared transparent order proof

Base: public `30e784efd9a676519fb8994695ed15dfe292a144`, including X41
structural visual authority and X42 original building glow. Original City
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src`, tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. This is additive,
disposable host/Apple qualification, **not an app/product enablement**.
The only separate preceding edit is the typed buffer/Float32 assembly
compile correction in X42 itself, `d82301d6438a875eb47ad2375c98334e4455298a`.
No resource bytes, original GLSL, native MSL, or selector logic changed.

## Exact source ordering

The original transparent render list sorts by groupOrder then renderOrder,
then descending **undivided clip Z**. The original street Points, 3,943
building Points and full grouped stock optics are all group/render order
zero on this scope. The existing authenticated X33 street and optic
bounding spheres use the *full initial geometry*, not later visibility
ranges or a partial native sidecar. Actual X42 full vertices produce the
building sphere with Three's original `computeBoundingSphere`:

| Center | x | y | z |
|---|---:|---:|---:|
| street | -0.01300048828125 | 30.118191719055176 | 0.00048828125 |
| building | 2.1668701171875 | 73.0714168548584 | -3.95416259765625 |
| optics local | 0 | 0.9126139283180237 | 0.019661664962768555 |

Building radius 1497.0011768939432. Use the existing accepted actual
sprung model for optics only. Both Points use original world positions;
neither source sort uses a wrapped nearest image. The source cohort has
no street hit history (the full original source sphere is not reset from
damaged geometry). No other transparent family is qualified here.

`verify-source-order.mjs` authenticates exact Three build and renderer/list
source bytes, the original X33 authenticated sphere contract, X42 original
point geometry and both original X41/X42 source witnesses. It invokes the
real Three WebGLRenderList sorter on all 1,202 rows. Actual order counts:

- optics → street → building: 647.
- street → building → optics: 544.
- street → optics → building: 11.

Minimum relative sorted depth separation 0.004256063757309736. A tie or
relative separation ≤1e-8 refuses instead of guessing object creation
IDs. Independent wrong-source controls fail: sphere from visible point
subset (706 views), divide Z by W (648), always append building (544),
keep street/building contiguous (11). The source row's recorded order
is comparison-only; the current native receipt computes order from the
actual accepted view. No new sort/camera/clock source oracle feeds the
stage.

## Bounded current ownership and transaction

Run the exact X38 49-input sealed physical graph and the exact X41
visual verifier. After X38 has authenticated the graph, append a private
read-only accessor to an authenticated **temporary** X41 source. No
existing Stage/camera owner, original source, product renderer or
publication script is edited by X43. A callback receives only the
already-accepted current X41 frame inside its actual camera owner;
current stage/run/readout is checked before, during and after. No
independent render clock or sample, source expected matrices, arbitrary
raw camera input or extra tick.

One `CityHeliosGlowStageOwner` per actual X41 owner uses the actual
immutable X42 pack and its selector, validates exact presentation
sequence/continuity, 896×414/305.76 scope, no-hit history and actual
current X41 point count. Its read-only receipt retains the accepted
X41 receipt and private selection/uniforms, identifies the current
accepted camera frame, and binds each proof layer packet to that
receipt/owner. No accepted receipt after wrong Stage/run, replaced tick,
pause/resume, retirement, skipped presentation or partial source data.
Do not pass old immutable packets after a new frame.

Relative-pass adapter requires all three prepared proof packets before
open, refuses missing, duplicated, foreign or mismatched order, and
requires exact count from actual point draw (one source street and
optics draw each). One command encoder, current checks before/after
the opaque prefix and each draw, closes exactly once after opening
even on an error, refuses re-entry/replay. No successful count on
partial pass, stale run, wrong count, preflight or open error. Caller
retains immutable packets through actual command completion. No own
queue/drawable, frame commit, presentation or independent material
authority. The X42 Metal helper prepares the real current point
packet with exact same accepted camera and reach; it does not
fabricate the two neighboring original render authorities.

All X41 full product authorizations **still refuse**. Missing expanded
typed material, stock Ashley appearance, qualified real street/optics
renderer authority, other source layers, actual single shared product
command, and all required physical scope/traffic authority remain
separate. No assertion that this proves full City rendering, or allows
expanded player entry. This host graph does not produce an IPA.

## Reproduction

```sh
D=native/ios/city-lab/frame/helios-product-glow-stage-x43
HIGHWAY_NODE_MODULES=/path/to/node_modules node "$D/verify-source-order.mjs"
SWIFTC=/path/to/swiftc python3 "$D/verify.py" \
  /path/to/x38-oracle.json /path/to/traffic-registry.json \
  /path/to/CityComposedVisualAssetsV1 \
  /path/to/CityAdvancedChaseObstacles.json /path/to/terrain-west.json
```

All inputs exactly as X41 verifier. X43 uses the existing 80,443-byte
X42 payload/manifest only; no new runtime assets. Source proof is
comparison-only and not to be shipped. The X43 Swift file is gated by
`HIGHWAY_X43_GLOW_STAGE_HOST_ONLY` plus exact host-only X41 accessor;
not a shipping source graph. The original X42 source recheck and
leaf host verifier are independent:

```sh
SWIFTC=/path/to/swiftc bash native/ios/city-lab/frame/helios-product-glow-x42/tests/verify-host.sh
```

On an Apple host with actual Metal this same X43 verifier also executes
three offscreen shared-pass samples during actual accepted Stage rows
helios134 0, 257, 261 (all three original relative orders). The real
X42 authored glow pipeline draws onto a common sRGB/depth target
together with **synthetic test-only neighbor probes**, not alleged
original expanded street or optics art. Original points are tested
against a separate baseline with no glow draw. Shared depth occludes
the left half (every pixel equal to baseline), while additive light
must change visible right-half pixels. Both neighbors and prefix
have actual GPU work in the same encoder; no extra one-layer
encoder for the real glow. A separate baseline uses only probes and
never replays the consumed Stage receipt. No new game shader, optics
material claim, physical iPhone test, performance or full source
raster parity claimed. Apple runner test pending.

## Observed Linux

Final actual full Swift 6.4.4 `-Onone` run: all 1,200/1,200 physical
commits matched, X41 1,202/1,202 structural receipts still green and
all 1,202 full product gates refused. Exact 110,186 ordered glow IDs,
143 distinct, 8 source trim rebuilds, 47,023/48,080 exact Float32
uniform words; maximum absolute residual 9.7144515e-17. All three
source sort orders exact. 9,662 stale, foreign, duplicate, missing
or reversed packet controls, including every opened-pass cut, missing resource
preflight, exact one-time close, cross-owner packet and nested retirement.
The full run repeated after the X42 Apple compile correction and all new
transaction controls. Full original material/pose/terrain/
facade/skyline/palm check unchanged. X42 leaf correction reproduces
exact original GLES output digest, 110,186 points, no changed
clip or point-size values, same 18,838 lit/brighter and 370,944
occluded pixels. Host result does not imply Apple compile or GPU
success; results of any additional passes must be reported separately.
