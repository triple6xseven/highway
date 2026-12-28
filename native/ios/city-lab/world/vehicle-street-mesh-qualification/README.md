# X28 original street prop mesh/material source qualification

A read-only asset boundary for the existing X27 visual authority. This is
not a new City renderer or an app/Stage activation. All geometry is the
untouched pinned original `street-models.js` / `makeStreetProps` data from
`9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src` tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three.js r187 (0.187.0).

## Exact original assets, one shared data payload

The exporter walks the actual original `InstancedMesh` geometry and verifies
its bytes independently against the actual source `streetModel(kind)`
factory. The complete **19 original model slots** are retained, including
all 18 authored catalogue types and actual simplified `farLamp`. The
current four-tile X27 visual scope still contains only its 140 stable owned
props, with 14 actual used model types plus `farLamp`. No new sites, west
visuals, palms, invisible posts, duplicated contact-only IDs or physical
shapes are introduced. A model being present in a resource pack does not
make it a placement or qualify a wider scene.

| Original model | Vertices | Indices |
| --- | ---: | ---: |
| shelter | 432 | 648 |
| phone | 360 | 540 |
| fountain | 736 | 1104 |
| hedge | 384 | 576 |
| railing | 456 | 684 |
| timber | 192 | 288 |
| bench | 432 | 648 |
| bin | 392 | 588 |
| pot | 384 | 576 |
| kiosk | 1276 | 1914 |
| table | 1008 | 1512 |
| board | 336 | 504 |
| lamp | 512 | 768 |
| urn | 384 | 576 |
| cone | 168 | 252 |
| bollard | 96 | 144 |
| crates | 624 | 936 |
| signal | 608 | 912 |
| farLamp | 100 | 150 |
| **Total** | **8880** | **13320** |

`StreetMeshes.native.bin` contains precisely 310,800 bytes (284,160 vertex
bytes + 26,640 index bytes) of original raw data. This format is explicit,
not a Swift `MemoryLayout` or SIMD3 stride assumption:

| Per vertex offset | Source word representation |
| ---: | --- |
| 0 | `position` Float32 x3, little endian |
| 12 | `hinge` Float32 x4, little endian |
| 28 | `tint` raw UInt8 x4, **unnormalized** (fourth byte is material kind) |

Stride 32 bytes. Original geometry uses four separate vertices per authored
quad and six indices `[q,q+1,q+2,q,q+2,q+3]`. The index buffer retains local
UInt16 little-endian words; no deduplication, welding, triangulation change,
normal generation, geometry quantization or removal of authored degenerate
corners. Every resource's `firstVertex` is a multiple of 4, so a future
shared indexed draw's `baseVertex` preserves the original `gl_VertexID%4`
corner semantic. The descriptor stores 76 exact source component hashes,
local ranges, source capacity, Float32 geometric bounds (not collision
bounds), distinct hinge IDs and material kinds. Signal retains its real
204 vertices on the negative-hinge mast and modes 6/7/8/9; lamp and actual
farLamp retain their distinct geometry and one stable physical/site ID.

## Original material/provenance, not a Metal renderer

`StreetMaterial.source.bin` is precisely 7,786 UTF-8 bytes containing four
actual runtime `ShaderMaterial` source strings (not inferred shading):

| Source segment | Offset | Bytes |
| --- | ---: | ---: |
| streetVertex | 0 | 2483 |
| streetFragment | 2483 | 4282 |
| glowVertex | 6765 | 837 |
| glowFragment | 7602 | 184 |

The manifest preserves exact source material flags: double-sided normal
opaque blending/depth write/test for props; actual transparent additive
Glow with depth testing and no depth write. Raw prop tint is **not**
normalized, Glow point tint **is** normalized in its authored buffer.
The original GLSL includes exact mast/ballistic hinge motion, signal
material/advert branches, derivative normal, coverage, fog, sRGB transfer,
and source Glow point shape. Those strings and hashes qualify **source
identity only**; they are not a compiled Metal shader or a GPU result.

The original street fragment declares `adverts`, `rough`, `tideMap` texture
resources. `adverts` comes from original `nightlife.js:lightbox`, a
platform DOM CanvasTexture with generated text/graphics. This pack does
NOT rasterize it, reuse a placeholder texture, fetch an external asset, or
claim equivalence of texture/font pixels, blend/coverage/lighting, fog,
fragment motion, Glow shader draw, or source GPU performance. Future shader
owner must produce authentic assets, translate the original source GLSL
and independently qualify actual Apple SDK and GPU results. Existing
scope still excludes unsupported source regions and dynamic renderer
families. The actual original source tree and all shader dependencies are
locked; no substitute material is implicitly admitted.

The descriptor also records initial **140 palette rows and 40 Glow point
identities** from the actual original `makeStreetProps` on real Three CPU
cameras. The native pack admits only when the existing X27 source
catalogue and its original visual projection reproduce those exact raw
Float32/UInt8 field hashes. This introduces no duplicated runtime palette
or Glow position table. Dynamic damage/visibility/traffic clock and Glow
extinguish states remain X27's committed session-derived authority.

## Native read-only resource contract

`CityStreetMeshPack` owns bounded immutable bytes after exact manifest,
geometry and material SHA-256 admission. No caller-supplied digest, arbitrary
external geometry, path autodiscovery or untrusted descriptor can authorize
another payload. It copies bounded input into owned zero-based Data before
hashing, including caller `bytesNoCopy`-backed or sliced Data; caller mutation
must not change the already admitted resources. Native load verifies exact
model order/range/stride, all 76 original raw attribute hashes, original
local indices and source corner sequence, finite fields, hinge parts,
material modes and bounds. This work is done only at admission, not during
frame use. Per-vertex source read API validates actual asset ID/local index.
`withGeometryBytes` lends the two canonical immutable contiguous buffers
only for the callback lifetime; no renderer resource upload occurs here.

`model(for:batch:)` joins an actual X27 immutable site key to the source
asset variant. A lamp may resolve `lamp` or `farLamp`; other site kinds may
resolve only their own model. Asset lookup cannot authorize stale visual
frames by itself. A future stage/draw owner must first accept the actual
current `CityStreetVisualBinding` receipt in its existing shared Chase
camera/material/world epoch, preserve source batch traversal/frustum and
capacity, submit exact original instance matrix (non-affine metadata row),
raw palette and event attributes, and keep physical collision independent.
No physics step, reset, graphic culling, replay or app target is added.

## Canonical reproducibility

Only the small 21,161-byte source descriptor is committed. Geometry and
shader source byte payloads are exported on demand outside the repository;
no large generated asset or fixture tape is committed. These exact source
outputs use the existing Node 24 Linux x64 canonical contract and
Three.js 0.187.0. Do not silently regenerate on Darwin with a different
trig implementation; a later Apple test must consume the exact same
qualified resource bytes. `HIGHWAY_NODE_MODULES` points to the installed
original dependencies. No audio/media is fetched or used.

```sh
node native/ios/city-lab/world/vehicle-street-mesh-qualification/export-street-mesh.mjs --check /path/to/temporary-output
sh native/ios/city-lab/world/vehicle-street-mesh-qualification/tests/verify-city-street-mesh.sh
```

Expected SHA-256:

- `street-mesh-catalog.v1.json`:
  `bfd01d17c572ccdcbd2b3ef10c0affcd1495a96419eec43afa9932c2826ab27e`
- `StreetMeshes.native.bin`:
  `2aa88fbf684a26f8e40b99bfa295e912d21ba474fc5575769abc6bc676ee4078`
- `StreetMaterial.source.bin`:
  `4eb21234d8f515d545e2592dfddebab91ea6eec23f1a9672c074e5cce03f7c00`

The test runs the existing untouched X27 original source oracle independently
of the exporter, re-deinterleaves every packed raw source word with Python,
compares all 76 actual source attribute SHA-256 and exact 310,800 bytes,
checks all local/global corner indices, authentic palette/Glow rows and
original shader literals. The native gate walks every actual vertex and
index through the loader, maps actual X27 pristine and real committed
source signal trajectory states to the corresponding shared models, and
rejects stale/invalid model keys and bad IDs, out-of-range indices, short,
long and same-size corrupted bytes and a coherently rehashed false
payload/descriptor. No static or dynamic visual state is promoted into
physical or render authority by these tests.
