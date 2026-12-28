# X28: original full-world visual terrain context v1

Source-only qualification of terrain across the genuine periodic City, not
a physical collision archive, a new app resource registration, or visual
runtime admission. It is an additive companion to the existing native
four-owner terrain package. Exact public parent
`2a4fddd0c5817cd05c99e63ab182ab2e11252231`, tree
`9aa821382091ab57da52467205d48cefc39edce8`; original source pin
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src`, tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`. No physical cell archive
is read by this producer.

The original executable JS City atlas, stock paving and all four original
terrainRegionSteps/terrain draw templates are used unchanged. The source
producer requires Linux x64 Node 24.24.0, V8 13.6.233.17-node.66, a local
installed original Three 0.187.0 (r187), and those historical git objects.
The producer archives only actual original JS/JSON source and its package
manifests, never music/audio or images. The original source tree and
reviewed package keep complete source identity; installed Three's declared
version and revision, its original lock integrity metadata, and exact
actual geometry/output receipts are checked. This is not a new verification
of the installed dependency tarball's integrity.

## Reproduce

```sh
q=native/ios/city-lab/frame/terrain/visual-context-v1
# One actual source build into a NEW destination, not into app assets.
HIGHWAY_NODE_MODULES=/path/to/exact/node_modules \
node "$q/terrain-visual-context.mjs" --build /tmp/CityTerrainVisualContextV1
node "$q/terrain-visual-context.mjs" --verify /tmp/CityTerrainVisualContextV1

# Actual original X27 traffic oracle, prepared by the independent traffic owner:
# native/ios/city-lab/world/vehicle-traffic-visual-qualification/verify-visual.py
node "$q/verify-traffic-heights.mjs" /tmp/CityTerrainVisualContextV1 /path/to/visual-oracle.json

# Two independent actual builds, byte comparison, exact traffic replay,
# generated-source semantic and resource integrity negative controls:
HIGHWAY_NODE_MODULES=/path/to/exact/node_modules \
bash "$q/verify-visual-context.sh" /path/to/visual-oracle.json
```

With a local exact node_modules, the environment variable is optional.
`--verify` does not generate source, need Apple/Three, or change destination
data. It validates the exact checked-in manifest, strict five-file regular
layout, bounded sizes and SHA-256, all template geometry, all regions,
height bounds, shared perimeter and eligible displaced geometry digests.
`--record-reference` exists for an explicit new private candidate folder;
only `--build` compares the actual original generated result against
`ExpectedManifest.json` before writing. Outputs are exclusively created
in a new `CityTerrainVisualContextV1` directory, manifest written last,
no app target changed. Incomplete/mutated outputs cannot verify.

## Immutable resource schema

`TerrainVisualContextManifest.json` is exactly the checked-in
`ExpectedManifest.json` (SHA-256
`72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4`).
It includes original source-file hashes, template offsets/hashes, exact
source material descriptors and texture reuse hashes, canonical eight-bin
visibility receipt, format metadata and `admission.qualified=false`.

| Newly generated payload | Bytes | SHA-256 |
| --- | ---: | --- |
| `TerrainRegions.bin` | 41,472 | `912ba4b2fd1c625fe6912b44eabd4887d0339d74f445833035da418495f64e82` |
| `TerrainLODVertices.bin` | 9,048 | `cfe1d11375359f9700effba0e4695316277788a90e5eb2850a068767678785ee` |
| `TerrainLODIndices.bin` | 7,536 | `e0a48dcaf5f6feed2630aeaf748f9770fde3d3f5049fdf0bb30868da6d19d2af` |
| `HeightField.r32f` | 2,073,600 | `d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090` |

Total new binary payload is **2,131,656 bytes** (approximately 2.03 MiB).
It includes the complete original visual height texture; no duplicated
per-patch vertices and no generated payload committed. Expanded full-world
near vertices alone would be 2,789,088 bytes, before indices/other LODs.
These are resource bytes, not measured resident GPU/RAM or frame time.

World is right-handed +X east, +Y up, +Z south (metres), 2,160 m square,
wrap `n - 2160 * floor((n + 1080) / 2160)`. Original 36×36 patches of
60 m, 1,296 canonical patch IDs; original 18×18 owners of 120 m (324 IDs).
IDs are zero-based row-major Z then X:
`id = row*36 + column`, center `(column*60-1050,row*60-1050)`,
`ownerID = floor(row/2)*18 + floor(column/2)`. No arbitrary clip around
the six physical owners; all visual rows, including 152 and 206, exist.

Each little-endian region row is exactly 32 bytes, implicit key as above.
The source low/high originate in Float32 texture data and all 2,592
roundtrips to/from Float32 are exact. Both original interpolation-error
bounds are stored as Double, not rounded or inferred from physics.

| Offset | Type | Field |
| ---: | --- | --- |
| 0 | float32 LE | original low |
| 4 | float32 LE | original high |
| 8 | float64 LE | full (original error(2)) |
| 16 | float64 LE | coarse (original error(4)) |
| 24 | uint32 LE | flags: bit 0 flat, bit 1 curved, bit 2 source district finish classification |
| 28 | uint32 LE | reserved zero |

Four shared source position templates (Float32 LE XYZ, stride 12, local
metres) and UInt16 LE triangle-list index templates (stride 2, template-
local) have absolute offsets recorded in the manifest. The original stock
source vertex shader displaces Y via its periodic nearest 720×720 R32Float
visual height texture. The templates preserve actual source XYZ, even
the original flat PlaneGeometry's negligible Y before displacement.
No pre-expanded triangle mesh per patch is required.

| Name | Vertices | Indices | Vertex/Index offset bytes |
| --- | ---: | ---: | --- |
| flat | 4 | 6 | 0 / 0 |
| full | 441 | 2,400 | 48 / 12 |
| step2 | 197 | 936 | 5,340 / 4,812 |
| step4 | 112 | 426 | 7,704 / 6,684 |

The actual eight original bins are inner-flat/full/step2/step4, then
outer-flat/full/step2/step4 sharing the same four templates. All nonflat
LOD templates preserve actual 80-vertex 3 m perimeter; flat patches have
constant edge heights. The original source material uses procedural
fragment color, not vertex color. All five existing shared textures
(bendField, gardens, rough, early cityInk, tideMap) are regenerated and
hash-equal to the existing global source package; the stock vertex/
fragment GLSL exactly match that package too, with original inner
`INSIDE_ROAD=1` versus outer dissolve variant. Their exact resource
paths/hashes, dimensions/filter/wrap/mips and source identities are in
the manifest; they are not duplicated in this new resource root. No
material is actually drawn here.

## Actual source and independent gates

- 1,296 exact original source regions: 776 flat, 520 nonflat, 42 curved.
  Every source key, center, owner, low/high, curved/flat and both Double
  source error bounds roundtrips exactly.
- The 571,536 original height lattice words are available from the
  actual original visual texture; 54,432 edge words match across 2,592
  adjacent edges, including 72 periodic edges. All four original
  topology templates cover exactly 3,600m² and have upward triangle
  winding, valid unique triangles and exact perimeters.
- 380,126 eligible actual source LOD displacement samples: flat 3,104,
  full 229,320, step2 94,166, step4 53,536, all exact original height
  words; direct source integer-lattice elevation also agrees (zero
  signed-zero differences). Packed resource reproduces all 16 legacy
  expanded original near patches byte-for-byte, all 24 reviewed X27
  original near geometry SHA-256s, and original shared flat/full index
  bytes and both GLSL strings.
- Every one of 35 prior X27 real original Three culling/draw source-order
  receipts is exact. Independently decoded resource region selection uses
  direct exact Three box testing, not the original row interval
  optimization. Across all **2,627** controlled static camera probes
  (35 earlier plus 324 owner centres ×4 headings ×2 actual Eco/Ultra
  quality profiles), actual source bins, row order, origin values and
  patch/owner IDs match in **149,214** selected rows. Every one of
  1,296 actual patch IDs and all eight bins are observed; 146,079 selected
  rows lie outside the six previous owners. This is source CPU draw
  selection, not the original live gameplay camera or actual pixels.
- Verified original independent X27 sealed traffic oracle
  `773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736`
  (2,309,799 bytes). All **13,390 exact Double height values** and
  owner IDs for 2,678 original rendered source rows (four axle samples +
  center; 33 center / 34 axle owners) match using only this authentic
  visual resource, including 2,397 previously unavailable height rows.
  Real sedan 198 at west-return/truck-patch tick420 needs owner 206; real
  sedan 180 at parked-hit tick136 needs owner 152. This removes a source
  height-resource gap but does not qualify native traffic poses, mesh,
  identity, rendering or interaction.
- Two actual source builds compare every generated byte. Four individual
  same-length binary corruptions, altered manifest, extra/missing file,
  symlink, altered exact traffic oracle and pre-existing output fail
  closed. Three isolated source-semantic mutants (wrong source error
  bound, no simplified LOD, no outer dissolve bin) are rejected against
  actual source witness; no production sources are changed to run them.

## Not qualified or activated

Existing separate native four-owner visual admission must remain
unchanged. This resource is genuine original terrain only. A matching
native authenticated resource/cache and full original visibility/LOD
selection owner are needed, followed by source-compatible native
material/late ink, nonterrain full world geometry (actual authored
road-adjacent surfaces, towers/facades, scenery, portals, pools, palms),
dynamic traffic model/material/pose authority and correct stage/camera
ownership. The real Metal shader/texture draw, Apple SDK/GPU/readback,
presentation and device/game performance remain separate gates. No
application, stage, renderer, production package, CI, existing engine,
or Ashley appearance files are changed.
