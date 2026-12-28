# Kaido static renderer mesh

`Kaido.json` is a generated, static first-pass Metal asset using the game's
existing stock Kaido exterior (registry vehicle **1**), not a newly modeled car.
It was exported from the exact authored source revision
`2bb35b1ea71b80acae63d5effbf8e616adc08274` via `makeCar` and the real four
wheel-instance transforms. Car-local axes are X right, Y up, −Z forward;
coordinates are metres relative to the road-height origin. Stock tyre tread
bottom is about 1 mm above that origin. The stock Lagoon paint and Gold rims
use linear RGB albedo from the original shader's finish tags and palette.
Mirrored wheels have their winding corrected. Only referenced vertices remain.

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
node --test native/ios/renderer/assets/kaido.test.mjs
```

To explicitly regenerate the golden from the pinned revision:

```sh
node native/ios/renderer/assets/export-kaido.mjs --write
```

Write mode verifies every resolved authored input against the named
historical Git blob before writing. Do not edit the generated JSON by hand.
The test independently checks every emitted triangle against the authored
source geometry and actual instance transforms, as well as color, bounds
and source/asset digests. Native pipeline and real-device validation are
separate.
