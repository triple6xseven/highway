# X27: six-tile static visual source qualification (no admission)

This is a test-only source inventory, not a Metal renderer, a new native
visual package, or an app feature. Baseline is the exact composed City tree
`c0e0f2b9b9f43637adb8967124d50e6443b9ed00` (tree
`e4abdfab5769f712edafe38893791247683e4bef`). The original executable JS source
is pinned at `9c9b6057e748332cb172de3b7a96a4158debb9c6:src`, tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`. Profile: Linux x64, Node 24.24.0,
V8 13.6.233.17-node.66, original Three r187. This is a fixed source witness,
not a new cross-platform floating-point tolerance.

Run using the existing canonical physical package prepared by the separate
advanced-v1 package owner; no generation or publication side effect:

```sh
HIGHWAY_NODE_MODULES=/path/to/exact/node_modules SWIFTC=/path/to/swiftc \
bash native/ios/city-lab/frame/terrain/advanced-visual-source-qualification/verify-advanced-static-source.sh \
/path/to/CityPracticeAdvancedAssetsV1
```

With a local exact node_modules and Swift on PATH, the two environment
variables are optional. The existing original git object history is
required. The harness independently verifies the two canonical physical
files, replays the original static generators in a private temporary JS
source archive, compares two independent source receipts byte-for-byte, and
compiles the existing unmodified Swift terrain decoder with -O. It neither
fetches external audio/assets nor requires a browser or renderer. In a
temporary copy only, the original private obstacle and ordered per-tile
blocks-view writer are exposed for observation; the actual painter steps,
geometry, texture algorithms and authored data are unchanged.

`ExpectedStaticSource.json` is the canonical source receipt (SHA-256
`0a788cbc02e60d46098fb7d7b31dd8a303e744ab7906db68b4a0e4b6f5424216`).
It includes original source-file hashes, the shared source texture/shader
hashes, material modes, meshes/placement/visibility inventory, and explicit
`admission.qualified=false`. No six-tile visual payload is installed or
registered in the app target.

## Actual source evidence

The physical archive is a different contract: 194,584 bytes of six-tile
terrain/traffic source receipts. All 10,086 physical height words and
referenced records (45 static, 236 street) are checked against original
source; physical collider records never produce visual geometry.

| Evidence | Actual original result |
| --- | --- |
| Old visual owners | 170, 171, 188, 189 |
| Qualified physical owners | 169, 170, 171, 187, 188, 189 |
| Source near geometry | 24 patches, 4 flat / 20 full, 8,836 vertices / 106,032 bytes |
| Legacy near geometry | all 16 original patches byte-for-byte unchanged (63,696 bytes) |
| Source patch lattice | 10,584 words; 38 adjacent seams / 798 exact edge words, including 4 west joins |
| Source visual static tile mesh | 15,412 vertices / 48,882 indices, actual ordered TileWriter |
| Source towers | 15 authored tower spans / 7,200 triangles, 151,560 corner-lane comparisons |
| Additional west towers | IDs 425, 426, 427, 470, 471, 472, 473; 3,300 triangles |
| Additional west ordinary street sites | 77, with 15 used shared model/shader recipes in whole scope (including farLamp) |
| Palms | same exact 12 source placements; no additional west palms/pools or pines |
| Shared terrain | six actual original textures and stock GLSL match the legacy source receipt |
| Original visibility | 35 real Three frustum samples of the original Eco/Auto draw function, not live app camera |

The visibility samples use original reach/horizon, controlled fixed camera
positions and axes around six owner centres, both sides of the extension
seam, and periodic copies. Each sample has 42 actual selected terrain
patches; 21–37 are outside the six owners. West ownership contributes 0–8
patches depending on camera direction. Within the six owners, the original
source selects both full and simplified/dissolve bins. Exact periodic
source order is checked. These are real deterministic source draw-selection
observations, not measured frames or a substitute for the live camera.

The native positive control loads the original four-owner visual source
pack and reads its 16 patches. The native negative receives genuine six-
owner near geometry, identical original shared index templates and GLSL,
and independently verified payload SHA-256s. It must refuse that new input
with `invalidPayload` and refuse both west owners on the old admitted
pack with `unavailablePatch`. The new bytes exist only in the harness's
temporary negative input. A separate one-byte same-length mutation of the
canonical physical archive is refused by the existing verifier before any
new receipt is emitted.

## What remains blocked

- The original source supports static geometry and material recipes for
  both west owners, but the four-owner native terrain loader/manifest/cache,
  geometry scope and material draw gates are not extended. Two extra
  physical tiles alone do not add visible surroundings.
- All selected simplified/outer terrain bins, neighbouring visual context
  (outside six), all authored tiles/facade resources (not only the legacy
  two-tower witness), scenery/portal/pool/distant geometry and native
  visibility ownership still need qualification. The original tile writer
  includes source-authored road-adjacent surfaces, not just collider boxes.
- Early global source texture bytes are exact, but glow, late cityInk brush
  application, dynamic street/event/prop instances and actual material/
  texture sampling are not rendered by this source gate. Static shared
  street model geometry does not establish a rendered or interactive
  instance.
- Live material/camera and actual Metal submission/readback on supported
  Apple hardware are still required; no GPU, SDK, displayed frame, FPS or
  device claim is made by this Linux source/Swift-host gate.

The existing four-tile visual admission must remain unchanged until those
independent contracts are qualified. This directory makes no renderer,
stage, application, package, shipping, or CI changes.
