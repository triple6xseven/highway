# Reef Whale: actual GL trigonometry and clip-order causal audit

Private diagnostic of original authored shader vs already completed actual
Metal run 53083663485. No shipping shader, root source, repository, CI,
product gate or acceptance thresholds changed. Existing strict cross-API
color/depth byte parity remains **FAILED**. This audit explains one major
source of mathematical/raster differences; it is not a new product grant.

## Authenticated evidence

- Root actual Apple result ZIP `/workspace/scratch/54db85c7c904/whale-targeted-actual/actual.zip`,
  SHA `240d6df4f5f15eef2b2dd1df0f00799dcc43be8836ae965b1b5ab4435006efc6`.
  Extracted `whale-diag/frames/metal-diag-receipt.json` SHA
  `9a0eecfba6f1f56ad8ae41f16fbb3c502ab3adff5055f2e70f86337275a0df39`;
  diagnostic-comparison SHA `6b2ebc40f08b9d23ac66a8ff0af3a1867d41a5d7716a170ffdbca49f9a88d05d`.
- Prior original GL MRT/TFeedback receipt SHA
  `51eadad2c936d400c22eb463a8f32c9dd4033f0dc1d12dd6e98774a67f4b8684`.
- Exact compact actual source packets SHA
  `effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e`,
  original 890-vertex / 4,128-index asset SHA `2293bdae...`.
- New actual original GLSL intermediate transform-feedback capture of only
  two authenticated poses `north-spine-5691` and `west-lateral-12783`;
  two A/B repeats of each. Actual driver is ANGLE Vulkan SwiftShader software,
  reported vertex highp mantissa precision 23. Original GLSL SHA
  `6356b7a49e841ce3b6be572e45f8a736210026c9a02d7c6b1e6174059671d173`.
  Diagnostic GLSL adds only TF outputs for intermediate t, phase, sin/cos,
  secondary phase and trig, clock trig, paint trig, source products (no
  replacement source expressions): SHA
  `f9c93f37326cda82cae7d00e89b2b8ffdc9460a77b4fdb0972405e395c55cb58`.
  Actual receipt SHA `d14f6b1321e32b9a4a7d4d9ed846a9bb4effa7c0f6fa89bd2c9e459d054936cf`.
  Raw archive `/workspace/scratch/54db85c7c904/whale-trig-gl-reference.zip`,
  229,072 bytes SHA `125beedc04b09dabce2068abb6d3290d696cdc310f2bb564218fcc8abf2277cd`.
  Extract directly as trig root. Raw gzip planes + source and actual receipt.

## Decisive results

Each prior original GLSL clip, view-space, deformation+horizon, paint and
local/skin output remains bit-exact under added instrumentation: 35,600
actual source words across two poses. A/B all new 9×float4 terms per vertex
repeat exactly. Actual Metal and GL source local positions/skin words equal
7,120/7,120; same original uniform camera/projected matrices, source asset
and instance inputs. Original GL actual phase equals the measured three
Float32 product terms' original left-associated sum exactly for all 1,780
vertices; secondary phase = Float32 phase×1.7 exactly; t², paint phase and
smoothstep all verified.

Actual GLSL software trig errors, measured against independent double
precision trig of the exact **captured Float32 argument** (not re-estimated
phase):

| Pose | max sin(phase) error | max cos(phase) error | max sin(phase×1.7) error | sin(clock×1.64) error | max pigment sin error |
| --- | ---: | ---: | ---: | ---: | ---: |
| north5691 | 0.00018850 | 0.00018946 | 0.00018909 | 0.00001170 | 0.00018953 |
| west12783 | 0.00018988 | 0.00018847 | 0.00019009 | 0.00003750 | 0.00018991 |

Use the actual captured original GLSL trig values and source left-associated
Float32 math in the independent host audit. **All 5,340 deformed xyz words
and all 5,340 vertex paint RGB words reproduce actual GLSL bit-for-bit**.
This identifies the cause of the original software source deformation/paint
precision deviation, not merely a vague hardware-ULP hypothesis. The
separate clock/phase sums themselves are exact; GLSL software `sin/cos`
values systematically deviate from independent mathematical results.

Replace only trig evaluation in the independent host mathematical model
with Double sin/cos of the same captured arguments, rounded back to Float32
at the same original expression boundaries (not a shipping change). For
paint re-evaluate source paint phase from the resulting mathematical
p.x/p.z. The resulting reference is far closer to actual native Metal:

| Pose | model vs actual Metal deformation max XYZ | model vs actual Metal pigment max RGB |
| --- | --- | --- |
| north5691 | 2.861e-6 / 4.768e-7 / 1.103e-5 | 4.321e-7 / 1.729e-6 / 2.146e-6 |
| west12783 | 3.815e-6 / 1.788e-7 / 1.127e-5 | 4.657e-7 / 1.863e-6 / 2.325e-6 |

Actual GL deformation discrepancy reaches ~2.99e-4; pigment reaches
6.06e-5. Independent model isn't GPU fragment parity or a new numerical
acceptance tolerance. It demonstrates systematic source-software trig
approximation and supports retaining mathematical shader intent rather than
emulating an inferior software-driver approximation on iOS.

### Separate actual projection-order audit

Native current shader multiplies packed, preconverted GL→Metal Z matrix;
original GLSL multiplies original packed GL matrix then viewport maps depth.
Using the actual native readback mv, original matrix coefficients and exact
separated Float32 operations, native preconverted clip Z is byte-exact for
all 1,780 vertex words. Using actual GLSL mv and original GL projection,
original GL clip Z also byte-exact for all 1,780 words. The alternative
native postmultiply GL→Metal conversion, with **same native mv**, would
change 230/227 clip Z words by at most one ULP. Normalized vertex-depth max
absolute cross-API deviation remains `1.1920928955078125e-7` either way;
exact vertex depth words north regress 626→599 and west improve 647→756.
This is a distinct Float operation-order choice but not a robust improvement
or explanation for actual raster depth mismatch. Do not alter the native
projection to chase these synthetic bit counts. No private shader variant
or new Apple rerun is justified by this result.

Actual previous trusted native/GL MRT final-depth primitive IDs reveal that
max raster depth deviations 1499/5587 ULP are different final source
triangle winners (north x246/y27 IDs 446 vs1111; west x245/y72 IDs1328 vs401),
not merely projected vertex Z arithmetic. Original linear stock color
mismatches (315+331 pixels) classify entirely to outer silhouette,
coverage differences, changed final primitive, or near primitive boundary.
No changed same-winner interior colors in this tiny source capture; only
13+6 such interior sample pixels exist, so don't claim broad fragment
material parity. Actual prior raw shader/interpolation diagnostics still
show differences in shared primitive near boundary, which cannot all be
attributed to one trig approximation. Actual fixed-input normalized blend
was exact RGB/alpha on **linear RGBA8** across all 11 values in both APIs;
sRGB background mismatch `[36,55,77]` vs `[36,55,78]` and 1 LSB fixed-input
variance even on dormant packet establish separate format/driver quantization.
No explicit source clamp fix is warranted.

## Recommended next acceptance contract (NOT opened or waived)

1. Keep original authored geometry/index/UV/material bytes and source
   animation/camera/instance matrix decisions, exact identity and order,
   same transparent depth-write and ordering semantics, current owner lease,
   and negative/dormant/occlusion controls as separate mandatory checks.
2. For mathematical shader calculations, certify source formula expression
   and precise native GPU intermediate outputs against independently
   evaluated mathematical reference with documented precision or derived
   per-operation bounds. Current audit is evidence for designing that gate,
   not an adopted tolerance. Never reproduce software-only SwiftShader
   approximations, quantization or known raster errors in the native shader.
3. Keep same native actual GPU repeat identity on immutable packets, actual
   compositor/transparent order and device-side visual qualification, with
   unchanged source geometry and source exposure. Continue same-device
   comparison on physical iPhone, not software ANGLE as a quality oracle.
4. Preserve strict cross-driver byte audit result FAILED as explicit separate
   evidence; do not silently relabel, lower, or waive it. Actual full-world
   Reef sort/Stage source lease and physical-device performance still open.
   No production activation proposed until a deliberately reviewed distinct
   semantic qualification is defined and actually passes.

## Reproduction

    D=/tmp/hwy-whale-source-arithmetic-audit
    OLD=/tmp/hwy-reef-whale-qualification
    SRC=/workspace/scratch/54db85c7c904/reef-whales
    PLAYWRIGHT_DIR=/workspace/scratch/54db85c7c904/hwy-preserved-cache/orbital-node_modules/playwright-core CHROMIUM_PATH=/tmp/chromium LD_LIBRARY_PATH=/tmp node "$D/trig-gl.mjs" "$OLD/compact" "$SRC/out/whale-asset.generated.json" NEW_TRIG
    python3 -B "$D/audit.py" NEW_TRIG GLM METAL_TARGETED/whale-diag/frames "$OLD/compact/compact.json" "$SRC/out/whale-asset.generated.json" NEW_AUDIT.json

Actual stored capture is deterministic, byte-pinned (if a new source driver
or output differs, use a separate audit identity rather than passing this
one). `audit.py` standard-library only. Actual proof result PASS source
arithmetic audit, SHA `659984e81d45e05695da9b105d47738dfb70e4979a0c33d81e7e020eaa352fc8`.
No actual new Metal run, no CI, no push. Original strict cross-byte audit
still fails and no product shader was edited.
