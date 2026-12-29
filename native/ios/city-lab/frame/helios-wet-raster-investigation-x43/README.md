# X43 distinguish source software raster error from native material differences

Exact base `aca8b448b9cea1dd7b4966e8bee5ddd57001014f`. Actual Apple X42
run `52461170287` succeeded at every same-device condition (A/A exact,
A/B depth/alpha exact, 32 active/8 inactive), but the original SwiftShader
X40 cross-device comparison failed 775 checks across all 40 frames.
**Do not change, replace, widen or label that failed X40 gate green.**
This is a distinct source investigation and separately identified
analytic-qualified original-source reference, not a production change.

## Independent actual original GLSL counterexample

`mesa-source-raster.py` uses actual Mesa GLES3.2 llvmpipe 25.0.7, original
pinned Three r187 source GLSL and exact original 40 X40 camera records,
separate GL view/projection, every authenticated original mesh template,
LOD bin/periodic origin, mip sampler/texture, B single caustic expression
mutation. `OriginalDriverComparison.v1.json.gz` contains actual Mesa
reference and same-backend combined-matrix counterfactual, SHA-256 raw
`7ee6e251a4b384b16265331f90d37166f657603f1826fd866a067b9d13f44458`.
Same-device A/A exact. Applying **unchanged X40 limits** against X40's
SwiftShader source shows this even without translating to Metal:

| Original GLSL raster comparison vs X40 SwiftShader | Separate | Combined |
|---|---:|---:|
| Frames failed | 40 | 40 |
| Color checks failed | 815 | 812 |
| Caustic differential checks failed | 44 | 55 |
| Coverage/changed-count/alpha/depth failures | 0 | 0 |
| Max linear color error | .3779296875 | .3759765625 |
| Max depth error | 1.54972e-5 | 1.58548e-5 |
| Max differential error | .01953125 | .01953125 |

Same specific real Apple discrepancies on independent untranslated GLSL:
frame792 x145 y142 lane0 Mesa .6826171875 vs SwiftShader .65380859375,
Apple .6767578; frame827 x582 y142 lane0 Mesa A .194458/B .193115 vs
SwiftShader .215332/.213745, Apple .197754/.196167. This proves substantial
backend sensitivity within original GLSL, not merely a missing wet MSL
expression. Combined projection alone does not explain the discrepancy.

## Direct raw source stages and independent analytic ray

`webgl-stages.mjs` directly executes exact original GLSL in the same actual
Chromium SwiftShader backend and authentic resources. All 13,952 original
X40 half words across 3,488 original probes (frames 792,801,827,831) match
exactly before instrumenting. `shader_stages.py` adds raw fragment
outputs without changing the original shader's authored formula, vertex
inputs, texture data or eligibility. Original full output stage is also
retained to quantify instrumentation sensitivity. Mesa uses that same
instrumented original shader. `ComparativeStages.v1.json.gz` stores all
18 raw stages, both backends and independent analytic positions at all
these probe sites; raw SHA-256
`5aab96e009118d51c03eb70d9c8c7a4f36987dbe43f268e91bd3749cd5450a6e`.
These are proof-only source measurements, not shipping textures/meshes.

The original dry frame792 (no caustic addition on either GPU) at x145 y142:
- Actual Mesa vs SwiftShader world x differs .01447m; z .01663m; rough
  sample differences .00677–.00993, `fwidth(a)` .95364 vs .97290.
- Pre-mark R .68529 vs .67833; post-mark R .85338 vs .83701; final R
  .682918 vs .653881. The wet branch contributes zero on both.
- Frame801 x772 y168 lane2: source world x differs .2477m; `fwidth(a)`
  2.8363 vs3.8245, pre-mark B .6561/.6503, post-mark B 1.3491/1.4560,
  final B 1.99975/2.37426. These large differences precede wet addition.

`analytic-ray.py` independently intersects real authenticated source terrain
triangles at exact pixel centers with original source Double clip inverse.
On the four diagnostic frames (all 3,488 source sites), Mesa's maximum
world error is .001386m; SwiftShader's is **.346057m**. At frame801 x772 y168
triangle bin1/patch778/primitive649, exact source geometry is
`[254.687728179,1.525637231,230.508518790]`; Mesa error .000593m, SwiftShader
error .249785m. At frame792 error .0000306m vs .022223m; frame827 error
.0000123m vs .028545m; frame831 error .000133m vs .006766m. Source software
raster interpolation/derivative and texture sampling differences are real;
matching the demonstrated inaccurate SwiftShader sample coordinates is not
a physically source-faithful correction. Do not tailor native geometry to
that software backend. Exact native intermediate measurement remains a
separate test; no claim that every Apple mismatch is explained.

## Distinct analytically qualified original Mesa reference (X43)

`mesa-source-raster.py --reference` captures the actual original Mesa
source with exact ordered 40 original frames and **same 34,599 predeclared
X40 stable sites** (no pixel selection change). A/B/A color and float depth
exact independently; source original 32 active and 8 inactive views;
9,532,466 covered, 7,615,258 changed, all stable source probe neighborhoods
preserved. Original Mesa actual A/B/A source output hashes retained.
`qualify-mesa-reference.py` independently verifies all 34,599 world samples
against exact source triangle intersections with predeclared 5mm world
and existing 2e-5 depth thresholds. It implements actual original outer
coverage condition rather than assuming all probes are near. **Max
world .001385809612m, depth 2.167229866e-7**; all sites qualified. Actual
compiled wrong source geometry (+.125m displacement) rejects by 1.0624275m;
wrong clip depth +.001*w rejects by .0004999976; actual wrong road material
`road=0` produces 2,193 original strict source color failures (all three
lanes at the real frame792 x145 y142). No criterion widened. Two full
independent actual Mesa runs and analytic qualification produce exactly
identical compressed bytes.

- `SourceMesaRaster.v1.json.gz`, raw 5,855,480 bytes, SHA
  `c28829a9f25dd245218b1e01903787f2daec03a2922ce50614a6b74ba1eadd43`.
- `MesaWorldProof.v1.json.gz`, raw 7,827,305 bytes, SHA
  `47f4f8a44134fc6eacc85e0e54684ff1e72e7f742753a507dfddf14b78d3fd4d`.
  Per-site actual world/source triangles, analytic world/depth and compiled
  controls preserved; not an app asset.
- `prepare-mesa.py` uses an exact pinned disposable X40 fixture-loader
  copy, adds the distinct kind, old X40 SHA and analytic proof SHA/limits
  checks. The actual original loader refuses Mesa, and actual new loader
  refuses SwiftShader. Actual Linux Swift 6.4.4 -O selects the same 1,649
  terrain origins, 205 actual draw calls and 383,376 triangles. Old X40 file,
  loader, shader and tolerances are untouched.

`verify-apple-mesa-reference.sh` uses precisely the X42 authentic GPU
command/render/readback and diagnostic comparator; only the distinct
analytically qualified original reference is selected. Same strict X40
limits for coverage, change counts, depth, color and differential; no
increased tolerance. Real macOS and iPhoneOS SDK MSL compile and actual
Mac Metal rendering required. Even a green X43 is a separately labelled
analytic-qualified Mesa reference result; it is not retroactive X40
SwiftShader parity, source scene-wide parity or permission to activate wet
material. Actual native renderer failure against this reference must be
investigated by the same strict diagnostics, including real interpolants.

## Reproduction

```sh
D=native/ios/city-lab/frame/helios-wet-raster-investigation-x43
A=/path/to/CityComposedVisualAssetsV1
T=/path/to/three
python3 "$D/mesa-source-raster.py" "$A" "$T" /tmp/driver-comparison.json.gz
python3 "$D/mesa-source-raster.py" "$A" "$T" /tmp/reference-unqualified.json.gz --reference
OPENBLAS_NUM_THREADS=1 python3 "$D/qualify-mesa-reference.py" "$A" /tmp/reference-unqualified.json.gz /tmp/reference.json.gz /tmp/world-proof.json.gz
cmp /tmp/reference.json.gz "$D/SourceMesaRaster.v1.json.gz"
cmp /tmp/world-proof.json.gz "$D/MesaWorldProof.v1.json.gz"
python3 "$D/mesa-source-raster.py" "$A" "$T" /tmp/mesa-stages.json.gz --stages
HIGHWAY_NODE_MODULES=/path/to/node_modules CHROMIUM=/path/to/chromium node "$D/webgl-stages.mjs" "$A" /tmp/swiftshader-stages.json.gz
OPENBLAS_NUM_THREADS=1 python3 "$D/analytic-ray.py" "$A" /tmp/mesa-stages.json.gz /tmp/swiftshader-stages.json.gz /tmp/analytic-four.json
python3 "$D/pair-stages.py" /tmp/mesa-stages.json.gz /tmp/swiftshader-stages.json.gz "$D/MesaWorldProof.v1.json.gz" /tmp/stage-pair.json.gz
cmp /tmp/stage-pair.json.gz "$D/ComparativeStages.v1.json.gz"
SWIFTC=/path/to/swiftc bash "$D/verify-host.sh" "$A"
# Actual Apple runner, not Linux:
bash "$D/verify-apple-mesa-reference.sh" "$A"
```

## Actual Apple raw world/derivative/texture diagnostic

Separate `verify-apple-stages.sh` generates a new **diagnostic only**
MSL from the pinned original generated context shader (stage variant
SHA `8a8c4cc97c92111b6ddcf85539035412b8c377c8ba0f4f34fb9eb1111c88c8ca`).
Original X40 `RasterGPU` stays unchanged in repository: disposable stage
copy changes only diagnostic RGBA32Float color target/row stride and
uniform stage selector. Real same selected terrain, mip textures,
projection, original draw order, depth and readback. 18 raw outputs
on four exact source frames, same 3,488 sealed source sites and independent
analytic world/depth coordinates (not chosen after examining Apple).
It emits actual source comparison values for four reported sites and
maxima for all sites in each stage, plus depth/color hashes. Requires
same actual depth across each stage, and every native actual world
position within 5mm and native depth within existing 2e-5 of independent
source geometry. Raw stage maxima diagnose remaining shader/material
variation; they are not a replacement color-parity gate, a product
approval or a performance claim. The X40 and distinct X43 full actual
raster gates are still separate.

Actual Linux Swift host compiles the sealed stage loader; all four frames,
3,488 probes and 18 stages accepted; same-size altered and truncated
fixture rejected. Generated Apple Swift parses; actual Mac iPhoneOS/macOS
MSL compile and real raw GPU render remain to be executed.

```sh
SWIFTC=/path/to/swiftc bash "$D/verify-stages-host.sh"
# On real Apple Metal runner:
bash "$D/verify-apple-stages.sh" "$A"
```
