# X34 original City detailed architecture

A separate source-qualified **visual-only** portion of City. No physical
solids, collision, car controls, app, Stage, network or stable release
activation. Original detailed geometry is neither a collision AABB mesh nor
a placeholder cuboid. The separate original distantCity skyline box LOD,
original trees, parked cars, building glow Points and landmarks have their
own source owners; they are not fabricated here or silently counted as
rendered by this component.

## Source assets

Exact original revision `9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src`
tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. Exporter executes
the actual original `makeBlocks`, `TileWriter`, `facadeMaterial`, all 324
original source tile builders and the original source `draw.shadowCasters`
on local real WebGL2; no source code mutation or synthetic building mesh.
Original actual architecture includes authored tower terraces, neon strips,
window bays, rooftop spires, detailed facades, district art, shop fronts,
sidewalk bevels and original geometry/material identities. It keeps **100**
complete original tiles in the central visual cohort (79 original tower
solid identities, not individual collision authority). All 41 tiles actually
selected in the admitted source replay are available. The outer world is not
claimed as complete: original visual-only metadata for all 324 tiles makes
missing selected geometry a hard refusal, not an implicit blank fallback.

- 191515 original vertices and 499698 original indices; local source vertex
  IDs preserved, `gl_VertexID%4` original UV corner lanes retained.
- 4,063,636 bytes interleaved Float32 XYZ + exact original UInt8 RGBA-style
  tint/kind; original UInt16/UInt32 local index widths, ordering and padding.
- Geometry SHA256 `57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585`.
- Manifest SHA256 `a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7`.
- Original stock vertex GLSL SHA256 `94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db`;
  fragment GLSL SHA256 `a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7`.
- Actual original WebGL texture mip readbacks: stores 5,592,404 bytes SHA256
  `18250d1ccc7fa9f7f4943bafd243294cf631ebd5d2d49873a7657990d2d9e93e`;
  passes 2,228,212 bytes SHA256 `8b128db1f0a664c0f94c352675b4a67bee77998a90ddf97fd12aeba16f4f0d9d`;
  adverts 2,796,204 bytes SHA256 `693f2fc9a76a24571bcd6dc91a64e9260a694bffbddf911b26aa16e358b6bbe9`
  **exactly identical** to existing authenticated street atlas. Reuse typed
  terrain rough and street advert GPU resources; do not package/upload them
  twice. All actual mip orientations retain source GL v=0 row.

The deterministic six-file runtime archive is
`assets/BuildingTiles.source.tar.gz` (2,950,269 bytes SHA256
`a1c9390eb17264de42cc0d2546c961a2595459db681166caaf68ba0c177562cc`). It
excludes duplicate adverts, source camera witness and any private logs.
Extract into a new managed visual-assets directory; loader validates exact
manifest, geometry, original GLSL, texture lengths and every mip digest
before accepting immutable data. No arbitrary resource path or symlink
substitution. Actual source geometry retains the authored original tags;
unsupported dynamic arch/shelter tag runs are **not drawn**, not remapped to
invented static objects.

## Runtime contract

`CityBuildingsVisualPack.load(root:)` authenticates and prepares exact
source static triangle runs once. `CityBuildingsDrawPlan(pack:input:
glClipColumns:material:)` uses the caller's **same actual** accepted X32
CityTerrainVisualInput and current stock clear Eco uniform. It validates
source region, actual frustum/GL clip matrix, viewport/current eye, strict
four-tile clear source material. Original nearbyCells row-major candidates,
world wrapping, tile sphere, actual detailed source window (192 indices per
source leaf; source `.035` pad), source inner/facade threshold `.88*.76*reach`
and exact source opaque sort (renderOrder first, same-material homogeneous
clip Z, original tile creation index tie) are retained. `.rows` matches
source selected order; `.ordered` source actual detailed opaque order.
Each immutable `Row` has source `.id`, `.start/.count`, `.offsetX/.offsetZ`,
`.inner`, `.renderOrder` and `.clipZ`. Caller can interleave these exact keys
with other genuine original shared-material instances; no fixed buildings-
then-cars sort assertion. `row.runs` retains only fully qualified static
material triangles inside original source window. `omittedIndices` reports
what was not drawn, never a physics result.

`CityBuildingsVisual.metal` is a source-derived static stock facade shader:
exact original raw tint, original tiled UV, correct GL-to-Metal clip depth,
GL fragment y / derivative sign, original window bays/door trim, stone
roughness, glow strips, stripe grain, glazing, animated signage, original
texture coordinates, source visibility dissolve and silhouette/fog blend.
Original state DoubleSide, depth test/write `lessEqual`, no blending,
`.bgra8Unorm_srgb`/`.depth32Float`; no own pass or submit. Clear X32 lane
excludes actual storm/squall/abyss/desktop/other quality. Source actual
original shader is retained, independently compiled/rendered in WebGL2;
new native MSL requires actual Apple compilation and device readback before
claiming shader/pixel/performance parity.

Root-overlay production initializer under `HIGHWAY_X34_SHARED_FACADE`:
`CityBuildingsVisualMetal(device:library:pack:terrainTextures:adverts:upload:)`.
TerrainTextures is the root's **non-forgeable existing resident texture
owner capability**, adverts existing actual `CityStreetAdvertMetal`, upload
the same root setup command, not a second upload. Validate same GPU,
format/dimensions/mips/usage; no new rough or adverts mip upload. Shared
stores and passes allocated once. Require actual upload terminal completion
before preflight/encode. Standalone alternate behind
`HIGHWAY_X34_BUILDINGS_STANDALONE_TEST` is isolated component-test only.
`validate(color:depth:plan:)` before opening caller encoder, then
`encode(encoder,plan:row:)` by same live Stage acceptance scope. Only original
static source triangle ranges in immutable plan and shared current target;
caller retains sole responsibility for camera/session authority, GPU flight,
resource retention, pass order, command submission and presentation.

## Actual source / host evidence

Node 24.24.0, Three r187, local Chromium SwiftShader WebGL2 and Swift 6.4.4
Linux. `export-buildings.mjs` rebuilds every runtime file and source witness
from original pin. All eight exported files twice regenerated byte-identical;
optional real original clear source readback also retained identical files:
first Orbital **896×414, 13 original detailed facade draws, 55,246 covered
pixels, 30,266 distinct source colors**, linear HalfFloat isolated source
readback SHA256 `c71209f29c35c74ac2dfbe3b31e91dfa40a0a2ebcd11e8280867b13d05930885`.
This verifies actual original source geometry/material/WebGL is not blank;
not a native color comparison or full source City scene. No audio involved.

Actual independently produced X34 population source witness SHA256
`250e873d1e493b7291a8199239247b5bf3897fcbbb5d181244f79a1472cd7ef2`;
this export source selection witness SHA256
`e336c7cfd48ceafbf2ad52f78d359b4596d007a175fa953302ddbc7697d84ae0`.
Each of **2702** admitted original source camera rows matched independent
actual original source tile selection/order/ranges/material/offset, including
actual Three original detailed opaque order. 26,097 original tile draw rows,
41 unique, 114,410,352 indices across the replay. Explicit dynamic omissions
323,892 (~0.283% of source indices in those rows), 26,739 static calls,
max16 per frame. Actual initial 13 static tile draws and **zero** omitted
indices. Four malformed/stale/corrupt controls reject; compiled full-tile
and reverse-sort mutants must fail. 378 original west material rows outside
X32 scoped material and four blocked source rows are not claimed here.
Linux host CPU and original software WebGL are not actual Metal/iPhone.

```sh
export HIGHWAY_NODE_MODULES=/path/to/locked/node_modules
export CHROMIUM=/path/to/local/chromium
# source and exact original material oracles regenerated by X32 source owner
export HIGHWAY_X34_MATERIAL_ORACLE=/path/to/material.json # optional source shader readback
node native/ios/city-lab/world/city-buildings-visual-x34/export-buildings.mjs \
  advanced-source.json /tmp/BuildingFixture
bash native/ios/city-lab/world/city-buildings-visual-x34/tests/verify-buildings.sh \
  /tmp/BuildingFixture advanced-source.json material.json \
  /tmp/BuildingFixture/source-selection.json x34-population-final.json
```

No network asset fetch, no external unlicensed visual material, no fake
silhouette substitutes, and no new app ID. No production activation; the
original IPA remains separate until the root's actual same-source Apple
SDK integration and physical phone qualification.
