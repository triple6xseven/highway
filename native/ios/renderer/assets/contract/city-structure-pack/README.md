# Inactive native render pack: original western Helios pool

**One authentic authored architectural object, no geometry reconstruction.**
This is the actual stock touch City pool at world `(-52, 0, 76)`, radius 12 m,
source pool index 0, tile **170** (tile origin `[-120, 0]`, tile centre
`[-60, 60]`); not the separate eastern pool in tile 171. The full static
basin, outer wall, rim, shallow water faces, four lamp posts/caps, mast and
three solar rings are from the game's real `districtArt` painter and real
`TileWriter`, not designed or approximated here. Every source triangle,
Float32 position, original tint/material byte and original corner UV input
is preserved. This directory is a separate inactive asset lane; no existing
catalog, Palm resource, City tile, collision owner, renderer, Xcode project,
web game, or app activation is changed.

## Exact source and asset boundary

The actual City source is **`9c9b6057e748332cb172de3b7a96a4158debb9c6`**,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, game tree
`815ef06854eda7bf56ba400b804e19a02ec5a24c`. The older native physics/art
checkout is deliberately *not* used as a substitute. The generator requires
a separate clean exact source checkout and pinned Three revision 187. Its
shared catalog descriptor records the actual source revision and hashes of
14 relevant source inputs. The primary author is `src/city/district-art.js`
SHA-256 `079ae41c778d148edabbb573a4c3092631a914e1045c6bc71a54729700c9b276`.
The exporter runs the real `makeBlocks` prefix for the selected tile,
then calls the original painter with and without only `tile.heliosPool` to
identify its contiguous insertion. The resulting source index range is
**[1248, 2112)**. Native packing keeps exact first-use ordinal remapping,
original welds and all original indexed triangles. It neither emits an
approximate primitive nor decimates the source.

| Actual static authored pack | Verified value |
| --- | ---: |
| Source unique vertices | 276 |
| Indices / triangles | 864 / 288 |
| Original quads | 144 (0: 36, 2: 78, 4: 18, 7: 12) |
| Vertex bytes / index bytes | 6,624 / 1,728 |
| Packed payload / whole file | 8,352 / 8,480 bytes |
| Rest bounds (absolute authored metres) | min `[-64, 0, 64]`, max `[-40, 9.539588928222656, 88]` |

`HeliosWestPool.native.bin` SHA-256
`c0d4e44a68f4be72b433c9f3cc134b568aeb858c38a290d0d36de0c7c3620d95`.
The common `HWNMESH1` v1 envelope is 128 bytes; this uses explicit layout ID
**2**, flags **2**, bounded little-endian fields and zero reserved tail.
Vertex stride 24: original Float32×3 absolute canonical position at 0; raw
UInt8×4 tint at 12; Float32×2 source corner UV at 16; UInt16 triangle
indices. `gl_VertexID % 4` in the actual City vertex shader is preserved
by the explicit UV attribute when densely remapping original IDs. The
separate authenticated placement receipt stores the 276 exact source
ordinals and SHA-256 proofs of their order and the full 864 original indices.
The reader checks their reconstructed order from the packed index list,
finite exact bounds, source digest, layout, material mode/corner agreement,
index bounds and complete referenced vertices before offering two borrowed
immutable payload slices to a future Metal buffer owner. No per-draw
geometry conversion, invented normals or UVs, per-object mesh generation,
new dependency, or hidden distant LOD.

`structure-catalog.v1.json` uses the existing `NativeAssetCatalog` contract:
logical asset `city.structure.helios-pool-west`, one `authored` LOD,
`native-mesh-v1` artifact, `legacy-analytic` actual City facade material,
`city.facade.tile-tint-mode` shader capability. Raw tint is normalized-byte
storage for future GPU upload, but alpha is **not opacity**: RGB is `rgb/255`
and the fourth byte is the exact original analytic material mode recovered
as `round(a*255)`. Modes 0/2/4/7 refer to the real stock City neutral,
emissive, masonry/roughness and shallow water surfaces. The material is
original opaque double-sided City facade; world-position/derivative normals,
global texture/lighting, fog/dissolve, water shimmer and original glow/ink
shader behavior are **not ported/claimed here**. The exact five glow point
requests and one ground brush are retained separately in the placement
receipt. A future Metal owner needs the actual material/global shader
contract; unknown capabilities reject rather than replace the asset with
an invented solid or wrongly interpret tint alpha.

## Placement vs world contact authority

`structure-placement.v1.json` SHA-256
`55310075bf383dc2602a854c05ba0a5080682df21d87402138a055d2f844d8a7`.
Independent stable placement `city.placement.helios-pool-west` identifies
the actual original tile/pool. Original positions are already in canonical
City coordinates, as in the actual `TileWriter`; do not add `canonicalRoot`
again. The pure native translation follows `makeBlocks` nearest image
from the **player** and actual **tile centre**, `size*round((player-centre)/size)`,
including JS negative half tie semantics, vertical translation zero. It
preserves original world-coordinate `streetUV` and only moves model world
coordinates at the torus seam. Placement is authenticated independently,
not inferred from visual bounds or coupled to a render LOD.

Collision `city.helios-pools.pool-west` is an external reference to the
original world authority: pool index 0 and original five independently
owned static mast/lamp serials 1242–1246. The actual source `poolFloor`
provides the shallow water/rim surface; actual independent post solids have
separate widths/heights. Visual solar rings, glow and lamps/caps are *not*
collision bounds. The native pack/placement contains no collision generator,
physics implementation, world lookup, contact mutation, or registration.
The oracle checks 33 original `poolFloor` inside/rim/outside/altitude/torus
probes separately and compares the five exact source post descriptors.
The separately owned actual native contact fixture at commit
`70b40e83d2aed1a780aa417ad8584afa29ee123d`,
`native/ios/city-lab/world/fixtures/HeliosOrbitalTiles.json`, was independently
checked for the original source pin/tree, tile origin, pool index/centre/radius,
and static-owned serial coverage. No contact file is modified.

## Verify (host/source; optional Apple SDK)

Use a separate clean checkout at the exact web source above (`npm ci` in
that checkout; no edits to the source during pack verification):

```sh
sh native/ios/renderer/assets/contract/city-structure-pack/tests/verify-structure-pack.sh /path/to/9c9b605
# If available, independently check the separate contact owner's exact fixture:
sh native/ios/renderer/assets/contract/city-structure-pack/tests/verify-structure-pack.sh /path/to/9c9b605 --contact-fixture /path/to/HeliosOrbitalTiles.json
# On Apple host append --ios-sdk to typecheck actual CryptoKit loader.
```

Optional `SWIFTC=/path/to/swiftc` chooses the local Swift compiler. The test
checks byte-identical regeneration, independently extracts the actual pool
insertion from the original painter's pool-property read and final brush
(not the exporter's differential matcher), independently uses the original
City `lights` point-geometry builder, compares every raw position/tint/UV
word and each source index. The proven partition is 36 neutral quads (rim
and posts), 78 emissive (rings/caps), 18 stone (basin outer and mast), and
12 original shallow water faces at source heights .29/.337 m. It verifies
828 Float32 position words, 1,104 tint bytes, 552 explicit corner words,
864 exact source indices, 105 actual tile-translation probes, 5 separate
posts, 33 separate floor probes, and 44 negative reader/catalog/placement
controls (including altered valid-looking color, wrong UV/original triangle
order, bad mode, malformed/truncated/oversized data, substituted source/
layout/material, missing actual shader/decoder, invalid tile/placement or
collision receipt, and tampered byte payload after verification).

These are actual source and optimized host Swift checks, not Apple GPU or
physical iPhone validation. Next: connect this verified asset to the native
City renderer with the *actual* stock facade shader/global roughness and
light/ink contracts, exact tile image ownership and independent contact
world, then validate Apple Metal pixel/placement and frame-time/device
metrics before activation. Do not silently use arbitrary replacement
geometry, artificial PBR, or derive contact from the visual pool bounds.
