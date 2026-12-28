# ZXC Mobile material transfer prototype

`ZxcMobile.materials.json` is an **inactive** sidecar for the immutable
`../ZxcMobile.json` asset. It comes from the same
`2bb35b1ea71b80acae63d5effbf8e616adc08274` source, vehicle ID 31, stock factory
coat C2CBD8 and Silver rims. It does not create, replace or simplify the
body, rim, glass, pipe or reflector geometry.

The receipt pins the SHA-256 of the complete base payload, 97 resolved authored
inputs verified against that revision, and the actual generated Three body and
optical vertex/fragment shader strings. The native app is not changed by this
prototype.

## Resource contract v1

The sidecar has the following fields:

- `schemaVersion: 1`, `sourceRevision`, numeric `vehicleId: 31`.
- `baseAsset`: exact base-file SHA-256, full vertex/index counts, and the
  **opaque** prefix counts. Reject an incompatible base, rather than trying
  to apply sidecar attributes by index to a different car or asset revision.
- `stock`: factory paint/rim hex labels and linear RGB triplets.
- `opaque.attributes`: 23,484 rows, seven numbers each. Row i is the exact
  base mesh vertex i. Layout: `[nx,ny,nz,rawFinishR,rawFinishG,rawFinishB,finishTag]`.
  Positions come from the base, and only its first 56,796 indices participate
  in this pass. The original signed finish tag and raw linear coefficients
  are intentional; do **not** substitute the base's baked RGB or clamp paint
  multipliers. Original normalized SHORT normals are transformed by the
  browser's direct instance/model mat3 convention, including mirrored and
  non-uniform wheel scale. Retain the vector magnitude through interpolation;
  normalize for lighting as the original fragment shader does. Body and
  wheels are double-sided, with no cull. Use current world orientation for
  the normal when evaluating lighting. Negative paint tag, trim 0..1, brake
  (1..2], rim (2..3], and period factory tag 6 remain distinct. The opaque
  material path never receives shader-positioned plate glyph tag 4.
- `opaque.parts`: five structural draw ranges (body + four wheels).
  `opaque.materialGroups`: exact triangle counts and index runs per finish
  family. Runs are `[firstIndex,indexCount]` in the opaque base index array,
  multiple of three. They partition the base prefix, and are useful as
  verification/inspection metadata. **Do not** turn their many short runs
  into individual GPU draw calls; use the per-vertex finish data in a unified
  opaque shader.
- `optical.attributes`: 903 original source optical vertices, ten values:
  `[x,y,z,nx,ny,nz,u,v,axisY,kind]`. Car-local metres, normalized SHORT source
  optical normal data decoded to Float32, and original shader sample
  coordinates. The browser's color attribute here stores UV/axis data, not
  RGB. `optical.indices`: 4,392 zero-based triangle indices into this array.
  `optical.groups`: two vertex/index ranges, kind 1 = six window panes
  (567 vertices, 912 triangles); kind 2 = clear headlight covers
  (336 vertices, 552 triangles). Partitions are grouped by kind, retaining
  original order within each kind. Kind 0 additive halos are not included.
- `dryShader`: explicit constants from the authored dry shader branches
  used by `dry-material-reference.mjs`, including ZXC's always-on neutral
  PERIOD_COAT analytic environment layer. It is not executable Metal code.

A first real material pass should draw the opaque prefix first, then the
transparent windows and headlight covers from the optical resource. The static
base's opaque window suffix **must not** be drawn under the windows. The
transparent source shader uses front-sided geometry, back-face culling,
depth testing, no depth write, source blend One and destination
OneMinusSourceAlpha. Its window and headlight cover color, reflectance gain
and alpha equations are different. The reference returns separate RGB,
alpha, and gain; the source multiplies RGB by gain **after** browser tone
mapping/color conversion and fog. A first native linear working-space blend
can apply gain to linear RGB, but this alone is not browser compositing
parity. Optical ordering/overlap, tone mapping, alpha, and visible cabin and
reflector readability must be verified by actual native material rendering.

The pure reference supports only the static dry original period-coat
vertex material, dry analytic chrome/clearcoat, and separate pane/cover
reflectance. It omits rain, underwater/abyss/road environment, screen-door
coverage and echo, PC reflection/local lights, vinyl, paint-depth and
dynamic detail strips, additive tail halos, fog, and platform-specific
color-space/tonemapping. No live rendering or performance claim is made.

## Reproduce

From the checkout with the pinned source/dependencies and Node 24:

```sh
node native/ios/renderer/assets/materials/export-zxc-materials.mjs --check
node --test native/ios/renderer/assets/*.test.mjs native/ios/renderer/assets/materials/*.test.mjs
```

To explicitly regenerate:

```sh
node native/ios/renderer/assets/materials/export-zxc-materials.mjs --write
```

Write mode verifies the prior base's pinned input digests and historical
Git blobs. Check mode regenerates the resource byte-for-byte without GPU
work. Independent tests compare all 56,796 opaque source corners and 4,392
optical corners, including the normalized-short decoding, transformed
normals, raw finish tags/colors, original positions and UV/axis sample
attributes; they verify the full material partition and the separate glass
semantics. Existing Kaido and static ZXC goldens are unchanged. This resource
does not activate itself and should be feature-gated behind native tests.
