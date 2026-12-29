# X33 · Original City sky dome in the shared Metal pass

Inactive advanced scene component, based on the exact X32 public
`fa816bd5069f6e05a76e22c346bb45e296877b43` (tree
`1be178adf1eddb5625623bdefbd3ef7b7632c6ba`). No app/project/Stage,
physics, material owner, renderer registry, shared coordinator, or
existing asset owner is edited here. The whole-frame owner decides
whether this source layer may be used, and owns the real command/terminal.

## Actual source, not a substitute background

`generate-sky-source.mjs` executes the original locked
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src` (tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`), Node 24.24/V8
13.6.233.17 and exact Three r187. It reads original JS/JSON only, no
audio/graphics download, and executes the original `city/air.js` scene
factory. The actual first sky mesh is
`SphereGeometry(875,32,14)`, 495 packed Float32 XYZ vertices and
2,496 UInt16 indices, with source outward winding. The source mesh has
`side=BackSide`, `renderOrder=90`, depth test on, depth writes off,
opaque/no blend and no frustum culling. Its position is exactly the
current camera position and its source vertex shader sets **clip z=w**.

The small checked-in geometry/shader source fixture is actual output
from that factory, not a generated imitation:

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| SkyPositions.bin | 5940 | 0d91b37d08d9551784bcd8e894b545f3170f4456a4b5036ed7275fb99a0117ab |
| SkyIndices.bin | 4992 | e8fbdc8efee93d554145c26f566b1644aba6eeb2025c670d8e5b0d6cca3865c3 |
| SkyVertex.glsl | 164 | bd0aa8ae6794eebb48c120fbc4ce0c5a7dfca22e95b0a75252d53d908211c83e |
| SkyFragment.glsl | 9874 | da6cf47ed14ddbcda9acd0cd3720e030ec118848fe4c016c5c72bfad93965b00 |

The original fragment source is retained with actual procedural cloud,
star, striped sun, cyan halo, second orbit and ridge formulas, including
the original wet/abyss/PC shader paths. The actual X32 admitted stock
clear Eco mode explicitly limits submerged tint to [0,.122], abyss,
storm, squall and PC aerial to 0; the latter shader paths are not
admitted or independently qualified. Submerged tint can be nonzero in
clear Helios and its original cyan halo **must not be removed**.

`translate-sky.mjs` deterministically translates the pinned actual GLSL
to `CityAdvancedSky.metal` (SHA
`4b6d1f45063c166d0592ad0d42db8cdccecf72858982e716783a7582d2f69246`).
It preserves original procedural source arithmetic and all branches,
with explicit MSL uniform/sampler function parameters, original
Three EOTF constants before the sRGB target, and original far-depth
sphere vertex transform. No invented vertical gradient, screen quad,
color palette, texture, shader toggle or extra postprocess.

Authenticate the exact two geometry blobs once using
`CityAdvancedSkyGeometry.load(positions:indices:)`; the runtime
authenticates their SHA, exact radius, finite positions, local index bounds
and outward triangle winding. No per-frame geometry allocation or
hashing. The two textures are the exact existing X28 resource owner
rough 512² (SHA 23940103…) and tideMap 192² (SHA 50a4dddd…); same
repeat/linear/mipmap-linear settings and linear UNORM inputs. The sky
keeps one immutable GPU copy of each with mips; no duplicate source
files, procedural rebake, or per-frame texture upload. Sharing resident
GPU textures with the older opaque terrain owner requires an explicit
shared-resource ownership seam, not arbitrary caller-supplied textures.

## Caller-owned GPU and frame transaction

```swift
let sky = try CityAdvancedSkyMetal(device: device, library: skyLibrary,
    terrain: resources.terrain, geometry: exactSkyGeometry,
    uploadCommand: actualOwnedUploadCommand)
// Caller submits and retains upload with its actual handoff/terminal gate.
// No frame can be prepared until actual upload status=.completed, error=nil.
try sky.requireUploadReady()

// Within actual X32 admission.withAccepted(candidate) read scope:
let packet = try sky.prepare(accepted: accepted, current: current,
                             color: color, depth: depth)
try sky.validate(packet, accepted: accepted, color: color, depth: depth,
                 current: current)
// Root opens its one actual shared pass after all layers preflight.
let calls = try sky.encode(packet, accepted: accepted, encoder: sceneEncoder,
                           color: color, depth: depth, current: current)
```

Upload allocates immutable buffers/textures/pipelines and appends a single
mip blit to the caller's fresh upload command; this owner never waits,
commits or submits. Temporary preparation binds exact real device,
attachments and one actual accepted receipt/view/material identity plus
a one-shot renderer token. Nonescaping current capability is never
retained. A consumed preparation or mismatched receipt/target/owner
fails closed. The outer X32/Stage admission must still hold the current
whole-frame scope and discard the whole private command on any throw.

The actual GL projection and Double view from the same X32 camera are
validated before Float32 upload; center source sphere using original
Three `view * translation(cameraPosition)`. The sky writes
`z=w`, which is the same far depth in GL and Metal; no additional
Metal depth conversion of that vertex. Its original GL projection
must not be replaced with converted Metal near/far columns.
Source uniform values come from the exact accepted X32 material
(camera, zenith, haze, accent, clock/tideTime, submerged/abyss, twilight,
storm/squall). Original magic is unused by the shader; the reserved
unused field is zero, not a guessed new source effect.

The layer requires exact private, single-sample, one-mip full-viewport
`BGRA8Unorm_srgb` and `depth32Float` textures. One existing shared
render encoder; set front-face CCW/cull **front** (source BackSide),
depth compare lessEqual and depth write disabled, no blend. Restore full
viewport/scissor, fill and zero bias. Draw once after all opaque world
and player geometry, before transparent glows/optics, no clear, pass/end,
submit/present/driver receipt. Metal cannot inspect an already-open
encoder's actual attachment descriptor; root owns descriptor truth.

## Actual source and independent host gates

Set `HIGHWAY_NODE_MODULES` to exact installed original Three module
root, `PLAYWRIGHT_DIR` to Playwright module directory, and
`CHROMIUM_PATH` to the actual verified browser binary (or use installed
Playwright Chromium). Exact original git source object must exist.

```sh
d=native/ios/city-lab/frame/advanced-sky-draw-x33
bash "$d/verify-sky.sh" --host
bash "$d/verify-sky.sh" --mutants
# Genuine Apple SDK only; integrated X33 source gate typechecks renderer:
bash "$d/verify-sky.sh" --iphoneos
```

Two actual original source builds are byte-identical including geometry,
GLSL, reference poses and texture bytes; texture files and generated
camera states/GL readbacks are not committed. Swift/Linux verified
five actual original Three model-view/projection/sky palette contexts:
160 matrix Float32 words, max absolute error 0, plus malformed geometry,
wrong GL/Metal projection, camera, Pc/abyss/rain/unsupported tint
controls (42 refusals). Three compiled production geometry/packet mutants
(ignore immutable geometry hash, admit Metal projection, enable PC aerial)
and two separately compiled independent witness mutants (omit EOTF or
active cyan corona) are all rejected by the intended source checks. The five controlled source locations/orientations are a
source-renderer witness, not physical gameplay.

Actual Chromium 158 / ANGLE SwiftShader WebGL2 draws the **original
source shaders and original sphere**, with existing diagnostic opaque
markers. Across five views, all 34,560 uncovered pixels are filled and
11,520 opaque marker pixels are preserved exactly. The actual compiled
GLSL wrong-depth negative erases those markers; wrong sphere cull
negative draws zero sky. Source BackSide/clip-depth behavior is thus
discriminated, not merely asserted. Actual original shader also runs
330 fixed-ray float RGBA probes at explicit LOD0. Independent Swift
reference of the active clear lane compares all 1,320 linear color
words with measured max abs 1.3113e-6, mean abs 1.304e-8. This LOD0
numeric probe is not a full native pixel comparison, nor a runtime
fallback. Full source sphere draw uses original implicit mip sampling.

No Metal execution/Apple SDK/physical iPhone/display/FPS or active
complete City claim from this Linux source and CPU qualification.
The actual Metal compile and integrated renderer/whole-frame native
execution remain separate gates.
