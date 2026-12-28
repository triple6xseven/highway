# Original moving traffic baked mesh and material-input authority (X28)

Independent source-only candidate from exact public X27 composition
`2a4fddd0c5817cd05c99e63ab182ab2e11252231`, tree
`9aa821382091ab57da52467205d48cefc39edce8`. Only this new directory is
owned here. The exact existing 32 production Swift physics source files,
X25 gates, X26/X27 source and actual live visual authority are unchanged.
There is no app, stage, renderer, Metal shader, asset packaging or release
activation. No external car model or replacement art; only original repo
moving sedan/truck baked geometry. The separate parked meshes are excluded.

## Actual original mesh extraction

Original pinned source `9c9b6057e748332cb172de3b7a96a4158debb9c6:src`, tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, `city/traffic-view.js` and
`city/prop-geometry.js`. Actual private original `body(truck)` produces
source instanced geometry through `makeCityTraffic`. The exporter runs
that unchanged original CPU Three 0.187.0 function. A transparent observer
of actual `Geometry.box` and `Geometry.finish` records the true baked box
vertex ranges, and the actual resulting source `BufferGeometry` supplies
its raw position, tint and index arrays. No procedural reimplementation
of `body`, welding, simplification, source shape invention or GPU.

| Actual source data | Sedan | Truck |
| --- | ---: | ---: |
| Position Float32 x3 vertices | 372 | 700 |
| Tint Uint8 x4 vertices | 372 | 700 |
| UInt16 indices | 558 | 1,050 |
| Raw position bytes | 4,464 | 8,400 |
| Raw tint bytes | 1,488 | 2,800 |
| Raw index bytes | 1,116 | 2,100 |
| Total raw bytes | 7,068 | 13,300 |
| Actual instance buffer capacity | 112 | 56 |
| Actual baked wheel boxes | 4 | 6 |
| Mode 0 fixed trim / 1 paint / 2 lamp / 3 glass vertex counts | 136 / 116 / 96 / 24 | 272 / 72 / 344 / 12 |

Source `Geometry` uses independent quad vertices and exact index order
`[v,v+1,v+2,v,v+2,v+3]`. Preserve source winding and actual vertex/tint
ordering. Source positions are raw Float32, tint **unnormalized raw Uint8**
(RGB and mode), indices UInt16. Both original model batches use the SAME
actual `ShaderMaterial`, Three DoubleSide, opaque (`transparent=false`),
depth write and depth test true, dynamic instance upload usage 35048,
no mesh-level frustum culling. Source draw range starts 0 and contains all
source indices. Instance capacities reflect original per-paint cap28;
this static asset qualification does **not** broaden X27's actual dynamic
paint-cap branch coverage.

Baked source wheel geometry: each wheel is the actual original black
`0x1b1935` mode0 box, 24 ordered vertices/36 indices, y=0, dimensions
`.28/.665/.69`. Sedan source box center x=±`1.92*.47`, z=-1.28,1.29,
vertex starts `[116,140,244,268]`; truck x=±`2.45*.47`, z=-3.72,2.75,4.01,
vertex starts `[148,172,196,424,448,472]`. These are **source baked static
wheel faces**, not separate rotating/steered wheels or a new handling
model. Native reader independently checks all 240 actual wheel vertices
against the exact original logged box-face order and source fixed tint.
No made-up animation or alternate high-detail replacement asset.

Actual palette source bytes (original uniforms normalize each via /255):

```
[221,115,95] [104,180,199] [209,168,205] [129,136,179]
[127,154,187] [220,174,131]
```

Sedan uses palette0…3, truck4…5 through X27 actual original instance
metadata. Source vertex shader fingerprint SHA-256
`db8ccf1f7cea9c95b8ced3602dac91da9dd936aef747b551d39bb6375415081a`;
actual source fragment shader fingerprint
`9dcf3a77bb49d171e5a6547b9954ae08a15544ffdfb1771232410fd6cb617485`.
The material hash binds actual source shader strings observed on the
same shared original material. This does not compile a Metal equivalent,
fragment lighting/fog/reflection/sRGB conversion or pixel result.

## Compact sealed immutable asset format

`CityTrafficMeshArchive` accepts only exact schema1 original bytes:
**21,276 bytes** total; 20,368 original raw geometry bytes +908 bounded
identity/shape/metadata bytes. Source pack SHA-256
`a01b06fb18c402a0ad8b674b703c1da0f919d97078edd2cbff12008a21f081fe`.
Generated pack is only a source-qualification artifact, not committed
or linked in the app target. Do not mix it into currently sealed source
asset directories or fallback to another shape. All multibyte numeric
fields little-endian, raw vertices/tints/indices byte-identical to source.

Fixed header (156 bytes):

* magic `HCTVMES1` (8 bytes), version u16=1, model count u16=2, Three
  revision u16=187, palette count u16=6; original revision/tree raw
  20-byte Git IDs each; actual vertex and fragment SHA-256 32 bytes each.
* 14 source flags in order: DoubleSide=2, transparent0, depthWrite1,
  depthTest1, position component count3, tint count4, index bytes2,
  tint normalized0, position normalized0, index normalized0, spare-w
  palette word3, spare-w brake word7, per-paint cap28, frustumCulled0.
  Then actual instance usage u32=35048 and six RGB8 palette records.

Two fixed model records, sedan0 then truck1. Each header: kind u8,
wheel count u8, instance capacity u16, vertex/index/drawStart/drawCount/
positionBytes/tintBytes/indexBytes u32 each; six precise Float32 bound
values minXYZ/maxXYZ. Each actual wheel record: vertexStart/count,
indexStart/count u32, original box x,y,z,w,h,d binary64 (64 B each).
Then raw position Float32 bytes, raw tint U8 bytes, raw UInt16 indices,
exact source order. No unused tail, unbounded allocations, implicit
host-endian casts, procedural reconstruction or general schema guess.

Reader checks fixed size/SHA **before parsing**. It independently checks
source header/material IDs, model/vertex/index counts, exact draw range,
source bounds, finite positions, tint modes/quad identity, exact original
quad index sequence and every actual original wheel box range/order/tint.
Typed immutable decoded vertex is 16-byte stride (three Float32/four U8);
1,072 vertices and 1,608 UInt16 indices =20,368 typed payload bytes.
This is a logical geometry size, not app RAM/thermal or GPU measurement.
No duplicate persistent raw buffer stored; asset can yield exact position,
tint/index bytes on request. Caller array copies cannot mutate the asset
owner. Asset constructors are private to the verified decoding source.
A same-size structurally valid original fixed-trim recolor is intentionally
rejected, even though its shape/indices remain legal. This is a fixed
source identity contract, not a generic model-loader authorization.

## Actual X27 transform and new CPU reference inputs

The existing X27 visual source oracle SHA-256
`773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736`
contains actual source Three `InstancedMesh.setMatrixAt` records with
stable original moving IDs. The new exporter uses its **281 actual
available** source instance matrices, directly decodes the observed
Float32 words into actual Three `Matrix4`, and applies actual Three
`Vector4.applyMatrix4` to every raw original source vertex. It extracts
XYZ only and quantizes these CPU reference values to Float32 for compact
hash comparison. Do not apply a homogeneous divide: the instance's
fourth components contain original palette/brake shader metadata, not
an ordinary affine W channel. This is a genuine source CPU geometry
reference, not actual GPU vertex arithmetic/precision.

The exporter also evaluates ONLY the literal original vertex shader
input operations (asserted present in captured actual source shader):
mode1 uses normalized source palette, otherwise baked RGB/255; mode2
with positive local Z multiplies RGB by `.64+brake*.94`; lamp scalar
is 0 for mode1 else original tint mode. These are CPU shader-input
reference values quantized to Float32, not Metal uniform/fragment or
pixel parity. Source output contains per-instance world XYZ SHA,
paint/lamp input SHA and baked-wheel-world SHA over exact source ordered
vertices (exact source counts below).

Native test does not feed source instance words or state into its source
owner. It independently replays all actual X27 raw commands using one
actual current qualified native session, same physical lease/real live
hysteresis, current recovery selection (three actual same-clock Recover
including true same-position Orbital warp), separate accepted visual
archive and current X27 query/generation. The test captures actual live
X27 rows, verifies actual current source-data receipt including query,
warp and visual revision before comparing actual native instance words
with original source, then sends only this actual native `.pose` row
to the new immutable asset reference helper. Source expected matrix
words are checked after capture; never supplied as native inputs.

`referenceDigests(for:asset:)` is explicit CPU test/reference only,
requires a source-available pose, correct model/stable paint mapping,
exact metadata words, finite current values. Missing visual pose or
wrong model rejects; the actual current stage must independently bind
live query/material/view/renderer generations. This helper is NOT a
draw authorization or proof of its own current physics time; it does
not step physics, admit new tiles, create another owner or resurrect
historical source rows. The test verifies actual native session snapshot,
wheel support and traffic ledger unchanged by asset/view inspection and
retired/stale source frames rejected at the separate X27 source guard.

## Actual optimized Linux result

* Both original source immutable assets: 1,072 vertices, 1,608 indices,
  20,368 reserialized native typed raw bytes with exact independent
  Node source SHA for each position/tint/index buffer; ten genuine
  baked static wheel boxes. Verified pack 21,276 bytes.
* 2,315 uninterrupted actual native/source X27 raw ticks and three
  genuine original same-clock Recover actions. 281 actual current
  live transforms; **118,964** full original vertices for CPU-computed
  world XYZ and source paint/lamp input, **29,088** actual baked wheel
  vertices. All **843** per-instance source reference digests exact
  (world/shade/wheel). No reconstructed source pose injection.
* Seven exact typed negative cases: same-size valid trim recolor,
  changed palette, changed actual index bytes, truncated/trailing data,
  wrong actual model and actual unavailable X27 pose. No substituted
  loader, fake geometry or stale stage draw.

No new source coverage outside X27. It reported 2,397 actual original
source draws unavailable to current four visual terrain tiles; actual
center-present/axle-missing source examples require tiles152/206.
Additional visual streaming/material coverage is a separate owner and
required before activation. Parked `meet-view.js` has different actual
color/slot/silhouettes and remains separate; no parked asset invented.
Chip transforms, actual GPU current-frame material and real source
shader translation still need their own original-source gates.

## Reproduction

Actual named canonical source producer Linux x86_64 Node24.24/V8
`13.6.233.17-node.66`, original pinned project installed Three 0.187.0
(REVISION 187 checked against pinned original package-lock metadata).
No new dependency, no original source changes or external asset fetch.
Uses sealed X27 actual source oracle above. Verified source output pair:
`moving-mesh.bin` 21,276 bytes SHA above; `mesh-oracle.json` 97,021 bytes
SHA `8d388e9e6a4c2c98109f7c3a62572a937a2d99c31b7ee9c5314ff07b3643b490`.
Generate fresh temporary directory; generated payload is not committed.
The existing exact X25 terrain/traffic files and original X27 source
oracle are separate authenticated inputs.

```sh
q=native/ios/city-lab/world/vehicle-traffic-mesh-qualification
python3 "$q/verify-mesh.py" prepare /tmp/fresh-traffic-mesh /path/to/X27-visual-oracle.json /path/to/node_modules/three
python3 "$q/verify-mesh.py" host-linux \
  /path/to/terrain-legacy.json /path/to/terrain-west.json /path/to/traffic-registry.json \
  /path/to/X27-visual-oracle.json /tmp/fresh-traffic-mesh/moving-mesh.bin /tmp/fresh-traffic-mesh/mesh-oracle.json
python3 "$q/verify-mesh.py" mutants \
  /path/to/terrain-legacy.json /path/to/terrain-west.json /path/to/traffic-registry.json \
  /path/to/X27-visual-oracle.json /tmp/fresh-traffic-mesh/moving-mesh.bin /tmp/fresh-traffic-mesh/mesh-oracle.json
```

Exact 32 production sources checked against X25 manifest; actual public
X27 `CityTrafficVisualAuthority.swift` additionally sealed by exact
SHA `c05653be59fcddd217a75a45a9a01c3cfb0959af495f53612e8cbf719d7dd293`.
Separate actual Darwin `host-apple` action accepts these exact canonical
source bytes, not regenerated Apple JS or Linux surrogate. Actual
Apple Intel/SDK qualification of earlier X25/X26 does not automatically
qualify this new CPU source data on ARM64. No physical iPhone, shader,
fragment, GPU, actual renderer/app or release claim here.

The sealed producer independently regenerated the same exact original
pack and oracle bytes. The final genuine optimized Linux wrapper
reproduced the baseline above. Six independently compiled semantic
source mutants are red on actual source witnesses:

* Ignore content seal: admits an actually structurally valid but
  recolored original trim quad, fails source identity.
* Rewrite decoded index: exact native typed sedan position/tint/index
  source digest fails (no source index reconstruction permitted).
* Homogeneous divide: actual west-return initial wide source id186
  world XYZ digest fails because source W contains shader metadata.
* Fixed baked paint: actual initial wide source id180 paint/lamp input
  digest fails when source palette is ignored.
* Apply brake lamp gain to front rather than positive local Z: actual
  source id180 paint/lamp input digest fails.
* Wrong baked wheel vertex range: actual source id180 wheel transform
  digest fails even with unchanged full world geometry.

All optimized variants really compiled and failed the actual source
assertion, not a compiler error. Mutant files are temporary and no base
runtime owner changed. Actual equal-size corrupted pack rejected by
fixed SHA before compilation; actual `host-apple` action refused this
Linux host before any substituted compiler. These are source-only
CPU/data results, not visible graphical or Apple handset evidence.
