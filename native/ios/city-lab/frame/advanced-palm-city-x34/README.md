# X34 · Original whole-City Palm view context

Only this new owner is changed, on exact X33 public
`13c73e80b68215516b1fde415c7742f81287cd2d`, tree
`3f3a13d352ed465b589f3d9d96856e7e25ae0db0`. It is not a new game,
scene, physical archive, Stage activation or release. The prior advanced
source still authorizes only the four-tile stock clear/reduced Eco lane.

## Why the first native City looked sparse

The prior legacy `PalmPlacements.json` is intentionally a physical-scoped
12-row fixture. The original source `forest.palm` has **76** authored
sites, in 22 source tiles, with contiguous street IDs 6538…6613.
The authentic six-tile physical archive still contains exactly the same
12 physical Palm IDs; another 64 are visual-only context outside that
archive. At the Orbital start the actual original source submits **14**
Palms: 10 local physical sites plus 4 context sites. Rendering only the
physical witness cannot reproduce that view. No new collider, hit rule,
road geometry, physics authority or expanded physical lease is inferred.

Actual original styles use the existing authored Blender Palm (3,356
vertices, 5,034 indices, 77,188 immutable GPU bytes). The real GLB SHA
`76fd5761deea3b84b820663d5f41f97208d60b6f6c7ffe627020df8f56e68e51`
is unchanged. `generate-palms.mjs` executes the pinned original
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src` tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187, Node24.24/V8,
loads the actual Palm from `public/islands.glb`, executes original
`city/nightlife.js::makePalms`, and reads actual Three instance matrices.

`fixtures/PalmCityPlacements.json` (11,140 bytes, SHA-256
`795192447cbd9afaa1459f9f7afc8c7c92dea34a9fa2d0e8f347ce4243bd0b1a`)
is a byte-identical actual source registry, verified before parsing. It
carries original ID, owner, x/y/z, angle, scale and physical source height
per placement. The loader independently joins the original local
physical archive's exact placement, height, radius, sound and identity
for every physical Palm; no after-the-fact visual collision inference.
The known source IDs, 22 tile groups, archive intersection and integrity
are checked once. Runtime neither hashes/decodes placements each frame
nor scans all physical records.

The original separate **pine** batch (1,331 distinct original trees) has
its own procedural mesh and is NOT represented by this Palm owner.
There is a real one-pine source submission in 30 of the actual X32 route
frames: this slice is intentionally incomplete vegetation, not a claim
of full forest coverage. Pine requires its own genuine source geometry
and material/selection owner. No fake Palm-as-pine fallback. Also not
roads/buildings/landmarks or higher-detail replacement assets; those
remain independent source owners. Physical driving scope remains unchanged.

## Actual one-pass use

Root's packaging owner includes the exact new fixture at a separate
sealed path (no change to existing package manifests by this slice) and
compiles the existing original `renderer/assets/contract/palm-pack/metal/PalmMaterial.metal`
as `Palm.metallib`; keep existing authentic Palm source-pack descriptor
and relative `city/foliage/palm.native.bin` inside CityPracticeAssets.

```swift
let catalogue = try CityAdvancedPalmCatalogue.load(data: exactPlacementBytes,
    archive: exactQualifiedWestArchive)
let pack = try CityAdvancedPalmMetal.loadPack(palmDescriptor: legacyPalmDescriptor,
    packageRoot: legacyCityPracticeAssetsRoot)
let owner = try CityAdvancedPalmMetal(device: device, library: palmLibrary,
    pack: pack, catalogue: catalogue)
// Within genuine X32 admission.withAccepted(candidate) current scope:
let prepared = try owner.prepare(accepted: accepted, current: current,
    color: sceneColor, depth: sceneDepth)
try owner.validate(prepared, accepted: accepted, color: sceneColor,
    depth: sceneDepth, current: current)
// Existing whole-frame owner opens ONE actual shared encoder after all layers preflight.
let receipt = try owner.encode(prepared, accepted: accepted, encoder: sceneEncoder,
    color: sceneColor, depth: sceneDepth, current: current)
```

The prepared packet binds exact receipt/view/material IDs, owner, one-shot
token and actual private BGRA8Unorm_srgb/depth32Float single-sample full-size
attachments. Current capability is nonescaping, checked before and after
both preparation and draw; mismatched/reused/expired packets fail closed.
The physical owner remains the actual existing accepted Stage snapshot
and street response; event IDs, sound, clocks and sequences validate
against the exact physical archive. The other 64 source sites never
receive a visual-invented hit. No arbitrary clock, camera or hit callback
in the Metal API. Any component error means the root discards the whole
private uncommitted command. This component never creates/clears another
pass, never commits/waits/presents or publishes a driver's receipt.

The true source selector uses **player** center (not eye), original
periodic 120m tile grouping/insertion order, coarse cover, exact span and
`(.61*reach+16)^2` radius, original six GL frustum planes against 16m
source spheres at y+.46h, and the original reduced-motion hide immediately
until age16, exact source regrow from age16…16.5. Evaluating all six planes
per admitted tree is the source conservative scalar fallback, not a
new bound approximation. Preserve traversal order when count<=31; above
31 source Eco capacity, stable nearest-distance order with source ties
and exact nearest prefix. Models come from existing `NativePalmInstance`
source-qualified periodic Float32 rows and original root burial=.12*scale.
No alternate geometry tier or silent truncation to the previous 12 rows.
Source stock mode uses one `NativePalmMetal` instance draw, <=31*64=1,984
immutable copied instance-constant bytes per visible frame, one authored
geometry allocation pair (shared buffers), static per-layer pipeline.
Empty selection is a valid zero-draw source frame, not fallback missing
asset. No PC blade/aerial, alternate motion/quality or west physical
scope admitted here.

Original GL frustum remains unmodified for source selection. The same
accepted X32 GL clip converts z=(z+w)/2 once in Double before Float32 Metal
upload, because original existing Palm shader expects Metal 0…w depth.
Its exact source color path, height-based dissolve dither, linear mesh RGB,
actual accepted eye/reach/haze/weather and framebuffer height remain in
existing shader and material ABI. Opaque double-sided no-cull,
lessEqual depth writes enabled; same caller encoder before sky and
transparent glows. No screen overlay or stand-in Palm art.

## Independent actual original and Swift host evidence

With canonical Node/V8/Three installed and git pin available:

```sh
export HIGHWAY_NODE_MODULES=/path/to/exact/node_modules
python3 verify-palms.py host --west /path/to/terrain-west.json \
  --actual /path/to/advanced-source.json --population /path/to/x34-population-final.json
python3 verify-palms.py mutants --west /path/to/terrain-west.json \
  --actual /path/to/advanced-source.json --population /path/to/x34-population-final.json
python3 verify-typed-palm.py /path/to/advanced-source.json \
  /path/to/CityPracticeAssets /path/to/CityPracticeAdvancedAssetsV1 \
  /path/to/CityComposedVisualAssetsV1 /path/to/CityAdvancedChaseObstacles.json
```

The pure native host gate uses the existing real Swift owner sources,
not mocks. Two independent original regenerations must match the tracked
placement fixture byte-for-byte. Actual original controlled source:
546 source view/event cases, all 76 sites, **6,197 exact ordered matrices /
99,152 exact Float32 words**, 4,622 nonphysical context rows. 24 source
capacity-overflow cases verify the exact ordered nearest prefix, original
periodic seam/portrait/landscape positions, exact five reduced damage-hide
ages and source zero-size regrow boundary. Controlled wider-than-frustum
planes exercise capacity only and are explicitly not a live Stage camera.
21 malformed source/coordinate/clock/event/physical archive controls
refused. Max visited source sites 44, max visited groups 10 (out of 76/22).
The tests mutate actual source Swift and compile each variant, so a
missing digest, radius, damage hide, capacity order or physical ID check
cannot pass the independent actual original witness.

Optional independent X34 actual population corpus exact SHA
`250e873d1e493b7291a8199239247b5bf3897fcbbb5d181244f79a1472cd7ef2`,
joined by trace/tick/warp/phase/actionIndex/time with actual X32 camera
source SHA `af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e`:
**3,080** exact actual source views, **2,297** nonempty,
**17,766** ordered source Palm rows / **284,256** Float32 words, every row
hash exactly equal to independent original Three source; **4,450**
context rows, 32 unique sites, max 18 per view. P50/P95 visited sites
32/37, no per-frame world digest/mesh decode. There are 2,702 four-tile
source views, 378 west-only source observations (pure non-authorizing
math only, typed runtime still refuses this owner), and 4 explicitly
unsupported source steps with no camera/result. This actual route corpus
has no active Palm hits; controlled original source hit/regrow tests are
separate evidence, not claimed as actual naturally occurring collisions.

`verify-typed-palm.py` inserts only disposable test assertions inside the
existing exact X32 host Stage qualification. It checks matching first
source projection, 14 actual full context rows and matrix digest,
same material and stale/revoked current rejection. No tracked Stage or
app edit, no production authority claim.

`python3 verify-palms.py iphoneos` requires a genuine Apple SDK, actual
existing source graph and existing original MSL Palm shader. Linux
source/CPU qualification is not an Apple compile, Metal execution, GPU
performance, physical iPhone launch or complete City playability. The
root's integrated actual iPhoneOS SDK and device/renderer tests remain
separate gates. The user-facing app, latest aliases, Pages, main and
existing native release are deliberately untouched by this child owner.
