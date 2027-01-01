# Exact static-zero terrain vertex specialization (private experiment)

Status: actual source host and exact source contracts pass; final Apple input
plan passes. **No Apple GPU result, no product activation, no CI launched.**
Pinned Build57 344-file graph
`04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f`.
No change to camera, resolution, source geometry, index order, texture
contents, original terrain fragments, lighting, draw order or LOD.

## Actual source workload

`StageCapture.swift` drove the exact original east-clean route from Orbital
(4,170 physical ticks; 78 actual current Stage packets; residual 0; original
owners 189→190→191→173→155→137, ≤4 resident physical owners). The original
pinned route SHA is `21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad`.
Actual selected terrain bin, origins as Float bits, vertex/index counts,
original facade rows, traffic/parked/skyline/street/light/player/palm counts
are in the 4.7MB source-witness.json
(`144f449e4b30e0ae87b92647f5ab48d6798723c410c44cf0c2f2681e903946df`).
Every preexisting witness field matched the prior actual Stage capture byte
values; independently re-evaluated selector matched ALL 345 source terrain
bins in their 78 packets. Census SHA
`aede8042fba29ec214f41a61be6c5e9048a6f555f1e2e4b7010081523b03c2b9`.

Of 422,582 nominal uniform/instance source vertex rows, 365,478 (86.49%)
are in ALL-invariant bins, 297/345 original batches. Replace two explicit
LOD0 texture samples and one repeated dirt-route branch per such row:
730,956 nominal samples removed, median 10,281/frame, maximum13,592;
all 78 source packets have positive candidate work reduction. Original
indices 1,944,510 total, 4–5 terrain draws/frame, all unchanged. These are
source counts, not hardware vertex-cache misses or measured GPU savings.
A prior exact vertex dedup idea for ZXC reduced static source rows but a
simulated cache gave only ~1.8–3.9k saved misses; not selected as a >1ms
claim. Terrain is a separate mechanism from failed near-opaque and Palm
timing lanes.

## Exact source authorization and coordinate proof

The immutable original `CityTerrainVisualResource` is sealed by
`TerrainVisualContextManifest.json` SHA
`72ec083aa8f78cc3e1f471b367a06a3d83b67dcf9e785815c1486bc39c8af0e4`
and private initializer with file-byte SHA validation. New shader permitted
only if source manifest matches and every batch origin passes 168-byte
certification bitset. Unknown, changed, nonfinite, noninteger, out-of-range,
wrong center, empty, >361, mixed/noneligible batches use original pipeline.
Only canonical tile centers ±1050 with periodic images within ±4320.
Actual source templates are exact integer XZ offsets within ±30m. All XZ
sum coordinates and +1080+1.5 numerator exactly representable Float32.
Nearest normalized error <2^-20, times720 <.0007 texel; garden normalized
error <2^-20, times96 <.0001 texel. Certificate includes ≥one full extra
texel beyond nearest and both bilinear tap bounds, and periodic wrapping.
The normalized source sampling uses explicit level0, immutable repeat
address, R32Float nearest bend field and RGBA8-linear bilinear gardens;
neither resource has mipmaps. All possible eligible bend words are exact
positive zero (negative-zero, denormal and nonfinite not admitted);
all possible garden tap words are 0x00000000 (all four channels).
Therefore all choices of taps or valid bilinear weights yield exact zero.
The source wrap in dirtRoute is exact for these bounded integer coordinates;
the conservative source mask additionally excludes the 1m-expanded trail
rectangles on all wrap images. No trail branch can run; original default
float2(60.f,+0.f) is preserved. Original height sample and district
classification are not replaced. The fragment still receives the
identical zero varying inputs and original world and clip.

`terrain-certificate.py` independently reads all 1,296 immutable patches,
source bytes, atlas flags, source sampling metadata and exact template
bounds. Source proof: 769 constant height (unused), 792 constant bend
(including nonzero/ineligible), 914 zero gardens, 1,224 no trail, 532 exact
combined eligible. Binary tile proof `17b7fed4604b338d8cb8dbdd627e1d88021d1556991ba07df4374860a966bc19`.
Combined bitset SHA `47cae1b230e4ca3e7b96d6e4a180a27a65f63dce6525c078189e457a1af6b4d3`.
`exact-coordinate-proof.py` tested *all* source 754 template rows (4+441+
197+112) and each legal periodic image of all 532 admitted patches:
6,418,048 eligible original vertex-image samples, 8,512 eligible origins.
Actual max nominal coordinate errors 1.16560194385e-7 / 1.69542100803e-7;
all conservative taps exact +0/00000000; original wrapped dirt default
everywhere. 701 of 764 rejected patches have actual variable source
samples or dirt branch, remaining rejected conservatively. Host Swift
tested all 20,736 legal origins, all mixed/invalid/oversize controls and
unknown manifest. Coordinate proof SHA
`1a1664fbed22ac5ea9c9024e92e0fe44b8a96116b2e64126bae24cb48d3a77e4`.

## Candidate and real Apple narrow proof

Original generated terrain MSL SHA
`efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146`.
`make-zero-shader.py` retains *every byte* as prefix and appends the
private original VS copy, changing only dirtRoute→float2(60,0), gardens
sample→float4(0), bend sample→0.f. Original height/packing/projection and
all fragment code identical. New MSL SHA
`2334e2c06fd01e1636bf1370c539dd192f57b4f5bd5bb223d6c3a35c2a81c699`.
Private owner overlay requires original file SHA
`81586fbf952162059170d0a3d7b13e5d7a9aac3b006df1334dd9141d1c2f2914`;
only test flag allows original vs candidate VS pipeline pair, same original
inner/outer fragment constant PSOs. Batch/geometry/indices/origin order
and every original full-scene command maintained. All existing paths
unchanged by default. Normal timed A/O never evaluate the candidate
certificate; B's actual whole-batch certificate CPU cost is included.
Certificate bitmap only168B, no added immutable mesh/texture/buffer,
two additional render PSOs in the experiment. Integer probe PSOs/textures
are diagnostic-only and omitted from normal performance draw.

Final private graph (345 files) SHA
`e4fcac2d75093b5125ca217bca4283083800988db4d571c07032a4a710a427f6`.
Final source plan actual PASS: 95 original resources, 14 shaders
(13 original + candidate), 216 Mac Swift sources. Original stage source
graph product admission unchanged. Swift frontend parse of
final owner/scene/probe PASS and strict comparator selftest PASS.
No local Apple SDK/Metal or physical iPhone test.

Actual runner (not launched by this lane) separately compiles private MSL
with real iPhoneOS SDK -mios-version-min=16.0 and uses same unchanged
current source full Metal scene on Mac. Same authentic packets at
ticks0/300/1983/3047/3945, 6 A/A-O/O-B/B whole scene draws per sample
(30 total), actual raw BGRA8 sRGB+depth32Float complete readback. All 15
pair combinations per sample must be byte-exact in RGB/alpha/depth,
including source repeats; baseline nondeterminism remains a strict failure,
not an exemption. One original full owner and one candidate owner;
candidate OFF/ON use same immutable resource owner and actual source draw
receipt per batch. Source geometry/instance counts and full draw counts
identical; mixed batches stay original. Actual candidate/old PSO setup
and Metal allocated size retained, not falsely claimed product delta.

Separate actual vertex-stage diagnostic after each timed sample:
same real immutable GPU template buffer, terrain clip, origins and texture
owner; actual original/candidate VS bodies emit one point at exact pixel
center per indexed template row × instance into four RGBA32Uint MRT
attachments. Raw unsigned bits encode GL→Metal clip, displaced world
and lane shift, four local ink channels, trailMark and district flag
plus 0xfacecafe occupancy sentinel. No normalized-float color conversion.
All eligible source vertex words must match exactly, all source
clip/world/height/district words must match even diagnostic-only forced
noneligible B. Normal B must never select mixed bins. Forced negative
diagnostic source controls t300/bin7 (104 nonzero bend rows,12 actual
dirt branches), t1983/bin4 (8 nonzero bend rows) and bin7 (52 nonzero
bend rows); point-grid must demonstrate nonzero difference for at least
one forced-negative batch. These counts are independent original-source
host calculations, not GPU results. Actual east-clean route contains
no selected nonzero garden weights in these negative batches; nonzero
garden rejection is exhaustively source-checked, not falsely an actual
GPU garden-negative witness.

Timing: report actual Metal command GPU start/end and CPU source encoding
per draw, readback and diagnostics outside timed region. t0 cold omitted
only from gain, not parity. Require ≥1ms paired median AND p95 GPU gain,
above observed A/A and O/O median repeat noise, no CPU p95 regression,
all exact image and eligible raw vertex proofs, real negative control.
Even PASS is narrow Mac qualification, not XS Max gain, product
eligibility, display, or live admitted route. If timing or strict parity
fails, retain original renderer and document failure (no lowering quality).

## Reproduce

Source-only:
```sh
REPO=/tmp/highway-ashley
OWNER=/tmp/hwy-swap/owner
GRAPH=/workspace/scratch/54db85c7c904/wave48-capsule/selected48
RES=/tmp/hwy-city-wave48-routes/resources
ROUTE=/tmp/hwy-city-wave48-routes/tapes/east-clean.json
PRIOR=/tmp/hwy-city-palm-exact/source-witness.json
BUILD=/workspace/scratch/54db85c7c904/gpu-census-build
mkdir -p "$BUILD"
SWIFTC=/tmp/hwy-swift-bin/swiftc python3 -B compile-stage.py "$REPO" "$GRAPH" "$OWNER" "$BUILD"
"$BUILD/stage" "$RES" "$ROUTE" source-witness.json
python3 -B terrain-certificate.py "$RES" .
python3 -B exact-coordinate-proof.py "$RES" # numpy (host audit only)
python3 -B source-negative.py "$RES"
python3 -B terrain-opportunity.py "$RES" "$PRIOR" "$ROUTE" terrain-tile-certificate.json terrain-opportunity.json
python3 -B census-audit.py "$PRIOR"
swiftc -O CityTerrainZeroCertificate.swift HostChecks.swift -o /tmp/city-zero-hostcheck
/tmp/city-zero-hostcheck eligible-bits.bin
python3 -B make-zero-shader.py OriginalContext.metal TerrainZero.metal
python3 -B zero-overlay.py "$GRAPH" NEW_PRIVATE_OVERLAY
python3 -B probe.py "$REPO" Probe.swift
swiftc -frontend -parse -D HIGHWAY_CITY_STAGE_METAL_TEST NEW_PRIVATE_OVERLAY/*.swift
swiftc -frontend -parse -D HIGHWAY_CITY_STAGE_METAL_TEST Probe.swift
python3 -B compare.py --selftest
PATH=/tmp/hwy-swift-bin:$PATH python3 -B run.py --check-plan "$REPO" "$OWNER" "$GRAPH" /tmp/hwy-swap/scene-assets/registry.json /tmp/hwy-swap/scene-assets/asterion-facades /tmp/hwy-next/damage38.json "$RES/CityFullHeightStoreV1" /tmp/hwy-city-next-owner/north115.json /tmp/hwy-city-product56/combined41.json /tmp/hwy-city-wave48/wave48.json "$ROUTE" /tmp/hwy-terrain-zero-NEW
```
Actual Mac only: run last command without --check-plan, exact authenticated
source inputs. Preserve comparison.json + frames + terrain-zero.log
including negative qualification. No CI or repository modification done
by this experiment.
