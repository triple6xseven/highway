# Original City Palm — native packed asset (inactive)

The existing Blender-authored Palm is **not** simplified, regenerated,
recolored, reindexed, or replaced by a square tree. The original source
`scripts/islands.py` / `public/islands.glb` and actual City
`makePalms` / `forest.palm` are unchanged. This child pack is separate
from the import-only catalog in the parent directory.

## Exact payload

The source pin is `2bb35b1ea71b80acae63d5effbf8e616adc08274`,
source tree `bdbde5d7dbbece7035d350a02891de8e59e17daf`,
GLB SHA-256 `76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51`.
The original authorized GLB is decoded with the existing Three r187
`GLTFLoader` and `islandGeometry`, never with a new glTF parser.

`Palm.native.bin` contains 3,356 vertices, 5,034 UInt16 triangle indices
(1,678 triangles). Layout is little-endian, interleaved **20-byte stride**:
12 bytes Float32×3 position (offset 0) and 8 bytes original normalized
UInt16×4 RGBA (offset 12). Use Metal vertex attribute format `.float3`
and `.ushort4Normalized` in an explicit vertex descriptor, and index
type `.uint16`; **do not cast to an aligned Swift SIMD3 struct**.
No new normal, tangent, UV, PBR factor, texture, instancing geometry or
material is authored. The original source shader receives the normalized
color directly; no extra sRGB conversion or reduced 8-bit storage.
Every original Float32 word, every raw color component, every index,
triangle winding and vertex ordinal is preserved. The true curved trunk
and asymmetric rachis/leaflet crown remain unchanged.

| Region | Bytes |
| --- | ---: |
| Fixed header | 128 |
| Exact vertex payload | 67,120 |
| Exact index payload | 10,068 |
| Complete file | 77,316 |

Pack SHA-256:
`0346dca7d39af6d426dae872dcea8bd548ac73b3cf08467a009a84626b6b5d19`.

Header v1 has ASCII magic `HWNMESH1`; little-endian UInt16 version and
header size at 8, 10; UInt32 flags, vertex count and index count at 12,
16, 20; UInt16 stride and index width at 24, 26; UInt32 vertex/index
offset and file size at 28, 32, 36; six Float32 rest-bound lanes at 40;
32 original GLB SHA-256 bytes at 64; Float32×3 root pivot at 96;
UInt32 layout ID at 108; zero reserved bytes at 112…127.
Layout ID 1, flags 1 mean exactly position Float32×3, normalized RGBA
UInt16×4, original UInt16 triangle indices. The current reader recognizes
only this exact Palm layout and source identity, **not** arbitrary GLB,
native mesh layouts or forged asset descriptors.

The separate `palm-catalog.v1.json` retains logical
`city.foliage.palm`, original source provenance, root, material contract
`city.palm.vertex-color` and external collision reference
`city.street-plan.palm`. Only its concrete artifact/mesh contract becomes
`native-mesh-v1`, with native packed byte estimate. No new or forced distant
LOD exists. The original import descriptor and the existing ZXC/GLB
artifacts are untouched. A future City renderer can authenticate this
catalog and explicitly choose the known Palm decoder/material; it must
not use two competing import/native entries or invent a missing mesh.

## Native reader and source material/instance contract

`NativePalmPack` receives the exact verified catalog LOD and artifact,
requires this exact reviewed original pack digest and rehashes the small
immutable payload, and independently rejects malformed
header/offset/count/layout/source/root/flags/reserved fields, wrong/missing
metadata, nonfinite/bounds-different vertices, changed winding or broken
trunk/frond attachments. Only then it exposes the two exact borrowed
vertex/index slices synchronously for future buffer upload. No importer,
renderer, Metal buffer or frame queue is activated here.

The original stock City material is double-sided, vertex-colored,
opaque with the source distance-dissolve shader; the optional PC shader
adds leaf transmission and uses original vertex ordinals
(`supportsPalmBlades`: 704 trunk vertices followed by 221 12-vertex frond
sections). Reindexing breaks that shader even if the silhouette looks
the same. The source's optional material still resolves with the packed
geometry, but this patch does **not** port the stock/PC shader equations,
sky/fog/dissolve, physical foliage lighting or claim image parity.
The future Metal shader must explicitly implement those semantics instead
of interpreting the pack as a generic lit box or silently falling back.

`NativePalmInstance` is a pure, fixed pinned-City presentation transform
for an **already selected existing world site**. It follows actual
`makePalms` source: independent authored yaw/scale, original nearest image
on the 2,160 m square torus, Float32 x/z translation and
`site.y - 0.12 * scale`. With a supplied existing visual hit receipt,
it uses original velocity-axis tilt, fade through 1.8 s, hidden interval
until 16 s, and 0.5 s regrowth; reduced-motion suppresses the fall interval.
It intentionally returns nil for a hidden visual, never a new hit,
collision or deleted site. It does not own player position, world topology,
site identities, clock, contact, culling, eco/instance cap, material
allocation or streaming. Stable world IDs and the existing narrow palm
obstacle remain the world/physics owner's separate contracts, not derived
from the visual crown's rest bounds.

## Verify

```sh
node native/ios/renderer/assets/contract/palm-pack/export-palm.mjs --check
sh native/ios/renderer/assets/contract/palm-pack/tests/verify-palm-pack.sh
# On an Apple host, add --ios-sdk to typecheck the real CryptoKit loader.
```

`--write` only regenerates these two new pack files from the exact source
(pin/tree/asset SHA and Three revision required). Independent JS oracle
checks every raw source word/index, actual normalized values and leaf-mask
ordinal validation on both authentic source and packed geometry. It runs
the original City `makePalms` host fixture with both geometries and real
authored site identities: genuine nearest-image instance placements,
stock/PC material selection and explicit synthetic visual hit-age controls
(not gameplay or live damage receipts). The independent Swift gate checks
actual pack decoding against every source word and 402 original instance
matrix/hide witnesses, plus malformed/missing/tampered format rejection.
These are Linux CPU/source checks; Apple SDK, actual Metal stock/PC shader
and instance draw, GPU/device memory/frame-time and real City gameplay
remain separate qualification steps. This asset directory stays outside
the current generated Xcode projects.

Next stage: one real source City tile/cluster, verified Palm pack once,
actual Metal vertex-color material and instancing of world-owned site
records using this exact visual transform. Check authored shape/material
and root visually on Apple GPU and device, validate independent collision
and world/streaming boundaries, then add a separate authored landmark or
LOD only on measured evidence. No square fallback or hidden decimation.
