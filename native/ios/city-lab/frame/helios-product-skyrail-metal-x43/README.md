# X43 SkyRail: original opaque Metal leaf (not activated)

Base `30e784efd9a676519fb8994695ed15dfe292a144`; source game
`9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src` tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. This directory
adds a leaf, **not** an application, a new authoritative camera/state, or
an IPA. X42 already proved actual stage/clock -> 2,360 exact carriage
matrices on 1,202 committed native views. This slice consumes the same
original asset and CPU selector, but makes a separate explicit GPU plan.

## Exact source mesh and shader

`CitySkyRailDrawPlanX43.Mesh` accepts the typed X42 sealed asset only. It
checks the source shader/material/index inventory and all *672* vertices
for the original **360 kind-0 and 312 kind-2** tint tags. The two immutable
vertex buffers (8,064 XYZ bytes and 2,688 raw tint bytes), and the unchanged
2,016-byte Uint16 index buffer total 12,768 bytes. No other mesh is loaded,
no geometry is regenerated, and no placeholder/substitute is drawn. X42
owns the constructor source, actual source GLSL hashes and Three notice.
The mesh proof is created once by the Metal leaf, not rescanned per frame.

`SkyRail.metal` specializes only those branches from the real original
`facadeMaterial(false,false)` shader. It multiplies nearest original float32
instance transform by mesh vertices; projects with original separate GL
view and projection (only z converted to Metal depth); uses the actual
linear instance colors for kind 2, with no second sRGB decode; derivative
normal orientation with GL's upward y; exact kind-0 directional lighting,
kind-2 ×1.22 boost, stock distance silhouette/haze, and source stochastic
alpha-dissolve with original lower-left fragment coordinates. Output is the
source's explicit `sRGBTransferEOTF`; the BGRA8Unorm_srgb attachment performs
one transfer back to sRGB. Source dry/clear stock reduced profile is the
only accepted material. Nonzero abyss/tide, storm, squall, PC or unknown
lane, nonstock detail, other projection/viewport, and incoherent frustum
are rejected; no unsupported branch silently substituted. Control cameras
use the separate test-only `referenceCameraControl` lane; this lane cannot
be mistaken for a qualified product Chase view.

The frame plan derives normalized GL frustum planes from validated
projection/view and checks the supplied plane/eye/material relationship.
Only the existing X42 source-domain reach305.76, clock under3600 and
canonical bounded coordinate selection can contribute actual instances.
A real source camera proof remains the upstream shared-frame owner's
responsibility; caller data alone is **not** a product authority.

Original r187 `DoubleSide`, opaque, depth `.lessEqual` + write, no blend.
`landmark.skyrail` belongs to **facade** group at its original ordered
source index (index2 on observed active source views, before sky, glow and
optics); do not move it to transparent ordering. Layer does not create
command/encoder/clear/present. It verifies caller attachments and uses
inline `setVertexBytes` copies (max48 ×80 = 3,840 bytes per packet; hard 72
instances, max5,760 bytes across two draws). The no-active case emits zero
draw calls. The new plan, invalidation, or failed preparation retires the
previous leaf token. The actual stage/Recover/current-frame receipt, bigger
opaque/transparent ordering, common render command and full camera/current
appearance authority still belong to the future shared-frame owner.

## Repro:

```sh
D=native/ios/city-lab/frame/helios-product-skyrail-metal-x43
# Node 24, exact r187 module/core verified at capture, Chromium with actual
# WebGL2 and SwiftShader if hardware is unavailable. Use existing
# Playwright and Vite installation; no network or new app dependency.
CHROMIUM_EXECUTABLE=/path/to/chromium node "$D/capture-raster.mjs" \
  /path/to/node_modules /path/to/three /absolute/new/output
cmp /absolute/new/output/SkyRailRaster.v1.json "$D/SkyRailRaster.v1.json"
cmp /absolute/new/output/SkyRailRaster.v1.rgba.gz "$D/SkyRailRaster.v1.rgba.gz"
SWIFTC=/path/to/swiftc bash "$D/verify.sh"
# On a genuine Apple Xcode host, not a Linux SDK shim:
bash "$D/verify.sh" apple-sdk
bash "$D/verify.sh" apple-gpu
```

The browser gate reconstructs the source constructor and material from
**pinned original Git source**, asks original `skyRail` to select from the
real source position and `trafficFlow.clock`, and renders all source
instances with the intact original GLSL. Actual geometry bytes, actual
matrix/color bytes, frustum, material/flags, draw calls, triangle counts,
GL errors and A/A raster equality are checked. **Six actual X41 view
records** use their actual camera and Float32 material words. Six
additional X42 camera controls (both vertical routes, near and rotated,
wrap-adjacent and beyond-cutoff views) use the identical original
constructor and selector but deliberately frozen source palette; they
are not gameplay or new material-region proof. Alpha records actual
original opaque raster coverage, not synthetic masks. The two inactive
cases and two visible-instance-but-dissolved cases really return empty
pixels. Restoring an independent original shader mutation (no instance
color multiply) gives identical reference pixels again.

Two independent actual browser captures on Chromium software WebGL2
produced identical bytes. Original `SkyRailRaster.v1.json`: 27,151 bytes,
SHA256 `0264955291a505d4d1db94216a11a1de490db840562178d503fb7183201ff960`.
Raw RGBA8 sRGB/lower-left: 17,805,312 bytes, SHA256
`3b06649f0d4f645b8f1eee1068b76f2fcc7286aeb39044e8d79f7b0d7e693105`.
Deterministic gzip: 28,090 bytes, SHA256
`0fae6f3e12c20ae95f9d3974fc14cc4a2e42f2e686736a72f23d79f095c1d7f0`.

| Original view | Carriages | Original covered pixels |
|---|---:|---:|
| helios134/0 | 4 | 504 |
| helios134/20 | 3 | 502 |
| helios134/200 | 0 | 0 |
| helios135/0 | 6 | 1037 |
| helios135/399 | 3 | 0 |
| helios135/600 | 0 | 0 |
| control/6 | 6 | 1848 |
| control/75 | 1 | 3967 |
| control/88 | 6 | 0 |
| control/180 | 3 | 5562 |
| control/201 | 3 | 6191 |
| control/229 | 9 | 3481 |
| **Total** | **44** | **23,092** |

Original negative changes 75 pixels in control/180. Native host validates
all source seals/individual coverage, original exact matrix/color words,
packet order, actual source ordering and 0/1/48/49/72 capacity boundaries.
16 distinct negative plan refusals: unsupported / changed camera lane or
viewport, wrong eye/frustum, over/negative pool, and invalid material.
The initial exact bottom-right 1.0 camera guard refused original Three
roundtrip 0.9999999999999999 at tick20 and two control cameras. This is a
measured Double affine inversion residual; accept within 1e-12 solely for
that element, preserving exact source Float32 matrix and pixel gate.

Apple `apple-sdk` compiles actual iPhoneOS Metal shader and arm64 Swift
leaf graph. `apple-gpu` also creates a real system Metal device, uses
actual shader/geometry, command, depth, BGRA8 sRGB attachment and GPU
readback, and runs unmasked comparison of every pixel to the original
WebGL reference, exact alpha, all RGB channels within 1 U8, A/A byte repeat.
The prescribed thresholds are not fitted to Apple output. Every case is
reported individually; any discrepancy fails the aggregate. A second
actual Metal library removes the specific source color multiply, and must
produce a nonzero color error on control/180. Cross-owner, stale token,
failed preparation, retirement, and wrong attachment also refuse. If
Metal-device, toolchain, raster, or original A/B fails, report it and keep
activation blocked; do not erase boundaries or loosen the comparator.

**Local evidence:** actual original software WebGL2 twice and optimized
Linux Swift host only. No local Apple SDK/Metal host available; the Apple
gate is written, not claimed executed. No physical iPhone, FPS, complete
city or shared-frame qualification. Native relic view/collection authority
and the previously missing layer blockers stay untouched. Do not remove
SkyRail from wider product blockers until the actual Apple gate and one
shared-current-frame integration both pass.
