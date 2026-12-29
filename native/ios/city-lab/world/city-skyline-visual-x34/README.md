# X34 original far skyline, not a near-building proxy

Inactive original City skyline owner on reviewed public X33 base
`60f19a3af4cd176c6677045c095b4a65c8c8aff2`. Original City source
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src`, tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. This is the original
`distantCity` LOD in `src/city/blocks-view.js`, **not** replacement detail
geometry, a fabricated building set, collision data, a second simulation,
or an activation of new regions. The separately owned detailed facade tile
path remains responsible for real near-building geometry and materials.

## Exact original resource

`fixtures/` is the dedicated four-file visual root for a future bundle
(e.g. `CitySkylineVisualAssetsV1`). All files have exact pinned source hashes
and regular-file sizes checked by `CitySkylineVisualResources.load(root:)`.
The runtime payload is only **37,740 bytes**:

| File | Bytes | Source |
|---|---:|---|
| `SkylinePlacements.bin` | 37,092 | Original 713 eligible solid serials, in original obstacle order; visual-only canonical x/y/z and w/h/d in Double |
| `SkylinePositions.bin` | 288 | Exact Three r187 `BoxGeometry()` 24 positions |
| `SkylineNormals.bin` | 288 | Exact original 24 face normals |
| `SkylineIndices.bin` | 72 | Exact original 36 UInt16 elements, 12 triangles |

Canonical transform words use actual source `.997` horizontal shrink and
`.998` vertical shrink, with original centered Y. Original full 16-word
matrix is identified by its six changed Float32 words; all other source
matrix entries are exact identity/zero. No additional mesh, original source
asset authoring, terrain collision or physical lease is introduced. Source
GLSL is retained separately in `source/`, never loaded as runtime data.
`manifest.json` binds the original source hashes and geometry/shader bytes.

The native selector keeps the actual original 60-m rounded camera-cell
queue and 40-m horizon bucket, conservative footprint radius, original
periodic nearest image, Three r187 six-plane AABB test, outer footprint and
near far-corner fade exclusion with original 5 cm guard. It preserves source
survivor order and uses exact **Double** Eco reach `292+172*.08` (=305.76) and
horizon `min(680,643+213*.08)` (=660.04); these are *not* widened Float32
shader uniforms. Vertex transform then uses actual Float32 canonical scale
and translation and original source torus shift in the shader. Original
source camera projection, depth convention and normals are preserved.

## Same actual Stage shared pass interface

* `CitySkylineVisualResources.load(root:) throws -> Self` authenticates
  the immutable original visual-only pack.
* `@MainActor CitySkylineMetal(device:library:resource:) throws` allocates
  original geometry buffers and source pipeline on the actual existing
  renderer's device; `isOwned(by:)` checks exact identity. No command queue,
  separate physical session, cache lease or upload command is created.
* `prepare(accepted:current:color:depth:) throws -> Prepared`, then
  `validate(_:accepted:color:depth:current:)`, then
  `encode(_:accepted:encoder:color:depth:current:) throws -> Int`.
  The actual accepted X32 candidate's view, material, GL matrices, eye,
  planes and extent are the only production inputs; `current()` must be
  the existing scoped Stage admission callback. Preparation is sealed to
  exact stamp, this resource owner/token and exact private color/depth
  targets; an already attempted same receipt cannot prepare again.
  `Prepared.instanceCount` and `sourceIDs` are inspection-only values.
  Encoding returns actual draw-call count (one for every nonempty
  qualified corpus frame, zero for empty). Inline instance data uses two
  exact Float4 words (scale, center) per row; chunks are bounded to 128
  rows/4 KiB only if later valid source visibility exceeds that. No
  per-frame Metal buffer allocation, new clear/pass/encoder, command
  commit, wait, presentation or invented driver receipt. Caller must
  discard the entire uncommitted frame on failure.
* Original `mesh.renderOrder=3`: draw **after** real near/detailed and
  other opaque geometry, to let existing depth reject hidden fragments;
  then same far-depth sky and transparent pass. Original FrontSide/back
  culling, less-or-equal depth test, depth write, opaque/no blend.

`make-skyline-shader.mjs` extracts exact active source coverage, dissolve and
skyline paint functions from SHA-pinned raw GLSL. MSL faithfully retains
original `dist < reach*.55`, original `.76*horizon` to `horizon` dither,
`.59*reach` silhouette-to-haze transition, original normal-facing palette
and Three sRGB-to-linear transfer, with the original bottom-left
`gl_FragCoord` threshold reconstructed from Metal viewport Y. Clear stock
material accepts only current original source eye, sky palette, fixed
reach/horizon, no weather override and exact projection/clip/frustum.
There is no heuristic gradient, new material, forced extra near coverage,
or reclassification of hidden/detailed objects.

## Reproduction and evidence

Canonical original X32 source `advanced-source.json` SHA-256
`af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e`;
context_loader's actual source population `population-final.json` SHA
`250e873d1e493b7291a8199239247b5bf3897fcbbb5d181244f79a1472cd7ef2`;
actual X32 source atmosphere `material.json` SHA
`f89eab56e91dd80545950b7f63bb5c98560b9da27bc26cbfc9837cf37f97e79c`.
The original producer extracted from the pinned Git object executes
`distantCity` itself on all 3,080 actual supported original source
camera observations and independently matches ordered skyline serials
against the exact original Three population reference. It checks all
actual canonical matrix words (including unchanged identity slots),
original mesh attribute SHA and actual shader material flags. Six extra
periodic/cell-position controls use the actual original function on a
controlled translated camera, explicitly not extra original gameplay.

```sh
lane=native/ios/city-lab/world/city-skyline-visual-x34
# Canonical Node 24.24/V8 13.6.233.17-node.66, Linux x64 and locked Three r187.
node "$lane/export-skyline.mjs" advanced-source.json population-final.json /tmp/skyline-export /tmp/skyline-witness.json
python3 "$lane/verify-skyline.py" /tmp/skyline-witness.json advanced-source.json material.json --negative-controls --jobs 3 --regenerate-population population-final.json
```

Witness SHA `f54697a0454a73556940cb0ab5b38c250a9a9a7ef66d28e96eccb973060ef0a1`.
Actual repeat original export/witness byte-identical. Real Swift 6.4.4
Linux optimized CPU source/packet qualification:

* 3,080 original views, 3,078 nonempty, 148,903 exact ordered instance IDs
  and six changed Float32 matrix words per instance; 239 distinct visible
  IDs, max75 instances, first Orbital view 65.
* 3,080 exact original source view/atmosphere Float32 uniform packets,
  six additional original-function periodic/cell controls,
  33 source coarse-queue rebuilds, ten malformed asset/camera/material
  refusals. Whole in-memory host compare about 52 ms (not iPhone timing).
* Five actual compiled mutations correctly fail: omitted frustum, omitted
  near fade exclusion, lost periodic wrap, reversed survivor order, changed
  source far-LOD scale. Equal-length resource corruption rejected.

The optional real original-source GLSL host reference is separate:

```sh
PLAYWRIGHT_DIR=/path/to/playwright CHROMIUM_PATH=/path/to/chromium \
node "$lane/source-skyline-webgl.mjs" "$lane" /tmp/skyline-witness.json advanced-source.json material.json /tmp/skyline-webgl.json
```

Actual WebGL2 ANGLE/SwiftShader (software GPU path) executed original
vertex/fragment and original geometry for three authentic source camera
frames: 65/26/75 instances produced 61,723/29,188/60,615 covered pixels in
the *standalone far layer*. Removing source near/far fade adds 6,828
pixels, demonstrating real source cut relevance. 576 actual GLSL
color/distance/coverage pixel probes (216 original discards) agree with
independent CPU scalar reference, max absolute color error 6.76e-8;
zero ambiguous dither cases skipped. These are source-shader reference
observations, not a composed City screenshot, Metal submission, playable
native mode, or physical phone FPS/graphics quality proof.

MSL SHA `37b4cfb5ff94c496253e24cac75421a3b62a69a318a5cc133190fe05b6135f62`.
Actual Apple iPhoneOS SDK shader/typecheck and source-accurate offscreen
color/depth readback, followed by physical iPhone shared-pass/landscape/
Recover/retire testing, remain separately required. No existing Stage,
app, project, CI, detail assets or release alias files are changed here.
