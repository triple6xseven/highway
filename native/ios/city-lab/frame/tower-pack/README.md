# Original Helios towers 428 and 477 — authored visual geometry qualification

Inactive host resource receipt only. Base
`c94a2cb67cb54f9b38466fac56eca0e5f9c08927` tree
`e34dcbebef34385d39abb9706d05fc0f78b41f02`; original City v4 source
`9c9b6057e748332cb172de3b7a96a4158debb9c6` (`src` tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`), Three r187. Physical witness
x15 `12b3e1cf9b3b1c668ecad4d4f75c4ec5a4f54a11` tree
`5e24492aa0688b6223ea343720699e92e55cf3a3` has the same exact world fixture
Git blob `09e2481ca7660c9a091b7ee6c3e6318502def616` and archive/contact
sources as this stage base. That x15 source actually qualifies wall strikes
on these two serials. Nothing in this lane enables those impacts in an
app, changes physical collision, moves a tower or claims rendered City.

## Exact original body and complete authored near-tower geometry

| Original static serial / owner | Physical center X,Z (m) | Body height / top Y (m) | Original visual top Y (m) | Original mesh |
| --- | --- | --- | --- | --- |
| 428 / 170 | −85.18068348, 84.30639912 | 62.40767883 / 56.84919269 | 70.73303986 | 410 vertices, 1,674 indices |
| 477 / 188 | −32.31033626, 156.32365315 | 28.29228195 / 22.29228195 | 33.29228210 | 382 vertices, 1,560 indices |

Both original `blocks.js` physical records are carried verbatim, separate
from the authored visual bounds. Actual `blocks-view.js` `obstacle` emits
a literal body box first, then its actual crown/lantern spire or antenna,
roof and masonry/neon lines, balconies, pillars and marquee, and the actual
`shopfronts.js` storefront including window panel, canopy and folded sign.
Tower 428 is 44 original boxes + 15 quads, 477 is 41 boxes + 14 quads. Each
actual storefront is 78 indices. Both visual silhouettes extend beyond
physical top and footprint. No new art from collision dimensions or generic
proxy is made. The literal first 36 index words per physical body are
independently checked against the exact original ordered six faces and
Float32 corners of its source collider. The visual body is **not** expanded
to the wall SAT's original +0.21 m margin. A crown, trim or storefront does
not change the separately owned physical solid either. Render geometry is
not a floor, swept collision shape, gameplay input, broadphase or substitute
owner.

`export-towers.mjs` archives actual pinned local JS/JSON source, verifies
relevant source blobs, and injects only a read-only observation of the exact
original `makeBlocks` ordered tile-writing prefix in a temporary module.
The real original `TileWriter`, all preceding/later geometry for the two
actual owner tiles, and original `quarterArt`/`carvedBiome` guards,
`obstacle`/`storefront` calls execute unchanged. It captures the actual
contiguous original index insertions 3324..4998 and 5958..7518, rather than
selecting triangles by a guessed spatial box. Independently calling the
same original obstacle and storefront entry points on a fresh actual
`TileWriter` must reproduce **every** deindexed triangle position and tint,
and all UV-dependent kind lanes of the real full-tile insertions. The
full-tile ordinals (including original writer welding and vertex lanes)
remain explicit in the manifest. This is the actual original authored
source geometry regardless of future asset detail; no rewrite into a
square scene is needed. A literal **body-only** challenger would provide
24 triangles total; the genuine two towers provide 1,078 triangles, with
missing silhouette, roof and storefront if that challenger were used.

## Packed buffers and material boundary

| Payload | Layout | Bytes |
| --- | --- | ---: |
| `TowerVertices.bin` | 792 × 24 bytes: exact Float32-LE canonical XYZ, raw RGBA8 tint/kind, explicit original Float32 corner UV | 19,008 |
| `TowerIndices.bin` | 3,234 × little-endian UInt16 local triangle words | 6,468 |
| **Geometry** | immutable shared two buffers | **25,476** |

`TowerManifest.json` preserves each body's source range, visual/body bounds,
source ordinal map, exact position/indices/material source digests, material
kinds, external physical metadata, separate vertex/index offsets and counts.
For draw 428 the vertex/index offsets are zero; for 477 they are the first
tower's actual 410×24 / 1674×2 byte lengths. Local UInt16 indices are relative
to the tower's vertex byte range. No per-frame geometry reconstruction,
proxy, vertex recentering, vertex-color reinterpretation or phantom tower.

`TowerFacadeVertex.glsl` and `TowerFacadeFragment.glsl` are **exact actual
original stock** `facadeMaterial(uniforms,false,false)` shader strings (960
and 16,924 bytes). Source side is double-sided, no PC/inside define for
these non-first ordinary City tiles. Source `paint=tint.rgb/255` and integer
`kind=tint.w` (not opacity), `streetUV=local.xz`, and `gl_VertexID%4` are
preserved, followed by the original display-to-linear sRGB EOTF. Explicit
packed UV preserves the source lane even after dense local reindexing. Kind
sets: 428 `[0,1,2,4,15,22]`; 477 `[0,1,2,4,19,22]`. Kind 1 has real
procedural facade lit windows, kind 4 rough masonry, kind 2 source neon,
15/19 are original advert-sheet panels, 22 original storefront atlas strip
2. The original source `lightbox` adverts (512×1024 canvas), `shopSheet`
stores (1024×1024 canvas) and shared original `rough` source sampler remain
separate resources, never fabricated with generic color. Both towers have
three authentic source glow position/tint/extent records and one original
storefront ground brush receipt apiece; these are **deferred** effects,
not extra geometry or late city ink already rendered into the pack.

**Unported**: actual native facade Metal shader and source texture pixels,
procedural texture/font sampling, glow billboard realization, late ink
brush, weather/light/compositor/water effects, PC material/detail,
distant skyline and the rest of the City. This lane qualifies the entire
original near-tower geometry (including original facade/sign inputs and
collision-visible body silhouette), **not** full facade color or Metal
pixels or playable City. Do not silently substitute a flat-color shader,
rounded collision proxy, generic box or new palette and claim parity. Next
visual-safety step is to qualify original stock material/texture inputs on
Apple, then join these actual tower buffers into the existing accepted
City world/visual frame and real Metal completion under the existing stage
run. Do not activate visible wall-driving solely because this resource
contract has passed host tests.

## Render-neutral captured placement and admission

`CityTowerPack` authenticates fixed original manifest/buffer/source-GLSL
SHA-256 and exact bounded lengths before parsing; validates layouts, local
index ranges, original ordinal mappings, typed material/UV lanes, exact
visual bounds and first body faces, full six-index original quad order,
complete known identities and independent archive collider records. It
retains immutable source geometry buffers, not generated substitutes.
Apple uses CryptoKit; the explicitly test-only Linux host seam calls real
OS SHA-256. A separate **host-only** structure-mutation seam allows negative
controls independent of outer authentication; no normal or Apple decoder
can bypass the original pinned digests.

`placements(window:playerX:playerZ:)` consumes immutable captured original
**owned static IDs** (not nearby/contact bins), using world source + City v4
+ static serial distinct from logical visual asset ID. The original detailed
`makeBlocks` tile model translation is `2160*Math.round((player.x-c.x)/2160)`
and analogous Z, where `c` is the canonical **owner-tile center**, not tower
center. Canonical Float32 vertex coordinates are preserved, including
source facade UV coordinates; only model translation changes. Actual source
seam/ties and adjacent one-ULP values are checked. The captured snapshot can
remain readable even after a later eviction, but no stage acceptance is
inferred from that. The existing cache/stage must authorize its current
lease/revision, visibility and actual render command lifetimes. No new
streaming owner, collision solver, game mode, physics or stage is introduced.

## Reproduction

```sh
# When using a sparse checkout, HIGHWAY_NODE_MODULES may provide the
# matching already-installed Three dependency. HIGHWAY_X15_REPO optionally
# points to the exact known local x15 checkout for the separate Git join.
bash native/ios/city-lab/frame/tower-pack/tests/verify-tower-pack.sh
bash native/ios/city-lab/frame/tower-pack/tests/verify-tower-pack.sh --negative-controls
# Optional actual Apple SDK compiler only (no facade Metal execution):
bash native/ios/city-lab/frame/tower-pack/tests/verify-tower-pack.sh --ios-sdk
```

Source `--check` regenerates every exact original buffer and shader receipt.
Host gate: 792 exact vertices, 7,128 exact Float32 position/tint/UV lanes,
3,234 exact original index ordinals, 24 actual torus transforms, 16 wrong
collider-center counterexamples, missing/duplicate/changed source IDs,
invalid local indices, body expansion, corrupted digests/UV/kind, false
visual bounds and alternate physical collider rejection. A temporary
compiled mutation uses collider center instead of original owner-tile
center and is refuted by the exact source torus witness. The world cache is
unchanged, retired windows remain captured but stale. Linux qualification is
not Apple SDK, GPU, actual facade color, device performance, or physical
launch. No existing app, project, core, source or other-owner paths changed.
