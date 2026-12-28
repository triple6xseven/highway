# Native static vehicle meshes

## Kaido

`Kaido.json` is a generated, static first-pass Metal asset using the game's
existing stock Kaido exterior (registry vehicle **1**), not a newly modeled car.
It was exported from the exact authored source revision
`2bb35b1ea71b80acae63d5effbf8e616adc08274` via `makeCar` and the real four
wheel-instance transforms. Car-local axes are X right, Y up, −Z forward;
coordinates are metres relative to the road-height origin. Stock tyre tread
bottom is about 1 mm above that origin. The stock Lagoon paint and Gold rims
use linear RGB albedo from the original shader's finish tags and palette.
Mirrored wheels have their winding corrected. Only referenced vertices remain.

## ZXC Mobile

`ZxcMobile.json` uses vehicle **31** from the same pinned revision, with the
complete nondegenerate stock E46-derived exterior, original rim instances,
factory printed lacquer and right-side exhaust geometry. The true factory
coat is #C2CBD8 (the stock custom-coat override, not Pearl from the palette);
the rims are Silver #FFFFFF. The receipt records the two original side-exit
mouths at x=1.01, y=.237, z=.53/.688 metres. Independent tests compare every
triangle against the source and ray-test the actual exported pipe lips and
recessed bores.

The original six window panes live in a separate optical mesh (glazing kind
1); all 567 vertices and 912 triangles are preserved. Its source color
attribute is UV/axis data, **not** RGB. Since v1 supports no alpha or material
IDs, the windows use a static opaque neutral steel-blue linear RGB base
(.026, .050, .073) taken from the source shader. This is not the browser
glass appearance: the transmitted cabin and view-dependent reflection require
a future transparent material pass. Transparent headlight covers (kind 2,
552 triangles) are deliberately excluded to avoid masking the source
reflector bowls with opaque surfaces. Additive halo, shader-positioned glyphs
and 80 exact zero-area solid triangles are also excluded. No new silhouette,
bodywork, pipe or pane geometry is authored here.

## Shared format and reproducibility

The v1 payload consists of schemaVersion, sourceRevision, numeric vehicleId,
vertices (six numbers each: x, y, z, linear r, g, b), and a flat zero-based
triangle index list. Positions and colours use Float32 precision. The receipt
records part ranges, bounds, exact asset SHA-256, byte length, omitted elements,
and SHA-256 digests of the resolved authored source dependencies plus the
dependency manifests. No runtime JS or Node dependency is needed to load it.

This is **not** shader/image parity with the browser game: omitted are the
shader-positioned plate text, additive lamp halo, contact shadow, normals,
texture coordinates, reflections, shader glazing/lighting, wheel animation,
vinyl, and alternate body kits. The initial renderer must not claim visual
parity or use this as a collision hull; native simulation keeps its own
authoritative dimensions.

From a checkout retaining the pinned source and the pinned dependencies
(Node 24, `npm ci`):

```sh
node native/ios/renderer/assets/export-kaido.mjs --check
node native/ios/renderer/assets/export-zxc-mobile.mjs --check
node --test native/ios/renderer/assets/*.test.mjs
```

To explicitly regenerate the golden from the pinned revision:

```sh
node native/ios/renderer/assets/export-kaido.mjs --write
node native/ios/renderer/assets/export-zxc-mobile.mjs --write
```

Both wrappers use the shared exporter. Kaido’s original golden and receipt
remain byte-identical. Write mode verifies every resolved authored input against the named
historical Git blob before writing. Do not edit the generated JSON by hand.
The test independently checks every emitted triangle against the authored
source geometry and actual instance transforms, as well as color, bounds
and source/asset digests. Native pipeline and real-device validation are
separate.
