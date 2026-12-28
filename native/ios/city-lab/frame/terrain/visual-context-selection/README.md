# X28: exact original terrain selection and boundary-safe CPU cache

An **inactive** native terrain context selector. This is a separate
qualification, not an installed renderer, physical admission, app feature,
Metal pipeline or displayed frame. Base is the public X27 source
`2a4fddd0c5817cd05c99e63ab182ab2e11252231` (tree
`9aa821382091ab57da52467205d48cefc39edce8`); original source is locked at
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src`, tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`.

## Independent metadata seal and source parity

The independent X28 producer and this test-only original JS generator
produce the same exact `TerrainRegions.bin`, **41,472 bytes** (1296 × 32),
SHA-256 `912ba4b2fd1c625fe6912b44eabd4887d0339d74f445833035da418495f64e82`.

The region table is for the original periodic 2160 m world, not a physical
terrain cache or a duplicated mesh. There are 36×36 patches (60 m span)
and 18×18 physical owner IDs. The row ID is `row*36+col`, centre
`(col*60−1050,row*60−1050)`, owner
`floor(row/2)*18+floor(col/2)`. Each 32-byte little-endian record has:

| Offset | Original source value |
|---:|---|
| 0, 4 | Float32 low, high; canonical source promoted values prove exact representability |
| 8, 16 | Float64 full/coarse interpolation error, source steps 2/4 |
| 24 | UInt32 flags: bit0 flat, bit1 curved, bit2 districtFinish |
| 28 | UInt32 reserved zero |

No geometry or texture data is embedded. The four source template identities
(flat/full/step2/step4, 4/441/197/112 vertices) are referenced by bin modulo
four, with bins 4–7 belonging to the source outer dissolve material.
This is indexing metadata only; an installed producer and qualified Metal
materials are still required.

Linux x64 / Node 24.24.0 / V8 13.6.233.17-node.66 / original Three r187
generates actual source metadata and runs the unmodified
`surfaceTiles` draw function with real Three frusta. First 35 probes match
**every original X27 source-order hash** (exact Eco factor .08 /
reach 305.76, X27 camera far 915). Another 96 controlled camera positions
exercise west seam, varied vertical pixel counts and successive
real Visibility.update easing between Eco/Auto/pressure states. Sixteen
additional probes cross the 2160 m world seam. Final four use the same
source tick with changing camera, resize, and return to the exact first
numerical view. For all 151 actual source calls, compare both paths of the
original draw: its optimized row-bound prototype and direct original
Three.Frustum.intersectsBox fallback. Exact ordered bin/patch/owner/origin
words are recorded. Total **5,765 rows**, coverage by bin:
531, 746, 183, 900, 991, 65, 174, 2,175. Witness JSON hash is
`48706aad2dc5173322eb88cd4b081704e75027a0f9abf53820671a1435ee2f14`.

The temporary numerical sources and outputs are not committed. These are
real original draw-selection probes, not a proof of the actual live app
camera or a physical mobile frame. The first 35 source results show why a
six-physical-tile window cannot limit terrain visual context.

## Native selection and stale-input contract

The native reader checks the exact independently sealed 41,472 bytes with
the existing CityArchiveDigest and validates the schema once on admission.
It retains immutable decoded region metadata; no per-call hash, decode,
texture or mesh creation. A direct positive-corner box/frustum test in the
original arithmetic order is used instead of the optimized row extrema
shortcut. The toroidal row/column traversal, radial guard, 113 m LOD
boundary, exact curved/flat policy, pixel-scaled thresholds and dissolve
threshold are separate from physical coverage. Selection preserves all
eight ordered bins and Float32 origin words.

The caller supplies numerical source coordinates, actual normalized
original WebGL frustum planes, eye, reach, viewport resolution and evidence
tick. Supported numerical inputs: finite original reach 292–464 m, six
finite unit planes, dimensions 128–16384, coordinates within ±10^7 m.
This does not authenticate a camera or validate another projection/quality
profile. Malformed/unsupported inputs fail closed.

The process-local CPU cache reuses rows only for the entire same numerical
input and same active private run. A changed or invalid current request
retires prior evidence. An explicit cut produces a fresh run, invalidating
all previous CPU receipts even for identical clock/tick/pose/metadata.
Foreign run, old run and retired owner cannot replace or read current
evidence. The cache's pure check confirms *current CPU selection evidence*
and is not draw authority. Actual Stage Recover/focus/restart must explicitly
call that boundary when integrated; this prototype neither observes nor
qualifies a live Stage transition. The final source probes and native
same-clock cut test prove the consumer invariant, not an actual new stage
Recover.

## Reproduce

From repository root, offline after original pinned Git objects and exact
original dependencies have been obtained:

```sh
HIGHWAY_NODE_MODULES=/path/to/node_modules SWIFTC=/path/to/swiftc \
bash native/ios/city-lab/frame/terrain/visual-context-selection/verify-visual-context-selection.sh \
  /optional/exact/CityTerrainVisualContextV1
```

The optional producer pack is read-only and compared byte-for-byte; this
gate generates the independent source witness in a temporary directory.
The original pinned source and published X27 fixture commit must be
available to Git. If local deps and Swift are on PATH those environment
variables are optional. A large enough `TMPDIR` can be set independently.
No runtime source is edited. No generated trace is added to the repository.
The test compiles native metadata/selection with Swift `-O`, compares
every row and template, checks same-length metadata corruption and
truncation, invalid views, same-clock resize/rotation, stale/foreign and
cut/reopen. Compiled mutants removing LOD, using only tick as cache key,
or failing to retire a cut must fail the intended actual assertion, not
compilation or fixture setup.

Timing is host-only screening of scalar CPU selection and repeated exact
input reuse. It is not a GPU draw, full frame comparison, handset FPS or
a promise that a rapidly moving live camera can cache the frame.

Observed optimized Swift 6.1.3 Linux x86_64 sample (three fresh processes,
1,472 non-warm-up observations per process): scalar selection p50
3.846–3.996 µs and p95 5.047–5.218 µs. Identical request hit p50 70 ns,
p95 100–110 ns. The latter is not a speedup for changing camera input.
No memory reduction or frame latency claim.

Next integration boundary: attach the exact producer's shared four template
and height/texture owners to an independently source-qualified live camera
owner; pass its actual frustum and explicit stage cut into this CPU cache.
Qualify all selected context with actual material/geometry identities and
real Apple GPU submission/readback. Do not treat the selected patch IDs
or a matching physical region as renderer admission. This gate establishes
parity for the 151 actual source traces, not a proof over arbitrary planes,
future visual modes or dynamic geometry.
