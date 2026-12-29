# City moving traffic: source material to Metal (X29 lab)

The sedan and truck now have an isolated native material, rather than a flat
replacement. Wheels retain the original baked black trim; rear-facing local
lamp faces use the instance brake signal, the headlights do not. Bodywork uses
the six original palette entries, glass reflects the sky/accent via the original
glint, and opaque double-sided trim uses screen-space derivative lighting. The
original dry/storm/abyss fog is applied in display space before the pinned Three
r187 sRGB-to-linear transfer. No bloom, new wheel animation, repaint, physics,
parked cars or collision chips are introduced.

**No app or production renderer change.** Source base
`6e312a7b9b02403c2ee4ea33905c7110a9d93205` (X28).
`CityTrafficMaterialRows` accepts a complete live X27 source receipt, generation
and current query, or fails before emitting any batch. It cannot authorize
submission: the outer stage still owns camera, material, appearance, Metal
buffers and frame generation. The only encoder is compiled for the explicit
`HIGHWAY_CITY_TRAFFIC_MATERIAL_LAB` test; do not activate it in a game target.
X28 provides full-context height data, but the X27 visual authority currently
admits only its original four tiles. This code does not turn incomplete draws
into skipped cars or pretend to extend that window.

## Draw contract

- Immutable X28 `HCTVMES1` archive only. Per vertex: three packed Float32 xyz
  and four **unnormalized** UInt8 tint/mode bytes, stride 16, original UInt16
  triangle list. No Swift SIMD3 padding, vertex welding or reconstruction.
  Both models together have 1,072 vertices, 1,608 indices, ten baked wheel boxes.
- Stable compacted instance columns, no perspective divide using spare W.
  Palette is matrix word 3, brake word 7. The source-owned complete frame must
  satisfy the per-paint limit 28 (112 sedan / 56 truck total). Immutable mesh
  buffers upload once per GPU owner. The lab encoder copies at most 48
  matrices (3,072 bytes) per command without cyclic shared-buffer aliasing.
- Four Metal clip columns plus ten float4s (224 bytes total): eye/reach,
  zenith/storm.z, haze/abyss, accent, normalized source RGB palette[6].
  These are not already linear colors. The app integrator must supply a
  **single current frame's** world camera and lighting, not a cached uniform.
  The lab target is opaque RGBA8Unorm, no blending, Depth32Float LessEqual,
  writes enabled, culling disabled. The fragment negates Metal's Y
  derivative to recover the source GL lower-left screen derivative.
- The lab only: `CityTrafficMaterial.metal` contains Apple entry points;
  `TrafficMaterialCore.h` contains their actual shared paint, glass, light,
  fog and transfer math. `CityTrafficMaterial.swift` stages immutable vertex
  bytes and current rows; its Apple-only encoder never creates a command
  buffer, commits work, changes the live stage, or partially draws on error.

## What was measured

The Linux producer actually called the game's `makeCityTraffic` under Three
0.187.0, used its real instanced geometry, compiled its original material
shaders, and sampled real source update matrices for every palette entry ×
both true brake values. The test swept **synthetic** orthographic views and
weather inputs to audit those materials; these are not gameplay screenshots.

Actual Linux x86_64 Node 24.24 + Mesa GLES 3.2 llvmpipe 25.0.7,
96×96 RGBA8, 144 draws per shader (2 models, 12 source instances, 3 angles,
4 weather settings). The source is GL; the candidate executes the same
header used by the MSL program, with GL wrappers. This tests material math,
**not the Metal compiler, derivative convention on an Apple GPU or an iPhone**.

| Comparison | Covered pixels | Exact | Different coverage | RGB delta > 1 |
|---|---:|---:|---:|---:|
| Identical source clip operations | 136,576 | 136,576 | 0 | 0 |
| Precomposed view/projection (native ABI) | 136,576 | 136,321 | 0 | 12 |

Largest precomposed delta was 248/255. It is not claimed to be pixel-exact;
switching only clip arithmetic to the original operations removed **all**
residuals. Six compiled same-clip shader mutants failed in the expected
render comparison. Pixels with RGB delta >1: wrong derivative normal
118,213; wrong paint 95,909; wrong-end brake 1,574; removed glass 13,524;
removed wet fog 29,866; skipped color transfer 136,396.

Optimized genuine Swift 6.4.4 Linux host decoded the exact 21,276-byte X28
pack and reproduced every original interleaved vertex and index byte (20,368).
The replay used 2,315 real input ticks and three real same-clock Recover
actions; among 177 source views, 37 admitted, 17 nonempty, 19 exact instance
matrices across the fully admitted views. All 140 incomplete views refused;
206 total incomplete/wrong-query/stale rejections. 576 separate malformed
matrix metadata tests (NaN, wrong brake, short matrix, invalid palette).
Two optimized Swift mutants that omitted completeness or current receipt checks
compiled and failed the actual live negative assertion.
This stricter complete-frame path does not turn all 281 individually available
X27 source rows into drawable frames. No performance/FPS claim.

## Reproduce

From repository root, install the **existing pinned** Three dependency (no new
runtime or development package), have original Git commit
`9c9b6057e748332cb172de3b7a96a4158debb9c6` fetched, and provide a fresh output
path and the unchanged source-qualified `CityPracticeAdvancedAssetsV1` directory
produced by the canonical X26 producer `11a30ad0df598f514f76ef9c88a600dd213f9d55`.
Only two fixed-digest physical JSON inputs are read; that directory is not modified.

```sh
q=native/ios/city-lab/world/vehicle-traffic-material-metal
python3 "$q/verify.py" prepare /tmp/traffic-material-x29 --physical /path/to/CityPracticeAdvancedAssetsV1
python3 "$q/verify.py" linux /tmp/traffic-material-x29
python3 "$q/verify.py" mutants /tmp/traffic-material-x29
python3 "$q/verify.py" native-mutants /tmp/traffic-material-x29
```

The canonical Linux generator verifies original mesh/shader/fixture hashes;
Mesa's raw original reference rows must match a pinned aggregate SHA-256.
`linux` requires system EGL/GLES, original Swift source seals and an actual
Swift compiler. No screenshots, generated binary mesh/reference frames or
user logs are committed. The source palette, browser shader, full mesh and
12 matrix samples are checked again against independent fixed identities.

On a real Mac with Xcode and Metal, transfer the **same generated** bundle,
then run `python3 "$q/verify.py" apple /path/to/traffic-material-x29`.
It verifies the hashes, compiles iPhoneOS and macOS Metal libraries, uses
real macOS Metal to draw the complete models with depth, waits for terminal
command-buffer success, and compares actual readback (including coverage
and framebuffer Y orientation) against the original GL reference. It
rejects Linux and does not fall back or skip. The tolerance for the
precomposed camera is explicit: zero coverage changes, at most 16 RGB
differences over 1/255, at least 99.5% exact across shared covered pixels.
No Darwin SDK, Apple GPU, Simulator or physical iPhone has passed this new
gate yet. Future activation also needs outer-stage authority, complete
live visual coverage, device frame and performance checks.
