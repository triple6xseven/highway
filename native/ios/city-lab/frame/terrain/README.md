# Original Helios terrain/road visual pack — inactive City frame lane

Scope: City v4, original web revision
`9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src` tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. This is
presentation data for original four owner tiles 170, 171, 188, 189, not a
new collision/floor solver, stage, GPU renderer, gameplay or release.

## Real original geometry, not a generic terrain mesh

`src/city/surface-tiles.js` actually renders **60 m** subpatches inside its
120 m world owner. `groundSteps` in `src/city/paving.js` constructs the
actual `Three.InstancedBufferGeometry` with `patch(0)`, `patch(1)`, and its
two distant simplifications. The first native scope deliberately retains
original full near-driving detail: 12 nonflat `patch(1)` subpatches (441
vertices, 2,400 indices each) and four source-verified completely flat
`patch(0)` subpatches (4 vertices, 6 indices each). Far LOD selection is not
ported. It is not a new high-level world projection or approximated road.

`tests/source-terrain.mjs` imports the exact archived original JS, invokes
its real `makeGround`/`terrainRegionSteps` and takes original source Three
positions and index order. Original vertex GLSL samples the nearest repeated
720×720 Float32 `heightField` after applying `tileOrigin`; bake only that
same sample into the packed local vertex Y. X/Z remain source patch-local
metres, +X east, +Y up, +Z south. No physical slope or road elevation is
derived from art. Each owner's four patch IDs are the actual canonical 36×36
render-grid indices, with source/version namespace and stable owner ID;
`CityTerrainManifest.Patch.nearestImage` translates them to the player’s
periodic image without manufacturing another owner or mesh ID.

The immutable mesh payload is two compact little-endian buffers:

| Buffer | Exact content | Bytes |
| --- | --- | ---: |
| `TerrainVertices.bin` | 5,308 × Float32 XYZ (local X/Z, baked original Y), stride 12 | 63,696 |
| `TerrainIndices.bin` | shared flat + full UInt16 triangle-list templates | 4,812 |
| Total | 16 draw descriptors / 28,824 drawn index words | **68,508** |

`TerrainManifest.json` carries exact source/payload SHA, byte windows, original
bounds and material footprint flag. No GPU alignment/heap/workset or FPS claim.
`CityTerrainPack.swift` seals exact bounded data: unique patch IDs and four
subpatches per owner, canonical centres and byte ranges, two shared index
windows, valid upward winding, original anti-diagonal, unique two faces per
source cell, and all 24 adjacent patch seams. A full-to-flat edge verifies the
flat constant height at every 3 m shared sample, not just endpoint equality.
The host independently compares each geometry vertex and index against actual
source Three geometry and checks **all 7,056** underlying per-patch lattice
samples against the already qualified `CityTileWindow` (includes flat samples
and shared borders); this is agreement on the common authored base field, not
proof of floorAt, collision or playable City. A retained window does not
become current merely because its geometry matches. Continue to gate through
its existing cache/stage owner and actual submitted GPU completion.

## Original visual material boundary, no silent simplification

The original terrain/roads do **not** have baked vertex RGB or a separate
road mesh. The road widths, reflective neon edges, centre/lane paint, zebra
crossings, plaza, stone pathways, texture noise, local lighting and weather
are procedural in the original stock shader. `TerrainVertex.glsl` and
`TerrainFragment.glsl` are the **exact generated source `ShaderMaterial`**
strings; the source stock inside/outer dissolve define, color-transfer rule
and original asset source/texture digests, dimensions/filtering/wrap contract
are recorded in the manifest. The same original seeded `asphalt()`, actual
`gardens` sampler, `bakeStreetLight` base obstacle atlas and `tideField`
produce the source byte receipts. Original height/bend/garden/rough/base
ink/tide fields are shared source resources; hashes describe these inputs,
not extra copies of whole-city textures in every tile. No generic substitute
palette, fake road slab or baked lighting is introduced. Use the actual source
material inputs and port the original formulas when qualifying the native
material; do not map the mesh to a default flat color and call it parity.

**Not yet qualified**: native Metal stock shader, live late scene brush
stamps (the original keep, blocks, props, palms and tide scene add to
`cityInk` after the base bake), separate PC/desktop material, actual color
output on Apple, separate raised/floor special surfaces, Helios pools/water,
architecture, buildings, curbs/other scenery and decals. These need their own
original-authored resources and stage receipts. No packed height lattice is
silently treated as physical pool floor or roof/deck.

## Host verification

Use existing checkout dependencies matching the pinned `package.json` (Three
0.187.0), Swift Foundation host, Node 24 and `sha256sum` on Linux. For a sparse
checkout set `HIGHWAY_NODE_MODULES` to an existing matching module directory.

```sh
bash native/ios/city-lab/frame/terrain/tests/verify-terrain.sh
```

This regenerates the source artifacts byte-for-byte, emits an independent
original Three vertex/index/height observation, validates the portable Swift
pack, checks exact seam/torus and owner identities and original material
receipt. Six explicit negative controls include reauthenticated changed seam,
interior height disagreement with the original physical lattice, inverted
triangle, duplicated equal-area triangle, altered original fragment shader,
and wrong canonical owner. The Apple `CryptoKit` decoder follows the same
validated path; Linux host uses actual `sha256sum` through the test-only seam.

Optional prepared WebGL pixel witness (not a qualified check in this cloud
host, whose Chromium executable is missing and official Playwright binary
download returned HTTP 403):

```sh
# Install matching official Playwright Chromium on a qualified host, or set
# CHROMIUM_PATH to an installed supported Chromium executable.
node native/ios/city-lab/frame/terrain/tests/verify-terrain-webgl.mjs
```

This is a local-only fixture (external requests denied). It renders the
original ground mesh and the packed vertex/index mesh with the *same* exact
source fragment shader and original source inputs in three camera views; its
alternate vertex shader bypasses only the original height sample with the
baked Y. It demands identical pixel output, varied authentic color and a
mutant displaced vertex that visibly changes pixels. It has been syntax
checked, not executed to a successful GPU receipt here. It intentionally
uses base obstacle ink, stock quality and an explicit fixed test state, not a
full live scene, visual weather parity or iOS performance. If the fixture
fails on a qualified host, investigate its exact source/geometry/material
inputs rather than weakening a failed pixel gate.

Next step: join immutable source patch `owner` receipts to the existing
qualified frame and the native Palm payload, port the original stock material
inputs/formulas, use bounded actual GPU resource keys/draw counts and lease
completion, then obtain a real Metal image/visibility/drain receipt. None of
those require changing the authoritative world geometry/physics or rewriting
the asset/placement identity contracts as visuals become more detailed.
